# Workflows Documentation

This directory contains specifications for all MASTRA workflows used in the collector.

## Workflow Index

### Orchestration
- [Main Collector](./main-collector.workflow.md) - The top-level orchestrator that manages the entire collection process.

### Discovery Phase
- [Discovery](./discover-urls.workflow.md) - Finds and indexes all documentation URLs.

### Extraction Phase
- [Module Extraction](./extract-module.workflow.md) - Extracts data for a single module.
- [Core Workflows](./core-workflows.md) - 12 separate workflows for core documentation.
- [Guide Workflows](./guide-workflows.md) - 3 workflows for guides.

### Output Phase
- [Enhancement](./enhance-relationships.workflow.md) - Post-processing for cross-references.
- [Consolidation](./consolidate-mcp.workflow.md) - Merging into final MCP output.

## Common Patterns
See [Workflow Patterns](./WORKFLOW-PATTERNS.md) for standard implementation details regarding state updates, error handling, and file I/O.
