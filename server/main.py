import os
from typing import List, Optional, Dict
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from supabase import create_client, Client
from embeddings import EmbeddingService
from llm import LLMService
from processor import DocumentProcessor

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

app = FastAPI()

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
    similarity: Optional[float] = None
    full_text: Optional[str] = None

class FeedbackRequest(BaseModel):
    user_id: str
    paper_id: str
    liked: bool

class ChatRequest(BaseModel):
    messages: List[Dict[str, str]]
    mode: str = "paper" # "paper" or "global"
    paper_id: Optional[str] = None

@app.get("/")
def read_root():
    return {"message": "Welcome to ArXiv Recommender API"}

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
    limit: int = 10
):
    try:
        if q:
            # Hybrid Search (Vector + FTS)
            print(f"Generating embedding for query: {q}")
            query_embedding = embedding_service.generate_embedding(q, model="solar-embedding-1-large-query")
            
            response = supabase.rpc(
                "match_papers",
                {
                    "query_embedding": query_embedding,
                    "query_text": q,
                    "match_threshold": 0.25,
                    "match_count": limit
                }
            ).execute()
            
            papers = response.data
        else:
            # Standard Fetch (Latest)
            query_builder = supabase.table("papers").select("*").order("published_at", desc=True).limit(limit)
            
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
        if not paper.get('full_text') and paper.get('pdf_url'):
            print(f"Triggering ingestion for {paper_id}...")
            # Note: We pass the global supabase client. 
            # In production, pass a client with appropriate permissions if needed.
            new_full_text = await doc_processor.process_and_save(paper_id, paper['pdf_url'], supabase)
            if new_full_text:
                paper['full_text'] = new_full_text
        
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
            
            # Hybrid Search against 'paper_chunks'
            query_embedding = embedding_service.generate_embedding(last_msg, model="solar-embedding-1-large-query")
            
            rag_res = supabase.rpc(
                "match_paper_chunks",
                {
                    "query_embedding": query_embedding,
                    "match_threshold": 0.35,
                    "match_count": 5
                }
            ).execute()
            
            if rag_res.data:
                rag_context = "\n".join([
                    f"- [{c['paper_title']}] {c['content']}..." 
                    for c in rag_res.data
                    if c['paper_id'] != request.paper_id # Don't repeat current paper context
                ])

        # 3. Stream Response
        return StreamingResponse(
            llm_service.chat_stream(request.messages, context_text, rag_context),
            media_type="text/event-stream"
        )

    except Exception as e:
        print(f"Chat Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
