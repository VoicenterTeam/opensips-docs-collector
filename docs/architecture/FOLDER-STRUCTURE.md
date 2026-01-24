# Project Folder Structure

This document details the purpose of every directory and key file in the OpenSIPS Documentation Collector.

## Root Directory

| File/Folder | Purpose |
|-------------|---------|
| `AGENTS.md` | Critical instructions for AI agents. The "Constitution" of the project. |
| `docs/` | **Source of Truth**. Contains all planning, specs, and documentation. |
| `src/` | Source code for the application. |
| `tests/` | Jest test suites. |
| `data/` | Runtime data storage (gitignored except .keep). |
| `package.json` | Dependencies and scripts. |
| `tsconfig.json` | TypeScript configuration (Strict mode enabled). |
| `.env.example` | Template for environment variables. |

## Documentation (`docs/`)

See [docs/README.md](../README.md) for detailed breakdown. This folder mirrors the structure of `src/` where applicable, ensuring every code component has a corresponding documentation file.

## Source Code (`src/`)

```
src/
├── index.ts                    # CLI Entry Point. Sets up Commander.js.
│
├── mastra/                     # MASTRA Configuration
│   └── index.ts                # Exports the configured Mastra instance.
│
├── config/                     # Configuration
│   ├── llm.config.ts           # LLM provider settings.
│   ├── promts.config.ts        # Prompt templates (source of truth).
│   └── app.config.ts           # Application-wide constants.
│
├── schemas/                    # Zod Schema Definitions
│   ├── index.ts                # Exports all schemas.
│   ├── base.schema.ts          # BaseDocumentSchema.
│   ├── modules.schema.ts       # Module-specific schemas.
│   └── core/                   # Core documentation schemas.
│
├── workflows/                  # MASTRA Workflow Definitions
│   ├── index.ts                # Registry of all workflows.
│   ├── main.workflow.ts        # Orchestrator.
│   ├── discovery/              # Discovery phase workflows.
│   ├── modules/                # Module extraction workflows.
│   ├── core/                   # Core extraction workflows.
│   ├── guides/                 # Guide extraction workflows.
│   └── output/                 # Enhancement and Consolidation.
│
├── tools/                      # MASTRA Tools
│   ├── fetch-html.tool.ts      # Tool wrapper for FetcherService.
│   ├── parse-list.tool.ts      # Tool wrapper for list parsing.
│   └── ...                     # Other atomic tools.
│
├── agents/                     # LLM Agents
│   ├── doc-extractor.agent.ts  # The main extraction agent.
│   └── prompts/                # Deprecated (use config/promts.config.ts).
│
├── services/                   # Business Logic Services
│   ├── state.service.ts        # Manages JSON state files.
│   ├── file.service.ts         # Handles disk I/O.
│   ├── fetcher.service.ts      # Handles HTTP requests.
│   ├── converter.service.ts    # Handles HTML->Markdown.
│   └── llm.service.ts          # LLM Provider abstraction.
│
└── utils/                      # Shared Utilities
    ├── url.util.ts             # URL manipulation.
    ├── logger.util.ts          # Centralized logging.
    └── validation.util.ts      # Schema validation helpers.
```

## Data Directory (`data/`)

```
data/
├── state/                      # State Files
│   ├── 3.6-state.json          # Collection state for v3.6.
│   └── 3.5-state.json          # Collection state for v3.5.
│
└── processed/                  # Output Files
    └── 3.6/                    # Version specific output.
        ├── modules/            # Individual module JSONs.
        ├── core/               # Individual core doc JSONs.
        ├── guides/             # Individual guide JSONs.
        └── opensips-3.6.json   # Final consolidated output.
```

## Testing (`tests/`)

```
tests/
├── unit/                       # Unit tests for services and utils.
├── integration/                # Workflow integration tests.
├── e2e/                        # End-to-end tests.
└── fixtures/                   # Static data for tests.
    ├── html/                   # Sample HTML pages from OpenSIPS.
    └── json/                   # Expected JSON outputs.
```
