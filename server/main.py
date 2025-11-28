import os
import asyncio
from typing import List, Optional, Dict
from fastapi import FastAPI, HTTPException, Query, BackgroundTasks
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from supabase import create_client, Client
from embeddings import EmbeddingService
from llm import LLMService
from processor import DocumentProcessor
from ingest_engine import IngestionEngine
from scraper import ArxivScraper
from scheduler import Scheduler

load_dotenv()

# Initialize Supabase and Services
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set in .env")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
embedding_service = EmbeddingService()
llm_service = LLMService()
doc_processor = DocumentProcessor()
scraper = ArxivScraper()

# Initialize Ingestion Engine (Concurrency = 3 to be safe with rate limits)
ingestion_engine = IngestionEngine(supabase, doc_processor, concurrency_limit=3)

# Initialize Scheduler
scheduler = Scheduler(supabase, ingestion_engine, scraper, doc_processor)

# In-memory locks for lazy ingestion (Legacy/Fallback)
ingestion_locks: Dict[str, asyncio.Lock] = {}

app = FastAPI()

@app.on_event("startup")
async def startup_event():
    await ingestion_engine.start()
    await scheduler.start()
    # Optional: Auto-trigger ingestion on startup
    # asyncio.create_task(trigger_ingestion_task("cs.AI", 20))

@app.on_event("shutdown")
async def shutdown_event():
    await scheduler.stop()
    await ingestion_engine.stop()

