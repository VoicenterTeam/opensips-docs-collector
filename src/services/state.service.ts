import * as fs from 'fs/promises';
import * as path from 'path';
import { CollectionState, CollectionStateSchema } from '../schemas/collection-state.schema.js';
import { APP_CONFIG } from '../config/app.config.js';

export class StateService {
  private statePath: string = '';
  private state: CollectionState | null = null;

  /**
   * @description Initializes the state file for a given version, or creates it if it doesn't exist.
   * It's like bootstrapping a mission log, minus the astronaut snacks.
   * @param {string} version - OpenSIPS version string (e.g., "3.6").
   * @returns {Promise<void>} Resolves once state is ready for use.
   */
  async init(version: string): Promise<void> {
    const stateDir = APP_CONFIG.stateDir;
    await fs.mkdir(stateDir, { recursive: true });
    this.statePath = path.join(stateDir, `${version}-state.json`);

    try {
      const content = await fs.readFile(this.statePath, 'utf-8');
      this.state = JSON.parse(content);
    } catch (error) {
      // Create new state if not exists
      this.state = {
        version,
        startedAt: new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
        status: 'pending',
        phases: {
          discovery: { status: 'pending' },
          modules: { status: 'pending', total: 0, completed: 0, failed: 0, items: {} },
          core: { status: 'pending', items: {} },
          guides: { status: 'pending', items: {} },
          enhancement: { status: 'pending' },
          consolidation: { status: 'pending' },
        },
        errors: [],
      };
      await this.save();
    }
  }

