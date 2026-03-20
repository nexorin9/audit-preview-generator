/**
 * 材料匹配器 - Material Matcher
 * 根据评审条款匹配所需材料，生成材料准备清单
 */

import * as fs from 'fs';

/**
 * 材料状态枚举
 */
export type MaterialStatus = 'not-prepared' | 'prepared' | 'under-review' | 'completed';

/**
 * 材料信息接口
 */
export interface MaterialItem {
  material_id: string;
  material_name: string;
  description: string;
  category_id: string;
  category_name: string;
  required_sections: string[];
  common_missing_items: string[];
  scoring_points: number;
  related_clauses: string[];
  format: string;
  retention_period: string;
}

/**
 * 材料匹配结果
 */
export interface MaterialMatchResult {
  material: MaterialItem;
  matched_clauses: string[]; // 匹配到的评审条款
  missing_requirements: string[]; // 缺失的要求
  priority: '高' | '中' | '低';
  associatedRisks: string[]; // 关联的风险点
}

/**
 * 材料清单
 */
export interface MaterialList {
  total_items: number;
  prepared_count: number;
  not_prepared_count: number;
  under_review_count: number;
  completed_count: number;
  missing_materials: MaterialItem[];
  materials: MaterialItem[];
  summary: MaterialSummary;
}

/**
 * 材料摘要
 */
export interface MaterialSummary {
  total_clauses_covered: number; // 覆盖的评审条款数
  coverage_rate: number; // 覆盖率
  total_scoring_points: number; // 总分值
  estimated_score: number; // 预估得分
  high_priority_count: number; // 高优先级材料数
  medium_priority_count: number; // 中优先级材料数
  low_priority_count: number; // 低优先级材料数
}

/**
 * 材料匹配算法结果
 */
export interface MaterialMatcherResult {
  success: boolean;
  matched_materials: MaterialMatchResult[];
  missing_materials: MaterialItem[];
  summary: MaterialSummary;
  metadata?: {
    parseTime?: number;
    matchedClausesCount?: number;
    totalClausesCount?: number;
  };
  error?: string;
}

/**
 * 材料匹配器配置
 */
export interface MaterialMatcherConfig {
  // 匹配阈值（关键词匹配相似度阈值）
  matchThreshold?: number;
  // 是否启用关联检查
  enableCorrelationCheck?: boolean;
  // 是否启用优先级计算
  enablePriorityCalculation?: boolean;
  // 自定义已有材料列表
  existingMaterials?: string[];
}

/**
 * 审查标准数据接口（从 JSON 数据加载）
 */
export interface StandardData {
  version: string;
  standard_name: string;
  chapters: {
    sections: {
      criteria: {
        id: string;
        tags: string[];
        category: string;
        related_clauses?: string[];
      }[];
    }[];
  }[];
}

/**
 * 评审材料数据接口
 */
export interface MaterialTemplateData {
  version: string;
  materials: MaterialItem[];
  correlation_criteria?: {
    material_id: string;
    related_clauses: string[];
    priority: '高' | '中' | '低';
  }[];
}

// 默认配置
const DEFAULT_CONFIG: MaterialMatcherConfig = {
  matchThreshold: 0.6,
  enableCorrelationCheck: true,
  enablePriorityCalculation: true,
  existingMaterials: [],
};

/**
 * 材料匹配器主类
 */
export class MaterialMatcher {
  private config: MaterialMatcherConfig;
  private materials: MaterialItem[] = [];
  private materialIndex: Map<string, MaterialItem> = new Map();
  private tagIndex: Map<string, string[]> = new Map(); // 标签 -> 材料ID列表
  private clauseIndex: Map<string, string[]> = new Map(); // 条款ID -> 材料ID列表
  private logger: (message: string) => void;
  private materialCorrelation: {
    material_id: string;
    related_clauses: string[];
    priority: '高' | '中' | '低';
  }[] = [];

