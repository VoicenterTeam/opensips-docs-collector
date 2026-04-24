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

  // ============================================================================
  // Section-Level State Management (for module section extraction)
  // ============================================================================

  /**
   * @description Initializes section tracking for a module.
   * Call this before starting section-based extraction.
   * @param {string} moduleName - The module name to initialize sections for.
   * @param {string[]} sectionNames - Array of section names to track.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async initModuleSections(moduleName: string, sectionNames: string[]): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module) {
      throw new Error(`Module ${moduleName} not found in state`);
    }

    if (!module.sections) {
      module.sections = {};
    }

    for (const sectionName of sectionNames) {
      if (!module.sections[sectionName]) {
        module.sections[sectionName] = {
          status: 'pending',
          attempts: 0,
        };
      }
    }

    await this.save();
  }

  /**
   * @description Marks a specific section of a module as completed.
   * The module itself remains in_progress until all sections are done.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name (e.g., 'overview', 'parameters').
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markSectionCompleted(moduleName: string, sectionName: string): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module) {
      throw new Error(`Module ${moduleName} not found in state`);
    }

    if (!module.sections) {
      module.sections = {};
    }

    module.sections[sectionName] = {
      status: 'completed',
      attempts: (module.sections[sectionName]?.attempts ?? 0) + 1,
      lastAttempt: new Date().toISOString(),
    };

    // Update module status to in_progress if it was pending
    if (module.status === 'pending') {
      module.status = 'in_progress';
    }

    await this.save();
  }

  /**
   * @description Marks a specific section of a module as failed.
   * Records the error message for debugging.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @param {string} error - Error message describing the failure.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markSectionFailed(moduleName: string, sectionName: string, error: string): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module) {
      throw new Error(`Module ${moduleName} not found in state`);
    }

    if (!module.sections) {
      module.sections = {};
    }

    const existingSection = module.sections[sectionName];
    module.sections[sectionName] = {
      status: 'failed',
      error,
      attempts: (existingSection?.attempts ?? 0) + 1,
      lastAttempt: new Date().toISOString(),
    };

    // Log error to global errors array
    this.state.errors.push({
      phase: 'modules',
      item: `${moduleName}:${sectionName}`,
      error,
      timestamp: new Date().toISOString(),
      retryCount: existingSection?.attempts ?? 0,
    });

    await this.save();
  }

  /**
   * @description Checks whether a specific section of a module is completed.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @returns {boolean} True if the section is completed.
   */
  isSectionCompleted(moduleName: string, sectionName: string): boolean {
    if (!this.state) throw new Error('StateService not initialized');

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections) return false;

    return module.sections[sectionName]?.status === 'completed';
  }

  /**
   * @description Returns the status of all sections for a module.
   * Useful for checking progress and identifying failed sections.
   * @param {string} moduleName - The module name.
   * @returns {Record<string, { status: string; error?: string; attempts: number }>} Section statuses.
   */
  getModuleSectionsStatus(moduleName: string): Record<string, { status: string; error?: string; attempts: number }> {
    if (!this.state) throw new Error('StateService not initialized');

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections) return {};

    return module.sections;
  }

  /**
   * @description Checks if all sections of a module are completed.
   * @param {string} moduleName - The module name.
   * @param {string[]} requiredSections - Array of section names that must be completed.
   * @returns {boolean} True if all required sections are completed.
   */
  areAllSectionsCompleted(moduleName: string, requiredSections: string[]): boolean {
    if (!this.state) throw new Error('StateService not initialized');

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections) return false;

    return requiredSections.every(
      (section) => module.sections?.[section]?.status === 'completed'
    );
  }

  /**
   * @description Resets failed sections for a module back to pending.
   * Allows re-extraction of only the failed sections.
   * @param {string} moduleName - The module name.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async resetFailedSections(moduleName: string): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections) return;

    for (const sectionName of Object.keys(module.sections)) {
      const section = module.sections[sectionName];
      if (section.status === 'failed') {
        section.status = 'pending';
        delete section.error;
      }
    }

    await this.save();
  }

  // ============================================================================
  // Batched Extraction State Management
  // ============================================================================

  /**
   * @description Retrieves the full state of a specific section for a module.
   * Includes batch tracking, discovered items, and completion status.
   * Like peeking inside a progress bar, but with more JSON.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name (e.g., 'parameters').
   * @returns {SectionStatus | null} The section state, or null if not found.
   */
  getModuleSectionState(moduleName: string, sectionName: string): import('../schemas/collection-state.schema.js').SectionStatus | null {
    if (!this.state) throw new Error('StateService not initialized');

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections) return null;

    return module.sections[sectionName] ?? null;
  }

  /**
   * @description Stores the discovered item names for batched extraction.
   * This is phase 1 of the batched extraction process.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name (e.g., 'parameters').
   * @param {string[]} itemNames - Array of discovered item names.
   * @param {number} batchSize - Number of items per batch (default: 5).
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async updateSectionDiscovery(
    moduleName: string,
    sectionName: string,
    itemNames: string[],
    batchSize: number = 5
  ): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module) {
      throw new Error(`Module ${moduleName} not found in state`);
    }

    if (!module.sections) {
      module.sections = {};
    }

    if (!module.sections[sectionName]) {
      module.sections[sectionName] = {
        status: 'pending',
        attempts: 0,
      };
    }

    const section = module.sections[sectionName];
    section.discoveredItems = itemNames;
    section.batchSize = batchSize;
    section.useBatchedExtraction = true;

    // Initialize batches based on discovered items
    const batches: Array<{
      batchIndex: number;
      itemNames: string[];
      status: 'pending' | 'in_progress' | 'completed' | 'failed';
      data?: unknown;
      error?: string;
      completedAt?: string;
    }> = [];

    for (let i = 0; i < itemNames.length; i += batchSize) {
      batches.push({
        batchIndex: batches.length,
        itemNames: itemNames.slice(i, i + batchSize),
        status: 'pending',
      });
    }

    section.batches = batches;
    section.status = 'in_progress';

    await this.save();
  }

  /**
   * @description Updates the result of a completed batch extraction.
   * Stores the extracted data and marks the batch as completed.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @param {number} batchIndex - Zero-based index of the batch.
   * @param {unknown} data - The extracted data for this batch.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async updateBatchResult(
    moduleName: string,
    sectionName: string,
    batchIndex: number,
    data: unknown
  ): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections?.[sectionName]?.batches) {
      throw new Error(`Batches not initialized for ${moduleName}:${sectionName}`);
    }

    const batch = module.sections[sectionName].batches?.[batchIndex];
    if (!batch) {
      throw new Error(`Batch ${batchIndex} not found for ${moduleName}:${sectionName}`);
    }

    batch.status = 'completed';
    batch.data = data;
    batch.completedAt = new Date().toISOString();

    // Check if all batches are completed
    const allCompleted = module.sections[sectionName].batches?.every(
      (b) => b.status === 'completed'
    );

    if (allCompleted) {
      module.sections[sectionName].status = 'completed';
      module.sections[sectionName].lastAttempt = new Date().toISOString();
    }

    await this.save();
  }

  /**
   * @description Marks a batch as failed with an error message.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @param {number} batchIndex - Zero-based index of the batch.
   * @param {string} error - Error message describing the failure.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markBatchFailed(
    moduleName: string,
    sectionName: string,
    batchIndex: number,
    error: string
  ): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections?.[sectionName]?.batches) {
      throw new Error(`Batches not initialized for ${moduleName}:${sectionName}`);
    }

    const batch = module.sections[sectionName].batches?.[batchIndex];
    if (!batch) {
      throw new Error(`Batch ${batchIndex} not found for ${moduleName}:${sectionName}`);
    }

    batch.status = 'failed';
    batch.error = error;

    // Log error to global errors array
    this.state.errors.push({
      phase: 'modules',
      item: `${moduleName}:${sectionName}:batch${batchIndex}`,
      error,
      timestamp: new Date().toISOString(),
      retryCount: 0,
    });

    await this.save();
  }

  /**
   * @description Marks a batch as in_progress before extraction.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @param {number} batchIndex - Zero-based index of the batch.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async markBatchInProgress(
    moduleName: string,
    sectionName: string,
    batchIndex: number
  ): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections?.[sectionName]?.batches) {
      throw new Error(`Batches not initialized for ${moduleName}:${sectionName}`);
    }

    const batch = module.sections[sectionName].batches?.[batchIndex];
    if (!batch) {
      throw new Error(`Batch ${batchIndex} not found for ${moduleName}:${sectionName}`);
    }

    batch.status = 'in_progress';

    await this.save();
  }

  /**
   * @description Retrieves all cached batch results for a section.
   * Used to merge completed batches into the final result.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @returns {Array<{ batchIndex: number; data: unknown }>} Array of completed batch data.
   */
  getCompletedBatchResults(
    moduleName: string,
    sectionName: string
  ): Array<{ batchIndex: number; data: unknown }> {
    if (!this.state) throw new Error('StateService not initialized');

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections?.[sectionName]?.batches) {
      return [];
    }

    return module.sections[sectionName].batches
      ?.filter((b) => b.status === 'completed' && b.data !== undefined)
      .map((b) => ({ batchIndex: b.batchIndex, data: b.data })) ?? [];
  }

  /**
   * @description Checks if batched extraction is enabled and in progress for a section.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @returns {{ enabled: boolean; completed: number; total: number; nextBatchIndex: number }} Batch progress info.
   */
  getBatchProgress(
    moduleName: string,
    sectionName: string
  ): { enabled: boolean; completed: number; total: number; nextBatchIndex: number } {
    if (!this.state) throw new Error('StateService not initialized');

    const module = this.state.phases.modules.items[moduleName];
    const section = module?.sections?.[sectionName];

    if (!section?.useBatchedExtraction || !section.batches) {
      return { enabled: false, completed: 0, total: 0, nextBatchIndex: -1 };
    }

    const completed = section.batches.filter((b) => b.status === 'completed').length;
    const total = section.batches.length;
    const nextBatch = section.batches.find((b) => b.status !== 'completed');
    const nextBatchIndex = nextBatch?.batchIndex ?? -1;

    return { enabled: true, completed, total, nextBatchIndex };
  }

  /**
   * @description Resets failed batches for a section back to pending.
   * Allows re-extraction of only the failed batches.
   * @param {string} moduleName - The module name.
   * @param {string} sectionName - The section name.
   * @returns {Promise<void>} Resolves after saving the update.
   */
  async resetFailedBatches(moduleName: string, sectionName: string): Promise<void> {
    if (!this.state) return;

    const module = this.state.phases.modules.items[moduleName];
    if (!module?.sections?.[sectionName]?.batches) return;

    for (const batch of module.sections[sectionName].batches!) {
      if (batch.status === 'failed') {
        batch.status = 'pending';
        delete batch.error;
        delete batch.data;
      }
    }

    // Also reset section status if it was failed
    if (module.sections[sectionName].status === 'failed') {
      module.sections[sectionName].status = 'in_progress';
      delete module.sections[sectionName].error;
    }

    await this.save();
  }

  /**
   * @description Produces a structured per-phase status snapshot used by the
   * CLI to print a pre-flight summary and by the `status` command.
   * @returns {StatusSummary} Counts per status, names of not-completed items, and stuck sections.
   * @throws {Error} If called before initialization.
   */
  getStatusSummary(): StatusSummary {
    if (!this.state) throw new Error('StateService not initialized');
    const state = this.state;

    const countPhase = (
      items: Record<string, { status: string }>,
    ): PhaseSummary => {
      const summary: PhaseSummary = {
        total: 0,
        completed: 0,
        inProgress: 0,
        failed: 0,
        pending: 0,
        notCompleted: [],
      };
      for (const [key, item] of Object.entries(items)) {
        summary.total += 1;
        if (item.status === 'completed') {
          summary.completed += 1;
        } else if (item.status === 'in_progress') {
          summary.inProgress += 1;
          summary.notCompleted.push(key);
        } else if (item.status === 'failed') {
          summary.failed += 1;
          summary.notCompleted.push(key);
        } else {
          summary.pending += 1;
          summary.notCompleted.push(key);
        }
      }
      return summary;
    };

    const stuckSections: StuckSection[] = [];
    for (const [moduleName, moduleItem] of Object.entries(state.phases.modules.items)) {
      if (!moduleItem.sections) continue;
      for (const [sectionName, section] of Object.entries(moduleItem.sections)) {
        if (section.status === 'failed' || section.status === 'in_progress') {
          stuckSections.push({
            module: moduleName,
            section: sectionName,
            status: section.status,
            error: section.error,
          });
        }
      }
    }

    return {
      version: state.version,
      overall: state.status,
      discovery: state.phases.discovery.status,
      modules: countPhase(state.phases.modules.items),
      core: countPhase(state.phases.core.items),
      guides: countPhase(state.phases.guides.items),
      stuckSections,
      recentErrors: state.errors.slice(-5).map((entry) => ({
        phase: entry.phase,
        item: entry.item,
        error: entry.error,
      })),
    };
  }
}

/**
 * @description Per-phase counts plus the list of items that still need (re-)processing.
 */
export type PhaseSummary = {
  total: number;
  completed: number;
  inProgress: number;
  failed: number;
  pending: number;
  notCompleted: string[];
};

/**
 * @description A module section that is stuck in failed or in_progress state.
 */
export type StuckSection = {
  module: string;
  section: string;
  status: string;
  error?: string;
};

/**
 * @description Full snapshot returned by StateService.getStatusSummary().
 */
export type StatusSummary = {
  version: string;
  overall: string;
  discovery: string;
  modules: PhaseSummary;
  core: PhaseSummary;
  guides: PhaseSummary;
  stuckSections: StuckSection[];
  recentErrors: Array<{ phase: string; item: string; error: string }>;
};
