import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { createHash } from 'crypto';
import { extractDocument } from '../agents/doc-extractor.agent.js';
import { converterService, fileService } from '../services/index.js';
import { renderPrompt } from '../config/promts.config.js';

const DEFAULT_MAX_PROMPT_CHARS = 2000000;
const DEFAULT_MAX_CONTENT_CHARS = 1800000;
const DEFAULT_PROMPT_PREVIEW_CHARS = 400;

/**
 * @description Strips common navigation and footer noise from Markdown.
 * It's the bouncer that keeps login links and edit buttons out.
 * @param {string} markdown - Raw Markdown content.
 * @returns {{ cleaned: string; removedLines: number }} Cleaned content and metrics.
 */
function cleanMarkdownNoise(markdown: string): { cleaned: string; removedLines: number } {
  const noisePatterns = [
    /Login\/Signup/i,
    /\[Login\]/i,
    /\[Register\]/i,
    /Documentation\s*->/i,
    /Recent Changes/i,
    /Site\/Search/i,
    /action=edit/i,
    /action=diff/i,
    /action=print/i,
    /Page last modified/i,
    /^\s*\|\s*$/i,
  ];

  const lines = markdown.split('\n');
  const filtered = lines.filter((line) => !noisePatterns.some((pattern) => pattern.test(line)));
  return {
    cleaned: filtered.join('\n'),
    removedLines: lines.length - filtered.length,
  };
}

/**
 * @description Focuses route docs on the actual route section.
 * It trims away site chrome and navigation cruft.
 * @param {string} markdown - Cleaned Markdown content.
 * @returns {{ trimmed: string; startLine: number | null }} Trimmed content and start index.
 */
function trimRoutesMarkdown(markdown: string): { trimmed: string; startLine: number | null } {
  const lines = markdown.split('\n');
  const startIndex = lines.findIndex((line) => (
    /Types of routes/i.test(line) ||
    /Table of Content/i.test(line) ||
    /^#+\s*\d*\.?\s*route/i.test(line)
  ));

  if (startIndex === -1) {
    return { trimmed: markdown, startLine: null };
  }

  return { trimmed: lines.slice(startIndex).join('\n'), startLine: startIndex + 1 };
}

/**
 * @description Calculates the max content length that fits a prompt budget.
 * It trims the markdown so the prompt doesn't explode the context window.
 * @param {string} template - Prompt template with placeholders.
 * @param {Record<string, string>} context - Prompt context excluding content.
 * @param {string} markdown - Converted markdown content.
 * @returns {{ content: string; wasTruncated: boolean; maxAllowed: number }} Trimmed content info.
 */
function clampContentToPromptBudget(
  template: string,
  context: Record<string, string>,
  markdown: string
): { content: string; wasTruncated: boolean; maxAllowed: number } {
  const maxPromptChars = Number(process.env.LLM_MAX_PROMPT_CHARS ?? DEFAULT_MAX_PROMPT_CHARS);
  const maxContentChars = Number(process.env.LLM_MAX_CONTENT_CHARS ?? DEFAULT_MAX_CONTENT_CHARS);
  const basePrompt = renderPrompt(template, { ...context, content_markdown: '' });
  const availableForContent = Math.max(0, maxPromptChars - basePrompt.length);
  const maxAllowed = Math.min(maxContentChars, availableForContent);

  if (markdown.length <= maxAllowed) {
    return { content: markdown, wasTruncated: false, maxAllowed };
  }

  return { content: markdown.slice(0, maxAllowed), wasTruncated: true, maxAllowed };
}

/**
 * @description Builds a short preview and hash for prompt logging.
 * Useful for debugging without dumping the whole novel to stdout.
 * @param {string} prompt - Rendered prompt text.
 * @param {number} previewChars - Characters to show from head/tail.
 * @returns {{ length: number; hash: string; head: string; tail: string }} Preview metadata.
 */
function buildPromptPreview(
  prompt: string,
  previewChars: number
): { length: number; hash: string; head: string; tail: string } {
  const safePreview = Math.max(0, previewChars);
  const head = prompt.slice(0, safePreview);
  const tail = prompt.slice(Math.max(0, prompt.length - safePreview));
  const hash = createHash('sha256').update(prompt).digest('hex').slice(0, 16);
  return {
    length: prompt.length,
    hash,
    head,
    tail,
  };
}

