import asyncio
import time
from typing import Dict, List, Set, Tuple
from supabase import Client
from processor import DocumentProcessor
from logger import get_logger

logger = get_logger("IngestionEngine")

class IngestionEngine:
    def __init__(self, supabase_client: Client, processor: DocumentProcessor, concurrency_limit: int = 5):
        self.supabase = supabase_client
        self.processor = processor
        self.queue = asyncio.PriorityQueue()
        self.semaphore = asyncio.Semaphore(concurrency_limit)
        self.running = False
        self.processed_ids: Set[str] = set()
        self.worker_task = None

    async def start(self):
        """Starts the background worker."""
        if self.running:
            return
        self.running = True
        self.worker_task = asyncio.create_task(self.worker())
        logger.info("IngestionEngine started.")

    async def stop(self):
        """Stops the background worker."""
        self.running = False
        if self.worker_task:
            self.worker_task.cancel()
            try:
                await self.worker_task
            except asyncio.CancelledError:
                pass
        logger.info("IngestionEngine stopped.")

    async def add_job(self, paper: Dict, priority: int = 10):
        """
        Adds a paper to the processing queue.
        Lower priority number = Higher importance.
        Default 10 = Low/Backfill. 1 = High/Scheduler.
        """
        paper_id = paper['id']
        
        # Simple deduplication check (in-memory)
        if paper_id in self.processed_ids:
            return

        # Check DB to see if already ingested (idempotency)
        try:
            res = self.supabase.table("papers").select("full_text, id").eq("id", paper_id).execute()
            if res.data and res.data[0].get("full_text"):
                self.processed_ids.add(paper_id)
                return
        except Exception as e:
            logger.error(f"Error checking DB for {paper_id}: {e}")

        # Store as tuple (priority, timestamp, paper) to maintain order within priority
        # timestamp ensures FIFO behavior for same-priority items
        await self.queue.put((priority, time.time(), paper))
        self.processed_ids.add(paper_id)
        logger.info(f"[{paper_id}] Added to ingestion queue (Priority {priority}). Queue size: {self.queue.qsize()}")

    async def worker(self):
        """
        Main worker loop. Consumes papers from queue and processes them.
        """
        while self.running:
            try:
                # Get item from PriorityQueue
                # item is (priority, timestamp, paper)
                _, _, paper = await self.queue.get()
                
                async with self.semaphore:
                    await self.process_paper(paper)
                
                self.queue.task_done()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Worker Error: {e}")
                await asyncio.sleep(1)

    async def process_paper(self, paper: Dict):
        """
        Process a single paper: Download -> Parse -> Embed -> Save
        """
        paper_id = paper['id']
        pdf_url = paper['pdf_url']
        
        logger.info(f"[{paper_id}] Processing...")
        try:
            result = await self.processor.process_and_save(paper_id, pdf_url, self.supabase)
            
            if result:
                try:
                    self.supabase.table("papers").update({"is_ingested": True}).eq("id", paper_id).execute()
                    logger.info(f"[{paper_id}] Ingestion complete. marked is_ingested=True.")
                except Exception as db_err:
                     logger.error(f"[{paper_id}] Ingestion succeeded but DB update failed: {db_err}")
            else:
                logger.warning(f"[{paper_id}] Ingestion failed.")
                
        except Exception as e:
            logger.error(f"[{paper_id}] Exception during processing: {e}")