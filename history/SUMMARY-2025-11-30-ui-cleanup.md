# UI Cleanup & Polish

## Context
Following the sidebar layout fixes, there were several other minor UI improvements and code cleanup tasks pending in the codebase. These changes focus on improving the "Feed" loading state and removing unused imports/improving types.

## Changes

### 1. Feed UI Polish
- **Animated Loading State**: Replaced the standard spinner in `Feed.tsx` with the custom `AnimatedCube` component. This aligns the loading experience with the project's "Animated Cube" branding.
- **Hero Section Removal**: Removed the static "Learn Research Papers" hero section from the Feed to prioritize content and reduce visual noise.
- **Search Interaction**: explicitly set `loading(true)` when resetting search state to ensure the loading indicator appears immediately.

### 2. Code Cleanup
- **Unused Imports**: Removed unused variables and imports in:
  - `client/src/components/GlobalChatBubble.tsx` (e.g., `Bot`)
  - `client/src/pages/Workspace.tsx` (e.g., `Clock`)
- **Type Imports**: Improved TypeScript import syntax in `client/src/context/ChatUIContext.tsx`.

## Outcome
The application codebase is cleaner (fewer linting warnings) and the Feed UI now features a more branded and polished loading state.
