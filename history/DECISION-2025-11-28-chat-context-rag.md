# Architecture Decision Record: Chat Context & RAG Strategy

**Date**: 2025-11-28
**Status**: Decided
**Context**: "Workspace" Feature Implementation

## 1. Problem Statement
We are building a "Workspace" view where users can read a specific paper and chat about it ("This Paper" mode). Users can also toggle to "Global Library" mode to ask questions across their saved papers.

**Key Challenges**:
1.  **Context Switching**: How to maintain conversation continuity when the user switches between modes (e.g., Paper -> Library -> Paper).
2.  **Context Limits**: How to manage the Limited Context Window of the LLM (Upstage Solar Pro) while providing sufficient information for accurate answers.
3.  **Data Granularity**: The `papers` table currently stores only metadata (abstracts), which is insufficient for deep Q&A. Full text is needed.

## 2. Discussion Points

### A. Context Persistence Strategy
**Question**: *How should we handle the system prompt context when the user switches modes? Should we summarize the previous mode's conversation?*

**Option 1: Auto-Summarization**
- *Mechanism*: When switching modes, use the LLM to summarize the previous session and inject it into the new context.
- *Pros*: Saves tokens.
- *Cons*: "Magical" behavior that might lose specific details the user cares about. Adds latency.

**Option 2: Continuous Context (Selected)**
- *Mechanism*: Keep the entire conversation history (User/Assistant messages) intact in the prompt, regardless of mode.
- *Behavior*:
    - **Paper -> Library**: The prompt contains `{System: Paper A Context} + {History} + {RAG: Library Snippets}`. The model has full visibility of the paper *and* the new search results.
    - **Library -> Paper**: The prompt reverts to `{System: Paper A Context} + {History}`.
- *Rationale*: Users expect the chat to "remember" everything. An explicit "Context Full" error is preferable to implicit, lossy summarization.

### B. Data Structure & Chunking
**Question**: *How do we store and retrieve paper content? Should we use full text or chunks?*

**Decision**: **Hybrid Storage**
1.  **`papers` Table**:
    - Add `full_text` (TEXT) column to store the **complete Markdown output** from Upstage Document Parse.
    - **Usage**: "This Paper" mode. We inject the *entire* text into the context window (relying on Solar Pro's large context) to ensure maximum accuracy without retrieval loss.
2.  **`paper_chunks` Table (Planned)**:
    - Stores granular sections (paragraphs/headers).
    - **Usage**: "Global Library" mode. We cannot fit all papers into context, so we use Vector Search to retrieve only relevant chunks.

### C. Ingestion Workflow
**Question**: *When do we parse and chunk?*

**Decision**:
- **Ingestion Time**: Ideally, papers are parsed (Upstage DP) and chunked immediately upon scraping.
- **Current MVP**: We will implement `full_text` storage first. Chunking is a Phase 2 optimization for the Library mode.

## 3. Implementation Plan

### Phase 1: "This Paper" & Basic Chat (Current)
1.  **Schema**: Add `full_text` column to `papers`.
2.  **Backend**:
    - Implement `POST /chat`.
    - Logic:
        - Fetch `papers.full_text` (if available) or fallback to `abstract`.
        - Inject into System Prompt.
        - Stream response using `Upstage Solar Pro`.
3.  **Client**: Connect Workspace Chat UI to this endpoint.

### Phase 2: "Global Library" & RAG (Next)
1.  **Schema**: Create `paper_chunks` table.
2.  **Pipeline**: Implement chunking logic (splitting Markdown by headers).
3.  **Backend**: Implement RAG logic for `mode="global"`.

## 4. Nuances & Edge Cases
- **"Context Full"**: If `(Paper + History) > Limit`, we will reject the request and ask the user to clear/summarize, rather than silently truncating.
- **Library -> Paper Switch**: If a user starts in Library mode (no specific paper context) and then selects a paper, that paper's text is immediately injected into the system prompt for subsequent turns.

---
**References**:
- [Upstage Solar API Docs](https://console.upstage.ai/docs/capabilities/generate/chat)
- [Upstage Document Parse Docs](https://console.upstage.ai/docs/capabilities/digitize/document-parsing)
