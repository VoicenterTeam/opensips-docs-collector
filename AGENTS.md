# AI Agent Instructions (AGENTS.md)

## 🛑 CRITICAL INSTRUCTIONS FOR AI AGENTS

You are working on the **OpenSIPS Documentation Collector** project. This project uses a **Documentation-First** methodology.

### 1. The Golden Rule
**NEVER implement code without consulting the corresponding documentation in `docs/` first.**
- If you need to implement a schema, read `docs/schemas/`.
- If you need to implement a workflow, read `docs/workflows/`.
- If documentation is missing, **create the documentation first**.

### 2. Project Architecture
This is a **MASTRA**-based application that:
1. **Discovers** documentation URLs from OpenSIPS.org
2. **Extracts** structured data using LLMs (Gemini 3 Pro/OpenAI)
3. **Validates** data against strict Zod schemas
4. **Enhances** data with cross-references
5. **Consolidates** everything into a single MCP-compatible JSON file

### 3. State Management
- **Never** rely on memory for long-running processes.
- **Always** read/write to the version state file (`data/state/{version}-state.json`).
- If a process fails, it must be resumable from the state file.

### 4. Code Standards
- **Language**: TypeScript (Strict Mode)
- **Style**: Airbnb (via ESLint)
- **Testing**: Jest (Unit + Integration)
- **Documentation**: JSDoc for all functions/classes
- **No `any`**: Use proper types or Zod inferred types.

### 5. LLM Extraction Strategy
- **Provider**: Use the abstraction layer (`LLMProvider`).
- **Context**: Always provide the JSON Schema to the LLM.
- **Multi-pass**: 
  1. Raw extraction
  2. Validation against schema
  3. Retry/Fix if validation fails

### 6. Folder Structure Map
```
/
├── .cursor/
│   └── rules/
│       └── AGENT.md             # You are here
├── AGENTS.md                    # Symlink or duplicate for easy access
├── docs/                        # SOURCE OF TRUTH
│   └── opensips-llm-extraction-prompts.md # Prompt reference (synced from config)
├── src/
│   ├── mastra/                  # Mastra config
│   ├── config/                  # Runtime configuration
│   │   └── promts.config.ts     # Prompt templates (source of truth)
│   ├── workflows/               # Workflow definitions
│   ├── tools/                   # Mastra tools
│   ├── agents/                  # Extraction agents
│   ├── schemas/                 # Zod definitions (match docs/schemas)
│   ├── services/                # Core logic
│   └── index.ts                 # CLI entry point
├── tests/                       # Jest tests
└── data/                        # Output (gitignored)
```

### 7. Workflow Implementation Pattern
Every workflow must:
1. Define input/output Zod schemas
2. Log its start/end to the console (using `ora` spinner)
3. Update the state file upon completion of steps
4. Handle errors gracefully (log to state file, don't crash process)
5. **Use prompts from `src/config/promts.config.ts`** as the baseline for all LLM interactions (docs are synced from it).

### 8. Schema Integrity
The JSON schemas in `docs/schemas/` are strict.
- Do not add fields to the code that are not in the docs.
- If you need a new field, update the documentation first.

---
**When in doubt, check `docs/README.md`**