async def trigger_ingestion_task(category: str, limit: int):
    print(f"Triggering background ingestion for {category} (limit={limit})...")
    papers = scraper.fetch_papers(f"cat:{category}", max_results=limit)
    
    # 1. Save Metadata First (Sync Feed)
    records = []
    for paper in papers:
        records.append({
            "id": paper["id"],
            "title": paper["title"],
            "abstract": paper["abstract"],
            "authors": paper["authors"],
            "published_at": paper["published_at"].isoformat(),
            "updated_at": paper["updated_at"].isoformat(),
            "pdf_url": paper["pdf_url"],
            "category": paper["category"],
            # No embedding for abstract yet to save time? 
            # Actually, we should generate abstract embedding for Layer 1 Search.
        })
    
    # Generate abstract embeddings (Batch)
    # We can do this here or let the engine handle it. 
    # For now, let's keep the legacy flow: Ingest metadata + abstract embedding immediately.
    # Then queue for full text.
    
    # Note: To keep startup fast, we might want to defer even abstract embedding?
    # Let's stick to the plan: Feed visible immediately.
    
    # TODO: Refactor abstract embedding to be efficient. For now, skipping abstract embedding 
    # here implies "match_papers" won't work for these until we run ingest.py logic.
    # A better approach: The IngestionEngine only handles PDF processing.
    # We need a "MetadataIngestor" too.
    
    # Let's just push to queue for now. The feed reads from DB. 
    # If DB is empty, feed is empty.
    # We need to INSERT metadata into DB first.
    
    # ... (Upsert Metadata Logic) ...
    # Reuse logic from ingest.py but simplified
    texts = [f"{p['title']}\n\n{p['abstract']}" for p in papers]
    try:
        embeddings = await doc_processor.embed_texts(texts) # Reuse processor's embedder
        for i, record in enumerate(records):
            if i < len(embeddings):
                record['embedding'] = embeddings[i]
        
        # Save to DB
        supabase.table("papers").upsert(records).execute()
        print(f"Upserted {len(records)} paper metadata records.")
        
        # 2. Queue for Full Text Processing
        for paper in papers:
            await ingestion_engine.add_job(paper)
            
    except Exception as e:
        print(f"Error in trigger task: {e}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ... (Rest of Pydantic Models) ...


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Models
class Paper(BaseModel):
    id: str
    title: str
    abstract: str
    authors: List[str]
    published_at: str
    pdf_url: str
    category: str
    categories: List[str] = []
    similarity: Optional[float] = None
    full_text: Optional[str] = None
    is_ingested: bool = False

class FeedbackRequest(BaseModel):
    user_id: str
    paper_id: str
    liked: bool

class ChatRequest(BaseModel):
    messages: List[Dict[str, str]]
    mode: str = "paper" # "paper" or "global"
    paper_id: Optional[str] = None
    user_id: Optional[str] = None
    session_id: Optional[str] = None

class ChatSession(BaseModel):
    id: str
    user_id: str
    title: str
    mode: str
    paper_id: Optional[str] = None
    created_at: str
    updated_at: str

class ChatMessage(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    created_at: str

@app.post("/admin/trigger-ingest")
async def trigger_ingest(background_tasks: BackgroundTasks, category: str = "cs.AI", limit: int = 10):
    background_tasks.add_task(trigger_ingestion_task, category, limit)
    return {"status": "started", "message": f"Ingestion triggered for {category} (limit {limit})"}

@app.get("/chat/sessions", response_model=List[ChatSession])
async def get_chat_sessions(user_id: str = Query(..., description="User ID")):
    try:
        response = supabase.table("chat_sessions").select("*").eq("user_id", user_id).order("updated_at", desc=True).execute()
        return response.data
    except Exception as e:
        print(f"Error fetching chat sessions: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/chat/sessions/{session_id}/messages", response_model=List[ChatMessage])
async def get_chat_messages(session_id: str):
    try:
        response = supabase.table("chat_messages").select("*").eq("session_id", session_id).order("created_at", asc=True).execute()
        return response.data
    except Exception as e:
        print(f"Error fetching chat messages: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        context_text = None
        rag_context = None
        
        # 1. Fetch Paper Context (if in paper mode or just starting)
        if request.paper_id:
            paper_res = supabase.table("papers").select("title, abstract, full_text").eq("id", request.paper_id).execute()
            if paper_res.data:
                p = paper_res.data[0]
                # Prefer full_text, fallback to abstract
                content = p.get('full_text') or p.get('abstract')
                context_text = f"Title: {p['title']}\nContent: {content}"

        # 2. Global Mode RAG (if applicable)
        if request.mode == "global" and request.messages:
            last_msg = request.messages[-1]['content']
            
            # Hybrid Search against 'paper_chunks' (Layer 1: Deep Content)
            query_embedding = embedding_service.generate_embedding(last_msg, model="solar-embedding-1-large-query")
            
            rag_context_parts = []
            seen_paper_ids = set()
            
            # A. Full Text Search
            chunk_res = supabase.rpc(
                "match_paper_chunks",
                {
                    "query_embedding": query_embedding,
                    "match_threshold": 0.35,
                    "match_count": 5
                }
            ).execute()
            
            if chunk_res.data:
                for c in chunk_res.data:
                    # Skip current paper if we are in mixed mode (rare)
                    if request.paper_id and c['paper_id'] == request.paper_id:
                        continue
                        
                    rag_context_parts.append(f"- [FullText: {c['paper_title']}] ...{c['content']}...")
                    seen_paper_ids.add(c['paper_id'])

            # B. Abstract Search (Layer 2: Breadth / Un-ingested papers)
            # We fetch more here to fill the gaps
            abstract_res = supabase.rpc(
                "match_papers",
                {
                    "query_embedding": query_embedding,
                    "query_text": last_msg, # FTS param if needed, but RPC might not use it if we didn't update signature
                    "match_threshold": 0.25,
                    "match_count": 8,
                    "rrf_k": 60
                }
            ).execute()
            
            if abstract_res.data:
                for p in abstract_res.data:
                    # distinct check
                    if p['id'] in seen_paper_ids:
                        continue
                    if request.paper_id and p['id'] == request.paper_id:
                        continue
                        
                    rag_context_parts.append(f"- [Abstract: {p['title']}] {p['abstract']}")
                    seen_paper_ids.add(p['id'])

            if rag_context_parts:
                rag_context = "\n".join(rag_context_parts)

        # 3. Handle History Saving
        session_id = request.session_id
        if request.user_id:
            if not session_id:
                # Create new session
                title = request.messages[0]['content'][:30] + "..." if request.messages else "New Chat"
                session_res = supabase.table("chat_sessions").insert({
                    "user_id": request.user_id,
                    "title": title,
                    "mode": request.mode,
                    "paper_id": request.paper_id
                }).execute()
                if session_res.data:
                    session_id = session_res.data[0]['id']
            
            # Save User Message
            if request.messages:
                last_user_msg = request.messages[-1]
                if last_user_msg['role'] == 'user':
                    supabase.table("chat_messages").insert({
                        "session_id": session_id,
                        "role": "user",
                        "content": last_user_msg['content']
                    }).execute()

        # 4. Stream Response & Save Assistant Message
        async def stream_and_save():
            full_response = ""
            async for chunk in llm_service.chat_stream(request.messages, context_text, rag_context):
                full_response += chunk
                yield chunk
            
            # Save assistant message after stream ends
            if session_id:
                try:
                    supabase.table("chat_messages").insert({
                        "session_id": session_id,
                        "role": "assistant",
                        "content": full_response
                    }).execute()
                    # Update session updated_at
                    supabase.table("chat_sessions").update({
                        "updated_at": "now()"
                    }).eq("id", session_id).execute()
                except Exception as save_err:
                    print(f"Error saving assistant message: {save_err}")

        return StreamingResponse(
            stream_and_save(),
            media_type="text/event-stream",
            headers={"X-Session-ID": session_id} if session_id else {}
        )

    except Exception as e:
        print(f"Chat Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.on_event("startup")
async def startup_event():
    await ingestion_engine.start()

@app.on_event("shutdown")
async def shutdown_event():
    await ingestion_engine.stop()

async def trigger_ingestion_task(category: str, limit: int):
    print(f"Triggering background ingestion for {category} (limit={limit})...", flush=True)
    try:
        loop = asyncio.get_event_loop()
        # Run synchronous scraper in a thread pool to avoid blocking the loop
        papers = await loop.run_in_executor(None, lambda: scraper.fetch_papers(f"cat:{category}", max_results=limit))
        
        print(f"Fetched {len(papers)} papers from ArXiv.", flush=True)

        if not papers:
            print("No papers found.", flush=True)
            return

        # 1. Save Metadata First (Sync Feed)
        records = []
        texts = []
        for paper in papers:
            records.append({
                "id": paper["id"],
                "title": paper["title"],
                "abstract": paper["abstract"],
                "authors": paper["authors"],
                "published_at": paper["published_at"].isoformat(),
                "updated_at": paper["updated_at"].isoformat(),
                "pdf_url": paper["pdf_url"],
                "category": paper["category"],
            })
            texts.append(f"{paper['title']}\n\n{paper['abstract']}")
        
        # Generate abstract embeddings (Batch)
        # We reuse the processor's embedder which expects a list of strings
        try:
            embeddings = await doc_processor.embed_texts(texts)
            for i, record in enumerate(records):
                if i < len(embeddings):
                    record['embedding'] = embeddings[i]
            
            # Save to DB
            # Use run_in_executor if supabase client is sync, but for upsert it's usually fast enough.
            # Ideally: await loop.run_in_executor(None, lambda: supabase.table("papers").upsert(records).execute())
            supabase.table("papers").upsert(records).execute()
            print(f"Upserted {len(records)} paper metadata records.", flush=True)
            
            # 2. Queue for Full Text Processing
            for paper in papers:
                await ingestion_engine.add_job(paper)
                
        except Exception as e:
            print(f"Error in metadata upsert/embedding: {e}", flush=True)

    except Exception as e:
        print(f"CRITICAL ERROR in ingestion task: {e}", flush=True)
        import traceback
        traceback.print_exc()

@app.get("/system/status")
async def get_system_status():
    try:
        response = supabase.table("system_status").select("value").eq("key", "last_arxiv_check").execute()
        if response.data:
            return {"last_updated": response.data[0]['value']}
        return {"last_updated": None}
    except Exception as e:
        print(f"Error fetching system status: {e}")
        return {"last_updated": None}

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.get("/papers/categories", response_model=List[str])
async def get_categories():
    try:
        # Fetch unique categories
        # Note: Ideally this would be a distinct query or separate table. 
        # For MVP with Supabase, we fetch category column and dedup in python or use a view.
        # Efficient way with PostgREST syntax if supported by client: select('category').distinct() - usually requires .csv() or similar.
        # Let's just fetch all categories for now (MVP scale) and dedup.
        
        response = supabase.table("papers").select("category").execute()
        categories = sorted(list(set(item['category'] for item in response.data if item.get('category'))))
        return categories
    except Exception as e:
        print(f"Error fetching categories: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/papers/feed", response_model=List[Paper])
async def get_feed(
    q: Optional[str] = Query(None, description="Search query"),
    category: Optional[str] = Query(None, description="Filter by category"),
    limit: int = 10,
    offset: int = 0
):
    try:
        if q:
            # Hybrid Search (Vector + FTS)
            # Note: Pagination for vector search is complex/expensive. 
            # We currently return top 'limit' matches. Offset is ignored for now.
            print(f"Generating embedding for query: {q}")
            query_embedding = embedding_service.generate_embedding(q, model="solar-embedding-1-large-query")
            
            response = supabase.rpc(
                "match_papers",
                {
                    "query_embedding": query_embedding,
                    "query_text": q,
                    "match_threshold": 0.25,
                    "match_count": limit,
                    "rrf_k": 60
                }
            ).execute()
            
            papers = response.data
        else:
            # Standard Fetch (Latest) with Pagination
            query_builder = supabase.table("papers").select("*").order("published_at", desc=True).range(offset, offset + limit - 1)
            
            if category:
                query_builder = query_builder.eq("category", category)
                
            response = query_builder.execute()
            papers = response.data

        # Map to Pydantic model (Supabase returns dicts)
        return papers
        
    except Exception as e:
        print(f"Error fetching feed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/papers/feedback")
async def submit_feedback(feedback: FeedbackRequest):
    try:
        # Check if interaction exists
        existing = supabase.table("interactions").select("*").eq("user_id", feedback.user_id).eq("paper_id", feedback.paper_id).execute()
        
        if existing.data:
            # Update
            response = supabase.table("interactions").update({"liked": feedback.liked}).eq("id", existing.data[0]['id']).execute()
        else:
            # Insert
            response = supabase.table("interactions").insert({
                "user_id": feedback.user_id,
                "paper_id": feedback.paper_id,
                "liked": feedback.liked
            }).execute()
            
        return {"status": "success", "data": response.data}
    except Exception as e:
        print(f"Error submitting feedback: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/papers/{paper_id}", response_model=Paper)
async def get_paper(paper_id: str):
    try:
        response = supabase.table("papers").select("*").eq("id", paper_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Paper not found")
            
        paper = response.data[0]
        
        # Lazy Ingestion Check
        full_text = paper.get('full_text')
        
        # Case 1: No text at all -> Full Ingestion
        if not full_text and paper.get('pdf_url'):
            if paper_id not in ingestion_locks:
                ingestion_locks[paper_id] = asyncio.Lock()
            
            async with ingestion_locks[paper_id]:
                # Re-check
                check = supabase.table("papers").select("full_text").eq("id", paper_id).execute()
                if check.data and check.data[0].get('full_text'):
                    paper['full_text'] = check.data[0]['full_text']
                else:
                    print(f"Triggering ingestion for {paper_id}...")
                    new_full_text = await doc_processor.process_and_save(paper_id, paper['pdf_url'], supabase)
                    if new_full_text:
                        paper['full_text'] = new_full_text

        # Case 2: Text exists but chunks might be missing (Repair)
        elif full_text:
            # Quick check for chunks
            # Note: count='exact', head=True is efficient (SELECT count(*) ...)
            chunk_check = supabase.table("paper_chunks").select("id", count="exact").eq("paper_id", paper_id).limit(1).execute()
            if chunk_check.count == 0:
                print(f"[{paper_id}] Text exists but chunks missing. Triggering repair...")
                if paper_id not in ingestion_locks:
                    ingestion_locks[paper_id] = asyncio.Lock()
                
                async with ingestion_locks[paper_id]:
                    # Re-check inside lock
                    chunk_check_2 = supabase.table("paper_chunks").select("id", count="exact").eq("paper_id", paper_id).limit(1).execute()
                    if chunk_check_2.count == 0:
                        await doc_processor.create_and_save_chunks(paper_id, full_text, supabase)
                        print(f"[{paper_id}] Repair complete.")
        
        return paper
    except Exception as e:
        print(f"Error fetching paper {paper_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/library", response_model=List[Paper])
async def get_library(user_id: str = Query(..., description="User ID")):
    try:
        # Fetch liked paper IDs
        interactions = supabase.table("interactions").select("paper_id").eq("user_id", user_id).eq("liked", True).execute()
        
        if not interactions.data:
            return []
            
        paper_ids = [item['paper_id'] for item in interactions.data]
        
        # Fetch papers
        response = supabase.table("papers").select("*").in_("id", paper_ids).execute()
        return response.data
    except Exception as e:
        print(f"Error fetching library for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        context_text = None
        rag_context = None
        
        # 1. Fetch Paper Context (if in paper mode or just starting)
        if request.paper_id:
            paper_res = supabase.table("papers").select("title, abstract, full_text").eq("id", request.paper_id).execute()
            if paper_res.data:
                p = paper_res.data[0]
                # Prefer full_text, fallback to abstract
                content = p.get('full_text') or p.get('abstract')
                context_text = f"Title: {p['title']}\nContent: {content}"

        # 2. Global Mode RAG (if applicable)
        if request.mode == "global" and request.messages:
            last_msg = request.messages[-1]['content']
            
            # Hybrid Search against 'paper_chunks' (Layer 1: Deep Content)
            query_embedding = embedding_service.generate_embedding(last_msg, model="solar-embedding-1-large-query")
            
            rag_context_parts = []
            seen_paper_ids = set()
            
            # A. Full Text Search
            chunk_res = supabase.rpc(
                "match_paper_chunks",
                {
                    "query_embedding": query_embedding,
                    "match_threshold": 0.35,
                    "match_count": 5
                }
            ).execute()
            
            if chunk_res.data:
                for c in chunk_res.data:
                    # Skip current paper if we are in mixed mode (rare)
                    if request.paper_id and c['paper_id'] == request.paper_id:
                        continue
                        
                    rag_context_parts.append(f"- [FullText: {c['paper_title']}] ...{c['content']}...")
                    seen_paper_ids.add(c['paper_id'])

            # B. Abstract Search (Layer 2: Breadth / Un-ingested papers)
            # We fetch more here to fill the gaps
            abstract_res = supabase.rpc(
                "match_papers",
                {
                    "query_embedding": query_embedding,
                    "query_text": last_msg, # FTS param if needed, but RPC might not use it if we didn't update signature
                    "match_threshold": 0.25,
                    "match_count": 8,
                    "rrf_k": 60
                }
            ).execute()
            
            if abstract_res.data:
                for p in abstract_res.data:
                    # distinct check
                    if p['id'] in seen_paper_ids:
                        continue
                    if request.paper_id and p['id'] == request.paper_id:
                        continue
                        
                    rag_context_parts.append(f"- [Abstract: {p['title']}] {p['abstract']}")
                    seen_paper_ids.add(p['id'])

            if rag_context_parts:
                rag_context = "\n".join(rag_context_parts)

        # 3. Stream Response
        return StreamingResponse(
            llm_service.chat_stream(request.messages, context_text, rag_context),
            media_type="text/event-stream"
        )

    except Exception as e:
        print(f"Chat Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
