# Summary: Fix Search & Feed Behavior

## Context
We encountered a SQL type mismatch error when performing searches. The `match_papers` function was calculating an RRF score using `numeric` division (Postgres default for `1.0 / int`), but the function was declared to return `float`. This caused `42804` errors.

## Changes

### Database (Supabase)
- Created `supabase/migrations/20251128000007_fix_rrf_score_type.sql` to explicitly cast the RRF score calculation to `float`.
- Included `supabase/migrations/20251128000006_fix_match_papers_ambiguity.sql` which was created earlier to resolve ambiguous function overloads.

### Server
- Updated `server/main.py` to pass the `rrf_k` parameter to the `match_papers` RPC call, ensuring consistency with the new function signature.

### Client
- Updated `Feed.tsx` to disable infinite scrolling when a search query is active.
- **Reasoning**: The current vector/hybrid search implementation on the backend returns the top `N` matches sorted by relevance. It does not yet support cursor-based pagination efficiently. To prevent users from trying to load "page 2" (which doesn't exist in this context) or seeing duplicate top results, we disable the "Load More" trigger during search.

## Status
- Search is functional.
- Feed correctly switches between "Latest (Infinite Scroll)" and "Search Results (Top N)".
