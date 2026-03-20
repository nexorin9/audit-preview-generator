/**
 * 飞行检查预告生成器 - 核心 API 服务
 * Audit Preview Generator - Core API Service
 *
 * 提供检查预告生成、查询、医院信息管理等 RESTful API
 */

import express from 'express';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

import { PreviewGenerator, loadStandardDatabase, loadMaterialTemplates, loadProblemHistory } from '../generator/preview-generator';

// 扩展的医院信息类型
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

interface PreviewRequest {
  hospitalInfo: ExtendedHospitalInfo;
  standardPath?: string;
  materialsPath?: string;
  problemsPath?: string;
}

interface PreviewResponse {
  report_id: string;
  hospital_name: string;
  hospital_level: string;
  pass_probability: number;
  confidence_interval: { min: number; max: number };
  high_priority_clauses: Array<{ clause_id: string; clause_title: string; priority: string; reason: string }>;
  risk_alerts: {
    risk_level: 'high' | 'medium' | 'low';
    risk_count: number;
    high_risk_items: Array<{ description: string; affected_clauses: string[]; suggestions: string[] }>;
  };
  recommendations: Array<{ priority: string; action: string; estimated_effort: string; expected_impact: string }>;
}

interface PreviewListItem {
  id: string;
  hospital_name: string;
  hospital_level: string;
  generated_at: string;
  pass_probability: number;
}

// 存储已生成的预告（内存存储，生产环境应使用数据库）
const previewCache: Record<string, PreviewResponse> = {};
const hospitalCache: Record<string, ExtendedHospitalInfo> = {};

/**
 * 工具函数：将 ExtendedHospitalInfo 转换为 Generator 使用的格式
 */
function toHospitalInfo(info: ExtendedHospitalInfo): any {
  return {
    hospital_name: info.hospital_name,
    hospital_level: info.hospital_level,
    hospital_category: info.hospital_category || '综合医院',
    established_date: info.established_date || '2010-01-01',
    address: info.address || '未知地址',
    bed_count: info.bed_count,
    staff_count: info.staff_count,
    departments: info.departments || [],
    annual_data: info.annual_data || []
  };
}

/**
 * 工具函数：创建成功响应
 */
function successResponse<T>(data: T): ApiResponse<T> {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString()
  };
}

/**
 * 工具函数：创建错误响应
 */
function errorResponse(message: string): ApiResponse<never> {
  return {
    success: false,
    error: message,
    timestamp: new Date().toISOString()
  };
}

/**
 * 创建 Express 应用并配置 API 路由
 */
