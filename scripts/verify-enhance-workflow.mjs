import { enhanceRelationshipsWorkflow } from '../dist/workflows/output/enhance-relationships.workflow.js';
import { loadAllJsonTool } from '../dist/tools/load-all-json.tool.js';
import { enhanceDataTool } from '../dist/tools/enhance-data.tool.js';
import { updateStateTool } from '../dist/tools/update-state.tool.js';

loadAllJsonTool.execute = async () => ({
  modules: [{ name: 'dialog' }],
  core: {},
  guides: {},
});

enhanceDataTool.execute = async (context) => {
  console.log(JSON.stringify({ enhanceInput: context }));
  return { enhancedData: context.data };
};

updateStateTool.execute = async (context) => {
  console.log(JSON.stringify({ updateStateInput: context }));
  return { success: true };
};

const run = await enhanceRelationshipsWorkflow.createRun();
await run.start({ inputData: { version: '3.6' } });

console.log('Enhance workflow completed');
