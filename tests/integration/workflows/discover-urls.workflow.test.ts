import { discoverUrlsWorkflow } from '../../../src/workflows/discovery/discover-urls.workflow';
import { fetchHtmlTool } from '../../../src/tools/fetch-html.tool';
import { parseModuleListTool } from '../../../src/tools/parse-module-list.tool';
import { updateStateTool } from '../../../src/tools/update-state.tool';

jest.mock('../../../src/tools/fetch-html.tool');
jest.mock('../../../src/tools/parse-module-list.tool');
jest.mock('../../../src/tools/update-state.tool');

describe('discoverUrlsWorkflow', () => {
  it('should discover URLs and update state', async () => {
    // Mock tool executions
    (fetchHtmlTool.execute as jest.Mock).mockResolvedValue({ html: '<html>...</html>' });
    (parseModuleListTool.execute as jest.Mock).mockResolvedValue({ modules: ['dialog', 'tm'] });
    (updateStateTool.execute as jest.Mock).mockResolvedValue({ success: true });

    // Execute workflow
    const run = await discoverUrlsWorkflow.createRun();
    const result = await run.start({ inputData: { version: '3.6' } });

    // Assertions
    expect(fetchHtmlTool.execute).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining('Modules-3-6') }),
      expect.anything()
    );
    expect(parseModuleListTool.execute).toHaveBeenCalledWith(
      { html: '<html>...</html>' },
      expect.anything()
    );
    expect(updateStateTool.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        phase: 'discovery',
        action: 'updateDiscovery',
        result: expect.objectContaining({
          totalModules: 2,
          modules: ['dialog', 'tm']
        })
      }),
      expect.anything()
    );
    
    expect(result.result).toEqual({ success: true });
  });
});
