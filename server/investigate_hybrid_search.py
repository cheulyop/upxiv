import os
import asyncio
from dotenv import load_dotenv
from supabase import create_client, Client
from embeddings import EmbeddingService

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
embedding_service = EmbeddingService()

def test_search(query: str):
    print(f"\n🔎 Testing Query: '{query}'")
    
    # 1. Generate Embedding
    print("   ... generating embedding")
    emb = embedding_service.generate_embedding(query, model="solar-embedding-1-large-query")
    
    # 2. Call match_papers
    print("   ... calling match_papers RPC")
    try:
        response = supabase.rpc(
            "match_papers",
            {
                "query_embedding": emb,
                "query_text": query,
                "match_threshold": 0.0, # Low threshold to see all results
                "match_count": 5
            }
        ).execute()
        
        results = response.data
        if not results:
            print("   ❌ No results found.")
            return

        print(f"   ✅ Found {len(results)} results:")
        for i, p in enumerate(results):
            print(f"      {i+1}. [{p['similarity']:.4f}] {p['title']}")
            
    except Exception as e:
        print(f"   ❌ Error: {e}")

if __name__ == "__main__":
    # Test 1: Keyword dominant (should match exact words if available)
    test_search("Transformer")
    
    # Test 2: Concept dominant (should match semantic meaning)
    test_search("Neural Network Architectures")
