import { extractModuleOrchestratorWorkflow } from '../../../src/workflows/modules/extract-module-orchestrator.workflow';
import { fetchHtmlTool } from '../../../src/tools/fetch-html.tool';
import { extractWithLlmTool } from '../../../src/tools/extract-with-llm.tool';
import { validateSchemaTool } from '../../../src/tools/validate-schema.tool';
import { writeJsonTool } from '../../../src/tools/write-json.tool';
import { updateStateTool } from '../../../src/tools/update-state.tool';
import { stateService } from '../../../src/services/index';

// Mock all tools
jest.mock('../../../src/tools/fetch-html.tool');
jest.mock('../../../src/tools/extract-with-llm.tool');
jest.mock('../../../src/tools/validate-schema.tool');
jest.mock('../../../src/tools/write-json.tool');
jest.mock('../../../src/tools/update-state.tool');

// Mock state service
jest.mock('../../../src/services/index', () => ({
  stateService: {
    isSectionCompleted: jest.fn(),
  },
  converterService: {
    splitByHeadings: jest.fn(() => new Map()),
  },
}));

describe('extractModuleOrchestratorWorkflow', () => {
  const mockHtml = `
    <html>
      <head><title>Dialog Module</title></head>
      <body>
        <h1>Dialog Module</h1>
        <p>Overview text here...</p>
        <h2>Parameters</h2>
        <p>db_url - database connection</p>
        <h2>Functions</h2>
        <p>create_dialog() - creates a dialog</p>
      </body>
    </html>
  `;

  const mockOverviewData = {
    module_name: 'dialog',
    overview: 'Dialog module for tracking SIP dialogs',
    how_it_works: 'Uses Call-ID and tags to track dialogs',
    dependencies_required: [{ name: 'tm', type: 'module', optional: false }],
  };

  const mockParametersData = {
    exported_parameters: [
      {
        name: 'db_url',
        type: 'string',
        default_value: 'mysql://localhost/opensips',
        description: 'Database connection URL',
      },
    ],
  };

  const mockFunctionsData = {
    exported_functions: [
      {
        name: 'create_dialog',
        signature: 'create_dialog([flags])',
        parameters: [],
        return_type: 'integer',
        description: 'Creates a new dialog',
        usage_context: ['REQUEST_ROUTE'],
        examples: [{ language: 'opensips', code: 'create_dialog();', description: 'Basic' }],
      },
    ],
  };

  const mockMIData = { exported_mi_functions: [] };
  const mockStatisticsData = { exported_statistics: [] };
  const mockEventsData = { exported_events: [] };
  const mockPVarsData = { exported_pseudo_variables: [] };
  const mockExamplesData = { configuration_examples: [] };

  beforeEach(() => {
    jest.clearAllMocks();

    // Default mock implementations
    (fetchHtmlTool.execute as jest.Mock).mockResolvedValue({ html: mockHtml });
    (stateService.isSectionCompleted as jest.Mock).mockReturnValue(false);
    (updateStateTool.execute as jest.Mock).mockResolvedValue({ success: true });
    (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });
    (writeJsonTool.execute as jest.Mock).mockResolvedValue({
      filePath: 'data/processed/3.6/modules/dialog.json',
    });

    // Mock section-specific extractions
    (extractWithLlmTool.execute as jest.Mock).mockImplementation((params) => {
      const schemaType = params.schemaType;
      switch (schemaType) {
        case 'ModuleOverviewSectionSchema':
          return Promise.resolve({ data: mockOverviewData });
        case 'ModuleParametersSectionSchema':
          return Promise.resolve({ data: mockParametersData });
        case 'ModuleFunctionsSectionSchema':
          return Promise.resolve({ data: mockFunctionsData });
        case 'ModuleMISectionSchema':
          return Promise.resolve({ data: mockMIData });
        case 'ModuleStatisticsSectionSchema':
          return Promise.resolve({ data: mockStatisticsData });
        case 'ModuleEventsSectionSchema':
          return Promise.resolve({ data: mockEventsData });
        case 'ModulePVarsSectionSchema':
          return Promise.resolve({ data: mockPVarsData });
        case 'ModuleExamplesSectionSchema':
          return Promise.resolve({ data: mockExamplesData });
        default:
          return Promise.resolve({ data: {} });
      }
    });
  });

  it('should have correct workflow ID', () => {
    expect(extractModuleOrchestratorWorkflow.id).toBe('extract-module-orchestrator');
  });

  it('should fetch HTML once for all sections', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Should only fetch once
    expect(fetchHtmlTool.execute).toHaveBeenCalledTimes(1);
    expect(fetchHtmlTool.execute).toHaveBeenCalledWith(
      { url: 'https://opensips.org/docs/modules/dialog.html' },
      expect.anything()
    );
  });

  it('should initialize section tracking in state', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Should call initModuleSections
    expect(updateStateTool.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        phase: 'modules',
        action: 'initModuleSections',
        itemKey: 'dialog',
        sectionNames: expect.arrayContaining([
          'overview',
          'parameters',
          'functions',
          'mi',
          'statistics',
          'events',
          'pvars',
          'examples',
        ]),
      }),
      expect.anything()
    );
  });

  it('should extract all 8 sections', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Should extract all 8 sections (plus 2 discovery probes for batching decisions)
    const schemaTypes = (extractWithLlmTool.execute as jest.Mock).mock.calls.map(
      (call: [{ schemaType: string }]) => call[0].schemaType
    );
    const sectionSchemas = schemaTypes.filter((s: string) => s.endsWith('SectionSchema'));
    expect(sectionSchemas.length).toBe(8);

    // Verify each section was extracted
    expect(schemaTypes).toContain('ModuleOverviewSectionSchema');
    expect(schemaTypes).toContain('ModuleParametersSectionSchema');
    expect(schemaTypes).toContain('ModuleFunctionsSectionSchema');
    expect(schemaTypes).toContain('ModuleMISectionSchema');
    expect(schemaTypes).toContain('ModuleStatisticsSectionSchema');
    expect(schemaTypes).toContain('ModuleEventsSectionSchema');
    expect(schemaTypes).toContain('ModulePVarsSectionSchema');
    expect(schemaTypes).toContain('ModuleExamplesSectionSchema');
  });

  it('should validate merged document against full schema', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Should validate against full module schema
    expect(validateSchemaTool.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        schemaType: 'ModuleDocumentSchema',
      }),
      expect.anything()
    );
  });

  it('should write merged module JSON', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    expect(writeJsonTool.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        version: '3.6',
        category: 'modules',
        filename: 'dialog',
        schemaType: 'ModuleDocumentSchema',
      }),
      expect.anything()
    );
  });

  it('should mark module as completed after success', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Should mark module completed (last state update)
    const updateCalls = (updateStateTool.execute as jest.Mock).mock.calls;
    const completedCall = updateCalls.find(
      (call: [{ action: string; phase: string }]) =>
        call[0].action === 'markCompleted' && call[0].phase === 'modules'
    );

    expect(completedCall).toBeDefined();
    expect(completedCall[0]).toMatchObject({
      phase: 'modules',
      action: 'markCompleted',
      itemKey: 'dialog',
      filePath: expect.stringContaining('dialog.json'),
    });
  });

  it('should mark individual sections as completed', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Check that sections were marked completed
    const updateCalls = (updateStateTool.execute as jest.Mock).mock.calls;
    const sectionCompletedCalls = updateCalls.filter(
      (call: [{ action: string }]) => call[0].action === 'markSectionCompleted'
    );

    expect(sectionCompletedCalls.length).toBe(8);
  });

  it('should always re-extract all sections (no skip for completed)', async () => {
    // Even if overview is marked as completed, we re-extract to ensure fresh data for merge
    // This avoids data loss when section data isn't cached
    (stateService.isSectionCompleted as jest.Mock).mockImplementation(
      (moduleName: string, sectionName: string) => sectionName === 'overview'
    );

    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Should extract all 8 sections (no skipping); discovery probes are separate
    const schemaTypes = (extractWithLlmTool.execute as jest.Mock).mock.calls.map(
      (call: [{ schemaType: string }]) => call[0].schemaType
    );
    const sectionSchemas = schemaTypes.filter((s: string) => s.endsWith('SectionSchema'));
    expect(sectionSchemas.length).toBe(8);

    // Should extract overview even though it was marked completed
    expect(schemaTypes).toContain('ModuleOverviewSectionSchema');
  });

  it('should handle section extraction failures gracefully', async () => {
    // Make MI extraction fail
    (extractWithLlmTool.execute as jest.Mock).mockImplementation((params) => {
      if (params.schemaType === 'ModuleMISectionSchema') {
        return Promise.reject(new Error('MI extraction timeout'));
      }
      return Promise.resolve({ data: {} });
    });

    const run = await extractModuleOrchestratorWorkflow.createRun();

    // Should not throw, but should record the failure
    await expect(
      run.start({
        inputData: {
          version: '3.6',
          moduleName: 'dialog',
          url: 'https://opensips.org/docs/modules/dialog.html',
        },
      })
    ).resolves.toBeDefined();

    // Should mark MI section as failed
    const updateCalls = (updateStateTool.execute as jest.Mock).mock.calls;
    const failedCall = updateCalls.find(
      (call: [{ action: string; sectionName: string }]) =>
        call[0].action === 'markSectionFailed' && call[0].sectionName === 'mi'
    );

    expect(failedCall).toBeDefined();
  });

  it('should fail if required sections fail', async () => {
    // Make overview (required) extraction fail
    (extractWithLlmTool.execute as jest.Mock).mockImplementation((params) => {
      if (params.schemaType === 'ModuleOverviewSectionSchema') {
        return Promise.reject(new Error('Overview extraction timeout'));
      }
      return Promise.resolve({ data: {} });
    });

    const run = await extractModuleOrchestratorWorkflow.createRun();

    // Mastra workflows return result with status rather than throwing
    const result = await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Check that the workflow failed due to required sections failing
    expect(result.status).toBe('failed');
    
    // The merge step should have captured the error about required sections
    const mergeStep = result.steps?.['orchestrator-merge'];
    expect(mergeStep?.status).toBe('failed');
    expect(mergeStep?.error?.message).toContain('Required sections failed');
  });

  it('should pass correct module name to extraction prompts', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'usrloc',
        url: 'https://opensips.org/docs/modules/usrloc.html',
      },
    });

    // All extractions should include module_name in context
    (extractWithLlmTool.execute as jest.Mock).mock.calls.forEach(
      (call: [{ promptContext: { module_name: string } }]) => {
        expect(call[0].promptContext.module_name).toBe('usrloc');
      }
    );
  });

  it('should merge section data correctly', async () => {
    const run = await extractModuleOrchestratorWorkflow.createRun();
    await run.start({
      inputData: {
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://opensips.org/docs/modules/dialog.html',
      },
    });

    // Get the data passed to writeJsonTool
    const writeCall = (writeJsonTool.execute as jest.Mock).mock.calls[0];
    const mergedData = writeCall[0].data;

    // Verify merged structure
    expect(mergedData).toMatchObject({
      document_type: 'module',
      version: '3.6',
      module_name: 'dialog',
      overview: expect.any(String),
      exported_parameters: expect.any(Array),
      exported_functions: expect.any(Array),
    });
  });
});
