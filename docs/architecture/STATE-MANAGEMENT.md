# State Management & Recovery

Reliable state management is critical for long-running extraction processes. This document defines the schema and logic for the collection state.

## State File Location
`data/state/{version}-state.json`

## State Schema

```typescript
interface CollectionState {
  version: string;              // e.g., "3.6"
  startedAt: string;            // ISO Date
  lastUpdatedAt: string;        // ISO Date
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  
  // Progress tracking for each phase
  phases: {
    discovery: {
      status: PhaseStatus;
      completedAt?: string;
      result?: {
        totalModules: number;
        totalCoreDocs: number;
        totalGuides: number;
      };
    };
    
    modules: {
      status: PhaseStatus;
      total: number;
      completed: number;
      failed: number;
      items: Record<string, ItemStatus>; // Keyed by module name
    };
    
    core: {
      status: PhaseStatus;
      items: Record<CoreDocType, ItemStatus>;
    };
    
    guides: {
      status: PhaseStatus;
      items: Record<GuideType, ItemStatus>;
    };
    
    enhancement: PhaseStatusSchema;
    consolidation: PhaseStatusSchema;
  };
  
  // Error log for debugging
  errors: Array<{
    phase: string;
    item: string;
    error: string;
    timestamp: string;
    retryCount: number;
  }>;
}

type PhaseStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

interface ItemStatus {
  status: PhaseStatus;
  filePath?: string; // Path to the extracted JSON
  error?: string;
  attempts: number;
  lastAttempt: string;
}
```

## Transitions

### Happy Path
1. `pending` -> `in_progress` (Run starts)
2. Discovery finishes -> `phases.discovery.status = completed`
3. Modules extraction starts -> `phases.modules.status = in_progress`
4. Module A finishes -> `phases.modules.items['dialog'].status = completed`
5. ...All modules done... -> `phases.modules.status = completed`
6. ...All phases done... -> `status = completed`

### Failure Path
1. Module B fails validation -> 
   - `phases.modules.items['acc'].status = failed`
   - Error added to `errors` array
   - `phases.modules.failed` count incremented
2. Run continues to Module C.
3. At end of run, if failed > 0, main status is `failed`.

### Recovery Logic
When the application starts:
1. `StateService` reads the file.
2. It calculates the "Todo List" by filtering items where `status !== 'completed'`.
3. It resets `in_progress` items to `pending` (assuming previous run crashed).
4. Workflows only process items in the Todo List.

## Concurrency Safety
- The state file is written synchronously after each item completion.
- Since Node.js is single-threaded, race conditions on the file write are minimal, but `StateService` implements a queue to ensure writes are serialized if we use worker threads in the future.