export const extractWithLlmTool = createTool({
  id: 'extract-with-llm',
  description: 'Extracts structured data from HTML using LLM',
  inputSchema: z.object({
    html: z.string(),
    schemaType: z.string(),
    promptTemplate: z.string(),
    promptContext: z.record(z.string(), z.string()).optional(),
    systemPrompt: z.string().optional(),
  }),
  outputSchema: z.object({
    data: z.any(),
  }),
  execute: async (context) => {
    console.info('[tool:extract-with-llm] start', {
      schemaType: context.schemaType,
      htmlLength: context.html.length,
    });
    const conversionStart = Date.now();
    const markdown = converterService.convert(context.html);
    console.info('[tool:extract-with-llm] converted', {
      markdownLength: markdown.length,
      durationMs: Date.now() - conversionStart,
    });
    const promptContext = context.promptContext ?? {};
    console.info('[tool:extract-with-llm] prompt:context', {
      keys: Object.keys(promptContext),
      version: promptContext.version,
      url: promptContext.url,
      moduleName: promptContext.module_name,
    });
    const { content, wasTruncated, maxAllowed } = clampContentToPromptBudget(
      context.promptTemplate,
      promptContext,
      markdown
    );
    console.info('[tool:extract-with-llm] budget', {
      maxPromptChars: Number(process.env.LLM_MAX_PROMPT_CHARS ?? DEFAULT_MAX_PROMPT_CHARS),
      maxContentChars: Number(process.env.LLM_MAX_CONTENT_CHARS ?? DEFAULT_MAX_CONTENT_CHARS),
      maxAllowed,
      wasTruncated,
    });
    if (wasTruncated) {
      console.warn('[tool:extract-with-llm] content:truncated', {
        originalLength: markdown.length,
        maxAllowed,
      });
    }
    const promptStart = Date.now();
    let sanitizedContent = content;
    const noiseClean = cleanMarkdownNoise(sanitizedContent);
    sanitizedContent = noiseClean.cleaned;
    console.info('[tool:extract-with-llm] markdown:cleaned', {
      removedLines: noiseClean.removedLines,
      cleanedLength: sanitizedContent.length,
    });

    if (context.schemaType === 'RouteDocumentSchema') {
      const trimmed = trimRoutesMarkdown(sanitizedContent);
      sanitizedContent = trimmed.trimmed;
      console.info('[tool:extract-with-llm] markdown:trimmed:routes', {
        startLine: trimmed.startLine,
        trimmedLength: sanitizedContent.length,
      });
    }

    // Persist the cleaned markdown to disk for debugging before the LLM call.
    // Files land at: data/processed/{version}/md/{category}/{moduleName}--{schemaType}.md
    // Failures are non-fatal — a debug write should never abort extraction.
    if (promptContext.version && promptContext.module_name) {
      const mdFilename = `${promptContext.module_name}--${context.schemaType}`;
      fileService
        .writeMarkdownDebug(promptContext.version, 'modules', mdFilename, sanitizedContent)
        .then((filePath) => {
          console.info('[tool:extract-with-llm] markdown:saved', { filePath });
        })
        .catch((err: unknown) => {
          console.warn('[tool:extract-with-llm] markdown:save:failed', {
            error: err instanceof Error ? err.message : String(err),
          });
        });
    }

    const prompt = renderPrompt(context.promptTemplate, {
      ...promptContext,
      content_markdown: sanitizedContent,
    });
    console.info('[tool:extract-with-llm] prompt:ready', {
      promptLength: prompt.length,
      durationMs: Date.now() - promptStart,
    });
    const previewChars = Number(process.env.LLM_PROMPT_PREVIEW_CHARS ?? DEFAULT_PROMPT_PREVIEW_CHARS);
    const preview = buildPromptPreview(prompt, previewChars);
    console.info('[tool:extract-with-llm] prompt:preview', {
      previewChars,
      length: preview.length,
      hash: preview.hash,
      head: preview.head,
      tail: preview.tail,
    });
    const data = await extractDocument(prompt, context.schemaType, undefined, context.systemPrompt);
    console.info('[tool:extract-with-llm] done', { schemaType: context.schemaType });
    return { data };
  },
});
