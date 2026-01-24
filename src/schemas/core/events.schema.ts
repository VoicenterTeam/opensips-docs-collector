import { z } from 'zod';
import { BaseDocumentSchema } from '../base.schema.js';

const CodeExampleSchema = z.object({
  language: z.string(),
  code: z.string(),
  description: z.string(),
  context: z.string().optional(),
});

const EventParameterSchema = z.object({
  name: z.string(),
  type: z.string(),
  description: z.string(),
});

const EventDefinitionSchema = z.object({
  name: z.string(),
  module: z.string(),
  description: z.string(),
  parameters: z.array(EventParameterSchema),
  subscribe_method: z.string(),
  examples: z.array(CodeExampleSchema),
});

export const EventDocumentSchema = BaseDocumentSchema.extend({
  document_type: z.literal('event'),
  events: z.array(EventDefinitionSchema),
  event_interface_types: z.array(z.string()).optional(),
});

export type EventDocument = z.infer<typeof EventDocumentSchema>;
