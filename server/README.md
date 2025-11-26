# Server (Backend)

The FastAPI server responsible for the core recommendation logic, data ingestion, and API endpoints.

## Tech Stack
- **Framework**: FastAPI
- **Package Manager**: `uv`
- **Database**: Supabase (Postgres + pgvector)
- **AI/ML**:
    - **Embeddings**: Upstage Solar
    - **Parsing**: Upstage Document Parse

## Key Modules
- `main.py`: API Entry point.
- `scraper.py`: ArXiv data fetching logic.
- `ingest.py`: Pipeline for processing and storing papers.
- `embeddings.py`: Wrapper for embedding generation.

## Setup
```bash
# Install dependencies
uv sync

# Run server
uv run main.py
```
