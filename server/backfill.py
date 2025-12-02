import asyncio
import os
import datetime
import time
from typing import List, Optional
from supabase import Client
from scraper import ArxivScraper
from processor import DocumentProcessor
from ingest_engine import IngestionEngine
from logger import get_logger

logger = get_logger("BackfillEngine")

class BackfillEngine:
    def __init__(self, supabase: Client, scraper: ArxivScraper, doc_processor: DocumentProcessor, ingestion_engine: IngestionEngine):
        self.supabase = supabase
        self.scraper = scraper
        self.doc_processor = doc_processor
        self.ingestion_engine = ingestion_engine
        self.running = False
        self.task = None
        
        # Configuration
        self.target_categories = [
            "cs.AI", "cs.LG", "cs.CL", "cs.CV", "cs.RO", 
            "cs.MA", "cs.NE", "cs.IR", "stat.ML", 
            "cs.HC", "cs.SE", "cs.CY"
        ]
        self.window_days = 3
        self.sleep_seconds = 2
        self.batch_sleep_seconds = 10 
        self.max_queue_size = 50 # Pause if queue is larger than this
        self.retention_days = 90 # Stop backfilling if older than this

    async def start(self):
        if self.running:
            return
        self.running = True
        self.task = asyncio.create_task(self.loop())
        logger.info("BackfillEngine started.")

    async def stop(self):
        self.running = False
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
        logger.info("BackfillEngine stopped.")

    async def get_initial_cursor(self) -> datetime.datetime:
        """
        Determines the starting point (date) for the backfill.
        """
        loop = asyncio.get_event_loop()
        
        def fetch_status():
             try:
                res = self.supabase.table("system_status").select("value").eq("key", "backfill_oldest_date").execute()
                if res.data:
                    return res.data[0]['value']
             except Exception as e:
                logger.error(f"Error checking system_status: {e}")
             return None

        date_str = await loop.run_in_executor(None, fetch_status)
        if date_str:
             return datetime.datetime.fromisoformat(date_str)

        # 2. Check oldest paper in DB
        def fetch_oldest_paper():
            try:
                res = self.supabase.table("papers").select("published_at").order("published_at", desc=False).limit(1).execute()
                if res.data:
                    return res.data[0]['published_at']
            except Exception as e:
                logger.error(f"Error checking papers table: {e}")
            return None
            
        date_str = await loop.run_in_executor(None, fetch_oldest_paper)
        if date_str:
            dt = datetime.datetime.fromisoformat(date_str.replace('Z', '+00:00'))
            return dt

        # 3. Fallback
        return datetime.datetime.now(datetime.timezone.utc)

    def format_arxiv_date(self, dt: datetime.datetime) -> str:
        return dt.strftime("%Y%m%d%H%M")

    async def loop(self):
        logger.info("Initializing...")
        cursor = await self.get_initial_cursor()
        
        if cursor.tzinfo is None:
            cursor = cursor.replace(tzinfo=datetime.timezone.utc)

        logger.info(f"Starting cursor at {cursor}")

        while self.running:
            try:
                # Define Window
                end_date = cursor
                start_date = cursor - datetime.timedelta(days=self.window_days)
                
                # Check Retention Limit
                cutoff_date = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=self.retention_days)
                
                if start_date < cutoff_date:
                    logger.info(f"Backfill reached retention limit ({self.retention_days} days). Stopping backfill task.")
                    self.running = False
                    break

                query_start = self.format_arxiv_date(start_date)
                query_end = self.format_arxiv_date(end_date)
                
                logger.info(f"Processing window {start_date.date()} TO {end_date.date()}")
                
                total_papers_in_window = 0

                for category in self.target_categories:
                    if not self.running: break
                    
                    # 0. Throttling Check (Inside loop to strictly enforce limit)
                    while self.ingestion_engine.queue.qsize() >= self.max_queue_size:
                        if not self.running: break
                        logger.info(f"Queue full ({self.ingestion_engine.queue.qsize()} >= {self.max_queue_size}). Backfill pausing for 10s...")
                        await asyncio.sleep(10)

                    query = f"cat:{category} AND submittedDate:[{query_start} TO {query_end}]"
                    
                    try:
                        loop = asyncio.get_event_loop()
                        papers = await loop.run_in_executor(None, lambda: self.scraper.fetch_papers(query, max_results=50))
                        
                        if papers:
                            # Prepare records
                            records = []
                            texts = []
                            for paper in papers:
                                records.append({
                                    "id": paper["id"],
                                    "title": paper["title"],
                                    "abstract": paper["abstract"],
                                    "authors": paper["authors"],
                                    "published_at": paper["published_at"].isoformat(),
                                    "updated_at": paper["updated_at"].isoformat(),
                                    "pdf_url": paper["pdf_url"],
                                    "category": paper["category"],
                                    "categories": paper.get("categories", [])
                                })
                                texts.append(f"{paper['title']}\n\n{paper['abstract']}")

                            # Embed & Upsert
                            try:
                                embeddings = await self.doc_processor.embed_texts(texts)
                                for i, record in enumerate(records):
                                    if i < len(embeddings):
                                        record['embedding'] = embeddings[i]
                                
                                def upsert_batch():
                                    self.supabase.table("papers").upsert(records).execute()
                                
                                await loop.run_in_executor(None, upsert_batch)
                                total_papers_in_window += len(records)
                                logger.info(f"Saved {len(records)} papers for {category}")
                                
                                # Queue for Ingestion (Low Priority)
                                for paper in papers:
                                    await self.ingestion_engine.add_job(paper, priority=10)
                                    
                            except Exception as e:
                                logger.error(f"DB Error: {e}")
                        
                    except Exception as e:
                        logger.error(f"Error fetching {category}: {e}")
                    
                    # Rate limit sleep
                    await asyncio.sleep(self.sleep_seconds)

                if not self.running: break

                # Update Cursor
                try:
                    cursor = start_date
                    def update_cursor():
                        self.supabase.table("system_status").upsert({
                            "key": "backfill_oldest_date",
                            "value": cursor.isoformat()
                        }).execute()
                    
                    loop = asyncio.get_event_loop()
                    await loop.run_in_executor(None, update_cursor)
                except Exception as e:
                    logger.error(f"Error saving cursor: {e}")

                logger.info(f"Window done. Total: {total_papers_in_window}. Sleeping {self.batch_sleep_seconds}s...")
                await asyncio.sleep(self.batch_sleep_seconds)

            except Exception as e:
                logger.error(f"Critical Loop Error: {e}")
                await asyncio.sleep(60) # Back off on error