# ArXiv Recommender System - Master Plan
**Date**: 2025-11-28
**Scope**: Project-wide
**Status**: In Progress (Session 3: Client Architecture & Refactor)

## 1. Project Goal
Build a web application that recommends new ArXiv papers based on user interests (categories, keywords, research questions) and learns from user feedback (likes/dislikes) to improve recommendations over time.

## 2. Core Features
- **Onboarding & Settings**:
    - Select ArXiv categories (e.g., `cs.AI`, `cs.LG`).
    - Enter keywords (e.g., "LLM", "Agents", "RAG").
    - Define "Research Questions" (e.g., "How to improve RAG with knowledge graphs?").
- **Data Pipeline**:
    - Daily scraping of ArXiv API/RSS for selected categories.
    - **Parsing**: **Upstage Document Parse** (for high-quality PDF extraction).
    - **Generating embeddings**: For abstracts and parsed content.
- **Recommendation Engine**:
    - **Filtering**: Keyword matching + Category filtering.
    - **Semantic Search**: Vector similarity between papers and User Questions/Interests.
    - **Personalization**: Re-ranking based on user feedback (positive/negative examples stored in Vector DB).

## 3. User Interface Architecture (Updated 2025-11-28)
The client employs a **3-Page Architecture** with a persistent Global Layout.

### Global Layout
- **Sidebar Navigation**: Persistent on all pages (minimized/hidden on mobile).
    - **Top**: Logo/Brand.
    - **Nav Items**: "Discover" (Home), "My Library" (Saved), "Settings".
    - **Contextual Filters**: (Only visible on Home) Search, Content Type, Topics.
- **Global Chat Bubble**: Floating action button (bottom-right) for quick "Assistant" access (persists except on Workspace view).

### Core Views (Routes)
1.  **Home / Discover (`/`)**:
    - **Style**: "CryptoCourse" aesthetic (Clean, white/gray theme, button-like cards).
    - **Hero**: "Learn Research Papers" header with `AnimatedCube`.
    - **Content**: Dense grid of paper cards (`grid-cols-4` on large screens).
    - **Logic**: Filters in sidebar drive the feed content.

2.  **The Workspace (`/paper/:id`)**:
    - **Purpose**: Deep reading and analysis.
    - **Layout**: Split-Screen interface.
        - **Left (60%)**: PDF Viewer.
        - **Right (40%)**: Unified Chat Interface (Context: This Paper vs. Global Library).

3.  **My Library (`/library`)**:
    - **Purpose**: Management of saved papers.
    - **Layout**: List View (Table style).
    - **Columns**: Title, Authors, Date, Actions (Delete, Download).

## 4. Tech Stack
- **Client**:
    - **Framework**: **Vite + React** (SPA).
    - **Routing**: **react-router-dom**.
    - **Styling**: Tailwind CSS v3.
    - **State Management**: React Hooks / Context.
    - **UI Components**: Custom components with `lucide-react`.
- **Server**:
    - **Framework**: FastAPI (Python).
    - **Database**: **Supabase** (PostgreSQL + pgvector).
- **AI/ML**:
    - **LLM**: Google Gemini Pro (via API).
    - **Parsing/Embeddings**: **Upstage** API.

## 5. Architecture Diagram
```mermaid
graph TD
    User[User] -->|Interacts| FE[React Client]
    
    subgraph "Client Routing"
        FE -->|/| Home[Home: Feed & Filters]
        FE -->|/paper/:id| Workspace[Workspace: PDF & Chat]
        FE -->|/library| Library[Library: List View]
    end

    FE -->|API Calls| BE[FastAPI Server]
    BE -->|Read/Write| DB[(Postgres + pgvector)]
    BE -->|Scrape| Arxiv[ArXiv API]
    BE -->|Generate| LLM[Gemini API]
```

## 6. Implementation Status

- [x] **Session 1: Server & Data Pipeline**
    - [x] Database Schema, ArXiv Scraper, Embeddings, Ingestion.

- [x] **Session 2: Client MVP (Initial)**
    - [x] Vite Setup, Basic Feed, Supabase Auth.

- [ ] **Session 3: Client Architecture Refactor (Current)**
    - [ ] Install `react-router-dom`.
    - [ ] Implement Global Sidebar & Layout.
    - [ ] Refactor Home View ("CryptoCourse" Style).
    - [ ] Scaffold Workspace & Library Views.

- [ ] **Session 4: Recommendation Engine**
    - [ ] FastAPI Endpoints.
    - [ ] Vector Search Integration.

## Related Commits
- `b2bbc7c` docs: add project plan and implementation plan