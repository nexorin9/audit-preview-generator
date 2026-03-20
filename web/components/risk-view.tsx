/**
 * 风险扫描展示组件
 * Risk View Component
 *
 * 展示风险扫描结果，包括风险识别、风险等级评估、分类筛选等
 */

import React, { useState, useCallback, useMemo } from 'react';

// ============================================
// 类型定义（从后端类型导入）
// ============================================

// 风险类型枚举
export enum RiskType {
  COMPLIANCE = 'compliance',      // 合规风险
  QUALITY = 'quality',            // 质量风险
  SAFETY = 'safety',              // 安全风险
  MANAGEMENT = 'management',      // 管理风险
  STAFFING = 'staffing',          // 人员风险
  MATERIAL = 'material',          // 材料风险
  SYSTEM = 'system',              // 系统风险
  DATA = 'data',                  // 数据风险
}

// 风险等级枚举
export enum RiskLevel {
  HIGH = 'high',      // 高风险
  MEDIUM = 'medium',  // 中风险
  LOW = 'low',        // 低风险
}

// 风险项接口
export interface RiskItem {
  id: string;
  risk_type: RiskType;
  risk_level: RiskLevel;
  description: string;
  impact_clauses: string[]; // 受影响的评审条款
  related_clauses: string[]; // 相关条款
  severity: number; // 严重度 (1-10)
  suggestion: string; // 整改建议
  tag: string;
  source_data?: {
    source_type: 'history' | 'anomaly' | 'material' | 'standard';
    source_id?: string;
  };
  detected_at?: string;
}

// 风险分析结果接口
export interface RiskAnalysisResult {
  total_risks: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  by_category: Record<RiskType, RiskItem[]>;
  by_level: Record<RiskLevel, RiskItem[]>;
  top_warnings: RiskItem[];
  summary: RiskSummary;
}

// 风险摘要接口
export interface RiskSummary {
  risk_score: number; // 风险评分 (0-100)
  pass_prob_adjustment: number; // 对通过率的影响
  critical_issues: string[];
  recommendations: string[];
}

// ============================================
// 常量定义
// ============================================

// 风险等级配置
const RISK_LEVEL_CONFIG: Record<RiskLevel, {
  label: string;
  color: string;
  backgroundColor: string;
  borderColor: string;
  icon: string;
}> = {
  [RiskLevel.HIGH]: {
    label: '高风险',
    color: 'risk-high',
    backgroundColor: 'rgba(255, 77, 79, 0.1)',
    borderColor: '#ff4d4f',
    icon: '⚠️'
  },
  [RiskLevel.MEDIUM]: {
    label: '中风险',
    color: 'risk-medium',
    backgroundColor: 'rgba(250, 173, 20, 0.1)',
    borderColor: '#faad14',
    icon: '❗'
  },
  [RiskLevel.LOW]: {
    label: '低风险',
    color: 'risk-low',
    backgroundColor: 'rgba(82, 196, 26, 0.1)',
    borderColor: '#52c41a',
    icon: 'ℹ️'
  }
};

// 风险类型配置
const RISK_TYPE_CONFIG: Record<RiskType, {
  label: string;
  color: string;
  icon: string;
}> = {
  [RiskType.COMPLIANCE]: { label: '合规风险', color: '#ff4d4f', icon: '⚖️' },
  [RiskType.QUALITY]: { label: '质量风险', color: '#faad14', icon: '🏥' },
  [RiskType.SAFETY]: { label: '安全风险', color: '#ff7779', icon: '🛡️' },
  [RiskType.MANAGEMENT]: { label: '管理风险', color: '#1890ff', icon: '📊' },
  [RiskType.STAFFING]: { label: '人员风险', color: '#722ed1', icon: '👥' },
  [RiskType.MATERIAL]: { label: '材料风险', color: '#52c41a', icon: '📄' },
  [RiskType.SYSTEM]: { label: '系统风险', color: '#13c2c2', icon: '💻' },
  [RiskType.DATA]: { label: '数据风险', color: '#cf1322', icon: '🔢' }
};

