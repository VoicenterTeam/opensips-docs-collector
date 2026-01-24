# Multi-Pass Extraction Strategy

To ensure high quality, we use a multi-pass approach for complex documents.

## Pass 1: Raw Extraction
- **Input**: Markdown Content + Schema.
- **Action**: Generate full JSON.
- **Output**: Candidate JSON.

## Pass 2: Validation
- **Action**: `Schema.safeParse(CandidateJSON)`.
- **Result**: 
  - If valid -> Success.
  - If invalid -> Go to Pass 3.

## Pass 3: Self-Correction (if needed)
- **Input**: Original Markdown + Candidate JSON + Validation Errors (Zod error format).
- **Prompt**: "The extracted JSON failed validation with these errors: {errors}. Please fix the JSON."
- **Action**: Generate corrected JSON.
- **Validation**: Retry parsing. If it fails again, mark item as `failed` for manual review.
