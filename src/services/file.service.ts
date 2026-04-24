import * as fs from 'fs/promises';
import * as path from 'path';
import { z, ZodSchema } from 'zod';

export class FileService {
  private outputDir: string;

  /**
   * @description Creates a new FileService with a configurable output directory.
   * Because hardcoding paths is how you end up with haunted CI builds.
   * @param {string} outputDir - Root output directory for processed files.
   */
  constructor(outputDir: string = './data/processed') {
    this.outputDir = outputDir;
  }

  /**
   * @description Updates the output directory at runtime.
   * Useful when the CLI overrides the default output path.
   * @param {string} outputDir - New base output directory.
   * @returns {void} Updates internal state only.
   */
  setOutputDir(outputDir: string): void {
    this.outputDir = outputDir;
  }

  /**
   * @description Ensures a directory exists, creating it recursively if needed.
   * @param {string} dirPath - Directory path to create.
   * @returns {Promise<void>} Resolves once the directory is ready.
   */
  async ensureDir(dirPath: string): Promise<void> {
    await fs.mkdir(dirPath, { recursive: true });
  }

  /**
   * @description Validates data and writes it as formatted JSON.
   * It refuses to write invalid data, because future you deserves better.
   * @template T
   * @param {string} version - OpenSIPS version (e.g., "3.6").
   * @param {'modules' | 'core' | 'guides'} category - Output category.
   * @param {string} filename - Output file name without extension.
   * @param {T} data - Document payload to write.
   * @param {ZodSchema<T>} schema - Schema used to validate the payload.
   * @returns {Promise<string>} Absolute file path of the written JSON.
   */
  async writeDocumentJson<T>(
    version: string,
    category: 'modules' | 'core' | 'guides',
    filename: string,
    data: T,
    schema: ZodSchema<T>
  ): Promise<string> {
    // Validate data
    const validatedData = schema.parse(data);

    // Construct path
    const categoryDir = path.join(this.outputDir, version, category);
    await this.ensureDir(categoryDir);

    const filePath = path.join(categoryDir, `${filename}.json`);
    
    // Write atomically (write temp then rename)
    const tempPath = `${filePath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(validatedData, null, 2));
    await fs.rename(tempPath, filePath);

    return filePath;
  }

  /**
   * @description Writes a markdown debug file for LLM input inspection.
   * Saves the converted markdown content that will be (or was) sent to the LLM,
   * so you can inspect what the model actually sees without decoding logs.
   * Files land at: {outputDir}/{version}/md/{category}/{filename}.md
   * @param {string} version - OpenSIPS version (e.g., "3.6").
   * @param {'modules' | 'core' | 'guides'} category - Output category.
   * @param {string} filename - Output file name without extension.
   * @param {string} markdown - Cleaned markdown content to write.
   * @returns {Promise<string>} Absolute file path of the written markdown.
   */
  async writeMarkdownDebug(
    version: string,
    category: 'modules' | 'core' | 'guides',
    filename: string,
    markdown: string
  ): Promise<string> {
    const mdDir = path.join(this.outputDir, version, 'md', category);
    await this.ensureDir(mdDir);
    const filePath = path.join(mdDir, `${filename}.md`);
    await fs.writeFile(filePath, markdown, 'utf-8');
    return filePath;
  }

  /**
   * @param {string} filePath - Absolute path to the JSON file.
   * @returns {Promise<unknown>} Parsed JSON data.
   */
  async readDocumentJson(filePath: string): Promise<unknown> {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * @description Lists files in a directory, returning an empty array on errors.
   * @param {string} dirPath - Directory to list.
   * @returns {Promise<string[]>} File names within the directory.
   */
  async listFiles(dirPath: string): Promise<string[]> {
    try {
      return await fs.readdir(dirPath);
    } catch (error) {
      return [];
    }
  }

  /**
   * @description Writes the consolidated MCP output file for a version.
   * @param {string} version - OpenSIPS version.
   * @param {unknown} data - Consolidated document payload.
   * @returns {Promise<string>} Absolute file path of the written JSON.
   */
  async writeConsolidatedFile(version: string, data: unknown): Promise<string> {
    const filePath = path.join(this.outputDir, version, `opensips-${version}-complete.json`);
    await this.ensureDir(path.dirname(filePath));
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
    return filePath;
  }
}
