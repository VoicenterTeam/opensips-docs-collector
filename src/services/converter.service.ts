import * as cheerio from 'cheerio';
import TurndownService from 'turndown';

export class ConverterService {
  private turndown: TurndownService;

  /**
   * @description Builds the HTML-to-Markdown converter.
   * It scrubs the page so the LLM sees docs, not the website's wardrobe.
   */
  constructor() {
    this.turndown = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      hr: '---',
    });

    // Custom rules for OpenSIPS specific HTML artifacts could be added here
    this.turndown.addRule('remove-scripts', {
      filter: ['script', 'style', 'iframe', 'head', 'footer', 'nav'],
      replacement: () => '',
    });
  }

  /**
   * @description Removes navigation, headers, and other non-doc junk.
   * It tries to keep the docs and ditch the chrome.
   * @param {$} $ - Cheerio instance for DOM manipulation.
   * @returns {void} Mutates the DOM in-place.
   */
  private stripLayoutElements($: cheerio.CheerioAPI): void {
    const selectors = [
      'script',
      'style',
      'nav',
      'footer',
      'header',
      'iframe',
      'form',
      '.header',
      '.footer',
      '.toc',
      '.pageactions',
      '.pageinfo',
      '.revisioninfo',
      '.breadcrumbs',
      '.nav',
      '.menu',
      '#pageactions',
      '#pageinfo',
      '#pagebottom',
      '#footer',
      '#header',
      '#sidebar',
      '#menu',
      '#navigation',
      '#toc',
    ];

    $(selectors.join(',')).remove();

    $('img').remove();

    $('a[href*="action=edit"]').remove();
    $('a[href*="action=diff"]').remove();
    $('a[href*="action=print"]').remove();
    $('a[href*="RecentChanges"]').remove();
    $('a[href*="Site/Search"]').remove();
  }

  /**
   * @description Tries to identify missing or broken pages.
   * When the docs aren't there, don't feed the LLM the 404.
   * Note: We must be careful not to match legitimate content that mentions
   * HTTP/SIP status codes (e.g., "4xx_transactions", "t_reply(404, ...)").
   * @param {string} text - Plaintext content to inspect.
   * @returns {boolean} True when the content looks broken.
   */
  private isBrokenContent(text: string): boolean {
    const normalized = text.toLowerCase();

    // Check for explicit error page phrases
    const errorPhrases = [
      'page not found',
      'page does not exist',
      'this page does not exist',
      'the requested page could not be found',
      'error 404',
      '404 not found',
      '404 error',
    ];

    // Only flag as broken if:
    // 1. The content is very short (likely an error page, not docs)
    // 2. AND it contains one of the error phrases
    const isShortContent = text.length < 500;
    const hasErrorPhrase = errorPhrases.some((phrase) =>
      normalized.includes(phrase)
    );

    // If content is substantial (>2000 chars), it's likely real docs
    // even if it mentions "404" somewhere (e.g., SIP response codes)
    if (text.length > 2000) {
      return false;
    }

    return isShortContent && hasErrorPhrase;
  }

  /**
   * @description Splits HTML into named sections by <h2> headings.
   * Handles two DOM layouts:
   *   1. DocBook-style (OpenSIPS): h2 is nested inside div.section > div.titlepage.
   *      In this case the content siblings (parameters, functions, etc.) are children
   *      of the outer div.section, not siblings of the h2 itself.
   *      Fix: walk up to the nearest div.section/div.chapter/section ancestor and
   *      capture its entire HTML.
   *   2. Flat HTML: h2 is a direct child of the content root.
   *      Fallback: collect next-siblings of the h2 until the next h2.
   * @param {string} html - Raw HTML response.
   * @returns {Map<string, string>} Map of normalized heading text → HTML fragment.
   */
  splitByHeadings(html: string): Map<string, string> {
    const $ = cheerio.load(html);
    this.stripLayoutElements($);

    const contentRoot = $('#content').length ? $('#content') : $('body');
    const sections = new Map<string, string>();

    const headings = contentRoot.find('h2');
    if (headings.length === 0) {
      const fullHtml = contentRoot.html() ?? '';
      if (fullHtml.trim()) {
        sections.set('_full', fullHtml);
      }
      return sections;
    }

    // Collect content before the first h2 as "_preamble" (flat layout only)
    const firstH2 = headings.first();
    const firstH2Container = firstH2.closest('div.section, div.chapter, section');
    if (!firstH2Container.length) {
      // Flat layout: collect top-level siblings before the first h2
      let preambleHtml = '';
      let current = contentRoot.children().first();
      while (current.length && !current.is(firstH2)) {
        preambleHtml += $.html(current);
        current = current.next();
      }
      if (preambleHtml.trim()) {
        sections.set('_preamble', preambleHtml);
      }
    } else {
      // DocBook layout: collect top-level siblings before the first section container
      const firstContainer = firstH2Container.first();
      let preambleHtml = '';
      let current = contentRoot.children().first();
      while (current.length && current[0] !== firstContainer[0]) {
        preambleHtml += $.html(current);
        current = current.next();
      }
      if (preambleHtml.trim()) {
        sections.set('_preamble', preambleHtml);
      }
    }

    headings.each((_i, el) => {
      const heading = $(el);
      const rawText = heading.text().trim();
      const key = this.normalizeHeadingKey(rawText);

      // Try DocBook-style: walk up to the nearest section-level container
      const sectionContainer = heading.closest('div.section, div.chapter, section').first();

      if (sectionContainer.length) {
        // Use the entire container's HTML — includes nested h3/h4 parameter/function blocks
        sections.set(key, $.html(sectionContainer));
      } else {
        // Flat layout fallback: collect next-siblings of the h2 until the next h2
        let sectionHtml = $.html(heading);
        let sibling = heading.next();
        while (sibling.length && !sibling.is('h2')) {
          sectionHtml += $.html(sibling);
          sibling = sibling.next();
        }
        sections.set(key, sectionHtml);
      }
    });

    return sections;
  }

  /**
   * @description Normalizes a heading string into a lowercase snake_case key.
   * "Exported Parameters" → "exported_parameters", "1.2 Overview" → "overview"
   * @param {string} text - Raw heading text.
   * @returns {string} Normalized key.
   */
  private normalizeHeadingKey(text: string): string {
    return text
      .replace(/^[\d\.\)]+\s*/, '')
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');
  }

  /**
   * @description Converts HTML to Markdown while removing broken parts.
   * It trims the fat so the model gets the protein.
   * @param {string} html - Raw HTML response.
   * @returns {string} Cleaned Markdown or empty string when broken.
   */
  convert(html: string): string {
    const $ = cheerio.load(html);

    this.stripLayoutElements($);

    // Target main content if possible
    const contentRoot = $('#content').length ? $('#content') : $('body');
    const textContent = contentRoot.text().trim();
    if (this.isBrokenContent(textContent)) {
      console.warn('[converter] broken-content:detected');
      return '';
    }
    const content = contentRoot.html();

    if (!content) return '';

    return this.turndown.turndown(content);
  }
}
