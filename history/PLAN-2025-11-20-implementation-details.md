# Implementation Checklist
**Date**: 2025-11-20
**Scope**: Project-wide
**Status**: Active

## Phase 1: Project Setup & Infrastructure
- [ ] Initialize Git repository (already done).
- [ ] Set up Monorepo structure (or separate folders for `frontend` and `backend`).
- [ ] Initialize **Vite + React** project (Frontend).
- [ ] Initialize FastAPI project (Backend) using **uv**.
- [ ] Set up **Supabase Project** (or local Supabase via Docker).
- [ ] Configure Supabase Auth (Google/GitHub providers).

## Phase 2: Backend Core & Data Pipeline
- [ ] Implement ArXiv Scraper (using `arxiv` python package or RSS).
- [ ] Integrate **Upstage Document Parse** for PDF processing.
- [ ] Design Database Schema (Papers, Users, Interactions, Embeddings).
- [ ] Implement Embedding Pipeline (Text -> Vector).
- [ ] Create API endpoints for:
    - `GET /papers/feed`: Fetch recommendations.
    - `POST /papers/feedback`: Submit like/dislike.
    - `POST /user/interests`: Update categories/keywords.

## Phase 3: Frontend MVP
- [ ] Build Onboarding Flow (Select Categories, Enter Keywords).
- [ ] Build Main Feed UI (Card view of papers).
- [ ] Implement "Like/Dislike" interactions.
- [ ] Build Library View (Saved papers).

## Phase 4: AI & Chat Features
- [ ] Implement RAG (Retrieval Augmented Generation) for Chat.
- [ ] Build Chat UI (Bubble + Full Page).
- [ ] Implement "Refine Question" agent flow.

## Phase 5: Polish & Advanced Features
- [ ] Add Daily Digest logic.
- [ ] Improve Recommendation Algorithm (Collaborative filtering, Hybrid search).
- [ ] UI Polish (Animations, Dark Mode).
