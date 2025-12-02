# Performance Tuning & Vector Optimization

## Context
The system was suffering from SQL timeouts (`57014`) during search and RAG operations.
Root cause was the lack of vector indices on `papers` (20k rows) and `paper_chunks` (200k rows), forcing Postgres to perform full sequential scans on 4096-dimensional vectors for every query. This is extremely CPU-intensive and blocked the DB connection pool.

Standard indices (`HNSW` and `IVFFlat`) failed to create because:
1.  **Dimension Limit**: `pgvector` has a limit of 2000 dims for standard vectors (or 4000 for `halfvec`). Upstage Solar uses 4096.
2.  **Memory Limit**: Building HNSW for 200k rows of 4096-bit vectors exceeded `maintenance_work_mem` on the database instance.

## Changes

### 1. Vector Indexing with Binary Quantization
We implemented **Binary Quantization (BQ)** to bypass dimension limits and reduce index size.
-   **Papers Index**: `HNSW` on `binary_quantize(embedding)::bit(4096)`.
-   **Chunks Index**: `IVFFlat` on `binary_quantize(embedding)::bit(4096)` with `lists=450`. We used IVFFlat here because it builds faster and uses less memory than HNSW, preventing timeouts during migration.

### 2. Search Logic Optimization (Re-Ranking)
Updated `match_papers` and `match_paper_chunks` RPC functions to use a **Re-Ranking** strategy:
1.  **Retrieve**: Fetch top `N * 20` candidates using the Binary Index (Hamming Distance) -> Extremely Fast.
2.  **Re-Rank**: Calculate exact Cosine Similarity on the full float vectors for only those candidates -> High Accuracy.

### 3. Server Optimization
-   **Offloaded RPC Calls**: Wrapped all `supabase.rpc().execute()` calls in `get_feed`, `chat_endpoint`, and background tasks into `loop.run_in_executor`. This prevents the Python event loop from blocking while waiting for the DB.
-   **ID Search**: Added explicit ID prefix matching in `get_feed` to allow searching by "2509.12345".
-   **Graceful Shutdown**: Improved `scheduler` tasks to detach properly.

## Outcome
-   Search queries are now sub-second.
-   `statement timeout` errors should be resolved.
-   Server remains responsive during heavy DB loads.
