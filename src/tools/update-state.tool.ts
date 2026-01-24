import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { stateService } from '../services/index.js';

const UpdateStateInputSchema = z.object({
  phase: z.enum(['discovery', 'modules', 'core', 'guides', 'enhancement', 'consolidation']),
  action: z.enum(['markPending', 'markCompleted', 'logError', 'updateDiscovery']),
  itemKey: z.string().optional(),
  filePath: z.string().optional(),
  error: z.string().optional(),
  result: z.unknown().optional(),
});

const UpdateStateOutputSchema = z.object({
  success: z.boolean(),
});

type UpdateStateInput = z.infer<typeof UpdateStateInputSchema>;
type UpdateStateOutput = z.infer<typeof UpdateStateOutputSchema>;

/**
 * @description Updates the collection state based on the requested action.
 * It's the bureaucrat of the pipeline: meticulous, persistent, and always filing.
 * @param {UpdateStateInput} context - The requested state mutation details.
 * @returns {Promise<UpdateStateOutput>} Success flag for the tool runner.
 */
async function executeUpdateState(context: UpdateStateInput): Promise<UpdateStateOutput> {
  switch (context.action) {
    case 'markPending':
      if (context.itemKey && (context.phase === 'modules' || context.phase === 'core' || context.phase === 'guides')) {
        await stateService.markItemPending(context.phase, context.itemKey);
      }
      break;
    
    case 'markCompleted':
      if (context.itemKey && context.filePath && (context.phase === 'modules' || context.phase === 'core' || context.phase === 'guides')) {
        await stateService.markItemCompleted(context.phase, context.itemKey, context.filePath);
      }
      break;
      
    case 'logError':
      if (context.itemKey && context.error) {
        await stateService.logError(context.phase, context.itemKey, context.error);
      }
      break;
      
    case 'updateDiscovery':
      if (context.result) {
        await stateService.updateDiscoveryResult(context.result);
      }
      break;
  }
  
  return { success: true };
}

export const updateStateTool = createTool({
  id: 'update-state',
  description: 'Updates the collection state file',
  inputSchema: UpdateStateInputSchema,
  outputSchema: UpdateStateOutputSchema,
  execute: executeUpdateState,
});
