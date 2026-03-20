/**
 * 评审标准解析器 - Standard Parser
 * 解析不同格式的评审标准文档（PDF/Word/JSON），提取结构化数据
 */

import * as fs from 'fs';
import * as path from 'path';

// 评审标准数据类型定义
export interface Criteria {
  id: string;
  title: string;
  description: string;
  points: number;
  tags: string[];
  category: string;
  level: string;
  related_previous: string[];
  review_key_point: string;
}

export interface Section {
  section_id: string;
  section_name: string;
  criteria: Criteria[];
}

export interface Chapter {
  chapter_id: string;
  chapter_name: string;
  description: string;
  sections: Section[];
}

export interface StandardData {
  version: string;
  standard_name: string;
  version_no: string;
  total_chapters: number;
  total_sections: number;
  total_criteria: number;
  revision_date: string;
  description: string;
  chapters: Chapter[];
}

// 解析器接口
export interface IParseResult {
  success: boolean;
  data?: StandardData;
  error?: string;
  metadata?: {
    sourceFormat: string;
    parseTime?: number;
    lines?: number;
  };
}

export interface IParseError {
  success: false;
  error: string;
  metadata?: {
    sourceFormat: string;
    parseTime?: number;
  };
}

// 解析器基类
abstract class BaseParser {
  protected format: string;

  constructor(format: string) {
    this.format = format;
  }

  abstract parse(content: string | Buffer): Promise<IParseResult>;

  protected createError(error: string, parseTime?: number): IParseError {
    return {
      success: false,
      error,
      metadata: {
        sourceFormat: this.format,
        parseTime,
      },
    };
  }

  protected createSuccess(
    data: StandardData,
    parseTime?: number,
    lines?: number,
  ): IParseResult {
    return {
      success: true,
      data,
      metadata: {
        sourceFormat: this.format,
        parseTime,
        lines,
      },
    };
  }
}

// JSON 解析器
export class JsonParser extends BaseParser {
  constructor() {
    super('json');
  }

  async parse(content: string | Buffer): Promise<IParseResult> {
    const startTime = Date.now();
    try {
      const text = typeof content === 'string' ? content : content.toString();
      const jsonData = JSON.parse(text) as StandardData;

      // 验证必需字段
      const requiredFields: (keyof StandardData)[] = ['version', 'standard_name', 'chapters'];
      for (const field of requiredFields) {
        if (!jsonData[field]) {
          return this.createError(`缺少必需字段: ${field}`, Date.now() - startTime);
        }
      }

      // 验证 chapters 结构
      if (!Array.isArray(jsonData.chapters) || jsonData.chapters.length === 0) {
        return this.createError('chapters 必须是非空数组', Date.now() - startTime);
      }

      const parseTime = Date.now() - startTime;
      return this.createSuccess(jsonData, parseTime);
    } catch (error) {
      return this.createError(`JSON 解析失败: ${(error as Error).message}`, Date.now() - startTime);
    }
  }
}

// PDF 解析器（使用 pdf-parse）
export class PdfParser extends BaseParser {
  private pdfParse: any;

  constructor() {
    super('pdf');
    // 动态导入，避免因缺少依赖导致模块加载失败
    try {
      this.pdfParse = require('pdf-parse');
    } catch (error) {
      // 依赖未安装，初始化时会报错
    }
  }

  async parse(content: string | Buffer): Promise<IParseResult> {
    const startTime = Date.now();

    if (!this.pdfParse) {
      return {
        success: false,
        error: 'pdf-parse 依赖未安装，请运行: npm install pdf-parse',
        metadata: { sourceFormat: this.format, parseTime: Date.now() - startTime },
      };
    }

    if (typeof content === 'string') {
      try {
        content = fs.readFileSync(content);
      } catch (error) {
        return {
          success: false,
          error: `无法读取 PDF 文件: ${(error as Error).message}`,
          metadata: { sourceFormat: this.format, parseTime: Date.now() - startTime },
        };
      }
    }

    try {
      const data: any = await this.pdfParse(content);
      const text = data.text;
      const parseTime = Date.now() - startTime;

      // 从 PDF 文本中提取结构化数据
      // 这是一个简化版解析器，实际使用时可能需要更复杂的 NLP 处理
      const extractedData = this.extractStandardFromText(text);

      return this.createSuccess(extractedData, parseTime, data.numPages);
    } catch (error) {
      return {
        success: false,
        error: `PDF 解析失败: ${(error as Error).message}`,
        metadata: { sourceFormat: this.format, parseTime: Date.now() - startTime },
      };
    }
  }

