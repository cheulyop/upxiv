import os
import asyncio
from typing import List, Optional, Dict
from fastapi import FastAPI, HTTPException, Query, BackgroundTasks
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from supabase import create_client, Client
import numpy as np
from embeddings import EmbeddingService
from llm import LLMService
from processor import DocumentProcessor
from ingest_engine import IngestionEngine
from scraper import ArxivScraper
from scheduler import Scheduler
from backfill import BackfillEngine
import uvicorn
from logger import get_logger

import logging
from uvicorn.config import LOGGING_CONFIG

# Configure Uvicorn Log Format to include timestamp
LOGGING_CONFIG["formatters"]["access"]["fmt"] = '%(asctime)s | %(levelname)s | %(client_addr)s - "%(request_line)s" %(status_code)s'
LOGGING_CONFIG["formatters"]["default"]["fmt"] = '%(asctime)s | %(levelname)s | %(message)s'

load_dotenv()

logger = get_logger("API")

# Initialize Supabase and Services
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set in .env")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Helper for Non-Blocking DB Execution
async def db_execute(query_builder):
    """
    Executes a Supabase query in a separate thread to avoid blocking the asyncio event loop.
    """
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, query_builder.execute)

embedding_service = EmbeddingService()
llm_service = LLMService()
doc_processor = DocumentProcessor()
scraper = ArxivScraper()

# Initialize IngestionEngine (Dual Semaphore: 3 for Download, 5 for Process)
ingestion_engine = IngestionEngine(supabase, doc_processor, download_limit=3, process_limit=5, worker_count=5)

# Initialize Scheduler
scheduler = Scheduler(supabase, ingestion_engine, scraper, doc_processor)

# Initialize Backfill Engine
backfill_engine = BackfillEngine(supabase, scraper, doc_processor, ingestion_engine)

# In-memory locks for lazy ingestion
ingestion_locks: Dict[str, asyncio.Lock] = {}

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Session-ID"],
)

# --- Pydantic Models ---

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
    paper_id: Optional[str] = None
    created_at: str
    updated_at: str

class ChatMessage(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    created_at: str

# --- Helper Functions ---

async def trigger_ingestion_task(category: str, limit: int):
    logger.info(f"Triggering background ingestion for {category} (limit={limit})...")
    try:
        loop = asyncio.get_event_loop()
        # Run synchronous scraper in a thread pool to avoid blocking the loop
        papers = await loop.run_in_executor(None, lambda: scraper.fetch_papers(f"cat:{category}", max_results=limit))
        
        logger.info(f"Fetched {len(papers)} papers from ArXiv.")

        if not papers:
            logger.info("No papers found.")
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
                "categories": paper.get("categories", [])
            })
            texts.append(f"{paper['title']}\n\n{paper['abstract']}")
        
        # Generate abstract embeddings (Batch)
        try:
            embeddings = await doc_processor.embed_texts(texts)
            for i, record in enumerate(records):
                if i < len(embeddings):
                    record['embedding'] = embeddings[i]
            
            # Save to DB
            supabase.table("papers").upsert(records).execute()
            logger.info(f"Upserted {len(records)} paper metadata records.")
            
            # 2. Queue for Full Text Processing
            for paper in papers:
                await ingestion_engine.add_job(paper, priority=1)
                
        except Exception as e:
            logger.error(f"Error in metadata upsert/embedding: {e}")

    except Exception as e:
        logger.error(f"CRITICAL ERROR in ingestion task: {e}")
        import traceback
        traceback.print_exc()

# --- Events ---

@app.on_event("startup")
async def startup_event():
    await ingestion_engine.start()
    await scheduler.start()
    await backfill_engine.start()

@app.on_event("shutdown")
async def shutdown_event():
    await backfill_engine.stop()
    await scheduler.stop()
    await ingestion_engine.stop()

# --- Endpoints ---

@app.api_route("/health", methods=["GET", "HEAD"])
def health_check():
    return {"status": "ok"}

@app.get("/system/status")
async def get_system_status():
    try:
        response = await db_execute(supabase.table("system_status").select("value").eq("key", "last_arxiv_check"))
        if response.data:
            return {"last_updated": response.data[0]['value']}
        return {"last_updated": None}
    except Exception as e:
        logger.error(f"Error fetching system status: {e}")
        return {"last_updated": None}

