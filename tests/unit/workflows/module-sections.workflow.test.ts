import {
  moduleSectionWorkflows,
  moduleOverviewWorkflow,
  moduleParametersWorkflow,
  moduleFunctionsWorkflow,
  moduleMIWorkflow,
  moduleStatisticsWorkflow,
  moduleEventsWorkflow,
  modulePVarsWorkflow,
  moduleExamplesWorkflow,
} from '../../../src/workflows/modules/module-sections.workflow';

import {
  MODULE_SECTION_CONFIGS,
  getModuleSectionNames,
  getRequiredSectionNames,
  createModuleSectionExtractStep,
} from '../../../src/workflows/modules/module-section.factory';

// Mock the tools
jest.mock('../../../src/tools/extract-with-llm.tool', () => ({
  extractWithLlmTool: {
    execute: jest.fn(),
  },
}));

jest.mock('../../../src/tools/validate-schema.tool', () => ({
  validateSchemaTool: {
    execute: jest.fn(),
  },
}));

jest.mock('../../../src/tools/update-state.tool', () => ({
  updateStateTool: {
    execute: jest.fn(),
  },
}));

import { extractWithLlmTool } from '../../../src/tools/extract-with-llm.tool';
import { validateSchemaTool } from '../../../src/tools/validate-schema.tool';
import { updateStateTool } from '../../../src/tools/update-state.tool';

