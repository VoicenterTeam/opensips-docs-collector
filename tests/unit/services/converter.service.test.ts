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

describe('ConverterService', () => {
  it('should convert HTML to Markdown and strip scripts', shouldConvertHtmlToMarkdown);

  describe('splitByHeadings', () => {
    it('should split HTML by h2 headings', () => {
      const converter = new ConverterService();
      const html = `
        <html><body>
          <p>Preamble text</p>
          <h2>Exported Parameters</h2>
          <p>Parameter content here</p>
          <h2>Exported Functions</h2>
          <p>Function content here</p>
        </body></html>
      `;

      const sections = converter.splitByHeadings(html);

      expect(sections.has('_preamble')).toBe(true);
      expect(sections.has('exported_parameters')).toBe(true);
      expect(sections.has('exported_functions')).toBe(true);
      expect(sections.get('exported_parameters')).toContain('Parameter content');
      expect(sections.get('exported_functions')).toContain('Function content');
    });

    it('should return _full when no h2 headings exist', () => {
      const converter = new ConverterService();
      const html = '<html><body><h1>Title</h1><p>Content</p></body></html>';

      const sections = converter.splitByHeadings(html);

      expect(sections.has('_full')).toBe(true);
      expect(sections.size).toBe(1);
    });

    it('should normalize heading keys to snake_case', () => {
      const converter = new ConverterService();
      const html = `
        <html><body>
          <h2>1.2 Exported MI Functions</h2>
          <p>MI content</p>
        </body></html>
      `;

      const sections = converter.splitByHeadings(html);

      expect(sections.has('exported_mi_functions')).toBe(true);
    });

    it('should strip layout elements before splitting', () => {
      const converter = new ConverterService();
      const html = `
        <html><body>
          <nav>Navigation</nav>
          <h2>Parameters</h2>
          <p>Param content</p>
          <footer>Footer</footer>
        </body></html>
      `;

      const sections = converter.splitByHeadings(html);

      expect(sections.has('parameters')).toBe(true);
      const paramHtml = sections.get('parameters') ?? '';
      expect(paramHtml).not.toContain('Navigation');
      expect(paramHtml).not.toContain('Footer');
    });

    it('should capture nested content under DocBook-style div.section containers', () => {
      const converter = new ConverterService();
      // Mirrors the OpenSIPS DocBook structure where h2 is buried inside div.titlepage
      // and the actual content (parameters, functions) lives in sibling div.section elements
      const html = `<html><body>
        <div class="section">
          <div class="titlepage"><div><div>
            <h2>Exported Parameters</h2>
          </div></div></div>
          <div class="section"><h3>param1</h3><p>First parameter description</p></div>
          <div class="section"><h3>param2</h3><p>Second parameter description</p></div>
        </div>
        <div class="section">
          <div class="titlepage"><div><div>
            <h2>Exported Functions</h2>
          </div></div></div>
          <div class="section"><h3>func1</h3><p>First function description</p></div>
        </div>
      </body></html>`;

      const sections = converter.splitByHeadings(html);

      expect(sections.has('exported_parameters')).toBe(true);
      expect(sections.has('exported_functions')).toBe(true);
      const paramHtml = sections.get('exported_parameters') ?? '';
      expect(paramHtml).toContain('param1');
      expect(paramHtml).toContain('param2');
      expect(paramHtml).toContain('First parameter description');
      expect(paramHtml).not.toContain('func1');
      const funcHtml = sections.get('exported_functions') ?? '';
      expect(funcHtml).toContain('func1');
      expect(funcHtml).not.toContain('param1');
    });

    it('should still split flat HTML where h2 tags are direct siblings', () => {
      const converter = new ConverterService();
      const html = `<html><body>
        <h2>Section One</h2>
        <p>Content one</p>
        <h2>Section Two</h2>
        <p>Content two</p>
      </body></html>`;

      const sections = converter.splitByHeadings(html);

      expect(sections.has('section_one')).toBe(true);
      expect(sections.has('section_two')).toBe(true);
      expect(sections.get('section_one')).toContain('Content one');
      expect(sections.get('section_one')).not.toContain('Content two');
      expect(sections.get('section_two')).toContain('Content two');
    });
  });
});
