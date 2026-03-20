/**
 * 通过率预测器 - Pass Rate Predictor
 *
 * 基于医院准备情况预测评审通过概率
 * 使用规则+简单机器学习方法进行预测
 */

import * as fs from 'fs';

// 医院信息类型定义
interface HospitalInfo {
  hospital_name: string;
  hospital_level: '三级' | '二级';
  total_beds: number;
  staff_count: number;
  physician_count: number;
  nurse_count: number;
  department_count: number;
  key_departments: string[];
 近三年数据: {
    年份: number;
    门诊量: number;
    住院量: number;
    手术量: number;
    平均住院日: number;
    药占比: number;
    检查检验占比: number;
    千人口医师数: number;
    千人口护师数: number;
  }[];
}

// 历史问题类型定义
interface ProblemRecord {
  problem_id: string;
  category_id: string;
  category_name: string;
  problem_description: string;
  found_in_round: number; // 第几轮评审发现
  rectification_status: '已整改' | '未整改' | '整改不到位';
  rectification_difficulty: '低' | '中' | '高';
  score_impact: string;
  repeated: boolean; // 是否反复出现
}

// 材料准备状态
interface MaterialStatus {
  material_id: string;
  material_name: string;
  status: '未准备' | '已准备' | '待审核';
  notes?: string;
}

// 预测结果接口
interface PassRatePrediction {
  hospital_name: string;
  prediction_date: string;
  predicted_pass_rate: number; // 0-100
  confidence_interval: {
    min: number;
    max: number;
  };
  factors: PredictionFactors;
  risk_factors: RiskFactor[];
  recommendations: Recommendation[];
  overall_score: number; // 综合评分（基于1000分制）
  expected_score: number; // 预期得分
  score_breakdown: ScoreBreakdown;
}

// 预测因子
interface PredictionFactors {
  material_completeness: number; // 材料完整性 (0-100)
  history_problem_score: number; // 历史问题影响分数 (0-100)
  anomaly_score: number; // 异常指标影响分数 (0-100)
  staff_compliance_score: number; // 人员合规性分数 (0-100)
 制度_complete_score: number; // 制度完备性分数 (0-100)
}

// 风险因子
interface RiskFactor {
  id: string;
  type: 'material' | 'history' | 'anomaly' | 'staff' | 'system';
  severity: '高' | '中' | '低';
  description: string;
  impact_score: number;
  related_criteria: string[];
}

// 建议
interface Recommendation {
  id: string;
  category: string;
  content: string;
  priority: '高' | '中' | '低';
  estimated_workload: string;
}

// 得分分解
interface ScoreBreakdown {
  material_score: number; // 材料得分（0-400）
  history_score: number; // 历史问题得分（0-200）
  anomaly_score: number; // 异常指标得分（0-100）
  staff_score: number; // 人员配置得分（0-100）
  system_score: number; // 制度得分（0-200）
  total: number;
}

// 通过率预测器类
export class PassRatePredictor {
  private hospitalInfo: HospitalInfo | null = null;
  private problems: ProblemRecord[] = [];
  private materialStatus: MaterialStatus[] = [];
  private anomalyData: Record<string, any> = {};

  // 加载评审标准数据（保留以备将来使用）
  loadStandardData(_dataPath: string): void {
    // TODO: 实现标准数据加载逻辑
  }

  // 加载医院信息
  loadHospitalInfo(infoPath: string): void {
    const raw = fs.readFileSync(infoPath, 'utf-8');
    this.hospitalInfo = JSON.parse(raw);
  }

  // 加载历史问题数据
  loadProblemsData(dataPath: string): void {
    const raw = fs.readFileSync(dataPath, 'utf-8');
    const data = JSON.parse(raw);
    this.problems = data.problems || [];
  }

  // 加载材料准备状态
  loadMaterialStatus(statusPath: string): void {
    const raw = fs.readFileSync(statusPath, 'utf-8');
    this.materialStatus = JSON.parse(raw);
  }

