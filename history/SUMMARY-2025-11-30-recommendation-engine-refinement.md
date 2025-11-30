# Recommendation Engine Refinement

**Date**: 2025-11-30
**Scope**: Server & Client

## Overview
Refined the "For You" recommendation engine to handle pagination correctly via server-side slicing and fixed a critical type error in embedding calculation.

## Changes

### Server (`server/main.py`)
- **Fix Type Error**: `add.reduce` error in numpy was caused by embeddings potentially being parsed as strings. Added `json.loads` and explicit `dtype=float` conversion.
- **Implement Pagination**: 
    - Since `match_papers` (vector search) does not support offset, we now fetch `offset + limit` items.
    - Added server-side slicing: `valid_papers[offset : offset + limit]`.
- **Limit Recommendations**: Capped max "For You" items to 8 to ensure performance during the demo.

### Client (`client/src/components/Feed.tsx`)
- **UI Update**: Added "Latest" vs. "For You" toggle.
- **Logic**: Passing `mode='for_you'` and `user_id` to the API.

## Verification
- **Curl Test**: Validated that `GET /papers/feed?mode=for_you...` returns JSON without 500 error.
- **Pagination Test**: Verified that offset logic returns the correct slice (or empty if out of bounds).
