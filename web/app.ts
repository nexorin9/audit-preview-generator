/**
 * 飞行检查预告生成器 - 前端应用入口
 * Audit Flight Check Preview Generator - Frontend Application Entry
 *
 * 集成所有组件并调用后端 API
 */

import React, { useState, useCallback, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

// ============================================
// 导入组件
// ============================================

import HospitalForm from './components/hospital-form';
import PreviewView from './components/preview-view';
import MaterialList from './components/material-list';
import RiskView from './components/risk-view';

// ============================================
// 类型定义
// ============================================

// API 响应类型
interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// 医院信息类型
export interface HospitalInfo {
  hospital_id?: string;
  hospital_name: string;
  hospital_level: '三级' | '二级';
  hospital_category?: string;
  established_date?: string;
  address?: string;
  bed_count: number;
  staff_count: number;
  departments?: Department[];
  annual_data?: AnnualData[];
  created_at?: string;
}

export interface Department {
  dept_id: string;
  dept_name: string;
  dept_type: string;
  bed_count: number;
  staff_count: number;
  senior_staff_count: number;
}

export interface AnnualData {
  year: number;
  outpatients: number;
  inpatients: number;
  surgeries: number;
  average_stay: number;
  bed_utilization: number;
  drug_ratio: number;
  avg_cost: number;
}

// 检查预告结果类型
export interface PreviewResult {
  header: {
    report_id: string;
    generated_at: string;
    hospital_name: string;
    hospital_level: string;
    standard_version: string;
    preview_type: string;
  };
  hospital_overview: {
    basic_info: {
      name: string;
      level: string;
      category: string;
      beds: number;
      staff: number;
      address: string;
    };
    department_summary: {
      total_departments: number;
      departments_by_type: Record<string, number>;
    };
    recent_performance: {
      year: number;
      outpatients: number;
      inpatients: number;
      surgeries: number;
      avg_stay: number;
      bed_utilization: number;
      drug_ratio: number;
      avg_cost: number;
    };
  };
  review_focus: {
    high_priority_clauses: {
      clause_id: string;
      clause_title: string;
      priority: 'high' | 'medium' | 'low';
      reason: string;
    }[];
    material_requirements: {
      material_name: string;
      status: 'pending' | 'needs补充' | 'prepared';
      required_by_clauses: string[];
      missing_items: string[];
    }[];
    risk_alerts: {
      risk_level: 'high' | 'medium' | 'low';
      risk_count: number;
      high_risk_items: {
        description: string;
        affected_clauses: string[];
        suggestions: string[];
      }[];
    };
  };
  self_check_lists: {
    category: string;
    checklist: {
      item_id: string;
      item_content: string;
      status: '未检查' | '已检查' | '有问题' | '已整改';
      notes: string;
    }[];
  }[];
  prediction: {
    pass_probability: number;
    confidence_interval: {
      min: number;
      max: number;
    };
    assessment: {
      material_completeness: number;
      history_impact: number;
      anomaly_impact: number;
      total_score: number;
      evaluation: string;
    };
  };
  recommendations: {
    priority: '紧急' | 'high' | 'medium' | 'low';
    action: string;
    estimated_effort: string;
    expected_impact: string;
  }[];
  appendices?: {
    clause_mapping: {
      clause_id: string;
      clause_title: string;
      related_materials: string[];
      possible_problems: string[];
    }[];
    problem_index: {
      problem_type: string;
      count: number;
      affected_clauses: string[];
    }[];
  };
}

// 风险扫描结果类型
export interface RiskAnalysisResult {
  total_risks: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  by_category: Record<string, any[]>;
  by_level: Record<string, any[]>;
  top_warnings: any[];
  summary: {
    risk_score: number;
    pass_prob_adjustment: number;
    critical_issues: string[];
    recommendations: string[];
  };
}

// ============================================
// API 客户端
// ============================================

const API_BASE_URL = '/api';

/**
 * API 客户端
 */
class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  /**
   * 生成检查预告
   */
  async generatePreview(hospitalInfo: HospitalInfo): Promise<PreviewResult> {
    const response = await fetch(`${this.baseUrl}/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        hospitalInfo,
        standardPath: './data/standard-三级医院.json',
        materialsPath: './data/material-template.json',
        problemsPath: './data/problem-history.json',
      }),
    });

    const result: ApiResponse<PreviewResult> = await response.json();

    if (!result.success) {
      throw new Error(result.error || '生成检查预告失败');
    }

    if (!result.data) {
      throw new Error('生成检查预告失败：未返回数据');
    }

    return result.data;
  }

  /**
   * 查询已生成的预告
   */
  async getPreviewById(id: string): Promise<PreviewResult> {
    const response = await fetch(`${this.baseUrl}/preview/${id}`);

    const result: ApiResponse<PreviewResult> = await response.json();

    if (!result.success) {
      throw new Error(result.error || '查询预告失败');
    }

    if (!result.data) {
      throw new Error('查询预告失败：未返回数据');
    }

    return result.data;
  }

  /**
   * 上传医院信息
   */
  async uploadHospital(hospitalInfo: HospitalInfo): Promise<HospitalInfo> {
    const response = await fetch(`${this.baseUrl}/hospital`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(hospitalInfo),
    });

    const result: ApiResponse<HospitalInfo> = await response.json();

    if (!result.success) {
      throw new Error(result.error || '上传医院信息失败');
    }

    if (!result.data) {
      throw new Error('上传医院信息失败：未返回数据');
    }

    return result.data;
  }

  /**
   * 获取统计信息
   */
  async getStatistics(): Promise<any> {
    const response = await fetch(`${this.baseUrl}/statistics`);

    const result: ApiResponse<any> = await response.json();

    if (!result.success) {
      throw new Error(result.error || '获取统计信息失败');
    }

    return result.data;
  }
}

// 全局 API 客户端实例
const apiClient = new ApiClient();

// ============================================
// 应用状态管理
// ============================================

type ViewState = 'form' | 'preview' | 'materials' | 'risk';

interface AppState {
  view: ViewState;
  hospitalInfo: HospitalInfo | null;
  previewResult: PreviewResult | null;
  riskResult: RiskAnalysisResult | null;
  loading: boolean;
  error: string | null;
  materialList: any[];
}

// ============================================
// 主应用组件
// ============================================

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    view: 'form',
    hospitalInfo: null,
    previewResult: null,
    riskResult: null,
    loading: false,
    error: null,
    materialList: [],
  });

  // 清除错误
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // 切换视图
  const switchView = useCallback((view: ViewState) => {
    setState(prev => ({ ...prev, view, error: null }));
  }, []);

  // 处理医院信息提交
  const handleHospitalSubmit = useCallback(async (hospitalInfo: HospitalInfo) => {
    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      // 上传医院信息
      const savedHospital = await apiClient.uploadHospital(hospitalInfo);

      // 生成检查预告
      const previewResult = await apiClient.generatePreview(savedHospital);

      setState(prev => ({
        ...prev,
        hospitalInfo: savedHospital,
        previewResult,
        view: 'preview',
        loading: false,
      }));
    } catch (error: any) {
      console.error('提交医院信息失败:', error);
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || '提交医院信息失败',
      }));
    }
  }, []);

  // 重新生成预告
  const handleRegenerate = useCallback(async () => {
    if (!state.hospitalInfo) return;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const previewResult = await apiClient.generatePreview(state.hospitalInfo);
      setState(prev => ({
        ...prev,
        previewResult,
        loading: false,
      }));
    } catch (error: any) {
      console.error('重新生成预告失败:', error);
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || '重新生成预告失败',
      }));
    }
  }, [state.hospitalInfo]);

  // 处理材料状态变更
  const handleMaterialStatusChange = useCallback((materialName: string, status: 'pending' | 'needs补充' | 'prepared') => {
    console.log(`Material status changed: ${materialName} -> ${status}`);
    // 在实际应用中，这里会调用 API 更新状态
  }, []);

  // 获取检查预告数据
  const getPreviewData = useCallback((): PreviewResult | null => {
    return state.previewResult;
  }, [state.previewResult]);

  // 获取风险扫描数据
  const getRiskData = useCallback((): RiskAnalysisResult | null => {
    // 模拟风险扫描数据
    if (!state.previewResult) return null;

    return {
      total_risks: state.previewResult.review_focus.risk_alerts.risk_count,
      high_risk_count: state.previewResult.review_focus.risk_alerts.risk_level === 'high' ? state.previewResult.review_focus.risk_alerts.risk_count : 0,
      medium_risk_count: state.previewResult.review_focus.risk_alerts.risk_level === 'medium' ? state.previewResult.review_focus.risk_alerts.risk_count : 0,
      low_risk_count: state.previewResult.review_focus.risk_alerts.risk_level === 'low' ? state.previewResult.review_focus.risk_alerts.risk_count : 0,
      by_category: {},
      by_level: {
        high: state.previewResult.review_focus.risk_alerts.high_risk_items.map((item, index) => ({
          id: `risk-${index}`,
          risk_type: 'compliance' as any,
          risk_level: state.previewResult?.review_focus.risk_alerts.risk_level as any,
          description: item.description,
          impact_clauses: item.affected_clauses,
          related_clauses: item.affected_clauses,
          severity: 8,
          suggestion: item.suggestions[0] || '请立即整改',
          tag: '风险预警',
        })),
        medium: [],
        low: [],
      },
      top_warnings: state.previewResult.review_focus.risk_alerts.high_risk_items,
      summary: {
        risk_score: 100 - state.previewResult.prediction.pass_probability,
        pass_prob_adjustment: -state.previewResult.prediction.pass_probability * 0.1,
        critical_issues: state.previewResult.review_focus.risk_alerts.high_risk_items.map(item => item.description),
        recommendations: state.previewResult.recommendations.map(r => r.action),
      },
    };
  }, [state.previewResult]);

  // 渲染加载状态
  const renderLoading = useCallback(() => {
    if (!state.loading) return null;

    return (
      <div className="loading-overlay">
        <div className="loading-spinner">
          <div className="spinner-circle" />
          <div className="spinner-circle" />
          <div className="spinner-circle" />
        </div>
        <p className="loading-text">正在处理，请稍候...</p>
      </div>
    );
  }, [state.loading]);

  // 渲染错误提示
  const renderError = useCallback(() => {
    if (!state.error) return null;

    return (
      <div className="error-banner">
        <div className="error-content">
          <span className="error-icon">⚠️</span>
          <span className="error-message">{state.error}</span>
        </div>
        <button
          type="button"
          className="error-close"
          onClick={clearError}
          aria-label="关闭错误提示"
        >
          ×
        </button>
      </div>
    );
  }, [state.error, clearError]);

  // 渲染导航栏
  const renderNavbar = useCallback(() => {
    if (state.view === 'form') return null;

    const navItems: { id: ViewState; label: string }[] = [
      { id: 'preview', label: '检查预告' },
      { id: 'materials', label: '材料清单' },
      { id: 'risk', label: '风险扫描' },
    ];

    return (
      <nav className="app-nav">
        <div className="nav-brand">
          <span className="nav-icon">🛡️</span>
          <span className="nav-title">飞行检查预告生成器</span>
        </div>
        <div className="nav-items">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${state.view === item.id ? 'active' : ''}`}
              onClick={() => switchView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {state.hospitalInfo && (
          <div className="nav-hospital">
            <span className="hospital-name">{state.hospitalInfo.hospital_name}</span>
            <span className="hospital-level">{state.hospitalInfo.hospital_level}</span>
          </div>
        )}
      </nav>
    );
  }, [state.view, state.hospitalInfo, switchView]);

  // 渲染返回按钮
  const renderBackButton = useCallback(() => {
    if (state.view === 'form') return null;

    return (
      <button
        type="button"
        className="btn-back"
        onClick={() => switchView('form')}
      >
        ← 返回表单
      </button>
    );
  }, [state.view, switchView]);

  // ============================================
  // 视图渲染
  // ============================================

  // 渲染表单视图
  const renderFormView = useCallback(() => {
    return (
      <div className="form-container">
        <header className="form-header">
          <h1 className="form-title">录入医院信息</h1>
          <p className="form-subtitle">
            填写医院基本信息，系统将自动生成飞行检查预告报告
          </p>
        </header>

        <div className="form-content">
          <HospitalForm onSubmit={handleHospitalSubmit} />
        </div>

        {renderError()}
      </div>
    );
  }, [handleHospitalSubmit, renderError]);

  // 渲染检查预告视图
  const renderPreviewView = useCallback(() => {
    const data = getPreviewData();
    if (!data) return null;

    return (
      <div className="preview-container">
        <header className="preview-header">
          <h1 className="preview-title">检查预告报告</h1>
          <div className="preview-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRegenerate}
            >
              重新生成
            </button>
          </div>
        </header>

        <main className="preview-main">
          <PreviewView data={data} />
        </main>

        {renderError()}
      </div>
    );
  }, [getPreviewData, handleRegenerate, renderError]);

  // 渲染材料清单视图
  const renderMaterialsView = useCallback(() => {
    const data = getPreviewData();
    if (!data) return null;

    // 将材料需求转换为材料列表组件所需的格式
    const materials = data.review_focus.material_requirements.map((req, index) => ({
      id: `mat-${index}`,
      name: req.material_name,
      category: '制度文件类',
      description: `评审所需材料：${req.material_name}`,
      requiredSections: req.required_by_clauses,
      commonMissingItems: req.missing_items,
      scoringPoints: 5,
      relatedClauses: req.required_by_clauses,
      status: req.status === 'prepared' ? 'prepared' : req.status === 'needs补充' ? 'under-review' : 'not-prepared',
    }));

    return (
      <div className="materials-container">
        <header className="materials-header">
          <h1 className="materials-title">材料准备清单</h1>
          <p className="materials-subtitle">
            根据评审条款，系统为您生成了以下材料准备清单
          </p>
        </header>

        <main className="materials-main">
          <MaterialList
            materials={materials}
            onStatusChange={handleMaterialStatusChange}
          />
        </main>

        {renderError()}
      </div>
    );
  }, [getPreviewData, handleMaterialStatusChange, renderError]);

  // 渲染风险扫描视图
  const renderRiskView = useCallback(() => {
    const data = getRiskData();
    if (!data) return null;

    // 将 previewResult 中的风险数据转换为 RiskView 所需格式
    const riskItems = state.previewResult?.review_focus.risk_alerts.high_risk_items.map(
      (item, index) => ({
        id: `risk-${index}`,
        risk_type: 'compliance' as any,
        risk_level: state.previewResult?.review_focus.risk_alerts.risk_level as any,
        description: item.description,
        impact_clauses: item.affected_clauses,
        related_clauses: item.affected_clauses,
        severity: 8,
        suggestion: item.suggestions[0] || '请立即整改',
        tag: '风险预警',
      })
    ) || [];

    const riskResult: RiskAnalysisResult = {
      ...data,
      by_category: {
        compliance: riskItems,
        quality: [],
        safety: [],
        management: [],
        staffing: [],
        material: [],
        system: [],
        data: [],
      },
      by_level: {
        high: riskItems,
        medium: [],
        low: [],
      },
      top_warnings: riskItems,
    };

    return (
      <div className="risk-container">
        <header className="risk-header">
          <h1 className="risk-title">风险扫描结果</h1>
          <p className="risk-subtitle">
            系统基于医院数据和历史问题，为您识别了潜在风险点
          </p>
        </header>

        <main className="risk-main">
          <RiskView data={riskResult} />
        </main>

        {renderError()}
      </div>
    );
  }, [getRiskData, state.previewResult, renderError]);

  // 渲染主内容
  const renderMainContent = useCallback(() => {
    switch (state.view) {
      case 'form':
        return renderFormView();
      case 'preview':
        return renderPreviewView();
      case 'materials':
        return renderMaterialsView();
      case 'risk':
        return renderRiskView();
      default:
        return null;
    }
  }, [state.view, renderFormView, renderPreviewView, renderMaterialsView, renderRiskView]);

  // ============================================
  // 主渲染
  // ============================================

  return (
    <div className="app-container">
      {renderLoading()}
      {renderNavbar()}
      {renderBackButton()}
      <div className="app-main">
        {renderMainContent()}
      </div>
    </div>
  );
};

