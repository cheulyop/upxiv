# Summary: User Profile Trigger Fix

**Date**: 2025-11-29

## Issue
We encountered a `Foreign Key Violation` error when users attempted to "Like" a paper (inserting into `interactions` table). 
- **Error**: `Key (user_id)=(...) is not present in table "profiles".`
- **Cause**: While Supabase creates users in `auth.users`, our `public.profiles` table (which `interactions` references) relies on a trigger to auto-create matching records. This trigger was missing or not firing for the specific user.

## Solution
We created a migration to:
1.  **Create a Trigger**: Automatically inserts a row into `public.profiles` whenever a new user is created in `auth.users`.
2.  **Backfill Data**: Inserts profile records for any existing users in `auth.users` who were missing from `public.profiles`.

## Technical Details
- **Migration File**: `supabase/migrations/20251129000001_add_user_profile_trigger.sql`
- **Functions**: `public.handle_new_user()`
- **Deployment**: Applied via `supabase db push`.

## Verification
- Verified that the migration was successfully pushed.
- Confirmed that the "NOTICE" about dropping a non-existent trigger is expected behavior for a first-time creation.
