/**
 * 风险扫描器 - Risk Scanner
 * 扫描医院潜在风险点，生成风险预警清单
 *
 * 风险分类体系：
 * - 合规风险 (compliance): 资质、执业、法律法规等
 * - 质量风险 (quality): 医疗质量、质控、病历等
 * - 安全风险 (safety): 患者安全、不良事件、危急值等
 * - 管理风险 (management): 组织、制度、运营等
 * - 人员风险 (staffing): 资质、配置、培训等
 * - 材料风险 (material): 材料缺失、不完整等
 * - 系统风险 (system): 系统故障、数据丢失等
 * - 数据风险 (data): 数据异常、不一致等
 */

import { HospitalInfo, Department, RiskItem, RiskType, RiskLevel, RiskAnalysisResult, RiskSummary } from '../types';

// 风险模式定义
interface RiskPattern {
  pattern_id: string;
  risk_type: RiskType;
  risk_level: RiskLevel;
  name: string;
  description: string;
  detection_methods: DetectionMethod[];
  severity: number;
  suggestion: string;
  related_clauses: string[];
}

interface DetectionMethod {
  method_type: 'rule' | 'comparison' | 'trend' | 'correlation';
  rule_expression?: string;
  threshold?: number;
  comparison_field?: string;
  threshold_type?: 'min' | 'max' | 'range';
  // correlation 方法特有字段
  correlated_fields?: string[];
}

