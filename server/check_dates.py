import asyncio
import os
from supabase import create_client, Client
from dotenv import load_dotenv

# Load environment variables
load_dotenv(".env")

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")

if not url or not key:
    print("Error: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not found in .env")
    exit(1)

supabase: Client = create_client(url, key)

async def check_dates():
    try:
        print("Querying top 5 papers by published_at...")
        response = supabase.table("papers").select("id, title, published_at").order("published_at", desc=True).limit(5).execute()
        
        for paper in response.data:
            print(f"Date: {paper['published_at']} | Title: {paper['title']}")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(check_dates())
