import { extractModuleWorkflow } from '../dist/workflows/modules/extract-module.workflow.js';
import { fetchHtmlTool } from '../dist/tools/fetch-html.tool.js';
import { extractWithLlmTool } from '../dist/tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../dist/tools/validate-schema.tool.js';
import { writeJsonTool } from '../dist/tools/write-json.tool.js';
import { updateStateTool } from '../dist/tools/update-state.tool.js';

fetchHtmlTool.execute = async () => ({ html: '<h1>Module</h1>' });
extractWithLlmTool.execute = async () => ({ data: { ok: true } });
validateSchemaTool.execute = async () => ({ valid: true });
writeJsonTool.execute = async () => ({ filePath: 'data/processed/3.6/modules/dialog.json' });
updateStateTool.execute = async (context) => {
  console.log(JSON.stringify({ updateStateInput: context }));
  return { success: true };
};

const run = await extractModuleWorkflow.createRun();
await run.start({
  inputData: {
    version: '3.6',
    moduleName: 'dialog',
    url: 'https://example.com/dialog',
  },
});

console.log('Module workflow completed');
