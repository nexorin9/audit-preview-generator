/**
 * 检查预告展示组件
 * Preview View Component
 *
 * 展示检查预告结果，包含评分、风险预警、自查清单等
 */

import React, { useState, useCallback } from 'react';

// ============================================
// 类型定义（从后端导入或复制）
// ============================================

// 检查预告结果相关类型
export interface HighPriorityClause {
  clause_id: string;
  clause_title: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
}

export interface MaterialRequirement {
  material_name: string;
  status: 'pending' | 'needs补充' | 'prepared';
  required_by_clauses: string[];
  missing_items: string[];
}

export interface HighRiskItem {
  description: string;
  affected_clauses: string[];
  suggestions: string[];
}

export interface RiskAlerts {
  risk_level: 'high' | 'medium' | 'low';
  risk_count: number;
  high_risk_items: HighRiskItem[];
}

export interface ReviewFocus {
  high_priority_clauses: HighPriorityClause[];
  material_requirements: MaterialRequirement[];
  risk_alerts: RiskAlerts;
}

export interface SelfCheckItem {
  item_id: string;
  item_content: string;
  status: '未检查' | '已检查' | '有问题' | '已整改';
  notes: string;
}

export interface SelfCheckList {
  category: string;
  checklist: SelfCheckItem[];
}

export interface PredictionAssessment {
  material_completeness: number;
  history_impact: number;
  anomaly_impact: number;
  total_score: number;
  evaluation: string;
}

export interface Prediction {
  pass_probability: number;
  confidence_interval: {
    min: number;
    max: number;
  };
  assessment: PredictionAssessment;
}

export interface Recommendation {
  priority: '紧急' | 'high' | 'medium' | 'low';
  action: string;
  estimated_effort: string;
  expected_impact: string;
}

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
  review_focus: ReviewFocus;
  self_check_lists: SelfCheckList[];
  prediction: Prediction;
  recommendations: Recommendation[];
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

// ============================================
// 风险等级样式配置
// ============================================

const RISK_LEVEL_CONFIG = {
  high: {
    label: '高风险',
    color: 'risk-high',
    backgroundColor: 'rgba(255, 77, 79, 0.1)',
    borderColor: '#ff4d4f',
    icon: '⚠️'
  },
  medium: {
    label: '中风险',
    color: 'risk-medium',
    backgroundColor: 'rgba(250, 173, 20, 0.1)',
    borderColor: '#faad14',
    icon: '❗'
  },
  low: {
    label: '低风险',
    color: 'risk-low',
    backgroundColor: 'rgba(82, 196, 26, 0.1)',
    borderColor: '#52c41a',
    icon: 'ℹ️'
  }
};

const PRIORITY_CONFIG = {
  high: {
    label: '高优先级',
    backgroundColor: 'rgba(255, 77, 79, 0.1)',
    borderColor: '#ff4d4f'
  },
  medium: {
    label: '中优先级',
    backgroundColor: 'rgba(250, 173, 20, 0.1)',
    borderColor: '#faad14'
  },
  low: {
    label: '低优先级',
    backgroundColor: 'rgba(82, 196, 26, 0.1)',
    borderColor: '#52c41a'
  }
};

// ============================================
// 子组件：通过率进度条
// ============================================

interface PassRateProgressProps {
  passProbability: number;
  confidenceInterval: { min: number; max: number };
  assessment: PredictionAssessment;
}

const PassRateProgress: React.FC<PassRateProgressProps> = ({
  passProbability,
  confidenceInterval,
  assessment
}) => {
  // 根据分数确定颜色
  const getScoreColor = useCallback((score: number): string => {
    if (score >= 75) return '#52c41a'; // green
    if (score >= 60) return '#faad14'; // yellow
    return '#ff4d4f'; // red
  }, []);

  const scoreColor = getScoreColor(passProbability);

  return (
    <div className="pass-rate-section">
      <h4 className="section-subtitle">通过率预测</h4>
      <div className="pass-rate-container">
        <div className="pass-rate-display">
          <span
            className="pass-rate-value"
            style={{ color: scoreColor }}
          >
            {passProbability}%
          </span>
          <span className="pass-rate-label">通过概率</span>
        </div>
      </div>
      <div className="confidence-interval">
        <span className="label">信心区间：</span>
        <span style={{ color: scoreColor }}>
          {confidenceInterval.min}% - {confidenceInterval.max}%
        </span>
      </div>
      <div className="assessment-text">
        <span className="label">评估结果：</span>
        <span>{assessment.evaluation}</span>
      </div>
      <div className="score-breakdown">
        <h5>得分构成：</h5>
        <ul>
          <li>
            材料完整性：<span>{assessment.material_completeness}分</span>
          </li>
          <li>
            历史问题影响：<span>{assessment.history_impact}分</span>
          </li>
          <li>
            异常指标影响：<span>{assessment.anomaly_impact}分</span>
          </li>
          <li className="total">
            当前总分：<span>{assessment.total_score}分</span>
          </li>
        </ul>
      </div>
    </div>
  );
};

