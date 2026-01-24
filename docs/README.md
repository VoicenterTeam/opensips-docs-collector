# OpenSIPS Documentation Collector - Documentation Index

Welcome to the comprehensive documentation for the OpenSIPS Documentation Collector project. This project is built using a **Documentation-First** methodology, meaning all architecture, schemas, and workflows are defined here before implementation.

## 📚 Documentation Structure

### [Architecture](./architecture/)
High-level system design, folder structure, execution flow, and state management strategies.
- [Overview](./architecture/OVERVIEW.md)
- [Folder Structure](./architecture/FOLDER-STRUCTURE.md)
- [Execution Flow](./architecture/EXECUTION-FLOW.md)
- [State Management](./architecture/STATE-MANAGEMENT.md)

### [Schemas](./schemas/)
**Critical Source of Truth**. Defines the exact JSON structure for all extracted documentation.
- [Base Document](./schemas/base-document.schema.md)
- [Modules](./schemas/module-document.schema.md)
- [Core Documentation](./schemas/core-variables.schema.md) (Variables, Functions, Parameters, etc.)
- [Guides](./schemas/guides.schema.md)
- [State File](./schemas/collection-state.schema.md)
- [Consolidated Output](./schemas/consolidated.schema.md)

### [Workflows](./workflows/)
MASTRA workflow definitions and patterns.
- [Patterns](./workflows/WORKFLOW-PATTERNS.md)
- [Main Orchestrator](./workflows/main-collector.workflow.md)
- [Discovery](./workflows/discover-urls.workflow.md)
- [Module Extraction](./workflows/extract-module.workflow.md)
- [Core Workflows](./workflows/core-workflows.md)

### [Services](./services/)
Core service layer specifications.
- [State Service](./services/state-service.md)
- [File Service](./services/file-service.md)
- [Fetcher Service](./services/fetcher-service.md)
- [Converter Service](./services/converter-service.md)
- [LLM Provider](./services/llm-provider.md)

### [CLI](./cli/)
Command-line interface usage and specifications.
- [Commands](./cli/COMMANDS.md)

### [Testing](./testing/)
Testing strategy and fixtures.
- [Strategy](./testing/README.md)
- [Fixtures](./testing/TEST-FIXTURES.md)

### [LLM Configuration](./llm/)
AI agent configuration, prompts, and strategies.
- [Prompts](./llm/EXTRACTION-PROMPTS.md)
- [OpenSIPS Extraction Prompts](../docs/opensips-llm-extraction-prompts.md) - Synced guide for prompt templates.
- Source of truth: `src/config/promts.config.ts`
- [Multi-pass Strategy](./llm/MULTI-PASS-STRATEGY.md)

### [OpenSIPS Reference](./opensips/)
Reference data about OpenSIPS website structure.
- [URL Patterns](./opensips/URL-PATTERNS.md)
- [Versions](./opensips/VERSIONS.md)

---

## 🤖 AI Agent Instructions
For AI agents working on this project, please refer to [AGENTS.md](../AGENTS.md) in the project root for strict guidelines and context.
