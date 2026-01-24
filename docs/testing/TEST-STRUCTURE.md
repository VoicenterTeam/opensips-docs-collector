# Test Structure

Mirror the `src/` directory structure in `tests/`.

```
tests/
├── unit/
│   ├── schemas/        # Test schema validation
│   ├── services/       # Test service logic
│   └── utils/          # Test utility functions
│
├── integration/
│   ├── workflows/      # Test individual workflows
│   └── agents/         # Test agent logic
│
├── e2e/                # CLI entry point tests
│
└── fixtures/           # Shared test data
```

## Naming Convention
- Files: `*.test.ts`
- Suites: `describe('ComponentName', ...)`
- Cases: `it('should [expected behavior] when [condition]', ...)`
