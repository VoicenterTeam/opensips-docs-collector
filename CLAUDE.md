# Claude Code Instructions (CLAUDE.md)

## CRITICAL INSTRUCTIONS FOR AI AGENTS

You are working on the **OpenSIPS Documentation Collector** project. This project uses a **Documentation-First** methodology.

### 1. The Golden Rule
**NEVER implement code without consulting the corresponding documentation in `docs/` first.**
- If you need to implement a schema, read `docs/schemas/`.
- If you need to implement a workflow, read `docs/workflows/`.
- If documentation is missing, **create the documentation first**.

### 2. Project Architecture
This is a **MASTRA**-based application that:
1. **Discovers** documentation URLs from OpenSIPS.org.
2. **Extracts** structured data using LLMs (Cerebras GLM / Google Flash / Anthropic / OpenAI).
3. **Validates** data against strict Zod schemas.
4. **Enhances** data with cross-references.
5. **Consolidates** everything into a single MCP-compatible JSON file.

### 3. Build & Test Commands
- `npm run build` — compile TypeScript.
- `npm test` — run the full Jest suite (unit + integration).
- `npm run collect:3.6` / `npm run collect:3.4` — collect full docs for a version end-to-end.
- `npm run b2b_entities:3.6` — collect a single module (fast smoke test).
- CLI entry: `node dist/index.js <command>` where commands are `collect`, `collect-module`, `status`, `retry`, `list`.

### 4. Module Extraction (section-based + batched)
Module extraction uses an **orchestrator + per-section** architecture:
- `src/workflows/modules/extract-module-orchestrator.workflow.ts` — 7-step pipeline (fetch → init sections → extract-all → merge → validate → write → update-state).
- `src/workflows/modules/module-sections.workflow.ts` + `module-section.factory.ts` — per-section workflow builders for the 8 sections: overview, parameters, functions, MI, statistics, events, pvars, examples.
- `src/workflows/modules/batched-parameters.workflow.ts` / `batched-functions.workflow.ts` + `batched-section.factory.ts` — kick in when a section has >10 items; discover names first, then extract in batches of 5, caching each batch in state.
- `src/services/state.service.ts` — tracks section + batch completion so failures are resumable without redoing completed work.
- `src/services/converter.service.ts` — `splitByHeadings()` scopes HTML per-section to reduce prompt size.

See `docs/workflows/extract-module.workflow.md` and `docs/workflows/batched-extraction.workflow.md` for the full spec.

### 5. LLM Provider (multi-model failover)
`src/services/llm.service.ts` exposes a failover chain: **Cerebras GLM -> Google Flash -> Google Flash Lite**. Each model has its own timeout; on timeout or error the next model in the chain is tried. Use the abstraction — do not call provider SDKs directly.
- Always provide the target JSON Schema to the LLM.
- Prompts live in `src/config/promts.config.ts` (the source of truth); `docs/opensips-llm-extraction-prompts.md` is synced from it.
- Multi-pass strategy: raw extraction -> schema validation -> retry/fix on validation failure.

See `docs/llm/PROVIDER-CONFIG.md` and `docs/llm/MULTI-PASS-STRATEGY.md`.

### 6. State Management
- **Never** rely on memory for long-running processes.
- **Always** read/write to the version state file (`data/state/{version}-state.json`).
- If a process fails, it must be resumable from the state file.

### 7. Code Standards
- **Language**: TypeScript (Strict Mode).
- **Style**: Airbnb (via ESLint).
- **Testing**: Jest (Unit + Integration).
- **Documentation**: JSDoc for all functions/classes.
- **No `any`**: Use proper types or Zod inferred types.

### 8. Schema Integrity
The JSON schemas in `docs/schemas/` are strict.
- Do not add fields to the code that are not in the docs.
- If you need a new field, update the documentation first.

### 9. Folder Structure Map
```
/
├── CLAUDE.md                    # Agent instructions (you are here)
├── docs/                        # SOURCE OF TRUTH
│   ├── architecture/            # System design
│   ├── schemas/                 # JSON schema specs (incl. module-sections.schema.md)
│   ├── services/                # Service layer docs
│   ├── workflows/               # Workflow docs (incl. batched-extraction.workflow.md)
│   ├── llm/                     # LLM strategy, prompts, provider config
│   └── opensips-llm-extraction-prompts.md  # Synced from src/config/promts.config.ts
├── src/
│   ├── config/                  # Runtime configuration + prompt templates (source of truth)
│   ├── workflows/               # Mastra workflow definitions (core, guides, modules, discovery, output)
│   ├── tools/                   # Mastra tools
│   ├── agents/                  # Extraction agents
│   ├── schemas/                 # Zod definitions (must match docs/schemas)
│   ├── services/                # Core logic (state, file, fetcher, converter, llm)
│   └── index.ts                 # CLI entry point
├── tests/                       # Jest tests (unit + integration)
├── data/                        # Output + state (gitignored)
└── .claude/settings.local.json  # Per-user Claude Code permissions (gitignored)
```

### 10. Workflow Implementation Pattern
Every workflow must:
1. Define input/output Zod schemas.
2. Log start/end via `console.info` with a `[workflow-name]` prefix (or `ora` spinner in the CLI).
3. Update the state file upon completion of steps.
4. Handle errors gracefully (log to state file, don't crash the process).
5. Use prompts from `src/config/promts.config.ts` as the baseline for all LLM interactions.

---
**When in doubt, check `docs/README.md`**