@app.post("/admin/trigger-ingest")
async def trigger_ingest(background_tasks: BackgroundTasks, category: str = "cs.AI", limit: int = 10):
    background_tasks.add_task(trigger_ingestion_task, category, limit)
    return {"status": "started", "message": f"Ingestion triggered for {category} (limit {limit})"}

@app.get("/papers/categories", response_model=List[str])
async def get_categories():
    try:
        response = await db_execute(supabase.table("papers").select("category"))
        categories = sorted(list(set(item['category'] for item in response.data if item.get('category'))))
        return categories
    except Exception as e:
        logger.error(f"Error fetching categories: {e}")
        raise HTTPException(status_code=500, detail=str(e))

import json

# ... (rest of imports)

@app.get("/papers/feed", response_model=List[Paper])
async def get_feed(
    q: Optional[str] = Query(None, description="Search query"),
    category: Optional[str] = Query(None, description="Filter by category"),
    mode: str = Query("latest", description="Feed mode: 'latest' or 'for_you'"),
    user_id: Optional[str] = Query(None, description="User ID for personalization"),
    limit: int = 10,
    offset: int = 0
):
    try:
        if q:
            # 1. ID Prefix Match (Highest Priority)
            # Try to find papers where ID starts with query
            id_matches = []
            try:
                # Basic check to see if q could be an ID part (digits, dot, slash)
                if any(c.isdigit() for c in q):
                    id_res = await db_execute(supabase.table("papers").select("*").ilike("id", f"{q}%").limit(5))
                    id_matches = id_res.data or []
            except Exception as e:
                logger.warning(f"ID search failed: {e}")

            # 2. Hybrid Search (Vector + FTS)
            logger.info(f"Generating embedding for query: {q}")
            query_embedding = await embedding_service.generate_embedding(q, model="solar-embedding-1-large-query")
            
            response = await db_execute(supabase.rpc(
                "match_papers",
                {
                    "query_embedding": query_embedding,
                    "query_text": q,
                    "match_threshold": 0.25,
                    "match_count": limit,
                    "rrf_k": 60
                }
            ))
            
            semantic_matches = response.data or []

            # 3. Merge Results (ID Matches First)
            seen_ids = set()
            papers = []
            
            for p in id_matches:
                if p['id'] not in seen_ids:
                    papers.append(p)
                    seen_ids.add(p['id'])
            
            for p in semantic_matches:
                if p['id'] not in seen_ids:
                    papers.append(p)
                    seen_ids.add(p['id'])
            
            # Respect limit
            papers = papers[:limit]
            
        elif mode == "for_you" and user_id:
             # 1. Get likes
             interactions = await db_execute(supabase.table("interactions").select("paper_id").eq("user_id", user_id).eq("liked", True))
             liked_ids = [i['paper_id'] for i in interactions.data]
             
             if not liked_ids:
                 # Fallback to latest if no likes
                 query_builder = supabase.table("papers").select("*").order("published_at", desc=True).range(offset, offset + limit - 1)
                 if category:
                    query_builder = query_builder.eq("category", category)
                 
                 papers_res = await db_execute(query_builder)
                 papers = papers_res.data
                 # Sanitize categories
                 if papers:
                     for p in papers:
                         if p.get('categories') is None:
                             p['categories'] = [p['category']] if p.get('category') else []
                 return papers
             
             # 2. Get embeddings for recent likes (limit to last 50 to keep it fast)
             recent_liked_ids = liked_ids[-50:] 
             
             papers_with_emb = await db_execute(supabase.table("papers").select("embedding").in_("id", recent_liked_ids))
             
             # FIX: Ensure embeddings are list of floats
             embeddings = []
             for p in papers_with_emb.data:
                 emb = p.get('embedding')
                 if emb:
                     if isinstance(emb, str):
                         try:
                             emb = json.loads(emb)
                         except:
                             continue # Skip malformed
                     embeddings.append(emb)
             
             if not embeddings:
                  # Should not happen if likes exist, but safety check
                  papers_res = await db_execute(supabase.table("papers").select("*").order("published_at", desc=True).limit(limit))
                  papers = papers_res.data
                  # Sanitize categories
                  if papers:
                      for p in papers:
                          if p.get('categories') is None:
                              p['categories'] = [p['category']] if p.get('category') else []
                  return papers

             # 3. Calculate Average Profile
             # Ensure we have a matrix of floats
             embedding_matrix = np.array(embeddings, dtype=float)
             avg_embedding = np.mean(embedding_matrix, axis=0).tolist()
             
             # 4. Search (Fetch more to allow filtering)
             # We want to filter out papers the user has already liked.
             # AND we need to fetch enough to cover the offset since match_papers doesn't support offset directly.
             
             # Heuristic: We need (offset + limit) items *after* filtering. 
             # Since we don't know how many will be filtered, we add a buffer.
             total_needed = offset + limit + len(liked_ids) + 10
             
             # Cap max fetch to avoid performance issues (e.g. 200 items max for personalization)
             MAX_RECOMMENDATIONS = 8
             if total_needed > MAX_RECOMMENDATIONS:
                 total_needed = MAX_RECOMMENDATIONS
             
             # If offset is already beyond our max capability, return empty
             if offset >= MAX_RECOMMENDATIONS:
                 return []
             
             response = await db_execute(supabase.rpc(
                "match_papers",
                {
                    "query_embedding": avg_embedding,
                    "query_text": None, # Pure vector search
                    "match_threshold": 0.20, # Lower threshold for discovery
                    "match_count": total_needed, 
                    "rrf_k": 60
                }
             ))
            
             candidates = response.data
             
             # 5. Filter & Paginate
             valid_papers = []
             liked_set = set(liked_ids)
             
             for p in candidates:
                 # Filter out already liked
                 if p['id'] in liked_set:
                     continue
                 
                 # Filter by category if requested
                 if category and p['category'] != category:
                     continue
                     
                 valid_papers.append(p)
             
             # Apply Offset & Limit to the filtered list
             # If we don't have enough papers to satisfy the offset, this returns empty []
             papers = valid_papers[offset : offset + limit]

        else:
            # Standard Fetch (Latest)
            query_builder = supabase.table("papers").select("*").order("published_at", desc=True).range(offset, offset + limit - 1)
            
            if category:
                query_builder = query_builder.eq("category", category)
                
            response = await db_execute(query_builder)
            papers = response.data

        # Sanitize categories
        if papers:
            for p in papers:
                if p.get('categories') is None:
                    p['categories'] = [p['category']] if p.get('category') else []

        return papers
        
    except Exception as e:
        logger.error(f"Error fetching feed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/papers/{paper_id}", response_model=Paper)
