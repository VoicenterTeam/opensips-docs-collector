# Main Collector Workflow

**ID**: `main-collector`

The master orchestrator that manages the entire lifecycle of a collection run.

## Workflow Logic

```mermaid
graph TD
    Start[Start] --> Init[Initialize State]
    Init --> CheckDiscovery{Discovery Done?}
    
    CheckDiscovery -->|No| RunDiscovery[Run Discovery Workflow]
    CheckDiscovery -->|Yes| CheckExtraction{Extraction Done?}
    RunDiscovery --> CheckExtraction
    
    CheckExtraction -->|No| RunExtraction[Run Extraction Workflows]
    CheckExtraction -->|Yes| CheckEnhance{Enhance Done?}
    
    subgraph "Run Extraction"
        Par[Parallel Execution]
        Par --> Core[Core Docs]
        Par --> Modules[Modules (Batched)]
        Par --> Guides[Guides]
    end
    
    RunExtraction --> CheckEnhance
    CheckEnhance -->|No| RunEnhance[Run Enhancement Workflow]
    CheckEnhance -->|Yes| CheckConsolidate{Consolidate Done?}
    
    RunEnhance --> CheckConsolidate
    CheckConsolidate -->|No| RunConsolidate[Run Consolidation Workflow]
    CheckConsolidate -->|Yes| Finish[Mark Complete]
```

## Inputs
```typescript
z.object({
  version: z.string(),  // "3.6"
  fresh: z.boolean(),   // Force restart?
})
```

## Outputs
```typescript
z.object({
  success: z.boolean(),
  outputPath: z.string(),
  stats: z.object({
    modules: z.number(),
    core: z.number(),
    guides: z.number(),
    duration: z.number(),
  }),
})
```

## Steps
1. **Initialize**: Load or create state file.
2. **Discovery**: Call `discover-urls` workflow.
3. **Core Extraction**: Call all `extract-core-*` workflows in parallel.
4. **Module Extraction**: 
   - Get list of pending modules.
   - Batch them (e.g., 5 at a time).
   - Call `extract-module` for each batch.
5. **Guide Extraction**: Call `extract-guide-*` workflows.
6. **Enhancement**: Call `enhance-relationships` workflow.
7. **Consolidation**: Call `consolidate-mcp` workflow.
