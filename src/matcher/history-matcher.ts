/**
 * 历史问题匹配器 - History Matcher
 * 匹配医院历史评审问题，预测本次评审可能被关注的问题
 */

import * as fs from 'fs';

/**
 * 问题严重度枚举
 */
export type Severity = '低' | '中' | '高';

/**
 * 整改难度枚举
 */
export type RectificationDifficulty = '低' | '中' | '高';

/**
 * 问题分类信息
 */
export interface ProblemCategory {
  category_id: string;
  category_name: string;
  description: string;
  typical_scenarios: string[];
  rectification_difficulty: RectificationDifficulty;
  score_impact: string;
}

/**
 * 问题反馈历史
 */
export interface FeedbackRecord {
  review_round: string;
  department: string;
  feedback_date: string;
  issue_found: boolean;
  rectification_status: string;
}

/**
 * 历史问题数据
 */
export interface HistoricalProblem {
  problem_id: string;
  category_id: string;
  problem_name: string;
  description: string;
  severity: Severity;
  typical_scenarios: string[];
  rectification_requirements: string;
  correction_difficulty: RectificationDifficulty;
  rectification_deadline_days: number;
  related_clauses: string[];
  feedback_history: FeedbackRecord[];
  repeat_occurrence: number;
  score_deduction: number;
}

/**
 * 历史问题数据库
 */
export interface HistoryDatabase {
  version: string;
  revision_date: string;
  description: string;
  total_problems: number;
  last_updated: string;
  problem_categories: ProblemCategory[];
  problems: HistoricalProblem[];
}

/**
 * 问题匹配结果
 */
export interface ProblemMatchResult {
  problem: HistoricalProblem;
  match_type: 'scenario_match' | 'clause_match' | 'department_match' | 'category_match' | 'keyword_match';
  match_confidence: number; // 0-100
  matched_keywords: string[];
  repeat_warning?: string; // 重复出现警告
  unresolved_issues?: string[]; // 未整改问题
}

/**
 * 高亮问题信息
 */
export interface HighlightedProblem extends ProblemMatchResult {
  highlight_tags: string[]; // 高亮标签，如 '反复出现'、'未整改'、'整改不到位'
  severity_rated: Severity; // 评估严重度（可能高于原始严重度）
  risk_level: '高' | '中' | '低'; // 风险等级
  priority_score: number; // 优先级分数
}

/**
 * 问题关联预测
 */
export interface ProblemCorrelation {
  from_problem_id: string;
  to_problem_id: string;
  from_problem_name: string;
  to_problem_name: string;
  correlation_type: '连锁反应' | '同一原因' | '相关联' | '类似问题';
  correlation_strength: number; // 0-100
  prediction: string;
}

/**
 * 历史问题匹配器配置
 */
export interface HistoryMatcherConfig {
  // 关键词匹配阈值
  keywordMatchThreshold?: number;
  // 是否启用重复问题高亮
  enableRepeatHighlight?: boolean;
  // 是否启用未整改问题高亮
  enableUnresolvedHighlight?: boolean;
  // 是否启用问题关联预测
  enableCorrelationPrediction?: boolean;
  // 历史数据路径
  historyDataPath?: string;
}

/**
 * 综合匹配结果
 */
export interface HistoryMatcherResult {
  success: boolean;
  matched_problems: HighlightedProblem[];
  all_potential_problems: HighlightedProblem[];
  correlations: ProblemCorrelation[];
  summary: {
    total_matched: number;
    high_severity_count: number;
    medium_severity_count: number;
    low_severity_count: number;
    repeat_problems_count: number;
    unresolved_problems_count: number;
    correlates_count: number;
  };
  metadata?: {
    parseTime?: number;
    matchedProblemsCount?: number;
    matchedClausesCount?: number;
    scenarioCount?: number;
  };
  error?: string;
}

// 默认配置
const DEFAULT_CONFIG: HistoryMatcherConfig = {
  keywordMatchThreshold: 0.6,
  enableRepeatHighlight: true,
  enableUnresolvedHighlight: true,
  enableCorrelationPrediction: true,
  historyDataPath: './data/problem-history.json',
};

