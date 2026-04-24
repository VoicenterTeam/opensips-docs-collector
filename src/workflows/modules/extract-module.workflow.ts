/**
 * Module Extraction Workflow
 * 
 * This file now exports the orchestrator workflow as the default.
 * The section-based extraction approach splits the module into 8 sections
 * to avoid LLM timeouts on large modules.
 * 
 * For large sections (parameters, functions), batched extraction is used
 * to process items in groups of 5 for better quality and resumability.
 * 
 * @see extract-module-orchestrator.workflow.ts for implementation details
 * @see module-sections.workflow.ts for individual section workflows
 * @see batched-parameters.workflow.ts for batched parameter extraction
 * @see batched-section.factory.ts for reusable batched extraction factory
 */

// Re-export the orchestrator as the main workflow
export { extractModuleOrchestratorWorkflow } from './extract-module-orchestrator.workflow.js';
export { extractModuleOrchestratorWorkflow as extractModuleWorkflow } from './extract-module-orchestrator.workflow.js';

// Re-export section workflows for direct access if needed
export * from './module-sections.workflow.js';
export * from './module-section.factory.js';

// Re-export batched extraction modules
export * from './batched-parameters.workflow.js';
export * from './batched-functions.workflow.js';
export * from './batched-section.factory.js';
