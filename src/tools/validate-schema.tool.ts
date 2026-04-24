import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import * as schemas from '../schemas/index.js';

export const validateSchemaTool = createTool({
  id: 'validate-schema',
  description: 'Validates data against a Zod schema without writing',
  inputSchema: z.object({
    data: z.any(),
    schemaType: z.string(),
  }),
  outputSchema: z.object({
    valid: z.boolean(),
    errors: z.array(z.any()).optional(),
  }),
  execute: async (context) => {
    console.info('[tool:validate-schema] start', { schemaType: context.schemaType });
    const schema = (schemas as any)[context.schemaType];
    if (!schema) {
      throw new Error(`Schema ${context.schemaType} not found`);
    }

    const result = schema.safeParse(context.data);
    
    if (result.success) {
      console.info('[tool:validate-schema] done', { schemaType: context.schemaType, valid: true });
      return { valid: true };
    }

    console.info('[tool:validate-schema] done', {
      schemaType: context.schemaType,
      valid: false,
      errorCount: result.error.errors.length,
    });
    return { valid: false, errors: result.error.errors };
  },
});
