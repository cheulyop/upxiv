# Ingestion Robustness Improvements

## Issues Addressed

1.  **ArXiv Soft Blocks (HTTP 403/HTML Responses)**
    *   **Problem:** The ingestion engine was hitting ArXiv too aggressively (multiple concurrent workers, rapid retries on failure), leading to "soft blocks" where ArXiv returned a 200 OK HTML page instead of the requested PDF. This stalled ingestion.
    *   **Root Cause:**
        *   Using `arxiv.org` main domain instead of the dedicated `export.arxiv.org`.
        *   Violating the "single connection" rule by running 3 concurrent downloaders.
        *   Violating the "3 second wait" rule during retries.
        *   Using a browser User-Agent which triggered bot protection.

2.  **Upstage API Page Limit Exceeded (Error 413)**
    *   **Problem:** Large papers (books, theses) exceeding 100 pages caused the Upstage Document Parse API (Synchronous) to fail with Error 413.
    *   **Impact:** Workers crashed or papers were permanently stuck in a failed state.

## Solutions Implemented

### 1. ArXiv "Burst Mode" Strategy
*   **Export Subdomain:** Switched all download requests to `https://export.arxiv.org`, which is designated for programmatic access.
*   **Token Bucket Rate Limiter:** Implemented a Token Bucket algorithm allowing **bursts of 4 requests per second** (resetting every second). This complies with the "Bulk Data" policy while significantly improving throughput compared to a strict 3-second delay.
*   **Global Rate Limit Callback:** The `IngestionEngine` now passes a rate limit callback to the `DocumentProcessor`. *Every* HTTP request (including internal retries) must pass through this limiter.
*   **User-Agent:** Updated to `EWS-Hackathon-Bot/1.0; mailto:admin@example.com` to identify as a compliant bot.

### 2. Upstage Async API Migration
*   **Async Endpoint:** Switched from the synchronous `/document-parse` endpoint to the asynchronous `/document-digitization/async` endpoint.
*   **Polling Logic:** Implemented a polling loop that checks job status every 2 seconds.
*   **Batch Merging:** The async API returns results in batches of 10 pages. The processor now aggregates these batches to reconstruct the full document markdown.
*   **Capacity:** This increases the supported page limit from 100 to **1000 pages**, resolving the 413 errors.

## Relevant Files
*   `server/ingest_engine.py`: Rate limiter implementation.
*   `server/processor.py`: ArXiv downloader updates, Upstage Async API implementation.
*   `server/main.py`: Configuration updates (download_limit=4).

## Result
Ingestion is now stable, compliant with external API policies, and capable of handling large documents.
