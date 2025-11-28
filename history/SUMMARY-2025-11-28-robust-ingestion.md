# Summary: Robust Ingestion Engine & Scheduler

**Date**: 2025-11-28
**Scope**: Server (Ingestion), Database, Client (UI)

## Overview
We have transitioned from a purely "Lazy Ingestion" model (triggered by user clicks) to a **Hybrid Robust Architecture** that includes:
1.  **Lazy Ingestion**: Still active as a fallback.
2.  **Background Automation**: A new `Scheduler` and `IngestionEngine` that proactively fetch and process papers in the background.
3.  **Two-Layered RAG**: The "Global Library" chat now searches both Abstracts (immediate coverage) and Full-Text Chunks (deep coverage).

## Technical Details

### 1. Ingestion Engine (`server/ingest_engine.py`)
- Implements an `asyncio.Queue` based worker.
- Uses `asyncio.Semaphore(3)` to limit concurrent calls to Upstage API (preventing rate limits).
- Includes logic to update the database state (`is_ingested = True`) upon completion.

### 2. Scheduler (`server/scheduler.py`)
- Runs indefinitely on server startup.
- Periodically triggers the scraper (every 60 mins).
- **Recovery Mechanism**: On startup, it checks the DB for papers stuck in `is_ingested=False` and re-queues them, ensuring zero data loss across server restarts.

### 3. Database Schema
- Added `is_ingested` boolean column to `papers` table via migration.
- Updated `match_papers` SQL function to return this flag.

### 4. Client Feedback
- Updated `PaperCard` to show:
  - **Spinning Loader**: When `is_ingested` is false.
  - **Green Brain**: When `is_ingested` is true (ready for deep RAG).

## Files Modified
- `server/ingest_engine.py` (New)
- `server/scheduler.py` (New)
- `server/main.py` (Integration)
- `server/processor.py` (Strict filtering for 400 errors)
- `client/src/components/PaperCard.tsx` (UI)
- `client/src/types.ts` (Types)
- `supabase/migrations/` (Schema updates)
