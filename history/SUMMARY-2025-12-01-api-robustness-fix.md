# API Robustness Fix (2025-12-01)

## Context
Users encountered a 500 Internal Server Error when scrolling through the feed. Logs revealed a `fastapi.exceptions.ResponseValidationError` because the `categories` field in the response was `None` for some papers, while the Pydantic model expected `List[str]`. This was due to `categories` being fetched by the scraper but not saved to the database in certain ingestion paths (`trigger_ingestion_task` and `backfill.py`), leaving the column NULL.

## Changes

### 1. Server - Data Sanitization
- Modified `server/main.py` endpoints (`get_feed`, `get_paper`, `get_library`) to strictly sanitize the `categories` field before returning.
- Implemented logic to default `categories` to `[category]` (the primary category) or `[]` if it is `None`, ensuring compliance with the Pydantic model.

### 2. Server - Data Ingestion Fix
- Updated `server/main.py` (`trigger_ingestion_task`) and `server/backfill.py` to correctly include the `categories` list from the scraper in the database upsert payload. This ensures future data is stored correctly.

## Outcome
- Resolved the 500 error during feed pagination.
- Ensured API stability against partial data in the database.
- Corrected the data pipeline to persist full category lists.
