import { AnomalyRule, AnomalyType } from '../types';

/**
 * 异常检测规则库
 * 定义各种异常检测的规则和阈值
 */

// 人员配置异常规则
export const STAFF_CONFIGURATION_RULES: AnomalyRule[] = [
  {
    rule_id: 'STAFF_001',
    rule_name: '医师与床位比异常',
    anomaly_type: 'staff_configuration',
    description: '医师人数与床位数比例不符合三级医院标准',
    detection_method: 'threshold',
    parameters: {
      min: 0.8, // 三级医院标准：医师数/床位数 >= 0.8
      max: 1.5, // 上限，防止过度配置
    },
    related_clauses: ['1.2.1', '1.2.2'],
    severity: 'high',
    default_causes: ['人员招录不足', '医护人员流失', '编制限制'],
  },
  {
    rule_id: 'STAFF_002',
    rule_name: '护医比异常',
    anomaly_type: 'staff_configuration',
    description: '病房护医比不符合三级医院标准',
    detection_method: 'threshold',
    parameters: {
      min: 0.6, // 三级医院标准：护医比 >= 0.6
      max: 1.2,
    },
    related_clauses: ['1.2.2'],
    severity: 'high',
    default_causes: ['护理人员招聘困难', '护理人员流失', '排班不合理'],
  },
  {
    rule_id: 'STAFF_003',
    rule_name: '床护比异常',
    anomaly_type: 'staff_configuration',
    description: '床护比不符合三级医院标准',
    detection_method: 'threshold',
    parameters: {
      min: 0.4, // 三级医院标准：床护比 >= 0.4
      max: 0.6,
    },
    related_clauses: ['1.2.2'],
    severity: 'medium',
    default_causes: ['护士配置不足', '临时聘用人员过多'],
  },
  {
    rule_id: 'STAFF_004',
    rule_name: '高级职称比例过低',
    anomaly_type: 'staff_configuration',
    description: '高级职称人员比例低于标准要求',
    detection_method: 'threshold',
    parameters: {
      min: 0.25, // 三级医院标准：高级职称 >= 25%
      max: 0.45,
    },
    related_clauses: ['1.2.1', '1.2.4'],
    severity: 'medium',
    default_causes: ['人才引进不足', '高级人才流失', '人才培养滞后'],
  },
  {
    rule_id: 'STAFF_005',
    rule_name: '医技人员配置不足',
    anomaly_type: 'staff_configuration',
    description: '影像、检验、病理、药学等医技科室人员配置不足',
    detection_method: 'threshold',
    parameters: {
      min: 0.5, // 中级以上职称比例 >= 50%
    },
    related_clauses: ['1.2.3'],
    severity: 'medium',
    default_causes: ['医技人员招聘难', '设备增加未同步增员'],
  },
  {
    rule_id: 'STAFF_006',
    rule_name: '重点科室人员未专项培训',
    anomaly_type: '人员资质',
    description: 'ICU、CCU、急诊科、手术室等重点科室人员未经专项培训',
    detection_method: 'logic',
    parameters: {
      condition: '重点科室人员未持有专项培训合格证书',
    },
    related_clauses: ['1.2.4'],
    severity: 'high',
    default_causes: ['培训制度执行不到位', '人员轮岗未重新培训'],
  },
];

// 床位使用率规则
export const BED_UTILIZATION_RULES: AnomalyRule[] = [
  {
    rule_id: 'BED_001',
    rule_name: '床位使用率过高',
    anomaly_type: 'bed_utilization',
    description: '床位使用率超过93%，存在医疗质量和安全风险',
    detection_method: 'threshold',
    parameters: {
      max: 0.93,
    },
    related_clauses: ['质量指标'],
    severity: 'medium',
    default_causes: ['住院需求旺盛', '床位资源紧张', '周转过快'],
  },
  {
    rule_id: 'BED_002',
    rule_name: '床位使用率过低',
    anomaly_type: 'bed_utilization',
    description: '床位使用率持续低于80%，可能存在资源闲置',
    detection_method: 'threshold',
    parameters: {
      min: 0.80,
    },
    related_clauses: ['质量管理'],
    severity: 'low',
    default_causes: ['科室宣传不足', '医疗技术特色不明显', '区域竞争'],
  },
];

// 平均住院日规则
export const AVG_STAY_RULES: AnomalyRule[] = [
  {
    rule_id: 'STAY_001',
    rule_name: '平均住院日过长',
    anomaly_type: 'avg_stay',
    description: '平均住院日超过8.5天，可能存在医疗效率问题',
    detection_method: 'threshold',
    parameters: {
      max: 8.5,
    },
    related_clauses: ['质量管理', '效率指标'],
    severity: 'medium',
    default_causes: [' diagnostics 未明确', '治疗方案复杂', '并发症多'],
  },
  {
    rule_id: 'STAY_002',
    rule_name: '平均住院日过短',
    anomaly_type: 'avg_stay',
    description: '平均住院日低于7天，可能存在过早出院风险',
    detection_method: 'threshold',
    parameters: {
      min: 7.0,
    },
    related_clauses: ['患者安全'],
    severity: 'high',
    default_causes: ['周转率考核压力', '住院资源紧张', '随访管理不足'],
  },
];

