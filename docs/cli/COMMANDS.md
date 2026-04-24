# CLI Commands

## `collect`
Starts or resumes the documentation collection process.

```bash
opensips-docs-collector collect --version <v> [options]
```

**Options**:
- `-v, --version <string>` (Required): OpenSIPS version (e.g., "3.6").
- `-f, --fresh`: Ignore existing state and start fresh.
- `-p, --provider <string>`: Override LLM provider ("google", "openai").
- `-o, --output <path>`: Output directory (default: `./data`).

**Resume semantics** (when `--fresh` is not passed):
1. **Disk reconciliation**: any core / guide / module whose processed JSON already exists under `data/processed/{version}/{category}/` is marked `completed` in state before the run starts. This prevents re-pulling documentation when state drifted from disk (e.g. the state file was reset but output files still exist).
2. **Pre-flight status**: the rich status summary (same as `status`) is printed so it's clear which items will be skipped vs. (re)run.
3. **Skip rule**: only items with `status === 'completed'` are skipped. Everything else (`pending`, `in_progress`, `failed`) is (re)run. For modules, batched sections (parameters, functions) resume from cached batches in state; non-batched sections are re-extracted.

## `status`
Displays the current progress of a version collection. Also runs the disk reconciliation step so the output reflects what is actually on disk.

```bash
opensips-docs-collector status --version <v>
```

**Output** (per phase — modules, core, guides):
- Counts: `N completed / N failed / N in_progress / N pending (N total)`.
- Preview line of up to 10 not-completed item names (these are what `collect` would (re)run).
- Stuck sections inside in-progress modules (section name, status, error message).
- Recent errors (last 5).

## `retry`
Retries failed items for a specific version.

```bash
opensips-docs-collector retry --version <v>
```

## `list`
Lists all versions that have been collected or are in progress.

```bash
opensips-docs-collector list
```

## `collect-module`
Dev utility to collect a single module (bypassing full orchestrator).

```bash
opensips-docs-collector collect-module --version <v> --module <name>
```
