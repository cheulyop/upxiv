# Robust Ingestion & Recovery

**Date:** 2025-12-01
**Status:** Completed

## Changes
- **Robust PDF Download Strategy**:
  - Implemented multi-stage URL fallback in `DocumentProcessor.download_pdf`:
    1.  Specific version (e.g., `...v1.pdf`)
    2.  Latest version (e.g., `...pdf` without version)
    3.  Base URL (relying on redirects)
  - Added standard `User-Agent` header to requests to prevent ArXiv 403/404 errors for automated scripts.
  - Improved URL normalization (handling `abs` -> `pdf` conversion and `.pdf` extension enforcement).
- **Periodic Job Recovery**:
  - Updated `Scheduler` to run `recover_pending_jobs` every 30 minutes.
  - Retries are queued with **Priority 5** (Medium), sitting between Fresh News (1) and Backfill (10), ensuring transient failures (like "file unavailable" for brand new papers) are retried without blocking the queue.

## Rationale
- Initial ingestion logs showed frequent 404 errors for new papers (`File unavailable`), likely due to ArXiv sync delays or bot protection.
- A simple "retry immediately" loop is dangerous for rate limits. Periodic, prioritized recovery is the standard robust solution.

## Files Modified
- `server/processor.py`
- `server/scheduler.py`