// 风险类型中文映射
const RISK_TYPE_LABELS: Record<RiskType, string> = {
  [RiskType.COMPLIANCE]: '合规',
  [RiskType.QUALITY]: '质量',
  [RiskType.SAFETY]: '安全',
  [RiskType.MANAGEMENT]: '管理',
  [RiskType.STAFFING]: '人员',
  [RiskType.MATERIAL]: '材料',
  [RiskType.SYSTEM]: '系统',
  [RiskType.DATA]: '数据'
};

// ============================================
// 子组件：风险等级徽标
// ============================================

interface RiskLevelBadgeProps {
  level: RiskLevel;
  showIcon?: boolean;
}

const RiskLevelBadge: React.FC<RiskLevelBadgeProps> = ({ level, showIcon = true }) => {
  const config = RISK_LEVEL_CONFIG[level];

  return (
    <span
      className="risk-level-badge"
      style={{
        backgroundColor: config.backgroundColor,
        color: config.borderColor,
        padding: '4px 10px',
        borderRadius: '4px',
        fontSize: '12px',
        fontWeight: '500',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px'
      }}
    >
      {showIcon && <span className="risk-icon">{config.icon}</span>}
      {config.label}
    </span>
  );
};

// ============================================
// 子组件：风险类型标签
// ============================================

interface RiskTypeTagProps {
  type: RiskType;
}

const RiskTypeTag: React.FC<RiskTypeTagProps> = ({ type }) => {
  const config = RISK_TYPE_CONFIG[type];

  return (
    <span
      className="risk-type-tag"
      style={{
        backgroundColor: `${config.color}20`,
        color: config.color,
        padding: '2px 8px',
        borderRadius: '3px',
        fontSize: '11px',
        fontWeight: '500',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px'
      }}
    >
      <span className="type-icon">{config.icon}</span>
      {config.label}
    </span>
  );
};

// ============================================
// 子组件：风险评分圆环
// ============================================

interface RiskScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
}

