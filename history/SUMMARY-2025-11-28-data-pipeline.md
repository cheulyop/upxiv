# Robust Data Pipeline & Deep RAG

**Date**: 2025-11-28
**Scope**: Server (Data Ingestion, RAG)

## Overview
We have upgraded the system from a metadata-only prototype to a **Content-First Architecture**. The system now processes full PDFs using **Upstage Document Parse**, chunks them intelligently, and enables granular RAG.

## Architecture Changes

### 1. Database
- **New Table**: `paper_chunks` stores split sections of papers with embeddings.
- **New Column**: `papers.full_text` stores the raw Markdown from Upstage DP.
- **New RPC**: `match_paper_chunks` for hybrid search on chunks.

### 2. Ingestion Engine (`server/ingest_engine.py`)
- **Async Workflow**: Uses `asyncio` and `Semaphore` to process papers in parallel.
- **Pipeline**:
    1.  **Download**: Fetches PDF from ArXiv.
    2.  **Parse**: Sends to **Upstage Document Parse API** -> Returns Markdown.
    3.  **Chunk**: Uses `MarkdownHeaderTextSplitter` + `RecursiveCharacterTextSplitter`.
    4.  **Embed**: Generates embeddings for chunks (Solar Embedding API).
    5.  **Save**: Persists to Supabase.

### 3. Document Processor (`server/processor.py`)
- Encapsulates all Upstage API interactions (Parsing, Embedding) and text splitting logic.
- Built on `aiohttp` for performance.

### 4. Deep RAG
- Updated `POST /chat` to search `paper_chunks` when in "Global Mode".
- This allows the AI to answer specific questions like "What learning rate did Paper X use?" by finding the exact "Experimental Setup" chunk.

## Decision Record
- **Clean Slate**: We chose to wipe and re-ingest data (`reset_db.py`) rather than migrating complex state, ensuring high data quality.
- **Chunking**: We use Header-based splitting to preserve document structure (Context), falling back to recursive splitting for long sections.

## Next Steps
- Execute `reset_db.py`.
- Run `scraper.py` to seed metadata.
- Run `ingest_engine.py` to hydrate content.
