# Session "Mode" Removal

## Scope
- Removed the `mode` column from the `chat_sessions` database table and all associated application logic.
- Simplified session management to rely purely on `paper_id` presence for navigation and context determination.

## Changes

### Database
- **Migration**: Created and applied `20251130000000_remove_chat_mode.sql` which drops the `mode` column from `chat_sessions`.

### Backend (`server/main.py`)
- Removed `mode` field from the `ChatSession` Pydantic model.
- Updated `POST /chat` endpoint to stop inserting the `mode` field when creating new sessions.
- *Note*: The `ChatRequest` model still retains a transient `mode` field (`"paper"` or `"global"`) to instruct the LLM service on whether to perform RAG for the *current* turn, but this is no longer persisted as a property of the session itself.

### Frontend
- **Interfaces**: Removed `mode` from `ChatSession` interfaces in:
  - `client/src/components/Sidebar.tsx`
  - `client/src/components/GlobalChatBubble.tsx`
  - `client/src/pages/Workspace.tsx`
- **Logic**: Removed all conditional logic that depended on `session.mode`. Navigation is now exclusively determined by:
  - `paper_id` exists $\rightarrow$ Navigate to Paper Workspace.
  - `paper_id` is null $\rightarrow$ Open Global Chat Bubble.

## Technical Decisions
- **Simplified Architecture**: We determined that distinguishing "session types" was creating unnecessary complexity and state synchronization bugs (like the duplicate session issue).
- **Transient Context**: A session is now just a container for a conversation. The "context" (Paper vs. Global) is dynamic and can change per message (via the toggle in the UI), but the session's "home" is fixed by whether it was created on a specific paper or not.