// 药占比规则
export const MEDICATION_RULES: AnomalyRule[] = [
  {
    rule_id: 'MED_001',
    rule_name: '药占比过高',
    anomaly_type: 'medication_ratio',
    description: '药占比超过30%，可能存在不合理用药',
    detection_method: 'threshold',
    parameters: {
      max: 0.30,
    },
    related_clauses: ['药事管理', '合理用药'],
    severity: 'medium',
    default_causes: ['辅助用药过多', '抗菌药物使用不当', 'Drug list not optimized'],
  },
  {
    rule_id: 'MED_002',
    rule_name: '抗菌药物使用强度过高',
    anomaly_type: 'medication_ratio',
    description: '抗菌药物使用强度（DDDs）超过40',
    detection_method: 'threshold',
    parameters: {
      max: 40,
    },
    related_clauses: ['抗菌药物临床应用管理'],
    severity: 'high',
    default_causes: ['预防用药过度', '联合用药不合理', '经验性用药过量'],
  },
];

// 检查占比规则
export const EXAMINATION_RULES: AnomalyRule[] = [
  {
    rule_id: 'EXAM_001',
    rule_name: '检查占比过高',
    anomaly_type: 'examination_ratio',
    description: '检查占比超过15%，可能存在过度检查',
    detection_method: 'threshold',
    parameters: {
      max: 0.15,
    },
    related_clauses: ['合理检查', '医疗费用控制'],
    severity: 'low',
    default_causes: ['检查设备增加', '患者需求增加', '防御性医疗'],
  },
];

// 费用异常规则
export const COST_RULES: AnomalyRule[] = [
  {
    rule_id: 'COST_001',
    rule_name: '次均费用异常增长',
    anomaly_type: 'cost_anomaly',
    description: '次均费用同比增长超过10%',
    detection_method: 'statistical',
    parameters: {
      mean: 1.0,
      std: 0.1,
      z_threshold: 2,
    },
    related_clauses: ['费用控制', '合理性审查'],
    severity: 'medium',
    default_causes: ['物价上涨', '诊疗项目增加', '药品价格上涨'],
  },
  {
    rule_id: 'COST_002',
    rule_name: '次均费用异常降低',
    anomaly_type: 'cost_anomaly',
    description: '次均费用同比下降超过15%，可能存在费用不足风险',
    detection_method: 'statistical',
    parameters: {
      mean: 1.0,
      std: 0.15,
      z_threshold: -2,
    },
    related_clauses: ['医疗质量'],
    severity: 'high',
    default_causes: ['治疗不足', '检查减少', '药物缩减'],
  },
  {
    rule_id: 'COST_003',
    rule_name: '药品费用占比异常',
    anomaly_type: 'cost_anomaly',
    description: '药品费用占总费用比例异常',
    detection_method: 'threshold',
    parameters: {
      min: 0.20,
      max: 0.35,
    },
    related_clauses: ['药事管理', '费用控制'],
    severity: 'medium',
    default_causes: ['药品结构变化', '用药调整'],
  },
];

// 业务量异常规则
export const VOLUME_RULES: AnomalyRule[] = [
  {
    rule_id: 'VOL_001',
    rule_name: '门诊量异常下降',
    anomaly_type: '业务量异常',
    description: '月门诊量同比下降超过15%',
    detection_method: 'statistical',
    parameters: {
      mean: 1.0,
      std: 0.15,
      z_threshold: -2,
    },
    related_clauses: ['运营管理'],
    severity: 'low',
    default_causes: ['市场竞争加剧', '服务质量问题', '外部环境影响'],
  },
  {
    rule_id: 'VOL_002',
    rule_name: '住院量异常下降',
    anomaly_type: '业务量异常',
    description: '月住院量同比下降超过10%',
    detection_method: 'statistical',
    parameters: {
      mean: 1.0,
      std: 0.10,
      z_threshold: -2,
    },
    related_clauses: ['运营管理'],
    severity: 'medium',
    default_causes: ['医疗质量投诉', '服务态度问题', '竞争医院开业'],
  },
  {
    rule_id: 'VOL_003',
    rule_name: '手术量异常下降',
    anomaly_type: '业务量异常',
    description: '月手术量同比下降超过10%',
    detection_method: 'statistical',
    parameters: {
      mean: 1.0,
      std: 0.10,
      z_threshold: -2,
    },
    related_clauses: ['技术能力'],
    severity: 'medium',
    default_causes: ['医师技术问题', '患者信任度下降', '设备故障'],
  },
];

