# ArXiv Recommender System

A personalized research paper recommendation engine that learns from your interests and feedback.

## 🎯 Goal
Build a web application that keeps researchers up-to-date with the latest ArXiv papers by recommending content based on selected categories, keywords, and specific research questions.

## 🏗️ Architecture

- **Client**: React (Vite) + Tailwind CSS + Supabase Auth.
- **Server**: FastAPI (Python) for recommendation logic and data processing.
- **Data Pipeline**:
    - **Scraper**: Fetches daily papers from ArXiv.
    - **Parser**: Upstage Document Parse for high-quality content extraction.
    - **Embeddings**: Upstage Solar Embeddings for semantic search.
- **Database**: Supabase (PostgreSQL + pgvector).

## 📚 Documentation

- [**Progress & Status**](docs/PROGRESS.md) — Start here to see where we are.
- [**Architecture**](docs/ARCHITECTURE.md) — Detailed system modules.
- [**Usage**](docs/USAGE.md) — Setup and running instructions.

## 🚀 Getting Started

See `docs/USAGE.md` (coming soon) for detailed setup instructions.

### Quick Start (Dev)

1.  **Client**:
    ```bash
    cd client
    npm install
    npm run dev
    ```

2.  **Server**:
    ```bash
    cd server
    uv run main.py
    ```
