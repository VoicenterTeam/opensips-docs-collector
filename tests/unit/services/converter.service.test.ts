import { ConverterService } from '../../../src/services/converter.service.js';

/**
 * @description Validates HTML-to-Markdown conversion with basic content.
 * @returns {void} Assertions cover expected Markdown output.
 */
function shouldConvertHtmlToMarkdown(): void {
  const converter = new ConverterService();
  const html = `
    <html>
      <head><title>Ignore</title></head>
      <body>
        <h1>OpenSIPS</h1>
        <p>Core documentation.</p>
        <script>console.log('nope');</script>
      </body>
    </html>
  `;

  const markdown = converter.convert(html);

  expect(markdown).toContain('# OpenSIPS');
  expect(markdown).toContain('Core documentation.');
  expect(markdown).not.toContain('console.log');
}

/**
 * @description Registers the ConverterService test suite.
 * @returns {void} Hooks are registered for Jest.
 */
function registerConverterServiceSuite(): void {
  it('should convert HTML to Markdown and strip scripts', shouldConvertHtmlToMarkdown);
}

describe('ConverterService', registerConverterServiceSuite);
