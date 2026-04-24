// Load environment variables FIRST (must be before any service imports)
import 'dotenv/config';

import { Command } from 'commander';
import ora from 'ora';
import chalk from 'chalk';
import * as fs from 'fs/promises';
import * as path from 'path';
import { fileService, llmProvider, stateService } from './services/index.js';
import { APP_CONFIG } from './config/app.config.js';
import { discoverUrlsWorkflow } from './workflows/discovery/discover-urls.workflow.js';
import { extractModuleWorkflow } from './workflows/modules/extract-module.workflow.js';
import { consolidateMcpWorkflow } from './workflows/output/consolidate-mcp.workflow.js';
import * as coreWorkflows from './workflows/core/core-workflows.js';
import * as guideWorkflows from './workflows/guides/guide-workflows.js';
import type { CollectionState } from './schemas/collection-state.schema.js';
import type { LLMProviderType } from './services/llm.service.js';

const program = new Command();

type CollectOptions = {
  version: string;
  fresh?: boolean;
  provider?: LLMProviderType;
  output?: string;
};

type StatusOptions = {
  version: string;
};

type RetryOptions = {
  version: string;
};

type ListOptions = Record<string, never>;

type CollectModuleOptions = {
  version: string;
  module: string;
  provider?: LLMProviderType;
};

type ModuleItem = CollectionState['phases']['modules']['items'][string];

/**
 * @description Converts module items into typed entries so the compiler stops guessing.
 * The runtime already knew the shape; this just tells TypeScript to stop being dramatic.
 * @param {CollectionState['phases']['modules']['items']} items - The module map from state.
 * @returns {Array<[string, ModuleItem]>} Typed module entries for safe iteration.
 */
function getModuleEntries(
  items: CollectionState['phases']['modules']['items'],
): Array<[string, ModuleItem]> {
  return Object.entries(items) as Array<[string, ModuleItem]>;
}

/**
 * @description Validates MAJOR.MINOR version format.
 * Because "3.6.1" is not invited to this party.
 * @param {string} version - Version string to validate.
 * @returns {void} Throws on invalid input.
 */
function assertValidVersion(version: string): void {
  if (!/^\d+\.\d+$/.test(version)) {
    throw new Error(`Invalid version format "${version}". Expected MAJOR.MINOR (e.g., "3.6").`);
  }
}

/**
 * @description Applies CLI overrides for provider and output directory.
 * @param {CollectOptions} options - CLI options containing overrides.
 * @returns {void} Updates runtime configuration.
 */
function applyCliOverrides(options: CollectOptions): void {
  if (options.provider) {
    llmProvider.setProvider(options.provider);
  }

  if (options.output) {
    APP_CONFIG.outputDir = options.output;
    fileService.setOutputDir(path.join(options.output, 'processed'));
  }
}

/**
 * @description Builds a module documentation URL from version + module name.
 * @param {string} version - OpenSIPS version (MAJOR.MINOR).
 * @param {string} moduleName - Module identifier (e.g., "dialog").
 * @returns {string} Full documentation URL.
 */
function buildModuleUrl(version: string, moduleName: string): string {
  return `https://opensips.org/html/docs/modules/${version}.x/${moduleName}.html`;
}

/**
 * @description Builds a core documentation URL based on doc type.
 * @param {string} docType - Core doc type key.
 * @param {string} version - OpenSIPS version (MAJOR.MINOR).
 * @returns {string} Full documentation URL.
 */
function buildCoreUrl(docType: string, version: string): string {
  const versionDash = version.replace('.', '-');
  const base = 'https://www.opensips.org/Documentation';
  const map: Record<string, string> = {
    core_variable: `Script-CoreVar-${versionDash}`,
    core_function: `Script-CoreFunctions-${versionDash}`,
    core_parameter: `Script-CoreParameters-${versionDash}`,
    operator: `Script-Operators-${versionDash}`,
    statement: `Script-Statements-${versionDash}`,
    route_type: `Script-Routes-${versionDash}`,
    flag: `Script-Flags-${versionDash}`,
    transformation: `Script-Tran-${versionDash}`,
    async_statement: `Script-Async-${versionDash}`,
    mi_command: `Interface-CoreMI-${versionDash}`,
    event: `Interface-CoreEvents-${versionDash}`,
    statistic: `Interface-CoreStatistics-${versionDash}`,
  };

  if (!map[docType]) {
    throw new Error(`Unknown core doc type: ${docType}`);
  }

  return `${base}/${map[docType]}`;
}

/**
 * @description Builds a guide documentation URL based on guide type.
 * @param {string} docType - Guide doc type key.
 * @param {string} version - OpenSIPS version (MAJOR.MINOR).
 * @returns {string} Full documentation URL.
 */
