# Client Bug Fix: Duplicate Feed Items (2025-12-01)

## Context
Users reported a React warning: `Encountered two children with the same key` while scrolling the feed. This occurred because the infinite scroll logic blindly appended fetched papers to the list. If network race conditions or pagination shifts caused the API to return papers already present in the client state, duplicates would be rendered with identical keys (ArXiv IDs).

## Fix
- **Component**: `client/src/components/Feed.tsx`
- **Change**: Updated the `setPapers` state update logic in `fetchPapers`.
- **Logic**: When appending new data (`isReset === false`), we now create a `Set` of existing paper IDs and filter the incoming `data` to exclude any ID that is already present.

```typescript
setPapers(prev => {
    const existingIds = new Set(prev.map(p => p.id));
    const newPapers = data.filter((p: Paper) => !existingIds.has(p.id));
    return [...prev, ...newPapers];
});
```

## Outcome
- Eliminated duplicate key warnings.
- Improved rendering stability and performance by avoiding unnecessary re-renders of duplicate components.
