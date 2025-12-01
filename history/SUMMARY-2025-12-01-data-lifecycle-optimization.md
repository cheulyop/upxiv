# Data Lifecycle Optimization: Smart Backfill & Pruning

## Issues Addressed

1.  **Unbounded Backfill:** The `BackfillEngine` was capable of fetching papers indefinitely into the past, potentially filling the database with old papers that would be immediately candidates for deletion.
2.  **Infrequent Pruning:** The `Scheduler` only triggered the pruning task once every 24 hours. With the increased ingestion speed (~240 papers/min), the database could grow significantly between pruning cycles.

## Solutions Implemented

### 1. Smart Backfill with Retention Check
*   **Retention Awareness:** Added `retention_days = 90` to the `BackfillEngine`.
*   **Automatic Cutoff:** Inside the backfill loop, the engine now checks if the target window (`start_date`) is older than the retention period.
*   **Graceful Stop:** If the retention limit is reached, the backfill task logs a message and stops automatically, preventing the ingestion of "zombie" data.

### 2. Hourly Pruning
*   **Increased Frequency:** Updated `server/scheduler.py` to run the pruning task every **1 hour** (3600 seconds) instead of every 24 hours.
*   **Resource Management:** This ensures that expired data is cleaned up promptly, keeping the database size optimized even under high ingestion loads.

## Relevant Files
*   `server/backfill.py`: Added retention logic and cutoff check.
*   `server/scheduler.py`: Changed pruning interval to 1 hour.

## Result
The system is now self-regulating. It maximizes historical data coverage up to the useful limit (90 days) while aggressively maintaining database hygiene.
