import os
from openai import AsyncOpenAI
from typing import List
from dotenv import load_dotenv

load_dotenv()

class EmbeddingService:
    def __init__(self):
        api_key = os.getenv("UPSTAGE_API_KEY")
        if not api_key:
            raise ValueError("UPSTAGE_API_KEY is not set")
            
        self.client = AsyncOpenAI(
            api_key=api_key,
            base_url="https://api.upstage.ai/v1/solar"
        )

    async def generate_embedding(self, text: str, model: str = "solar-embedding-1-large-passage") -> List[float]:
        """
        Generate embedding for a single text.
        Use 'solar-embedding-1-large-passage' for documents/papers.
        Use 'solar-embedding-1-large-query' for search queries.
        """
        text = text.replace("\n", " ")
        response = await self.client.embeddings.create(
            input=[text],
            model=model
        )
        return response.data[0].embedding

    async def generate_embeddings(self, texts: List[str], model: str = "solar-embedding-1-large-passage") -> List[List[float]]:
        """
        Generate embeddings for a list of texts.
        """
        # Clean newlines
        texts = [t.replace("\n", " ") for t in texts]
        
        response = await self.client.embeddings.create(
            input=texts,
            model=model
        )
        return [data.embedding for data in response.data]

if __name__ == "__main__":
    # Test
    try:
        service = EmbeddingService()
        emb = service.generate_embedding("This is a test paper abstract.")
        print(f"Generated embedding with dimension: {len(emb)}")
    except Exception as e:
        print(f"Error: {e}")