  // 保留 parseAsync 方法名兼容性，内部调用 parse
  async parseAsync(content: string | Buffer): Promise<IParseResult> {
    const startTime = Date.now();

    if (!this.pdfParse) {
      return {
        success: false,
        error:
          'pdf-parse 依赖未安装，请运行: npm install pdf-parse',
      };
    }

    if (typeof content === 'string') {
      try {
        content = fs.readFileSync(content);
      } catch (error) {
        return {
          success: false,
          error: `无法读取 PDF 文件: ${(error as Error).message}`,
        };
      }
    }

    try {
      const data: any = await this.pdfParse(content);
      const text = data.text;
      const parseTime = Date.now() - startTime;

      const extractedData = this.extractStandardFromText(text);
      return this.createSuccess(extractedData, parseTime, data.numPages);
    } catch (error) {
      return {
        success: false,
        error: `PDF 解析失败: ${(error as Error).message}`,
      };
    }
  }

  // 从 PDF 文本中提取评审标准数据（简化版）
  private extractStandardFromText(_text: string): StandardData {
    // 这是一个简化的文本提取方法，实际项目中可能需要：
    // 1. 使用正则表达式匹配章节、条款格式
    // 2. 使用 NLP 提取关键信息
    // 3. 或者直接调用专业的 PDF 解析 API

      // 简单提取：按行解析
      // const lines = text.split('\n');

      // 示例：提取版本信息
      const versionMatch = _text.match(/版本[:\s]+(.+?)\n/);
      const version = versionMatch ? versionMatch[1] : '未知版本';

      // 示例：提取标准名称
      const nameMatch = _text.match(/(三级|二级)医院评审标准/);
      const standardName = nameMatch ? nameMatch[0] : '评审标准';

      // 简化处理：返回基础结构，实际条款需要更复杂的 NLP 处理
      return {
        version: version || '2022版',
        standard_name: standardName,
        version_no: 'Custom Extracted',
        total_chapters: 0, // 需要解析
        total_sections: 0,
        total_criteria: 0,
        revision_date: new Date().toISOString().split('T')[0],
        description: '从 PDF 提取的评审标准数据',
        chapters: [],
      };
  }
}

// Word 解析器（使用 docx 或 exceljs）
export class WordParser extends BaseParser {
  private fs: any;

  constructor() {
    super('word');
    this.fs = require('fs');
  }

  async parse(content: string | Buffer): Promise<IParseResult> {
    const startTime = Date.now();

    if (typeof content === 'string') {
      if (!this.fs.existsSync(content)) {
        return this.createError(`文件不存在: ${content}`, Date.now() - startTime);
      }
      content = this.fs.readFileSync(content);
    }

    // 对于 docx 文件，使用 xml 解析或专门的库
    // 这里提供一个简化实现
    try {
      // 检查是否为 docx（实际是 zip 格式）
      const header = (content as Buffer).slice(0, 4).toString('binary');
      const isDocx = header === 'PK\x03\x04';

      if (!isDocx) {
        return this.createError('文件格式不正确：不是 DOCX 文件', Date.now() - startTime);
      }

      const parseTime = Date.now() - startTime;

      // DOCX 本质是 zip，包含 word/document.xml
      // 这里返回基础结构，实际解析需要解压并解析 XML
      return this.createSuccess(
        {
          version: '从 DOCX 提取',
          standard_name: '评审标准',
          version_no: 'DOCX Extracted',
          total_chapters: 0,
          total_sections: 0,
          total_criteria: 0,
          revision_date: new Date().toISOString().split('T')[0],
          description: '从 DOCX 文件提取的评审标准数据',
          chapters: [],
        },
        parseTime,
      );
    } catch (error) {
      return this.createError(`Word 解析失败: ${(error as Error).message}`, Date.now() - startTime);
    }
  }
}

