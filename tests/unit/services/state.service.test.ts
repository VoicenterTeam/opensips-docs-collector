import { StateService } from '../../../src/services/state.service';
import * as fs from 'fs/promises';

jest.mock('fs/promises');

describe('StateService', () => {
  let service: StateService;

  beforeEach(() => {
    service = new StateService();
    jest.clearAllMocks();
  });

  it('should initialize a new state file if none exists', async () => {
    (fs.readFile as jest.Mock).mockRejectedValue(new Error('ENOENT'));
    
    await service.init('3.6');
    
    expect(fs.writeFile).toHaveBeenCalled();
    const state = service.getState();
    expect(state.version).toBe('3.6');
    expect(state.status).toBe('pending');
  });

  it('should load existing state', async () => {
    const mockState = { version: '3.6', status: 'in_progress' };
    (fs.readFile as jest.Mock).mockResolvedValue(JSON.stringify(mockState));
    
    await service.init('3.6');
    
    expect(service.getState().status).toBe('in_progress');
  });

  describe('Batch Extraction State Management', () => {
    beforeEach(async () => {
      (fs.readFile as jest.Mock).mockRejectedValue(new Error('ENOENT'));
      (fs.writeFile as jest.Mock).mockResolvedValue(undefined);
      (fs.rename as jest.Mock).mockResolvedValue(undefined);
      await service.init('3.6');

      // Initialize a module with sections
      const state = service.getState();
      state.phases.modules.items['dialog'] = {
        status: 'pending',
        attempts: 0,
        sections: {},
      };
    });

    describe('updateSectionDiscovery', () => {
      it('should store discovered items and create batches', async () => {
        const items = ['param1', 'param2', 'param3', 'param4', 'param5', 'param6'];

        await service.updateSectionDiscovery('dialog', 'parameters', items, 2);

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        
        expect(sectionState?.discoveredItems).toEqual(items);
        expect(sectionState?.batchSize).toBe(2);
        expect(sectionState?.useBatchedExtraction).toBe(true);
        expect(sectionState?.batches).toHaveLength(3);
        expect(sectionState?.batches?.[0].itemNames).toEqual(['param1', 'param2']);
        expect(sectionState?.batches?.[1].itemNames).toEqual(['param3', 'param4']);
        expect(sectionState?.batches?.[2].itemNames).toEqual(['param5', 'param6']);
      });

      it('should set section status to in_progress', async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['param1'], 5);

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.status).toBe('in_progress');
      });

      it('should initialize batch statuses to pending', async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1', 'p2', 'p3'], 2);

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.batches?.[0].status).toBe('pending');
        expect(sectionState?.batches?.[1].status).toBe('pending');
      });
    });

    describe('updateBatchResult', () => {
      beforeEach(async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1', 'p2', 'p3'], 2);
      });

      it('should store batch result and mark as completed', async () => {
        const batchData = [
          { name: 'p1', type: 'string', description: 'Param 1' },
          { name: 'p2', type: 'string', description: 'Param 2' },
        ];

        await service.updateBatchResult('dialog', 'parameters', 0, batchData);

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.batches?.[0].status).toBe('completed');
        expect(sectionState?.batches?.[0].data).toEqual(batchData);
        expect(sectionState?.batches?.[0].completedAt).toBeDefined();
      });

      it('should mark section as completed when all batches are done', async () => {
        await service.updateBatchResult('dialog', 'parameters', 0, []);
        await service.updateBatchResult('dialog', 'parameters', 1, []);

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.status).toBe('completed');
      });

      it('should not mark section completed if batches remain', async () => {
        await service.updateBatchResult('dialog', 'parameters', 0, []);

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.status).toBe('in_progress');
      });
    });

    describe('markBatchFailed', () => {
      beforeEach(async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1', 'p2'], 2);
      });

      it('should mark batch as failed with error message', async () => {
        await service.markBatchFailed('dialog', 'parameters', 0, 'LLM timeout');

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.batches?.[0].status).toBe('failed');
        expect(sectionState?.batches?.[0].error).toBe('LLM timeout');
      });

      it('should add error to global errors array', async () => {
        await service.markBatchFailed('dialog', 'parameters', 0, 'LLM timeout');

        const state = service.getState();
        expect(state.errors).toContainEqual(
          expect.objectContaining({
            phase: 'modules',
            item: 'dialog:parameters:batch0',
            error: 'LLM timeout',
          })
        );
      });
    });

    describe('markBatchInProgress', () => {
      beforeEach(async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1', 'p2'], 2);
      });

      it('should mark batch as in_progress', async () => {
        await service.markBatchInProgress('dialog', 'parameters', 0);

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.batches?.[0].status).toBe('in_progress');
      });
    });

    describe('getCompletedBatchResults', () => {
      beforeEach(async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1', 'p2', 'p3'], 1);
      });

      it('should return only completed batches with data', async () => {
        const batch0Data = [{ name: 'p1' }];
        const batch2Data = [{ name: 'p3' }];

        await service.updateBatchResult('dialog', 'parameters', 0, batch0Data);
        await service.markBatchFailed('dialog', 'parameters', 1, 'Failed');
        await service.updateBatchResult('dialog', 'parameters', 2, batch2Data);

        const results = service.getCompletedBatchResults('dialog', 'parameters');

        expect(results).toHaveLength(2);
        expect(results[0]).toEqual({ batchIndex: 0, data: batch0Data });
        expect(results[1]).toEqual({ batchIndex: 2, data: batch2Data });
      });

      it('should return empty array if no batches completed', async () => {
        const results = service.getCompletedBatchResults('dialog', 'parameters');
        expect(results).toEqual([]);
      });
    });

    describe('getBatchProgress', () => {
      it('should return disabled when batched extraction not used', () => {
        const progress = service.getBatchProgress('dialog', 'parameters');

        expect(progress.enabled).toBe(false);
        expect(progress.completed).toBe(0);
        expect(progress.total).toBe(0);
      });

      it('should return correct progress when batched extraction active', async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1', 'p2', 'p3'], 1);
        await service.updateBatchResult('dialog', 'parameters', 0, []);
        await service.updateBatchResult('dialog', 'parameters', 1, []);

        const progress = service.getBatchProgress('dialog', 'parameters');

        expect(progress.enabled).toBe(true);
        expect(progress.completed).toBe(2);
        expect(progress.total).toBe(3);
        expect(progress.nextBatchIndex).toBe(2);
      });

      it('should return -1 for nextBatchIndex when all complete', async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1'], 1);
        await service.updateBatchResult('dialog', 'parameters', 0, []);

        const progress = service.getBatchProgress('dialog', 'parameters');

        expect(progress.nextBatchIndex).toBe(-1);
      });
    });

    describe('resetFailedBatches', () => {
      beforeEach(async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1', 'p2', 'p3'], 1);
        await service.updateBatchResult('dialog', 'parameters', 0, []);
        await service.markBatchFailed('dialog', 'parameters', 1, 'Failed');
        await service.markBatchFailed('dialog', 'parameters', 2, 'Also failed');
      });

      it('should reset failed batches to pending', async () => {
        await service.resetFailedBatches('dialog', 'parameters');

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.batches?.[0].status).toBe('completed'); // Unchanged
        expect(sectionState?.batches?.[1].status).toBe('pending');
        expect(sectionState?.batches?.[2].status).toBe('pending');
      });

      it('should clear error messages from reset batches', async () => {
        await service.resetFailedBatches('dialog', 'parameters');

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.batches?.[1].error).toBeUndefined();
        expect(sectionState?.batches?.[2].error).toBeUndefined();
      });

      it('should clear data from reset batches', async () => {
        await service.resetFailedBatches('dialog', 'parameters');

        const sectionState = service.getModuleSectionState('dialog', 'parameters');
        expect(sectionState?.batches?.[1].data).toBeUndefined();
      });
    });

    describe('getModuleSectionState', () => {
      it('should return null for non-existent section', () => {
        const state = service.getModuleSectionState('dialog', 'nonexistent');
        expect(state).toBeNull();
      });

      it('should return section state when exists', async () => {
        await service.updateSectionDiscovery('dialog', 'parameters', ['p1'], 5);

        const state = service.getModuleSectionState('dialog', 'parameters');
        expect(state).not.toBeNull();
        expect(state?.discoveredItems).toEqual(['p1']);
      });
    });
  });
});
