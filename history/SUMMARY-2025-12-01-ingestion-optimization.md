# Ingestion Engine Optimization (Dual Semaphore & Priority Boost)

**Date:** 2025-12-01
**Status:** Completed

## Changes
- Refactored `IngestionEngine` to support **Dual Semaphores**:
  - `download_sem` (Limit 3): Strictly limits concurrent ArXiv downloads.
  - `process_sem` (Limit 20): Allows high concurrency for Upstage API/DB operations.
- Implemented **User-Demand Priority**:
  - Updated `IngestionEngine.add_job` to accept `priority=0` (Highest).
  - Added support for priority bumping: If a paper is already in the queue (low priority), adding it with `priority=0` effectively promotes it (by re-queueing at the front).
  - Updated `process_paper` to be idempotent (checks DB before processing) to handle duplicate queue entries resulting from priority bumps.
- Updated `server/main.py`:
  - `get_paper` now uses `ingestion_engine.add_job(paper, priority=0)` instead of inline processing.
  - Added a polling loop (45s timeout) to wait for the background worker to complete the high-priority job, ensuring the user gets the content ASAP without bypassing the semaphore limits.

## Rationale
- Previous `get_paper` implementation bypassed the central throttling mechanism, risking rate limit violations.
- New design ensures user requests are prioritized ("jump the queue") but still respected the global safety limits.

## Files Modified
- `server/ingest_engine.py`
- `server/main.py`