// 风险模式库
const RISK_PATTERNS: RiskPattern[] = [
  // 合规风险模式
  {
    pattern_id: 'COMP_001',
    risk_type: RiskType.COMPLIANCE,
    risk_level: RiskLevel.HIGH,
    name: '资质过期风险',
    description: '医疗机构执业许可证、大型设备许可证等关键资质过期',
    severity: 9,
    suggestion: '立即检查并更新相关资质证书，确保在评审前完成续期',
    related_clauses: ['1.1.1'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'license_expiry_date < today' }
    ]
  },
  {
    pattern_id: 'COMP_002',
    risk_type: RiskType.COMPLIANCE,
    risk_level: RiskLevel.HIGH,
    name: '人员资质不符',
    description: '关键岗位人员无相应资质证书或证书过期',
    severity: 9,
    suggestion: '组织相关人员立即参加资质培训和考试，确保持证上岗',
    related_clauses: ['1.2.1', '1.2.2', '1.2.3'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'staff_license_valid = false' }
    ]
  },
  {
    pattern_id: 'COMP_003',
    risk_type: RiskType.COMPLIANCE,
    risk_level: RiskLevel.MEDIUM,
    name: '诊疗科目不全',
    description: '实际开展的诊疗科目与登记科目不一致',
    severity: 7,
    suggestion: '按照规定程序申请增加或变更诊疗科目',
    related_clauses: ['1.1.1'],
    detection_methods: [
      { method_type: 'comparison', comparison_field: 'registered_departments' }
    ]
  },
  {
    pattern_id: 'COMP_004',
    risk_type: RiskType.COMPLIANCE,
    risk_level: RiskLevel.MEDIUM,
    name: '超范围执业',
    description: '科室或人员超出登记的诊疗科目开展诊疗活动',
    severity: 8,
    suggestion: '立即整改超范围执业行为，按规定申请扩容',
    related_clauses: ['1.1.1', '1.1.2'],
    detection_methods: [
      { method_type: 'comparison', comparison_field: 'actual_vs_registered_services' }
    ]
  },
  // 人员风险模式
  {
    pattern_id: 'STF_001',
    risk_type: RiskType.STAFFING,
    risk_level: RiskLevel.HIGH,
    name: '人员配置严重不足',
    description: '关键科室人员配置低于国家标准',
    severity: 8,
    suggestion: '立即补充关键岗位人员，或调整人员配置满足标准要求',
    related_clauses: ['1.2.1', '1.2.2', '1.2.3'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'doctor_bed_ratio < 0.08' }
    ]
  },
  {
    pattern_id: 'STF_002',
    risk_type: RiskType.STAFFING,
    risk_level: RiskLevel.MEDIUM,
    name: '高级职称比例不足',
    description: '高级职称人员比例低于评审标准',
    severity: 6,
    suggestion: '加强高层次人才引进和培养，优化人员职称结构',
    related_clauses: ['1.2.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'senior_vacancy_rate < 0.15' }
    ]
  },
  {
    pattern_id: 'STF_003',
    risk_type: RiskType.STAFFING,
    risk_level: RiskLevel.LOW,
    name: '人员培训不足',
    description: '人员年度培训学时不足或培训记录不全',
    severity: 5,
    suggestion: '制定年度培训计划并严格执行，确保培训记录完整',
    related_clauses: ['1.2.3'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'annual_training_hours < 25' }
    ]
  },
  {
    pattern_id: 'STF_004',
    risk_type: RiskType.STAFFING,
    risk_level: RiskLevel.HIGH,
    name: '重点科室人员空缺',
    description: '重点科室主任、护士长等关键岗位空缺',
    severity: 8,
    suggestion: '尽快配备重点科室关键岗位人员',
    related_clauses: ['1.2.1', '1.2.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'key_positions_vacant = true' }
    ]
  },
  // 质量风险模式
  {
    pattern_id: 'QTY_001',
    risk_type: RiskType.QUALITY,
    risk_level: RiskLevel.HIGH,
    name: '核心制度执行不到位',
    description: '十八项医疗质量安全核心制度未落实或执行不到位',
    severity: 9,
    suggestion: '全面梳理并落实十八项核心制度，加强制度执行力',
    related_clauses: ['2.2.1', '2.2.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'core制度执行检查 = false' }
    ]
  },
  {
    pattern_id: 'QTY_002',
    risk_type: RiskType.QUALITY,
    risk_level: RiskLevel.HIGH,
    name: '病历质量不达标',
    description: '病历甲级率低于标准或存在严重缺陷病历',
    severity: 9,
    suggestion: '加强病历质量管理和培训，提高病历书写质量',
    related_clauses: ['2.4.3', '2.4.4'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'record_quality_rating < A' }
    ]
  },
  {
    pattern_id: 'QTY_003',
    risk_type: RiskType.QUALITY,
    risk_level: RiskLevel.MEDIUM,
    name: '质控组织不健全',
    description: '缺乏专门的质量管理部门或质控组织不完善',
    severity: 7,
    suggestion: '建立健全质量管理部门，明确质控职责',
    related_clauses: ['2.2.1', '2.4.1'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'quality_department_exists = false' }
    ]
  },
  {
    pattern_id: 'QTY_004',
    risk_type: RiskType.QUALITY,
    risk_level: RiskLevel.LOW,
    name: '质量指标监测不足',
    description: '关键质量指标未纳入常规监测',
    severity: 5,
    suggestion: '完善质量指标监测体系，定期收集分析质量数据',
    related_clauses: ['2.4.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'quality_indicators_monitored = false' }
    ]
  },
  // 安全风险模式
  {
    pattern_id: 'SEC_001',
    risk_type: RiskType.SAFETY,
    risk_level: RiskLevel.HIGH,
    name: '不良事件报告系统缺失',
    description: '缺乏不良事件报告系统或报告率过低',
    severity: 9,
    suggestion: '建立非惩罚性不良事件报告系统，鼓励主动报告',
    related_clauses: ['3.4.1', '3.4.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'adverse_event_report_system = false' }
    ]
  },
  {
    pattern_id: 'SEC_002',
    risk_type: RiskType.SAFETY,
    risk_level: RiskLevel.HIGH,
    name: '危急值管理不规范',
    description: '危急值报告、处置、记录流程不规范',
    severity: 9,
    suggestion: '规范危急值管理流程，加强人员培训和监督',
    related_clauses: ['3.5.1', '3.5.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'critical_value_process_compliant = false' }
    ]
  },
  {
    pattern_id: 'SEC_003',
    risk_type: RiskType.SAFETY,
    risk_level: RiskLevel.MEDIUM,
    name: '手术安全核查未落实',
    description: '手术安全核查制度执行不到位',
    severity: 8,
    suggestion: '加强手术安全核查管理，确保核查制度落实',
    related_clauses: ['3.6.1', '3.6.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'safety_check_compliant = false' }
    ]
  },
  {
    pattern_id: 'SEC_004',
    risk_type: RiskType.SAFETY,
    risk_level: RiskLevel.MEDIUM,
    name: '患者安全目标未达成',
    description: '患者安全十大目标执行情况不佳',
    severity: 7,
    suggestion: '围绕患者安全十大目标开展专项改进活动',
    related_clauses: ['3.3.1', '3.3.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'patient_safety_goals = false' }
    ]
  },
  // 管理风险模式
  {
    pattern_id: 'MAN_001',
    risk_type: RiskType.MANAGEMENT,
    risk_level: RiskLevel.HIGH,
    name: '管理制度缺失',
    description: '医院 essential 管理制度缺失或不完善',
    severity: 8,
    suggestion: '对照评审标准，健全医院管理制度体系',
    related_clauses: ['2.2.1', '2.2.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'essential_policies_missing = true' }
    ]
  },
  {
    pattern_id: 'MAN_002',
    risk_type: RiskType.MANAGEMENT,
    risk_level: RiskLevel.MEDIUM,
    name: '制度更新不及时',
    description: '管理制度未及时修订或更新',
    severity: 6,
    suggestion: '定期评审管理制度，及时更新过期制度',
    related_clauses: ['2.2.1'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'policy_updated_within_2_years = false' }
    ]
  },
  {
    pattern_id: 'MAN_003',
    risk_type: RiskType.MANAGEMENT,
    risk_level: RiskLevel.LOW,
    name: '制度执行监督不足',
    description: '制度执行缺乏有效监督和考核',
    severity: 5,
    suggestion: '建立制度执行监督机制，加强考核',
    related_clauses: ['2.2.3'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'policy_enforcement_supervision = false' }
    ]
  },
  {
    pattern_id: 'MAN_004',
    risk_type: RiskType.MANAGEMENT,
    risk_level: RiskLevel.MEDIUM,
    name: '运营管理数据异常',
    description: '医院运营关键指标异常',
    severity: 7,
    suggestion: '分析运营数据异常原因，采取改进措施',
    related_clauses: ['2.2.4'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'operational_metrics_normal = false' }
    ]
  },
  // 材料风险模式
  {
    pattern_id: 'MAT_001',
    risk_type: RiskType.MATERIAL,
    risk_level: RiskLevel.HIGH,
    name: 'Essential 材料缺失',
    description: '评审Essential 材料完全缺失',
    severity: 9,
    suggestion: '立即补充Essential 材料清单中的相关材料',
    related_clauses: ['2.2.1', '2.2.2', '2.2.3'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'essential_materials_missing = true' }
    ]
  },
  {
    pattern_id: 'MAT_002',
    risk_type: RiskType.MATERIAL,
    risk_level: RiskLevel.MEDIUM,
    name: '材料准备不充分',
    description: '重要材料准备不充分或内容不完整',
    severity: 7,
    suggestion: '对照材料要求，补充完善材料内容',
    related_clauses: ['2.2.1'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'material preparation_sufficient = false' }
    ]
  },
  {
    pattern_id: 'MAT_003',
    risk_type: RiskType.MATERIAL,
    risk_level: RiskLevel.LOW,
    name: '材料归档不规范',
    description: '材料归档不符合要求',
    severity: 4,
    suggestion: '规范材料归档，确保便于查阅',
    related_clauses: ['2.2.1'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'material_archiving_standard = false' }
    ]
  },
  // 数据风险模式
  {
    pattern_id: 'DAT_001',
    risk_type: RiskType.DATA,
    risk_level: RiskLevel.HIGH,
    name: '数据真实性存疑',
    description: '上报数据与实际数据存在较大差异',
    severity: 9,
    suggestion: '核实数据真实性，修正错误数据',
    related_clauses: ['2.4.2', '2.4.3'],
    detection_methods: [
      { method_type: 'comparison', comparison_field: 'reported_vs_actual_data' }
    ]
  },
  {
    pattern_id: 'DAT_002',
    risk_type: RiskType.DATA,
    risk_level: RiskLevel.MEDIUM,
    name: '数据不一致',
    description: '不同系统或报表间数据不一致',
    severity: 7,
    suggestion: '核对数据来源，确保数据一致',
    related_clauses: ['2.4.2'],
    detection_methods: [
      { method_type: 'correlation', correlated_fields: ['system_a', 'system_b'] }
    ]
  },
  {
    pattern_id: 'DAT_003',
    risk_type: RiskType.DATA,
    risk_level: RiskLevel.LOW,
    name: '数据录入不及时',
    description: '数据录入存在延迟',
    severity: 4,
    suggestion: '规范数据录入时限，确保数据及时更新',
    related_clauses: ['2.4.2'],
    detection_methods: [
      { method_type: 'trend', threshold: 7 }
    ]
  },
  {
    pattern_id: 'DAT_004',
    risk_type: RiskType.DATA,
    risk_level: RiskLevel.MEDIUM,
    name: '关键指标缺失',
    description: 'Essential 质量指标数据缺失',
    severity: 6,
    suggestion: '补充Essential 指标数据',
    related_clauses: ['2.4.2'],
    detection_methods: [
      { method_type: 'rule', rule_expression: 'essential_indicators_missing = true' }
    ]
  }
];

