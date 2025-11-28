# Lazy Ingestion & Pipeline Refinements

**Date**: 2025-11-28
**Scope**: Server (Ingestion, API), Database

## Overview
We refined the data ingestion strategy to be "Lazy" (On-Demand) to optimize resource usage and costs for the hackathon. We also finalized the database schema by removing the incompatible HNSW index for the time being.

## Changes

### 1. Lazy Ingestion (`server/main.py`)
- **Updated Endpoint**: `GET /papers/{paper_id}`
- **Logic**:
    - Checks if `full_text` is present for the requested paper.
    - If missing, triggers `doc_processor.process_and_save(paper_id, pdf_url)`.
    - This downloads, parses (Upstage), chunks, embeds, and saves the paper *on the fly*.
    - Ensures that deep content is available exactly when the user needs it (Context-Aware Chat).

### 2. Document Processor (`server/processor.py`)
- Added `process_and_save` orchestration method.
- Handles the full flow: Download -> Parse -> Save Full Text -> Chunk -> Embed -> Save Chunks.

### 3. Database Schema
- **Modified Migration**: `20251128000001_add_paper_chunks.sql`
- **Change**: Commented out `CREATE INDEX ... HNSW` on `paper_chunks`.
- **Reason**: Upstage Solar embeddings have 4096 dimensions, exceeding the default `pgvector` HNSW limit (2000). We will use exact search (linear scan) for the MVP, which is performant for < 10k chunks.

### 4. Code Style
- Removed emojis from logging statements in `ingest.py` and `reset_db.py` to maintain a professional codebase.

## Outcome
The system now supports a streamlined workflow:
1.  **Scrape**: Fetch metadata (cheap).
2.  **Display**: Show in Feed.
3.  **Click**: User views paper.
4.  **Ingest**: System automatically enriches data (deep parse + embeddings).
5.  **Chat**: User gets deep, context-aware answers.
