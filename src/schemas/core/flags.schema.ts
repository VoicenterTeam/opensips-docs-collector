import { z } from 'zod';
import { BaseDocumentSchema } from '../base.schema.js';

const CodeExampleSchema = z.object({
  language: z.string(),
  code: z.string(),
  description: z.string(),
  context: z.string().optional(),
});

const FlagFunctionSchema = z.object({
  name: z.string(),
  purpose: z.string(),
  signature: z.string(),
});

const FlagTypeSchema = z.object({
  type_name: z.string(),
  description: z.string(),
  max_flags: z.number(),
  persistence: z.string(),
  functions: z.array(FlagFunctionSchema),
  examples: z.array(CodeExampleSchema),
});

export const FlagDocumentSchema = BaseDocumentSchema.extend({
  document_type: z.literal('flag'),
  flag_types: z.array(FlagTypeSchema),
});

export type FlagDocument = z.infer<typeof FlagDocumentSchema>;