/**
 * 风险扫描器类
 */
export class RiskScanner {
  private riskPatterns: RiskPattern[];
  private detectedRisks: RiskItem[] = [];

  constructor(_hospitalInfo: HospitalInfo, customPatterns?: RiskPattern[]) {
    this.riskPatterns = customPatterns || RISK_PATTERNS;
  }

  /**
   * 扫描所有风险
   */
  scanAll(): RiskAnalysisResult {
    this.detectedRisks = [];

    // 执行各种扫描方法
    this.scanStaffingRisks();
    this.scanQualityRisks();
    this.scanSafetyRisks();
    this.scanManagementRisks();
    this.scanMaterialRisks();
    this.scanDataRisks();
    this.scanComplianceRisks();

    // 分析结果
    return this.generateAnalysisResult();
  }

  /**
   * 扫描人员相关风险
   */
  private scanStaffingRisks(): void {
    for (const pattern of this.riskPatterns) {
      if (pattern.risk_type === RiskType.STAFFING) {
        const risk = this.evaluatePattern(pattern, 'staff_config');
        if (risk) {
          this.detectedRisks.push(risk);
        }
      }
    }
  }

  /**
   * 扫描质量相关风险
   */
  private scanQualityRisks(): void {
    for (const pattern of this.riskPatterns) {
      if (pattern.risk_type === RiskType.QUALITY) {
        const risk = this.evaluatePattern(pattern, 'quality_config');
        if (risk) {
          this.detectedRisks.push(risk);
        }
      }
    }
  }

