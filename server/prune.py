import asyncio
import os
from datetime import datetime, timedelta
from dotenv import load_dotenv
from supabase import create_client, Client
from logger import get_logger

load_dotenv()
logger = get_logger("Pruner")

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(url, key)

async def prune_old_chunks(days_retention: int = 90):
    """
    Deletes paper_chunks for papers published older than `days_retention`.
    Keeps the paper metadata and full_text (if applicable) but frees up vector space.
    """
    logger.info(f"Starting pruning task. Retention policy: {days_retention} days.")
    
    def _prune_sync():
        cutoff_date = (datetime.utcnow() - timedelta(days=days_retention)).isoformat()
        
        try:
            # 1. Fetch old paper IDs
            logger.info(f"Fetching papers older than {cutoff_date}...")
            
            page = 0
            batch_size = 1000
            total_deleted = 0
            
            while True:
                # Get old papers
                res = supabase.table("papers").select("id").lt("published_at", cutoff_date).range(page * batch_size, (page + 1) * batch_size - 1).execute()
                    
                papers = res.data
                if not papers:
                    break
                    
                paper_ids = [p['id'] for p in papers]
                
                if not paper_ids:
                    break
                
                # Step 2: Delete chunks for these papers
                chunk_batch_size = 100  # Delete 100 papers' chunks at a time
                
                for i in range(0, len(paper_ids), chunk_batch_size):
                    batch_ids = paper_ids[i : i + chunk_batch_size]
                    
                    # Check if they actually have chunks first? No, just delete.
                    supabase.table("paper_chunks").delete().in_("paper_id", batch_ids).execute()
                
                total_deleted += len(paper_ids)
                logger.info(f"Processed {total_deleted} old papers so far...")
                
                if len(papers) < batch_size:
                    break
                
                page += 1
                
            logger.info(f"Pruning complete. Processed {total_deleted} old papers.")
            
        except Exception as e:
            logger.error(f"Error during pruning: {e}")

    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, _prune_sync)

if __name__ == "__main__":
    asyncio.run(prune_old_chunks(90))
