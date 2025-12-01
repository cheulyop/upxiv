import os
import asyncio
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")

if not url or not key:
    print("Error: SUPABASE_URL or SUPABASE_KEY not set.")
    exit(1)

supabase: Client = create_client(url, key)

async def check_oldest_paper():
    try:
        # Check oldest overall
        res = supabase.table("papers").select("id, title, published_at").order("published_at", desc=False).limit(1).execute()
        if res.data:
            p = res.data[0]
            print(f"Oldest Paper: [{p['published_at']}] {p['title']} ({p['id']})")
        else:
            print("No papers found in DB.")

        # Check oldest ingested (full text)
        res_ingested = supabase.table("papers").select("id, title, published_at").eq("is_ingested", True).order("published_at", desc=False).limit(1).execute()
        if res_ingested.data:
            p = res_ingested.data[0]
            print(f"Oldest Ingested Paper: [{p['published_at']}] {p['title']} ({p['id']})")
        else:
            print("No INGESTED papers found.")

    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(check_oldest_paper())