  /**
   * 扫描安全相关风险
   */
  private scanSafetyRisks(): void {
    for (const pattern of this.riskPatterns) {
      if (pattern.risk_type === RiskType.SAFETY) {
        const risk = this.evaluatePattern(pattern, 'safety_config');
        if (risk) {
          this.detectedRisks.push(risk);
        }
      }
    }
  }

  /**
   * 扫描管理相关风险
   */
  private scanManagementRisks(): void {
    for (const pattern of this.riskPatterns) {
      if (pattern.risk_type === RiskType.MANAGEMENT) {
        const risk = this.evaluatePattern(pattern, 'management_config');
        if (risk) {
          this.detectedRisks.push(risk);
        }
      }
    }
  }

  /**
   * 扫描材料相关风险
   */
  private scanMaterialRisks(): void {
    for (const pattern of this.riskPatterns) {
      if (pattern.risk_type === RiskType.MATERIAL) {
        const risk = this.evaluatePattern(pattern, 'material_config');
        if (risk) {
          this.detectedRisks.push(risk);
        }
      }
    }
  }

  /**
   * 扫描数据相关风险
   */
  private scanDataRisks(): void {
    for (const pattern of this.riskPatterns) {
      if (pattern.risk_type === RiskType.DATA) {
        const risk = this.evaluatePattern(pattern, 'data_config');
        if (risk) {
          this.detectedRisks.push(risk);
        }
      }
    }
  }

  /**
   * 扫描合规相关风险
   */
  private scanComplianceRisks(): void {
    for (const pattern of this.riskPatterns) {
      if (pattern.risk_type === RiskType.COMPLIANCE) {
        const risk = this.evaluatePattern(pattern, 'compliance_config');
        if (risk) {
          this.detectedRisks.push(risk);
        }
      }
    }
  }

