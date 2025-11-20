# Project Guidelines

## Git Commit Guidelines

**Format**: `type(scope): subject`

**Types**:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Formatting, missing semi-colons, etc. (no code change)
- `refactor`: Refactoring code (no new feature or bug fix)
- `perf`: Performance improvement
- `test`: Adding tests
- `chore`: Build process, dependency updates

**Rules**:
- **Atomic Commits**: Each commit should do ONE thing. Do not bundle multiple unrelated changes.
- **Scope**: Optional but recommended (e.g., `backend`, `frontend`, `auth`).
- **Subject**: Imperative mood ("add" not "added"), no capitalization, no period.
- **Explicit Staging**: **NEVER** use `git add .` or `git add -A`. Always add specific files (e.g., `git add src/components/Button.tsx`). This prevents accidental inclusion of ignored or temporary files.

## Documentation

- Store all AI-generated planning/design docs (e.g., `PLAN.md`) in the `history/` directory.
- Keep the repository root clean.