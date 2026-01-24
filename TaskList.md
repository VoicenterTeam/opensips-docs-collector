# OpenSIPS Documentation Collector - Master Task List

This document serves as the master execution plan for verifying and finalizing the project.

## Phase 1: Project Setup & Environment Audit

- [x] **Step 1: Environment Verification**
  - [x] Verify `package.json` dependencies match requirements (MASTRA, AI SDK, Zod, etc.).
  - [x] Check `tsconfig.json` for strict mode settings.
  - [x] Verify `.env` file exists and contains necessary keys (or use `.env.example`).
  - [x] Ensure `data/state` and `data/processed` directories exist (or are created by code).
  - [x] **Verification**: Run `npm install` and ensure no peer dependency warnings. Run `npm run build` (if script exists, else `tsc`) to check for compilation errors.

- [x] **Step 2: Documentation Integrity Check**
  - [x] Verify `docs/schemas` matches `src/schemas` implementations 1:1.
  - [x] Confirm `AGENTS.md` accurately reflects the current architecture.
  - [x] Check `docs/opensips-llm-extraction-prompts.md` contains prompts for all document types.
  - [x] **Verification**: Manual cross-check of one schema (e.g., `modules.schema.ts`) against its markdown doc.

## Phase 2: Schema Implementation Verification

- [x] **Step 3: Base & Shared Schemas**
  - [x] Verify `src/schemas/base.schema.ts` exports `BaseDocumentSchema`.
  - [x] Verify `src/schemas/collection-state.schema.ts` matches state management design.
  - [x] Verify `src/schemas/consolidated.schema.ts` structure.
  - [x] **Verification**: Run existing unit test `tests/unit/schemas/module.schema.test.ts`.

- [x] **Step 4: Core Documentation Schemas**
  - [x] Audit `src/schemas/core/*.ts` files (12 types).
  - [x] Ensure all 12 types (variables, functions, parameters, etc.) are exported in `src/schemas/index.ts`.
  - [x] **Verification**: Create a temporary test script that imports all core schemas and successfully parses a dummy object for each.

- [x] **Step 5: Module & Guide Schemas**
  - [x] Verify `src/schemas/modules.schema.ts` handles nested objects (params, functions).
  - [x] Verify `src/schemas/guides.schema.ts` covers all 3 guide types.
  - [x] **Verification**: Run `npx ts-node -e "import { ModuleDocumentSchema } from './src/schemas/modules.schema'; console.log('Module Schema Valid');"`

## Phase 3: Service Layer Verification (Unit Testing)

- [x] **Step 6: State Service**
  - [x] Verify `src/services/state.service.ts` implements `init`, `save`, `markCompleted`, `logError`.
  - [x] Check file locking/atomicity logic (if any) or simple write safety.
  - [x] **Verification**: Run `tests/unit/services/state.service.test.ts`.

- [x] **Step 7: File Service**
  - [x] Verify `src/services/file.service.ts` path resolution logic.
  - [x] Ensure `writeDocumentJson` validates data before writing.
  - [x] **Verification**: Create a unit test checking that `writeDocumentJson` writes to the correct path `data/processed/{version}/{category}/{name}.json`.

- [x] **Step 8: Fetcher & Converter Services**
  - [x] Verify `src/services/fetcher.service.ts` has rate limiting logic.
  - [x] Verify `src/services/converter.service.ts` uses Turndown correctly.
  - [x] **Verification**: Create a test that mocks `fetch` and asserts rate limiting delay, then checks HTML->MD conversion output.

- [x] **Step 9: LLM Provider Service**
  - [x] Verify `src/services/llm.service.ts` supports Google, OpenAI, Anthropic switching.
  - [x] Check error handling and retry logic in `generate`.
  - [x] **Verification**: Create a test with a mocked provider response to ensure `generate` returns parsed JSON.

## Phase 4: MASTRA Tools Verification

- [x] **Step 10: Fetch & Parse Tools**
  - [x] Verify `src/tools/fetch-html.tool.ts` uses `FetcherService`.
  - [x] Verify `src/tools/parse-module-list.tool.ts` uses Cheerio correctly.
  - [x] **Verification**: Run a script executing `parseModuleListTool` with a sample HTML snippet containing module links.