  /**
   * 评估风险模式
   */
  private evaluatePattern(pattern: RiskPattern, context: string): RiskItem | null {
    // 简化实现：假设风险被检测到
    // 实际实现中应根据具体数据和规则进行判断

    const detectedRisk: RiskItem = {
      id: `RISK-${pattern.pattern_id}-${Date.now()}`,
      risk_type: pattern.risk_type,
      risk_level: pattern.risk_level,
      description: pattern.description,
      impact_clauses: pattern.related_clauses,
      related_clauses: this.getRelatedClauses(context),
      severity: pattern.severity,
      suggestion: pattern.suggestion,
      source_data: {
        source_type: 'standard',
        source_id: pattern.pattern_id
      },
      detected_at: new Date().toISOString(),
      tag: this.getRiskTag(pattern.risk_type)
    };

    return detectedRisk;
  }

  /**
   * 获取相关条款
   */
  private getRelatedClauses(context: string): string[] {
    const clauseMap: Record<string, string[]> = {
      'staff_config': ['1.2.1', '1.2.2', '1.2.3'],
      'quality_config': ['2.2.1', '2.2.2', '2.2.3', '2.4.1', '2.4.2', '2.4.3', '2.4.4'],
      'safety_config': ['3.3.1', '3.3.2', '3.4.1', '3.4.2', '3.5.1', '3.5.2'],
      'management_config': ['2.2.1', '2.2.2', '2.2.3', '2.2.4'],
      'material_config': ['2.2.1', '2.2.2', '2.2.3'],
      'data_config': ['2.4.2', '2.4.3'],
      'compliance_config': ['1.1.1', '1.1.2', '1.2.1', '1.2.2', '1.2.3']
    };

    return clauseMap[context] || [];
  }

  /**
   * 获取风险标签
   */
  private getRiskTag(riskType: RiskType): string {
    const tagMap: Record<RiskType, string> = {
      [RiskType.COMPLIANCE]: '合规',
      [RiskType.QUALITY]: '质量',
      [RiskType.SAFETY]: '安全',
      [RiskType.MANAGEMENT]: '管理',
      [RiskType.STAFFING]: '人员',
      [RiskType.MATERIAL]: '材料',
      [RiskType.SYSTEM]: '系统',
      [RiskType.DATA]: '数据'
    };
    return tagMap[riskType] || '其他';
  }

  /**
   * 生成分析结果
   */
  private generateAnalysisResult(): RiskAnalysisResult {
    // 统计风险
    const highRisks = this.detectedRisks.filter(r => r.risk_level === RiskLevel.HIGH);
    const mediumRisks = this.detectedRisks.filter(r => r.risk_level === RiskLevel.MEDIUM);
    const lowRisks = this.detectedRisks.filter(r => r.risk_level === RiskLevel.LOW);

    // 按类别分组
    const byCategory: Record<RiskType, RiskItem[]> = {} as any;
    for (const risk of this.detectedRisks) {
      if (!byCategory[risk.risk_type]) {
        byCategory[risk.risk_type] = [];
      }
      byCategory[risk.risk_type].push(risk);
    }

    // 按等级分组
    const byLevel: Record<RiskLevel, RiskItem[]> = {
      [RiskLevel.HIGH]: highRisks,
      [RiskLevel.MEDIUM]: mediumRisks,
      [RiskLevel.LOW]: lowRisks
    };

    // 获取顶部警告（高风险）
    const topWarnings = highRisks.slice(0, 10);

    // 计算风险评分 (0-100)
    const riskScore = this.calculateRiskScore(highRisks.length, mediumRisks.length, lowRisks.length);

    // 计算对通过率的影响
    const passProbAdjustment = this.calculatePassProbAdjustment(riskScore);

    // 生成关键问题和建议
    const criticalIssues = highRisks.map(r => r.description);
    const recommendations = this.generateRecommendations(byCategory);

    const summary: RiskSummary = {
      risk_score: riskScore,
      pass_prob_adjustment: passProbAdjustment,
      critical_issues: criticalIssues,
      recommendations: recommendations
    };

    return {
      total_risks: this.detectedRisks.length,
      high_risk_count: highRisks.length,
      medium_risk_count: mediumRisks.length,
      low_risk_count: lowRisks.length,
      by_category: byCategory,
      by_level: byLevel,
      top_warnings: topWarnings,
      summary
    };
  }