export function createApiServer(port: number = 3000): { app: express.Application; previewCache: any; hospitalCache: any } {
  const app = express();

  // 中间件配置
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // CORS 配置
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(200).end();
      return;
    }

    next();
  });

  // 日志中间件
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    const startTime = Date.now();
    const logMessage = `[${new Date().toISOString()}] ${req.method} ${req.path}`;

    console.log(logMessage);

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      console.log(`  <- ${res.statusCode} ${req.path} (${duration}ms)`);
    });

    next();
  });

  // ============================================
  // 健康检查端点
  // ============================================
  app.get('/health', (req: express.Request, res: express.Response) => {
    res.json(successResponse({
      status: 'ok',
      service: 'audit-preview-generator',
      timestamp: new Date().toISOString()
    }));
  });

  // ============================================
  // POST /api/preview - 生成检查预告
  // ============================================
  app.post('/api/preview', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { hospitalInfo, standardPath, materialsPath, problemsPath } = req.body as PreviewRequest;

      if (!hospitalInfo || !hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失：缺少 hospital_name 或 hospital_level'));
        return;
      }

      // 加载数据文件
      const stdPath = standardPath || './data/standard-三级医院.json';
      const matPath = materialsPath || './data/material-template.json';
      const probPath = problemsPath || './data/problem-history.json';

      // 检查文件是否存在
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
      const hospitalData = toHospitalInfo(hospitalInfo);

      // 创建生成器
      const generator = new PreviewGenerator({
        hospitalInfo: hospitalData,
        standard,
        materialTemplates: materials,
        problemHistory: problems
      });

      // 生成报告
      const result = generator.generate();

      // 构建 API 响应数据
      const apiResponse: PreviewResponse = {
        report_id: result.header.report_id,
        hospital_name: result.header.hospital_name,
        hospital_level: result.header.hospital_level,
        pass_probability: result.prediction.pass_probability,
        confidence_interval: result.prediction.confidence_interval,
        high_priority_clauses: result.review_focus.high_priority_clauses,
        risk_alerts: result.review_focus.risk_alerts,
        recommendations: result.recommendations.map(r => ({
          priority: r.priority === '紧急' ? 'high' : r.priority,
          action: r.action,
          estimated_effort: r.estimated_effort,
          expected_impact: r.expected_impact
        }))
      };

      // 缓存结果
      const reportId = result.header.report_id;
      previewCache[reportId] = apiResponse;

      // 生成 HTML 文件
      const htmlPath = path.resolve(__dirname, '../../output', `${reportId}.html`);
      const jsonPath = path.resolve(__dirname, '../../output', `${reportId}.json`);

      // 确保 output 目录存在
      const outputDir = path.dirname(htmlPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      generator.exportToJson(jsonPath);
      generator.exportToHtml(htmlPath);

      res.status(200).json(successResponse({
        ...apiResponse,
        html_path: `output/${reportId}.html`,
        json_path: `output/${reportId}.json`
      }));

    } catch (error: any) {
      console.error('生成检查预告时出错:', error);
      res.status(500).json(errorResponse(`生成失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/preview/:id - 查询已生成的预告
  // ============================================
  app.get('/api/preview/:id', (req: express.Request, res: express.Response): void => {
    const { id } = req.params as { id: string };
    const preview = previewCache[id!];

    if (!preview) {
      res.status(404).json(errorResponse(`未找到报告 ID: ${id}`));
      return;
    }

    res.status(200).json(successResponse(preview));
  });

  // ============================================
  // GET /api/preview/list - 获取预告列表
  // ============================================
  app.get('/api/preview/list', (req: express.Request, res: express.Response) => {
    const limit = parseInt((req.query.limit as string) || '20');
    const offset = parseInt((req.query.offset as string) || '0');

    const previews: PreviewListItem[] = Object.entries(previewCache).map(([id, preview]) => ({
      id,
      hospital_name: preview.hospital_name,
      hospital_level: preview.hospital_level,
      generated_at: (id.split('-').pop() || new Date().toISOString()) as string,
      pass_probability: preview.pass_probability
    })).sort((a, b) => b.pass_probability - a.pass_probability);

    const paginated = previews.slice(offset, offset + limit);

    res.status(200).json(successResponse({
      total: previews.length,
      limit,
      offset,
      previews: paginated
    }));
  });

  // ============================================
  // POST /api/hospital - 上传医院信息
  // ============================================
  app.post('/api/hospital', (req: express.Request, res: express.Response): void => {
    try {
      const hospitalInfo = req.body as ExtendedHospitalInfo;

      if (!hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失'));
        return;
      }

      const hospitalId = uuidv4();
      const hospitalData = {
        ...hospitalInfo,
        hospital_id: hospitalId,
        created_at: new Date().toISOString()
      };

      hospitalCache[hospitalId] = hospitalData;

      res.status(201).json(successResponse({
        hospital_id: hospitalId,
        hospital_name: hospitalInfo.hospital_name,
        created_at: hospitalData.created_at
      }));

    } catch (error: any) {
      res.status(500).json(errorResponse(`保存医院信息失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/hospital/:id - 查询医院信息
  // ============================================
  app.get('/api/hospital/:id', (req: express.Request, res: express.Response): void => {
    const { id } = req.params as { id: string };
    const hospital = hospitalCache[id!];

    if (!hospital) {
      res.status(404).json(errorResponse(`未找到医院 ID: ${id}`));
      return;
    }

    res.status(200).json(successResponse(hospital));
  });

  // ============================================
  // GET /api/standard - 获取评审标准信息
  // ============================================
  app.get('/api/standard', (req: express.Request, res: express.Response) => {
    try {
      const standardFile = path.resolve(__dirname, '../../data/standard-三级医院.json');

      if (!fs.existsSync(standardFile)) {
        // 尝试相对路径
        const relativePath = path.resolve(process.cwd(), 'data/standard-三级医院.json');
        if (fs.existsSync(relativePath)) {
          // 返回标准文件路径信息
          res.status(200).json(successResponse({
            path: './data/standard-三级医院.json',
            available: true
          }));
        } else {
          res.status(500).json(errorResponse('评审标准文件不存在'));
        }
      } else {
        const standard = loadStandardDatabase(standardFile);
        res.status(200).json(successResponse({
          path: './data/standard-三级医院.json',
          version: standard.version,
          total_chapters: standard.total_chapters,
          available: true
        }));
      }
    } catch (error: any) {
      res.status(500).json(errorResponse(`获取标准信息失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/statistics - 获取统计信息
  // ============================================
  app.get('/api/statistics', (req: express.Request, res: express.Response) => {
    const totalPreviews = Object.keys(previewCache).length;
    const totalHospitals = Object.keys(hospitalCache).length;

    let avgPassRate = 0;
    if (totalPreviews > 0) {
      const sum = Object.values(previewCache).reduce((acc, p) => acc + p.pass_probability, 0);
      avgPassRate = Math.round(sum / totalPreviews);
    }

    res.status(200).json(successResponse({
      total_previews: totalPreviews,
      total_hospitals: totalHospitals,
      avg_pass_rate: avgPassRate,
      cache_size: JSON.stringify(previewCache).length
    }));
  });

  // ============================================
  // 错误处理中间件
  // ============================================
  app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('服务器错误:', err);
    res.status(500).json(errorResponse(`服务器内部错误: ${err.message}`));
  });

  // 404 处理
  app.use((req: express.Request, res: express.Response) => {
    res.status(404).json(errorResponse(`未找到路由: ${req.path}`));
  });

  return { app, previewCache, hospitalCache };
}

/**
 * 启动 API 服务器
 */
export function startApiServer(port: number = 3000): { server: express.Application; previewCache: any; hospitalCache: any } {
  const { app } = createApiServer(port);

  app.listen(port, '0.0.0.0', () => {
    console.log(`\n========================================`);
    console.log(`API 服务器已启动`);
    console.log(`  基础 URL: http://localhost:${port}`);
    console.log(`  端口: ${port}`);
    console.log(`  启动时间: ${new Date().toISOString()}`);
    console.log(`========================================\n`);
    console.log('可用 API 端点:');
    console.log(`  GET  /health                    - 健康检查`);
    console.log(`  POST /api/preview               - 生成检查预告`);
    console.log(`  GET  /api/preview/:id           - 查询预告详情`);
    console.log(`  GET  /api/preview/list          - 获取预告列表`);
    console.log(`  POST /api/hospital              - 上传医院信息`);
    console.log(`  GET  /api/hospital/:id          - 查询医院信息`);
    console.log(`  GET  /api/standard              - 获取评审标准信息`);
    console.log(`  GET  /api/statistics            - 获取统计信息`);
    console.log(`\n`);
  });

  return { server: app, previewCache, hospitalCache };
}

// 如果直接运行此文件，启动服务器
if (require.main === module) {
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
  startApiServer(PORT);
}

// 导出类型
export type { ApiResponse, PreviewRequest, PreviewResponse, PreviewListItem };
