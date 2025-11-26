# Project Guidelines

## Git Commit Guidelines

**Format**: `type(scope): subject`

**Types**:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Formatting, minor style changes (no behavior change)
- `refactor`: Refactoring code (no new feature or bug fix)
- `perf`: Performance improvement
- `test`: Adding or updating tests
- `chore`: Build, tooling, dependency updates, CI

**Rules**:
- **Atomic commits**: Each commit should do ONE focused thing. Avoid bundling unrelated changes.
- **Scope** (optional but recommended): Short, component- or area-based name (e.g., `server`, `client`, `scraper`, `rag`, `llm`).
- **Subject**: Imperative mood ("add" not "added"), no trailing period, keep it concise.
- **Explicit staging**: **NEVER** use `git add .` or `git add -A`. Always stage specific paths.

---

## Documentation Strategy

This project should be documented **strategically and thoroughly**, while staying concise and focused on how to develop and use the system.

### Directory conventions

- `README.md`
  - High-level overview, goals, architecture summary, and roadmap for the ArXiv recommender system.

- `history/`
  - Planning/design documents (AI-generated or human).
  - Use descriptive filenames with timestamp + topic, e.g.:
    - `history/PLAN-2025-11-20-master.md`
    - `history/SUMMARY-2025-11-20-session-2-client.md`

- `docs/`
  - Stable user/developer documentation.
  - Examples:
    - `docs/USAGE.md` — how to setup the environment, run the scraper, and start the app.
    - `docs/ARCHITECTURE.md` — modules (data pipeline, recommendation engine, API, client).

- `docs/PROGRESS.md`
  - Single central progress summary document.
  - Always organized in this order: **Current Status → Next Steps → History Summary**.
  - History entries should be listed from newest to oldest, each with a 1–2 line summary.

- Per-area docs
  - `server/` and `client/` may have their own `README.md` focused on implementation details for that side.

### Documentation principles

- **Record plans and decisions in `history/`**
  - Each plan/design doc should state scope + date, summarize current status, and note any major deviations from earlier plans.

- **Use `docs/PROGRESS.md` as the entry point**
  - Keep it short and high-level.
  - Update it when major milestones are reached or plans materially change.
  - Link from PROGRESS to relevant `history/` docs for detail.

- **Centralize agent instructions in `AGENTS.md`**
  - Persistent instructions for the agent (coding/doc rules, how to maintain PROGRESS/history) belong here, not in other docs.

- **Document from the reader’s perspective**
  - Assume a future contributor has no prior context; explain how to run, extend, and reason about the system.

- **Professional Tone**
  - Avoid using emojis in documentation. Keep the tone professional and concise.
