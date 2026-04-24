import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { stateService } from '../services/index.js';

const UpdateStateInputSchema = z.object({
  phase: z.enum(['discovery', 'modules', 'core', 'guides', 'enhancement', 'consolidation']),
  action: z.enum([
    'markPending',
    'markCompleted',
    'logError',
    'updateDiscovery',
    // Section-level actions for module extraction
    'initModuleSections',
    'markSectionCompleted',
    'markSectionFailed',
  ]),
  itemKey: z.string().optional(),
  filePath: z.string().optional(),
  error: z.string().optional(),
  result: z.unknown().optional(),
  // Section-level parameters
  sectionName: z.string().optional().describe('Section name for section-level actions'),
  sectionNames: z.array(z.string()).optional().describe('Array of section names for initModuleSections'),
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
  const discoverySummary = typeof context.result === 'object' && context.result !== null
    ? {
      totalModules: (context.result as { totalModules?: number }).totalModules,
      totalCoreDocs: (context.result as { totalCoreDocs?: number }).totalCoreDocs,
      totalGuides: (context.result as { totalGuides?: number }).totalGuides,
    }
    : undefined;

  console.info('[tool:update-state] start', {
    phase: context.phase,
    action: context.action,
    itemKey: context.itemKey,
    filePath: context.filePath,
    sectionName: context.sectionName,
    sectionNames: context.sectionNames,
    discoverySummary: context.action === 'updateDiscovery' ? discoverySummary : undefined,
  });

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

    // Section-level actions for module extraction
    case 'initModuleSections':
      if (context.itemKey && context.sectionNames && context.phase === 'modules') {
        await stateService.initModuleSections(context.itemKey, context.sectionNames);
      }
      break;

    case 'markSectionCompleted':
      if (context.itemKey && context.sectionName && context.phase === 'modules') {
        await stateService.markSectionCompleted(context.itemKey, context.sectionName);
      }
      break;

    case 'markSectionFailed':
      if (context.itemKey && context.sectionName && context.error && context.phase === 'modules') {
        await stateService.markSectionFailed(context.itemKey, context.sectionName, context.error);
      }
      break;
  }

  console.info('[tool:update-state] done', {
    phase: context.phase,
    action: context.action,
    itemKey: context.itemKey,
    sectionName: context.sectionName,
  });
  return { success: true };
}

export const updateStateTool = createTool({
  id: 'update-state',
  description: 'Updates the collection state file',
  inputSchema: UpdateStateInputSchema,
  outputSchema: UpdateStateOutputSchema,
  execute: executeUpdateState,
});
