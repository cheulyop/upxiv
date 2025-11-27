import os
import asyncio
import numpy as np
import json
from dotenv import load_dotenv
from supabase import create_client, Client
from embeddings import EmbeddingService
from sklearn.metrics.pairwise import cosine_similarity

load_dotenv()

# Setup
url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(url, key)
embedding_service = EmbeddingService()

async def investigate():
    print("🔎 Fetching a paper from Supabase...")
    # Fetch one paper with its embedding
    response = supabase.table("papers").select("title, abstract, embedding").limit(1).execute()
    
    if not response.data:
        print("❌ No papers found in DB.")
        return

    paper = response.data[0]
    title = paper['title']
    abstract = paper['abstract']
    
    # Handle stringified embedding if necessary
    emb_data = paper['embedding']
    if isinstance(emb_data, str):
        emb_data = json.loads(emb_data)
        
    doc_embedding = np.array(emb_data).reshape(1, -1)
    
    print(f"\n📄 Target Paper: {title}")
    print(f"📝 Abstract Preview: {abstract[:100]}...")

    # Test Queries
    queries = [
        "LLM", 
        "Artificial Intelligence",
        "Machine Learning",
        "Neural Networks",
        title, # Exact title match
        "Cooking recipes for pasta", # Irrelevant
        "The weather in Tokyo" # Irrelevant
    ]
    
    print("\n🧪 Running Similarity Tests...")
    print(f"{ 'Query':<40} | { 'Score':<10}")
    print("-" * 55)

    for query in queries:
        # Generate Query Embedding
        query_embedding = embedding_service.generate_embedding(query, model="solar-embedding-1-large-query")
        query_vec = np.array(query_embedding).reshape(1, -1)
        
        # Compute Cosine Similarity
        score = cosine_similarity(doc_embedding, query_vec)[0][0]
        
        print(f"{query:<40} | {score:.4f}")

if __name__ == "__main__":
    asyncio.run(investigate())