import asyncio
from typing import Dict, List, Set
from supabase import Client
from processor import DocumentProcessor

class IngestionEngine:
    def __init__(self, supabase_client: Client, processor: DocumentProcessor, concurrency_limit: int = 5):
        self.supabase = supabase_client
        self.processor = processor
        self.queue = asyncio.Queue()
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
        print("IngestionEngine started.")

    async def stop(self):
        """Stops the background worker."""
        self.running = False
        if self.worker_task:
            self.worker_task.cancel()
            try:
                await self.worker_task
            except asyncio.CancelledError:
                pass
        print("IngestionEngine stopped.")

    async def add_job(self, paper: Dict):
        """
        Adds a paper to the processing queue.
        Expected paper keys: 'id', 'pdf_url', 'title'
        """
        paper_id = paper['id']
        
        # Simple deduplication check (in-memory)
        if paper_id in self.processed_ids:
            return

        # Check DB to see if already ingested (idempotency)
        # We do this check before queuing to save queue depth, 
        # but we also check inside worker for race conditions.
        # For efficiency, we might skip this DB call if we trust the caller, 
        # but let's be safe.
        try:
            res = self.supabase.table("papers").select("full_text, id").eq("id", paper_id).execute()
            if res.data and res.data[0].get("full_text"):
                self.processed_ids.add(paper_id)
                # print(f"[{paper_id}] Already ingested. Skipping.")
                return
        except Exception as e:
            print(f"Error checking DB for {paper_id}: {e}")

        await self.queue.put(paper)
        self.processed_ids.add(paper_id)
        print(f"[{paper_id}] Added to ingestion queue. Queue size: {self.queue.qsize()}")

    async def worker(self):
        """
        Main worker loop. Consumes papers from queue and processes them.
        """
        while self.running:
            try:
                paper = await self.queue.get()
                
                async with self.semaphore:
                    await self.process_paper(paper)
                
                self.queue.task_done()
            except asyncio.CancelledError:
                break
            except Exception as e:
                print(f"IngestionEngine Worker Error: {e}")
                # Prevent tight loop on error
                await asyncio.sleep(1)

    async def process_paper(self, paper: Dict):
        """
        Process a single paper: Download -> Parse -> Embed -> Save
        """
        paper_id = paper['id']
        pdf_url = paper['pdf_url']
        
        # Double check DB state (in case it finished while in queue)
        # (Optional but good for robustness)
        
        print(f"[{paper_id}] Processing...")
        try:
            # We reuse the robust process_and_save from DocumentProcessor
            # It now handles the full pipeline including saving to DB.
            result = await self.processor.process_and_save(paper_id, pdf_url, self.supabase)
            
            if result:
                # Mark as ingested in DB
                try:
                    self.supabase.table("papers").update({"is_ingested": True}).eq("id", paper_id).execute()
                    print(f"[{paper_id}] Ingestion complete. marked is_ingested=True.")
                except Exception as db_err:
                     print(f"[{paper_id}] Ingestion succeeded but DB update failed: {db_err}")
            else:
                print(f"[{paper_id}] Ingestion failed.")
                
        except Exception as e:
            print(f"[{paper_id}] Exception during processing: {e}")