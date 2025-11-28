# AI Chat Integration (Solar Pro)

**Date**: 2025-11-28
**Scope**: Server (LLM, Chat), Client (Workspace)

## Overview
We have integrated **Upstage Solar Pro** to power the "Workspace" chat interface. This enables users to ask questions about specific papers ("This Paper" mode) or their entire library ("Global Library" mode).

## Key Components

### 1. Server (`server/llm.py`)
- Created `LLMService` class.
- Wraps the `openai` Python client configured for `https://api.upstage.ai/v1/solar`.
- Uses model `solar-pro`.
- **System Prompt**: Dynamically constructed based on `context_text` (Current Paper) and `rag_context` (Library Search Results).

### 2. API Endpoint (`POST /chat`)
- **Location**: `server/main.py`
- **Logic**:
    1.  **Context Loading**: Fetches `full_text` (or fallback to `abstract`) if `paper_id` is present.
    2.  **RAG (Global Mode)**: If `mode="global"`, performs a vector search (`match_papers`) using the user's last message and appends results to the prompt.
    3.  **Streaming**: Returns a `StreamingResponse` to the client for real-time feedback.

### 3. Client (`Workspace.tsx`)
- Replaced mock `setTimeout` logic with `fetch(... stream: true)`.
- Implemented `TextDecoder` loop to handle the stream and update the UI incrementally.

### 4. Database
- Added `full_text` column to `papers` table (`migrations/20251128000000_add_full_text.sql`) to store future Document Parse results.

## Decisions (from `DECISION-2025-11-28-chat-context-rag.md`)
- **Context Strategy**: "Continuous Context". We do not auto-summarize when switching modes. We keep the full history and append the relevant paper/library context.
- **Error Handling**: If context limit is reached, we will fail gracefully (future work).

## Next Steps
- Populate `full_text` using Upstage Document Parse.
- Implement fine-grained chunking (`paper_chunks`) for better Global RAG.
