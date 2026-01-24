import { z } from 'zod';
import { BaseDocumentSchema } from '../base.schema.js';

const CodeExampleSchema = z.object({
  language: z.string(),
  code: z.string(),
  description: z.string(),
  context: z.string().optional(),
});

const CoreParameterSchema = z.object({
  name: z.string(),
  type: z.string(),
  default_value: z.string(),
  description: z.string(),
  syntax: z.string().optional(),
  multiple_allowed: z.boolean(),
  valid_values: z.array(z.string()).optional(),
  examples: z.array(CodeExampleSchema),
  category: z.string().optional(),
  notes: z.string().optional(),
});

export const CoreParameterDocumentSchema = BaseDocumentSchema.extend({
  document_type: z.literal('core_parameter'),
  parameters: z.array(CoreParameterSchema),
  parameter_categories: z.array(z.string()).optional(),
});

export type CoreParameterDocument = z.infer<typeof CoreParameterDocumentSchema>;
