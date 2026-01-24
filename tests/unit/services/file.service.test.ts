import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { z } from 'zod';
import { FileService } from '../../../src/services/file.service.js';

const TestSchema = z.object({
  name: z.string(),
});

let tempRootDir = '';

/**
 * @description Creates a temporary directory for test output.
 * @returns {Promise<void>} Resolves when the directory is ready.
 */
async function setupTempDir(): Promise<void> {
  tempRootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'opensips-collector-'));
}

/**
 * @description Removes the temporary directory after tests complete.
 * @returns {Promise<void>} Resolves when cleanup is done.
 */
async function cleanupTempDir(): Promise<void> {
  if (tempRootDir) {
    await fs.rm(tempRootDir, { recursive: true, force: true });
  }
}

/**
 * @description Tests FileService write path behavior.
 * @returns {Promise<void>} Resolves when assertions finish.
 */
async function shouldWriteDocumentJsonToExpectedPath(): Promise<void> {
  const outputDir = path.join(tempRootDir, 'data', 'processed');
  const fileService = new FileService(outputDir);
  const payload = { name: 'Dialog' };

  const filePath = await fileService.writeDocumentJson(
    '3.6',
    'modules',
    'dialog',
    payload,
    TestSchema,
  );

  const expectedPath = path.join(outputDir, '3.6', 'modules', 'dialog.json');
  expect(filePath).toBe(expectedPath);

  const content = await fs.readFile(expectedPath, 'utf-8');
  expect(JSON.parse(content)).toEqual(payload);
}

/**
 * @description Registers the FileService test suite.
 * @returns {void} This is a Jest hook wrapper, not a lifestyle choice.
 */
function registerFileServiceSuite(): void {
  beforeAll(setupTempDir);
  afterAll(cleanupTempDir);

  it('should write JSON to the expected path', shouldWriteDocumentJsonToExpectedPath);
}

describe('FileService', registerFileServiceSuite);
