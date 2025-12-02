import asyncio
import datetime
from typing import Optional
from supabase import Client
from ingest_engine import IngestionEngine
from scraper import ArxivScraper
from processor import DocumentProcessor
from logger import get_logger

from prune import prune_old_chunks

logger = get_logger("Scheduler")

class Scheduler:
    def __init__(self, supabase: Client, ingestion_engine: IngestionEngine, scraper: ArxivScraper, doc_processor: DocumentProcessor):
        self.supabase = supabase
        self.ingestion_engine = ingestion_engine
        self.scraper = scraper
        self.doc_processor = doc_processor
        self.running = False
        self.task = None
        self.interval_minutes = 10  # Check every 10 minutes to avoid missing papers
        self.last_recovery_time = datetime.datetime.now()
        self.last_prune_time = datetime.datetime.now() - datetime.timedelta(days=1) # Run immediately on start or wait? Let's run on start if needed or wait. Let's start "ready to prune"

    async def start(self):
        if self.running:
            return
        self.running = True
        
        # Recover any pending/stuck papers from DB (e.g. from previous crash/restart)
        # Run these in background to avoid blocking startup
        asyncio.create_task(self.recover_pending_jobs())
        # Heal inconsistent states
        asyncio.create_task(self.heal_inconsistent_ingestion())
        
        self.task = asyncio.create_task(self.loop())
        logger.info("Scheduler started.")

    def _heal_inconsistent_ingestion_sync(self):
        """
        Synchronous implementation of healing task to be run in a thread.
        """
        logger.info("Scanning for inconsistent ingestion states...")
        try:
            # Fetch candidates: have text but marked as not ingested
            res = self.supabase.table("papers").select("id").not_.is_("full_text", "null").eq("is_ingested", False).limit(100).execute()
            papers = res.data
            
            if not papers:
                logger.info("No inconsistent papers found.")
                return

            healed_count = 0
            for p in papers:
                # Check for chunks
                chunk_res = self.supabase.table("paper_chunks").select("id", count="exact").eq("paper_id", p['id']).limit(1).execute()
                if chunk_res.count > 0:
                    self.supabase.table("papers").update({"is_ingested": True}).eq("id", p['id']).execute()
                    healed_count += 1
            
            if healed_count > 0:
                logger.info(f"Healed {healed_count} papers (fixed is_ingested=True).")
                
        except Exception as e:
            logger.error(f"Error in healing task: {e}")

    async def heal_inconsistent_ingestion(self):
        """
        Async wrapper for healing task.
        """
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, self._heal_inconsistent_ingestion_sync)

    async def recover_pending_jobs(self):
        """
        Refills the queue with papers that are in DB but not yet ingested.
        """
        logger.info("Checking for pending/stuck jobs...")
        try:
            loop = asyncio.get_event_loop()
            # Fetch papers where is_ingested is false (or null)
            # Limit to 50 to prevent flooding on startup
            # Run blocking fetch in executor
            def fetch_pending():
                return self.supabase.table("papers").select("id, pdf_url, title").is_("is_ingested", "false").order("published_at", desc=True).limit(50).execute()

            res = await loop.run_in_executor(None, fetch_pending)
            
            papers = res.data
            if not papers:
                logger.info("No pending jobs found.")
                return

            logger.info(f"Found {len(papers)} pending papers. Re-queuing with Retry Priority (5)...")
            for paper in papers:
                # Priority 5 (Medium) - Lower than fresh news (1), Higher than backfill (10)
                await self.ingestion_engine.add_job(paper, priority=5)
                
        except Exception as e:
            logger.error(f"Error recovering jobs: {e}")

    async def stop(self):
        self.running = False
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
        logger.info("Scheduler stopped.")

    def _sanity_check_data_sync(self):
        """
        Synchronous implementation of sanity check.
        """
        logger.info("Running Daily Sanity Check on Data Integrity...")
        try:
            # Use RPC to efficiently find short papers without fetching full text
            res = self.supabase.rpc("find_suspicious_papers", {"min_length": 500}).execute()
            
            bad_ids = [p['id'] for p in res.data] if res.data else []
            
            if bad_ids:
                logger.warning(f"Sanity Check: Found {len(bad_ids)} suspicious papers. Resetting...")
                
                # 1. Delete Chunks
                self.supabase.table("paper_chunks").delete().in_("paper_id", bad_ids).execute()
                
                # 2. Reset Status
                self.supabase.table("papers").update({
                    "is_ingested": False,
                    "full_text": None
                }).in_("id", bad_ids).execute()
                
                logger.info("Sanity Check: Cleanup complete.")
            else:
                logger.info("Sanity Check: No issues found.")
                
        except Exception as e:
            logger.error(f"Sanity Check Error: {e}")

    async def sanity_check_data(self):
        """
        Checks for papers that are marked 'ingested' but have suspiciously short full_text.
        Resets them to pending.
        """
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, self._sanity_check_data_sync)

    async def loop(self):
        target_categories = [
            "cs.AI", "cs.LG", "cs.CL", "cs.CV", "cs.RO", 
            "cs.MA", "cs.NE", "cs.IR", "stat.ML", 
            "cs.HC", "cs.SE", "cs.CY"
        ]
        
        while self.running:
            try:
                logger.info("Starting periodic fetch...")
                
                # Pruning Task (Hourly)
                now = datetime.datetime.now()
                if (now - self.last_prune_time).total_seconds() > 3600: # 1 hour
                    logger.info("Running Hourly Pruning Task...")
                    await prune_old_chunks(days_retention=90)
                    await self.sanity_check_data()
                    self.last_prune_time = now

                for cat in target_categories:
                    if not self.running: break
                    logger.info(f"Fetching {cat}...")
                    await self.run_fetch_job(cat)
                    # Short pause between categories to be nice to ArXiv/Upstage
                    await asyncio.sleep(5) 

                # Update system status (Fire and forget)
                try:
                    def update_status():
                        try:
                            self.supabase.table("system_status").upsert({"key": "last_arxiv_check", "value": datetime.datetime.now(datetime.timezone.utc).isoformat()}).execute()
                        except Exception as e:
                            logger.error(f"Status update failed: {e}")

                    loop = asyncio.get_event_loop()
                    loop.run_in_executor(None, update_status)
                except Exception as e:
                    logger.error(f"Failed to trigger system status update: {e}")
                
                # Periodic Recovery (Every 30 mins)
                now = datetime.datetime.now()
                if (now - self.last_recovery_time).total_seconds() > 1800:
                    await self.recover_pending_jobs()
                    self.last_recovery_time = now

                logger.info(f"Job finished. Sleeping for {self.interval_minutes} minutes.")
            except Exception as e:
                logger.error(f"Scheduler Error: {e}")
            
            # Sleep
            await asyncio.sleep(self.interval_minutes * 60)

    async def run_fetch_job(self, category: str, limit: int = 20):
        """
        Fetches latest papers and queues them.
        """
        try:
            loop = asyncio.get_event_loop()
            # Fetch papers (Scraper is sync but run in executor)
            papers = await loop.run_in_executor(None, lambda: self.scraper.fetch_papers(f"cat:{category}", max_results=limit))
            
            if not papers:
                logger.info(f"No papers found for {category}.")
                return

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
                    "categories": paper["categories"]
                })
                texts.append(f"{paper['title']}\n\n{paper['abstract']}")

            # Upsert Metadata
            try:
                # Reuse embedder (Async)
                embeddings = await self.doc_processor.embed_texts(texts)
                for i, record in enumerate(records):
                    if i < len(embeddings):
                        record['embedding'] = embeddings[i]
                
                # Upsert to DB (Blocking -> Offload)
                def upsert_records():
                    self.supabase.table("papers").upsert(records).execute()

                await loop.run_in_executor(None, upsert_records)
                logger.info(f"Upserted {len(records)} papers for {category}.")
                
                # Queue for ingestion - HIGH PRIORITY
                for paper in papers:
                    await self.ingestion_engine.add_job(paper, priority=1)
                    
            except Exception as e:
                logger.error(f"DB/Embedding Error: {e}")

        except Exception as e:
            logger.error(f"Job Execution Error: {e}")
