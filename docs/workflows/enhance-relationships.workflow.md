# Enhancement Workflow

**ID**: `enhance-relationships`

Post-processing workflow that runs after all extractions are complete.

## Logic
1. **Load All Data**: Read all JSON files from disk.
2. **Build Graph**: 
   - Map dependencies (Module A requires Module B).
   - Map references (Function X mentions Variable Y).
3. **Generate Keywords**: 
   - For documents without keywords, use LLM to generate them.
4. **Generate Synopses**:
   - Ensure every document has a short synopsis.
5. **Update Files**: Rewrite JSON files with the new enriched data.

## Inputs
```typescript
{
  version: string;
}
```

## Outputs
```typescript
{
  enhancedCount: number;
}
```
