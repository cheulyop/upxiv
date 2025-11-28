# Summary: Scheduler Optimization & UI Paper Card Polish

**Date**: 2025-11-28

## Overview
Optimized the backend scheduler to prevent data loss during high-volume periods and polished the frontend `PaperCard` component to display relative publication times, enhancing the "live" feed experience.

## Changes

### 1. Scheduler Optimization (Server)
- **Problem**: The scheduler was fetching papers every 60 minutes with a hard limit of 20 papers. If >20 papers were published in that hour, the system would miss the older ones in that batch (as it always fetches the *latest* 20).
- **Solution**: Reduced the scheduler interval to **10 minutes**.
- **Impact**: Increased maximum ingestion capacity from 100 papers/hour (20 * 5 cats) to ~600 papers/hour effectively, ensuring no gaps in data collection.

### 2. Paper Card UI Polish (Client)
- **Feature**: Replaced raw date strings with relative time (e.g., "2h ago", "1d ago").
- **Implementation**: Added `formatRelativeTime` utility function.
- **UX**: Added a tooltip to display the exact local date and time on hover.

### 3. Data Integrity Check
- **Investigation**: Verified why papers showed dates from 2 days ago.
- **Finding**: Database contains papers from Nov 26th (UTC). The gap is due to ArXiv not publishing on Nov 27th (Thanksgiving holiday). Timezone conversion in UI is correct.
- **Tool**: Added `server/check_dates.py` for quick database date verification.

## Files Modified
- `server/scheduler.py`: Adjusted `interval_minutes`.
- `client/src/lib/utils.ts`: Added `formatRelativeTime`.
- `client/src/components/PaperCard.tsx`: Integrated relative time and tooltip.
- `server/check_dates.py`: Created utility script.
