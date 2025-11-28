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

## Development Philosophy

- **Robustness over Convenience**: Do not settle for simple, ad-hoc fixes. Always prefer flexible, scalable solutions that reduce technical debt, even if they require more initial effort.
- **Architectural Integrity**: Ensure changes align with the broader system architecture. Avoid "patching" issues in ways that create future maintenance burdens.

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
  - **NEVER** overwrite past history files. Create new ones for new plans or summaries.

- `docs/`
  - Stable user/developer documentation.
  - Examples:
    - `docs/USAGE.md` — how to setup the environment, run the scraper, and start the app.
    - `docs/ARCHITECTURE.md` — modules (data pipeline, recommendation engine, API, client).

- `docs/PROGRESS.md`
  - Single central progress summary document.
  - Always organized in this order: **Current Status → Next Steps → History Summary**.
  - **Current Status**: Keep strictly up-to-date. Move old status items to "History Summary".
  - **History Summary**: List entries from newest to oldest, each with a 1–2 line summary linked to `history/` docs.

- Per-area docs
  - `server/` and `client/` may have their own `README.md` focused on implementation details for that side.

### Documentation principles

- **Record plans and decisions in `history/`**
  - Each plan/design doc should state scope + date, summarize current status, and note any major deviations from earlier plans.
  - **Related Commits**: Include a section listing relevant commit hashes and messages to link documentation to code changes.

- **Use `docs/PROGRESS.md` as the entry point**
  - Keep it short and high-level.
  - Update it **every time** a significant task is completed.
  - Link from PROGRESS to relevant `history/` docs for detail.

- **Document from the reader’s perspective**
  - Assume a future contributor has no prior context; explain how to run, extend, and reason about the system.

- **Professional Tone**
  - Avoid using emojis in documentation. Keep the tone professional and concise.

---

## Code Style & Architecture

- **Client**: 
  - **Stack**: Vite + React + TypeScript + Tailwind CSS.
  - **Pattern**: Prefer functional components and custom hooks.
  
- **Server**: 
  - **Stack**: Python + FastAPI. 
  - **Pattern**: Follow PEP 8 standards. Use `uv` for dependency management.
