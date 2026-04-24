import {
  createFunctionBatches,
  discoverFunctionNames,
  extractFunctionBatch,
  extractFunctionsBatched,
  shouldUseBatchedFunctionsExtraction,
} from '../../../src/workflows/modules/batched-functions.workflow';

// Mock dependencies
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

jest.mock('../../../src/services/state.service', () => {
  return {
    StateService: jest.fn().mockImplementation(() => ({
      getModuleSectionState: jest.fn(),
      updateSectionDiscovery: jest.fn(),
      updateBatchResult: jest.fn(),
      markBatchInProgress: jest.fn(),
      markBatchFailed: jest.fn(),
      getBatchProgress: jest.fn(),
      getCompletedBatchResults: jest.fn(),
    })),
  };
});

import { extractWithLlmTool } from '../../../src/tools/extract-with-llm.tool';
import { validateSchemaTool } from '../../../src/tools/validate-schema.tool';
import { StateService } from '../../../src/services/state.service';

describe('Batched Functions Workflow', () => {
  let mockStateService: jest.Mocked<StateService>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockStateService = new StateService() as jest.Mocked<StateService>;
  });

  describe('createFunctionBatches', () => {
    it('should create batches of specified size', () => {
      const items = ['func_a', 'func_b', 'func_c', 'func_d', 'func_e', 'func_f', 'func_g', 'func_h'];
      const batches = createFunctionBatches(items, 3);

      expect(batches).toHaveLength(3);
      expect(batches[0]).toEqual(['func_a', 'func_b', 'func_c']);
      expect(batches[1]).toEqual(['func_d', 'func_e', 'func_f']);
      expect(batches[2]).toEqual(['func_g', 'func_h']);
    });

    it('should create single batch for items less than batch size', () => {
      const items = ['func_a', 'func_b'];
      const batches = createFunctionBatches(items, 5);

      expect(batches).toHaveLength(1);
      expect(batches[0]).toEqual(['func_a', 'func_b']);
    });

    it('should handle empty array', () => {
      const batches = createFunctionBatches([], 5);
      expect(batches).toHaveLength(0);
    });

    it('should use default batch size of 5', () => {
      const items = Array.from({ length: 12 }, (_, i) => `func_${i}`);
      const batches = createFunctionBatches(items);

      expect(batches).toHaveLength(3);
      expect(batches[0]).toHaveLength(5);
      expect(batches[1]).toHaveLength(5);
      expect(batches[2]).toHaveLength(2);
    });
  });

  describe('discoverFunctionNames', () => {
    const mockHtml = '<html><body>Test content</body></html>';

    it('should extract function names from LLM response', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: {
          function_names: ['ds_select_dst', 'ds_next_dst', 'ds_mark_dst'],
        },
      });

      const names = await discoverFunctionNames(mockHtml, 'dispatcher');

      expect(names).toEqual(['ds_select_dst', 'ds_next_dst', 'ds_mark_dst']);
      expect(extractWithLlmTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          schemaType: 'FunctionNamesDiscoverySchema',
        }),
        expect.anything()
      );
    });

    it('should return empty array if no functions found', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { function_names: [] },
      });

      const names = await discoverFunctionNames(mockHtml, 'empty_module');

      expect(names).toEqual([]);
    });

    it('should handle missing function_names field', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: {},
      });

      const names = await discoverFunctionNames(mockHtml, 'bad_module');

      expect(names).toEqual([]);
    });
  });

  describe('extractFunctionBatch', () => {
    const mockHtml = '<html><body>Test content</body></html>';
    const mockFuncNames = ['ds_select_dst', 'ds_next_dst'];

    it('should extract functions for batch', async () => {
      const mockExtracted = [
        { name: 'ds_select_dst', signature: 'ds_select_dst(group)', description: 'Select destination' },
        { name: 'ds_next_dst', signature: 'ds_next_dst()', description: 'Select next destination' },
      ];

      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { exported_functions: mockExtracted },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractFunctionBatch(
        mockHtml,
        'dispatcher',
        '3.6',
        'https://example.com',
        mockFuncNames
      );

      expect(result).toEqual(mockExtracted);
    });

    it('should throw on validation failure', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { exported_functions: [] },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({
        valid: false,
        errors: [{ message: 'Invalid data' }],
      });

      await expect(
        extractFunctionBatch(mockHtml, 'dispatcher', '3.6', 'https://example.com', mockFuncNames)
      ).rejects.toThrow('Batch validation failed');
    });

    it('should include function names in prompt context', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { exported_functions: [] },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      await extractFunctionBatch(mockHtml, 'dispatcher', '3.6', 'https://example.com', mockFuncNames);

      expect(extractWithLlmTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          promptContext: expect.objectContaining({
            function_names: 'ds_select_dst, ds_next_dst',
          }),
        }),
        expect.anything()
      );
    });
  });

  describe('extractFunctionsBatched', () => {
    const mockHtml = '<html><body>Test content</body></html>';

    beforeEach(() => {
      mockStateService.getModuleSectionState.mockReturnValue(null);
      mockStateService.getBatchProgress.mockReturnValue({
        enabled: false,
        completed: 0,
        total: 0,
        nextBatchIndex: -1,
      });
      mockStateService.getCompletedBatchResults.mockReturnValue([]);
    });

    it('should return empty functions for module with no functions', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { function_names: [] },
      });

      const result = await extractFunctionsBatched(
        mockHtml,
        '3.6',
        'empty_module',
        'https://example.com',
        mockStateService
      );

      expect(result.success).toBe(true);
      expect(result.data.exported_functions).toEqual([]);
      expect(result.stats.totalItems).toBe(0);
    });

    it('should use cached discovery results', async () => {
      mockStateService.getModuleSectionState.mockReturnValue({
        status: 'in_progress',
        attempts: 0,
        discoveredItems: ['func1', 'func2'],
        batches: [],
      });
      mockStateService.getBatchProgress.mockReturnValue({
        enabled: true,
        completed: 0,
        total: 1,
        nextBatchIndex: 0,
      });

      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: {
          exported_functions: [
            { name: 'func1', signature: 'func1()', description: 'Func 1' },
            { name: 'func2', signature: 'func2()', description: 'Func 2' },
          ],
        },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractFunctionsBatched(
        mockHtml,
        '3.6',
        'dispatcher',
        'https://example.com',
        mockStateService
      );

      // Should not call discovery extraction since items are cached
      expect(extractWithLlmTool.execute).toHaveBeenCalledTimes(1);
      expect(result.data.exported_functions).toHaveLength(2);
    });

    it('should skip completed batches', async () => {
      mockStateService.getModuleSectionState
        .mockReturnValueOnce({
          status: 'in_progress',
          attempts: 0,
          discoveredItems: ['func1', 'func2', 'func3'],
          batches: [
            {
              batchIndex: 0,
              itemNames: ['func1', 'func2'],
              status: 'completed',
              data: [
                { name: 'func1', signature: 'func1()', description: 'Func 1' },
                { name: 'func2', signature: 'func2()', description: 'Func 2' },
              ],
            },
          ],
        })
        .mockReturnValue({
          status: 'in_progress',
          attempts: 0,
          discoveredItems: ['func1', 'func2', 'func3'],
          batches: [
            {
              batchIndex: 0,
              itemNames: ['func1', 'func2'],
              status: 'completed',
              data: [
                { name: 'func1', signature: 'func1()', description: 'Func 1' },
                { name: 'func2', signature: 'func2()', description: 'Func 2' },
              ],
            },
            {
              batchIndex: 1,
              itemNames: ['func3'],
              status: 'pending',
            },
          ],
        });

      mockStateService.getCompletedBatchResults.mockReturnValue([
        {
          batchIndex: 0,
          data: [
            { name: 'func1', signature: 'func1()', description: 'Func 1' },
            { name: 'func2', signature: 'func2()', description: 'Func 2' },
          ],
        },
      ]);

      mockStateService.getBatchProgress.mockReturnValue({
        enabled: true,
        completed: 1,
        total: 2,
        nextBatchIndex: 1,
      });

      // Only func3 needs extraction
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: {
          exported_functions: [{ name: 'func3', signature: 'func3()', description: 'Func 3' }],
        },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractFunctionsBatched(
        mockHtml,
        '3.6',
        'dispatcher',
        'https://example.com',
        mockStateService,
        2 // batch size of 2
      );

      // Should have all 3 functions (2 cached + 1 new)
      expect(result.data.exported_functions).toHaveLength(3);
      expect(result.stats.cachedBatches).toBe(1);
    });

    it('should continue on batch failure', async () => {
      (extractWithLlmTool.execute as jest.Mock)
        // Discovery
        .mockResolvedValueOnce({
          data: { function_names: ['func1', 'func2', 'func3'] },
        })
        // First batch fails
        .mockRejectedValueOnce(new Error('LLM timeout'))
        // Second batch succeeds
        .mockResolvedValueOnce({
          data: {
            exported_functions: [{ name: 'func3', signature: 'func3()', description: 'Func 3' }],
          },
        });

      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractFunctionsBatched(
        mockHtml,
        '3.6',
        'dispatcher',
        'https://example.com',
        mockStateService,
        2 // batch size of 2
      );

      expect(result.stats.failedBatches).toBe(1);
      expect(result.stats.completedBatches).toBe(1);
      // Partial success - some functions extracted
      expect(result.data.exported_functions).toHaveLength(1);
    });
  });

  describe('shouldUseBatchedFunctionsExtraction', () => {
    const mockHtml = '<html><body>Test content</body></html>';

    it('should return true when function count exceeds threshold', async () => {
      const manyFuncs = Array.from({ length: 15 }, (_, i) => `func_${i}`);
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { function_names: manyFuncs },
      });

      const result = await shouldUseBatchedFunctionsExtraction(mockHtml, 'dispatcher', 10);

      expect(result.useBatched).toBe(true);
      expect(result.estimatedCount).toBe(15);
    });

    it('should return false when function count is below threshold', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { function_names: ['func1', 'func2', 'func3'] },
      });

      const result = await shouldUseBatchedFunctionsExtraction(mockHtml, 'small_module', 10);

      expect(result.useBatched).toBe(false);
      expect(result.estimatedCount).toBe(3);
    });

    it('should default to batched on discovery failure', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockRejectedValue(new Error('Discovery failed'));

      const result = await shouldUseBatchedFunctionsExtraction(mockHtml, 'unknown_module', 10);

      expect(result.useBatched).toBe(true);
      expect(result.estimatedCount).toBe(-1);
    });
  });
});
