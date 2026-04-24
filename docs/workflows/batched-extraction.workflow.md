# Batched Extraction Workflow

## Overview

The batched extraction workflow is an optimization for extracting large sections from module documentation. Instead of extracting all items (parameters, functions, etc.) in a single LLM call, it:

1. **Discovers** item names first (lightweight call)
2. **Extracts** items in batches of 5
3. **Caches** each batch result in the state file
4. **Resumes** from the last completed batch on failure

This approach improves:
- **Quality**: LLM focuses on fewer items per call
- **Reliability**: Partial failures don't lose all progress
- **Speed**: Faster perceived progress with incremental results
- **Resumability**: Can continue from where it left off

## Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                    Module Extraction Flow                       │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│  ┌─────────────┐     ┌──────────────────────────────────────┐ │
│  │ Fetch HTML  │────▶│        Section Extraction             │ │
│  └─────────────┘     │                                       │ │
│                      │  ┌───────────┐   ┌───────────────────┐│ │
│                      │  │ Overview  │   │ Parameters        ││ │
│                      │  │ (single)  │   │ (batched if >10)  ││ │
│                      │  └───────────┘   │                   ││ │
│                      │                  │ ┌───────────────┐ ││ │
│                      │  ┌───────────┐   │ │ Discovery     │ ││ │
│                      │  │ Functions │   │ │ (names only)  │ ││ │
│                      │  │ (single)  │   │ └───────┬───────┘ ││ │
│                      │  └───────────┘   │         │         ││ │
│                      │                  │         ▼         ││ │
│                      │  ┌───────────┐   │ ┌───────────────┐ ││ │
│                      │  │ MI/Stats  │   │ │ Batch 1 (5)   │ ││ │
│                      │  │ Events    │   │ │ Batch 2 (5)   │ ││ │
│                      │  │ PVars     │   │ │ Batch N       │ ││ │
│                      │  │ Examples  │   │ └───────────────┘ ││ │
│                      │  │ (single)  │   └───────────────────┘│ │
│                      │  └───────────┘                        │ │
│                      └──────────────────────────────────────┘ │
│                                                                │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │                    Merge & Validate                      │  │
│  └─────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────┘
```

## When Batched Extraction is Used

Batched extraction is automatically triggered when:

- **Parameters section**: Module has 10+ parameters
- **Functions section**: Module has 10+ functions (future)

The threshold is configurable via `BATCH_EXTRACTION_THRESHOLD` in the orchestrator.

## Two-Phase Extraction Process

### Phase 1: Discovery

A lightweight LLM call extracts only the item names:

```typescript
// Input: Full HTML documentation
// Output: Array of parameter names

const names = await discoverParameterNames(html, moduleName);
// Returns: ['db_url', 'table_name', 'timeout', ...]
```

The discovery prompt is optimized to:
- Extract only names, not details
- Preserve order of appearance
- Be fast and token-efficient

### Phase 2: Batch Extraction

Items are processed in groups of 5:

```typescript
const batches = createBatches(names, 5);
// ['db_url', 'table_name', 'timeout', 'retry_count', 'log_level']
// ['max_connections', 'pool_size', ...]

