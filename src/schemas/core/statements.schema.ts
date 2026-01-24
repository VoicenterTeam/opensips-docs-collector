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

const StatementSchema = z.object({
  name: z.string(),
  syntax: z.string(),
  description: z.string(),
  parameters: z.array(StatementParameterSchema),
  usage_context: z.array(z.string()),
  examples: z.array(CodeExampleSchema),
  related_statements: z.array(z.string()).optional(),
});

export const StatementDocumentSchema = BaseDocumentSchema.extend({
  document_type: z.literal('statement'),
  statements: z.array(StatementSchema),
});

export type StatementDocument = z.infer<typeof StatementDocumentSchema>;