  // 加载异常检测数据
  loadAnomalyData(dataPath: string): void {
    const raw = fs.readFileSync(dataPath, 'utf-8');
    this.anomalyData = JSON.parse(raw);
  }

  // 计算材料完整性分数
  private calculateMaterialCompleteness(): number {
    if (this.materialStatus.length === 0) return 0;

    const preparedCount = this.materialStatus.filter(
      (m) => m.status === '已准备' || m.status === '待审核'
    ).length;

    return (preparedCount / this.materialStatus.length) * 100;
  }

  // 计算历史问题影响分数
  private calculateHistoryProblemScore(): number {
    if (this.problems.length === 0) return 100;

    let totalImpact = 0;
    const maxPotentialImpact = this.problems.length * 100;

    for (const problem of this.problems) {
      let impact = 100;

      // 整改状态影响
      switch (problem.rectification_status) {
        case '已整改':
          impact = 80;
          break;
        case '整改不到位':
          impact = 40;
          break;
        case '未整改':
          impact = 0;
          break;
      }

      // 反复出现影响
      if (problem.repeated) {
        impact *= 0.7; // 反复出现的问题扣分更多
      }

      // 整改难度影响
      switch (problem.rectification_difficulty) {
        case '高':
          impact *= 0.9;
          break;
        case '中':
          impact *= 0.95;
          break;
        case '低':
          impact *= 1;
          break;
      }

      totalImpact += impact;
    }

    return Math.max(0, (totalImpact / maxPotentialImpact) * 100);
  }

  // 计算异常指标影响分数
  private calculateAnomalyScore(): number {
    if (Object.keys(this.anomalyData).length === 0) return 100;

    // 默认分数，根据异常数量和严重程度调整
    let score = 100;

    // 检查人员配置异常
    if (this.anomalyData['人员配置']) {
      const abnormalCount = this.anomalyData['人员配置'].length;
      score -= abnormalCount * 5;
    }

    // 检查业务量异常
    if (this.anomalyData['业务量']) {
      const abnormalCount = this.anomalyData['业务量'].length;
      score -= abnormalCount * 3;
    }

    // 检查费用异常
    if (this.anomalyData['费用']) {
      const abnormalCount = this.anomalyData['费用'].length;
      score -= abnormalCount * 4;
    }

    return Math.max(0, score);
  }

  // 计算人员配置合规性分数
  private calculateStaffComplianceScore(): number {
    if (!this.hospitalInfo) return 0;

    let score = 100;

    // 检查医师与床位比
    const physicianBedRatio =
      this.hospitalInfo.total_beds > 0
        ? this.hospitalInfo.physician_count / this.hospitalInfo.total_beds
        : 0;
    if (physicianBedRatio < 0.8) {
      score -= 15;
    }

    // 检查护医比
    const nurseBedRatio =
      this.hospitalInfo.total_beds > 0
        ? this.hospitalInfo.nurse_count / this.hospitalInfo.total_beds
        : 0;
    if (nurseBedRatio < 0.6) {
      score -= 10;
    }

    // 检查高级职称比例（假设数据）
    const seniorStaff =
      this.hospitalInfo.staff_count > 0
        ? this.hospitalInfo.staff_count * 0.3 // 假设30%为高级职称
        : 0;
    if (seniorStaff < this.hospitalInfo.staff_count * 0.3) {
      score -= 10;
    }

    return Math.max(0, score);
  }

  // 计算制度完备性分数（基于规则和经验）
  private calculateSystemCompleteScore(): number {
    // 默认85分，根据医院规模和历史问题调整
    let score = 85;

    // 根据问题历史调整
    const issueCount = this.problems.filter(
      (p) =>
        p.category_name.includes('制度') ||
        p.category_name.includes('管理') ||
        p.category_name.includes('质量')
    ).length;

    score -= issueCount * 3;

    return Math.max(0, Math.min(100, score));
  }

