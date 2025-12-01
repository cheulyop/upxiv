import asyncio
import time
from typing import Dict, List, Set, Tuple
from supabase import Client
from processor import DocumentProcessor
from logger import get_logger

logger = get_logger("IngestionEngine")

class IngestionEngine:
    def __init__(self, supabase_client: Client, processor: DocumentProcessor, download_limit: int = 3, process_limit: int = 15, worker_count: int = 2):
        self.supabase = supabase_client
        self.processor = processor
        self.queue = asyncio.PriorityQueue()
        self.download_sem = asyncio.Semaphore(download_limit)
        self.process_sem = asyncio.Semaphore(process_limit)
        self.worker_count = worker_count
        self.running = False
        # Track processed IDs and their priority. Dict[str, int]
        self.processed_ids: Dict[str, int] = {}
        self.worker_tasks: List[asyncio.Task] = []
        
        # Global Rate Limiter for ArXiv
        self.rate_limit_lock = asyncio.Lock()
        self.last_request_time = 0.0

    async def start(self):
        """Starts the background workers."""
        if self.running:
            return
        self.running = True
        logger.info(f"IngestionEngine started with {self.worker_count} workers.")
        for i in range(self.worker_count):
            task = asyncio.create_task(self.worker(i))
            self.worker_tasks.append(task)

    async def stop(self):
        """Stops the background workers."""
        self.running = False
        for task in self.worker_tasks:
            task.cancel()
        
        if self.worker_tasks:
            await asyncio.gather(*self.worker_tasks, return_exceptions=True)
        self.worker_tasks = []
        logger.info("IngestionEngine stopped.")

    async def add_job(self, paper: Dict, priority: int = 10):
        """
        Adds a paper to the processing queue.
        Lower priority number = Higher importance.
        Default 10 = Low/Backfill. 1 = High/Scheduler. 0 = Highest/User Demand.
        """
        paper_id = paper['id']
        
        # Check if already in queue with equal or higher priority
        if paper_id in self.processed_ids:
            current_priority = self.processed_ids[paper_id]
            if priority >= current_priority:
                # Already queued with same or better priority
                return
            else:
                logger.info(f"[{paper_id}] Bumping priority from {current_priority} to {priority}.")
        
        # Check DB to see if already ingested (idempotency)
        # We skip this check for Priority 0 (User Demand) to ensure we verify double-check
        if priority > 0:
            try:
                res = self.supabase.table("papers").select("full_text, id").eq("id", paper_id).execute()
                if res.data and res.data[0].get("full_text"):
                    self.processed_ids[paper_id] = priority
                    return
            except Exception as e:
                logger.error(f"Error checking DB for {paper_id}: {e}")

        # Store as tuple (priority, timestamp, paper) to maintain order within priority
        # timestamp ensures FIFO behavior for same-priority items
        await self.queue.put((priority, time.time(), paper))
        self.processed_ids[paper_id] = priority
        logger.info(f"[{paper_id}] Added to ingestion queue (Priority {priority}). Queue size: {self.queue.qsize()}")

    async def worker(self, worker_id: int):
        """
        Main worker loop. Consumes papers from queue and processes them.
        """
        while self.running:
            try:
                # Get item from PriorityQueue
                # item is (priority, timestamp, paper)
                priority, _, paper = await self.queue.get()
                
                # Check if we should process this item
                # It might have been re-added with higher priority
                # We process it anyway, but `process_paper` needs to be idempotent
                
                await self.process_paper(paper)
                
                self.queue.task_done()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Worker {worker_id} Error: {e}")
                await asyncio.sleep(1)

    async def process_paper(self, paper: Dict):
        """
        Process a single paper: Download -> Parse -> Embed -> Save
        Uses dual semaphores to manage separate concurrency limits for download vs processing.
        """
        paper_id = paper['id']
        pdf_url = paper['pdf_url']
        
        # Double-check if already done (Idempotency)
        # This handles the case where we added the same paper twice (Low priority then High priority)
        try:
             res = self.supabase.table("papers").select("full_text").eq("id", paper_id).execute()
             if res.data and res.data[0].get("full_text"):
                 # Already done, skip
                 return
        except Exception as e:
            logger.error(f"[{paper_id}] Error checking DB status: {e}")

        logger.info(f"[{paper_id}] Processing...")
        
        pdf_bytes = None
        
        # 1. Download Phase (Strict Limit)
        async with self.download_sem:
            # Enforce Global Rate Limit (max 1 req / 3 sec)
            async with self.rate_limit_lock:
                now = time.time()
                time_since_last = now - self.last_request_time
                if time_since_last < 3.0:
                    await asyncio.sleep(3.0 - time_since_last)
                self.last_request_time = time.time()

            try:
                pdf_bytes = await self.processor.download_pdf(pdf_url)
            except Exception as e:
                logger.error(f"[{paper_id}] Download Error: {e}")
                return

        if not pdf_bytes:
            logger.warning(f"[{paper_id}] Download returned None.")
            return

        # 2. Processing Phase (Higher Limit)
        async with self.process_sem:
            try:
                # Parse
                full_text = await self.processor.parse_with_upstage(pdf_bytes, filename=f"{paper_id}.pdf")
                if not full_text:
                    logger.warning(f"[{paper_id}] Parse failed.")
                    return

                # Save Full Text
                try:
                    self.supabase.table("papers").update({"full_text": full_text}).eq("id", paper_id).execute()
                except Exception as e:
                    logger.error(f"[{paper_id}] DB Error saving full_text: {e}")
                    return

                # Chunk & Embed
                success = await self.processor.create_and_save_chunks(paper_id, full_text, self.supabase)
                
                if success:
                    try:
                        self.supabase.table("papers").update({"is_ingested": True}).eq("id", paper_id).execute()
                        logger.info(f"[{paper_id}] Ingestion complete. marked is_ingested=True.")
                    except Exception as db_err:
                         logger.error(f"[{paper_id}] Ingestion succeeded but DB update failed: {db_err}")
                else:
                    logger.warning(f"[{paper_id}] Chunking/Embedding failed.")

            except Exception as e:
                logger.error(f"[{paper_id}] Exception during processing phase: {e}")