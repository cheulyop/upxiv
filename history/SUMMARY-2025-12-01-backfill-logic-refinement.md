# Backfill Logic Refinement: Fine-Grained Throttling & 90-Day Limit

## Issues Addressed

1.  **Queue Overflow:** The previous throttling logic checked the queue size only once per backfill window (before processing ~12 categories). This allowed the queue to burst significantly above the limit (e.g., from 49 to 300+) before the next check, potentially overloading the system.
2.  **Retention Buffer:** A temporary "safety margin" of 7 days was introduced to prevent "ingest-then-prune" thrashing. However, since storage is not a constraint and we want to maximize historical data depth, we decided to revert to the strict 90-day limit.

## Solutions Implemented

### 1. Fine-Grained Throttling
*   **Logic Change:** Moved the queue size check (`qsize >= max_queue_size`) **inside** the category loop in `server/backfill.py`.
*   **Behavior:** The engine now checks the queue size before *every single category fetch*. If the queue is full (>= 50), it pauses for 10 seconds repeatedly until space clears.
*   **Result:** The queue size now stays strictly controlled around the limit (bursting only by +50 max), ensuring smooth operation alongside high-priority user requests.

### 2. Strict 90-Day Retention
*   **Reversion:** Removed the 7-day safety margin. The backfill engine now fetches papers right up to the 90-day cutoff.
*   **Benefit:** Maximizes the historical range of the dataset.

## Relevant Files
*   `server/backfill.py`: Updated throttling loop and retention logic.

## Result
The backfill process is now smoother, more predictable, and maximizes data retention without overwhelming the ingestion pipeline.
