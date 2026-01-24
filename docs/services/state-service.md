# State Service

**Class**: `StateService`

Responsible for tracking the progress of the collection run.

## Key Methods

- `init(version: string): Promise<void>`
  - Loads or creates state file.

- `getState(): CollectionState`
  - Returns the in-memory state.
  
- `isItemCompleted(phase: 'modules' | 'core' | 'guides', itemKey: string): boolean`
  - Checks if a specific item is already done.
  
- `markPending(phase: 'modules' | 'core' | 'guides', itemKey: string): Promise<void>`
  - Marks an item as pending (compatibility wrapper).
  
- `markItemPending(phase: 'modules' | 'core' | 'guides', itemKey: string): Promise<void>`
  - Marks an item as pending.
  
- `markCompleted(phase: 'modules' | 'core' | 'guides', itemKey: string, filePath: string): Promise<void>`
  - Marks item as completed (compatibility wrapper).
  
- `markItemCompleted(phase: 'modules' | 'core' | 'guides', itemKey: string, filePath: string): Promise<void>`
  - Marks item as completed and saves state.
  
- `updateDiscoveryResult(result: unknown): Promise<void>`
  - Stores discovery output and marks discovery completed.
  
- `logError(phase: string, itemKey: string, error: string): Promise<void>`
  - Logs error and increments failure count.

- `resetFailedItems(): Promise<void>`
  - Resets failed module/core/guide items back to pending.

## Persistence
- Writes to `data/state/{version}-state.json`.
- Writes are atomic/serialized to prevent corruption.