// ============================================
// 样式注入
// ============================================

const injectStyles = () => {
  const style = document.createElement('style');
  style.textContent = `
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #f5f5f5;
      color: #333;
      line-height: 1.6;
    }

    /* 应用容器 */
    .app-container {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }

    /* 加载覆盖层 */
    .loading-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .loading-spinner {
      display: flex;
      gap: 8px;
    }

    .spinner-circle {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #1890ff;
      animation: bounce 0.6s infinite alternate;
    }

    .spinner-circle:nth-child(2) {
      animation-delay: 0.2s;
    }

    .spinner-circle:nth-child(3) {
      animation-delay: 0.4s;
    }

    @keyframes bounce {
      0% { transform: translateY(0); }
      100% { transform: translateY(-10px); }
    }

    .loading-text {
      color: #fff;
      margin-left: 20px;
      font-size: 16px;
    }

    /* 错误横幅 */
    .error-banner {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      background: #fff1f0;
      border-bottom: 1px solid #ffa39e;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      z-index: 1001;
    }

    .error-content {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #ff4d4f;
    }

    .error-icon {
      font-size: 20px;
    }

    .error-message {
      font-size: 14px;
    }

    .error-close {
      background: none;
      border: none;
      font-size: 20px;
      cursor: pointer;
      color: #999;
    }

    /* 导航栏 */
    .app-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      height: 64px;
      background: #fff;
      border-bottom: 1px solid #e8e8e8;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    .nav-brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: bold;
      font-size: 18px;
      color: #1890ff;
    }

    .nav-icon {
      font-size: 24px;
    }

    .nav-title {
      font-size: 16px;
    }

    .nav-items {
      display: flex;
      gap: 12px;
    }

    .nav-item {
      padding: 8px 16px;
      border: none;
      background: none;
      cursor: pointer;
      color: #666;
      border-radius: 4px;
      transition: all 0.2s;
    }

    .nav-item:hover {
      background: #f5f5f5;
      color: #1890ff;
    }

    .nav-item.active {
      background: #e6f7ff;
      color: #1890ff;
      font-weight: 500;
    }

    .nav-hospital {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 14px;
    }

    .hospital-name {
      color: #333;
    }

    .hospital-level {
      padding: 2px 8px;
      background: #e6f7ff;
      color: #1890ff;
      border-radius: 4px;
    }

    /* 返回按钮 */
    .btn-back {
      position: fixed;
      bottom: 24px;
      left: 24px;
      padding: 10px 20px;
      background: #fff;
      border: 1px solid #e8e8e8;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      transition: all 0.2s;
    }

    .btn-back:hover {
      background: #f5f5f5;
      border-color: #1890ff;
      color: #1890ff;
    }

    /* 主内容区 */
    .app-main {
      flex: 1;
      padding: 24px;
      max-width: 1400px;
      margin: 0 auto;
      width: 100%;
    }

    /* 表单容器 */
    .form-container {
      max-width: 900px;
      margin: 0 auto;
    }

    .form-header {
      margin-bottom: 32px;
      text-align: center;
    }

    .form-title {
      font-size: 28px;
      color: #333;
      margin-bottom: 8px;
    }

    .form-subtitle {
      color: #666;
      font-size: 14px;
    }

    .form-content {
      background: #fff;
      padding: 32px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    /* 预览容器 */
    .preview-container {
      max-width: 1400px;
    }

    .preview-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
    }

    .preview-title {
      font-size: 24px;
      color: #333;
    }

    .preview-actions {
      display: flex;
      gap: 12px;
    }

    .preview-main {
      background: #fff;
      padding: 24px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    /* 材料容器 */
    .materials-container {
      max-width: 1400px;
    }

    .materials-header {
      margin-bottom: 24px;
    }

    .materials-title {
      font-size: 24px;
      color: #333;
      margin-bottom: 8px;
    }

    .materials-subtitle {
      color: #666;
      font-size: 14px;
    }

    .materials-main {
      background: #fff;
      padding: 24px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    /* 风险容器 */
    .risk-container {
      max-width: 1400px;
    }

    .risk-header {
      margin-bottom: 24px;
    }

    .risk-title {
      font-size: 24px;
      color: #333;
      margin-bottom: 8px;
    }

    .risk-subtitle {
      color: #666;
      font-size: 14px;
    }

    .risk-main {
      background: #fff;
      padding: 24px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    /* 按钮样式 */
    .btn-primary {
      padding: 10px 24px;
      background: #1890ff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      color: #fff;
      transition: all 0.2s;
    }

    .btn-primary:hover {
      background: #40a9ff;
    }

    .btn-secondary {
      padding: 10px 24px;
      background: #fff;
      border: 1px solid #e8e8e8;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      color: #333;
      transition: all 0.2s;
    }

    .btn-secondary:hover {
      background: #f5f5f5;
      border-color: #1890ff;
    }

    .btn-cancel {
      padding: 10px 24px;
      background: #fff;
      border: 1px solid #e8e8e8;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      color: #666;
    }

    .btn-cancel:hover {
      background: #f5f5f5;
    }

    .btn-add {
      padding: 10px 20px;
      background: #1890ff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      color: #fff;
    }

    .btn-add:hover {
      background: #40a9ff;
    }

    .btn-delete {
      padding: 4px 12px;
      background: #fff1f0;
      border: 1px solid #ff4d4f;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
      color: #ff4d4f;
    }

    .btn-delete:hover {
      background: #ffa39e;
    }

    /* 响应式 */
    @media (max-width: 768px) {
      .app-nav {
        flex-direction: column;
        height: auto;
        padding: 12px;
      }

      .nav-items {
        margin-top: 12px;
      }

      .app-main {
        padding: 12px;
      }

      .form-content,
      .preview-main,
      .materials-main,
      .risk-main {
        padding: 16px;
      }
    }
  `;
  document.head.appendChild(style);
};

// ============================================
// 应用启动
// ============================================

const initApp = () => {
  // 注入样式
  injectStyles();

  // 获取根元素
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    console.error('Root element not found');
    return;
  }

  // 渲染应用
  const root = createRoot(rootElement);
  root.render(<App />);
};

// 启动应用
initApp();

// 导出类型
export type { ApiResponse, HospitalInfo, PreviewResult };
