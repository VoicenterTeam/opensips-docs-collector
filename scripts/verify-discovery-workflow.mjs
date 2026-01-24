import { discoverUrlsWorkflow } from '../dist/workflows/discovery/discover-urls.workflow.js';
import { fetchHtmlTool } from '../dist/tools/fetch-html.tool.js';
import { updateStateTool } from '../dist/tools/update-state.tool.js';

const html = `
  <html>
    <body>
      <a href="/html/docs/modules/3.6.x/dialog.html">dialog</a>
      <a href="/html/docs/modules/3.6.x/tm.html">tm</a>
    </body>
  </html>
`;

fetchHtmlTool.execute = async () => ({ html });
updateStateTool.execute = async (context) => {
  console.log(JSON.stringify({ updateStateInput: context }));
  return { success: true };
};

const run = await discoverUrlsWorkflow.createRun();
await run.start({ inputData: { version: '3.6' } });

console.log('Discovery workflow completed');
