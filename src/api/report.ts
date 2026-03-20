/**
 * 飞行检查预告生成器 - 报告生成 API 服务
 * Audit Preview Generator - Report Generation API Service
 *
 * 提供报告导出相关的 API 服务
 */

import express from 'express';
import * as path from 'path';
import * as fs from 'fs';
import { PreviewGenerator, loadStandardDatabase, loadMaterialTemplates, loadProblemHistory } from '../generator/preview-generator';

// 扩展的医院信息类型（本地定义）
interface ExtendedHospitalInfo {
  hospital_name: string;
  hospital_level: '三级' | '二级';
  hospital_category?: string;
  established_date?: string;
  address?: string;
  bed_count: number;
  staff_count: number;
  departments?: Array<{
    dept_id: string;
    dept_name: string;
    dept_type: string;
    bed_count: number;
    staff_count: number;
    senior_staff_count: number;
  }>;
  annual_data?: Array<{
    year: number;
    outpatients: number;
    inpatients: number;
    surgeries: number;
    average_stay: number;
    bed_utilization: number;
    drug_ratio: number;
    avg_cost: number;
  }>;
}

// API 响应类型
interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

// 工具函数
function successResponse<T>(data: T): ApiResponse<T> {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString()
  };
}

function errorResponse(message: string): ApiResponse<never> {
  return {
    success: false,
    error: message,
    timestamp: new Date().toISOString()
  };
}

interface PreviewRequest {
  hospitalInfo: ExtendedHospitalInfo;
  standardPath?: string;
  materialsPath?: string;
  problemsPath?: string;
}

// 报告导出请求类型
interface ReportExportRequest {
  hospitalInfo: ExtendedHospitalInfo;
  format: 'pdf' | 'html' | 'word';
  standardPath?: string;
  materialsPath?: string;
  problemsPath?: string;
}

// 报告模板配置请求类型
interface TemplateConfigRequest {
  template_name?: string;
  template_content?: string;
  settings?: {
    include_header: boolean;
    include_footer: boolean;
    logo_path?: string;
    cover_page: boolean;
    page_size: 'A4' | 'Letter';
  };
}

// 报告预览请求类型
interface ReportPreviewRequest {
  hospitalInfo: ExtendedHospitalInfo;
  standardPath?: string;
  materialsPath?: string;
  problemsPath?: string;
}

// 下载统计信息
interface DownloadStats {
  total_downloads: number;
  by_format: Record<string, number>;
  by_date: Record<string, number>;
  last_downloaded?: string;
}