- [x] **Step 11: Extraction Tools**
  - [x] Verify `src/tools/extract-with-llm.tool.ts` integration with `doc-extractor.agent.ts`.
  - [x] Check prompt injection mechanism from `docs/opensips-llm-extraction-prompts.md`.
  - [x] **Verification**: Mock the LLM service and run `extractWithLlmTool` to see if it calls the service with the correct prompt structure.

- [x] **Step 12: Output Tools**
  - [x] Verify `src/tools/write-json.tool.ts` and `validate-schema.tool.ts`.
  - [x] Verify `src/tools/update-state.tool.ts`.
  - [x] **Verification**: Execute `writeJsonTool` in a test script and confirm file creation.

## Phase 5: Workflow Implementation & Testing

- [x] **Step 13: Discovery Workflow**
  - [x] Audit `src/workflows/discovery/discover-urls.workflow.ts`.
  - [x] Ensure it passes data correctly between steps (Fetch -> Parse -> Update State).
  - [x] **Verification**: Run the workflow with a mocked fetcher that returns a static module list page.

- [x] **Step 14: Module Extraction Workflow**
  - [x] Audit `src/workflows/modules/extract-module.workflow.ts`.
  - [x] Check `extractWithLlmTool` usage with `ModuleDocumentSchema`.
  - [x] **Verification**: Run the workflow with mocked inputs (single module) and verify state update to "completed".

- [x] **Step 15: Core Workflows (12 Types)**
  - [x] Audit `src/workflows/core/core-workflows.ts` (factory pattern usage).
  - [x] Ensure all 12 workflows are correctly instantiated.
  - [x] **Verification**: Pick one core workflow (e.g., `extractCoreVariablesWorkflow`) and dry-run it with mocks.

- [x] **Step 16: Guide Workflows**
  - [x] Audit `src/workflows/guides/guide-workflows.ts`.
  - [x] **Verification**: Dry-run `extractInstallGuideWorkflow` with mocks.

- [x] **Step 17: Output Workflows**
  - [x] Audit `enhance-relationships.workflow.ts` and `consolidate-mcp.workflow.ts`.
  - [x] Check that `consolidate` reads from the correct paths.
  - [x] **Verification**: Populate dummy data in `data/processed` and run `consolidateMcpWorkflow` to see if it generates a valid aggregated file.

## Phase 6: CLI & Orchestration Verification

- [x] **Step 18: CLI Entry Point**
  - [x] Audit `src/index.ts`.
  - [x] Verify command parsing: `collect`, `status`, `retry`, `list`.
  - [x] **Verification**: Run `node dist/index.js --help` and check output.

- [x] **Step 19: Main Orchestrator Logic**
  - [x] Check the `collect` command logic in `src/index.ts`.
  - [x] Verify it initializes state -> runs discovery -> runs core (parallel) -> runs modules (loop) -> runs output.
  - [x] **Verification**: Run `collect --dry-run` (if implemented) or use mocks to trace the execution path without making network calls.

- [x] **Step 20: Resilience & Recovery**
  - [x] Verify that rerunning `collect` resumes from state.
  - [x] Verify `status` command reads correctly from state file.
  - [x] **Verification**: Manually edit a state file to simulate a partial run, then run `collect` and observe log output (should skip completed items).

## Phase 7: Final Tests & Polish

- [x] **Step 21: Integration Test Suite**
  - [x] Create `tests/integration/full-run.test.ts`.
  - [x] Implement a full mock run of one module + one core doc.
  - [x] **Verification**: `npm test` passes all suites.

- [x] **Step 22: Documentation Finalization**
  - [x] Update `README.md` with usage instructions based on final CLI.
  - [x] Ensure `AGENTS.md` is up to date for future maintenance.
  - [x] **Verification**: Review all markdown files for broken links or outdated info.

- [x] **Step 23: Release Build**
  - [x] Clean `dist/` and `data/`.
  - [x] Run full build.
  - [x] **Verification**: Execute the built binary against a real (or mocked) target to ensure startup is error-free.
