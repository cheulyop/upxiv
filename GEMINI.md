### Managing AI-Generated Planning Documents

AI assistants often create planning and design documents during development:
- PLAN.md, IMPLEMENTATION.md, ARCHITECTURE.md
- DESIGN.md, CODEBASE_SUMMARY.md, INTEGRATION_PLAN.md
- TESTING_GUIDE.md, TECHNICAL_DESIGN.md, and similar files

**Best Practice: Use a dedicated directory for these ephemeral files**

**Recommended approach:**
- Create a `history/` directory in the project root
- Store ALL AI-generated planning/design docs in `history/`
- Keep the repository root clean and focused on permanent project files
- Only access `history/` when explicitly asked to review past planning

**Example .gitignore entry (optional):**
```
# AI planning documents (ephemeral)
history/
```

**Benefits:**
- ✅ Clean repository root
- ✅ Clear separation between ephemeral and permanent documentation
- ✅ Easy to exclude from version control if desired
- ✅ Preserves planning history for archeological research
- ✅ Reduces noise when browsing the project

### Git Commit Guidelines

We follow the **Semantic Commit** pattern with **Atomic Commits**.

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

### Important Rules

- ✅ Store AI planning docs in `history/` directory
- ✅ **Make Semantic & Atomic Commits**
- ❌ Do NOT clutter repo root with planning documents
- ❌ Do NOT bundle unrelated changes in one commit

For more details, see README.md and QUICKSTART.md.