# Recommendation Engine Implementation

**Date**: 2025-11-30
**Scope**: Server & Client

## Overview
Implemented a personalized "For You" feed that recommends papers based on a user's liked papers. This moves the application from a static directory to an intelligent recommender system.

## Changes

### Server (`server/main.py`)
- **Updated `GET /papers/feed`**:
    - Added `mode` ("latest" | "for_you") and `user_id` parameters.
    - **Logic**:
        1. Fetch user's liked papers from `interactions` table.
        2. Calculate **User Interest Vector** (mean of liked paper embeddings).
        3. Perform **Vector Search** (`match_papers` RPC) using the interest vector.
        4. Filter out papers already liked by the user.
    - Fallback: Defaults to "Latest" (chronological) if no likes exist or user is anonymous.

### Client (`client/src/components/Feed.tsx`)
- **UI Update**:
    - Added "Latest" vs. "For You" toggle buttons.
    - "For You" state shows a prompt to sign in if the user is anonymous.
- **State Management**:
    - Added `mode` state to trigger re-fetching with the correct API parameters.

## verification
- **Imports**: Verified `numpy` and `supabase` imports via `uv run`.
- **Logic**: Code review confirms the flow: Likes -> Embeddings -> Mean -> Vector Search -> Filter.
