import os
import asyncio
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(url, key)

async def cleanup_bad_ingestions():
    print("--- Cleaning up Bad Ingestions (HTML/Block pages) ---")
    
    # 1. Identify bad papers (short full_text)
    # A real paper is rarely under 2000 chars. 1000 is a safe cutoff.
    # We can't query by length(full_text) easily in Supabase API without RPC.
    # So we'll fetch ID and full_text for all "ingested" papers and filter in Python.
    # This might be heavy, so let's paginate.
    
    page = 0
    batch_size = 1000
    bad_ids = []
    
    print("Scanning for corrupted papers...")
    while True:
        res = supabase.table("papers")\
            .select("id, full_text")\
            .is_("is_ingested", "true")\
            .range(page * batch_size, (page + 1) * batch_size - 1)\
            .execute()
            
        papers = res.data
        if not papers:
            break
            
        for p in papers:
            ft = p.get('full_text') or ""
            # Check for block signatures
            if len(ft) < 1500 or "Web Accessibility Assistance" in ft:
                bad_ids.append(p['id'])
                
        print(f"Scanned {len(papers)} papers. Found {len(bad_ids)} bad so far.")
        
        if len(papers) < batch_size:
            break
        page += 1
        
    print(f"\nTotal Bad Papers Found: {len(bad_ids)}")
    
    if not bad_ids:
        print("No bad data found. Exiting.")
        return
        
    # 2. Reset them
    # Batch updates
    chunk_size = 100
    for i in range(0, len(bad_ids), chunk_size):
        batch = bad_ids[i : i + chunk_size]
        
        print(f"Resetting batch {i} to {i+chunk_size}...")
        
        # A. Delete Chunks
        supabase.table("paper_chunks").delete().in_("paper_id", batch).execute()
        
        # B. Reset Paper Status
        supabase.table("papers").update({
            "is_ingested": False,
            "full_text": None
        }).in_("id", batch).execute()
        
    print("\nCleanup Complete. Bad papers have been reset to 'pending' state.")

if __name__ == "__main__":
    asyncio.run(cleanup_bad_ingestions())
