# Summary: Centralized Logging

**Date:** 2025-12-01
**Topic:** Logging Refactor

## Context
The server components (`BackfillEngine`, `Scheduler`, `IngestionEngine`, and `API`) were relying on ad-hoc `print()` statements for logging. This makes it difficult to filter, format, and monitor logs in a production environment.

## Changes

### 1. Centralized Logger (`server/logger.py`)
- Created a `get_logger(name)` factory function.
- Configures a standard `logging.StreamHandler` (stdout).
- Sets a consistent format: `%(asctime)s | %(levelname)s | %(name)s | %(message)s`.
- Sets the default level to `INFO`.

### 2. Refactoring
- Replaced all `print()` calls in:
    - `server/main.py`
    - `server/backfill.py`
    - `server/scheduler.py`
    - `server/ingest_engine.py`
- Used appropriate log levels (`info` for status updates, `error` for exceptions, `warning` for failed operations).

## Next Steps
- Monitor the new log output to ensure it provides sufficient visibility.
- Consider adding file rotation or external log aggregation if needed in the future.