for (const batch of batches) {
  const result = await extractParameterBatch(html, moduleName, version, url, batch);
  // Extracts full details for just these 5 parameters
}
```

## State Management

Batch progress is tracked in the state file:

```json
{
  "phases": {
    "modules": {
      "items": {
        "dialog": {
          "status": "in_progress",
          "sections": {
            "parameters": {
              "status": "in_progress",
              "useBatchedExtraction": true,
              "discoveredItems": ["db_url", "table_name", "timeout", ...],
              "batchSize": 5,
              "batches": [
                {
                  "batchIndex": 0,
                  "itemNames": ["db_url", "table_name", "timeout", "retry_count", "log_level"],
                  "status": "completed",
                  "data": [/* extracted parameters */],
                  "completedAt": "2024-01-15T10:30:00Z"
                },
                {
                  "batchIndex": 1,
                  "itemNames": ["max_connections", "pool_size", "cache_enabled", "debug_mode", "version"],
                  "status": "in_progress"
                },
                {
                  "batchIndex": 2,
                  "itemNames": ["notify_email", "admin_user"],
                  "status": "pending"
                }
              ]
            }
          }
        }
      }
    }
  }
}
```

### Resumability

On restart, the workflow:

1. Checks for existing `discoveredItems` (skips discovery if present)
2. Loads completed batch results from cache
3. Continues from the first incomplete batch

## Files

| File | Description |
|------|-------------|
| `src/workflows/modules/batched-parameters.workflow.ts` | Main batched extraction for parameters |
| `src/workflows/modules/batched-section.factory.ts` | Generic factory for batched extraction |
| `src/schemas/collection-state.schema.ts` | State schema with batch tracking |
| `src/schemas/module-sections.schema.ts` | Discovery schemas |
| `src/config/promts.config.ts` | Discovery and batch prompts |
| `src/services/state.service.ts` | Batch state management methods |

## Prompts

### Discovery Prompt

```
Extract ONLY the parameter names from this OpenSIPS module documentation.
Return a JSON array of parameter name strings, in the order they appear.
Do NOT extract details, just the names.
```

### Batch Extraction Prompt

```
Extract ONLY the following parameters from this OpenSIPS module.
Extract complete details for ONLY these parameters: {parameter_names}

IMPORTANT: Extract ONLY the parameters listed above. Ignore all other parameters.
```

## Configuration

Environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `BATCH_SIZE_PARAMETERS` | 5 | Parameters per batch |
| `BATCH_EXTRACTION_THRESHOLD` | 10 | Min items to trigger batching |

## API Reference

### `extractParametersBatched`

Main entry point for batched parameter extraction.

```typescript
async function extractParametersBatched(
  html: string,
  version: string,
  moduleName: string,
  url: string,
  stateService: StateService,
  batchSize?: number
): Promise<BatchedSectionResult>
```

### `shouldUseBatchedExtraction`

Checks if batched extraction should be used.

```typescript
async function shouldUseBatchedExtraction(
  html: string,
  moduleName: string,
  threshold?: number
): Promise<{ useBatched: boolean; estimatedCount: number }>
```

### `createBatchedSectionExtractor`

Factory for creating custom batched extractors.

```typescript
function createBatchedSectionExtractor<T>(
  config: BatchedSectionConfig
): {
  discover: (html, moduleName) => Promise<string[]>;
  extractBatch: (html, moduleName, version, url, itemNames) => Promise<T[]>;
  extractAll: (html, version, moduleName, url, stateService) => Promise<BatchedExtractionResult<T>>;
}
```

## State Service Methods

### Batch Management

```typescript
// Store discovered items and initialize batches
await stateService.updateSectionDiscovery(moduleName, sectionName, itemNames, batchSize);

// Update batch result
await stateService.updateBatchResult(moduleName, sectionName, batchIndex, data);

// Mark batch as failed
await stateService.markBatchFailed(moduleName, sectionName, batchIndex, error);

// Get batch progress
const progress = stateService.getBatchProgress(moduleName, sectionName);
// { enabled: true, completed: 3, total: 8, nextBatchIndex: 3 }

// Get cached results
const cached = stateService.getCompletedBatchResults(moduleName, sectionName);

// Reset failed batches for retry
await stateService.resetFailedBatches(moduleName, sectionName);
```

## Error Handling

- Individual batch failures don't stop the entire extraction
- Failed batches are logged and can be retried
- Partial results are returned with stats on failures
- State is saved after each batch for recovery

## Future Extensions

This pattern can be extended to:

- **Functions section**: For modules with 10+ functions
- **MI Commands**: For modules with many MI commands
- **Pseudo-variables**: For modules with many PVars

Use the `createBatchedSectionExtractor` factory to create new extractors:

```typescript
const batchedFunctionsExtractor = createBatchedSectionExtractor({
  sectionName: 'functions',
  discoveryPromptKey: 'module_functions_discovery',
  discoverySchemaType: 'FunctionNamesDiscoverySchema',
  discoveryFieldName: 'function_names',
  batchPromptKey: 'module_functions_batch',
  batchSchemaType: 'ModuleFunctionsBatchSchema',
  batchFieldName: 'exported_functions',
  batchPlaceholder: 'function_names',
  batchSize: 5,
  batchThreshold: 10,
});
```
