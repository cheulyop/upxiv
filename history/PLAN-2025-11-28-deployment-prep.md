# Deployment Preparation Plan

**Date**: 2025-11-28
**Status**: Pending (Project Feature-Complete Check)

## Goal
Prepare the ArXiv Recommender System (Client + Server) for public deployment.

## 1. Frontend (`client`)
- **Centralize API Configuration**:
    - Problem: `http://localhost:8000` is hardcoded in multiple components (`Feed.tsx`, `Workspace.tsx`, `Library.tsx`).
    - Solution: Create `src/lib/config.ts` exporting `API_BASE_URL`.
    - Logic: `export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';`
- **Build Verification**:
    - Run `tsc && vite build` to ensure type safety and asset generation.
- **SPA Routing**:
    - Ensure `_redirects` (Netlify) or `vercel.json` (Vercel) exists to rewrite all routes to `index.html`.

## 2. Backend (`server`)
- **Dependency Management**:
    - Ensure `pyproject.toml` or `requirements.txt` includes all recent additions:
        - `langchain-text-splitters`
        - `aiohttp`
        - `openai` (and `asyncio` logic)
- **CORS**:
    - Keep `allow_origins=["*"]` for Hackathon simplicity.
- **Environment Variables**:
    - Document required variables for the hosting provider:
        - `SUPABASE_URL`, `SUPABASE_KEY`
        - `UPSTAGE_API_KEY`
        - `OPENAI_API_KEY` (if used)

## 3. Hosting Strategy (Recommended)
- **Frontend**: Vercel (Zero-config for Vite).
- **Backend**: Railway or Render (Native Python support).
    - **Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`

## 4. Pre-Flight Checklist
- [ ] Centralize Client API URL.
- [ ] Verify local build (`npm run build`).
- [ ] Check `pyproject.toml` dependencies.
- [ ] Verify `GET /health` on server.
