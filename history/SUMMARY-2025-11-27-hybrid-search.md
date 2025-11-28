# Session Summary: Hybrid Search Implementation
**Date**: 2025-11-27
**Topic**: Hybrid Search (Vector + FTS) with Reciprocal Rank Fusion (RRF)

## Goal
Upgrade the search mechanism from pure Vector Search to a **Hybrid Search** strategy to better handle specific keyword queries (e.g., "Transformer", "Solar-10.7B") while maintaining semantic understanding.

## Implementation Details

### 1. Database Schema
- **Migrations**:
    - `20251127000001_add_hybrid_search.sql`:
        - Added `fts` (`tsvector`) column to `papers`.
        - Added `content` (`text`) column for future full-text indexing.
        - Created trigger `papers_fts_update` to auto-index `title`, `abstract`, and `content`.
        - Created GIN index on `fts`.
    - `20251127000002_fix_match_papers_type.sql`: Fixed a return type mismatch (numeric vs float).

### 2. Search Algorithm: Reciprocal Rank Fusion (RRF)
We replaced the simple vector similarity sort with RRF to combine results from two distinct queries:
1.  **Vector Search**: 4096-dim embedding similarity (Semantic).
2.  **Full Text Search**: Postgres `websearch_to_tsquery` (Keyword).

**Formula**:
$$ Score(d) = \frac{1}{k + rank_{vector}(d)} + \frac{1}{k + rank_{fts}(d)} $$
*(Where $k=60$)*

This ensures that a document ranking high in *either* list is surfaced, effectively handling both "concept" queries and "exact match" queries.

### 3. Backend & Verification
- Updated `match_papers` RPC to accept `query_text`.
- Updated `server/main.py` -> `get_feed` to pass the user query to both search engines.
- Created `server/investigate_hybrid_search.py` to verify results.

## Outcome
- Searching for specific terms like "Transformer" now bubbles relevant papers to the top even if their vector similarity is moderate.
- Searching for concepts like "Neural Networks" continues to work via vector search.

## Related Commits
- `efbf274` feat(search): implement hybrid search (vector + fts) using RRF
- `c58b081` fix(server): lower vector search threshold to 0.25 based on investigation