const RiskScoreRing: React.FC<RiskScoreRingProps> = ({
  score,
  size = 120,
  strokeWidth = 12
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (score / 100) * circumference;

  // 根据分数确定颜色
  const getColor = useCallback((s: number): string => {
    if (s >= 70) return '#52c41a'; // 绿色 - 低风险
    if (s >= 40) return '#faad14'; // 黄色 - 中风险
    return '#ff4d4f'; // 红色 - 高风险
  }, []);

  const color = getColor(score);

  return (
    <div
      className="risk-score-ring"
      style={{
        width: size,
        height: size,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <svg width={size} height={size} className="risk-ring-svg">
        {/* 背景圆环 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#f0f0f0"
          strokeWidth={strokeWidth}
        />
        {/* 进度圆环 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="risk-ring-progress"
        />
      </svg>
      <div className="risk-score-text">
        <span
          className="score-value"
          style={{ color }}
        >
          {score}
        </span>
        <span className="score-label">风险分</span>
      </div>
    </div>
  );
};

// ============================================
// 子组件：风险详情卡片
// ============================================

interface RiskCardProps {
  risk: RiskItem;
 指数onExpand?: (riskId: string) => void;
  isExpanded?: boolean;
}

const RiskCard: React.FC<RiskCardProps> = ({ risk, onExpand, isExpanded }) => {
  const [localExpanded, setLocalExpanded] = useState(false);
  const expanded = isExpanded ?? localExpanded;

  const levelConfig = RISK_LEVEL_CONFIG[risk.risk_level];
  const typeConfig = RISK_TYPE_CONFIG[risk.risk_type];

  const toggleExpand = useCallback(() => {
    if (onExpand) {
      onExpand(risk.id);
    } else {
      setLocalExpanded(prev => !prev);
    }
  }, [risk.id, onExpand]);

  return (
    <div
      className={`risk-card ${expanded ? 'expanded' : ''}`}
      style={{
        borderLeft: `4px solid ${levelConfig.borderColor}`,
        backgroundColor: levelConfig.backgroundColor
      }}
    >
      <div className="risk-card-header">
        <div className="risk-card-left">
          <span className="risk-level-icon">{levelConfig.icon}</span>
          <div className="risk-card-info">
            <RiskLevelBadge level={risk.risk_level} />
            <RiskTypeTag type={risk.risk_type} />
          </div>
        </div>
        <span className="risk-severity">
          严重度: {risk.severity}/10
        </span>
      </div>

      <div className="risk-card-title">
        {risk.description}
      </div>

      <div className="risk-card-meta">
        <span className="risk-tag">{risk.tag}</span>
        <span className="risk-impact">
          影响: {risk.impact_clauses.slice(0, 3).join(', ')}
          {risk.impact_clauses.length > 3 ? ` 等${risk.impact_clauses.length}项` : ''}
        </span>
      </div>

      {expanded && (
        <div className="risk-card-body">
          <div className="risk-card-section">
            <h5 className="section-title">整改建议：</h5>
            <p className="suggestvalue">{risk.suggestion}</p>
          </div>

          {risk.related_clauses && risk.related_clauses.length > 0 && (
            <div className="risk-card-section">
              <h5 className="section-title">相关评审条款：</h5>
              <ul className="clause-list">
                {risk.related_clauses.map((clause, index) => (
                  <li key={index} className="clause-item">
                    <span className="clause-id">{clause}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {risk.source_data && (
            <div className="risk-card-section">
              <h5 className="section-title">数据来源：</h5>
              <span className="source-type">
                {risk.source_data.source_type}
              </span>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className="risk-card-toggle"
        onClick={toggleExpand}
        aria-label={expanded ? '收起详情' : '展开详情'}
      >
        {expanded ? '收起详情 ▲' : '展开详情 ▼'}
      </button>
    </div>
  );
};

// ============================================
// 子组件：风险分类统计卡片
// ============================================

interface RiskCategoryStatProps {
  type: RiskType;
  count: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  totalRisks: number;
  onFilter?: (type: RiskType) => void;
}

const RiskCategoryStat: React.FC<RiskCategoryStatProps> = ({
  type,
  count,
  highCount,
  mediumCount,
  lowCount,
  totalRisks,
  onFilter
}) => {
  const config = RISK_TYPE_CONFIG[type];
  const percentage = totalRisks > 0 ? Math.round((count / totalRisks) * 100) : 0;

  const handleFilter = useCallback(() => {
    if (onFilter) {
      onFilter(type);
    }
  }, [type, onFilter]);

  return (
    <div
      className="risk-category-stat"
      onClick={handleFilter}
      role={onFilter ? 'button' : undefined}
      tabIndex={onFilter ? 0 : undefined}
      aria-label={`筛选 ${config.label} 风险`}
    >
      <div className="cat-header">
        <div className="cat-icon">{config.icon}</div>
        <div className="cat-info">
          <span className="cat-label">{config.label}</span>
          <span className="cat-count">{count}个风险</span>
        </div>
      </div>
      <div className="cat-progress">
        <div
          className="cat-progress-bar"
          style={{
            width: `${percentage}%`,
            backgroundColor: config.color
          }}
        />
      </div>
      <div className="cat-breakdown">
        <span className="high">高:<span className="value">{highCount}</span></span>
        <span className="medium">中:<span className="value">{mediumCount}</span></span>
        <span className="low">低:<span className="value">{lowCount}</span></span>
      </div>
    </div>
  );
};

// ============================================
// 主组件：风险扫描展示
// ============================================

export interface RiskViewProps {
  data: RiskAnalysisResult;
  className?: string;
  onRiskSelect?: (risk: RiskItem) => void;
  defaultExpanded?: boolean;
}

const RiskView: React.FC<RiskViewProps> = ({
  data,
  className = '',
  onRiskSelect,
  defaultExpanded = false
}) => {
  // 展开/收起状态
  const [expandedRiskIds, setExpandedRiskIds] = useState<Set<string>>(new Set());
  const [selectedType, setSelectedType] = useState<RiskType | 'all'>('all');
  const [expandedFormoreTypes, setExpandMoreTypes] = useState(false);

  // 切换风险项展开/收起
  const toggleRiskExpand = useCallback((riskId: string) => {
    setExpandedRiskIds(prev => {
      const next = new Set(prev);
      if (next.has(riskId)) {
        next.delete(riskId);
      } else {
        next.add(riskId);
      }
      return next;
    });
  }, []);

  // 选中风险项
  const handleRiskSelect = useCallback((risk: RiskItem) => {
    if (onRiskSelect) {
      onRiskSelect(risk);
    }
  }, [onRiskSelect]);

  // 筛选风险
  const filteredRisks = useMemo(() => {
    if (selectedType === 'all') {
      return Object.values(data.by_level);
    }
    return [data.by_level[RiskLevel.HIGH], data.by_level[RiskLevel.MEDIUM], data.by_level[RiskLevel.LOW]];
  }, [data, selectedType]);

  // 获取所有风险（按等级排序）
  const allRisks = useMemo(() => {
    const risks: RiskItem[] = [];
    risks.push(...data.by_level[RiskLevel.HIGH]);
    risks.push(...data.by_level[RiskLevel.MEDIUM]);
    risks.push(...data.by_level[RiskLevel.LOW]);
    return risks;
  }, [data]);

  // 按类型筛选风险
  const getRisksByType = useCallback((type: RiskType) => {
    return data.by_category[type] || [];
  }, [data]);

  // 获取类型counts
  const getCategoryCounts = useCallback((type: RiskType) => {
    const risks = getRisksByType(type);
    return {
      total: risks.length,
      high: risks.filter(r => r.risk_level === RiskLevel.HIGH).length,
      medium: risks.filter(r => r.risk_level === RiskLevel.MEDIUM).length,
      low: risks.filter(r => r.risk_level === RiskLevel.LOW).length
    };
  }, [getRisksByType]);

  // 类型筛选器
  const typeFilters = useMemo(() => {
    return Object.entries(RISK_TYPE_CONFIG).map(([typeKey, config]) => ({
      type: typeKey as RiskType,
      ...config
    }));
  }, []);

  // 计算风险等级分布
  const levelDistribution = useMemo(() => {
    return {
      high: data.high_risk_count,
      medium: data.medium_risk_count,
      low: data.low_risk_count
    };
  }, [data]);

  // 渲染风险列表
  const renderRiskList = useCallback(() => {
    const risks = allRisks.filter(risk => {
      if (selectedType === 'all') return true;
      return risk.risk_type === selectedType;
    });

    if (risks.length === 0) {
      return (
        <div className="empty-state">
          <div className="empty-icon">🛡️</div>
          <p className="empty-text">暂无风险数据</p>
          <p className="empty-subtext">请先扫描医院风险</p>
        </div>
      );
    }

    return (
      <div className="risk-list">
        {risks.map((risk) => (
          <RiskCard
            key={risk.id}
            risk={risk}
            onExpand={toggleRiskExpand}
            isExpanded={expandedRiskIds.has(risk.id)}
          />
        ))}
      </div>
    );
  }, [allRisks, selectedType, expandedRiskIds, toggleRiskExpand]);

  // 获取高风险数量
  const highRiskCount = levelDistribution.high;

  return (
    <div className={`risk-view ${className}`}>
      {/* 头部总览区 */}
      <section className="risk-overview">
        <div className="overview-header">
          <h2 className="overview-title">风险扫描结果</h2>
          <span className="scan-time">扫描时间：{new Date().toLocaleString('zh-CN')}</span>
        </div>

        <div className="overview-grid">
          {/* 风险评分 */}
          <div className="overview-card risk-score">
            <div className="overview-card-title">风险评分</div>
            <div className="score-content">
              <RiskScoreRing score={data.summary.risk_score} />
              <div className="score-details">
                <div className="score-detail-item">
                  <span className="label">风险等级：</span>
                  <span className={`level-value ${data.summary.risk_score < 30 ? 'low' : data.summary.risk_score < 60 ? 'medium' : 'high'}`}>
                    {data.summary.risk_score < 30 ? '低风险' : data.summary.risk_score < 60 ? '中风险' : '高风险'}
                  </span>
                </div>
                <div className="score-detail-item">
                  <span className="label">通过率影响：</span>
                  <span className={`adjustment-value ${data.summary.pass_prob_adjustment < -20 ? 'negative' : 'neutral'}`}>
                    {data.summary.pass_prob_adjustment < 0 ? '↓' : '→'} {Math.abs(data.summary.pass_prob_adjustment)}分
                  </span>
                </div>
                <div className="score-detail-item">
                  <span className="label">高风险项：</span>
                  <span className="high-risk-count">{highRiskCount}项</span>
                </div>
              </div>
            </div>
          </div>

          {/* 风险分布 */}
          <div className="overview-card risk-distribution">
            <div className="overview-card-title">风险分布</div>
            <div className="distribution-content">
              <div className="distribution-bar">
                <div
                  className="bar-segment high"
                  style={{ width: `${(levelDistribution.high / Math.max(data.total_risks, 1)) * 100}%` }}
                  title={`高风险：${levelDistribution.high}`}
                />
                <div
                  className="bar-segment medium"
                  style={{ width: `${(levelDistribution.medium / Math.max(data.total_risks, 1)) * 100}%` }}
                  title={`中风险：${levelDistribution.medium}`}
                />
                <div
                  className="bar-segment low"
                  style={{ width: `${(levelDistribution.low / Math.max(data.total_risks, 1)) * 100}%` }}
                  title={`低风险：${levelDistribution.low}`}
                />
              </div>
              <div className="distribution-legend">
                <div className="legend-item">
                  <span className="legend-color high" />
                  <span className="legend-label">高风险</span>
                  <span className="legend-value">{levelDistribution.high}</span>
                </div>
                <div className="legend-item">
                  <span className="legend-color medium" />
                  <span className="legend-label">中风险</span>
                  <span className="legend-value">{levelDistribution.medium}</span>
                </div>
                <div className="legend-item">
                  <span className="legend-color low" />
                  <span className="legend-label">低风险</span>
                  <span className="legend-value">{levelDistribution.low}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 统计信息 */}
          <div className="overview-card risk-stats">
            <div className="overview-card-title">统计信息</div>
            <div className="stats-content">
              <div className="stat-item">
                <span className="stat-value">{data.total_risks}</span>
                <span className="stat-label">总风险数</span>
              </div>
              <div className="stat-item">
                <span className="stat-value">{data.top_warnings.length}</span>
                <span className="stat-label">顶Pre警告</span>
              </div>
              <div className="stat-item">
                <span className="stat-value">{Object.keys(data.by_category).length}</span>
                <span className="stat-label">风险类型</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 严重问题区 */}
      {data.summary.critical_issues.length > 0 && (
        <section className="critical-issues">
          <h3 className="section-title">
            <span className="title-icon">🚨</span>
            紧急处理问题
          </h3>
          <div className="critical-list">
            {data.summary.critical_issues.map((issue, index) => (
              <div key={index} className="critical-item">
                <span className="critical-index">{index + 1}</span>
                <span className="critical-text">{issue}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 主内容区 */}
      <section className="risk-main">
        {/* 左侧：风险分类筛选 */}
        <div className="risk-sidebar">
          <div className="sidebar-header">
            <h3 className="sidebar-title">风险分类</h3>
            <span className="sidebar-count">{Object.keys(data.by_category).length}类</span>
          </div>

          <div
            className={`risk-types-grid ${expandedFormoreTypes ? 'expanded' : ''}`}
            style={{
              maxHeight: expandedFormoreTypes ? 'none' : '200px'
            }}
          >
            {typeFilters.map(({ type, label, color, icon }) => {
              const counts = getCategoryCounts(type);
              if (counts.total === 0) return null;

              return (
                <div
                  key={type}
                  className={`risk-type-item ${selectedType === type ? 'active' : ''}`}
                  onClick={() => setSelectedType(type === selectedType ? 'all' : type)}
                >
                  <div className="type-item-header">
                    <div className="type-icon-container">
                      <span className="type-icon">{icon}</span>
                      <span className="type-label">{label}</span>
                    </div>
                    <span className="type-count">{counts.total}</span>
                  </div>
                  <div className="type-progress">
                    <div
                      className="type-progress-bar"
                      style={{
                        width: '100%',
                        backgroundColor: `${color}33`
                      }}
                    >
                      <div
                        className="type-progress-fill"
                        style={{
                          width: `${(counts.high / Math.max(counts.total, 1)) * 100}%`,
                          backgroundColor: color
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {typeFilters.some(t => getCategoryCounts(t.type).total > 0) && (
            <button
              type="button"
              className="toggle-all-types-btn"
              onClick={() => setExpandMoreTypes(prev => !prev)}
            >
              {expandedFormoreTypes ? '收起分类' : '展开全部分类'}
            </button>
          )}

          {/* 风险建议 */}
          {data.summary.recommendations.length > 0 && (
            <div className="risk-recommendations">
              <h4 className="recommendations-title">💡 改进建议</h4>
              <div className="recommendations-list">
                {data.summary.recommendations.map((rec, index) => (
                  <div key={index} className="recommendation-item">
                    <span className="rec-bullet">•</span>
                    <span className="rec-text">{rec}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 右侧：风险列表 */}
        <div className="risk-content">
          {/* 过滤器栏 */}
          <div className="filter-bar">
            <div className="filter-title">
              <span className="filter-label">风险列表</span>
              <span className="filter-count">{allRisks.length}个风险</span>
            </div>
            <div className="filter-actions">
              <button
                type="button"
                className={`filter-btn ${selectedType === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedType('all')}
              >
                全部
              </button>
              {Object.entries(RISK_TYPE_CONFIG).map(([typeKey, config]) => {
                const count = getRisksByType(typeKey as RiskType).length;
                if (count === 0) return null;

                return (
                  <button
                    key={typeKey}
                    type="button"
                    className={`filter-btn ${selectedType === typeKey ? 'active' : ''}`}
                    onClick={() => setSelectedType(typeKey as RiskType)}
                    style={{
                      color: selectedType === typeKey ? config.color : 'inherit'
                    }}
                  >
                    {config.label}
                    <span className="filter-count-badge">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 风险列表 */}
          {renderRiskList()}
        </div>
      </section>

      {/* 底部统计 */}
      <section className="risk-footer">
        <div className="footer-grid">
          <div className="footer-item">
            <span className="footer-label">高风险处理建议：</span>
            <span className="footer-value">
              {highRiskCount > 0
                ? '立即整改，建议在评审前完成所有高风险项的整改工作'
                : '无高风险项，继续保持'}
            </span>
          </div>
          <div className="footer-item">
            <span className="footer-label">总体风险等级：</span>
            <span
              className={`footer-value ${data.summary.risk_score < 30 ? 'low' : data.summary.risk_score < 60 ? 'medium' : 'high'}`}
            >
              {data.summary.risk_score < 30 ? '低' : data.summary.risk_score < 60 ? '中' : '高'}风险
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};

// ============================================
// 导出默认组件
// ============================================

export default RiskView;