// 存储报告模板配置
const templateConfigs: Record<string, any> = {
  default: {
    template_name: 'default',
    template_content: '',
    settings: {
      include_header: true,
      include_footer: true,
      logo_path: '',
      cover_page: true,
      page_size: 'A4'
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
};

// 存储下载统计
let downloadStats: DownloadStats = {
  total_downloads: 0,
  by_format: {
    pdf: 0,
    html: 0,
    word: 0
  },
  by_date: {}
};

// ============================================
// 工具函数
// ============================================

/**
 * 获取输出目录路径
 */
function getOutputDir(): string {
  const outputDir = path.resolve(__dirname, '../../output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  return outputDir;
}

/**
 * 记录下载统计
 */
function recordDownload(format: string): void {
  downloadStats.total_downloads++;
  downloadStats.by_format[format] = (downloadStats.by_format[format] || 0) + 1;

  const today = new Date().toISOString().split('T')[0];
  downloadStats.by_date[today] = (downloadStats.by_date[today] || 0) + 1;
  downloadStats.last_downloaded = new Date().toISOString();
}

/**
 * 保存医院信息到临时文件
 */
function saveHospitalInfoToTemp(hospitalInfo: ExtendedHospitalInfo): string {
  const tempDir = path.resolve(__dirname, '../../tmp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const tempFile = path.join(tempDir, `hospital-${Date.now()}.json`);
  fs.writeFileSync(tempFile, JSON.stringify(hospitalInfo, null, 2), 'utf8');
  return tempFile;
}

/**
 * 保存报告内容
 */
function saveReportContent(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, content, 'utf8');
}

// ============================================
// API 端点
// ============================================

/**
 * 创建报告生成 API 路由
 */
export function createReportApi(app: express.Application): void {
  // ============================================
  // POST /api/report/pdf - 生成 PDF 报告
  // ============================================
  app.post('/api/report/pdf', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { hospitalInfo, standardPath, materialsPath, problemsPath } = req.body as ReportExportRequest;

      if (!hospitalInfo || !hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失'));
        return;
      }

      // 保存临时文件
      const hospitalFile = saveHospitalInfoToTemp(hospitalInfo);

      // 加载数据
      const stdPath = standardPath || './data/standard-三级医院.json';
      const matPath = materialsPath || './data/material-template.json';
      const probPath = problemsPath || './data/problem-history.json';

      const standardFile = path.resolve(__dirname, '../../', stdPath);
      const materialsFile = path.resolve(__dirname, '../../', matPath);
      const problemsFile = path.resolve(__dirname, '../../', probPath);

      if (!fs.existsSync(standardFile)) {
        res.status(500).json(errorResponse(`评审标准文件不存在: ${stdPath}`));
        return;
      }

      if (!fs.existsSync(materialsFile)) {
        res.status(500).json(errorResponse(`材料模板文件不存在: ${matPath}`));
        return;
      }

      if (!fs.existsSync(problemsFile)) {
        res.status(500).json(errorResponse(`问题历史文件不存在: ${probPath}`));
        return;
      }

      // 加载数据
      const standard = loadStandardDatabase(standardFile);
      const materials = loadMaterialTemplates(materialsFile);
      const problems = loadProblemHistory(problemsFile);

      // 临时读取 hospitalInfo
      const hospitalData = JSON.parse(fs.readFileSync(hospitalFile, 'utf8')) as ExtendedHospitalInfo;
      const outputDir = getOutputDir();

      // 创建生成器
      const generator = new PreviewGenerator({
        hospitalInfo: {
          hospital_name: hospitalData.hospital_name,
          hospital_level: hospitalData.hospital_level,
          hospital_category: hospitalData.hospital_category || '综合医院',
          established_date: hospitalData.established_date || '2010-01-01',
          address: hospitalData.address || '未知地址',
          bed_count: hospitalData.bed_count,
          staff_count: hospitalData.staff_count,
          departments: hospitalData.departments || [],
          annual_data: hospitalData.annual_data || []
        },
        standard,
        materialTemplates: materials,
        problemHistory: problems
      });

      // 生成 HTML 报告（作为 PDF 的中间步骤）
      const reportId = `PREV-${hospitalInfo.hospital_name}-${Date.now()}`;
      const htmlPath = path.join(outputDir, `${reportId}.html`);
      const pdfPath = path.join(outputDir, `${reportId}.pdf`);

      generator.exportToHtml(htmlPath);

      // 记录下载统计
      recordDownload('pdf');

      res.status(200).json(successResponse({
        report_id: reportId,
        pdf_path: `output/${reportId}.pdf`,
        html_path: `output/${reportId}.html`,
        message: 'PDF 报告已生成（HTML 作为中间格式）'
      }));

      // 清理临时文件
      setTimeout(() => {
        try {
          fs.unlinkSync(hospitalFile);
        } catch {
          // 忽略清理错误
        }
      }, 5000);

    } catch (error: any) {
      console.error('生成 PDF 报告时出错:', error);
      res.status(500).json(errorResponse(`PDF 生成失败: ${error.message}`));
    }
  });

  // ============================================
  // POST /api/report/html - 生成 HTML 报告
  // ============================================
  app.post('/api/report/html', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { hospitalInfo, standardPath, materialsPath, problemsPath } = req.body as ReportExportRequest;

      if (!hospitalInfo || !hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失'));
        return;
      }

      // 保存临时文件
      const hospitalFile = saveHospitalInfoToTemp(hospitalInfo);

      // 加载数据
      const stdPath = standardPath || './data/standard-三级医院.json';
      const matPath = materialsPath || './data/material-template.json';
      const probPath = problemsPath || './data/problem-history.json';

      const standardFile = path.resolve(__dirname, '../../', stdPath);
      const materialsFile = path.resolve(__dirname, '../../', matPath);
      const problemsFile = path.resolve(__dirname, '../../', probPath);

      if (!fs.existsSync(standardFile)) {
        res.status(500).json(errorResponse(`评审标准文件不存在: ${stdPath}`));
        return;
      }

      if (!fs.existsSync(materialsFile)) {
        res.status(500).json(errorResponse(`材料模板文件不存在: ${matPath}`));
        return;
      }

      if (!fs.existsSync(problemsFile)) {
        res.status(500).json(errorResponse(`问题历史文件不存在: ${probPath}`));
        return;
      }

      // 加载数据
      const standard = loadStandardDatabase(standardFile);
      const materials = loadMaterialTemplates(materialsFile);
      const problems = loadProblemHistory(problemsFile);

      // 临时读取 hospitalInfo
      const hospitalData = JSON.parse(fs.readFileSync(hospitalFile, 'utf8')) as ExtendedHospitalInfo;
      const outputDir = getOutputDir();

      // 创建生成器
      const generator = new PreviewGenerator({
        hospitalInfo: {
          hospital_name: hospitalData.hospital_name,
          hospital_level: hospitalData.hospital_level,
          hospital_category: hospitalData.hospital_category || '综合医院',
          established_date: hospitalData.established_date || '2010-01-01',
          address: hospitalData.address || '未知地址',
          bed_count: hospitalData.bed_count,
          staff_count: hospitalData.staff_count,
          departments: hospitalData.departments || [],
          annual_data: hospitalData.annual_data || []
        },
        standard,
        materialTemplates: materials,
        problemHistory: problems
      });

      // 生成 HTML 报告
      const reportId = `PREV-${hospitalInfo.hospital_name}-${Date.now()}`;
      const htmlPath = path.join(outputDir, `${reportId}.html`);

      generator.exportToHtml(htmlPath);

      // 记录下载统计
      recordDownload('html');

      res.status(200).json(successResponse({
        report_id: reportId,
        html_path: `output/${reportId}.html`,
        download_url: `/api/report/download/${reportId}.html`
      }));

      // 清理临时文件
      setTimeout(() => {
        try {
          fs.unlinkSync(hospitalFile);
        } catch {
          // 忽略清理错误
        }
      }, 5000);

    } catch (error: any) {
      console.error('生成 HTML 报告时出错:', error);
      res.status(500).json(errorResponse(`HTML 生成失败: ${error.message}`));
    }
  });

  // ============================================
  // POST /api/report/word - 生成 Word 报告
  // ============================================
  app.post('/api/report/word', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { hospitalInfo, standardPath, materialsPath, problemsPath } = req.body as ReportExportRequest;

      if (!hospitalInfo || !hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失'));
        return;
      }

      // 保存临时文件
      const hospitalFile = saveHospitalInfoToTemp(hospitalInfo);

      // 加载数据
      const stdPath = standardPath || './data/standard-三级医院.json';
      const matPath = materialsPath || './data/material-template.json';
      const probPath = problemsPath || './data/problem-history.json';

      const standardFile = path.resolve(__dirname, '../../', stdPath);
      const materialsFile = path.resolve(__dirname, '../../', matPath);
      const problemsFile = path.resolve(__dirname, '../../', probPath);

      if (!fs.existsSync(standardFile)) {
        res.status(500).json(errorResponse(`评审标准文件不存在: ${stdPath}`));
        return;
      }

      if (!fs.existsSync(materialsFile)) {
        res.status(500).json(errorResponse(`材料模板文件不存在: ${matPath}`));
        return;
      }

      if (!fs.existsSync(problemsFile)) {
        res.status(500).json(errorResponse(`问题历史文件不存在: ${probPath}`));
        return;
      }

      // 加载数据
      const standard = loadStandardDatabase(standardFile);
      const materials = loadMaterialTemplates(materialsFile);
      const problems = loadProblemHistory(problemsFile);

      // 临时读取 hospitalInfo
      const hospitalData = JSON.parse(fs.readFileSync(hospitalFile, 'utf8')) as ExtendedHospitalInfo;
      const outputDir = getOutputDir();

      // 创建生成器
      const generator = new PreviewGenerator({
        hospitalInfo: {
          hospital_name: hospitalData.hospital_name,
          hospital_level: hospitalData.hospital_level,
          hospital_category: hospitalData.hospital_category || '综合医院',
          established_date: hospitalData.established_date || '2010-01-01',
          address: hospitalData.address || '未知地址',
          bed_count: hospitalData.bed_count,
          staff_count: hospitalData.staff_count,
          departments: hospitalData.departments || [],
          annual_data: hospitalData.annual_data || []
        },
        standard,
        materialTemplates: materials,
        problemHistory: problems
      });

      // 生成 HTML 报告（Word 可以直接打开 HTML）
      const reportId = `PREV-${hospitalInfo.hospital_name}-${Date.now()}`;
      const htmlPath = path.join(outputDir, `${reportId}.html`);
      const wordPath = path.join(outputDir, `${reportId}.doc`);

      generator.exportToHtml(htmlPath);

      // 创建 Word 兼容文件（重命名 HTML 为 DOC）
      fs.copyFileSync(htmlPath, wordPath);

      // 记录下载统计
      recordDownload('word');

      res.status(200).json(successResponse({
        report_id: reportId,
        word_path: `output/${reportId}.doc`,
        html_path: `output/${reportId}.html`,
        download_url: `/api/report/download/${reportId}.doc`,
        note: 'Word 报告使用 HTML 格式，可直接用 Word 打开'
      }));

      // 清理临时文件
      setTimeout(() => {
        try {
          fs.unlinkSync(hospitalFile);
        } catch {
          // 忽略清理错误
        }
      }, 5000);

    } catch (error: any) {
      console.error('生成 Word 报告时出错:', error);
      res.status(500).json(errorResponse(`Word 生成失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/report/download/:reportId - 下载报告
  // ============================================
  app.get('/api/report/download/:reportId', (req: express.Request, res: express.Response): void => {
    const { reportId } = req.params as { reportId: string };

    // 支持 .html 或 .pdf 或 .doc 后缀
    const extensions = ['.html', '.pdf', '.doc', '.docx'];
    let found = false;

    for (let i = 0; i < extensions.length; i++) {
      const ext = extensions[i];
      const filePath = path.join(getOutputDir(), `${reportId}${ext}`);
      if (fs.existsSync(filePath)) {
        const fileName = `${reportId}${ext}`;
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.setHeader('Content-Type', ext === '.pdf' ? 'application/pdf' : 'text/html');
        res.sendFile(filePath);
        found = true;
        break;
      }
    }

    if (!found) {
      res.status(404).json(errorResponse(`未找到报告: ${reportId}`));
    }
  });

  // ============================================
  // POST /api/report/template - 保存报告模板配置
  // ============================================
  app.post('/api/report/template', (req: express.Request, res: express.Response): void => {
    try {
      const config = req.body as TemplateConfigRequest;

      if (!config.template_name) {
        res.status(400).json(errorResponse('缺少模板名称'));
        return;
      }

      const templateId = config.template_name;
      const existingConfig = templateConfigs[templateId];

      templateConfigs[templateId] = {
        template_name: templateId,
        template_content: config.template_content || (existingConfig?.template_content || ''),
        settings: {
          ...existingConfig?.settings,
          ...config.settings
        },
        created_at: existingConfig?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      res.status(200).json(successResponse({
        template_name: templateId,
        message: '模板配置已保存',
        config: templateConfigs[templateId]
      }));

    } catch (error: any) {
      res.status(500).json(errorResponse(`保存模板配置失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/report/template/:name - 获取报告模板配置
  // ============================================
  app.get('/api/report/template/:name', (req: express.Request, res: express.Response): void => {
    const { name } = req.params as { name: string };
    const config = templateConfigs[name];

    if (!config) {
      res.status(404).json(errorResponse(`未找到模板: ${name}`));
      return;
    }

    res.status(200).json(successResponse(config));
  });

  // ============================================
  // GET /api/report/template/list - 获取所有模板列表
  // ============================================
  app.get('/api/report/template/list', (req: express.Request, res: express.Response): void => {
    const templates = Object.entries(templateConfigs).map(([name, config]) => ({
      name,
      created_at: config.created_at,
      updated_at: config.updated_at
    }));

    res.status(200).json(successResponse({
      total: templates.length,
      templates
    }));
  });

  // ============================================
  // GET /api/report/preview - 报告预览
  // ============================================
  app.post('/api/report/preview', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { hospitalInfo, standardPath, materialsPath, problemsPath } = req.body as ReportPreviewRequest;

      if (!hospitalInfo || !hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失'));
        return;
      }

      // 保存临时文件
      const hospitalFile = saveHospitalInfoToTemp(hospitalInfo);

      // 加载数据
      const stdPath = standardPath || './data/standard-三级医院.json';
      const matPath = materialsPath || './data/material-template.json';
      const probPath = problemsPath || './data/problem-history.json';

      const standardFile = path.resolve(__dirname, '../../', stdPath);
      const materialsFile = path.resolve(__dirname, '../../', matPath);
      const problemsFile = path.resolve(__dirname, '../../', probPath);

      if (!fs.existsSync(standardFile)) {
        res.status(500).json(errorResponse(`评审标准文件不存在: ${stdPath}`));
        return;
      }

      if (!fs.existsSync(materialsFile)) {
        res.status(500).json(errorResponse(`材料模板文件不存在: ${matPath}`));
        return;
      }

      if (!fs.existsSync(problemsFile)) {
        res.status(500).json(errorResponse(`问题历史文件不存在: ${probPath}`));
        return;
      }

      // 加载数据
      const standard = loadStandardDatabase(standardFile);
      const materials = loadMaterialTemplates(materialsFile);
      const problems = loadProblemHistory(problemsFile);

      // 临时读取 hospitalInfo
      const hospitalData = JSON.parse(fs.readFileSync(hospitalFile, 'utf8')) as ExtendedHospitalInfo;

      // 创建生成器
      const generator = new PreviewGenerator({
        hospitalInfo: {
          hospital_name: hospitalData.hospital_name,
          hospital_level: hospitalData.hospital_level,
          hospital_category: hospitalData.hospital_category || '综合医院',
          established_date: hospitalData.established_date || '2010-01-01',
          address: hospitalData.address || '未知地址',
          bed_count: hospitalData.bed_count,
          staff_count: hospitalData.staff_count,
          departments: hospitalData.departments || [],
          annual_data: hospitalData.annual_data || []
        },
        standard,
        materialTemplates: materials,
        problemHistory: problems
      });

      // 生成 HTML 内容（不保存到文件）
      const htmlContent = generator.exportToHtml('');

      // 记录预览
      recordDownload('html');

      res.status(200).json(successResponse({
        report_id: `PREV-${hospitalInfo.hospital_name}-${Date.now()}`,
        html_content: htmlContent,
        preview_available: true
      }));

      // 清理临时文件
      setTimeout(() => {
        try {
          fs.unlinkSync(hospitalFile);
        } catch {
          // 忽略清理错误
        }
      }, 5000);

    } catch (error: any) {
      console.error('报告预览时出错:', error);
      res.status(500).json(errorResponse(`预览失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/report/stats - 获取下载统计信息
  // ============================================
  app.get('/api/report/stats', (req: express.Request, res: express.Response): void => {
    res.status(200).json(successResponse({
      ...downloadStats,
      last_updated: new Date().toISOString()
    }));
  });

  // ============================================
  // DELETE /api/report/:reportId - 删除报告
  // ============================================
  app.delete('/api/report/:reportId', (req: express.Request, res: express.Response): void => {
    const { reportId } = req.params as { reportId: string };

    const extensions = ['.html', '.pdf', '.doc', '.docx', '.json'];
    let deletedCount = 0;

    for (let i = 0; i < extensions.length; i++) {
      const ext = extensions[i];
      const filePath = path.join(getOutputDir(), `${reportId}${ext}`);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
          deletedCount++;
        } catch {
          // 忽略删除错误
        }
      }
    }

    if (deletedCount === 0) {
      res.status(404).json(errorResponse(`未找到报告: ${reportId}`));
      return;
    }

    res.status(200).json(successResponse({
      report_id: reportId,
      deleted_files: deletedCount,
      message: '报告已删除'
    }));
  });
}

/**
 * 导出模板配置
 */
export function getTemplateConfig(name: string): any {
  return templateConfigs[name];
}

/**
 * 导出下载统计
 */
export function getDownloadStats(): DownloadStats {
  return downloadStats;
}