  /**
   * @description Persists the in-memory state to disk with an atomic write.
   * Because half-written JSON is how horror stories start.
   * @returns {Promise<void>} Resolves when the state is safely written.
   */
  async save(): Promise<void> {
    if (!this.state) return;
    this.state.lastUpdatedAt = new Date().toISOString();
    
    // Atomic write
    const tempPath = `${this.statePath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(this.state, null, 2));
    await fs.rename(tempPath, this.statePath);
  }

  /**
   * @description Returns the current in-memory state or throws if not initialized.
   * @returns {CollectionState} The current collection state.
   * @throws {Error} If called before initialization.
   */
  getState(): CollectionState {
    if (!this.state) throw new Error('StateService not initialized');
    return this.state;
  }

  /**
   * @description Checks whether a specific item is already completed.
   * Handy for skipping work you've already suffered through once.
   * @param {'modules' | 'core' | 'guides'} phase - The phase where the item lives.
   * @param {string} key - The item key to check.
   * @returns {boolean} True if the item is completed, otherwise false.
   */
  isItemCompleted(phase: 'modules' | 'core' | 'guides', key: string): boolean {
    if (!this.state) throw new Error('StateService not initialized');

    if (phase === 'modules') {
      return this.state.phases.modules.items[key]?.status === 'completed';
    }

    return this.state.phases[phase].items[key]?.status === 'completed';
  }

  /**
   * @description Marks an item as pending (compatibility wrapper).
   * @param {'modules' | 'core' | 'guides'} phase - The phase where the item lives.
   * @param {string} key - The item key to mark.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markPending(phase: 'modules' | 'core' | 'guides', key: string): Promise<void> {
    await this.markItemPending(phase, key);
  }

  /**
   * @description Saves the discovery results and marks the phase completed.
   * @param {unknown} result - Discovery output payload (modules, counts, etc.).
   * @returns {Promise<void>} Resolves after persisting updated state.
   */
  async updateDiscoveryResult(result: unknown): Promise<void> {
    if (!this.state) return;
    const state = this.state;
    state.phases.discovery.status = 'completed';
    state.phases.discovery.completedAt = new Date().toISOString();
    state.phases.discovery.result = result;

    const discoveryResult = result as {
      modules?: string[];
      totalModules?: number;
      totalCoreDocs?: number;
      totalGuides?: number;
    };

    const modules = discoveryResult.modules ?? [];
    if (state.phases.modules.items && Object.keys(state.phases.modules.items).length === 0) {
      modules.forEach((moduleName) => {
        state.phases.modules.items[moduleName] = {
          status: 'pending',
          attempts: 0,
        };
      });
    }

    state.phases.modules.total = discoveryResult.totalModules ?? modules.length;

    const coreDocTypes = [
      'core_variable',
      'core_function',
      'core_parameter',
      'operator',
      'statement',
      'route_type',
      'flag',
      'transformation',
      'async_statement',
      'mi_command',
      'event',
      'statistic',
    ] as const;

    const guideDocTypes = [
      'installation_guide',
      'configuration_guide',
      'syntax_guide',
    ] as const;

    if (Object.keys(state.phases.core.items).length === 0) {
      coreDocTypes.forEach((docType) => {
        state.phases.core.items[docType] = {
          status: 'pending',
          attempts: 0,
        };
      });
    }

    if (Object.keys(state.phases.guides.items).length === 0) {
      guideDocTypes.forEach((docType) => {
        state.phases.guides.items[docType] = {
          status: 'pending',
          attempts: 0,
        };
      });
    }

    await this.save();
  }

  /**
   * @description Marks a specific item as pending for a given phase.
   * @param {'modules' | 'core' | 'guides'} phase - The phase where the item lives.
   * @param {string} key - The item key to mark.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markItemPending(phase: 'modules' | 'core' | 'guides', key: string): Promise<void> {
    if (!this.state) return;
    
    const item = {
      status: 'pending' as const,
      attempts: 0,
    };

    if (phase === 'modules') {
      this.state.phases.modules.items[key] = item;
    } else {
      this.state.phases[phase].items[key] = item;
    }
    
    await this.save();
  }

  /**
   * @description Marks an item as completed (compatibility wrapper).
   * @param {'modules' | 'core' | 'guides'} phase - The phase where the item lives.
   * @param {string} key - The item key to mark.
   * @param {string} filePath - Path to the generated output file.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markCompleted(phase: 'modules' | 'core' | 'guides', key: string, filePath: string): Promise<void> {
    await this.markItemCompleted(phase, key, filePath);
  }

  /**
   * @description Marks a specific item as completed and stores its file path.
   * @param {'modules' | 'core' | 'guides'} phase - The phase where the item lives.
   * @param {string} key - The item key to mark.
   * @param {string} filePath - Path to the generated output file.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markItemCompleted(phase: 'modules' | 'core' | 'guides', key: string, filePath: string): Promise<void> {
    if (!this.state) return;

    if (phase === 'modules') {
      const item = this.state.phases.modules.items[key];
      item.status = 'completed';
      item.filePath = filePath;
      this.state.phases.modules.completed++;
    } else {
      const item = this.state.phases[phase].items[key];
      item.status = 'completed';
      item.filePath = filePath;
    }

    await this.save();
  }

  /**
   * @description Records an error and marks the item as failed if applicable.
   * The logs get a new entry; your sanity stays intact.
   * @param {string} phase - Phase where the error occurred.
   * @param {string} item - Item key associated with the error.
   * @param {string} error - Error message to record.
   * @returns {Promise<void>} Resolves after persisting the error.
   */
  async logError(phase: string, item: string, error: string): Promise<void> {
    if (!this.state) return;

    this.state.errors.push({
      phase,
      item,
      error,
      timestamp: new Date().toISOString(),
      retryCount: 0, // Logic for retry count tracking would go here
    });

    // Mark item as failed
    if (phase === 'modules') {
       if (this.state.phases.modules.items[item]) {
         this.state.phases.modules.items[item].status = 'failed';
         this.state.phases.modules.items[item].error = error;
         this.state.phases.modules.failed++;
       }
    } else if (phase === 'core' || phase === 'guides') {
        // TypeScript safe access
        const p = phase as 'core' | 'guides';
        if (this.state.phases[p].items[item]) {
            this.state.phases[p].items[item].status = 'failed';
            this.state.phases[p].items[item].error = error;
        }
    }

    await this.save();
  }

  /**
   * @description Resets failed items back to pending to allow retry runs.
   * It does not delete errors; it just gives the items another chance.
   * @returns {Promise<void>} Resolves after state is updated.
   */
  async resetFailedItems(): Promise<void> {
    if (!this.state) return;

    const moduleItems = this.state.phases.modules.items;
    const moduleKeys = Object.keys(moduleItems);
    for (const key of moduleKeys) {
      const item = moduleItems[key];
      if (item.status === 'failed') {
        item.status = 'pending';
        delete item.error;
      }
    }

    const coreItems = this.state.phases.core.items;
    const coreKeys = Object.keys(coreItems);
    for (const key of coreKeys) {
      const item = coreItems[key];
      if (item.status === 'failed') {
        item.status = 'pending';
        delete item.error;
      }
    }

    const guideItems = this.state.phases.guides.items;
    const guideKeys = Object.keys(guideItems);
    for (const key of guideKeys) {
      const item = guideItems[key];
      if (item.status === 'failed') {
        item.status = 'pending';
        delete item.error;
      }
    }

    this.state.phases.modules.failed = 0;
    await this.save();
  }
}
