/**
 * 飞行检查预告生成器 - 预测分析 API 服务
 * Audit Preview Generator - Prediction Analysis API Service
 *
 * 提供通过率预测、风险扫描相关的 API 服务
 */

import express from 'express';
import * as path from 'path';
import * as fs from 'fs';

import { PassRatePredictor } from '../predictor/pass-rate';
import { RiskScanner, createRiskScanner } from '../risk/risk-scanner';
import { HospitalInfo, RiskAnalysisResult, RiskItem } from '../types';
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

// ============================================
// 数据缓存
// ============================================

// 存储预测结果（内存存储，生产环境应使用数据库）
interface PredictResult {
  hospital_name: string;
  hospital_level: string;
  pass_probability: number;
  confidence_interval: { min: number; max: number };
  risk_score: number;
  risk_level: 'high' | 'medium' | 'low';
  risk_items: RiskItem[];
  recommendations: string[];
  factors: any;
  generated_at: string;
}

interface PredictHistoryItem {
  id: string;
  hospital_name: string;
  hospital_level: string;
  pass_probability: number;
  risk_score: number;
  generated_at: string;
}

const predictCache: Record<string, PredictResult> = {};
const predictHistory: PredictHistoryItem[] = [];
const hospitalCache: Record<string, ExtendedHospitalInfo> = {};

// ============================================
// 工具函数
// ============================================

/**
 * 将 ExtendedHospitalInfo 转换为 Generator 使用的格式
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
 * 保存医院信息到临时文件
 */
function saveHospitalInfoToTemp(hospitalInfo: ExtendedHospitalInfo): string {
  const tempDir = path.resolve(__dirname, '../../../output');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const tempFile = path.join(tempDir, `hospital-${Date.now()}.json`);
  fs.writeFileSync(tempFile, JSON.stringify(hospitalInfo, null, 2), 'utf8');
  return tempFile;
}

/**
 * 计算风险等级
 */
function calculateRiskLevel(riskScore: number): 'high' | 'medium' | 'low' {
  if (riskScore >= 70) return 'high';
  if (riskScore >= 40) return 'medium';
  return 'low';
}

// ============================================
// API 端点
// ============================================

/**
 * 创建预测分析 API 路由
 */
