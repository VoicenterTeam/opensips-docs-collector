# Execution Flow & Lifecycle

This document describes the step-by-step execution flow of the OpenSIPS Documentation Collector.

## 1. Initialization Phase

When the user runs `opensips-docs-collector collect --version 3.6`:

1. **CLI Parsing**: Commander.js parses arguments and validates the version format (MAJOR.MINOR).
2. **State Loading**: 
   - `StateService` checks for `data/state/3.6-state.json`.
   - If missing, creates a new state with status `pending`.
   - If present, loads it to determine resume point.
3. **Mastra Init**: The MASTRA engine initializes, registering all workflows and tools.

## 2. Discovery Phase

**Workflow**: `discover-urls.workflow.ts`

1. **Fetch Module List**: Fetches the module index page for the specified version.
2. **Parse Modules**: Extracts the list of ~150 modules.
3. **Build URL Map**: Generates full URLs for:
   - All modules
   - All 12 core documentation types
   - All 3 guide types
4. **State Update**: Updates state file with the total count of items to process.

## 3. Extraction Phase (The Core Loop)

This phase runs in parallel where possible, but module extraction is often batched to prevent rate limiting.

### 3.1 Core Documentation (Parallel)
**Workflows**: `extract-core-*.workflow.ts`

For each of the 12 core types (Variables, Functions, etc.):
1. **Check State**: Is this already `completed`? If yes, skip.
2. **Fetch**: Download HTML.
3. **Convert**: HTML -> Markdown.
4. **LLM Extract**: Send MD + Schema to LLM.
5. **Validate**: Check JSON against Zod schema.
   - *Failure*: Log error to state, mark as `failed`.
   - *Success*: Write JSON to disk, mark as `completed`.
6. **Persist**: Save state file immediately.

### 3.2 Module Documentation (Sequential/Batched)
**Workflow**: `extract-module.workflow.ts` (called repeatedly)

For each module in the list:
1. **Check State**: Skip if `completed`.
2. **Process**: Same Fetch -> Convert -> Extract -> Validate loop.
3. **Special Handling**: Modules have complex nested structures (params, functions, MI commands).
4. **Error Handling**: If one module fails, log it and continue to the next. Do not abort the whole run.

### 3.3 Guides (Parallel)
**Workflows**: `extract-guide-*.workflow.ts`

Same process as Core Documentation.

## 4. Enhancement Phase

**Workflow**: `enhance-relationships.workflow.ts`

1. **Load All JSON**: Reads all successfully extracted files.
2. **Cross-Reference**: 
   - Link modules to their dependencies.
   - Link functions to related core variables.
3. **Keyword Generation**: Use LLM to generate search keywords if missing.
4. **Update Files**: Rewrite the JSON files with enhanced metadata.

## 5. Output Phase

**Workflow**: `consolidate-mcp.workflow.ts`

1. **Aggregate**: Read all individual JSON files.
2. **Consolidate**: Merge into the `ConsolidatedDocumentSchema` structure.
3. **Index**: Build internal lookup indexes (functions by name, etc.).
4. **Write**: Save `data/processed/3.6/opensips-3.6-complete.json`.
5. **Finalize**: Update state to `completed`.

## 6. Recovery Flow

If the process crashes or is stopped:

1. User runs command again.
2. `StateService` loads the existing state file.
3. `Discovery` phase sees it is `completed` -> Skips.
4. `Extraction` phase iterates items:
   - Item A (`completed`) -> Skip.
   - Item B (`failed` or `pending`) -> Process.
5. Result: The process resumes exactly where it left off.
