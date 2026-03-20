/**
 * 材料清单管理组件
 * Material List Management Component
 *
 * 展示材料清单、支持材料状态标记和批量操作
 */

import React, { useState, useCallback, useMemo } from 'react';

// ============================================
// 类型定义
// ============================================

/**
 * 材料状态类型
 */
export type MaterialState = 'not-prepared' | 'prepared' | 'under-review';

/**
 * 材料信息接口
 */
export interface MaterialItem {
  id: string;
  name: string;
  category: string;
  description: string;
  requiredSections: string[];
  commonMissingItems: string[];
  scoringPoints: number;
  relatedClauses: string[];
  status: MaterialState;
}

/**
 * 材料分类统计
 */
export interface MaterialStats {
  total: number;
  prepared: number;
  notPrepared: number;
  underReview: number;
  coverageRate: number;
  totalScoringPoints: number;
  preparedPoints: number;
}

/**
 * 材料列表组件属性
 */
export interface MaterialListProps {
  materials: MaterialItem[];
  onStatusChange?: (materialId: string, newState: MaterialState) => void;
  onBulkStatusChange?: (materialIds: string[], newState: MaterialState) => void;
}

// ============================================
// 常量定义
// ============================================

const CATEGORY_COLORS: Record<string, string> = {
  '医院概况类': '#1890ff',
  '资质证明类': '#52c41a',
  '制度文件类': '#faad14',
  '医疗质量类': '#ff4d4f',
  '护理文件类': '#722ed1',
  '医技文件类': '#00a854',
  '党建与廉政类': '#cf1322',
  '科研教学类': '#13c2c2',
  '应急管理类': '#fa8c16',
  '后勤保障类': '#73d13d',
  '财务与医保类': '#2f54eb',
  '信息与数据类': '#1d39c4',
  '其他': '#8c8c8c'
};

const CATEGORY_LABELS: Record<string, string> = {
  '医院概况类': '🏥 医院概况',
  '资质证明类': '📜 资质证明',
  '制度文件类': '📋 制度文件',
  '医疗质量类': '💉 医疗质量',
  '护理文件类': '护理文件',
  '医技文件类': '🔬 医技文件',
  '党建与廉政类': ' @{',
  '科研教学类': '🏫 科研教学',
  '应急管理类': '⚠️ 应急管理',
  '后勤保障类': '🏭 后勤保障',
  '财务与医保类': '💰 财务医保',
  '信息与数据类': '💻 信息数据',
  '其他': '📁 其他'
};

// ============================================
// 子组件：状态徽标
// ============================================

interface StatusBadgeProps {
  status: MaterialState;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const config = useMemo(() => {
    switch (status) {
      case 'prepared':
        return { label: '已准备', color: '#52c41a', bg: 'rgba(82, 196, 26, 0.1)' };
      case 'under-review':
        return { label: '待审核', color: '#faad14', bg: 'rgba(250, 173, 20, 0.1)' };
      case 'not-prepared':
      default:
        return { label: '未准备', color: '#ff4d4f', bg: 'rgba(255, 77, 79, 0.1)' };
    }
  }, [status]);

  return (
    <span
      className="status-badge"
      style={{
        backgroundColor: config.bg,
        color: config.color,
        padding: '4px 8px',
        borderRadius: '4px',
        fontSize: '12px',
        fontWeight: '500'
      }}
    >
      {config.label}
    </span>
  );
};

// ============================================
// 子组件：材料卡片
// ============================================

interface MaterialCardProps {
  material: MaterialItem;
  isChecked: boolean;
  onToggle: (id: string) => void;
  onStatusChange?: (id: string, status: MaterialState) => void;
}

