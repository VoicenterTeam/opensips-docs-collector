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
2. **Reconcile with disk** (skipped on `--fresh`): any core / guide / module whose processed JSON already exists under `data/processed/{version}/{category}/` is marked `completed` in state. See `reconcileStateWithDisk()` in `src/index.ts`.
3. **Pre-flight status** (skipped on `--fresh`): print the rich per-phase summary so the operator can see which items will be skipped vs. (re)run.
4. **Discovery**: Call `discover-urls` workflow.
5. **Core Extraction**: Call all `extract-core-*` workflows in parallel. Items with `status === 'completed'` are skipped; pending / in_progress / failed are (re)run.
6. **Module Extraction**:
   - Iterate every module in state.
   - Skip modules with `status === 'completed'`.
   - For each remaining module call `extract-module-orchestrator`. Batched sections (parameters, functions) resume from cached batches in state; non-batched sections are re-extracted.
7. **Guide Extraction**: Call `extract-guide-*` workflows; same skip rule as core.
8. **Enhancement**: Call `enhance-relationships` workflow.
9. **Consolidation**: Call `consolidate-mcp` workflow.
