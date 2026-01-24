import { discoverUrlsWorkflow } from '../../src/workflows/discovery/discover-urls.workflow.js';
import { extractCoreVariablesWorkflow } from '../../src/workflows/core/core-workflows.js';
import { extractModuleWorkflow } from '../../src/workflows/modules/extract-module.workflow.js';
import { fetchHtmlTool } from '../../src/tools/fetch-html.tool.js';
import { parseModuleListTool } from '../../src/tools/parse-module-list.tool.js';
import { extractWithLlmTool } from '../../src/tools/extract-with-llm.tool.js';
import { validateSchemaTool } from '../../src/tools/validate-schema.tool.js';
import { writeJsonTool } from '../../src/tools/write-json.tool.js';
import { updateStateTool } from '../../src/tools/update-state.tool.js';

jest.mock('../../src/tools/fetch-html.tool.js', () => ({
  fetchHtmlTool: { execute: jest.fn() },
}));

jest.mock('../../src/tools/parse-module-list.tool.js', () => ({
  parseModuleListTool: { execute: jest.fn() },
}));

jest.mock('../../src/tools/extract-with-llm.tool.js', () => ({
  extractWithLlmTool: { execute: jest.fn() },
}));

jest.mock('../../src/tools/validate-schema.tool.js', () => ({
  validateSchemaTool: { execute: jest.fn() },
}));

jest.mock('../../src/tools/write-json.tool.js', () => ({
  writeJsonTool: { execute: jest.fn() },
}));

jest.mock('../../src/tools/update-state.tool.js', () => ({
  updateStateTool: { execute: jest.fn() },
}));

const mockedFetch = fetchHtmlTool.execute as jest.Mock;
const mockedParse = parseModuleListTool.execute as jest.Mock;
const mockedExtract = extractWithLlmTool.execute as jest.Mock;
const mockedValidate = validateSchemaTool.execute as jest.Mock;
const mockedWrite = writeJsonTool.execute as jest.Mock;
const mockedUpdate = updateStateTool.execute as jest.Mock;

/**
 * @description Resets mocked tool implementations between tests.
 * @returns {void} Resets mock call history and behavior.
 */
function resetToolMocks(): void {
  mockedFetch.mockReset();
  mockedParse.mockReset();
  mockedExtract.mockReset();
  mockedValidate.mockReset();
  mockedWrite.mockReset();
  mockedUpdate.mockReset();
}

/**
 * @description Runs a mocked discovery + core + module workflow sequence.
 * @returns {Promise<void>} Resolves after assertions pass.
 */
async function shouldRunMockedExtractionFlow(): Promise<void> {
  mockedFetch.mockResolvedValue({ html: '<a href="/html/docs/modules/3.6.x/dialog.html">dialog</a>' });
  mockedParse.mockResolvedValue({ modules: ['dialog'] });
  mockedExtract.mockResolvedValue({ data: { ok: true } });
  mockedValidate.mockResolvedValue({ valid: true });
  mockedWrite.mockResolvedValue({ filePath: 'data/processed/3.6/core/variables.json' });
  mockedUpdate.mockResolvedValue({ success: true });

  const discoveryRun = await discoverUrlsWorkflow.createRun();
  await discoveryRun.start({ inputData: { version: '3.6' } });

  const coreRun = await extractCoreVariablesWorkflow.createRun();
  await coreRun.start({ inputData: { version: '3.6', url: 'https://example.com/core-variables' } });

  const moduleRun = await extractModuleWorkflow.createRun();
  await moduleRun.start({
    inputData: { version: '3.6', moduleName: 'dialog', url: 'https://example.com/dialog' },
  });

  expect(mockedUpdate).toHaveBeenCalled();
}

describe('Integration: mocked full run', () => {
  beforeEach(resetToolMocks);

  it('should run discovery + core + module workflows', shouldRunMockedExtractionFlow);
});