function buildGuideUrl(docType: string, version: string): string {
  const versionDash = version.replace('.', '-');
  const base = 'https://www.opensips.org/Documentation';
  const map: Record<string, string> = {
    installation_guide: `Install-CompileAndInstall-${versionDash}`,
    configuration_guide: `Configure-File-${versionDash}`,
    syntax_guide: `Script-Syntax-${versionDash}`,
  };

  if (!map[docType]) {
    throw new Error(`Unknown guide doc type: ${docType}`);
  }

  return `${base}/${map[docType]}`;
}

/**
 * @description Handles the main collection flow, from discovery to consolidation.
 * Think of it as the marathon runner of the CLI: slow, steady, and allergic to shortcuts.
 * @param {CollectOptions} options - CLI options for the collection run.
 * @returns {Promise<void>} Resolves when the run completes or throws when it faceplants.
 */
async function handleCollect(options: CollectOptions): Promise<void> {
  const spinner = ora('Initializing...').start();
  
  try {
    assertValidVersion(options.version);
    applyCliOverrides(options);
    await stateService.init(options.version);
    
    // 1. Discovery
    spinner.text = 'Running Discovery Phase...';
    const state = stateService.getState();
    
    if (state.phases.discovery.status !== 'completed' || options.fresh) {
      const run = await discoverUrlsWorkflow.createRun();
      await run.start({ inputData: { version: options.version } });
      spinner.succeed('Discovery Completed');
    } else {
      spinner.info('Discovery already completed, skipping.');
    }

    // 2. Core Extraction
    spinner.start('Extracting Core Documentation...');
    const coreEntries: Array<{ workflow: { createRun: () => Promise<any> }; docType: string }> = [
      { workflow: coreWorkflows.extractCoreVariablesWorkflow, docType: 'core_variable' },
      { workflow: coreWorkflows.extractCoreFunctionsWorkflow, docType: 'core_function' },
      { workflow: coreWorkflows.extractCoreParametersWorkflow, docType: 'core_parameter' },
      { workflow: coreWorkflows.extractOperatorsWorkflow, docType: 'operator' },
      { workflow: coreWorkflows.extractStatementsWorkflow, docType: 'statement' },
      { workflow: coreWorkflows.extractRoutesWorkflow, docType: 'route_type' },
      { workflow: coreWorkflows.extractFlagsWorkflow, docType: 'flag' },
      { workflow: coreWorkflows.extractTransformationsWorkflow, docType: 'transformation' },
      { workflow: coreWorkflows.extractAsyncWorkflow, docType: 'async_statement' },
      { workflow: coreWorkflows.extractMICommandsWorkflow, docType: 'mi_command' },
      { workflow: coreWorkflows.extractEventsWorkflow, docType: 'event' },
      { workflow: coreWorkflows.extractStatisticsWorkflow, docType: 'statistic' },
    ];

    const coreRuns = coreEntries.map(async ({ workflow, docType }) => {
      if (!options.fresh && stateService.isItemCompleted('core', docType)) {
        console.info(`[core:${docType}] skipped (already completed)`);
        return null;
      }

      const url = buildCoreUrl(docType, options.version);
      const run = await workflow.createRun();
      console.info(`[core:${docType}] run:start`, { url });
      try {
        const result = await run.start({ inputData: { version: options.version, url } });
        console.info(`[core:${docType}] run:done`);
        return result;
      } catch (error) {
        console.error(`[core:${docType}] run:failed`, error);
        throw error;
      }
    });
    await Promise.all(coreRuns);
    spinner.succeed('Core Extraction Completed');

    // 3. Module Extraction
    spinner.start('Extracting Modules...');
    const modules = getModuleEntries(state.phases.modules.items);
    for (const [name, item] of modules) {
      if (item.status === 'completed' && !options.fresh) continue;
      
      spinner.text = `Extracting module: ${name}`;
      // We'd look up the URL from the discovery result
      const modRun = await extractModuleWorkflow.createRun();
      const moduleUrl = buildModuleUrl(options.version, name);
      await modRun.start({ 
        inputData: { version: options.version, moduleName: name, url: moduleUrl } 
      });
    }
    spinner.succeed('Module Extraction Completed');

    // 4. Guides
    spinner.start('Extracting Guides...');
    const guideEntries: Array<{ workflow: { createRun: () => Promise<any> }; docType: string }> = [
      { workflow: guideWorkflows.extractInstallGuideWorkflow, docType: 'installation_guide' },
      { workflow: guideWorkflows.extractConfigGuideWorkflow, docType: 'configuration_guide' },
      { workflow: guideWorkflows.extractSyntaxGuideWorkflow, docType: 'syntax_guide' },
    ];

    const guideRuns = guideEntries.map(async ({ workflow, docType }) => {
      if (!options.fresh && stateService.isItemCompleted('guides', docType)) {
        return null;
      }

      const url = buildGuideUrl(docType, options.version);
      const run = await workflow.createRun();
      return run.start({ inputData: { version: options.version, url } });
    });
    await Promise.all(guideRuns);
    spinner.succeed('Guide Extraction Completed');

    // 5. Output
    spinner.start('Consolidating Output...');
    const outRun = await consolidateMcpWorkflow.createRun();
    await outRun.start({ inputData: { version: options.version } });
    spinner.succeed('Collection Finished Successfully');

  } catch (error) {
    spinner.fail('Collection Failed');
    console.error(error);
    process.exit(1);
  }
}