  constructor(config: MaterialMatcherConfig = {}, logger?: (message: string) => void) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.logger = logger || console.log;
  }

  /**
   * 加载材料模板数据
   * @param data 材料模板数据
   */
  loadMaterialTemplate(data: MaterialTemplateData): void {
    this.logger(`开始加载材料模板数据...`);
    const startTime = Date.now();
    this.materials = data.materials || [];
    this.materialIndex.clear();
    this.tagIndex.clear();
    this.clauseIndex.clear();

    // 构建索引
    for (const material of this.materials) {
      this.materialIndex.set(material.material_id, material);

      // 索引条款
      for (const clauseId of material.related_clauses || []) {
        if (!this.clauseIndex.has(clauseId)) {
          this.clauseIndex.set(clauseId, []);
        }
        this.clauseIndex.get(clauseId)?.push(material.material_id);
      }

      // 索引类别
      const categoryKey = `CAT_${material.category_id}`;
      if (!this.tagIndex.has(categoryKey)) {
        this.tagIndex.set(categoryKey, []);
      }
      this.tagIndex.get(categoryKey)?.push(material.material_id);
    }

    // 加载关联数据
    if (data.correlation_criteria) {
      this.materialCorrelation = data.correlation_criteria;
    }

    this.logger(`材料模板加载完成: ${this.materials.length} 个材料`);
    this.logger(`构建索引耗时: ${Date.now() - startTime}ms`);
  }

  /**
   * 从文件加载材料模板数据
   * @param filePath 文件路径
   */
  loadMaterialTemplateFromFile(filePath: string): boolean {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(content) as MaterialTemplateData;
      this.loadMaterialTemplate(data);
      return true;
    } catch (error) {
      this.logger(`加载材料模板失败: ${(error as Error).message}`);
      return false;
    }
  }

  /**
   * 根据评审条款匹配材料
   * @param clauseIds 评审条款 ID 列表
   * @returns 匹配结果
   */
  matchMaterialsByClauses(clauseIds: string[]): MaterialMatcherResult {
    const startTime = Date.now();
    this.logger(`开始匹配材料...条款数: ${clauseIds.length}`);

    const matchedResults: MaterialMatchResult[] = [];
    const matchedMaterialIds = new Set<string>();

    // 为每个条款查找相关材料
    for (const clauseId of clauseIds) {
      const relatedMaterials = this.clauseIndex.get(clauseId) || [];

      for (const materialId of relatedMaterials) {
        if (!matchedMaterialIds.has(materialId)) {
          const material = this.materialIndex.get(materialId);
          if (material) {
            const matchResult = this.createMatchResult(material, clauseId);
            matchedResults.push(matchResult);
            matchedMaterialIds.add(materialId);
          }
        }
      }
    }

    // 计算缺失材料
    const missingMaterials = this.calculateMissingMaterials(matchedResults);

    // 计算摘要
    const summary = this.calculateSummary(matchedResults);

    const result: MaterialMatcherResult = {
      success: true,
      matched_materials: matchedResults,
      missing_materials: missingMaterials,
      summary,
      metadata: {
        parseTime: Date.now() - startTime,
        matchedClausesCount: clauseIds.length,
        totalClausesCount: clauseIds.length,
      },
    };

    this.logger(`材料匹配完成: 找到 ${matchedResults.length} 个相关材料`);
    this.logger(`缺失材料: ${missingMaterials.length} 个`);
    this.logger(`匹配耗时: ${result.metadata?.parseTime}ms`);

    return result;
  }

  /**
   * 根据评审标准数据匹配材料（自动提取所有条款）
   * @param standardData 评审标准数据
   * @returns 匹配结果
   */
  matchMaterialsByStandard(standardData: StandardData): MaterialMatcherResult {
    this.logger(`开始匹配材料...分析评审标准`);

    // 提取所有条款 ID
    const allClauseIds: string[] = [];

    for (const chapter of standardData.chapters || []) {
      for (const section of chapter.sections || []) {
        for (const criteria of section.criteria || []) {
          if (criteria.id) {
            allClauseIds.push(criteria.id);
          }
        }
      }
    }

    this.logger(`评审标准分析完成: 找到 ${allClauseIds.length} 个评审条款`);

    return this.matchMaterialsByClauses(allClauseIds);
  }

  /**
   * 创建单个材料匹配结果
   */
  private createMatchResult(material: MaterialItem, clauseId: string): MaterialMatchResult {
    // 检查缺失要求
    const missingRequirements = this.checkMissingRequirements(material);

    // 计算优先级
    let priority: '高' | '中' | '低' = '中';
    if (this.config.enablePriorityCalculation) {
      priority = this.calculatePriority(material);
    }

    // 关联风险
    const associatedRisks = this.checkAssociatedRisks(material);

    return {
      material,
      matched_clauses: [clauseId],
      missing_requirements: missingRequirements,
      priority,
      associatedRisks,
    };
  }

  /**
   * 检查材料的缺失要求
   */
  private checkMissingRequirements(material: MaterialItem): string[] {
    const missing: string[] = [];

    // 检查常见缺失项
    for (const missingItem of material.common_missing_items || []) {
      // 简单实现：假设都是潜在缺失项
      // 实际可以结合医院具体情况判断
      missing.push(missingItem);
    }

    return missing;
  }

  /**
   * 计算材料优先级
   */
  private calculatePriority(material: MaterialItem): '高' | '中' | '低' {
    // 检查是否有明确的优先级标注
    const correlation = this.materialCorrelation.find(
      c => c.material_id === material.material_id,
    );

    if (correlation?.priority === '高') return '高';
    if (correlation?.priority === '低') return '低';

    // 基于分值和关联条款数计算
    const score = material.scoring_points || 0;
    const clauseCount = material.related_clauses.length;

    if (score >= 5 || clauseCount >= 3) return '高';
    if (score >= 3 || clauseCount >= 2) return '中';
    return '低';
  }

  /**
   * 检查关联风险
   */
  private checkAssociatedRisks(material: MaterialItem): string[] {
    const risks: string[] = [];

    // 基于类别检查风险
    const categoryRisks: Record<string, string[]> = {
      MAT_001: [
        '医院规模数据不完整可能影响评审得分',
        '功能任务说明不清晰可能导致质疑',
      ],
      MAT_002: [
        '资质过期将直接导致一票否决',
        '人员资质不符可能引发连锁问题',
      ],
      MAT_003: [
        '制度缺失可能导致质量管理体系不完善',
        '制度未更新可能影响评审通过率',
      ],
      MAT_004: [
        '质量记录缺失影响医疗质量评分',
        '不良事件报告不及时可能被扣分',
      ],
      MAT_005: [
        '护理记录不规范可能影响护理质量评分',
        '查对制度执行不到位可能引发护理安全问题',
      ],
      MAT_006: [
        '检验质控记录不全影响医技质量评分',
        '影像报告审核不到位可能影响诊断质量',
      ],
      MAT_007: [
        '党建记录不完整影响党的建设评分',
        '行风建设记录缺失可能导致行风问题',
      ],
    };

    const categoryRisk = categoryRisks[material.category_id];
    if (categoryRisk) {
      risks.push(...categoryRisk);
    }

    return risks;
  }

  /**
   * 计算缺失材料
   */
  private calculateMissingMaterials(matchedResults: MaterialMatchResult[]): MaterialItem[] {
    const matchedMaterialIds = new Set<string>();
    for (const result of matchedResults) {
      matchedMaterialIds.add(result.material.material_id);
    }

    // 所有材料中未匹配到的即为缺失
    const missing: MaterialItem[] = [];
    for (const material of this.materials) {
      if (!matchedMaterialIds.has(material.material_id)) {
        missing.push(material);
      }
    }

    return missing;
  }

  /**
   * 计算匹配摘要
   */
  private calculateSummary(matchedResults: MaterialMatchResult[]): MaterialSummary {
    const highCount = matchedResults.filter(r => r.priority === '高').length;
    const mediumCount = matchedResults.filter(r => r.priority === '中').length;
    const lowCount = matchedResults.filter(r => r.priority === '低').length;

    const totalPoints = matchedResults.reduce((sum, r) => sum + r.material.scoring_points, 0);
    const coveredClauses = new Set<string>();
    for (const result of matchedResults) {
      for (const clause of result.matched_clauses) {
        coveredClauses.add(clause);
      }
    }

    const totalClauses = this.clauseIndex.size;
    const coverageRate = totalClauses > 0 ? coveredClauses.size / totalClauses : 0;

    return {
      total_clauses_covered: coveredClauses.size,
      coverage_rate: Math.round(coverageRate * 10000) / 100, // 保留2位小数
      total_scoring_points: totalPoints,
      estimated_score: Math.round(totalPoints * 0.8), // 预估得分（假设80%分值可获得）
      high_priority_count: highCount,
      medium_priority_count: mediumCount,
      low_priority_count: lowCount,
    };
  }

  /**
   * 生成材料准备清单
   * @param matchedResults 匹配结果
   * @returns 材料清单对象
   */
  generateMaterialList(matchedResults: MaterialMatchResult[]): MaterialList {
    // 根据状态分类
    const notPrepared: MaterialItem[] = [];
    const prepared: MaterialItem[] = [];
    const underReview: MaterialItem[] = [];
    const completed: MaterialItem[] = [];

    const existingSet = new Set(this.config.existingMaterials || []);

    for (const result of matchedResults) {
      const material = result.material;
      // 简单估计：如果材料在已有列表中，标记为 prepared
      // 否则根据状态分类
      if (existingSet.has(material.material_id)) {
        prepared.push(material);
      } else if (material.material_name.includes('记录') || material.material_name.includes('台账')) {
        underReview.push(material); // 记录类材料可能需要时间整理
      } else {
        notPrepared.push(material);
      }
    }

    const summary = this.calculateSummary(matchedResults);

    return {
      total_items: matchedResults.length,
      prepared_count: prepared.length,
      not_prepared_count: notPrepared.length,
      under_review_count: underReview.length,
      completed_count: completed.length,
      missing_materials: notPrepared,
      materials: matchedResults.map(r => r.material),
      summary,
    };
  }

  /**
   * 检查材料关联关系
   * @param materialId 材料 ID
   * @returns 关联的材料列表
   */
  checkMaterialCorrelation(materialId: string): string[] {
    const material = this.materialIndex.get(materialId);
    if (!material) return [];

    const correlatedMaterials: string[] = [];

    // 检查是否有共同的评审条款
    const relatedClauses = material.related_clauses || [];

    for (const clause of relatedClauses) {
      const materialsForClause = this.clauseIndex.get(clause) || [];
      for (const matId of materialsForClause) {
        if (matId !== materialId && !correlatedMaterials.includes(matId)) {
          correlatedMaterials.push(matId);
        }
      }
    }

    return correlatedMaterials;
  }

  /**
   * 获取材料统计信息
   * @returns 统计信息对象
   */
  getStatistics(): {
    totalMaterials: number;
    byCategory: Record<string, number>;
    byPriority: Record<string, number>;
    totalScoringPoints: number;
  } {
    const byCategory: Record<string, number> = {};
    const byPriority: Record<string, number> = { 高: 0, 中: 0, 低: 0 };
    let totalScoringPoints = 0;

    for (const material of this.materials) {
      // 统计类别
      if (!byCategory[material.category_id]) {
        byCategory[material.category_id] = 0;
      }
      byCategory[material.category_id]++;

      // 计算优先级（基于分值）
      const priority = this.calculatePriority(material);
      byPriority[priority] = (byPriority[priority] || 0) + 1;

      // 累加分值
      totalScoringPoints += material.scoring_points || 0;
    }

    return {
      totalMaterials: this.materials.length,
      byCategory,
      byPriority,
      totalScoringPoints,
    };
  }

  /**
   * 导出匹配结果为 JSON
   * @param result 匹配结果
   * @param outputPath 输出文件路径
   */
  exportMatchResult(result: MaterialMatcherResult, outputPath: string): boolean {
    try {
      const output = {
        timestamp: new Date().toISOString(),
        summary: result.summary,
        matched_materials: result.matched_materials.map(m => ({
          material_id: m.material.material_id,
          material_name: m.material.material_name,
          matched_clauses: m.matched_clauses,
          priority: m.priority,
          missing_requirements: m.missing_requirements,
          associatedRisks: m.associatedRisks,
        })),
        missing_materials: result.missing_materials.map(m => ({
          material_id: m.material_id,
          material_name: m.material_name,
          category_id: m.category_id,
        })),
      };

      fs.writeFileSync(outputPath, JSON.stringify(output, null, 2), 'utf8');
      return true;
    } catch (error) {
      this.logger(`导出匹配结果失败: ${(error as Error).message}`);
      return false;
    }
  }

  /**
   * 设置已有材料列表（用于缺失检测）
   */
  setExistingMaterials(materials: string[]): void {
    this.config.existingMaterials = materials;
  }

  /**
   * 添加已有材料
   */
  addExistingMaterial(materialId: string): void {
    if (this.config.existingMaterials && !this.config.existingMaterials.includes(materialId)) {
      this.config.existingMaterials.push(materialId);
    }
  }

  /**
   * 获取材料完整信息
   */
  getMaterialById(materialId: string): MaterialItem | undefined {
    return this.materialIndex.get(materialId);
  }

  /**
   * 获取材料标签索引
   */
  getMaterialsByTag(tag: string): MaterialItem[] {
    const materialIds = this.tagIndex.get(`CAT_${tag}`);
    if (!materialIds) return [];

    return materialIds
      .map(id => this.materialIndex.get(id))
      .filter((m): m is MaterialItem => !!m);
  }

  /**
   * 根据关键词搜索材料
   */
  searchMaterials(keyword: string): MaterialItem[] {
    const keywordLower = keyword.toLowerCase();
    return this.materials.filter(
      m =>
        m.material_name.toLowerCase().includes(keywordLower) ||
        m.description.toLowerCase().includes(keywordLower) ||
        m.material_id.toLowerCase().includes(keywordLower),
    );
  }

  /**
   * 设置材料关联数据（用于优先级计算）
   */
  setMaterialCorrelation(correlation: {
    material_id: string;
    related_clauses: string[];
    priority: '高' | '中' | '低';
  }[]): void {
    this.materialCorrelation = correlation;
  }
}

// 导出默认实例
export const materialMatcher = new MaterialMatcher();
