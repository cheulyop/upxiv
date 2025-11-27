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
- `investigate_hybrid_search.py`: Script to test and verify the RRF search logic.

## Search Logic
We use a **Hybrid Search** approach combining:
1.  **Vector Search**: Semantic similarity using `pgvector` (Upstage Solar embeddings).
2.  **Full Text Search (FTS)**: Keyword matching using Postgres `tsvector`.

Results are combined using **Reciprocal Rank Fusion (RRF)**:
$$ Score = \frac{1}{60 + rank_{vector}} + \frac{1}{60 + rank_{fts}} $$
This ensures papers that rank high in *either* method (or both) are surfaced effectively.

## Setup
```bash
# Install dependencies
uv sync

# Run server
uv run main.py
```