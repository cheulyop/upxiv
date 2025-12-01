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
    
    cutoff_date = (datetime.utcnow() - timedelta(days=days_retention)).isoformat()
    
    try:
        # We can't do a complex JOIN DELETE easily via API.
        # Strategy:
        # 1. Select IDs of papers older than cutoff
        # 2. Delete chunks where paper_id IN (...)
        
        # 1. Fetch old paper IDs
        # To avoid OOM, we might need to paginate if there are millions, but for now 1000 at a time is fine.
        # Actually, we can assume the scheduler runs daily, so we only need to prune the "edge" (papers that just turned 91 days old).
        # But for the first run, we might have many.
        
        # Let's try a direct RPC approach if possible, otherwise batch fetch.
        # Since we are clientside, we'll batch fetch.
        
        logger.info(f"Fetching papers older than {cutoff_date}...")
        
        # Fetching ID only
        # We might need to paginate this loop until no more papers found? 
        # But standard `delete` on `paper_chunks` with a filter on `paper.published_at` isn't possible directly.
        
        # Better Strategy: Get IDs of papers that HAVE chunks AND are OLD.
        # This is hard to do efficiently via standard REST API without a JOIN.
        
        # Let's use the RPC I wrote earlier? `prune_database_storage`?
        # No, I didn't create it in the DB yet, I only wrote the SQL file.
        # If the user ran the SQL, we could use it. 
        # Assuming the user MIGHT NOT have ran it, let's try a pure Python approach.
        
        # Step 1: Find papers older than cutoff
        # We'll fetch in batches of 1000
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
            # We chunk the delete request too because URI length limits
            chunk_batch_size = 100  # Delete 100 papers' chunks at a time
            
            for i in range(0, len(paper_ids), chunk_batch_size):
                batch_ids = paper_ids[i : i + chunk_batch_size]
                
                # Check if they actually have chunks first? No, just delete.
                del_res = supabase.table("paper_chunks").delete().in_("paper_id", batch_ids).execute()
                
                # Count isn't always returned in 'data', sometimes in count kwarg if requested.
                # But we can assume success.
                # logger.info(f"Pruned chunks for {len(batch_ids)} papers.")
            
            total_deleted += len(paper_ids)
            logger.info(f"Processed {total_deleted} old papers so far...")
            
            if len(papers) < batch_size:
                break
            
            page += 1
            
        logger.info(f"Pruning complete. Processed {total_deleted} old papers.")
        
    except Exception as e:
        logger.error(f"Error during pruning: {e}")

if __name__ == "__main__":
    asyncio.run(prune_old_chunks(90))
