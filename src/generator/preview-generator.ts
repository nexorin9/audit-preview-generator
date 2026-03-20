/**
 * 检查预告生成器
 * Audit Preview Generator
 *
 * 整合所有分析结果，生成完整的检查预告报告
 */

import * as fs from 'fs';
import * as Handlebars from 'handlebars';

// 评审标准相关类型
interface Criterion {
  id: string;
  title: string;
  description: string;
  points: number;
  tags: string[];
  category: string;
  level: string;
  review_key_point: string;
  related_previous?: string[];
}

interface Section {
  section_id: string;
  section_name: string;
  criteria: Criterion[];
}

interface Chapter {
  chapter_id: string;
  chapter_name: string;
  description: string;
  sections: Section[];
}

interface StandardDatabase {
  version: string;
  standard_name: string;
  revision_date: string;
  description: string;
  total_chapters: number;
  chapters: Chapter[];
}

// 医院信息相关类型
interface Department {
  dept_id: string;
  dept_name: string;
  dept_type: string;
  bed_count: number;
  staff_count: number;
  senior_staff_count: number;
}

interface HospitalInfo {
  hospital_name: string;
  hospital_level: string;
  hospital_category: string;
  established_date: string;
  address: string;
  bed_count: number;
  staff_count: number;
  departments: Department[];
  annual_data: {
    year: number;
    outpatients: number;
    inpatients: number;
    surgeries: number;
    average_stay: number;
    bed_utilization: number;
    drug_ratio: number;
    avg_cost: number;
  }[];
}

// 材料模板相关类型
interface MaterialTemplate {
  material_id: string;
  material_name: string;
  description: string;
  required_sections: string[];
  common_missing_items: string[];
  scoring_points: number;
  related_clauses: string[];
  category_id: string;
  format: string;
  retention_period: string;
}

// 问题历史相关类型
interface ProblemHistory {
  problem_id: string;
  problem_category: string;
  problem_type: string;
  description: string;
  typical_scenarios: string[];
  rectification_difficulty: '低' | '中' | '高';
  score_impact: string;
  example_hospitals: string[];
}

/// @ts-ignore
/// <summary>
/// 风险点类型 - 保留此类型定义供未来使用
/// </summary>
interface RiskPoint {
  risk_id: string;
  risk_description: string;
  risk_level: '高' | '中' | '低';
  affected_clauses: string[];
  impact_area: string;
  suggestions: string[];
  source: string;
}

// 生成器参数类型
interface GeneratorParams {
  hospitalInfo: HospitalInfo;
  standard: StandardDatabase;
  materialTemplates: MaterialTemplate[];
  problemHistory: ProblemHistoryCategory[];
}

