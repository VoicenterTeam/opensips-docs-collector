# File Service

**Class**: `FileService`

Handles all filesystem operations. Ensures consistent paths and error handling.

## Key Methods

- `writeDocumentJson(version: string, category: string, filename: string, data: any): Promise<string>`
  - Validates data against schema before writing.
  - Writes formatted JSON to `data/processed/{version}/{category}/{filename}.json`.
  
- `readDocumentJson(path: string): Promise<any>`
  - Reads and parses JSON.
  
- `ensureDir(path: string): Promise<void>`
  - Recursive directory creation.

- `listFiles(directory: string): Promise<string[]>`
  - Returns list of files for batch processing.

- `writeConsolidatedFile(version: string, data: unknown): Promise<string>`
  - Writes consolidated output to `data/processed/{version}/opensips-{version}-complete.json`.
