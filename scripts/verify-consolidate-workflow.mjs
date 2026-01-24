import { consolidateMcpWorkflow } from '../dist/workflows/output/consolidate-mcp.workflow.js';
import { loadAllJsonTool } from '../dist/tools/load-all-json.tool.js';
import { consolidateTool } from '../dist/tools/consolidate.tool.js';
import { updateStateTool } from '../dist/tools/update-state.tool.js';

loadAllJsonTool.execute = async () => ({
  modules: [],
  core: {},
  guides: {},
});

consolidateTool.execute = async () => ({
  filePath: 'data/processed/3.6/opensips-3.6-complete.json',
});

updateStateTool.execute = async (context) => {
  console.log(JSON.stringify({ updateStateInput: context }));
  return { success: true };
};

const run = await consolidateMcpWorkflow.createRun();
await run.start({ inputData: { version: '3.6' } });

console.log('Consolidate workflow completed');