/**
 * 历史问题匹配器主类
 */
export class HistoryMatcher {
  private config: HistoryMatcherConfig;
  private categories: ProblemCategory[] = [];
  private problems: HistoricalProblem[] = [];
  private categoryIndex: Map<string, ProblemCategory> = new Map();
  private problemIndex: Map<string, HistoricalProblem> = new Map();
  private clauseIndex: Map<string, string[]> = new Map(); // 条款ID -> 问题ID列表
  private keywordIndex: Map<string, string[]> = new Map(); // 关键词 -> 问题ID列表
  private logger: (message: string) => void;

  constructor(config: HistoryMatcherConfig = {}, logger?: (message: string) => void) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.logger = logger || console.log;
  }

  /**
   * 加载历史问题数据
   * @param data 历史问题数据
   */
  loadHistoryData(data: HistoryDatabase): void {
    this.logger(`开始加载历史问题数据...`);
    const startTime = Date.now();
    this.categories = data.problem_categories || [];
    this.problems = data.problems || [];

    // 构建索引
    this.buildIndexes();

    this.logger(`历史问题数据加载完成: ${this.problems.length} 个问题, ${this.categories.length} 个分类`);
    this.logger(`构建索引耗时: ${Date.now() - startTime}ms`);
  }

  /**
   * 从文件加载历史问题数据
   * @param filePath 文件路径
   */
  loadHistoryDataFromFile(filePath: string): boolean {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(content) as HistoryDatabase;
      this.loadHistoryData(data);
      return true;
    } catch (error) {
      this.logger(`加载历史问题数据失败: ${(error as Error).message}`);
      return false;
    }
  }

  /**
   * 构建数据索引
   */
  private buildIndexes(): void {
    // 构建分类索引
    this.categoryIndex.clear();
    for (const category of this.categories) {
      this.categoryIndex.set(category.category_id, category);
    }

    // 构建问题索引和条款索引
    this.problemIndex.clear();
    this.clauseIndex.clear();
    this.keywordIndex.clear();

    for (const problem of this.problems) {
      this.problemIndex.set(problem.problem_id, problem);

      // 索引条款
      for (const clauseId of problem.related_clauses || []) {
        if (!this.clauseIndex.has(clauseId)) {
          this.clauseIndex.set(clauseId, []);
        }
        this.clauseIndex.get(clauseId)?.push(problem.problem_id);
      }

      // 索引关键词（问题名称、描述、典型场景）
      const keywords = this.extractKeywords(problem);
      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();
        if (!this.keywordIndex.has(keywordLower)) {
          this.keywordIndex.set(keywordLower, []);
        }
        this.keywordIndex.get(keywordLower)?.push(problem.problem_id);
      }
    }
  }

  /**
   * 提取问题的关键词
   */
  private extractKeywords(problem: HistoricalProblem): string[] {
    const keywords: string[] = [];

    // 添加问题名称关键词
    const nameKeywords = this.splitChinesePhrase(problem.problem_name);
    keywords.push(...nameKeywords);

    // 添加描述关键词
    const descKeywords = this.splitChinesePhrase(problem.description);
    keywords.push(...descKeywords);

    // 添加典型场景关键词
    for (const scenario of problem.typical_scenarios) {
      const scenarioKeywords = this.splitChinesePhrase(scenario);
      keywords.push(...scenarioKeywords);
    }

    // 添加分类名称
    const category = this.categoryIndex.get(problem.category_id);
    if (category) {
      keywords.push(...this.splitChinesePhrase(category.category_name));
    }

    // 去重
    return [...new Set(keywords)];
  }

  /**
   * 简单的中文短语分词
   */
  private splitChinesePhrase(text: string): string[] {
    // 简单分词：按常见分隔符拆分，然后添加原词
    const result: string[] = [text];
    const separators = ['：', ':', '、', '，', ' ', '（', '）', '(', ')'];

    for (const sep of separators) {
      if (text.includes(sep)) {
        const parts = text.split(sep).map(p => p.trim()).filter(p => p.length > 1);
        result.push(...parts);
      }
    }

    return result;
  }

  /**
   * 根据评审条款匹配历史问题
   * @param clauseIds 评审条款 ID 列表
   * @returns 匹配结果
   */
  matchProblemsByClauses(clauseIds: string[]): HistoryMatcherResult {
    const startTime = Date.now();
    this.logger(`开始匹配历史问题...条款数: ${clauseIds.length}`);

    const matchedResults: HighlightedProblem[] = [];
    const matchedProblemIds = new Set<string>();

    // 为每个条款查找相关问题
    for (const clauseId of clauseIds) {
      const relatedProblems = this.clauseIndex.get(clauseId) || [];

      for (const problemId of relatedProblems) {
        if (!matchedProblemIds.has(problemId)) {
          const problem = this.problemIndex.get(problemId);
          if (problem) {
            const matchResult = this.createMatchResult(problem, clauseId, 'clause_match');
            matchedResults.push(matchResult);
            matchedProblemIds.add(problemId);
          }
        }
      }
    }

    // 计算摘要
    const summary = this.calculateSummary(matchedResults);

    const result: HistoryMatcherResult = {
      success: true,
      matched_problems: matchedResults,
      all_potential_problems: matchedResults,
      correlations: this.config.enableCorrelationPrediction ? this.predictCorrelations(matchedResults) : [],
      summary,
      metadata: {
        parseTime: Date.now() - startTime,
        matchedProblemsCount: matchedResults.length,
        matchedClausesCount: clauseIds.length,
        scenarioCount: clauseIds.length,
      },
    };

    this.logger(`历史问题匹配完成: 找到 ${matchedResults.length} 个相关问题`);
    this.logger(`匹配耗时: ${result.metadata?.parseTime}ms`);

    return result;
  }

  /**
   * 根据医院信息匹配历史问题
   * @param hospitalInfo 医院信息
   * @returns 匹配结果
   */
  matchProblemsByHospitalInfo(hospitalInfo: any): HistoryMatcherResult {
    const startTime = Date.now();
    this.logger(`开始匹配历史问题...分析医院信息`);

    const matchedResults: HighlightedProblem[] = [];
    const matchedProblemIds = new Set<string>();

    // 提取医院特征关键词
    const hospitalKeywords = this.extractHospitalKeywords(hospitalInfo);

    // 根据关键词匹配问题
    for (const keyword of hospitalKeywords) {
      const relatedProblems = this.keywordIndex.get(keyword.toLowerCase()) || [];

      for (const problemId of relatedProblems) {
        if (!matchedProblemIds.has(problemId)) {
          const problem = this.problemIndex.get(problemId);
          if (problem) {
            const matchResult = this.createMatchResult(problem, keyword, 'keyword_match');
            matchedResults.push(matchResult);
            matchedProblemIds.add(problemId);
          }
        }
      }
    }

    // 计算摘要
    const summary = this.calculateSummary(matchedResults);

    const result: HistoryMatcherResult = {
      success: true,
      matched_problems: matchedResults,
      all_potential_problems: matchedResults,
      correlations: this.config.enableCorrelationPrediction ? this.predictCorrelations(matchedResults) : [],
      summary,
      metadata: {
        parseTime: Date.now() - startTime,
        matchedProblemsCount: matchedResults.length,
        matchedClausesCount: 0,
        scenarioCount: hospitalKeywords.length,
      },
    };

    this.logger(`历史问题匹配完成: 找到 ${matchedResults.length} 个相关问题`);
    this.logger(`匹配耗时: ${result.metadata?.parseTime}ms`);

    return result;
  }

  /**
   * 提取医院信息的关键词
   */
  private extractHospitalKeywords(hospitalInfo: any): string[] {
    const keywords: string[] = [];

    if (!hospitalInfo) return keywords;

    // 提取医院等级
    if (hospitalInfo.level) {
      if (hospitalInfo.level.includes('三级')) {
        keywords.push('三级医院评审', '三级医院');
      } else if (hospitalInfo.level.includes('二级')) {
        keywords.push('二级医院评审', '二级医院');
      }
    }

    // 提取医院类别
    if (hospitalInfo.category) {
      keywords.push(hospitalInfo.category);
    }

    // 提取科室信息
    if (hospitalInfo.departments) {
      for (const dept of hospitalInfo.departments) {
        if (dept.department_name) {
          keywords.push(dept.department_name);
        }
      }
    }

    // 提取业务特征
    if (hospitalInfo.annual_data) {
      const latest = hospitalInfo.annual_data[hospitalInfo.annual_data.length - 1];
      if (latest && latest.outpatient_visits > 500000) {
        keywords.push('门急诊量大', '门诊量大');
      }
      if (latest && latest.beds > 1000) {
        keywords.push('大型医院', '床位多');
      }
    }

    return keywords;
  }

  /**
   * 根据典型场景匹配历史问题
   * @param scenarios 典型场景列表
   * @returns 匹配结果
   */
  matchProblemsByScenarios(scenarios: string[]): HistoryMatcherResult {
    const startTime = Date.now();
    this.logger(`开始匹配历史问题...场景数: ${scenarios.length}`);

    const matchedResults: HighlightedProblem[] = [];
    const matchedProblemIds = new Set<string>();

    for (const scenario of scenarios) {
      // 查询包含该场景的问题
      for (const problem of this.problems) {
        if (!matchedProblemIds.has(problem.problem_id)) {
          for (const probScenario of problem.typical_scenarios) {
            if (this.stringSimilarity(scenario, probScenario) > 0.5) {
              const matchResult = this.createMatchResult(problem, scenario, 'scenario_match');
              matchedResults.push(matchResult);
              matchedProblemIds.add(problem.problem_id);
              break;
            }
          }
        }
      }
    }

    // 计算摘要
    const summary = this.calculateSummary(matchedResults);

    const result: HistoryMatcherResult = {
      success: true,
      matched_problems: matchedResults,
      all_potential_problems: matchedResults,
      correlations: this.config.enableCorrelationPrediction ? this.predictCorrelations(matchedResults) : [],
      summary,
      metadata: {
        parseTime: Date.now() - startTime,
        matchedProblemsCount: matchedResults.length,
        matchedClausesCount: 0,
        scenarioCount: scenarios.length,
      },
    };

    this.logger(`历史问题匹配完成: 找到 ${matchedResults.length} 个相关问题`);
    this.logger(`匹配耗时: ${result.metadata?.parseTime}ms`);

    return result;
  }

  /**
   * 创建单个问题匹配结果
   */
  private createMatchResult(
    problem: HistoricalProblem,
    matchKey: string,
    matchType: ProblemMatchResult['match_type'],
  ): HighlightedProblem {
    // 计算匹配置信度
    const matchConfidence = this.calculateMatchConfidence(problem, matchType, matchKey);

    // 检查是否重复出现
    let repeatWarning: string | undefined;
    if (this.config.enableRepeatHighlight && problem.repeat_occurrence > 0) {
      repeatWarning = `此问题在历史评审中出现过 ${problem.repeat_occurrence} 次`;
    }

    // 检查未整改问题
    let unresolvedIssues: string[] | undefined;
    if (this.config.enableUnresolvedHighlight) {
      unresolvedIssues = this.getUnresolvedIssues(problem);
    }

    // 计算高亮标签
    const highlightTags = this.generateHighlightTags(problem, repeatWarning, unresolvedIssues);

    // 计算风险等级
    const riskLevel = this.calculateRiskLevel(problem, highlightTags);

    // 计算优先级分数
    const priorityScore = this.calculatePriorityScore(problem, matchConfidence, riskLevel);

    return {
      problem,
      match_type: matchType,
      match_confidence: matchConfidence,
      matched_keywords: [matchKey],
      repeat_warning: repeatWarning,
      unresolved_issues: unresolvedIssues,
      highlight_tags: highlightTags,
      severity_rated: this.assessSeverity(problem, highlightTags),
      risk_level: riskLevel,
      priority_score: priorityScore,
    };
  }

  /**
   * 计算匹配置信度
   */
  private calculateMatchConfidence(
    problem: HistoricalProblem,
    matchType: ProblemMatchResult['match_type'],
    matchKey: string,
  ): number {
    let confidence = 50;

    // 根据匹配类型调整
    switch (matchType) {
      case 'clause_match':
        confidence += 30; // 条款匹配最可靠
        break;
      case 'scenario_match':
        confidence += 25;
        break;
      case 'keyword_match':
        confidence += 20;
        break;
      case 'category_match':
        confidence += 15;
        break;
      default:
        confidence += 10;
        break;
    }

    // 根据匹配关键词长度调整
    if (matchKey.length >= 10) confidence += 10;

    // 根据问题严重度调整（高严重度问题更值得注意）
    if (problem.severity === '高') confidence += 10;

    return Math.min(confidence, 100);
  }

  /**
   * 获取未整改的问题记录
   */
  private getUnresolvedIssues(problem: HistoricalProblem): string[] {
    const unresolved: string[] = [];

    for (const record of problem.feedback_history || []) {
      if (record.issue_found && record.rectification_status !== '已整改') {
        unresolved.push(`${record.review_round} - ${record.feedback_date}`);
      }
    }

    return unresolved;
  }

  /**
   * 生成高亮标签
   */
  private generateHighlightTags(
    problem: HistoricalProblem,
    repeatWarning?: string,
    unresolvedIssues?: string[],
  ): string[] {
    const tags: string[] = [];

    // 标记反复出现
    if (repeatWarning) {
      tags.push('反复出现');
    }

    // 标记未整改
    if (unresolvedIssues && unresolvedIssues.length > 0) {
      tags.push('未整改');
    }

    // 标记整改难度高
    if (problem.correction_difficulty === '高') {
      tags.push('整改难度高');
    }

    // 标记扣分高
    if (problem.score_deduction >= 15) {
      tags.push('高风险扣分');
    } else if (problem.score_deduction >= 8) {
      tags.push('中风险扣分');
    }

    return tags;
  }

  /**
   * 评估问题严重度（基于历史数据和高亮标签）
   */
  private assessSeverity(problem: HistoricalProblem, highlightTags: string[]): Severity {
    let severity = problem.severity;

    // 如果有未整改标签，提升严重度
    if (highlightTags.includes('未整改') && severity !== '高') {
      severity = '高';
    }

    // 如果有反复出现和整改难度高标签，提升严重度
    if (highlightTags.includes('反复出现') && highlightTags.includes('整改难度高')) {
      if (severity !== '高') severity = '高';
    }

    return severity;
  }

  /**
   * 计算风险等级
   */
  private calculateRiskLevel(
    problem: HistoricalProblem,
    highlightTags: string[],
  ): '高' | '中' | '低' {
    const baseRisk = this.severityToRisk(problem.severity);

    // 风险提升因子
    let riskBoost = 0;

    if (highlightTags.includes('未整改')) riskBoost += 2;
    if (highlightTags.includes('反复出现')) riskBoost += 1;
    if (highlightTags.includes('整改难度高')) riskBoost += 1;

    // 转换为风险等级
    if (baseRisk === '高' || riskBoost >= 3) return '高';
    if (baseRisk === '中' || riskBoost >= 2) return '中';
    return '低';
  }

  /**
   * 将问题严重度转换为风险等级
   */
  private severityToRisk(severity: Severity): '高' | '中' | '低' {
    if (severity === '高') return '高';
    if (severity === '中') return '中';
    return '低';
  }

  /**
   * 计算优先级分数
   */
  private calculatePriorityScore(
    problem: HistoricalProblem,
    matchConfidence: number,
    riskLevel: '高' | '中' | '低',
  ): number {
    let score = 0;

    // 匹配置信度分数（0-40分）
    score += (matchConfidence / 100) * 40;

    // 严重度分数（0-20分）
    if (problem.severity === '高') score += 20;
    else if (problem.severity === '中') score += 10;
    else score += 5;

    // 风险等级分数（0-20分）
    if (riskLevel === '高') score += 20;
    else if (riskLevel === '中') score += 10;
    else score += 5;

    // 整改难度分数（0-10分）
    if (problem.correction_difficulty === '高') score += 10;
    else if (problem.correction_difficulty === '中') score += 5;

    return Math.round(score);
  }

  /**
   * 预测问题关联
   */
  private predictCorrelations(
    matchedProblems: HighlightedProblem[],
  ): ProblemCorrelation[] {
    const correlations: ProblemCorrelation[] = [];

    if (!this.config.enableCorrelationPrediction || matchedProblems.length < 2) {
      return correlations;
    }

    // 构建科室与问题的映射
    const departmentProblemMap: Map<string, string[]> = new Map();
    for (const match of matchedProblems) {
      const category = this.categoryIndex.get(match.problem.category_id);
      if (category) {
        const dept = this.categoryToDepartment(category.category_name);
        if (!departmentProblemMap.has(dept)) {
          departmentProblemMap.set(dept, []);
        }
        departmentProblemMap.get(dept)?.push(match.problem.problem_id);
      }
    }

    // 分析同一科室内的问题关联
    for (const [, problemIds] of departmentProblemMap) {
      if (problemIds.length >= 2) {
        for (let i = 0; i < problemIds.length; i++) {
          for (let j = i + 1; j < problemIds.length; j++) {
            const p1 = this.problemIndex.get(problemIds[i]);
            const p2 = this.problemIndex.get(problemIds[j]);
            if (p1 && p2) {
              correlations.push({
                from_problem_id: p1.problem_id,
                to_problem_id: p2.problem_id,
                from_problem_name: p1.problem_name,
                to_problem_name: p2.problem_name,
                correlation_type: '同一原因',
                correlation_strength: 70,
                prediction: `两问题可能由同一管理原因导致，建议同步整改`,
              });
            }
          }
        }
      }
    }

    return correlations;
  }

  /**
   * 将问题分类转换为科室名称
   */
  private categoryToDepartment(categoryName: string): string {
    const mapping: Record<string, string> = {
      '材料缺失类': '院办/办公室',
      '制度不全类': '医务科/质控办',
      '记录缺失类': '质控办/病案室',
      '人员资质类': '人事科/医务科',
      '设备管理类': '设备科',
      '医疗质量类': '医务科/质控办',
      '护理质量类': '护理部',
      '药事管理类': '药剂科',
      '院感防控类': '院感科/疾控科',
      '应急管理类': '院办/应急办',
    };

    return mapping[categoryName] || '相关部门';
  }

  /**
   * 计算字符串相似度（简单实现）
   */
  private stringSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

    let matchCount = 0;
    const shorterLength = shorter.length;

    for (let i = 0; i < shorterLength; i++) {
      if (longer.includes(shorter.charAt(i))) {
        matchCount++;
      }
    }

    return matchCount / longer.length;
  }

  /**
   * 计算匹配摘要
   */
  private calculateSummary(matchedResults: HighlightedProblem[]): {
    total_matched: number;
    high_severity_count: number;
    medium_severity_count: number;
    low_severity_count: number;
    repeat_problems_count: number;
    unresolved_problems_count: number;
    correlates_count: number;
  } {
    const highCount = matchedResults.filter(p => p.severity_rated === '高').length;
    const mediumCount = matchedResults.filter(p => p.severity_rated === '中').length;
    const lowCount = matchedResults.filter(p => p.severity_rated === '低').length;

    const repeatCount = matchedResults.filter(p => p.repeat_warning !== undefined).length;
    const unresolvedCount = matchedResults.filter(p => p.unresolved_issues && p.unresolved_issues.length > 0).length;

    return {
      total_matched: matchedResults.length,
      high_severity_count: highCount,
      medium_severity_count: mediumCount,
      low_severity_count: lowCount,
      repeat_problems_count: repeatCount,
      unresolved_problems_count: unresolvedCount,
      correlates_count: 0,
    };
  }

  /**
   * 获取问题分类列表
   */
  getCategories(): ProblemCategory[] {
    return this.categories;
  }

  /**
   * 获取问题详细信息
   */
  getProblemById(problemId: string): HistoricalProblem | undefined {
    return this.problemIndex.get(problemId);
  }

  /**
   * 获取问题分类信息
   */
  getCategoryById(categoryId: string): ProblemCategory | undefined {
    return this.categoryIndex.get(categoryId);
  }

  /**
   * 根据关键词搜索问题
   */
  searchProblems(keyword: string): HistoricalProblem[] {
    const keywordLower = keyword.toLowerCase();
    const matchedProblemIds = new Set<string>();

    // 直接匹配
    const directMatch = this.keywordIndex.get(keywordLower);
    if (directMatch) {
      for (const id of directMatch) {
        matchedProblemIds.add(id);
      }
    }

    // 模糊匹配
    for (const [key, ids] of this.keywordIndex) {
      if (key.includes(keywordLower) && key !== keywordLower) {
        for (const id of ids) {
          matchedProblemIds.add(id);
        }
      }
    }

    return Array.from(matchedProblemIds)
      .map(id => this.problemIndex.get(id))
      .filter((p): p is HistoricalProblem => !!p);
  }

  /**
   * 获取所有问题统计
   */
  getStatistics(): {
    totalProblems: number;
    totalCategories: number;
    bySeverity: Record<string, number>;
    byCategory: Record<string, number>;
    byDifficulty: Record<string, number>;
    totalScoreDeduction: number;
  } {
    const bySeverity: Record<string, number> = { 高: 0, 中: 0, 低: 0 };
    const byCategory: Record<string, number> = {};
    const byDifficulty: Record<string, number> = { 高: 0, 中: 0, 低: 0 };
    let totalScoreDeduction = 0;

    for (const problem of this.problems) {
      // 统计严重度
      bySeverity[problem.severity] = (bySeverity[problem.severity] || 0) + 1;

      // 统计分类
      const category = this.categoryIndex.get(problem.category_id);
      const categoryName = category ? category.category_name : problem.category_id;
      byCategory[categoryName] = (byCategory[categoryName] || 0) + 1;

      // 统计整改难度
      byDifficulty[problem.correction_difficulty] =
        (byDifficulty[problem.correction_difficulty] || 0) + 1;

      // 累计扣分
      totalScoreDeduction += problem.score_deduction;
    }

    return {
      totalProblems: this.problems.length,
      totalCategories: this.categories.length,
      bySeverity,
      byCategory,
      byDifficulty,
      totalScoreDeduction,
    };
  }

  /**
   * 检查问题关联关系
   */
  checkProblemCorrelation(problemId1: string, problemId2: string): {
    correlated: boolean;
    correlationType?: string;
    strength?: number;
  } {
    const p1 = this.problemIndex.get(problemId1);
    const p2 = this.problemIndex.get(problemId2);

    if (!p1 || !p2) {
      return { correlated: false };
    }

    // 检查是否在同一科室
    const c1 = this.categoryIndex.get(p1.category_id);
    const c2 = this.categoryIndex.get(p2.category_id);

    if (c1 && c2 && c1.category_name === c2.category_name) {
      return {
        correlated: true,
        correlationType: '同一分类',
        strength: 80,
      };
    }

    // 检查是否有共同条款
    const commonClauses = p1.related_clauses.filter(clause =>
      p2.related_clauses.includes(clause),
    );

    if (commonClauses.length > 0) {
      return {
        correlated: true,
        correlationType: '共同条款',
        strength: 60 + commonClauses.length * 10,
      };
    }

    // 检查是否典型场景相似
    for (const s1 of p1.typical_scenarios) {
      for (const s2 of p2.typical_scenarios) {
        if (this.stringSimilarity(s1, s2) > 0.5) {
          return {
            correlated: true,
            correlationType: '相似场景',
            strength: Math.round(this.stringSimilarity(s1, s2) * 100),
          };
        }
      }
    }

    return { correlated: false };
  }

  /**
   * 设置配置
   */
  setConfig(config: Partial<HistoryMatcherConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取问题风险Ranking
   */
  getRiskRanking(): HighlightedProblem[] {
    // 对所有问题按优先级排序
    const allProblems = this.problems.map(problem => {
      const matchResult = this.createMatchResult(problem, 'ranking', 'category_match');
      return matchResult;
    });

    return allProblems.sort((a, b) => b.priority_score - a.priority_score);
  }
}

// 导出默认实例
export const historyMatcher = new HistoryMatcher();
