# Module Extraction Workflow

**ID**: `extract-module-orchestrator`

Extracts documentation for a single OpenSIPS module using a section-based approach. This workflow splits extraction into 8 independent section workflows to avoid LLM timeouts on large modules.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Orchestrator Workflow                        │
├─────────────────────────────────────────────────────────────────┤
│  1. Fetch HTML (once)                                           │
│                                                                 │
│  2. Section Extraction (parallel/sequential)                    │
│     ┌──────────┬──────────┬──────────┬──────────┐              │
│     │ overview │ params   │ functions│ mi       │              │
│     ├──────────┼──────────┼──────────┼──────────┤              │
│     │ stats    │ events   │ pvars    │ examples │              │
│     └──────────┴──────────┴──────────┴──────────┘              │
│                                                                 │
│  3. Merge Section Results                                       │
│  4. Validate Full ModuleDocumentSchema                          │
│  5. Write JSON                                                  │
│  6. Update State                                                │
└─────────────────────────────────────────────────────────────────┘
```

## Section Workflows

Each section workflow extracts a specific part of the module documentation:

| Section ID | Workflow ID | Schema | Description |
|------------|-------------|--------|-------------|
| `overview` | `module-section-overview` | `ModuleOverviewSectionSchema` | Module name, overview, how_it_works, dependencies |
| `parameters` | `module-section-parameters` | `ModuleParametersSectionSchema` | Exported parameters array |
| `functions` | `module-section-functions` | `ModuleFunctionsSectionSchema` | Exported functions array |
| `mi` | `module-section-mi` | `ModuleMISectionSchema` | MI commands array |
| `statistics` | `module-section-statistics` | `ModuleStatisticsSectionSchema` | Statistics array |
| `events` | `module-section-events` | `ModuleEventsSectionSchema` | Events array |
| `pvars` | `module-section-pvars` | `ModulePVarsSectionSchema` | Pseudo-variables array |
| `examples` | `module-section-examples` | `ModuleExamplesSectionSchema` | Configuration examples array |

## Logic

### Orchestrator Flow

1. **Check State**: If module `completed`, return cached path.
2. **Fetch HTML**: GET module HTML (single request, shared across sections).
3. **Convert**: Turndown HTML to Markdown (once).
4. **Section Extraction**: For each section:
   - Check section state (skip if completed)
   - Extract using section-specific prompt
   - Validate against partial schema
   - Mark section as completed in state
5. **Merge**: Combine all section results into single `ModuleDocumentSchema`.
6. **Validate**: Full schema validation on merged document.
7. **Write**: Save to `data/processed/{version}/modules/{module}.json`.
8. **Update State**: Mark module as `completed`.

### Section Workflow Flow

Each section workflow follows this pattern:

1. **Extract**: LLM extraction with focused prompt
   - Prompt: Section-specific template from `promts.config.ts`
   - Schema: Partial section schema
   - Model: Gemini Pro / GPT-4o / Claude
2. **Validate**: Check against partial schema
3. **Return**: Section data for merge

## Inputs

### Orchestrator Input
```typescript
{
  version: string;
  moduleName: string;
  url: string;
}
```

### Section Workflow Input
```typescript
{
  html: string;        // Pre-fetched HTML content
  version: string;
  moduleName: string;
  url: string;
}
```

## Outputs

### Orchestrator Output
```typescript
{
  success: boolean;
  filePath: string;
  error?: string;
}
```

### Section Workflow Output
```typescript
{
  data: SectionSchemaType;  // Partial schema data
  sectionName: string;
}
```

## State Management

### Module-Level State
```typescript
{
  status: 'pending' | 'in_progress' | 'completed' | 'failed',
  filePath?: string,
  error?: string,
  attempts: number,
  sections: {
    overview: { status: 'completed', attempts: 1 },
    parameters: { status: 'completed', attempts: 1 },
    functions: { status: 'in_progress', attempts: 2 },
    // ...
  }
}
```

### Section Recovery

If a section fails:
1. Error is logged to state
2. Section is marked as `failed`
3. Orchestrator continues with other sections
4. On retry, only failed sections are re-extracted

## Merge Strategy

The orchestrator merges section results using object spread:

```typescript
const mergedModule = {
  ...baseDocument,           // version, url, document_type
  ...overviewSection,        // module_name, overview, how_it_works, dependencies
  ...parametersSection,      // exported_parameters
  ...functionsSection,       // exported_functions
  ...miSection,              // exported_mi_functions
  ...statisticsSection,      // exported_statistics
  ...eventsSection,          // exported_events
  ...pvarsSection,           // exported_pseudo_variables
  ...examplesSection,        // configuration_examples
};
```

## Error Handling

- **Section Timeout**: Individual section retried up to 3 times
- **Section Validation Failure**: Logged, section marked failed
- **Merge Validation Failure**: All sections may be re-extracted
- **Partial Completion**: State tracks completed sections for resume

## Files

- **Factory**: `src/workflows/modules/module-section.factory.ts`
- **Sections**: `src/workflows/modules/module-sections.workflow.ts`
- **Orchestrator**: `src/workflows/modules/extract-module-orchestrator.workflow.ts`
- **Schemas**: `src/schemas/module-sections.schema.ts`
- **Prompts**: `src/config/promts.config.ts` (module_* keys)

## Legacy Workflow

The original `extract-module.workflow.ts` is preserved as a fallback for:
- Small modules that don't need section splitting
- Debugging and comparison
- Backward compatibility

Use environment variable `MODULE_EXTRACTION_MODE=legacy` to use the old workflow.
