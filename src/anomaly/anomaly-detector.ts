import { AnomalyDetectorInput, AnomalyDetectorOutput, AnomalyResult } from '../types';

// 异常检测器类
export class AnomalyDetector {
  private input: AnomalyDetectorInput;
  private results: AnomalyResult[] = [];

  constructor(input: AnomalyDetectorInput) {
    this.input = input;
  }

  /**
   * 执行所有异常检测
   */
  public detectAll(): AnomalyDetectorOutput {
    this.results = [];

    // 执行各项检测
    this.detectStaffConfiguration();
    this.detectBedUtilization();
    this.detectAverageStay();
    this.detectMedicationRatio();
    this.detectExaminationRatio();
    this.detectCostAnomalies();
    this.detectVolumeAnomalies();
    this.detectMismatch();
    this.detectEquipmentIssues();
    this.detectQualityIndicators();

    // 按严重度排序
    this.results.sort((a, b) => this.severityScore(b.severity) - this.severityScore(a.severity));

    // 生成建议
    const suggestions = this.generateSuggestions();

    return {
      hospital_id: this.input.hospital_info.hospital_id,
      hospital_name: this.input.hospital_info.hospital_name,
      detection_time: new Date().toISOString(),
      summary: {
        total_anomalies: this.results.length,
        high_severity_count: this.results.filter((r) => r.severity === 'high').length,
        medium_severity_count: this.results.filter((r) => r.severity === 'medium').length,
        low_severity_count: this.results.filter((r) => r.severity === 'low').length,
      },
      anomalies: this.results,
      suggestions,
    };
  }

  /**
   * 人员配置异常检测
   */
  private detectStaffConfiguration(): void {
    const staffConfig = this.input.staff_config;

    staffConfig.forEach((dept) => {
      // 检测医师与床位比
      if (this.input.hospital_info.bed_count > 0 && dept.doctor_count > 0) {
        const ratio = dept.doctor_count / this.input.hospital_info.bed_count;
        if (ratio < 0.8) {
          this.results.push({
            anomaly_id: `ANOM_STAFF_001_${dept.dept_id}`,
            anomaly_type: 'staff_configuration',
            severity: 'high',
            description: `科室[${dept.dept_name}]医师与床位比为${ratio.toFixed(2)}，低于标准要求（0.8:1）`,
            affected_department: dept.dept_name,
            affected_indicator: '医师床医比',
            actual_value: ratio,
            expected_value: 0.8,
            deviation: ((ratio - 0.8) / 0.8) * 100,
            possible_causes: ['人员招录不足', '医护人员流失', '编制限制'],
            related_clauses: ['1.2.1', '1.2.2'],
            detection_method: 'threshold_check',
            timestamp: new Date().toISOString(),
          });
        }
      }

      // 检测高级职称比例
      if (dept.senior_ratio !== undefined && dept.senior_ratio < 0.25) {
        this.results.push({
          anomaly_id: `ANOM_STAFF_002_${dept.dept_id}`,
          anomaly_type: 'staff_configuration',
          severity: dept.senior_ratio < 0.20 ? 'high' : 'medium',
          description: `科室[${dept.dept_name}]高级职称比例为${(dept.senior_ratio * 100).toFixed(1)}%，低于标准要求（25%）`,
          affected_department: dept.dept_name,
          affected_indicator: '高级职称比例',
          actual_value: dept.senior_ratio,
          expected_value: 0.25,
          deviation: ((dept.senior_ratio - 0.25) / 0.25) * 100,
          possible_causes: ['人才引进不足', '高级人才流失', '人才培养滞后'],
          related_clauses: ['1.2.1', '1.2.4'],
          detection_method: 'threshold_check',
          timestamp: new Date().toISOString(),
        });
      }
    });
  }

