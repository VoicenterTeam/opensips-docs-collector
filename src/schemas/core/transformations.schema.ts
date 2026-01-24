import { z } from 'zod';
import { BaseDocumentSchema } from '../base.schema.js';

const CodeExampleSchema = z.object({
  language: z.string(),
  code: z.string(),
  description: z.string(),
  context: z.string().optional(),
});

const TransformationParameterSchema = z.object({
  name: z.string(),
  type: z.string(),
  required: z.boolean(),
  description: z.string(),
});

const TransformationSchema = z.object({
  name: z.string(),
  class: z.string(),
  description: z.string(),
  syntax: z.string(),
  parameters: z.array(TransformationParameterSchema),
  input_type: z.string(),
  output_type: z.string(),
  examples: z.array(CodeExampleSchema),
  chainable: z.boolean(),
});

export const TransformationDocumentSchema = BaseDocumentSchema.extend({
  document_type: z.literal('transformation'),
  transformations: z.array(TransformationSchema),
});

export type TransformationDocument = z.infer<typeof TransformationDocumentSchema>;
