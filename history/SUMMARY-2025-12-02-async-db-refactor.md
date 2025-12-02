# Async DB Refactor & Server Responsiveness Fixes

## Context
The server was experiencing severe responsiveness issues, often hanging or timing out requests (e.g., `ERR_CONNECTION_TIMED_OUT` in the client). Investigation revealed that long-running synchronous Supabase database operations (backfilling, pruning, ingestion checks) were blocking the main asyncio event loop.

## Changes

### 1. Non-Blocking Database Operations
Refactored critical server components to offload blocking synchronous DB calls to a thread pool using `asyncio.get_event_loop().run_in_executor()`. This ensures the main event loop remains available to handle HTTP requests.

*   **`server/scheduler.py`**: `heal_inconsistent_ingestion`, `recover_pending_jobs`, `sanity_check_data`, and `run_fetch_job` now use the executor for DB interactions.
*   **`server/ingest_engine.py`**: `process_paper` offloads DB checks and updates.
*   **`server/processor.py`**: `create_and_save_chunks` offloads the CPU-intensive `chunk_markdown` and the blocking DB insert.
*   **`server/backfill.py`**: `get_initial_cursor` and the main backfill loop now use the executor for DB calls.
*   **`server/prune.py`**: The entire pruning logic (which involves pagination) is now wrapped in a sync function and run in the executor.

### 2. Async Embeddings
*   **`server/embeddings.py`**: Switched from synchronous `OpenAI` client to `AsyncOpenAI`.
*   **`server/main.py`**: Updated endpoints to `await` embedding generation calls.

### 3. Startup Optimization
*   **`server/scheduler.py`**: Modified `start()` to run `recover_pending_jobs` and `heal_inconsistent_ingestion` as background tasks (`asyncio.create_task`) instead of awaiting them. This prevents the server startup from blocking on these potentially slow operations.

### 4. Resource Management & Bug Fixes
*   **`server/main.py`**: Reduced `IngestionEngine` worker count from 25 to 5 to prevent thread/resource starvation.
*   **`server/ingest_engine.py`**: Fixed a memory leak where `processed_ids` were not cleaned up after processing, which also prevented re-queuing of papers for priority bumps.
*   **`server/ingest_engine.py`**: Added logic to skip DB checks for Priority 0 (User Demand) jobs to improve responsiveness (though this specific check might have been adjusted in the final diff, the general intent was optimizing responsiveness).

## Outcome
The server should now remain responsive to client requests (`/system/status`, `/papers/feed`, etc.) even while heavy background tasks (ingestion, backfilling, pruning) are running.