  /**
   * 床位使用率异常检测
   */
  private detectBedUtilization(): void {
    const annualAdmissions = this.input.hospital_info.annual_admissions;
    const bedCount = this.input.hospital_info.bed_count;

    if (annualAdmissions > 0 && bedCount > 0) {
      // 计算年床位使用率（假设平均住院日为8天）
      const daysPerYear = 365;
      const avgStay = 8;
      const bedUtilization = (annualAdmissions * avgStay) / (bedCount * daysPerYear);

      if (bedUtilization > 0.93) {
        this.results.push({
          anomaly_id: 'ANOM_BED_001',
          anomaly_type: 'bed_utilization',
          severity: 'medium',
          description: `床位使用率为${(bedUtilization * 100).toFixed(1)}%，超过93%的警戒线，存在医疗质量和安全风险`,
          affected_indicator: '床位使用率',
          actual_value: bedUtilization,
          expected_value: 0.93,
          deviation: ((bedUtilization - 0.93) / 0.93) * 100,
          possible_causes: ['住院需求旺盛', '床位资源紧张', '周转过快'],
          related_clauses: ['质量管理'],
          detection_method: 'threshold_check',
          timestamp: new Date().toISOString(),
        });
      } else if (bedUtilization < 0.80) {
        this.results.push({
          anomaly_id: 'ANOM_BED_002',
          anomaly_type: 'bed_utilization',
          severity: 'low',
          description: `床位使用率为${(bedUtilization * 100).toFixed(1)}%，低于80%，可能存在资源闲置`,
          affected_indicator: '床位使用率',
          actual_value: bedUtilization,
          expected_value: 0.80,
          deviation: ((bedUtilization - 0.80) / 0.80) * 100,
          possible_causes: ['科室宣传不足', '医疗技术特色不明显', '区域竞争'],
          related_clauses: ['运营管理'],
          detection_method: 'threshold_check',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  /**
   * 平均住院日异常检测
   */
  private detectAverageStay(): void {
    const annualAdmissions = this.input.hospital_info.annual_admissions;
    const annualBedDays = this.input.hospital_info.annual_admissions * 8; // 假设平均住院日8天
    const bedCount = this.input.hospital_info.bed_count;

    if (bedCount > 0 && annualAdmissions > 0) {
      // 计算平均住院日
      const avgStay = (annualBedDays / annualAdmissions) * 8;

      if (avgStay > 8.5) {
        this.results.push({
          anomaly_id: 'ANOM_STAY_001',
          anomaly_type: 'avg_stay',
          severity: 'medium',
          description: `平均住院日为${avgStay.toFixed(1)}天，超过8.5天的警戒线，可能存在医疗效率问题`,
          affected_indicator: '平均住院日',
          actual_value: avgStay,
          expected_value: 8.5,
          deviation: ((avgStay - 8.5) / 8.5) * 100,
          possible_causes: ['诊断未明确', '治疗方案复杂', '并发症多', '康复过程长'],
          related_clauses: ['质量管理', '效率指标'],
          detection_method: 'threshold_check',
          timestamp: new Date().toISOString(),
        });
      } else if (avgStay < 7.0) {
        this.results.push({
          anomaly_id: 'ANOM_STAY_002',
          anomaly_type: 'avg_stay',
          severity: 'high',
          description: `平均住院日为${avgStay.toFixed(1)}天，低于7天，可能存在过早出院风险`,
          affected_indicator: '平均住院日',
          actual_value: avgStay,
          expected_value: 7.0,
          deviation: ((avgStay - 7.0) / 7.0) * 100,
          possible_causes: ['周转率考核压力', '住院资源紧张', '随访管理不足'],
          related_clauses: ['患者安全'],
          detection_method: 'threshold_check',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  /**
   * 药占比异常检测
   */
  private detectMedicationRatio(): void {
    // 从指标数据中查找药占比
    const medicationIndicator = this.input.indicators.find(
      (i) => i.indicator_name === '药占比' || i.indicator_name === '药品收入占比'
    );

    if (medicationIndicator) {
      const ratio = medicationIndicator.value / 100; // 转换为小数

      if (ratio > 0.30) {
        this.results.push({
          anomaly_id: 'ANOM_MED_001',
          anomaly_type: 'medication_ratio',
          severity: 'medium',
          description: `药占比为${ratio.toFixed(1)}，超过30%的警戒线，可能存在不合理用药`,
          affected_indicator: '药占比',
          actual_value: ratio,
          expected_value: 0.30,
          deviation: ((ratio - 0.30) / 0.30) * 100,
          possible_causes: ['辅助用药过多', '抗菌药物使用不当', '药品结构不合理'],
          related_clauses: ['药事管理', '合理用药'],
          detection_method: 'threshold_check',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  /**
   * 检查占比异常检测
   */
  private detectExaminationRatio(): void {
    const examinationIndicator = this.input.indicators.find(
      (i) => i.indicator_name === '检查占比' || i.indicator_name === '检查收入占比'
    );

    if (examinationIndicator) {
      const ratio = examinationIndicator.value / 100;

      if (ratio > 0.15) {
        this.results.push({
          anomaly_id: 'ANOM_EXAM_001',
          anomaly_type: 'examination_ratio',
          severity: 'low',
          description: `检查占比为${ratio.toFixed(1)}%，超过15%的警戒线，可能存在过度检查`,
          affected_indicator: '检查占比',
          actual_value: ratio,
          expected_value: 0.15,
          deviation: ((ratio - 0.15) / 0.15) * 100,
          possible_causes: ['检查设备增加', '患者需求增加', '防御性医疗'],
          related_clauses: ['合理检查', '医疗费用控制'],
          detection_method: 'threshold_check',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  /**
   * 费用异常检测
   */
  private detectCostAnomalies(): void {
    // 检测次均费用异常
    const costIndicator = this.input.indicators.find(
      (i) => i.indicator_name === '次均费用' || i.indicator_name === '出院患者次均费用'
    );

    // 假设历史均值为10000元，标准差为1500元
    const historicalMean = 10000;
    const historicalStd = 1500;

    if (costIndicator) {
      const currentCost = costIndicator.value;

      // 计算Z分数
      const zScore = (currentCost - historicalMean) / historicalStd;

      if (zScore > 2) {
        this.results.push({
          anomaly_id: 'ANOM_COST_001',
          anomaly_type: 'cost_anomaly',
          severity: 'medium',
          description: `次均费用为${currentCost.toFixed(0)}元，高于历史均值${((zScore * 100) / 1).toFixed(0)}%，可能存在费用异常`,
          affected_indicator: '次均费用',
          actual_value: currentCost,
          expected_value: historicalMean,
          deviation: zScore,
          possible_causes: ['物价上涨', '诊疗项目增加', '药品价格上涨', '并发症处理'],
          related_clauses: ['费用控制', '合理性审查'],
          detection_method: 'statistical_zscore',
          timestamp: new Date().toISOString(),
        });
      } else if (zScore < -2) {
        this.results.push({
          anomaly_id: 'ANOM_COST_002',
          anomaly_type: 'cost_anomaly',
          severity: 'high',
          description: `次均费用为${currentCost.toFixed(0)}元，低于历史均值${Math.abs((zScore * 100) / 1).toFixed(0)}%，可能存在费用不足风险`,
          affected_indicator: '次均费用',
          actual_value: currentCost,
          expected_value: historicalMean,
          deviation: zScore,
          possible_causes: ['治疗不足', '检查减少', '药物缩减', '病情较轻'],
          related_clauses: ['医疗质量'],
          detection_method: 'statistical_zscore',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  /**
   * 业务量异常检测
   */
  private detectVolumeAnomalies(): void {
    // 检测门诊量异常
    const volumeIndicator = this.input.indicators.find(
      (i) => i.indicator_name === '门诊量' || i.indicator_name === '月门诊量'
    );

    // 假设历史均值为50000，标准差为5000
    const historicalMean = 50000;
    const historicalStd = 5000;

    if (volumeIndicator) {
      const currentVolume = volumeIndicator.value;
      const zScore = (currentVolume - historicalMean) / historicalStd;

      if (zScore < -2) {
        this.results.push({
          anomaly_id: 'ANOM_VOL_001',
          anomaly_type: '业务量异常',
          severity: 'low',
          description: `门诊量为${currentVolume.toFixed(0)}人次，同比下降超过15%，可能存在运营问题`,
          affected_indicator: '门诊量',
          actual_value: currentVolume,
          expected_value: historicalMean,
          deviation: zScore,
          possible_causes: ['市场竞争加剧', '服务质量问题', '外部环境影响', '疫情后影响'],
          related_clauses: ['运营管理'],
          detection_method: 'statistical_zscore',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  /**
   * 业务量与人员不匹配检测
   */
  private detectMismatch(): void {
    // 检测重点科室的业务量与人员配置匹配度
    this.input.staff_config.forEach((dept) => {
      // 如果是手术科室且手术量大但医生数少
      if (
        dept.dept_type === '临床' &&
        dept.doctor_count > 0 &&
        dept.nurse_count > 0
      ) {
        // 简化逻辑：如果护士数远超医生数（超过3倍），可能存在问题
        if (dept.nurse_count > dept.doctor_count * 3) {
          this.results.push({
            anomaly_id: `ANOM_MISMATCH_001_${dept.dept_id}`,
            anomaly_type: '业务量与人员不匹配',
            severity: 'low',
            description: `科室[${dept.dept_name}]护士与医生比为${(dept.nurse_count / dept.doctor_count).toFixed(1)}:1，比例异常`,
            affected_department: dept.dept_name,
            affected_indicator: '护医比',
            actual_value: dept.nurse_count / dept.doctor_count,
            expected_value: 2.5,
            deviation: ((dept.nurse_count / dept.doctor_count - 2.5) / 2.5) * 100,
            possible_causes: ['排班特殊', '专科特点', '数据统计误差'],
            related_clauses: ['人力资源', '效率指标'],
            detection_method: 'correlation_check',
            timestamp: new Date().toISOString(),
          });
        }
      }
    });
  }

  /**
   * 设备管理异常检测
   */
  private detectEquipmentIssues(): void {
    // 检测大型设备相关的问题（简化版）
    // 在实际应用中，应从设备台账数据中检测
    const equipmentIndicator = this.input.indicators.find(
      (i) => i.indicator_name === '大型设备' || i.indicator_name === '设备完好率'
    );

    if (equipmentIndicator && equipmentIndicator.value < 95) {
      this.results.push({
        anomaly_id: 'ANOM_EQUIP_001',
        anomaly_type: '设备管理',
        severity: 'medium',
        description: `大型设备完好率为${equipmentIndicator.value}%，低于95%的标准`,
        affected_indicator: '设备完好率',
        actual_value: equipmentIndicator.value,
        expected_value: 95,
        deviation: ((equipmentIndicator.value - 95) / 95) * 100,
        possible_causes: ['设备老化', '维护不及时', '使用过度'],
        related_clauses: ['设备管理'],
        detection_method: 'threshold_check',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * 质量指标异常检测
   */
  private detectQualityIndicators(): void {
    // 检测病历甲级率
    const qualityIndicator = this.input.indicators.find(
      (i) =>
        i.indicator_name === '病历甲级率' ||
        i.indicator_name === '病历质量合格率'
    );

    if (qualityIndicator && qualityIndicator.value < 90) {
      this.results.push({
        anomaly_id: 'ANOM_QUALITY_001',
        anomaly_type: '质量指标',
        severity: 'high',
        description: `甲级病历率为${qualityIndicator.value}%，低于90%的标准`,
        affected_indicator: '病历甲级率',
        actual_value: qualityIndicator.value,
        expected_value: 90,
        deviation: ((qualityIndicator.value - 90) / 90) * 100,
        possible_causes: ['病历书写不规范', '质控力度不足', '培训不到位', '新医师较多'],
        related_clauses: ['病历管理', '质量管理'],
        detection_method: 'threshold_check',
        timestamp: new Date().toISOString(),
      });
    }

    // 检测出院随访率
    const followUpIndicator = this.input.indicators.find(
      (i) =>
        i.indicator_name === '出院随访率' || i.indicator_name === '随访率'
    );

    if (followUpIndicator && followUpIndicator.value < 95) {
      this.results.push({
        anomaly_id: 'ANOM_QUALITY_002',
        anomaly_type: '质量指标',
        severity: 'medium',
        description: `出院随访率为${followUpIndicator.value}%，低于95%的标准`,
        affected_indicator: '出院随访率',
        actual_value: followUpIndicator.value,
        expected_value: 95,
        deviation: ((followUpIndicator.value - 95) / 95) * 100,
        possible_causes: ['随访制度执行不到位', '随访人员不足', '患者配合度低'],
        related_clauses: ['质量管理'],
        detection_method: 'threshold_check',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * 生成改进建议
   */
  private generateSuggestions(): string[] {
    const suggestions: string[] = [];

    if (
      this.results.some(
        (r) =>
          r.anomaly_type === 'staff_configuration' ||
          r.anomaly_type === '人员资质'
      )
    ) {
      suggestions.push(
        '加强人员招聘和培养，特别是重点科室的医师和高级职称人员引进'
      );
    }

    if (
      this.results.some((r) => r.anomaly_type === 'bed_utilization') ||
      this.results.some((r) => r.anomaly_type === 'avg_stay')
    ) {
      suggestions.push('优化住院流程，提高床位周转率，合理控制平均住院日');
    }

    if (this.results.some((r) => r.anomaly_type === 'medication_ratio')) {
      suggestions.push('加强合理用药管理，开展处方点评，控制药占比');
    }

    if (this.results.some((r) => r.anomaly_type === '质量指标')) {
      suggestions.push('强化病历质量管控，加强质控力度和医师培训');
    }

    if (this.results.some((r) => r.anomaly_type === '设备管理')) {
      suggestions.push('加强设备维护和管理，确保大型设备完好率');
    }

    if (suggestions.length === 0) {
      suggestions.push('各项指标处于正常范围，建议继续保持');
    }

    return suggestions;
  }

  /**
   * 严重度评分（用于排序）
   */
  private severityScore(severity: 'high' | 'medium' | 'low'): number {
    switch (severity) {
      case 'high':
        return 3;
      case 'medium':
        return 2;
      case 'low':
        return 1;
      default:
        return 0;
    }
  }

  /**
   * 获取异常列表（用于测试）
   */
  public get anomalies(): AnomalyResult[] {
    return this.results;
  }

  /**
   * 获取异常摘要
   */
  public getSummary() {
    return {
      total: this.results.length,
      high: this.results.filter((r) => r.severity === 'high').length,
      medium: this.results.filter((r) => r.severity === 'medium').length,
      low: this.results.filter((r) => r.severity === 'low').length,
    };
  }

  /**
   * 获取指定类型的异常
   */
  public getByType(type: string): AnomalyResult[] {
    return this.results.filter((r) => r.anomaly_type === type);
  }

  /**
   * 获取高严重度异常（高和中）
   */
  public getHighPriorityAnomalies(): AnomalyResult[] {
    return this.results.filter((r) => r.severity === 'high' || r.severity === 'medium');
  }
}

// 导出便捷函数
export function createAnomalyDetector(input: AnomalyDetectorInput) {
  return new AnomalyDetector(input);
}
