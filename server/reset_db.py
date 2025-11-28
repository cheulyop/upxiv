import os
import asyncio
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set in .env")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

async def reset_database():
    print("WARNING: This will wipe all 'papers', 'interactions', and 'paper_chunks' data.")
    confirm = input("Are you sure? (y/n): ")
    if confirm.lower() != 'y':
        print("Aborted.")
        return

    print("Deleting data...")
    
    # Order matters due to foreign keys
    try:
        # Delete interactions first (depends on papers)
        supabase.table("interactions").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        print("✓ Interactions cleared")

        # Delete chunks (depends on papers)
        supabase.table("paper_chunks").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        print("✓ Paper chunks cleared")

        # Delete papers
        supabase.table("papers").delete().neq("id", "EMPTY").execute()
        print("✓ Papers cleared")

        print("\nDatabase reset complete.")
        
    except Exception as e:
        print(f"Error resetting database: {e}")

if __name__ == "__main__":
    asyncio.run(reset_database())
