# Implementation Checklist
**Date**: 2025-11-20 (Updated 2025-11-26)
**Scope**: Project-wide
**Status**: Active

## Phase 1: Project Setup & Infrastructure
- [x] Initialize Git repository.
- [x] Set up Monorepo structure (Client/Server folders).
- [x] Initialize **Vite + React** project (Client).
- [x] Initialize FastAPI project (Server) using **uv**.
- [x] Set up **Supabase Project** (Schema defined in `server/schema.sql`).
- [x] Configure Supabase Auth (Client integrated).

## Phase 2: Server Core & Data Pipeline
- [x] Implement ArXiv Scraper (`server/scraper.py`).
- [x] Integrate **Upstage Document Parse** (Embeddings in `server/embeddings.py`).
- [x] Design Database Schema (`server/schema.sql`).
- [x] Implement Embedding Pipeline (`server/ingest.py`).
- [ ] Create API endpoints (`server/main.py`):
    - [ ] `GET /papers/feed`: Fetch recommendations (Vector Search).
    - [ ] `POST /papers/feedback`: Submit like/dislike.
    - [ ] `POST /user/interests`: Update categories/keywords.

## Phase 3: Client MVP
- [x] Build Onboarding Flow (Basic Auth).
- [x] Build Main Feed UI (`Feed.tsx`).
- [ ] Connect Feed to Real API.
- [ ] Implement "Like/Dislike" interactions.
- [ ] Build Library View.

## Phase 4: AI & Chat Features
- [ ] Implement RAG (Retrieval Augmented Generation) for Chat.
- [ ] Build Chat UI.
- [ ] Implement "Refine Question" agent flow.

## Phase 5: Polish & Advanced Features
- [ ] Add Daily Digest logic.
- [ ] Improve Recommendation Algorithm.
- [ ] UI Polish.