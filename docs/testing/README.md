# Testing Strategy

We use **Jest** for all testing. Tests are written in TypeScript.

## Testing Levels

### 1. Unit Tests (`tests/unit/`)
Tests individual classes and functions in isolation.
- **Coverage**: Services, Utils, Schemas.
- **Mocking**: All external dependencies (fs, fetch, llm) must be mocked.

### 2. Integration Tests (`tests/integration/`)
Tests the interaction between multiple components, particularly workflows.
- **Mocking**: LLM responses are mocked using fixtures. Filesystem can be real (temp dirs) or mocked.
- **Focus**: Verifying state transitions and workflow logic.

### 3. E2E Tests (`tests/e2e/`)
Tests the full CLI execution.
- **Scope**: Limited to a "happy path" run with a small subset of data (e.g., collecting 1 module).
- **Mocking**: Network requests should be intercepted (Nock) to ensure determinism.
