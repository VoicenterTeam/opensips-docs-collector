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

## `status`
Displays the current progress of a version collection.

```bash
opensips-docs-collector status --version <v>
```

**Output**:
- Completion percentage.
- Count of completed/failed/pending items per phase.
- List of recent errors.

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
