import {
  createBatches,
  discoverParameterNames,
  extractParameterBatch,
  extractParametersBatched,
  shouldUseBatchedExtraction,
} from '../../../src/workflows/modules/batched-parameters.workflow';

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

describe('Batched Parameters Workflow', () => {
  let mockStateService: jest.Mocked<StateService>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockStateService = new StateService() as jest.Mocked<StateService>;
  });

  describe('createBatches', () => {
    it('should create batches of specified size', () => {
      const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const batches = createBatches(items, 3);

      expect(batches).toHaveLength(3);
      expect(batches[0]).toEqual(['a', 'b', 'c']);
      expect(batches[1]).toEqual(['d', 'e', 'f']);
      expect(batches[2]).toEqual(['g', 'h']);
    });

    it('should create single batch for items less than batch size', () => {
      const items = ['a', 'b'];
      const batches = createBatches(items, 5);

      expect(batches).toHaveLength(1);
      expect(batches[0]).toEqual(['a', 'b']);
    });

    it('should handle empty array', () => {
      const batches = createBatches([], 5);
      expect(batches).toHaveLength(0);
    });

    it('should use default batch size of 5', () => {
      const items = Array.from({ length: 12 }, (_, i) => `item${i}`);
      const batches = createBatches(items);

      expect(batches).toHaveLength(3);
      expect(batches[0]).toHaveLength(5);
      expect(batches[1]).toHaveLength(5);
      expect(batches[2]).toHaveLength(2);
    });
  });

  describe('discoverParameterNames', () => {
    const mockHtml = '<html><body>Test content</body></html>';

    it('should extract parameter names from LLM response', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: {
          parameter_names: ['db_url', 'table_name', 'timeout'],
        },
      });

      const names = await discoverParameterNames(mockHtml, 'dialog');

      expect(names).toEqual(['db_url', 'table_name', 'timeout']);
      expect(extractWithLlmTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          schemaType: 'ParameterNamesDiscoverySchema',
        }),
        expect.anything()
      );
    });

    it('should return empty array if no parameters found', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { parameter_names: [] },
      });

      const names = await discoverParameterNames(mockHtml, 'empty_module');

      expect(names).toEqual([]);
    });

    it('should handle missing parameter_names field', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: {},
      });

      const names = await discoverParameterNames(mockHtml, 'bad_module');

      expect(names).toEqual([]);
    });
  });

  describe('extractParameterBatch', () => {
    const mockHtml = '<html><body>Test content</body></html>';
    const mockParams = ['db_url', 'table_name'];

    it('should extract parameters for batch', async () => {
      const mockExtracted = [
        { name: 'db_url', type: 'string', description: 'Database URL' },
        { name: 'table_name', type: 'string', description: 'Table name' },
      ];

      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { exported_parameters: mockExtracted },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractParameterBatch(
        mockHtml,
        'dialog',
        '3.6',
        'https://example.com',
        mockParams
      );

      expect(result).toEqual(mockExtracted);
    });

    it('should throw on validation failure', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { exported_parameters: [] },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({
        valid: false,
        errors: [{ message: 'Invalid data' }],
      });

      await expect(
        extractParameterBatch(mockHtml, 'dialog', '3.6', 'https://example.com', mockParams)
      ).rejects.toThrow('Batch validation failed');
    });

    it('should include parameter names in prompt context', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { exported_parameters: [] },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      await extractParameterBatch(mockHtml, 'dialog', '3.6', 'https://example.com', mockParams);

      expect(extractWithLlmTool.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          promptContext: expect.objectContaining({
            parameter_names: 'db_url, table_name',
          }),
        }),
        expect.anything()
      );
    });
  });

  describe('extractParametersBatched', () => {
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

    it('should return empty parameters for module with no parameters', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { parameter_names: [] },
      });

      const result = await extractParametersBatched(
        mockHtml,
        '3.6',
        'empty_module',
        'https://example.com',
        mockStateService
      );

      expect(result.success).toBe(true);
      expect(result.data.exported_parameters).toEqual([]);
      expect(result.stats.totalItems).toBe(0);
    });

    it('should use cached discovery results', async () => {
      mockStateService.getModuleSectionState.mockReturnValue({
        status: 'in_progress',
        attempts: 0,
        discoveredItems: ['param1', 'param2'],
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
          exported_parameters: [
            { name: 'param1', type: 'string', description: 'Param 1' },
            { name: 'param2', type: 'string', description: 'Param 2' },
          ],
        },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractParametersBatched(
        mockHtml,
        '3.6',
        'dialog',
        'https://example.com',
        mockStateService
      );

      // Should not call discovery extraction since items are cached
      expect(extractWithLlmTool.execute).toHaveBeenCalledTimes(1);
      expect(result.data.exported_parameters).toHaveLength(2);
    });

    it('should skip completed batches', async () => {
      mockStateService.getModuleSectionState
        .mockReturnValueOnce({
          status: 'in_progress',
          attempts: 0,
          discoveredItems: ['param1', 'param2', 'param3'],
          batches: [
            {
              batchIndex: 0,
              itemNames: ['param1', 'param2'],
              status: 'completed',
              data: [
                { name: 'param1', type: 'string', description: 'Param 1' },
                { name: 'param2', type: 'string', description: 'Param 2' },
              ],
            },
          ],
        })
        .mockReturnValue({
          status: 'in_progress',
          attempts: 0,
          discoveredItems: ['param1', 'param2', 'param3'],
          batches: [
            {
              batchIndex: 0,
              itemNames: ['param1', 'param2'],
              status: 'completed',
              data: [
                { name: 'param1', type: 'string', description: 'Param 1' },
                { name: 'param2', type: 'string', description: 'Param 2' },
              ],
            },
            {
              batchIndex: 1,
              itemNames: ['param3'],
              status: 'pending',
            },
          ],
        });

      mockStateService.getCompletedBatchResults.mockReturnValue([
        {
          batchIndex: 0,
          data: [
            { name: 'param1', type: 'string', description: 'Param 1' },
            { name: 'param2', type: 'string', description: 'Param 2' },
          ],
        },
      ]);

      mockStateService.getBatchProgress.mockReturnValue({
        enabled: true,
        completed: 1,
        total: 2,
        nextBatchIndex: 1,
      });

      // Only param3 needs extraction
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: {
          exported_parameters: [{ name: 'param3', type: 'string', description: 'Param 3' }],
        },
      });
      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractParametersBatched(
        mockHtml,
        '3.6',
        'dialog',
        'https://example.com',
        mockStateService,
        2 // batch size of 2
      );

      // Should have all 3 params (2 cached + 1 new)
      expect(result.data.exported_parameters).toHaveLength(3);
      expect(result.stats.cachedBatches).toBe(1);
    });

    it('should continue on batch failure', async () => {
      (extractWithLlmTool.execute as jest.Mock)
        // Discovery
        .mockResolvedValueOnce({
          data: { parameter_names: ['param1', 'param2', 'param3'] },
        })
        // First batch fails
        .mockRejectedValueOnce(new Error('LLM timeout'))
        // Second batch succeeds
        .mockResolvedValueOnce({
          data: {
            exported_parameters: [{ name: 'param3', type: 'string', description: 'Param 3' }],
          },
        });

      (validateSchemaTool.execute as jest.Mock).mockResolvedValue({ valid: true });

      const result = await extractParametersBatched(
        mockHtml,
        '3.6',
        'dialog',
        'https://example.com',
        mockStateService,
        2 // batch size of 2
      );

      expect(result.stats.failedBatches).toBe(1);
      expect(result.stats.completedBatches).toBe(1);
      // Partial success - some parameters extracted
      expect(result.data.exported_parameters).toHaveLength(1);
    });
  });

  describe('shouldUseBatchedExtraction', () => {
    const mockHtml = '<html><body>Test content</body></html>';

    it('should return true when parameter count exceeds threshold', async () => {
      const manyParams = Array.from({ length: 15 }, (_, i) => `param${i}`);
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { parameter_names: manyParams },
      });

      const result = await shouldUseBatchedExtraction(mockHtml, 'dialog', 10);

      expect(result.useBatched).toBe(true);
      expect(result.estimatedCount).toBe(15);
    });

    it('should return false when parameter count is below threshold', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockResolvedValue({
        data: { parameter_names: ['param1', 'param2', 'param3'] },
      });

      const result = await shouldUseBatchedExtraction(mockHtml, 'small_module', 10);

      expect(result.useBatched).toBe(false);
      expect(result.estimatedCount).toBe(3);
    });

    it('should default to batched on discovery failure', async () => {
      (extractWithLlmTool.execute as jest.Mock).mockRejectedValue(new Error('Discovery failed'));

      const result = await shouldUseBatchedExtraction(mockHtml, 'unknown_module', 10);

      expect(result.useBatched).toBe(true);
      expect(result.estimatedCount).toBe(-1);
    });
  });
});