// 业务量与人员不匹配规则
export const MISMATCH_RULES: AnomalyRule[] = [
  {
    rule_id: 'MISMATCH_001',
    rule_name: '骨科医生数量与手术量不匹配',
    anomaly_type: '业务量与人员不匹配',
    description: '骨科医生人均手术量远高于其他科室',
    detection_method: 'correlation',
    parameters: {
      correlated_fields: ['骨科医生数', '骨科手术量'],
      correlation_threshold: 0.5,
    },
    related_clauses: ['人力资源', '效率指标'],
    severity: 'medium',
    default_causes: ['技术能力突出', '跨科手术', '数据统计误差'],
  },
  {
    rule_id: 'MISMATCH_002',
    rule_name: 'ICU床位与医生数量不匹配',
    anomaly_type: '业务量与人员不匹配',
    description: 'ICU床位数与医师数比例失衡（超过1:0.8）',
    detection_method: 'threshold',
    parameters: {
      min: 0.8, // 医师数/床位数 >= 0.8
    },
    related_clauses: ['重点科室人员要求'],
    severity: 'high',
    default_causes: ['医师数量不足', '床位增加未同步配医'], // 添加缺失的字段
  },
];

// 设备管理规则
export const EQUIPMENT_RULES: AnomalyRule[] = [
  {
    rule_id: 'EQUIP_001',
    rule_name: '大型设备人员资质不符',
    anomaly_type: '设备管理',
    description: '大型设备（CT、MRI等）操作人员无上岗证',
    detection_method: 'logic',
    parameters: {
      condition: '大型设备操作人员无上岗证',
    },
    related_clauses: ['设备管理'],
    severity: 'high',
    default_causes: ['人员资质审核不严', '新设备未及时配员'],
  },
];

// 质量指标规则
export const QUALITY_RULES: AnomalyRule[] = [
  {
    rule_id: 'QUALITY_001',
    rule_name: '病历甲级率过低',
    anomaly_type: '质量指标',
    description: '甲级病历率低于90%',
    detection_method: 'threshold',
    parameters: {
      min: 0.90,
    },
    related_clauses: ['病历管理', '质量管理'],
    severity: 'high',
    default_causes: ['病历书写不规范', '质控力度不足', '培训不到位'],
  },
  {
    rule_id: 'QUALITY_002',
    rule_name: '出院病例随访率过低',
    anomaly_type: '质量指标',
    description: '出院病例随访率低于95%',
    detection_method: 'threshold',
    parameters: {
      min: 0.95,
    },
    related_clauses: ['质量管理'],
    severity: 'medium',
    default_causes: ['随访制度执行不到位', '随访人员不足'],
  },
  {
    rule_id: 'QUALITY_003',
    rule_name: '手术并发症率过高',
    anomaly_type: '质量指标',
    description: '手术并发症率超过0.5%',
    detection_method: 'threshold',
    parameters: {
      max: 0.005,
    },
    related_clauses: ['医疗质量', '患者安全'],
    severity: 'high',
    default_causes: ['技术不成熟', '围术期管理不到位', '患者选择不当'],
  },
];

// 所有规则汇总
export const ALL_ANOMALY_RULES: AnomalyRule[] = [
  ...STAFF_CONFIGURATION_RULES,
  ...BED_UTILIZATION_RULES,
  ...AVG_STAY_RULES,
  ...MEDICATION_RULES,
  ...EXAMINATION_RULES,
  ...COST_RULES,
  ...VOLUME_RULES,
  ...MISMATCH_RULES,
  ...EQUIPMENT_RULES,
  ...QUALITY_RULES,
];

// 规则辅助函数
export function getRulesByType(anomalyType: AnomalyType): AnomalyRule[] {
  return ALL_ANOMALY_RULES.filter((rule) => rule.anomaly_type === anomalyType);
}

export function getRuleById(ruleId: string): AnomalyRule | undefined {
  return ALL_ANOMALY_RULES.find((rule) => rule.rule_id === ruleId);
}

// 异常检测阈值配置
export interface AnomalyThresholds {
  // 人员配置
  doctorBedRatio: { min: number; max: number };
  nurseBedRatio: { min: number; max: number };
  seniorRatio: { min: number; max: number };
  // 医疗效率
  bedUtilization: { min: number; max: number };
  avgStay: { min: number; max: number };
  // 费用控制
  medicationRatio: { max: number };
  examinationRatio: { max: number };
  costGrowth: { min: number; max: number };
  // 质量安全
  medicalRecordQuality: { min: number };
  dischargeFollowUp: { min: number };
}

// 默认阈值配置
export const DEFAULT_THRESHOLDS: AnomalyThresholds = {
  doctorBedRatio: { min: 0.8, max: 1.5 },
  nurseBedRatio: { min: 0.6, max: 1.2 },
  seniorRatio: { min: 0.25, max: 0.45 },
  bedUtilization: { min: 0.80, max: 0.93 },
  avgStay: { min: 7.0, max: 8.5 },
  medicationRatio: { max: 0.30 },
  examinationRatio: { max: 0.15 },
  costGrowth: { min: -0.15, max: 0.10 }, // 下降不超过15%，上升不超过10%
  medicalRecordQuality: { min: 0.90 },
  dischargeFollowUp: { min: 0.95 },
};
