// 类型定义文件

// 医院基本信息类型
export interface HospitalInfo {
  hospital_id: string;
  hospital_name: string;
  hospital_level: '三级' | '二级' | '二级甲等' | '二级乙等';
  hospital_type: '综合' | '专科' | '中医' | '中西医结合' | '民族医';
  district: string;
  bed_count: number;
  staff_count: number;
  annual_visits: number;
  annual_admissions: number;
  annual_surgeries: number;
  year_of_establishment: number;
  departments: Department[];
}

// 科室信息类型
export interface Department {
  dept_id: string;
  dept_name: string;
  dept_type: '临床' | '医技' | '辅助' | '管理';
  bed_count: number;
  doctor_count: number;
  nurse_count: number;
  senior_vacancy_rate?: number;
  doctor_bed_ratio?: number; // 医生床位比
  nurse_bed_ratio?: number; // 护士床位比
  tech_count?: number; // 医技人员
}

// 异常检测结果类型
export interface AnomalyResult {
  anomaly_id: string;
  anomaly_type: AnomalyType;
  severity: 'high' | 'medium' | 'low';
  description: string;
  affected_department?: string;
  affected_indicator?: string;
  actual_value?: number;
  expected_value?: number;
  deviation?: number;
  possible_causes: string[];
  related_clauses: string[];
  detection_method: string;
  timestamp: string;
}

// 异常类型枚举
export type AnomalyType =
  | 'staff_configuration' // 人员配置异常
  | 'bed_utilization' // 床位使用率异常
  | 'avg_stay' // 平均住院日异常
  | 'medication_ratio' // 药占比异常
  | 'examination_ratio' // 检查占比异常
  | 'cost_anomaly' // 费用异常
  | '业务量异常' // 业务量异常
  | '人员资质' // 人员资质异常
  | '设备管理' // 设备管理异常
  | '质量指标' // 质量指标异常
  | '业务量与人员不匹配' // 业务量与人员配置不匹配
  | '其他异常';

// 异常检测规则类型
export interface AnomalyRule {
  rule_id: string;
  rule_name: string;
  anomaly_type: AnomalyType;
  description: string;
  detection_method: 'statistical' | 'threshold' | 'logic' | 'correlation';
  parameters: RuleParameters;
  related_clauses: string[];
  severity?: 'high' | 'medium' | 'low';
  default_causes?: string[];
}

// 规则参数类型
export interface RuleParameters {
  // 统计学方法参数
  mean?: number;
  std?: number;
  z_threshold?: number;
  // 阈值方法参数
  min?: number;
  max?: number;
  // 逻辑方法参数
  condition?: string;
  // 相关性方法参数
  correlated_fields?: string[];
  correlation_threshold?: number;
}

// 指标数据类型
export interface IndicatorData {
  indicator_id: string;
  indicator_name: string;
  value: number;
  unit: string;
  period: string;
  department_id?: string;
  department_name?: string;
}

// 人员配置数据类型
export interface StaffConfigData {
  dept_id: string;
  dept_name: string;
  dept_type?: string; // 科室类型，可选
  doctor_count: number;
  nurse_count: number;
  tech_count?: number; // 医技人员
  doctor_bed_ratio?: number;
  nurse_bed_ratio?: number;
  senior_ratio?: number; // 高级职称比例
  middle_ratio?: number; // 中级职称比例
}

// 导出接口
export interface AnomalyDetectorInput {
  hospital_info: HospitalInfo;
  staff_config: StaffConfigData[];
  indicators: IndicatorData[];
  historical_anomalies?: AnomalyResult[];
}

export interface AnomalyDetectorOutput {
  hospital_id: string;
  hospital_name: string;
  detection_time: string;
  summary: {
    total_anomalies: number;
    high_severity_count: number;
    medium_severity_count: number;
    low_severity_count: number;
  };
  anomalies: AnomalyResult[];
  suggestions: string[];
}

// ============================================
// 风险扫描器类型定义
// ============================================

export interface RiskItem {
  id: string;
  risk_type: RiskType;
  risk_level: RiskLevel;
  description: string;
  impact_clauses: string[]; // 受影响的评审条款
  related_clauses: string[]; // 相关条款
  severity: number; // 严重度 (1-10)
  suggestion: string; // 整改建议
  source_data?: RiskSource;
  detected_at: string;
  tag: string;
}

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

export enum RiskLevel {
  HIGH = 'high',      // 高风险
  MEDIUM = 'medium',  // 中风险
  LOW = 'low',        // 低风险
}

export interface RiskSource {
  source_type: 'history' | 'anomaly' | 'material' | 'standard';
  source_id?: string;
  source_value?: any;
}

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

export interface RiskSummary {
  risk_score: number; // 风险评分 (0-100)
  pass_prob_adjustment: number; // 对通过率的影响
  critical_issues: string[];
  recommendations: string[];
}

export interface ClauseRisk {
  clause_id: string;
  risk_items: RiskItem[];
  risk_score: number;
}
