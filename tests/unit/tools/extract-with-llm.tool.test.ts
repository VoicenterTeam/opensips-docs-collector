import { extractWithLlmTool } from '../../../src/tools/extract-with-llm.tool.js';
import { extractDocument } from '../../../src/agents/doc-extractor.agent.js';
import { converterService } from '../../../src/services/index.js';

jest.mock('../../../src/agents/doc-extractor.agent.js', () => ({
  extractDocument: jest.fn(),
}));

jest.mock('../../../src/services/index.js', () => ({
  converterService: {
    convert: jest.fn(),
  },
}));

const mockedExtractDocument = extractDocument as unknown as jest.Mock;
const mockedConverterService = converterService as unknown as { convert: jest.Mock };

/**
 * @description Resets mocks before each test to keep assertions honest.
 * @returns {void} Clears mock state.
 */
function resetMocks(): void {
  mockedExtractDocument.mockReset();
  mockedConverterService.convert.mockReset();
}

/**
 * @description Ensures extractWithLlmTool wires prompt and markdown correctly.
 * @returns {Promise<void>} Resolves after assertions pass.
 */
async function shouldCallExtractorWithPromptAndMarkdown(): Promise<void> {
  mockedConverterService.convert.mockReturnValue('# Markdown');
  mockedExtractDocument.mockResolvedValue({ ok: true });

  const result = await extractWithLlmTool.execute(
    {
      html: '<h1>Test</h1>',
      schemaType: 'module',
      promptTemplate: 'PROMPT {content_markdown}',
      promptContext: { version: '3.6' },
      systemPrompt: 'SYSTEM',
    },
    {},
  );

  expect(mockedConverterService.convert).toHaveBeenCalledWith('<h1>Test</h1>');
  expect(mockedExtractDocument).toHaveBeenCalledWith(
    'PROMPT # Markdown',
    'module',
    undefined,
    'SYSTEM',
  );
  expect(result).toEqual({ data: { ok: true } });
}

/**
 * @description Registers the extract-with-llm tool test suite.
 * @returns {void} Hooks are registered for Jest.
 */
function registerExtractWithLlmSuite(): void {
  beforeEach(resetMocks);

  it('should pass prompt, schema type, and markdown to extractor', shouldCallExtractorWithPromptAndMarkdown);
}

describe('extractWithLlmTool', registerExtractWithLlmSuite);
