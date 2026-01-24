import { z } from 'zod';
import { BaseDocumentSchema } from '../base.schema.js';

const CodeExampleSchema = z.object({
  language: z.string(),
  code: z.string(),
  description: z.string(),
  context: z.string().optional(),
});

const StatementParameterSchema = z.object({
  name: z.string(),
  type: z.string(),
  required: z.boolean(),
  description: z.string(),
});

const AsyncStatementSchema = z.object({
  name: z.string(),
  syntax: z.string(),
  description: z.string(),
  parameters: z.array(StatementParameterSchema),
  usage_context: z.array(z.string()),
  examples: z.array(CodeExampleSchema),
});

export const AsyncDocumentSchema = BaseDocumentSchema.extend({
  document_type: z.literal('async_statement'),
  statements: z.array(AsyncStatementSchema),
});

export type AsyncDocument = z.infer<typeof AsyncDocumentSchema>;