export function createPredictApi(app: express.Application): void {
  // ============================================
  // POST /api/predict/pass-rate - 预测通过率
  // ============================================
  app.post('/api/predict/pass-rate', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { hospitalInfo, standardPath, materialsPath, problemsPath } = req.body;

      if (!hospitalInfo || !hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失'));
        return;
      }

      // 加载数据文件
      const stdPath = standardPath || './data/standard-三级医院.json';
      const matPath = materialsPath || './data/material-template.json';
      const probPath = problemsPath || './data/problem-history.json';

      const standardFile = path.resolve(__dirname, '../../../', stdPath);
      const materialsFile = path.resolve(__dirname, '../../../', matPath);
      const problemsFile = path.resolve(__dirname, '../../../', probPath);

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

      // 保存临时文件
      const hospitalFile = saveHospitalInfoToTemp(hospitalInfo);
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

      // 生成报告以获取预测结果
      const result = generator.generate();

      // 构建响应数据（基于 PreviewResult 的实际结构）
      const passRateData = {
        hospital_name: result.header.hospital_name,
        hospital_level: result.header.hospital_level,
        predicted_pass_rate: result.prediction.pass_probability,
        confidence_interval: result.prediction.confidence_interval,
        // 预测因子（从 assessment 转换）
        factors: {
          material_completeness: result.prediction.assessment.material_completeness,
          history_impact: result.prediction.assessment.history_impact,
          anomaly_impact: result.prediction.assessment.anomaly_impact,
          evaluation: result.prediction.assessment.evaluation
        },
        // 风险因子（从 review_focus 转换）
        risk_factors: result.review_focus.risk_alerts.high_risk_items?.map((item, idx) => ({
          id: `RF_${idx + 1}`,
          type: 'quality' as any,
          severity: '高' as any,
          description: item.description || '',
          impact_score: 10,
          related_criteria: item.affected_clauses || []
        })) || [],
        recommendations: result.recommendations.map(r => ({
          id: `REC_${r.action.substring(0, 5)}`,
          category: r.priority,
          content: r.action,
          priority: r.priority,
          estimated_workload: r.estimated_effort
        })),
        overall_score: result.prediction.assessment.total_score,
        expected_score: result.prediction.assessment.total_score,
        evaluation: result.prediction.assessment.evaluation,
        generated_at: result.header.generated_at
      };

      res.status(200).json(successResponse(passRateData));

      // 清理临时文件
      setTimeout(() => {
        try {
          fs.unlinkSync(hospitalFile);
        } catch {
          // 忽略清理错误
        }
      }, 5000);

    } catch (error: any) {
      console.error('预测通过率时出错:', error);
      res.status(500).json(errorResponse(`预测失败: ${error.message}`));
    }
  });

  // ============================================
  // POST /api/predict/risk - 扫描风险
  // ============================================
  app.post('/api/predict/risk', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { hospitalInfo, standardPath, materialsPath, problemsPath } = req.body;

      if (!hospitalInfo || !hospitalInfo.hospital_name || !hospitalInfo.hospital_level) {
        res.status(400).json(errorResponse('医院信息缺失'));
        return;
      }

      // 加载数据文件
      const stdPath = standardPath || './data/standard-三级医院.json';
      const matPath = materialsPath || './data/material-template.json';
      const probPath = problemsPath || './data/problem-history.json';

      const standardFile = path.resolve(__dirname, '../../../', stdPath);
      const materialsFile = path.resolve(__dirname, '../../../', matPath);
      const problemsFile = path.resolve(__dirname, '../../../', probPath);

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

      // 保存临时文件
      const hospitalFile = saveHospitalInfoToTemp(hospitalInfo);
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

      // 生成报告以获取风险扫描结果
      const result = generator.generate();

      // 构建风险扫描响应
      const riskData: RiskAnalysisResult = {
        total_risks: result.review_focus.risk_alerts.risk_count,
        high_risk_count: result.review_focus.risk_alerts.high_risk_items?.length || 0,
        medium_risk_count: 0,
        low_risk_count: 0,
        by_category: {
          compliance: [],
          quality: result.review_focus.risk_alerts.high_risk_items?.map((item, idx) => ({
            id: `RISK-${idx + 1}`,
            risk_type: 'quality' as any,
            risk_level: 'high' as any,
            description: item.description || item.affected_clauses?.join(', '),
            impact_clauses: item.affected_clauses || [],
            related_clauses: item.affected_clauses || [],
            severity: 9,
            suggestion: item.suggestions?.[0] || '请检查相关条款',
            detected_at: new Date().toISOString(),
            tag: '质量'
          })) || [],
          safety: [],
          staffing: [],
          material: [],
          system: [],
          data: [],
          management: []
        },
        by_level: {
          high: result.review_focus.risk_alerts.high_risk_items?.map((item, idx) => ({
            id: `RISK-${idx + 1}`,
            risk_type: 'quality' as any,
            risk_level: 'high' as any,
            description: item.description || item.affected_clauses?.join(', '),
            impact_clauses: item.affected_clauses || [],
            related_clauses: item.affected_clauses || [],
            severity: 9,
            suggestion: item.suggestions?.[0] || '请检查相关条款',
            detected_at: new Date().toISOString(),
            tag: '质量'
          })) || [],
          medium: [],
          low: []
        },
        top_warnings: result.review_focus.risk_alerts.high_risk_items?.map((item, idx) => ({
          id: `RISK-${idx + 1}`,
          risk_type: 'quality' as any,
          risk_level: 'high' as any,
          description: item.description || item.affected_clauses?.join(', '),
          impact_clauses: item.affected_clauses || [],
          related_clauses: item.affected_clauses || [],
          severity: 9,
          suggestion: item.suggestions?.[0] || '请检查相关条款',
          detected_at: new Date().toISOString(),
          tag: '质量'
        })) || [],
        summary: {
          risk_score: result.prediction.pass_probability < 70 ? 80 : 30,
          pass_prob_adjustment: result.prediction.pass_probability < 70 ? -20 : 0,
          critical_issues: result.review_focus.risk_alerts.high_risk_items?.map(item => item.description) || [],
          recommendations: result.recommendations.map(r => r.action)
        }
      };

      // 存储预测历史
      const predictId = `PRED-${hospitalInfo.hospital_name}-${Date.now()}`;
      predictHistory.push({
        id: predictId,
        hospital_name: hospitalData.hospital_name,
        hospital_level: hospitalData.hospital_level,
        pass_probability: result.prediction.pass_probability,
        risk_score: riskData.summary.risk_score,
        generated_at: new Date().toISOString()
      });

      // 缓存结果
      predictCache[predictId] = {
        hospital_name: hospitalData.hospital_name,
        hospital_level: hospitalData.hospital_level,
        pass_probability: result.prediction.pass_probability,
        confidence_interval: result.prediction.confidence_interval,
        risk_score: riskData.summary.risk_score,
        risk_level: calculateRiskLevel(riskData.summary.risk_score),
        risk_items: riskData.by_level.high,
        recommendations: riskData.summary.recommendations,
        factors: {
          material_completeness: result.prediction.assessment.material_completeness,
          history_impact: result.prediction.assessment.history_impact,
          anomaly_impact: result.prediction.assessment.anomaly_impact,
          evaluation: result.prediction.assessment.evaluation
        },
        generated_at: result.header.generated_at
      };

      res.status(200).json(successResponse({
        predict_id: predictId,
        ...riskData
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
      console.error('扫描风险时出错:', error);
      res.status(500).json(errorResponse(`风险扫描失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/predict/summary - 获取综合预测摘要
  // ============================================
  app.get('/api/predict/summary', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const predictId = req.query.id as string;

      if (predictId) {
        // 根据 ID 查询特定预测
        const predict = predictCache[predictId];
        if (!predict) {
          res.status(404).json(errorResponse(`未找到预测记录: ${predictId}`));
          return;
        }
        res.status(200).json(successResponse(predict));
        return;
      }

      // 返回最近的预测摘要列表
      const limit = parseInt((req.query.limit as string) || '10');
      const offset = parseInt((req.query.offset as string) || '0');

      const summaries = predictHistory
        .slice(offset, offset + limit)
        .map(h => ({
          id: h.id,
          hospital_name: h.hospital_name,
          hospital_level: h.hospital_level,
          pass_probability: h.pass_probability,
          risk_score: h.risk_score,
          risk_level: calculateRiskLevel(h.risk_score),
          generated_at: h.generated_at
        }));

      res.status(200).json(successResponse({
        total: predictHistory.length,
        limit,
        offset,
        summaries
      }));

    } catch (error: any) {
      console.error('获取预测摘要时出错:', error);
      res.status(500).json(errorResponse(`获取摘要失败: ${error.message}`));
    }
  });

  // ============================================
  // POST /api/predict/cache - 保存预测结果到缓存
  // ============================================
  app.post('/api/predict/cache', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const { predictId, predictData } = req.body;

      if (!predictId || !predictData) {
        res.status(400).json(errorResponse('缺少 predictId 或 predictData'));
        return;
      }

      predictCache[predictId] = predictData;
      predictHistory.push({
        id: predictId,
        hospital_name: predictData.hospital_name,
        hospital_level: predictData.hospital_level,
        pass_probability: predictData.pass_probability,
        risk_score: predictData.risk_score || 0,
        generated_at: predictData.generated_at || new Date().toISOString()
      });

      res.status(200).json(successResponse({
        predict_id: predictId,
        message: '预测结果已缓存'
      }));

    } catch (error: any) {
      console.error('保存预测缓存时出错:', error);
      res.status(500).json(errorResponse(`保存缓存失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/predict/history - 获取预测历史
  // ============================================
  app.get('/api/predict/history', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const limit = parseInt((req.query.limit as string) || '20');
      const offset = parseInt((req.query.offset as string) || '0');

      const total = predictHistory.length;
      const paginated = predictHistory.slice(offset, offset + limit);

      res.status(200).json(successResponse({
        total,
        limit,
        offset,
        history: paginated
      }));

    } catch (error: any) {
      console.error('获取预测历史时出错:', error);
      res.status(500).json(errorResponse(`获取历史失败: ${error.message}`));
    }
  });

  // ============================================
  // GET /api/predict/stats - 获取预测统计信息
  // ============================================
  app.get('/api/predict/stats', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const totalPredictions = predictHistory.length;

      // 计算统计数据
      let avgPassRate = 0;
      let minPassRate = 100;
      let maxPassRate = 0;
      let totalRiskScore = 0;

      if (totalPredictions > 0) {
        const passRates = predictHistory.map(h => h.pass_probability);
        avgPassRate = Math.round(passRates.reduce((a, b) => a + b, 0) / totalPredictions);
        minPassRate = Math.min(...passRates);
        maxPassRate = Math.max(...passRates);

        const riskScores = predictHistory.map(h => h.risk_score || 0);
        totalRiskScore = riskScores.reduce((a, b) => a + b, 0);
      }

      // 按风险等级统计
      const byRiskLevel = {
        high: predictHistory.filter(h => (h.risk_score || 0) >= 70).length,
        medium: predictHistory.filter(h => (h.risk_score || 0) >= 40 && (h.risk_score || 0) < 70).length,
        low: predictHistory.filter(h => (h.risk_score || 0) < 40).length
      };

      // 按通过率区间统计
      const byPassRate = {
        excellent: predictHistory.filter(h => h.pass_probability >= 85).length,
        good: predictHistory.filter(h => h.pass_probability >= 70 && h.pass_probability < 85).length,
        fair: predictHistory.filter(h => h.pass_probability >= 60 && h.pass_probability < 70).length,
        poor: predictHistory.filter(h => h.pass_probability < 60).length
      };

      res.status(200).json(successResponse({
        total_predictions: totalPredictions,
        avg_pass_rate: avgPassRate,
        min_pass_rate: minPassRate,
        max_pass_rate: maxPassRate,
        avg_risk_score: totalPredictions > 0 ? Math.round(totalRiskScore / totalPredictions) : 0,
        by_risk_level: byRiskLevel,
        by_pass_rate: byPassRate,
        last_updated: new Date().toISOString()
      }));

    } catch (error: any) {
      console.error('获取预测统计信息时出错:', error);
      res.status(500).json(errorResponse(`获取统计失败: ${error.message}`));
    }
  });

  // ============================================
  // DELETE /api/predict/:id - 删除预测结果
  // ============================================
  app.delete('/api/predict/:id', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const id = req.params.id as string;

      if (predictCache[id]) {
        delete predictCache[id];
        const index = predictHistory.findIndex(h => h.id === id);
        if (index > -1) {
          predictHistory.splice(index, 1);
        }
        res.status(200).json(successResponse({
          predict_id: id,
          message: '预测结果已删除'
        }));
        return;
      }

      res.status(404).json(errorResponse(`未找到预测记录: ${id}`));

    } catch (error: any) {
      console.error('删除预测结果时出错:', error);
      res.status(500).json(errorResponse(`删除失败: ${error.message}`));
    }
  });
}

/**
 * 导出缓存数据（用于调试或扩展）
 */
export function getPredictCache(): Record<string, PredictResult> {
  return predictCache;
}

export function getPredictHistory(): PredictHistoryItem[] {
  return predictHistory;
}
