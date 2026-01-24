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
    const schema = (schemas as any)[context.schemaType];
    if (!schema) {
      throw new Error(`Schema ${context.schemaType} not found`);
    }

    const result = schema.safeParse(context.data);
    
    if (result.success) {
      return { valid: true };
    } else {
      return { valid: false, errors: result.error.errors };
    }
  },
});
