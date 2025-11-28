import os
import asyncio
from typing import List
from dotenv import load_dotenv
from supabase import create_client, Client
from processor import DocumentProcessor

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Concurrency Limit (Upstage Rate Limits)
MAX_CONCURRENT_DOCS = 3
sem = asyncio.Semaphore(MAX_CONCURRENT_DOCS)

processor = DocumentProcessor()

async def process_single_paper(paper: dict):
    """
    Full pipeline for a single paper: Download -> Parse -> Chunk -> Embed -> Save.
    """
    paper_id = paper['id']
    pdf_url = paper['pdf_url']
    
    print(f"[{paper_id}] Starting processing...")
    
    async with sem:
        # 1. Download
        pdf_bytes = await processor.download_pdf(pdf_url)
        if not pdf_bytes:
            print(f"[{paper_id}] Failed to download PDF.")
            return

        # 2. Parse (Document Parse)
        markdown_text = await processor.parse_with_upstage(pdf_bytes, filename=f"{paper_id}.pdf")
        if not markdown_text:
            print(f"[{paper_id}] Failed to parse PDF.")
            return
            
        # 3. Save Full Text (Immediate Checkpoint)
        try:
            supabase.table("papers").update({"full_text": markdown_text}).eq("id", paper_id).execute()
            print(f"[{paper_id}] Saved full text.")
        except Exception as e:
            print(f"[{paper_id}] DB Error saving full text: {e}")
            return

        # 4. Chunk
        chunks = processor.chunk_markdown(markdown_text)
        print(f"[{paper_id}] Generated {len(chunks)} chunks.")
        
        if not chunks:
            return

        # 5. Embed Chunks (Batch)
        chunk_texts = [c['content'] for c in chunks]
        embeddings = await processor.embed_texts(chunk_texts)
        
        if len(embeddings) != len(chunks):
            print(f"[{paper_id}] Mismatch in embedding count. Skipping chunks.")
            return

        # 6. Prepare Records
        chunk_records = []
        for i, chunk in enumerate(chunks):
            chunk_records.append({
                "paper_id": paper_id,
                "content": chunk['content'],
                "metadata": chunk['metadata'],
                "embedding": embeddings[i],
                "chunk_index": i
            })

        # 7. Batch Insert Chunks
        try:
            # Supabase/PostgREST has a limit on payload size, so batch insert in groups of 50 if needed.
            # For now, let's try all at once per paper.
            supabase.table("paper_chunks").insert(chunk_records).execute()
            print(f"[{paper_id}] Successfully ingested {len(chunk_records)} chunks.")
        except Exception as e:
            print(f"[{paper_id}] DB Error inserting chunks: {e}")

async def main():
    # 1. Fetch papers that need processing (where full_text is null)
    # Note: For hackathon, we might want to process ALL papers or specific ones.
    # Here we process papers where full_text is null.
    print("Fetching papers to process...")
    response = supabase.table("papers").select("id, pdf_url").is_("full_text", "null").limit(10).execute()
    papers = response.data
    
    if not papers:
        print("No papers pending processing.")
        return

    print(f"Found {len(papers)} papers pending.")
    
    # 2. Schedule Tasks
    tasks = [process_single_paper(p) for p in papers]
    
    # 3. Run
    await asyncio.gather(*tasks)
    print("Ingestion batch complete.")

if __name__ == "__main__":
    asyncio.run(main())
