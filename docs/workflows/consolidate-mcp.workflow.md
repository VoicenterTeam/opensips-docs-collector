# Consolidation Workflow

**ID**: `consolidate-mcp`

Merges all individual files into the final MCP-ready output.

## Logic
1. **Read All**: Load every JSON file in `data/processed/{version}/`.
2. **Merge**: Combine into `ConsolidatedDocument` structure.
3. **Index**: 
   - Create `functionsByName` index.
   - Create `variablesByName` index.
   - Create `miCommandsByName` index.
4. **Metadata**: Add generation timestamp and generator version.
5. **Write**: Save to `data/processed/{version}/opensips-{version}-complete.json`.
6. **Finalize**: Mark entire collection run as `completed`.

## Inputs
```typescript
{
  version: string;
}
```

## Outputs
```typescript
{
  filePath: string;
  fileSize: number;
  stats: object;
}
```