async def get_paper(paper_id: str):
    try:
        response = await db_execute(supabase.table("papers").select("*").eq("id", paper_id))
        if not response.data:
            raise HTTPException(status_code=404, detail="Paper not found")
            
        paper = response.data[0]
        
        # Sanitize categories
        if paper.get('categories') is None:
             paper['categories'] = [paper['category']] if paper.get('category') else []
        
        # Lazy Ingestion Check
        full_text = paper.get('full_text')
        logger.info(f"[{paper_id}] Get Paper. FullText: {bool(full_text)}, Ingested: {paper.get('is_ingested')}")
        
        # Case 1: No text at all -> Full Ingestion
        if not full_text and paper.get('pdf_url'):
            if paper_id not in ingestion_locks:
                ingestion_locks[paper_id] = asyncio.Lock()
            
            async with ingestion_locks[paper_id]:
                # Re-check
                check = await db_execute(supabase.table("papers").select("full_text").eq("id", paper_id))
                if check.data and check.data[0].get('full_text'):
                    paper['full_text'] = check.data[0]['full_text']
                else:
                    logger.info(f"Triggering HIGH PRIORITY ingestion for {paper_id}...")
                    # Add to queue with Priority 0 (Highest)
                    await ingestion_engine.add_job(paper, priority=0)
                    
                    # Poll for completion (Poll DB)
                    # Poll every 1s for up to 45s
                    for _ in range(45):
                        await asyncio.sleep(1)
                        check = await db_execute(supabase.table("papers").select("full_text").eq("id", paper_id))
                        if check.data and check.data[0].get('full_text'):
                            paper['full_text'] = check.data[0]['full_text']
                            paper['is_ingested'] = True
                            break

        # Case 2: Text exists but chunks might be missing (Repair)
        elif full_text:
            chunk_check = await db_execute(supabase.table("paper_chunks").select("id", count="exact").eq("paper_id", paper_id).limit(1))
            
            # Auto-heal: If text and chunks exist but is_ingested is False, fix it.
            if chunk_check.count > 0 and not paper.get('is_ingested'):
                logger.info(f"[{paper_id}] Found inconsistent state (Text+Chunks but is_ingested=False). Auto-healing...")
                await db_execute(supabase.table("papers").update({"is_ingested": True}).eq("id", paper_id))
                paper['is_ingested'] = True
            
            elif chunk_check.count == 0:
                logger.info(f"[{paper_id}] Text exists but chunks missing. Triggering repair...")
                if paper_id not in ingestion_locks:
                    ingestion_locks[paper_id] = asyncio.Lock()
                
                async with ingestion_locks[paper_id]:
                    chunk_check_2 = await db_execute(supabase.table("paper_chunks").select("id", count="exact").eq("paper_id", paper_id).limit(1))
                    if chunk_check_2.count == 0:
                        await doc_processor.create_and_save_chunks(paper_id, full_text, supabase)
                        logger.info(f"[{paper_id}] Repair complete.")
        
        return paper
    except Exception as e:
        logger.error(f"Error fetching paper {paper_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/papers/feedback")
