# Test Fixtures

To ensure deterministic testing, we use static fixtures for HTML inputs and LLM outputs.

## HTML Fixtures (`tests/fixtures/html/`)
Real HTML files saved from OpenSIPS.org.
- `modules-list.html`: The main module index page.
- `module-dialog.html`: A representative module page.
- `core-variables.html`: The core variables page.

## JSON Fixtures (`tests/fixtures/json/`)
Expected output structures.
- `module-dialog-extracted.json`: The expected result of extracting `module-dialog.html`.
- `state-pending.json`: A sample state file in pending state.

## LLM Mocks
We do not call real LLM APIs during tests. Use the `MockLLMProvider` in tests which returns pre-defined JSON based on the prompt signature.
