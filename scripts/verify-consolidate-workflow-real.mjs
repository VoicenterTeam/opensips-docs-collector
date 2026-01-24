import * as fs from 'fs/promises';
import { consolidateMcpWorkflow } from '../dist/workflows/output/consolidate-mcp.workflow.js';

const run = await consolidateMcpWorkflow.createRun();
await run.start({ inputData: { version: '3.6' } });

const filePath = 'data/processed/3.6/opensips-3.6-complete.json';
await fs.stat(filePath);

console.log(JSON.stringify({ filePath }));
