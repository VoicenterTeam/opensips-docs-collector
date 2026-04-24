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

- `getStatusSummary(): StatusSummary`
  - Returns a structured snapshot used by the CLI for the pre-flight summary and the `status` command. Per-phase counts (`completed` / `failed` / `inProgress` / `pending`), plus the list of not-completed item keys, stuck section entries (failed or in_progress sections inside any module), and the last 5 recent errors. See `StatusSummary` / `PhaseSummary` / `StuckSection` types in `src/services/state.service.ts`.

## Persistence
- Writes to `data/state/{version}-state.json`.
- Writes are atomic/serialized to prevent corruption.