// 标准解析器主类
export class StandardParser {
  private jsonParser: JsonParser;
  private pdfParser: PdfParser;
  private wordParser: WordParser;
  private logger: (message: string) => void;

  constructor(logger?: (message: string) => void) {
    this.jsonParser = new JsonParser();
    this.pdfParser = new PdfParser();
    this.wordParser = new WordParser();
    this.logger = logger || console.log;
  }

  // 主解析方法，自动检测格式（异步）
  async parse(
    filePath: string,
    format?: 'json' | 'pdf' | 'word',
  ): Promise<IParseResult> {
    const startTime = Date.now();
    this.logger(`开始解析文件: ${filePath}`);

    // 自动检测文件格式
    const detectedFormat = format || this.detectFormat(filePath);

    this.logger(`检测到文件格式: ${detectedFormat}`);

    let result: IParseResult;

    try {
      const content = this.readFileSync(filePath, detectedFormat);

      switch (detectedFormat) {
        case 'json':
          result = await this.jsonParser.parse(content);
          break;
        case 'pdf':
          result = await this.pdfParser.parse(content);
          break;
        case 'word':
          result = await this.wordParser.parse(content);
          break;
        default:
          result = {
            success: false,
            error: `不支持的文件格式: ${detectedFormat}`,
            metadata: { sourceFormat: detectedFormat },
          };
      }
    } catch (error) {
      result = {
        success: false,
        error: `解析失败: ${(error as Error).message}`,
      };
    }

    const totalTime = Date.now() - startTime;
    if (result.metadata) {
      result.metadata.parseTime = totalTime;
    }

    this.logger(
      `解析完成: ${result.success ? '成功' : '失败'}, 耗时: ${totalTime}ms`,
    );

    return result;
  }

  // 异步解析方法（别名）
  async parseAsync(
    filePath: string,
    format?: 'json' | 'pdf' | 'word',
  ): Promise<IParseResult> {
    return this.parse(filePath, format);
  }

  // 检测文件格式
  private detectFormat(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();

    switch (ext) {
      case '.json':
        return 'json';
      case '.pdf':
        return 'pdf';
      case '.docx':
        return 'word';
      case '.doc':
        return 'word';
      default:
        return 'unknown';
    }
  }

  // 读取文件内容
  private readFileSync(filePath: string, format: string): string | Buffer {
    const content = fs.readFileSync(filePath);

    // JSON 文件需要转换为字符串
    if (format === 'json') {
      return content.toString('utf8');
    }

    return content;
  }

  // 验证解析后的数据
  validate(data: StandardData): boolean {
    if (!data.version || !data.standard_name) {
      return false;
    }

    if (!Array.isArray(data.chapters) || data.chapters.length === 0) {
      return false;
    }

    for (const chapter of data.chapters) {
      if (!chapter.chapter_id || !chapter.chapter_name) {
        return false;
      }

      if (!Array.isArray(chapter.sections) || chapter.sections.length === 0) {
        return false;
      }

      for (const section of chapter.sections) {
        if (!section.section_id || !section.section_name) {
          return false;
        }

        if (!Array.isArray(section.criteria)) {
          return false;
        }

        // 验证每个条款的基本字段
        for (const criteria of section.criteria) {
          if (!criteria.id || !criteria.title) {
            return false;
          }
        }
      }
    }

    return true;
  }

  // 获取统计信息
  getStatistics(data: StandardData): {
    chapters: number;
    sections: number;
    criteria: number;
    categories: string[];
  } {
    const categories = new Set<string>();

    let sectionsCount = 0;
    let criteriaCount = 0;

    for (const chapter of data.chapters) {
      sectionsCount += chapter.sections.length;

      for (const section of chapter.sections) {
        criteriaCount += section.criteria.length;

        for (const criteria of section.criteria) {
          if (criteria.category) {
            categories.add(criteria.category);
          }
        }
      }
    }

    return {
      chapters: data.chapters.length,
      sections: sectionsCount,
      criteria: criteriaCount,
      categories: Array.from(categories),
    };
  }
}

// 导出默认实例
export const standardParser = new StandardParser();

// 类型已在文件顶部导出
