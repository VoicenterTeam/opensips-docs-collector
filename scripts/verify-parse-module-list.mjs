import { parseModuleListTool } from '../dist/tools/parse-module-list.tool.js';

const html = '<a href="/html/docs/modules/3.6.x/dialog.html">dialog</a>';
const result = await parseModuleListTool.execute({ html }, {});

console.log(JSON.stringify(result));