  // 识别风险因子
  private identifyRiskFactors(): RiskFactor[] {
    const risks: RiskFactor[] = [];

    // 材料相关风险
    const unpreparedMaterials = this.materialStatus.filter(
      (m) => m.status === '未准备'
    );
    for (const m of unpreparedMaterials) {
      risks.push({
        id: `MAT_${risks.length + 1}`,
        type: 'material',
        severity: '中',
        description: `材料准备不足：${m.material_name}`,
        impact_score: 5,
        related_criteria: [],
      });
    }

    // 历史问题风险
    for (const problem of this.problems) {
      if (problem.rectification_status !== '已整改') {
        let severity: '高' | '中' | '低' = '中';
        if (problem.rectification_status === '未整改') {
          severity = '高';
        }
        if (problem.repeated) {
          severity = '高';
        }

        risks.push({
          id: `HIS_${risks.length + 1}`,
          type: 'history',
          severity,
          description: `${problem.category_name}：${problem.problem_description}（整改状态：${problem.rectification_status}）`,
          impact_score: 10,
          related_criteria: [],
        });
      }
    }

    // 异常风险
    for (const [key, values] of Object.entries(this.anomalyData)) {
      for (const value of values) {
        risks.push({
          id: `ANA_${risks.length + 1}`,
          type: 'anomaly' as any,
          severity: '高',
          description: `${key}异常：${value.description || JSON.stringify(value)}`,
          impact_score: 8,
          related_criteria: [],
        });
      }
    }

    return risks;
  }

  // 生成建议
  private generateRecommendations(): Recommendation[] {
    const recommendations: Recommendation[] = [];

    // 基于材料准备情况
    const unpreparedCount = this.materialStatus.filter(
      (m) => m.status === '未准备'
    ).length;
    if (unpreparedCount > 0) {
      recommendations.push({
        id: `REC_${recommendations.length + 1}`,
        category: '材料准备',
        content: `需要准备 ${unpreparedCount} 项材料，建议优先准备高分值条款对应的材料`,
        priority: '高',
        estimated_workload: `${unpreparedCount * 2} 小时`,
      });
    }

    // 基于历史问题
    const unRectifiedCount = this.problems.filter(
      (p) => p.rectification_status !== '已整改'
    ).length;
    if (unRectifiedCount > 0) {
      recommendations.push({
        id: `REC_${recommendations.length + 1}`,
        category: '问题整改',
        content: `仍有 ${unRectifiedCount} 项历史问题未完全整改，建议优先处理反复出现的问题`,
        priority: '高',
        estimated_workload: `${unRectifiedCount * 4} 小时`,
      });
    }

    // 基于人员配置
    if (this.hospitalInfo) {
      const physicianRatio =
        this.hospitalInfo.physician_count / this.hospitalInfo.total_beds;
      if (physicianRatio < 0.8) {
        recommendations.push({
          id: `REC_${recommendations.length + 1}`,
          category: '人员配置',
          content: '医师与床位比低于标准（1:0.8），建议增加医师配置或调整床位',
          priority: '高',
          estimated_workload: '长期',
        });
      }
    }

    return recommendations;
  }