describe('Module Section Workflows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('moduleSectionWorkflows map', () => {
    it('should have all 8 section workflows', () => {
      const workflowNames = Object.keys(moduleSectionWorkflows);
      expect(workflowNames).toHaveLength(8);
      expect(workflowNames).toContain('overview');
      expect(workflowNames).toContain('parameters');
      expect(workflowNames).toContain('functions');
      expect(workflowNames).toContain('mi');
      expect(workflowNames).toContain('statistics');
      expect(workflowNames).toContain('events');
      expect(workflowNames).toContain('pvars');
      expect(workflowNames).toContain('examples');
    });

    it('should export individual workflow instances', () => {
      expect(moduleOverviewWorkflow).toBeDefined();
      expect(moduleParametersWorkflow).toBeDefined();
      expect(moduleFunctionsWorkflow).toBeDefined();
      expect(moduleMIWorkflow).toBeDefined();
      expect(moduleStatisticsWorkflow).toBeDefined();
      expect(moduleEventsWorkflow).toBeDefined();
      expect(modulePVarsWorkflow).toBeDefined();
      expect(moduleExamplesWorkflow).toBeDefined();
    });

    it('should have correct workflow IDs', () => {
      expect(moduleOverviewWorkflow.id).toBe('module-section-overview');
      expect(moduleParametersWorkflow.id).toBe('module-section-parameters');
      expect(moduleFunctionsWorkflow.id).toBe('module-section-functions');
      expect(moduleMIWorkflow.id).toBe('module-section-mi');
      expect(moduleStatisticsWorkflow.id).toBe('module-section-statistics');
      expect(moduleEventsWorkflow.id).toBe('module-section-events');
      expect(modulePVarsWorkflow.id).toBe('module-section-pvars');
      expect(moduleExamplesWorkflow.id).toBe('module-section-examples');
    });
  });

  describe('MODULE_SECTION_CONFIGS', () => {
    it('should have correct configuration for overview', () => {
      const overviewConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'overview');
      expect(overviewConfig).toBeDefined();
      expect(overviewConfig?.schemaType).toBe('ModuleOverviewSectionSchema');
      expect(overviewConfig?.promptKey).toBe('module_overview');
      expect(overviewConfig?.required).toBe(true);
    });

    it('should have correct configuration for parameters', () => {
      const paramsConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'parameters');
      expect(paramsConfig).toBeDefined();
      expect(paramsConfig?.schemaType).toBe('ModuleParametersSectionSchema');
      expect(paramsConfig?.promptKey).toBe('module_parameters');
      expect(paramsConfig?.required).toBe(true);
    });

    it('should have correct configuration for functions', () => {
      const funcsConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'functions');
      expect(funcsConfig).toBeDefined();
      expect(funcsConfig?.schemaType).toBe('ModuleFunctionsSectionSchema');
      expect(funcsConfig?.promptKey).toBe('module_functions');
      expect(funcsConfig?.required).toBe(true);
    });

    it('should mark MI as optional', () => {
      const miConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'mi');
      expect(miConfig?.required).toBe(false);
    });

    it('should mark statistics as optional', () => {
      const statsConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'statistics');
      expect(statsConfig?.required).toBe(false);
    });

    it('should mark events as optional', () => {
      const eventsConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'events');
      expect(eventsConfig?.required).toBe(false);
    });

    it('should mark pvars as optional', () => {
      const pvarsConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'pvars');
      expect(pvarsConfig?.required).toBe(false);
    });

    it('should mark examples as optional', () => {
      const examplesConfig = MODULE_SECTION_CONFIGS.find((c) => c.sectionName === 'examples');
      expect(examplesConfig?.required).toBe(false);
    });
  });

  describe('getModuleSectionNames', () => {
    it('should return all 8 section names', () => {
      const names = getModuleSectionNames();
      expect(names).toHaveLength(8);
      expect(names).toEqual([
        'overview',
        'parameters',
        'functions',
        'mi',
        'statistics',
        'events',
        'pvars',
        'examples',
      ]);
    });
  });

  describe('getRequiredSectionNames', () => {
    it('should return only required sections', () => {
      const required = getRequiredSectionNames();
      expect(required).toHaveLength(3);
      expect(required).toContain('overview');
      expect(required).toContain('parameters');
      expect(required).toContain('functions');
    });

    it('should not include optional sections', () => {
      const required = getRequiredSectionNames();
      expect(required).not.toContain('mi');
      expect(required).not.toContain('statistics');
      expect(required).not.toContain('events');
      expect(required).not.toContain('pvars');
      expect(required).not.toContain('examples');
    });
  });

  describe('createModuleSectionExtractStep', () => {
    it('should create a step with correct ID', () => {
      const step = createModuleSectionExtractStep({
        sectionName: 'test-section',
        schemaType: 'TestSchema',
        promptKey: 'module_overview',
        required: true,
      });

      expect(step.id).toBe('module-section-test-section-extract');
    });

    it('should have correct input schema', () => {
      const step = createModuleSectionExtractStep({
        sectionName: 'overview',
        schemaType: 'ModuleOverviewSectionSchema',
        promptKey: 'module_overview',
        required: true,
      });

      // Verify input schema shape
      const inputResult = step.inputSchema.safeParse({
        html: '<html>test</html>',
        version: '3.6',
        moduleName: 'dialog',
        url: 'https://example.com',
      });

      expect(inputResult.success).toBe(true);
    });

    it('should have correct output schema', () => {
      const step = createModuleSectionExtractStep({
        sectionName: 'overview',
        schemaType: 'ModuleOverviewSectionSchema',
        promptKey: 'module_overview',
        required: true,
      });

      // Verify output schema shape
      const outputResult = step.outputSchema.safeParse({
        sectionName: 'overview',
        data: { module_name: 'test' },
        success: true,
      });

      expect(outputResult.success).toBe(true);
    });
  });

  describe('Section workflow execution (mocked)', () => {
    const mockInput = {
      html: '<html><body>Test content</body></html>',
      version: '3.6',
      moduleName: 'dialog',
      url: 'https://opensips.org/docs/modules/dialog.html',
    };

    beforeEach(() => {
      // Reset mocks
      (extractWithLlmTool.execute as jest.Mock).mockReset();
      (validateSchemaTool.execute as jest.Mock).mockReset();
      (updateStateTool.execute as jest.Mock).mockReset();
    });

    it('should call extract tool with correct schema type for overview', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { module_name: 'dialog', overview: 'Test overview' },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const step = createModuleSectionExtractStep({
        sectionName: 'overview',
        schemaType: 'ModuleOverviewSectionSchema',
        promptKey: 'module_overview',
        required: true,
      });

      await step.execute({ inputData: mockInput });

      expect(extractWithLlmTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          schemaType: 'ModuleOverviewSectionSchema',
        }),
        expect.anything()
      );
    });

    it('should call validate tool after extraction', async () => {
      const extractedData = { module_name: 'dialog', overview: 'Test' };
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({ data: extractedData });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const step = createModuleSectionExtractStep({
        sectionName: 'overview',
        schemaType: 'ModuleOverviewSectionSchema',
        promptKey: 'module_overview',
        required: true,
      });

      await step.execute({ inputData: mockInput });

      expect(validateSchemaTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          data: extractedData,
          schemaType: 'ModuleOverviewSectionSchema',
        }),
        expect.anything()
      );
    });

    it('should mark section completed on success', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { module_name: 'dialog', overview: 'Test' },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });
      (updateStateTool.execute as jest.Mock).mockResolvedValue({ success: true });

      const step = createModuleSectionExtractStep({
        sectionName: 'overview',
        schemaType: 'ModuleOverviewSectionSchema',
        promptKey: 'module_overview',
        required: true,
      });

      const result = await step.execute({ inputData: mockInput });

      expect(updateStateTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'markSectionCompleted',
          itemKey: 'dialog',
          sectionName: 'overview',
        }),
        expect.anything()
      );
      expect(result.success).toBe(true);
    });

    it('should mark section failed on validation error', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { invalid: 'data' },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({
        valid: false,
        errors: [{ path: 'module_name', message: 'Required' }],
      });
      (updateStateTool.execute as jest.Mock).mockResolvedValue({ success: true });

      const step = createModuleSectionExtractStep({
        sectionName: 'overview',
        schemaType: 'ModuleOverviewSectionSchema',
        promptKey: 'module_overview',
        required: true,
      });

      const result = await step.execute({ inputData: mockInput });

      expect(updateStateTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'markSectionFailed',
          itemKey: 'dialog',
          sectionName: 'overview',
        }),
        expect.anything()
      );
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should mark section failed on extraction error', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockRejectedValue(new Error('LLM timeout'));
      (updateStateTool.execute as jest.Mock).mockResolvedValue({ success: true });

      const step = createModuleSectionExtractStep({
        sectionName: 'overview',
        schemaType: 'ModuleOverviewSectionSchema',
        promptKey: 'module_overview',
        required: true,
      });

      const result = await step.execute({ inputData: mockInput });

      expect(updateStateTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'markSectionFailed',
          error: 'LLM timeout',
        }),
        expect.anything()
      );
      expect(result.success).toBe(false);
      expect(result.error).toBe('LLM timeout');
    });

    it('should return section name in output', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { exported_parameters: [] },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });
      (updateStateTool.execute as jest.Mock).mockResolvedValue({ success: true });

      const step = createModuleSectionExtractStep({
        sectionName: 'parameters',
        schemaType: 'ModuleParametersSectionSchema',
        promptKey: 'module_parameters',
        required: true,
      });

      const result = await step.execute({ inputData: mockInput });

      expect(result.sectionName).toBe('parameters');
    });
  });
});
