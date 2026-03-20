/**
 * 单元测试配置
 * 运行: npm test
 */

export const testHospitalInfo = {
  hospital_id: 'H001',
  hospital_name: '测试三级医院',
  hospital_level: '三级',
  hospital_type: '综合',
  district: '上海市',
  bed_count: 1500,
  staff_count: 2500,
  annual_visits: 2000000,
  annual_admissions: 80000,
  annual_surgeries: 15000,
  year_of_establishment: 1990,
  departments: [],
};

export const testStaffConfig = [
  {
    dept_id: 'DEPT_001',
    dept_name: '内科系统',
    dept_type: '临床',
    bed_count: 600,
    doctor_count: 40,
    nurse_count: 100,
    senior_vacancy_rate: 0.22,
  },
  {
    dept_id: 'DEPT_002',
    dept_name: '外科系统',
    dept_type: '临床',
    bed_count: 500,
    doctor_count: 35,
    nurse_count: 85,
    senior_vacancy_rate: 0.28,
  },
  {
    dept_id: 'DEPT_003',
    dept_name: 'ICU',
    dept_type: '临床',
    bed_count: 50,
    doctor_count: 12,
    nurse_count: 45,
    senior_vacancy_rate: 0.35,
  },
  {
    dept_id: 'DEPT_004',
    dept_name: '检验科',
    dept_type: '医技',
    bed_count: 0,
    doctor_count: 8,
    nurse_count: 15,
    tech_count: 20,
  },
];

export const testIndicators = [
  { indicator_id: 'I001', indicator_name: '药占比', value: 28, unit: '%', period: '2025-12' },
  { indicator_id: 'I002', indicator_name: '检查占比', value: 14, unit: '%', period: '2025-12' },
  { indicator_id: 'I003', indicator_name: '次均费用', value: 11500, unit: '元', period: '2025-12' },
  { indicator_id: 'I004', indicator_name: '病历甲级率', value: 92, unit: '%', period: '2025-12' },
  { indicator_id: 'I005', indicator_name: '出院随访率', value: 96, unit: '%', period: '2025-12' },
  { indicator_id: 'I006', indicator_name: '门诊量', value: 52000, unit: '人次', period: '2025-12' },
  { indicator_id: 'I007', indicator_name: '大型设备', value: 98, unit: '%', period: '2025-12' },
];
