# Data Consistency Fix: "Zombie Ingestion" Recovery

## Issues Addressed

1.  **Lazy Ingestion Inconsistency:** When a user clicked a paper (lazy ingestion), the API endpoint fetched and returned the full text but failed to update the `is_ingested` flag to `True`. This left the paper in a "Zombie" state (Text exists, Chunks exist, but marked as not ingested).
2.  **Process Interruption:** Papers processed by background workers could be left in this inconsistent state if the server was restarted or crashed *after* saving chunks but *before* the final DB update.

## Solutions Implemented

### 1. Auto-Healing in API (`get_paper`)
*   **Logic:** When fetching a paper, the API now checks:
    *   If `full_text` exists AND chunks exist AND `is_ingested` is False...
    *   **Action:** Immediately update `is_ingested = True` in the database and return the corrected state.
*   **Result:** The UI immediately sees the correct "Chat Ready" state without manual intervention.

### 2. Startup Healer (`Scheduler`)
*   **Logic:** Added a `heal_inconsistent_ingestion` task that runs once on server startup.
*   **Action:** Scans for up to 100 papers in this "Zombie" state and fixes them automatically.
*   **Result:** Cleans up any mess left by previous crashes or the previous API bug.

## Relevant Files
*   `server/main.py`: Updated `get_paper` logic.
*   `server/scheduler.py`: Added healing task.

## Result
Data integrity is restored and maintained automatically. "Zombie" papers are now resurrected as valid, ingested papers.