// 生成结果类型
interface PreviewResult {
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
  appendices: {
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

/**
 * 检查预告生成器主类
 */
export class PreviewGenerator {
  private hospitalInfo: HospitalInfo;
  private standard: StandardDatabase;
  private materialTemplates: MaterialTemplate[];
  private problemHistory: ProblemHistoryCategory[];

  constructor(params: GeneratorParams) {
    this.hospitalInfo = params.hospitalInfo;
    this.standard = params.standard;
    this.materialTemplates = params.materialTemplates;
    this.problemHistory = params.problemHistory;
  }

  /**
   * 生成检查预告报告
   */
  generate(): PreviewResult {
    const reportId = `PREV-${this.hospitalInfo.hospital_name}-${new Date().getTime()}`;
    const generatedAt = new Date().toISOString();

    // 1. 构建医院概览
    const hospitalOverview = this.buildHospitalOverview();

    // 2. 识别评审重点
    const reviewFocus = this.identifyReviewFocus();

    // 3. 生成自查清单
    const selfCheckLists = this.generateSelfCheckLists();

    // 4. 预测通过率
    const prediction = this.predictPassRate();

    // 5. 生成改进建议
    const recommendations = this.generateRecommendations();

    // 6. 构建附录
    const appendices = this.buildAppendices();

    return {
      header: {
        report_id: reportId,
        generated_at: generatedAt,
        hospital_name: this.hospitalInfo.hospital_name,
        hospital_level: this.hospitalInfo.hospital_level,
        standard_version: this.standard.version,
        preview_type: this.hospitalInfo.hospital_level === '三级' ? '三级医院': '二级医院'
      },
      hospital_overview: hospitalOverview,
      review_focus: reviewFocus,
      self_check_lists: selfCheckLists,
      prediction: prediction,
      recommendations: recommendations,
      appendices: appendices
    };
  }

  /**
   * 构建医院概览
   */
  private buildHospitalOverview(): PreviewResult['hospital_overview'] {
    // 获取最新年度数据
    const recentData = this.hospitalInfo.annual_data.sort((a, b) => b.year - a.year)[0] || {
      year: new Date().getFullYear(),
      outpatients: 0,
      inpatients: 0,
      surgeries: 0,
      average_stay: 0,
      bed_utilization: 0,
      drug_ratio: 0,
      avg_cost: 0
    };

    // 部门分类统计
    const departmentsByType: Record<string, number> = {};
    this.hospitalInfo.departments.forEach(dept => {
      const type = dept.dept_type || 'Other';
      departmentsByType[type] = (departmentsByType[type] || 0) + 1;
    });

    return {
      basic_info: {
        name: this.hospitalInfo.hospital_name,
        level: this.hospitalInfo.hospital_level,
        category: this.hospitalInfo.hospital_category,
        beds: this.hospitalInfo.bed_count,
        staff: this.hospitalInfo.staff_count,
        address: this.hospitalInfo.address
      },
      department_summary: {
        total_departments: this.hospitalInfo.departments.length,
        departments_by_type: departmentsByType
      },
      recent_performance: {
        year: recentData.year,
        outpatients: recentData.outpatients,
        inpatients: recentData.inpatients,
        surgeries: recentData.surgeries,
        avg_stay: recentData.average_stay,
        bed_utilization: recentData.bed_utilization,
        drug_ratio: recentData.drug_ratio,
        avg_cost: recentData.avg_cost
      }
    };
  }

  /**
   * 识别评审重点
   */
  private identifyReviewFocus(): PreviewResult['review_focus'] {
    const highPriorityClauses = this.identifyHighPriorityClauses();
    const materialRequirements = this.identifyMaterialRequirements();
    const riskAlerts = this.identifyRiskAlerts();

    return {
      high_priority_clauses: highPriorityClauses,
      material_requirements: materialRequirements,
      risk_alerts: riskAlerts
    };
  }

  /**
   * 识别高优先级评审条款
   */
  private identifyHighPriorityClauses(): PreviewResult['review_focus']['high_priority_clauses'] {
    const priorityClauses: PreviewResult['review_focus']['high_priority_clauses'] = [];

    // 遍历所有条款，识别风险高的
    this.standard.chapters.forEach(chapter => {
      chapter.sections.forEach(section => {
        section.criteria.forEach(criteria => {
          const priority = this.calculateClausePriority(criteria);
          // 将中文优先级转换为英文
          const englishPriority = priority === '高' ? 'high' : priority === '中' ? 'medium' : 'low';
          if (priority === '高' || priority === '中') {
            priorityClauses.push({
              clause_id: criteria.id,
              clause_title: criteria.title,
              priority: englishPriority,
              reason: this.getPriorityReason(criteria)
            });
          }
        });
      });
    });

    // 按优先级排序
    const priorityOrder: Record<string, number> = { 'high': 0, 'medium': 1, 'low': 2 };
    return priorityClauses.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  }

  /**
   * 计算条款优先级
   */
  private calculateClausePriority(criteria: Criterion): '高' | '中' | '低' {
    let score = 0;

    // 基于分值
    if (criteria.points >= 5) score += 2;
    else if (criteria.points >= 3) score += 1;

    // 基于标签
    const sensitiveTags = ['资质', '人员', '安全', '核心制度', '许可证'];
    criteria.tags.forEach(tag => {
      if (sensitiveTags.some(sensitive => tag.includes(sensitive))) {
        score += 1;
      }
    });

    // 基于问题历史匹配
    const relatedProblems = this.problemHistory.filter(problem =>
      this.doesProblemMatchCriteria(problem, criteria)
    );
    if (relatedProblems.length > 0) {
      score += relatedProblems.length * 0.5;
    }

    if (score >= 4) return '高';
    if (score >= 2) return '中';
    return '低';
  }

  /**
   * 获取优先级原因
   */
  private getPriorityReason(criteria: Criterion): string {
    const reasons: string[] = [];

    if (criteria.points >= 5) {
      reasons.push(`高分值条款（${criteria.points}分）`);
    }

    const sensitiveTags = ['资质', '人员', '安全', '核心制度', '许可证'];
    const foundSensitive = criteria.tags.filter(tag =>
      sensitiveTags.some(sensitive => tag.includes(sensitive))
    );
    if (foundSensitive.length > 0) {
      reasons.push(`涉及敏感领域：${foundSensitive.join('，')}`);
    }

    if (criteria.level.includes('必须')) {
      reasons.push('强制性要求');
    }

    return reasons.join('；') || '一般性评审条款';
  }

  /**
   * 问题是否匹配条款
   */
  private doesProblemMatchCriteria(problem: ProblemHistoryCategory, criteria: Criterion): boolean {
    // 基于关键词匹配
    const keywords = this.extractKeywordsFromCriteria(criteria);
    const problemDesc = problem.description + problem.category_name;

    return keywords.some(keyword =>
      problemDesc.includes(keyword)
    );
  }

  /**
   * 从条款中提取关键词
   */
  private extractKeywordsFromCriteria(criteria: Criterion): string[] {
    const keywords: string[] = [];

    // 提取标题关键词
    const titleKeywords = criteria.title
      .replace(/[\d.]/g, '')
      .split(/[\s，。]/)
      .filter(w => w.length >= 2);
    keywords.push(...titleKeywords);

    // 提取标签中的关键词
    keywords.push(...criteria.tags);

    return [...new Set(keywords)].slice(0, 10);
  }

  /**
   * 识别材料需求
   */
  private identifyMaterialRequirements(): PreviewResult['review_focus']['material_requirements'] {
    const requirements: PreviewResult['review_focus']['material_requirements'] = [];

    // 遍历高优先级条款，查找所需材料
    const highPriorityClauses = this.identifyHighPriorityClauses();
    highPriorityClauses.forEach(pClause => {
      // 查找相关材料
      this.materialTemplates.forEach(material => {
        if (material.related_clauses.includes(pClause.clause_id)) {
          requirements.push({
            material_name: material.material_name,
            status: 'pending', // 默认状态
            required_by_clauses: material.related_clauses,
            missing_items: material.common_missing_items
          });
        }
      });
    });

    // 去重
    const seen = new Set<string>();
    return requirements.filter(req => {
      if (seen.has(req.material_name)) return false;
      seen.add(req.material_name);
      return true;
    });
  }

  /**
   * 识别风险预警
   */
  private identifyRiskAlerts(): PreviewResult['review_focus']['risk_alerts'] {
    const highRiskItems: PreviewResult['review_focus']['risk_alerts']['high_risk_items'] = [];
    let highCount = 0, mediumCount = 0, lowCount = 0;

    // 分析问题历史
    this.problemHistory.forEach(problem => {
      if (problem.rectification_difficulty === '高') {
        highCount++;
        highRiskItems.push({
          description: `${problem.category_name}：${problem.description}`,
          affected_clauses: ['多条款涉及'],
          suggestions: ['提前整改', '准备佐证材料', '制定整改计划']
        });
      } else if (problem.rectification_difficulty === '中') {
        mediumCount++;
      } else {
        lowCount++;
      }
    });

    // 分析人员配备异常
    if (this.hospitalInfo.departments.length > 0) {
      const avgStaffPerDept = this.hospitalInfo.staff_count / this.hospitalInfo.departments.length;
      if (avgStaffPerDept < 20) {
        highCount++;
        highRiskItems.push({
          description: '人员配置密度偏低',
          affected_clauses: ['1.2.1', '1.2.2', '1.2.3'],
          suggestions: ['补充人员', '调整科室设置', '准备人员调配方案']
        });
      }
    }

    return {
      risk_level: highCount > 2 ? 'high' : highCount > 0 ? 'medium' : 'low',
      risk_count: highCount + mediumCount + lowCount,
      high_risk_items: highRiskItems.slice(0, 10) // 最多返回10个
    };
  }

  /**
   * 生成自查清单
   */
  private generateSelfCheckLists(): PreviewResult['self_check_lists'] {
    const checkLists: PreviewResult['self_check_lists'] = [];

    // 按 category 分组生成清单
    const categoryMap: Record<string, { criteria: Criterion[]; description: string }> = {};

    this.standard.chapters.forEach(chapter => {
      chapter.sections.forEach(section => {
        section.criteria.forEach(criteria => {
          const category = criteria.category;
          if (!categoryMap[category]) {
            categoryMap[category] = { criteria: [], description: category };
          }
          categoryMap[category].criteria.push(criteria);
        });
      });
    });

    Object.entries(categoryMap).forEach(([category, data]) => {
      const checklist: {
        item_id: string;
        item_content: string;
        status: '未检查' | '已检查' | '有问题' | '已整改';
        notes: string;
      }[] = data.criteria.map((criteria, index) => ({
        item_id: `${category}-${index + 1}`,
        item_content: `${criteria.id} ${criteria.title}`,
        status: '未检查',
        notes: criteria.review_key_point
      }));

      checkLists.push({
        category: category,
        checklist: checklist
      });
    });

    return checkLists;
  }

  /**
   * 预测通过率
   */
  private predictPassRate(): PreviewResult['prediction'] {
    let score = 100;
    const deductions: Record<string, number> = {};

    // 1. 材料完整性扣分
    const missingMaterials = this.materialTemplates.filter(mat =>
      !this.hasMaterial(mat.material_id)
    );
    const materialDeduction = Math.min(missingMaterials.length * 2, 20);
    score -= materialDeduction;
    deductions['材料完整性'] = materialDeduction;

    // 2. 历史问题影响
    const highDifficultyProblems = this.problemHistory.filter(p =>
      p.rectification_difficulty === '高'
    );
    const historyDeduction = Math.min(highDifficultyProblems.length * 3, 15);
    score -= historyDeduction;
    deductions['历史问题影响'] = historyDeduction;

    // 3. 异常指标影响
    const recentData = this.hospitalInfo.annual_data.sort((a, b) => b.year - a.year)[0];
    if (recentData) {
      if (recentData.drug_ratio > 0.35) {
        score -= 5;
        deductions['异常指标影响'] = (deductions['异常指标影响'] || 0) + 5;
      }
      // 使用 average_stay 而不是 avg_stay
      if (recentData.average_stay > 12) {
        score -= 3;
        deductions['异常指标影响'] = (deductions['异常指标影响'] || 0) + 3;
      }
    }

    // 计算通过率
    const passProbability = Math.max(score, 0);
    const confidenceMin = Math.max(passProbability - 5, 0);
    const confidenceMax = Math.min(passProbability + 5, 100);

    // 评估
    let assessmentText = '';
    if (passProbability >= 90) assessmentText = '通过可能性很大';
    else if (passProbability >= 75) assessmentText = '通过可能性较大';
    else if (passProbability >= 60) assessmentText = '通过有一定风险';
    else assessmentText = '通过风险较高，需重点整改';

    return {
      pass_probability: passProbability,
      confidence_interval: {
        min: confidenceMin,
        max: confidenceMax
      },
      assessment: {
        material_completeness: deductions['材料完整性'] || 0,
        history_impact: deductions['历史问题影响'] || 0,
        anomaly_impact: deductions['异常指标影响'] || 0,
        total_score: score,
        evaluation: assessmentText
      }
    };
  }

  /**
   * 检查是否已有某材料
   */
  private hasMaterial(_materialId: string): boolean {
    // 模拟检查，实际应从医院上传的材料列表中检查
    // 这里返回 false 表示都需要准备
    return false;
  }

  /**
   * 生成改进建议
   */
  private generateRecommendations(): PreviewResult['recommendations'] {
    const recommendations: PreviewResult['recommendations'] = [];

    // 基于问题历史生成建议
    this.problemHistory.forEach(problem => {
      if (problem.rectification_difficulty === '高') {
        recommendations.push({
          priority: 'high',
          action: `整改${problem.category_name}问题`,
          estimated_effort: '中等',
          expected_impact: '显著降低风险'
        });
      } else if (problem.rectification_difficulty === '中') {
        recommendations.push({
          priority: 'medium',
          action: `准备${problem.category_name}相关材料`,
          estimated_effort: '较小',
          expected_impact: '降低中等风险'
        });
      }
    });

    // 基于材料缺失生成建议
    const missingMaterials = this.materialTemplates.filter(mat =>
      !this.hasMaterial(mat.material_id)
    );
    if (missingMaterials.length > 5) {
      recommendations.push({
        priority: 'medium',
        action: '提前准备评审材料，避免临时突击',
        estimated_effort: '较大',
        expected_impact: '提高材料完整性'
      });
    }

    // 基于高分值条款生成建议
    this.standard.chapters.forEach(chapter => {
      chapter.sections.forEach(section => {
        section.criteria.forEach(criteria => {
          if (criteria.points >= 5) {
            recommendations.push({
              priority: 'high',
              action: `重点关注条款 ${criteria.id}：${criteria.title}`,
              estimated_effort: '中等',
              expected_impact: '获取高分值'
            });
          }
        });
      });
    });

    // 按优先级排序
    const priorityOrder = { '紧急': 0, 'high': 1, 'medium': 2, 'low': 3 };
    return recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  }

  /**
   * 构建附录
   */
  private buildAppendices(): PreviewResult['appendices'] {
    const clauseMapping: PreviewResult['appendices']['clause_mapping'] = [];

    this.standard.chapters.forEach(chapter => {
      chapter.sections.forEach(section => {
        section.criteria.forEach(criteria => {
          const relatedMaterials = this.materialTemplates
            .filter(mat => mat.related_clauses.includes(criteria.id))
            .map(mat => mat.material_name);

          // ProblemHistoryCategory 没有 problem_type，使用 category_name 替代
          const possibleProblems = this.problemHistory
            .filter(problem => this.doesProblemMatchCriteria(problem, criteria))
            .map(problem => problem.category_name);

          clauseMapping.push({
            clause_id: criteria.id,
            clause_title: criteria.title,
            related_materials: relatedMaterials,
            possible_problems: [...new Set(possibleProblems)]
          });
        });
      });
    });

    // 构建问题索引（基于问题分类）
    const problemIndex: PreviewResult['appendices']['problem_index'] = [];
    const problemTypeCount: Record<string, { count: number; clauses: string[] }> = {};

    this.problemHistory.forEach(problem => {
      const type = problem.category_name;
      if (!problemTypeCount[type]) {
        problemTypeCount[type] = { count: 0, clauses: [] };
      }
      problemTypeCount[type].count++;
      // ProblemCategory 没有 example_hospitals，使用 typical_scenarios 替代
      problemTypeCount[type].clauses.push(...problem.typical_scenarios || []);
    });

    Object.entries(problemTypeCount).forEach(([type, data]) => {
      problemIndex.push({
        problem_type: type,
        count: data.count,
        affected_clauses: [...new Set(data.clauses)].slice(0, 5)
      });
    });

    return {
      clause_mapping: clauseMapping,
      problem_index: problemIndex
    };
  }

  /**
   * 将结果导出为 JSON
   */
  exportToJson(outputPath: string): void {
    const result = this.generate();
    fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8');
    console.log(`检查预告报告已导出到: ${outputPath}`);
  }

  /**
   * 将结果渲染为 HTML
   */
  exportToHtml(outputPath: string): string {
    const result = this.generate();

    let templateStr = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>检查预告报告 - {{header.hospital_name}}</title>
      <style>
        body { font-family: "Microsoft YaHei", sans-serif; margin: 40px; color: #333; }
        .header { border-bottom: 2px solid #2c3e50; padding-bottom: 20px; margin-bottom: 30px; }
        .section { margin-bottom: 30px; }
        .section-title { font-size: 18px; font-weight: bold; color: #2c3e50; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 15px; }
        .sub-section { margin-left: 20px; margin-bottom: 15px; }
        .risk-high { color: #e74c3c; font-weight: bold; }
        .risk-medium { color: #f39c12; font-weight: bold; }
        .risk-low { color: #27ae60; }
        .table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        .table th { background-color: #f2f2f2; }
        .card { border: 1px solid #ddd; border-radius: 5px; padding: 15px; margin-bottom: 15px; }
        .prediction-score { font-size: 48px; font-weight: bold; text-align: center; margin: 20px 0; }
        .score-high { color: #27ae60; }
        .score-medium { color: #f39c12; }
        .score-low { color: #e74c3c; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>飞行检查预告报告</h1>
        <p><strong>报告编号：</strong>{{header.report_id}}</p>
        <p><strong>生成时间：</strong>{{header.generated_at}}</p>
        <p><strong>医院名称：</strong>{{header.hospital_name}}</p>
        <p><strong>医院等级：</strong>{{header.hospital_level}}</p>
        <p><strong>标准版本：</strong>{{header.standard_version}}</p>
      </div>

      <div class="section">
        <div class="section-title">一、医院概况</div>
        <div class="card">
          <p><strong>基本信息：</strong> {{header.hospital_level}} {{header.hospital_category}} {{hospital_overview.basic_info.name}}</p>
          <p><strong>床位数：</strong> {{hospital_overview.basic_info.beds}}张</p>
          <p><strong>员工数：</strong> {{hospital_overview.basic_info.staff}}人</p>
          <p><strong>地址：</strong> {{hospital_overview.basic_info.address}}</p>
        </div>
        <div class="card">
          <p><strong>科室数量：</strong> {{hospital_overview.department_summary.total_departments}}</p>
          <p><strong>科室类型分布：</strong> {{joinObject hospital_overview.department_summary.departments_by_type "，"}}</p>
        </div>
        <div class="card">
          <p><strong>近三年主要指标：</strong> 出院人数 {{hospital_overview.recent_performance.inpatients}}，手术 {{hospital_overview.recent_performance.surgeries}}，平均住院日 {{hospital_overview.recent_performance.avg_stay}}天</p>
        </div>
      </div>

      <div class="section">
        <div class="section-title">二、评审重点</div>
        <div class="sub-section">
          <h3>2.1 高优先级条款</h3>
          <table class="table">
            <tr>
              <th>条款编号</th>
              <th>条款标题</th>
              <th>优先级</th>
              <th>原因</th>
            </tr>
            {{#each review_focus.high_priority_clauses}}
            <tr>
              <td>{{this.clause_id}}</td>
              <td>{{this.clause_title}}</td>
              <td class="{{this.priority}}">{{this.priority}}</td>
              <td>{{this.reason}}</td>
            </tr>
            {{/each}}
          </table>
        </div>
        <div class="sub-section">
          <h3>2.2 材料要求</h3>
          <table class="table">
            <tr>
              <th>材料名称</th>
              <th>状态</th>
              <th>关联条款</th>
              <th>常见缺失项</th>
            </tr>
            {{#each review_focus.material_requirements}}
            <tr>
              <td>{{this.material_name}}</td>
              <td>{{this.status}}</td>
              <td>{{joinArray this.required_by_clauses ", " }}</td>
              <td>{{joinArray this.missing_items ", " }}</td>
            </tr>
            {{/each}}
          </table>
        </div>
        <div class="sub-section">
          <h3>2.3 风险预警</h3>
          <div class="card">
            <p><strong>总体风险等级：</strong><span class="risk-{{review_focus.risk_alerts.risk_level}}">{{review_focus.risk_alerts.risk_level}}风险</span>（{{review_focus.risk_alerts.risk_count}}个风险点）</p>
            {{#if review_focus.risk_alerts.high_risk_items}}
            <p><strong>高风险项：</strong></p>
            <ul>
              {{#each review_focus.risk_alerts.high_risk_items}}
              <li><span class="risk-high">{{this.description}}</span><br><small>建议：{{joinArray this.suggestions ", "}}</small></li>
              {{/each}}
            </ul>
            {{/if}}
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">三、自查清单</div>
        {{#each self_check_lists}}
        <div class="sub-section">
          <h4>{{this.category}}</h4>
          <table class="table">
            <tr>
              <th>序号</th>
              <th>检查项</th>
              <th>状态</th>
              <th>检查要点</th>
            </tr>
            {{#each checklist}}
            <tr>
              <td>{{this.item_id}}</td>
              <td>{{this.item_content}}</td>
              <td>{{this.status}}</td>
              <td>{{this.notes}}</td>
            </tr>
            {{/each}}
          </table>
        </div>
        {{/each}}
      </div>

      <div class="section">
        <div class="section-title">四、通过率预测</div>
        <div class="card">
          <p class="prediction-score {{predictionScoreClass prediction.pass_probability}}">{{prediction.pass_probability}}%</p>
          <p><strong>通过概率：</strong>{{prediction.pass_probability}}%（信心区间：{{prediction.confidence_interval.min}}% - {{prediction.confidence_interval.max}}%）</p>
          <p><strong>评估结果：</strong>{{prediction.assessment.evaluation}}</p>
        </div>
        <div class="card">
          <p><strong>得分构成：</strong></p>
          <ul>
            <li>材料完整性：{{prediction.assessment.material_completeness}}分</li>
            <li>历史问题影响：{{prediction.assessment.history_impact}}分</li>
            <li>异常指标影响：{{prediction.assessment.anomaly_impact}}分</li>
            <li><strong>当前总分：</strong>{{prediction.assessment.total_score}}分</li>
          </ul>
        </div>
      </div>

      <div class="section">
        <div class="section-title">五、改进建议</div>
        {{#each recommendations}}
        <div class="card">
          <p><strong>{{this.priority}}：</strong>{{this.action}}</p>
          <p><small>预估工作量：{{this.estimated_effort}} | 预期效果：{{this.expected_impact}}</small></p>
        </div>
        {{/each}}
      </div>

      <div class="section">
        <div class="section-title">六、附录</div>
        <div class="sub-section">
          <h3>6.1 条款-材料映射</h3>
          <table class="table">
            <tr>
              <th>条款编号</th>
              <th>条款标题</th>
              <th>相关材料</th>
              <th>可能问题</th>
            </tr>
            {{#each appendices.clause_mapping}}
            <tr>
              <td>{{this.clause_id}}</td>
              <td>{{this.clause_title}}</td>
              <td>{{joinArray this.related_materials ", "}}</td>
              <td>{{joinArray this.possible_problems ", "}}</td>
            </tr>
            {{/each}}
          </table>
        </div>
      </div>
    </body>
    </html>
    `;

    // 注册 Handlebars 辅助函数
    Handlebars.registerHelper('joinArray', (arr: any[], separator: string) => {
      if (!Array.isArray(arr)) return '';
      return arr.join(separator);
    });

    Handlebars.registerHelper('joinObject', (obj: any, separator: string) => {
      return Object.entries(obj).map(([k, v]) => `${k}:${v}`).join(separator);
    });

    Handlebars.registerHelper('predictionScoreClass', (score: number) => {
      if (score >= 75) return 'score-high';
      if (score >= 60) return 'score-medium';
      return 'score-low';
    });

    const html = Handlebars.compile(templateStr)(result);
    fs.writeFileSync(outputPath, html, 'utf8');
    console.log(`检查预告报告 HTML 已导出到: ${outputPath}`);
    return html;
  }

  /**
   * 生成 PDF 报告
   */
  async exportToPdf(outputPath: string): Promise<void> {
    const htmlPath = outputPath.replace('.pdf', '.html');
    this.exportToHtml(htmlPath);

    // 这里可以添加将 HTML 转换为 PDF 的逻辑
    console.log(`PDF 导出功能需要额外的 PDF 转换库支持`);
    console.log(`请先生成 HTML 报告: ${htmlPath}`);
  }
}

/**
 * 工具函数：加载数据文件
 */
export function loadStandardDatabase(filePath: string): StandardDatabase {
  const content = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(content) as StandardDatabase;
}

export function loadHospitalInfo(filePath: string): HospitalInfo {
  const content = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(content) as HospitalInfo;
}

export function loadMaterialTemplates(filePath: string): MaterialTemplate[] {
  const content = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(content) as { materials: MaterialTemplate[] };
  return data.materials;
}

// 问题分类类型（与 problem-history.json 数据结构匹配）
interface ProblemHistoryCategory {
  category_id: string;
  category_name: string;
  description: string;
  typical_scenarios: string[];
  rectification_difficulty: '低' | '中' | '高';
  score_impact: string;
}

export function loadProblemHistory(filePath: string): ProblemHistoryCategory[] {
  const content = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(content) as { problem_categories: ProblemHistoryCategory[] };
  // 返回问题分类列表
  return data.problem_categories;
}

/**
 * 创建新的检查预告生成器实例
 */
export function createPreviewGenerator(params: GeneratorParams): PreviewGenerator {
  return new PreviewGenerator(params);
}