/**
 * @description Prints the current collection status without mutating anything.
 * It's the calm status report before the next storm of LLM tokens.
 * @param {StatusOptions} options - CLI options for the status check.
 * @returns {Promise<void>} Resolves after printing status details.
 */
async function handleStatus(options: StatusOptions): Promise<void> {
  assertValidVersion(options.version);
  await stateService.init(options.version);
  const state = stateService.getState();
  
  console.log(chalk.bold(`\nStatus for OpenSIPS ${options.version}`));
  console.log(`Overall: ${state.status}`);
  console.log(`Discovery: ${state.phases.discovery.status}`);
  console.log(`Modules: ${state.phases.modules.completed}/${state.phases.modules.total}`);
  console.log(`Core: ${Object.keys(state.phases.core.items).length}`);
  console.log(`Guides: ${Object.keys(state.phases.guides.items).length}`);

  if (state.errors.length > 0) {
    console.log(chalk.yellow('\nRecent Errors:'));
    state.errors.slice(-5).forEach((entry) => {
      console.log(`- [${entry.phase}] ${entry.item}: ${entry.error}`);
    });
  }
}

/**
 * @description Resets failed items and re-runs the collect flow.
 * @param {RetryOptions} options - CLI options for retry.
 * @returns {Promise<void>} Resolves when retry run completes.
 */
async function handleRetry(options: RetryOptions): Promise<void> {
  assertValidVersion(options.version);
  await stateService.init(options.version);
  await stateService.resetFailedItems();
  await handleCollect({ version: options.version });
}

/**
 * @description Lists all versions tracked in the state directory.
 * @returns {Promise<void>} Resolves after printing version list.
 */
async function handleList(): Promise<void> {
  const stateDir = APP_CONFIG.stateDir;
  const files = await fs.readdir(stateDir).catch(() => []);
  const versions = files
    .filter((file) => file.endsWith('-state.json'))
    .map((file) => file.replace('-state.json', ''))
    .sort();

  console.log(chalk.bold('\nKnown Versions'));
  if (versions.length === 0) {
    console.log('No versions found.');
    return;
  }

  versions.forEach((version) => console.log(`- ${version}`));
}

/**
 * @description Collects a single module using the module workflow.
 * @param {CollectModuleOptions} options - CLI options with version + module name.
 * @returns {Promise<void>} Resolves when the module extraction finishes.
 */
async function handleCollectModule(options: CollectModuleOptions): Promise<void> {
  assertValidVersion(options.version);

  // Apply provider override if specified
  if (options.provider) {
    llmProvider.setProvider(options.provider);
  }

  const spinner = ora(`Collecting module ${options.module} (section-based)...`).start();
  try {
    await stateService.init(options.version);
    const url = buildModuleUrl(options.version, options.module);
    const run = await extractModuleWorkflow.createRun();
    await run.start({
      inputData: {
        version: options.version,
        moduleName: options.module,
        url,
      },
    });
    spinner.succeed(`Module ${options.module} collected`);
  } catch (error) {
    spinner.fail(`Module ${options.module} failed`);
    console.error(error);
    process.exit(1);
  }
}

program
  .name('opensips-docs-collector')
  .description('Collects OpenSIPS documentation and converts it to JSON')
  .version('1.0.0');

// COLLECT COMMAND
program
  .command('collect')
  .description('Start or resume documentation collection')
  .requiredOption('-v, --version <version>', 'OpenSIPS version (e.g. 3.6)')
  .option('-f, --fresh', 'Start fresh (ignore existing state)')
  .option('-p, --provider <provider>', 'Override LLM provider (google, openai, anthropic)')
  .option('-o, --output <path>', 'Output directory (default: ./data)')
  .action(handleCollect);

// STATUS COMMAND
program
  .command('status')
  .description('Show collection status')
  .requiredOption('-v, --version <version>', 'OpenSIPS version')
  .action(handleStatus);

// RETRY COMMAND
program
  .command('retry')
  .description('Retry failed items for a version')
  .requiredOption('-v, --version <version>', 'OpenSIPS version')
  .action(handleRetry);

// LIST COMMAND
program
  .command('list')
  .description('List all collected or in-progress versions')
  .action(handleList);

// COLLECT-MODULE COMMAND
program
  .command('collect-module')
  .description('Collect a single module (dev utility)')
  .requiredOption('-v, --version <version>', 'OpenSIPS version')
  .requiredOption('-m, --module <name>', 'Module name (e.g., dialog)')
  .option('-p, --provider <provider>', 'Override LLM provider (google, openai, anthropic)')
  .action(handleCollectModule);

program.parse();