  // 计算综合预测结果
  public predict(): PassRatePrediction {
    if (!this.hospitalInfo) {
      throw new Error('请先加载医院信息：loadHospitalInfo()');
    }

    // 计算各项分数
    const materialScore = this.calculateMaterialCompleteness();
    const historyScore = this.calculateHistoryProblemScore();
    const anomalyScore = this.calculateAnomalyScore();
    const staffScore = this.calculateStaffComplianceScore();
    const systemScore = this.calculateSystemCompleteScore();

    // 计算各部分得分（基于1000分制，按权重分配）
    const materialScore1000 = Math.round(materialScore * 3.2); // 320分
    const historyScore1000 = Math.round(historyScore * 1.8); // 180分
    const anomalyScore1000 = Math.round(anomalyScore * 1.0); // 100分
    const staffScore1000 = Math.round(staffScore * 1.0); // 100分
    const systemScore1000 = Math.round(systemScore * 3.0); // 300分

    const totalScore = materialScore1000 + historyScore1000 + anomalyScore1000 + staffScore1000 + systemScore1000;

    // 计算通过率（假设700分通过）
    const basePassRate = Math.min(100, (totalScore / 700) * 100);

    // 调整因子（ based on risk factors）
    const riskFactors = this.identifyRiskFactors();
    let riskPenalty = 0;
    riskFactors.forEach((risk) => {
      if (risk.severity === '高') riskPenalty += 5;
      else if (risk.severity === '中') riskPenalty += 3;
      else riskPenalty += 1;
    });

    const finalPassRate = Math.max(0, basePassRate - riskPenalty);

    // 计算信心区间（基于数据完整性）
    let confidenceInterval: { min: number; max: number } = {
      min: finalPassRate - 15,
      max: finalPassRate + 5,
    };

    if (this.materialStatus.length > 50) {
      confidenceInterval = {
        min: finalPassRate - 10,
        max: finalPassRate + 8,
      };
    }

    // 生成建议
    const recommendations = this.generateRecommendations();

    // 构建分数分解
    const scoreBreakdown: ScoreBreakdown = {
      material_score: materialScore1000,
      history_score: historyScore1000,
      anomaly_score: anomalyScore1000,
      staff_score: staffScore1000,
      system_score: systemScore1000,
      total: totalScore,
    };

    return {
      hospital_name: this.hospitalInfo.hospital_name,
      prediction_date: new Date().toISOString().split('T')[0],
      predicted_pass_rate: Math.round(finalPassRate * 100) / 100,
      confidence_interval: {
        min: Math.round(confidenceInterval.min * 100) / 100,
        max: Math.round(confidenceInterval.max * 100) / 100,
      },
      factors: {
        material_completeness: Math.round(materialScore * 100) / 100,
        history_problem_score: Math.round(historyScore * 100) / 100,
        anomaly_score: Math.round(anomalyScore * 100) / 100,
        staff_compliance_score: Math.round(staffScore * 100) / 100,
        制度_complete_score: Math.round(systemScore * 100) / 100,
      },
      risk_factors: riskFactors,
      recommendations,
      overall_score: totalScore,
      expected_score: totalScore,
      score_breakdown: scoreBreakdown,
    };
  }

  // 判断是否可能通过
  public willPass(): boolean {
    const result = this.predict();
    return result.predicted_pass_rate >= 70;
  }

  // 获取简要摘要
  public getSummary(): string {
    const result = this.predict();
    const status = this.willPass() ? '通过' : '不通过';
    return `医院：${result.hospital_name}\n` +
      `预测通过率：${result.predicted_pass_rate}%\n` +
      `预计得分：${result.expected_score}/1000\n` +
      `状态：${status}\n` +
      `信心区间：[${result.confidence_interval.min}%, ${result.confidence_interval.max}%]\n` +
      `材料完整性：${result.factors.material_completeness}%\n` +
      `历史问题影响：${result.factors.history_problem_score}%`;
  }
}

// 导出预测结果计算工具函数
export namespace PassRateUtils {
  // 根据分数计算评级
  export function getRating(score: number): '优秀' | '良好' | '合格' | '不合格' {
    if (score >= 900) return '优秀';
    if (score >= 800) return '良好';
    if (score >= 700) return '合格';
    return '不合格';
  }

  // 根据通过率计算建议
  export function getActionAdvice(passRate: number): string {
    if (passRate >= 85) return '建议积极准备迎检材料，确保顺利通过';
    if (passRate >= 70) return '建议重点关注风险因素，加强整改落实';
    if (passRate >= 60) return '建议进行全面自查，重点弥补薄弱环节';
    return '建议推迟评审申请，先完成主要问题整改';
  }

  // 计算材料准备百分比
  export function calculateMaterialProgress(
    totalMaterials: number,
    preparedCount: number
  ): number {
    if (totalMaterials === 0) return 0;
    return (preparedCount / totalMaterials) * 100;
  }

  // 计算整改完成度
  export function calculateRectificationProgress(
    totalProblems: number,
    completedProblems: number
  ): number {
    if (totalProblems === 0) return 100;
    return (completedProblems / totalProblems) * 100;
  }
}
