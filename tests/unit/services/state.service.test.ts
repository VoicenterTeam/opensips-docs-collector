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
});
