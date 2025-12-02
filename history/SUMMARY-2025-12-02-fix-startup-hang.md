# Summary - 2025-12-02 - Startup Hang & Resource Exhaustion Fix

## Overview
Resolved a critical issue where the server would hang or crash the database on startup. The root cause was a combination of synchronous blocking calls in the main event loop and missing database indices causing resource exhaustion (CPU/IO) during concurrent initialization of the Backfill, Pruner, and Recovery services.

## Key Changes

### 1. Database Indexing
*   **Problem:** The `BackfillEngine` (finding oldest paper) and `Scheduler` (pruning old papers) both executed heavy queries on `published_at` simultaneously on startup. Without an index, this triggered parallel full table scans, causing the Supabase instance to become unresponsive.
*   **Fix:** Added migration `20251202000001_add_indices.sql` to index `published_at` and `is_ingested`.
*   **Result:** Query time for "oldest paper" dropped from >2.0s (timeout) to ~0.12s.

### 2. Async Ingestion Refactor
*   **Problem:** `IngestionEngine.add_job` performed a synchronous `supabase.table(...).execute()` call. During startup recovery, this method was called in a loop, blocking the asyncio event loop and preventing other tasks (like the heartbeat or API requests) from processing.
*   **Fix:** Wrapped the database check in `loop.run_in_executor` to make it non-blocking.

### 3. Scheduler & Processor Optimizations
*   **Scheduler:** Added a 5-second startup delay and postponed the initial pruning run by 1 hour to reduce "thundering herd" contention on boot.
*   **Processor:** 
    *   Refactored `embed_texts` to use `asyncio.gather` for parallel batch processing, improving throughput for large papers.
    *   Replaced all `print` statements with structured `logger` calls.

## Modified Files
*   `server/ingest_engine.py`: Async `add_job`.
*   `server/scheduler.py`: Startup delay and delayed pruning.
*   `server/processor.py`: Parallel embedding and logging.
*   `supabase/migrations/20251202000001_add_indices.sql`: New indices.
