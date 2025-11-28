# Summary: Last Updated Indicator

**Date**: 2025-11-28

## Overview
Implemented a "Last Updated" indicator in the feed to inform users when the system last checked for new papers.

## Changes

### 1. Database
- Created `system_status` table to store key-value system state.
- Applied migration `20251128000008_add_system_status.sql`.

### 2. Backend (Server)
- **Scheduler**: Updates `system_status` with current timestamp (`last_arxiv_check`) after every fetch cycle.
- **API**: Added `GET /system/status` endpoint to retrieve this timestamp.

### 3. Frontend (Client)
- **Feed**: Fetches system status on load.
- **UI**: Displays "Updated Xm ago" next to the search bar for better visibility.

## Files Modified
- `supabase/migrations/20251128000008_add_system_status.sql`
- `server/scheduler.py`
- `server/main.py`
- `client/src/components/Feed.tsx`
