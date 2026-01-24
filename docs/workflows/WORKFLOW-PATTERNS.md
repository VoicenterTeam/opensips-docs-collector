# Workflow Patterns

To ensure consistency and reliability, all workflows must follow these patterns.

## 1. Standard Step Structure

Every step in a workflow should perform **one atomic action** and return a result that can be validated.

```typescript
// Standard Step Definition
const myStep = createStep({
  id: 'my-step-id',
  inputSchema: z.object({...}),
  outputSchema: z.object({...}),
  execute: async ({ input }) => {
    // 1. Log start
    // 2. Perform action
    // 3. Log end
    // 4. Return result
  }
});
```

## 2. State-Aware Execution

Workflows must be idempotent. They should check the state file before doing work.

**Pattern:**
```typescript
if (stateService.isItemCompleted(id)) {
  return { skipped: true, result: stateService.getResult(id) };
}
// ... perform work ...
stateService.markCompleted(id, result);
```

## 3. Error Handling

**Never crash the process.**
- If a step fails, catch the error.
- Log it to the state file using `stateService.logError()`.
- Return a "failure" result object so the workflow can decide whether to abort or continue.

## 4. File I/O

- Always use `FileService` for reading/writing.
- Never use `fs` directly in workflows.
- Writes must be atomic (write to temp, then rename).

## 5. Rate Limiting

- Use `FetcherService` for all HTTP requests.
- It handles rate limiting (500ms delay) and retries (3 attempts).
- Do not implement custom delays in workflows.