async def submit_feedback(feedback: FeedbackRequest):
    try:
        existing = await db_execute(supabase.table("interactions").select("*").eq("user_id", feedback.user_id).eq("paper_id", feedback.paper_id))
        
        if existing.data:
            response = await db_execute(supabase.table("interactions").update({"liked": feedback.liked}).eq("id", existing.data[0]['id']))
        else:
            response = await db_execute(supabase.table("interactions").insert({
                "user_id": feedback.user_id,
                "paper_id": feedback.paper_id,
                "liked": feedback.liked
            }))
            
        return {"status": "success", "data": response.data}
    except Exception as e:
        logger.error(f"Error submitting feedback: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/library", response_model=List[Paper])
async def get_library(user_id: str = Query(..., description="User ID")):
    try:
        interactions = await db_execute(supabase.table("interactions").select("paper_id").eq("user_id", user_id).eq("liked", True))
        
        if not interactions.data:
            return []
            
        paper_ids = [item['paper_id'] for item in interactions.data]
        
        response = await db_execute(supabase.table("papers").select("*").in_("id", paper_ids))
        
        # Sanitize categories
        papers = response.data
        if papers:
             for p in papers:
                 if p.get('categories') is None:
                     p['categories'] = [p['category']] if p.get('category') else []
                     
        return papers
    except Exception as e:
        logger.error(f"Error fetching library for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/chat/sessions", response_model=List[ChatSession])
async def get_chat_sessions(user_id: str = Query(..., description="User ID")):
    try:
        response = await db_execute(supabase.table("chat_sessions").select("*").eq("user_id", user_id).order("updated_at", desc=True))
        return response.data
    except Exception as e:
        logger.error(f"Error fetching chat sessions: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/chat/sessions/{session_id}/messages", response_model=List[ChatMessage])
async def get_chat_messages(session_id: str):
    try:
        response = await db_execute(supabase.table("chat_messages").select("*").eq("session_id", session_id).order("created_at", desc=False))
        return response.data
    except Exception as e:
        logger.error(f"Error fetching chat messages: {e}")
        raise HTTPException(status_code=500, detail=str(e))

import aiohttp

@app.delete("/chat/sessions/{session_id}")
async def delete_chat_session(session_id: str, user_id: str = Query(..., description="User ID for verification")):
    try:
        # Verify ownership by including user_id in the delete query
        response = await db_execute(supabase.table("chat_sessions").delete().eq("id", session_id).eq("user_id", user_id))
        
        # Check if anything was deleted (Supabase returns the deleted rows)
        if not response.data:
             raise HTTPException(status_code=404, detail="Session not found or not authorized")
             
        return {"status": "success", "deleted_id": session_id}
    except Exception as e:
        logger.error(f"Error deleting chat session: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/papers/{paper_id}/pdf")
