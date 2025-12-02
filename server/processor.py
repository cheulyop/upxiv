import os
import re
import aiohttp
import asyncio
from typing import List, Dict, Optional
from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter
from openai import AsyncOpenAI
from dotenv import load_dotenv
from logger import get_logger

load_dotenv()

logger = get_logger("Processor")

class DocumentProcessor:
    def __init__(self):
        self.upstage_api_key = os.getenv("UPSTAGE_API_KEY")
        if not self.upstage_api_key:
            raise ValueError("UPSTAGE_API_KEY is not set")
            
        # Async OpenAI client for Embeddings
        self.aclient = AsyncOpenAI(
            api_key=self.upstage_api_key,
            base_url="https://api.upstage.ai/v1/solar"
        )
        
        # Document Parse Endpoint
        self.parse_url = "https://api.upstage.ai/v1/document-ai/document-parse"

    async def download_pdf(self, url: str, rate_limiter=None) -> Optional[bytes]:
        """Downloads PDF content asynchronously. Tries multiple URL formats to avoid 404s."""
        
        # 1. Clean Base URL and Switch to export.arxiv.org
        if "arxiv.org" in url:
            # Replace main domain with export domain if present, or just ensure it starts with export.
            url = url.replace("https://arxiv.org", "https://export.arxiv.org")
            url = url.replace("http://arxiv.org", "https://export.arxiv.org")
            
        if "/abs/" in url:
            url = url.replace("/abs/", "/pdf/")
        
        # Strip existing .pdf to normalize
        if url.endswith(".pdf"):
            url = url[:-4]
            
        # 2. Identify Version Suffix (e.g., v1, v2)
        version_match = re.search(r'v\d+$', url)
        url_no_version = url[:version_match.start()] if version_match else url
        
        # 3. Define Strategy (Preferred -> Fallback)
        urls_to_try = [
            url + ".pdf",               # Standard: Specific version with extension
            url_no_version + ".pdf",    # Fallback: Latest version with extension
            url,                        # Fallback: No extension (rely on redirect)
        ]
        
        # ArXiv requires a specific User-Agent format: App/Version; mailto:contact
        headers = {
            "User-Agent": "EWS-Hackathon-Bot/1.0; mailto:admin@example.com",
            "Accept": "application/pdf,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.5",
            "Referer": "https://arxiv.org/"
        }
            
        async with aiohttp.ClientSession(headers=headers) as session:
            for target_url in urls_to_try:
                try:
                    # Enforce strict rate limiting before EVERY request
                    if rate_limiter:
                        await rate_limiter()
                    else:
                        await asyncio.sleep(3.0) 

                    async with session.get(target_url) as response:
                        if response.status == 200:
                            content = await response.read()
                            
                            # Validate PDF Magic Bytes
                            if not content.startswith(b'%PDF-'):
                                logger.warning(f"Warning: Downloaded content from {target_url} is not a valid PDF (Magic Bytes missing). Likely HTML (Soft Block).")
                                continue
                                
                            return content
                        elif response.status in [404, 403]:
                            # Log warning but continue to next fallback
                            # logger.warning(f"Warning: {target_url} returned {response.status}. Trying fallback...")
                            continue
                        else:
                            logger.warning(f"Failed to download PDF {target_url}: Status {response.status}")
                            if response.status == 429: # Rate limit, stop immediately
                                return None
                except Exception as e:
                    logger.error(f"Error downloading PDF {target_url}: {e}")
                    continue
        
        logger.error(f"All download attempts failed for {url}")
        return None

    async def parse_with_upstage(self, file_content: bytes, filename: str = "paper.pdf") -> str:
        """
        Sends PDF bytes to Upstage Document Parse API (Async) and returns Markdown.
        Supports up to 1000 pages.
        """
        headers = {"Authorization": f"Bearer {self.upstage_api_key}"}
        
        # 1. Submit Job to Async Endpoint
        submit_url = "https://api.upstage.ai/v1/document-digitization/async"
        data = aiohttp.FormData()
        data.add_field('document', file_content, filename=filename, content_type='application/pdf')
        data.add_field('model', 'document-parse') 
        data.add_field('output_format', 'markdown')

        async with aiohttp.ClientSession() as session:
            try:
                # Submit
                async with session.post(submit_url, headers=headers, data=data) as response:
                    if response.status != 200:
                        err_text = await response.text()
                        logger.error(f"Upstage DP (Submit) Error {response.status}: {err_text}")
                        return ""
                    
                    submit_res = await response.json()
                    request_id = submit_res.get('request_id')
                    
                if not request_id:
                    logger.error("Upstage DP: No request_id received.")
                    return ""

                # 2. Poll for Completion
                status_url = f"https://api.upstage.ai/v1/document-digitization/requests/{request_id}"
                
                # Poll every 2s, timeout after 5 minutes (300s) for large docs
                start_time = asyncio.get_event_loop().time()
                while (asyncio.get_event_loop().time() - start_time) < 300:
                    await asyncio.sleep(2) 
                    
                    async with session.get(status_url, headers=headers) as status_response:
                        if status_response.status != 200:
                            logger.warning(f"Upstage DP (Poll) Error {status_response.status}")
                            continue 
                        
                        status_data = await status_response.json()
                        status = status_data.get('status')
                        
                        if status == 'completed':
                            # 3. Download and Merge Batches
                            batches = status_data.get('batches', [])
                            batches.sort(key=lambda x: x['id']) # Ensure order
                            
                            full_markdown = ""
                            
                            for batch in batches:
                                download_url = batch.get('download_url')
                                if not download_url:
                                    continue
                                    
                                async with session.get(download_url) as batch_res:
                                    if batch_res.status == 200:
                                        batch_json = await batch_res.json()
                                        # batch_json matches the standard sync response structure
                                        markdown_part = batch_json.get('content', {}).get('markdown', '')
                                        full_markdown += markdown_part + "\n\n"
                                    else:
                                        logger.error(f"Error downloading batch {batch['id']}")
                            
                            return full_markdown
                            
                        elif status == 'failed':
                            logger.error(f"Upstage DP Job Failed: {status_data.get('failure_message')}")
                            return ""
                        # Else: 'created', 'processing' -> continue loop
                
                logger.error(f"Upstage DP Timeout for {filename}")
                return ""

            except Exception as e:
                logger.error(f"Error parsing document (Async): {e}")
                return ""

    def chunk_markdown(self, markdown_text: str) -> List[Dict]:
        """
        Splits markdown into meaningful chunks using headers.
        Returns list of {"content": str, "metadata": dict}
        """
        if not markdown_text:
            return []

        # 1. Split by Headers (H1, H2, H3)
        headers_to_split_on = [
            ("#", "h1"),
            ("##", "h2"),
            ("###", "h3"),
        ]
        
        markdown_splitter = MarkdownHeaderTextSplitter(headers_to_split_on=headers_to_split_on)
        md_header_splits = markdown_splitter.split_text(markdown_text)

        # 2. Recursive Split for large sections (limit to ~1000 chars roughly to fit embedding context)
        # Solar embedding context is 4k tokens, but smaller chunks are better for RAG precision.
        # Let's target 1500 chars (~400 tokens).
        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1500,
            chunk_overlap=200
        )
        
        final_chunks = text_splitter.split_documents(md_header_splits)
        
        # Convert to simple dict format
        return [
            {
                "content": doc.page_content,
                "metadata": doc.metadata
            }
            for doc in final_chunks
            if doc.page_content and doc.page_content.strip()
        ]

    async def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """
        Generates embeddings for a batch of texts using Solar API (Async).
        Processes in batches in parallel to improve performance.
        """
        if not texts:
            return []
            
        BATCH_SIZE = 10
        
        # Create batches
        batches = [texts[i : i + BATCH_SIZE] for i in range(0, len(texts), BATCH_SIZE)]
        
        async def process_batch(batch_texts):
            # Clean texts: remove newlines
            clean_texts = [t.replace("\n", " ") for t in batch_texts]
            try:
                response = await self.aclient.embeddings.create(
                    input=clean_texts,
                    model="solar-embedding-1-large-passage"
                )
                return [data.embedding for data in response.data]
            except Exception as batch_err:
                logger.error(f"Embedding batch error: {batch_err}")
                logger.debug(f"FAILED BATCH CONTENT: {clean_texts}")
                raise batch_err

        try:
            # Run all batches in parallel
            # We use return_exceptions=False to fail fast if any batch fails, 
            # ensuring we don't return partial/misaligned results.
            results = await asyncio.gather(*[process_batch(b) for b in batches])
            
            # Flatten results
            all_embeddings = [emb for batch_res in results for emb in batch_res]
            return all_embeddings

        except Exception as e:
            logger.error(f"Embedding Error (General): {e}")
            return []

    async def create_and_save_chunks(self, paper_id: str, full_text: str, supabase_client) -> bool:
        """
        Splits full_text into chunks, embeds them, and saves to Supabase.
        Returns True if successful, False otherwise.
        """
        try:
            loop = asyncio.get_event_loop()
            # chunk_markdown is CPU-bound, run in executor to avoid blocking main thread
            raw_chunks = await loop.run_in_executor(None, self.chunk_markdown, full_text)
            
            if not raw_chunks:
                logger.warning(f"[{paper_id}] No chunks generated from text.")
                return False

            # Strict Filter: ensure no empty/whitespace-only content
            chunks = [c for c in raw_chunks if c['content'] and c['content'].strip()]
            
            if not chunks:
                 logger.warning(f"[{paper_id}] All chunks were empty after filtering.")
                 return False

            chunk_texts = [c['content'] for c in chunks]
            embeddings = await self.embed_texts(chunk_texts)
            
            if len(embeddings) != len(chunks):
                logger.error(f"[{paper_id}] Mismatch between chunks ({len(chunks)}) and embeddings ({len(embeddings)}).")
                return False

            chunk_records = []
            for i, chunk in enumerate(chunks):
                chunk_records.append({
                    "paper_id": paper_id,
                    "content": chunk['content'],
                    "metadata": chunk['metadata'],
                    "embedding": embeddings[i],
                    "chunk_index": i
                })
            
            def insert_chunks():
                supabase_client.table("paper_chunks").insert(chunk_records).execute()
            
            loop = asyncio.get_event_loop()
            await loop.run_in_executor(None, insert_chunks)
            
            logger.info(f"[{paper_id}] Ingested {len(chunk_records)} chunks.")
            return True

        except Exception as e:
            logger.error(f"[{paper_id}] Error in chunking/embedding: {e}")
            return False

    async def process_and_save(self, paper_id: str, pdf_url: str, supabase_client) -> Optional[str]:
        """
        Orchestrates the full pipeline for a single paper.
        Returns the full_text if successful, None otherwise.
        """
        logger.info(f"[{paper_id}] Starting Lazy Ingestion...")
        
        # 1. Download
        pdf_bytes = await self.download_pdf(pdf_url)
        if not pdf_bytes:
            logger.warning(f"[{paper_id}] Download failed.")
            return None

        # 2. Parse
        full_text = await self.parse_with_upstage(pdf_bytes, filename=f"{paper_id}.pdf")
        if not full_text:
            logger.warning(f"[{paper_id}] Parse failed.")
            return None
            
        # Sanity Check: Reject suspiciously short text (likely HTML error page or placeholder)
        if len(full_text) < 500:
            logger.warning(f"[{paper_id}] Parsed text is suspiciously short ({len(full_text)} chars). Rejecting.")
            return None

        # 3. Save Full Text
        try:
            supabase_client.table("papers").update({"full_text": full_text}).eq("id", paper_id).execute()
        except Exception as e:
            logger.error(f"[{paper_id}] DB Error saving full_text: {e}")
            return None

        # 4. Chunk & Embed (Extracted)
        await self.create_and_save_chunks(paper_id, full_text, supabase_client)
            
        return full_text

if __name__ == "__main__":
    # Simple Test
    async def test():
        proc = DocumentProcessor()
        # Test PDF download (ArXiv: Attention Is All You Need)
        print("Downloading...")
        pdf_bytes = await proc.download_pdf("https://arxiv.org/abs/1706.03762")
        if pdf_bytes:
            print(f"Downloaded {len(pdf_bytes)} bytes.")
            # Skip parsing in test to save credits, or uncomment to test
            # print("Parsing...")
            # md = await proc.parse_with_upstage(pdf_bytes)
            # print(f"Parsed Markdown: {md[:200]}...")
            # chunks = proc.chunk_markdown(md)
            # print(f"Generated {len(chunks)} chunks.")
            
    asyncio.run(test())
