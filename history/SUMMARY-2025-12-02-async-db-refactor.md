# Async Database Refactor

## Context
The server endpoints were experiencing significant latency (up to 3 minutes) during startup and heavy background tasks.
Investigation revealed that the main thread's asyncio event loop was being blocked by synchronous network calls to Supabase (PostgREST) via the `supabase` Python client.
Even though endpoints were `async def`, calls like `supabase.table(...).execute()` are blocking.

## Changes

### 1. `db_execute` Helper
Created a generic helper function in `server/main.py` to offload blocking DB calls to the default thread pool executor:

```python
async def db_execute(query_builder):
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, query_builder.execute)
```

### 2. Full Async Conversion
Refactored **ALL** synchronous `execute()` calls in `server/main.py` to use `await db_execute(...)`. This covers:
-   `get_feed` (Latest, For You, Search)
-   `get_paper` (Fetch, Lazy Ingestion Checks)
-   `chat_endpoint` (Context Retrieval, History Saving)
-   `get_library`, `get_chat_sessions`, `submit_feedback`
-   System status and category fetching

### 3. Uvicorn Logging
Configured Uvicorn access logs to include **timestamps**. This was critical for diagnosing the 3-minute gap between server startup and the first handled request.

## Outcome
-   API endpoints are now fully non-blocking.
-   Requests are handled concurrently with heavy background tasks (Ingestion/Backfill).
-   Server startup is "instant" (API ready in <1s) relative to the background tasks starting.