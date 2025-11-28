import os
import asyncio
from typing import List
from dotenv import load_dotenv
from supabase import create_client, Client
from scraper import ArxivScraper
from embeddings import EmbeddingService

load_dotenv()

# Supabase setup
url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")

if not url or not key:
    raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")

supabase: Client = create_client(url, key)
scraper = ArxivScraper()
embedding_service = EmbeddingService()

async def ingest_papers(category: str = "cs.AI", max_results: int = 10):
    print(f"Starting ingestion for {category}...")
    
    # 1. Fetch Papers
    print("Fetching papers from ArXiv...")
    papers = scraper.fetch_papers(f"cat:{category}", max_results=max_results)
    print(f"Fetched {len(papers)} papers.")

    if not papers:
        return

    # 2. Prepare Data for Supabase
    records = []
    texts_to_embed = []
    
    for paper in papers:
        # Create a text representation for embedding (Title + Abstract)
        # We can also include authors or category if needed
        text_for_embedding = f"{paper['title']}\n\n{paper['abstract']}"
        texts_to_embed.append(text_for_embedding)
        
        records.append({
            "id": paper["id"],
            "title": paper["title"],
            "abstract": paper["abstract"],
            "authors": paper["authors"],
            "published_at": paper["published_at"].isoformat(),
            "updated_at": paper["updated_at"].isoformat(),
            "pdf_url": paper["pdf_url"],
            "category": paper["category"],
            # embedding will be added in the next step
        })

    # 3. Generate Embeddings
    print("Generating embeddings...")
    try:
        embeddings = embedding_service.generate_embeddings(texts_to_embed)
        
        for i, record in enumerate(records):
            record["embedding"] = embeddings[i]
            
        print("Embeddings generated.")
    except Exception as e:
        print(f"Error generating embeddings: {e}")
        return

    # 4. Upsert to Supabase
    print("Saving to Supabase...")
    try:
        # Note: Upsert handles duplicates. Overlap between categories is common.
        data = supabase.table("papers").upsert(records).execute()
        
        # Check if data.data is list or dict (depends on client version)
        saved_papers = data.data if hasattr(data, 'data') else data[1]
        
        print(f"Batch complete. Upserted {len(saved_papers)} papers.")
        print("   (Note: Total count in DB may be less than sum of batches due to category overlap)")
        
        for p in saved_papers:
            print(f"   - [{p['id']}] {p['title'][:60]}...")
            
    except Exception as e:
        print(f"Error saving to Supabase: {e}")

if __name__ == "__main__":
    # Run async main
    asyncio.run(ingest_papers(category="cs.AI", max_results=5))
    asyncio.run(ingest_papers(category="cs.LG", max_results=5))
