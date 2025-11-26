# Agent Instructions

This file contains persistent instructions for AI agents working on this project.

## Core Mandates

Refer to `GEMINI.md` for the primary project guidelines, including:
- **Git Commit Guidelines** (Type, Scope, Atomic commits).
- **Documentation Strategy** (Directory structure, Principles).

## Documentation Maintenance

- **`docs/PROGRESS.md`**:
  - Update this file **every time** a significant task is completed.
  - Keep "Current Status" and "Next Steps" up-to-date.
  - Move old "Current Status" items to "History Summary" with a link to the relevant `history/` file.

- **`history/`**:
  - **NEVER** overwrite past history files. Create new ones for new plans or summaries.
  - Naming Convention: `TYPE-YYYY-MM-DD-topic.md` (e.g., `PLAN-2025-11-20-api-design.md`).

- **Style**
  - **No Emojis**: Do not use emojis in documentation files (`.md`).
  - Keep content professional and direct.

## Code Style

- **Client**: React + TypeScript + Tailwind CSS. Prefer functional components and hooks.
- **Server**: Python + FastAPI. Follow PEP 8.