async def proxy_pdf(paper_id: str):
    try:
        # 1. Get PDF URL
        res = await db_execute(supabase.table("papers").select("pdf_url").eq("id", paper_id))
        if not res.data or not res.data[0].get('pdf_url'):
            raise HTTPException(status_code=404, detail="Paper or PDF URL not found")
        
        target_url = res.data[0]['pdf_url']
        
        # 2. Stream from ArXiv
        # We use a custom user agent to be polite
        async def stream_pdf():
            # Enforce global rate limit (shared with ingestion engine)
            await ingestion_engine.enforce_rate_limit()
            
            async with aiohttp.ClientSession() as session:
                async with session.get(target_url, headers={"User-Agent": "ArXiv-Recommender/1.0"}) as resp:
                    if resp.status != 200:
                        raise HTTPException(status_code=resp.status, detail="Failed to fetch PDF from source")
                    async for chunk in resp.content.iter_chunked(1024):
                        yield chunk

        return StreamingResponse(stream_pdf(), media_type="application/pdf")

    except HTTPException as he:
        raise he
    except Exception as e:
        logger.error(f"Error proxying PDF for {paper_id}: {e}")
        raise HTTPException(status_code=500, detail="Internal Server Error proxying PDF")

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        context_text = None
        rag_context = None
        
        # 1. Fetch Paper Context
        if request.paper_id:
            paper_res = await db_execute(supabase.table("papers").select("title, abstract, full_text").eq("id", request.paper_id))
            if paper_res.data:
                p = paper_res.data[0]
                content = p.get('full_text') or p.get('abstract')
                context_text = f"Title: {p['title']}\nContent: {content}"

        # 2. Global Mode RAG
        if request.mode == "global" and request.messages:
            last_msg = request.messages[-1]['content']
            query_embedding = await embedding_service.generate_embedding(last_msg, model="solar-embedding-1-large-query")
            
            rag_context_parts = []
            seen_paper_ids = set()
            
            # A. Full Text Search
            chunk_res = await db_execute(supabase.rpc(
                "match_paper_chunks",
                {
                    "query_embedding": query_embedding,
                    "match_threshold": 0.35,
                    "match_count": 5
                }
            ))
            
            if chunk_res.data:
                for c in chunk_res.data:
                    if request.paper_id and c['paper_id'] == request.paper_id:
                        continue
                    rag_context_parts.append(f"- [FullText: {c['paper_title']}] ...{c['content']}...")
                    seen_paper_ids.add(c['paper_id'])

            # B. Abstract Search
            abstract_res = await db_execute(supabase.rpc(
                "match_papers",
                {
                    "query_embedding": query_embedding,
                    "query_text": last_msg,
                    "match_threshold": 0.25,
                    "match_count": 8,
                    "rrf_k": 60
                }
            ))
            
            if abstract_res.data:
                for p in abstract_res.data:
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
                title = request.messages[0]['content'][:30] + "..." if request.messages else "New Chat"
                session_res = await db_execute(supabase.table("chat_sessions").insert({
                    "user_id": request.user_id,
                    "title": title,
                    "paper_id": request.paper_id
                }))
                if session_res.data:
                    session_id = session_res.data[0]['id']
            
            if request.messages:
                last_user_msg = request.messages[-1]
                if last_user_msg['role'] == 'user':
                    await db_execute(supabase.table("chat_messages").insert({
                        "session_id": session_id,
                        "role": "user",
                        "content": last_user_msg['content']
                    }))

        # 4. Stream Response & Save Assistant Message
        async def stream_and_save():
            full_response = ""
            async for chunk in llm_service.chat_stream(request.messages, context_text, rag_context):
                full_response += chunk
                yield chunk
            
            if session_id:
                try:
                    await db_execute(supabase.table("chat_messages").insert({
                        "session_id": session_id,
                        "role": "assistant",
                        "content": full_response
                    }))
                    await db_execute(supabase.table("chat_sessions").update({
                        "updated_at": "now()"
                    }).eq("id", session_id))
                except Exception as save_err:
                    logger.error(f"Error saving assistant message: {save_err}")

        return StreamingResponse(
            stream_and_save(),
            media_type="text/event-stream",
            headers={"X-Session-ID": session_id} if session_id else {}
        )

    except Exception as e:
        logger.error(f"Chat Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