// ============================================
// 子组件：风险预警卡片
// ============================================

interface RiskAlertsProps {
  riskAlerts: RiskAlerts;
  onToggleDetails?: (itemId: string) => void;
  expandedItems?: Set<string>;
}

const RiskAlertsCard: React.FC<RiskAlertsProps> = ({
  riskAlerts,
  onToggleDetails,
  expandedItems
}) => {
  const [localExpanded, setLocalExpanded] = useState<Set<string>>(new Set());

  const expanded = expandedItems || localExpanded;
  const toggleDetails = onToggleDetails || ((id: string) => setLocalExpanded(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  }));

  const riskConfig = RISK_LEVEL_CONFIG[riskAlerts.risk_level];

  return (
    <div className={`risk-alerts-card ${riskConfig.color}`}>
      <div className="risk-alerts-header">
        <div className="risk-alerts-title">
          <span className="risk-icon">{riskConfig.icon}</span>
          <span className="risk-level">{riskConfig.label}预警</span>
          <span className="risk-count">共 {riskAlerts.risk_count} 个风险点</span>
        </div>
      </div>

      <div className="risk-alerts-content">
        {riskAlerts.high_risk_items.length > 0 ? (
          <div className="high-risk-items">
            <h5>高风险项：</h5>
            <ul>
              {riskAlerts.high_risk_items.map((item, index) => (
                <li key={index} className="risk-item">
                  <div className="risk-item-header">
                    <span className="risk-item-description">{item.description}</span>
                    <span className="risk-item-badge">高风险</span>
                  </div>
                  <div className="risk-item-details">
                    {expanded.has(`risk-${index}`) && (
                      <>
                        <div className="risk-item-affected-clauses">
                          <span className="label">涉及条款：</span>
                          <span>{item.affected_clauses.join(', ') || '多条款涉及'}</span>
                        </div>
                        <div className="risk-item-suggestions">
                          <span className="label">建议：</span>
                          <span>{item.suggestions.join(' | ')}</span>
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    className="risk-item-toggle"
                    onClick={() => toggleDetails(`risk-${index}`)}
                    aria-label={expanded.has(`risk-${index}`) ? '收起详情' : '展开详情'}
                  >
                    {expanded.has(`risk-${index}`) ? '收起详情' : '展开详情'}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="empty-state">
            <p>暂无高风险项</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// 子组件：高优先级条款列表
// ============================================

interface PriorityClausesProps {
  clauses: HighPriorityClause[];
  onToggleDetails?: (itemId: string) => void;
  expandedItems?: Set<string>;
}

const PriorityClausesList: React.FC<PriorityClausesProps> = ({
  clauses,
  onToggleDetails,
  expandedItems
}) => {
  const [localExpanded, setLocalExpanded] = useState<Set<string>>(new Set());

  const expanded = expandedItems || localExpanded;
  const toggleDetails = onToggleDetails || ((id: string) => setLocalExpanded(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  }));

  return (
    <div className="priority-clauses-section">
      <h4 className="section-subtitle">高优先级评审条款</h4>
      <div className="priority-clauses-list">
        {clauses.map((clause, index) => {
          const clauseConfig = PRIORITY_CONFIG[clause.priority];
          return (
            <div key={index} className="priority-clause-card">
              <div className="priority-clause-header">
                <span className="clause-id">{clause.clause_id}</span>
                <span className={`priority-badge ${clause.priority}`}>
                  {PRIORITY_CONFIG[clause.priority].label}
                </span>
              </div>
              <div className="clause-title">{clause.clause_title}</div>
              <div className="clause-reason">
                <span className="label">原因：</span>
                <span>{clause.reason}</span>
              </div>
              <button
                type="button"
                className="clause-toggle"
                onClick={() => toggleDetails(`clause-${index}`)}
                aria-label={expanded.has(`clause-${index}`) ? '收起详情' : '展开详情'}
              >
                {expanded.has(`clause-${index}`) ? '收起详情' : '展开详情'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================
// 子组件：材料准备清单
// ============================================

interface MaterialListProps {
  materials: MaterialRequirement[];
  onStatusChange?: (materialName: string, status: MaterialRequirement['status']) => void;
}

const MaterialList: React.FC<MaterialListProps> = ({
  materials,
  onStatusChange
}) => {
  const handleStatusChange = useCallback((materialName: string, newStatus: MaterialRequirement['status']) => {
    if (onStatusChange) {
      onStatusChange(materialName, newStatus);
    }
  }, [onStatusChange]);

  const getStatusColor = (status: MaterialRequirement['status']): string => {
    switch (status) {
      case 'prepared': return '#52c41a';
      case 'needs补充': return '#ff4d4f';
      default: return '#faad14';
    }
  };

  const getStatusLabel = (status: MaterialRequirement['status']): string => {
    switch (status) {
      case 'prepared': return '已准备';
      case 'needs补充': return '待补充';
      default: return '待准备';
    }
  };

  // 统计信息
  const stats = {
    total: materials.length,
    prepared: materials.filter(m => m.status === 'prepared').length,
    needs补充: materials.filter(m => m.status === 'needs补充').length,
    pending: materials.filter(m => m.status === 'pending').length
  };

  return (
    <div className="material-list-section">
      <div className="material-stats">
        <div className="stat-item">
          <span className="stat-value">{stats.prepared}</span>
          <span className="stat-label">已准备</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{stats.pending}</span>
          <span className="stat-label">待准备</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{stats.needs补充}</span>
          <span className="stat-label">待补充</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{stats.total}</span>
          <span className="stat-label">总计</span>
        </div>
      </div>
      <div className="material-list">
        {materials.length > 0 ? (
          <ul>
            {materials.map((material, index) => (
              <li key={index} className="material-item">
                <div className="material-info">
                  <span className="material-name">{material.material_name}</span>
                  <span className="material-missing">
                    <span className="label">常见缺失：</span>
                    <span>{material.missing_items.join('，') || '无'}</span>
                  </span>
                </div>
                <div className="material-actions">
                  <select
                    value={material.status}
                    onChange={(e) => handleStatusChange(material.material_name, e.target.value as MaterialRequirement['status'])}
                    className="status-select"
                    aria-label="变更材料状态"
                  >
                    <option value="pending">待准备</option>
                    <option value="needs补充">待补充</option>
                    <option value="prepared">已准备</option>
                  </select>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state">
            <p>暂无材料需求</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// 子组件：自查清单
// ============================================

interface SelfCheckListsProps {
  checklists: SelfCheckList[];
}

const SelfCheckLists: React.FC<SelfCheckListsProps> = ({ checklists }) => {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const toggleCategory = useCallback((category: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      next.has(category) ? next.delete(category) : next.add(category);
      return next;
    });
  }, []);

  const totalItems = checklists.reduce((sum, list) => sum + list.checklist.length, 0);
  const checkedItems = checklists.reduce((sum, list) => {
    return sum + list.checklist.filter(item => item.status === '已检查').length;
  }, 0);

  return (
    <div className="self-check-section">
      <div className="section-header with-stats">
        <h4 className="section-subtitle">自查清单</h4>
        <div className="checklist-stats">
          <span>{checkedItems}/{totalItems} 项已完成</span>
        </div>
      </div>
      {checklists.map((list, categoryIndex) => {
        const isExpanded = expandedCategories.has(list.category);
        return (
          <div key={categoryIndex} className="checklist-category">
            <button
              type="button"
              className="category-toggle"
              onClick={() => toggleCategory(list.category)}
              aria-label={isExpanded ? `收起${list.category}` : `展开${list.category}`}
            >
              <span className={`category-icon ${isExpanded ? 'expanded' : ''}`}>▼</span>
              <span className="category-name">{list.category}</span>
              <span className="category-count">{list.checklist.length}项</span>
            </button>
            {isExpanded && (
              <div className="checklist-items">
                {list.checklist.map((item, itemIndex) => (
                  <div key={itemIndex} className="checklist-item">
                    <div className="checklist-item-header">
                      <span className="item-id">{item.item_id}</span>
                      <span className="item-content">{item.item_content}</span>
                      <span className="item-status">{item.status}</span>
                    </div>
                    {item.notes && (
                      <div className="checklist-item-notes">
                        <span className="label">检查要点：</span>
                        <span>{item.notes}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ============================================
// 子组件：改进建议
// ============================================

interface RecommendationsProps {
  recommendations: Recommendation[];
}

const Recommendations: React.FC<RecommendationsProps> = ({ recommendations }) => {
  return (
    <div className="recommendations-section">
      <h4 className="section-subtitle">改进建议</h4>
      <div className="recommendations-list">
        {recommendations.length > 0 ? (
          recommendations.map((rec, index) => (
            <div key={index} className="recommendation-card">
              <div className="recommendation-header">
                <span className={`recommendation-priority ${rec.priority}`}>
                  {rec.priority === '紧急' ? '⚠️ 紧急' : rec.priority}
                </span>
              </div>
              <div className="recommendation-content">
                <p>{rec.action}</p>
              </div>
              <div className="recommendation-meta">
                <span>工作量：{rec.estimated_effort}</span>
                <span>效果：{rec.expected_impact}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="empty-state">
            <p>暂无改进建议</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// 主组件：检查_preview 展示
// ============================================

export interface PreviewViewProps {
  data: PreviewResult;
  className?: string;
}

const PreviewView: React.FC<PreviewViewProps> = ({ data, className = '' }) => {
  const [expandedRiskItems, setExpandedRiskItems] = useState<Set<string>>(new Set());
  const [expandedClauses, setExpandedClauses] = useState<Set<string>>(new Set());

  // 处理风险项展开/收起
  const toggleRiskItem = useCallback((itemId: string) => {
    setExpandedRiskItems(prev => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  }, []);

  // 处理条款展开/收起
  const toggleClause = useCallback((itemId: string) => {
    setExpandedClauses(prev => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  }, []);

  // 处理材料状态变更
  const handleMaterialStatusChange = useCallback((materialName: string, status: MaterialRequirement['status']) => {
    console.log(`Material status changed: ${materialName} -> ${status}`);
    // 在实际应用中，这里会调用 API 更新状态
  }, []);

  // 计算通过率等级
  const getPassRateLevel = useCallback((score: number): 'high' | 'medium' | 'low' => {
    if (score >= 75) return 'high';
    if (score >= 60) return 'medium';
    return 'low';
  }, []);

  const passRateLevel = getPassRateLevel(data.prediction.pass_probability);

  return (
    <div className={`preview-view ${className}`}>
      {/* 顶部总览区 */}
      <section className="preview-overview">
        <div className="overview-header">
          <h2 className="overview-title">飞行检查预告报告</h2>
          <span className="report-id">报告编号：{data.header.report_id}</span>
        </div>

        <div className="overview-cards">
          {/* 医院概览卡片 */}
          <div className="overview-card hospital-overview">
            <div className="overview-card-title">医院概况</div>
            <div className="overview-card-content">
              <div className="overview-card-row">
                <span className="label">医院名称：</span>
                <span>{data.hospital_overview.basic_info.name}</span>
              </div>
              <div className="overview-card-row">
                <span className="label">医院等级：</span>
                <span>{data.hospital_overview.basic_info.level}</span>
              </div>
              <div className="overview-card-row">
                <span className="label">医院类别：</span>
                <span>{data.hospital_overview.basic_info.category}</span>
              </div>
              <div className="overview-card-row">
                <span className="label">床位数：</span>
                <span>{data.hospital_overview.basic_info.beds}张</span>
              </div>
              <div className="overview-card-row">
                <span className="label">员工数：</span>
                <span>{data.hospital_overview.basic_info.staff}人</span>
              </div>
              <div className="overview-card-row">
                <span className="label">地址：</span>
                <span>{data.hospital_overview.basic_info.address}</span>
              </div>
            </div>
          </div>

          {/* 评审重点卡片 */}
          <div className="overview-card review-focus">
            <div className="overview-card-title">评审重点</div>
            <div className="overview-card-content">
              <div className="overview-card-row">
                <span className="label">高优先级条款数：</span>
                <span>{data.review_focus.high_priority_clauses.length}</span>
              </div>
              <div className="overview-card-row">
                <span className="label">风险预警数：</span>
                <span>{data.review_focus.risk_alerts.risk_count}</span>
              </div>
              <div className="overview-card-row">
                <span className="label">材料需求数：</span>
                <span>{data.review_focus.material_requirements.length}</span>
              </div>
              <div className="overview-card-row">
                <span className="label">改进建议数：</span>
                <span>{data.recommendations.length}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 详细分析区 */}
      <section className="preview-details">
        <div className="details-grid">
          {/* 左侧：通过率和风险 */}
          <div className="details-column">
            {/* 通过率 </>
            <PassRateProgress
              passProbability={data.prediction.pass_probability}
              confidenceInterval={data.prediction.confidence_interval}
              assessment={data.prediction.assessment}
            />

            {/* 风险预警 */}
            <RiskAlertsCard
              riskAlerts={data.review_focus.risk_alerts}
              onToggleDetails={toggleRiskItem}
              expandedItems={expandedRiskItems}
            />

            {/* 改进建议 */}
            <Recommendations recommendations={data.recommendations} />
          </div>

          {/* 右侧：条款和材料 */}
          <div className="details-column">
            {/* 高优先级条款 */}
            <PriorityClausesList
              clauses={data.review_focus.high_priority_clauses}
              onToggleDetails={toggleClause}
              expandedItems={expandedClauses}
            />

            {/* 材料准备清单 */}
            <MaterialList
              materials={data.review_focus.material_requirements}
              onStatusChange={handleMaterialStatusChange}
            />
          </div>
        </div>

        {/* 自查清单 */}
        <SelfCheckLists checklists={data.self_check_lists} />
      </section>
    </div>
  );
};

// ============================================
// 导出默认组件
// ============================================

export default PreviewView;
