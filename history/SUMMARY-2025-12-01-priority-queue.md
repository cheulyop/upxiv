# Summary: Priority Queue and Dynamic Throttling

**Date:** 2025-12-01
**Topic:** Ingestion Pipeline Optimization

## Context
The system was experiencing a bottleneck where the fast `BackfillEngine` (producer) was flooding the slower `IngestionEngine` (consumer) with thousands of low-priority historical papers. This created a massive queue, causing high latency for "new" papers fetched by the `Scheduler`.

## Changes

### 1. Ingestion Engine (`server/ingest_engine.py`)
- **Priority Queue**: Replaced `asyncio.Queue` with `asyncio.PriorityQueue`.
- **Job Structure**: Queue items are now tuples: `(priority, timestamp, paper_dict)`.
    - `priority`: Integer (1 = High, 10 = Low).
    - `timestamp`: Ensures FIFO processing for items with the same priority.

### 2. Scheduler (`server/scheduler.py`)
- Assigned **Priority 1 (High)** to all jobs.
- This ensures fresh papers (and recovered pending jobs) jump to the front of the line, bypassing the backfill backlog.

### 3. Backfill Engine (`server/backfill.py`)
- Assigned **Priority 10 (Low)** to all jobs.
- **Dynamic Throttling**: Implemented logic to pause fetching if the ingestion queue size exceeds `50`.
    - Checks `qsize` before starting a new window.
    - Checks `qsize` inside the category loop for finer-grained control.
    - Sleep interval: 30 seconds when throttled.

### 4. API (`server/main.py`)
- Assigned **Priority 1 (High)** to manual/admin triggers.
- Updated `BackfillEngine` initialization to receive the `ingestion_engine` instance (needed for queue size checks).

## Outcome
The system now balances historical ingestion with real-time responsiveness. The queue size remains bounded (oscillating around 50-100), and new papers are processed immediately.