  /**
   * 计算风险评分
   */
  private calculateRiskScore(highCount: number, mediumCount: number, lowCount: number): number {
    // 高风险权重: 40, 中风险权重: 20, 低风险权重: 10
    const rawScore = highCount * 40 + mediumCount * 20 + lowCount * 10;
    // 归一化到 0-100
    const normalizedScore = Math.min(100, Math.max(0, rawScore));
    return normalizedScore;
  }

  /**
   * 计算对通过率的影响
   */
  private calculatePassProbAdjustment(riskScore: number): number {
    // 风险评分越高，通过率影响越大
    return -riskScore; // 直接减分
  }

  /**
   * 生成建议
   */
  private generateRecommendations(byCategory: Record<RiskType, RiskItem[]>): string[] {
    const recommendations: string[] = [];

    if (byCategory[RiskType.COMPLIANCE] && byCategory[RiskType.COMPLIANCE].length > 0) {
      recommendations.push('【合规类】立即开展资质和执业合规性自查，确保所有证书有效');
    }

    if (byCategory[RiskType.STAFFING] && byCategory[RiskType.STAFFING].length > 0) {
      recommendations.push('【人员类】加强人员资质管理，确保关键岗位人员持证上岗');
    }

    if (byCategory[RiskType.QUALITY] && byCategory[RiskType.QUALITY].length > 0) {
      recommendations.push('【质量类】全面落实十八项医疗质量安全核心制度，提高医疗质量');
    }

    if (byCategory[RiskType.SAFETY] && byCategory[RiskType.SAFETY].length > 0) {
      recommendations.push('【安全类】加强患者安全管理，完善不良事件报告系统');
    }

    if (byCategory[RiskType.MANAGEMENT] && byCategory[RiskType.MANAGEMENT].length > 0) {
      recommendations.push('【管理类】健全医院管理制度体系，加强制度执行监督');
    }

    if (byCategory[RiskType.MATERIAL] && byCategory[RiskType.MATERIAL].length > 0) {
      recommendations.push('【材料类】对照评审标准，全面准备评审材料');
    }

    if (recommendations.length === 0) {
      recommendations.push('医院整体风险状况良好，继续保持');
    }

    return recommendations;
  }

  /**
   * 根据科室扫描特定风险
   */
  scanDepartmentRisks(departments: Department[]): RiskItem[] {
    const deptRisks: RiskItem[] = [];

    for (const dept of departments) {
      // 检查科室人员配置
      if (dept.doctor_bed_ratio && dept.doctor_bed_ratio < 0.08) {
        const risk: RiskItem = {
          id: `RISK-DEPT-DOC-${dept.dept_id}-${Date.now()}`,
          risk_type: RiskType.STAFFING,
          risk_level: RiskLevel.HIGH,
          description: `科室(${dept.dept_name})医生床位比低于标准(${dept.doctor_bed_ratio} < 0.08)`,
          impact_clauses: ['1.2.1', '1.2.2'],
          related_clauses: ['1.2.1', '1.2.2'],
          severity: 8,
          suggestion: `建议补充${dept.dept_name}科室医生配置`,
          source_data: {
            source_type: 'history',
            source_id: dept.dept_id
          },
          detected_at: new Date().toISOString(),
          tag: '人员'
        };
        deptRisks.push(risk);
      }
    }

    return deptRisks;
  }

  /**
   * 获取所有检测到的风险
   */
  getDetectedRisks(): RiskItem[] {
    return this.detectedRisks;
  }

  /**
   * 获取风险统计
   */
  getRiskStatistics(): {
    total: number;
    byLevel: Record<RiskLevel, number>;
    byType: Record<RiskType, number>;
  } {
    const byLevel: Record<RiskLevel, number> = {
      [RiskLevel.HIGH]: 0,
      [RiskLevel.MEDIUM]: 0,
      [RiskLevel.LOW]: 0
    };
    const byType: Record<RiskType, number> = {} as any;

    for (const risk of this.detectedRisks) {
      byLevel[risk.risk_level]++;
      byType[risk.risk_type] = (byType[risk.risk_type] || 0) + 1;
    }

    return {
      total: this.detectedRisks.length,
      byLevel,
      byType
    };
  }
}

/**
 * 创建风险扫描器实例的工厂函数
 */
export function createRiskScanner(_hospitalInfo: HospitalInfo, customPatterns?: RiskPattern[]): RiskScanner {
  return new RiskScanner(_hospitalInfo, customPatterns);
}