const MaterialCard: React.FC<MaterialCardProps> = ({ material, isChecked, onToggle, onStatusChange }) => {
  const [expanded, setExpanded] = useState(false);

  const categoryColor = CATEGORY_COLORS[material.category] || '#8c8c8c';
  const categoryLabel = CATEGORY_LABELS[material.category] || material.category;

  const handleStatusChange = useCallback((newStatus: MaterialState) => {
    if (onStatusChange) {
      onStatusChange(material.id, newStatus);
    }
  }, [material.id, onStatusChange]);

  const handleToggle = useCallback(() => {
    onToggle(material.id);
  }, [material.id, onToggle]);

  return (
    <div
      className={`material-card ${expanded ? 'expanded' : ''}`}
      style={{
        borderLeft: `4px solid ${categoryColor}`
      }}
    >
      <div className="material-card-header">
        <div className="material-card-checkbox">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={handleToggle}
            aria-label={`选择材料：${material.name}`}
          />
        </div>
        <div className="material-card-info">
          <div className="material-card-title">
            <span className="material-name">{material.name}</span>
            <StatusBadge status={material.status} />
          </div>
          <div className="material-card-meta">
            <span className="material-category" style={{ color: categoryColor }}>
              {categoryLabel}
            </span>
            <span className="material-points">分值：{material.scoringPoints}</span>
            <span className="material-clauses">
              相关条款：{material.relatedClauses.slice(0, 3).join(', ')}
              {material.relatedClauses.length > 3 ? ` 等${material.relatedClauses.length}项` : ''}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="material-card-expand"
          onClick={() => setExpanded(prev => !prev)}
          aria-label={expanded ? '收起详情' : '展开详情'}
        >
          {expanded ? '收起详情' : '展开详情'}
        </button>
      </div>

      {expanded && (
        <div className="material-card-body">
          <div className="material-card-description">
            <h5 className="card-subtitle">简介：</h5>
            <p>{material.description}</p>
          </div>

          {material.requiredSections.length > 0 && (
            <div className="material-card-requirements">
              <h5 className="card-subtitle">要求：</h5>
              <ul>
                {material.requiredSections.map((section, index) => (
                  <li key={index}>{section}</li>
                ))}
              </ul>
            </div>
          )}

          {material.commonMissingItems.length > 0 && (
            <div className="material-card-missing">
              <h5 className="card-subtitle">常见缺失项：</h5>
              <ul className="missing-list">
                {material.commonMissingItems.map((item, index) => (
                  <li key={index} className="missing-item">
                    <span className="missing-icon">⚠️</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="material-card-actions">
            <span className="action-label">状态：</span>
            <select
              value={material.status}
              onChange={(e) => handleStatusChange(e.target.value as MaterialState)}
              className="status-select"
              aria-label="变更材料状态"
            >
              <option value="not-prepared">未准备</option>
              <option value="under-review">待审核</option>
              <option value="prepared">已准备</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// 子组件：分类统计卡片
// ============================================

interface CategoryStatsProps {
  category: string;
  total: number;
  prepared: number;
  color: string;
}

const CategoryStats: React.FC<CategoryStatsProps> = ({ category, total, prepared, color }) => {
  const rate = total > 0 ? Math.round((prepared / total) * 100) : 0;
  const label = CATEGORY_LABELS[category] || category;

  return (
    <div
      className="category-stat-card"
      style={{
        borderLeft: `4px solid ${color}`,
        backgroundColor: 'rgba(255, 255, 255, 0.5)'
      }}
    >
      <div className="cat-stat-header">
        <span className="cat-label">{label}</span>
        <span className="cat-count">{prepared}/{total}</span>
      </div>
      <div className="cat-progress-bar">
        <div
          className="cat-progress-fill"
          style={{
            width: `${rate}%`,
            backgroundColor: color
          }}
        />
      </div>
      <div className="cat-progress-text">{rate}% 已准备</div>
    </div>
  );
};

// ============================================
// 主组件：材料清单
// ============================================

export const MaterialList: React.FC<MaterialListProps> = ({
  materials,
  onStatusChange,
  onBulkStatusChange
}) => {
  // 选中的材料 ID 列表
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // 按分类分组材料
  const groupedMaterials = useMemo(() => {
    const groups: Record<string, MaterialItem[]> = {};
    materials.forEach(material => {
      if (!groups[material.category]) {
        groups[material.category] = [];
      }
      groups[material.category].push(material);
    });
    return groups;
  }, [materials]);

  // 统计信息
  const stats = useMemo((): MaterialStats => {
    const total = materials.length;
    const prepared = materials.filter(m => m.status === 'prepared').length;
    const notPrepared = materials.filter(m => m.status === 'not-prepared').length;
    const underReview = materials.filter(m => m.status === 'under-review').length;
    const totalPoints = materials.reduce((sum, m) => sum + m.scoringPoints, 0);
    const preparedPoints = materials
      .filter(m => m.status === 'prepared')
      .reduce((sum, m) => sum + m.scoringPoints, 0);
    const coverageRate = total > 0 ? Math.round((prepared / total) * 10000) / 100 : 0;

    return {
      total,
      prepared,
      notPrepared,
      underReview,
      coverageRate,
      totalScoringPoints: totalPoints,
      preparedPoints
    };
  }, [materials]);

  // 全选/全取消
  const handleToggleAll = useCallback(() => {
    setSelectedIds(prev => {
      if (prev.size === materials.length) {
        return new Set();
      }
      return new Set(materials.map(m => m.id));
    });
  }, [materials]);

  // 批量变更状态
  const handleBulkStatusChange = useCallback((newStatus: MaterialState) => {
    if (selectedIds.size > 0 && onBulkStatusChange) {
      onBulkStatusChange(Array.from(selectedIds), newStatus);
    }
  }, [selectedIds, onBulkStatusChange]);

  // 单个材料状态变更
  const handleStatusChange = useCallback((id: string, newStatus: MaterialState) => {
    if (onStatusChange) {
      onStatusChange(id, newStatus);
    }
  }, [onStatusChange]);

  // 切换单个材料选中
  const handleToggle = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // 检查材料是否选中
  const isMaterialSelected = useCallback((id: string) => selectedIds.has(id), [selectedIds]);

  // 获取所有状态选项
  const allStates: MaterialState[] = ['not-prepared', 'prepared', 'under-review'];

  return (
    <div className="material-list-container">
      {/* 统计信息区 */}
      <div className="material-stats-section">
        <div className="stats-grid">
          <div className="stat-item stat-total">
            <span className="stat-value">{stats.total}</span>
            <span className="stat-label">总材料数</span>
          </div>
          <div className="stat-item stat-prepared">
            <span className="stat-value" style={{ color: '#52c41a' }}>
              {stats.prepared}
            </span>
            <span className="stat-label">已准备</span>
          </div>
          <div className="stat-item stat-pending">
            <span className="stat-value" style={{ color: '#faad14' }}>
              {stats.underReview}
            </span>
            <span className="stat-label">待审核</span>
          </div>
          <div className="stat-item stat-not-prepared">
            <span className="stat-value" style={{ color: '#ff4d4f' }}>
              {stats.notPrepared}
            </span>
            <span className="stat-label">未准备</span>
          </div>
          <div className="stat-item stat-coverage">
            <span className="stat-value" style={{ color: '#1890ff' }}>
              {stats.coverageRate}%
            </span>
            <span className="stat-label">准备率</span>
          </div>
          <div className="stat-item stat-points">
            <span className="stat-value">{stats.preparedPoints}/{stats.totalScoringPoints}</span>
            <span className="stat-label">得分（预计）</span>
          </div>
        </div>
      </div>

      {/* 批量操作区 */}
      {selectedIds.size > 0 && (
        <div className="bulk-actions-section">
          <div className="bulk-selected-info">
            <span className="selected-count">{selectedIds.size}</span>
            <span className="selected-label">个材料已选中</span>
            <button
              type="button"
              className="clear-selection-btn"
              onClick={() => setSelectedIds(new Set())}
              aria-label="清除选择"
            >
              清除选择
            </button>
          </div>
          <div className="bulk-action-buttons">
            <span className="action-label">批量设置状态：</span>
            {allStates.map((state) => (
              <button
                key={state}
                type="button"
                className="bulk-action-btn"
                onClick={() => handleBulkStatusChange(state)}
                style={{
                  backgroundColor: state === 'prepared' ? '#52c41a' :
                                 state === 'under-review' ? '#faad14' : '#ff4d4f',
                  color: 'white',
                  border: 'none',
                  padding: '6px 16px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px'
                }}
              >
                {state === 'prepared' ? '标记为已准备' :
                 state === 'under-review' ? '标记为待审核' : '标记为未准备'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 材料分类列表 */}
      <div className="material-categories">
        {Object.entries(groupedMaterials).map(([category, categoryMaterials]) => {
          const categoryColor = CATEGORY_COLORS[category] || '#8c8c8c';
          const categoryStats = {
            total: categoryMaterials.length,
            prepared: categoryMaterials.filter(m => m.status === 'prepared').length
          };

          // 计算分类是否全部选中
          const allSelected = categoryMaterials.length > 0 &&
            categoryMaterials.every(m => selectedIds.has(m.id));
          const someSelected = categoryMaterials.some(m => selectedIds.has(m.id));

          return (
            <div key={category} className="category-section">
              <div className="category-header">
                <div className="category-header-info">
                  <span
                    className="category-color-dot"
                    style={{ backgroundColor: categoryColor }}
                  />
                  <span className="category-name">
                    {CATEGORY_LABELS[category] || category}
                  </span>
                  <span className="category-count">
                    {categoryStats.prepared}/{categoryMaterials.length}
                  </span>
                </div>
                <div className="category-actions">
                  <button
                    type="button"
                    className="toggle-category-btn"
                    onClick={() => {
                      const ids = categoryMaterials.map(m => m.id);
                      if (ids.every(id => selectedIds.has(id))) {
                        setSelectedIds(prev => new Set([...prev].filter(id => !ids.includes(id))));
                      } else {
                        setSelectedIds(prev => new Set([...prev, ...ids]));
                      }
                    }}
                  >
                    {allSelected ? '取消全选' : someSelected ? '取消部分' : '全选'}
                  </button>
                </div>
              </div>

              {/* 分类统计条 */}
              <CategoryStats
                category={category}
                total={categoryStats.total}
                prepared={categoryStats.prepared}
                color={categoryColor}
              />

              {/* 材料列表 */}
              <div className="category-materials">
                {categoryMaterials.map((material) => (
                  <MaterialCard
                    key={material.id}
                    material={material}
                    isChecked={isMaterialSelected(material.id)}
                    onToggle={handleToggle}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {/* 空状态 */}
        {materials.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <p className="empty-text">暂无材料数据</p>
            <p className="empty-subtext">请先上传医院信息或选择评审标准</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// 导出默认组件
// ============================================

export default MaterialList;
