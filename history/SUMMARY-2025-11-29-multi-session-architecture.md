# Summary: Multi-Session Chat Architecture
Date: 2025-11-29
Focus: Unifying chat session management across Workspace, Library, and Global Bubble.

## Changes Implemented

### 1. Global Chat Bubble (`GlobalChatBubble.tsx`)
*   **Unified History**: Now displays *all* user sessions.
*   **Smart Navigation**:
    *   **Global Sessions**: Open directly within the bubble overlay.
    *   **Paper Sessions**: Render with a `FileText` icon and navigate the user to `/paper/:id?session_id=...`.
*   **Context Control**: Now consumes `ChatUIContext` to allow remote control (e.g., from Sidebar).

### 2. Workspace (`Workspace.tsx`)
*   **Session Management UI**: Added "History" (Clock) and "New Chat" (Plus) buttons to the chat header.
*   **Context-Aware Filtering**: The history dropdown filters sessions to show only those linked to the **current paper ID**.
*   **Session Switching**: Clicking a history item updates the URL `session_id` param, triggering a reload of that specific conversation context without refreshing the page.

### 3. Library (`Library.tsx`)
*   **Expandable Rows**: Added a chevron toggle to paper rows.
*   **Inline History**: Expanding a row fetches and displays the chat sessions specific to that paper.
*   **Direct Access**: Users can jump straight into a specific past conversation from their library.

### 4. Sidebar (`Sidebar.tsx`)
*   **Unified Recent Research**: Now displays both Global (Globe icon) and Paper (File icon) chats.
*   **Interaction**:
    *   Clicking a **Global Chat** opens the Global Chat Bubble via `ChatUIContext`.
    *   Clicking a **Paper Chat** navigates to the Workspace.

### 5. Architecture
*   **ChatUIContext**: Created a new context to manage the Global Chat Bubble's open/closed state and active session, bridging the Sidebar and Bubble components.

## Logic Verification
We confirmed that the **LLM Context** in the workspace always includes the current paper's full text, regardless of whether "Library Mode" (RAG) is toggled on. Therefore, it is valid to view any session associated with a paper in the Workspace, as the fundamental context requirement (the paper itself) is always met.