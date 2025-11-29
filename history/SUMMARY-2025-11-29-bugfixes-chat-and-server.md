# Summary: Bug Fixes - Server Query & Client Chat UI

## Date: 2025-11-29

## Overview
Addressed two blocking issues discovered during testing: a server-side crash when retrieving chat history and a client-side UI glitch in the global chat bubble.

## Changes

### 1. Server-side: Supabase `order` Parameter Fix
- **Issue**: The `get_chat_messages` endpoint failed with `TypeError: order() got an unexpected keyword argument 'asc'`.
- **Cause**: The Supabase Python client does not support `asc=True` in the `.order()` method.
- **Fix**: Changed usage to `.order("created_at", desc=False)`.
- **File**: `server/main.py`

### 2. Client-side: Chat Stream Loading Indicator
- **Issue**: When the assistant started streaming a response, both the "Loading..." indicator (with an avatar) and the actual message (with an avatar) were visible simultaneously.
- **Cause**: The loading state `isStreaming` remained `true` while the message content was being accumulated.
- **Fix**: Updated the condition to only show the loading indicator if `isStreaming` is `true` AND the last message is *not* from the assistant.
- **File**: `client/src/components/GlobalChatBubble.tsx`

## Impact
- Chat history now loads correctly without 500 errors.
- Chat UI is cleaner with no visual duplication during response generation.
