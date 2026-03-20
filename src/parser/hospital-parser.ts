/**
 * 医院信息解析模块 - Hospital Parser
 * 解析医院基本信息（科室设置、床位数、人员构成、近三年数据等）
 */

import * as fs from 'fs';
import * as path from 'path';

/**
 * 科室信息
 */
export interface Department {
  department_id: string;
  department_name: string;
  department_type: 'clinical' | 'medical_technology' | 'management' | 'support';
  level: 'primary' | 'secondary' | 'tertiary';
  parent_id?: string;
  capacity?: number; // 床位数
  staff_count?: number; // 人员数量
  senior_vacancy_rate?: number; // 高级职称空缺率
}

/**
 * 人员构成信息
 */
export interface StaffStructure {
  total_staff: number;
  by_title: {
    senior: number; // 正高
    associate_senior: number; // 副高
    intermediate: number; // 中级
    junior: number; // 初级
    intern: number; // 见习
  };
  by_education: {
    phd: number;
    master: number;
    bachelor: number;
    associate: number;
    diploma: number;
  };
  by_age: {
    under_30: number;
    age_30_40: number;
    age_40_50: number;
    over_50: number;
  };
  key_positions: {
    president: string;
    vice_president: string[];
    head_nursing: string;
    chief_medical: string;
    head_party: string;
  };
}

/**
 * 业务数据（年度）
 */
export interface AnnualData {
  year: number;
  outpatient_visits: number; // 门急诊人次
  inpatient_discharges: number; // 出院人次
  average_losing_days: number; // 平均住院日
  bed_utilization_rate: number; // 床位使用率
  surgery_count: number; // 手术人次
  emergency_visits: number; // 急诊人次
  average_cost_per_discharge: number; // 次均费用
  drug_cost_ratio: number; // 药占比
  examination_cost_ratio: number; // 检查占比
  crown_cost_ratio: number; // 材料占比
  average_cost_per_outpatient: number; // 次均门诊费用
}

/**
 * 医疗设备
 */
export interface MedicalEquipment {
  device_id: string;
  device_name: string;
  quantity: number;
  level: 'high' | 'medium' | 'low'; // 设备级别（高精尖为高）
  department_id?: string;
  purchase_year?: number;
  status: 'operational' | 'maintenance' | 'decommissioned';
}

/**
 * 医院资质信息
 */
export interface HospitalQualification {
  license_number: string;
  license_expired: string;
  hospital_level: '三级' | '二级' | '一级';
  hospital_category: '综合' | '专科' | '中医' | '民族医';
  accreditation_date: string;
  accreditation_expired: string;
  insurance_designated: boolean; // 医保定点
  insurance_code?: string;
  emergency_answer_level: string; // 120急救网点级别
  teaching_hospital: boolean; // 教学医院
  residency_training: boolean; // 住培基地
  research_projects: number; // 在研科研项目数
}

/**
 * 医院基本信息
 */
export interface HospitalInfo {
  hospital_id: string;
  hospital_name: string;
  hospital_type: 'public' | 'private' | 'joint_venture';
  level: '三级' | '二级' | '一级';
  category: '综合' | '专科' | '中医' | '民族医';
  province: string;
  city: string;
  district: string;
  address: string;
  phone: string;
  website: string;
  email: string;

  // 基本信息
  established_date: string; // 建院日期
  legal_representative: string; // 法定代表人
  president: string; // 院长
  total_land_area: number; // 总占地面积(m²)
  total_building_area: number; // 总建筑面积(m²)
  beds: number; // 实际开放床位数
  design_beds: number; // 设计床位数

  // 科室设置
  departments: Department[];

  // 人员构成
  staff: StaffStructure;

  // 近三年业务数据
  annual_data: AnnualData[];

  // 医疗设备
  equipment: MedicalEquipment[];

  // 资质信息
  qualification: HospitalQualification;

  // 附加信息
  tags: string[]; // 标签，如 '三甲'、'教学'、'科研' 等
 备注?: string;
}

/**
 * 解析结果接口
 */
export interface IParseResult<T = HospitalInfo> {
  success: boolean;
  data?: T;
  error?: string;
  metadata?: {
    sourceFormat: string;
    parseTime?: number;
    rows?: number;
    fields?: number;
  };
}

export interface IParseError {
  success: false;
  error: string;
  metadata?: {
    sourceFormat: string;
    parseTime?: number;
  };
}

// 解析器基类
abstract class BaseHospitalParser {
  protected format: string;

  constructor(format: string) {
    this.format = format;
  }

  abstract parse(content: string | Buffer): IParseResult;

  protected createError(error: string, parseTime?: number): IParseError {
    return {
      success: false,
      error,
      metadata: {
        sourceFormat: this.format,
        parseTime,
      },
    };
  }

  protected createSuccess<T>(
    data: T,
    parseTime?: number,
    rows?: number,
    fields?: number,
  ): IParseResult<T> {
    return {
      success: true,
      data,
      metadata: {
        sourceFormat: this.format,
        parseTime,
        rows,
        fields,
      },
    };
  }
}

/**
 * JSON 格式医院信息解析器
 */
export class JsonHospitalParser extends BaseHospitalParser {
  constructor() {
    super('json');
  }

  parse(content: string | Buffer): IParseResult {
    const startTime = Date.now();
    try {
      const text = typeof content === 'string' ? content : content.toString();
      const jsonData = JSON.parse(text) as HospitalInfo;

      // 验证必需字段
      const requiredFields: (keyof HospitalInfo)[] = [
        'hospital_id',
        'hospital_name',
        'level',
        'departments',
        'staff',
        'annual_data',
      ];

      for (const field of requiredFields) {
        if (!jsonData[field]) {
          return this.createError(`缺少必需字段: ${field}`);
        }
      }

      // 验证 departments 数量
      if (!Array.isArray(jsonData.departments) || jsonData.departments.length === 0) {
        return this.createError('departments 必须是非空数组');
      }

      // 验证 staff 结构
      if (!jsonData.staff || !jsonData.staff.total_staff) {
        return this.createError('staff.total_staff 必须存在');
      }

      // 验证 annual_data
      if (!Array.isArray(jsonData.annual_data) || jsonData.annual_data.length === 0) {
        return this.createError('annual_data 必须是非空数组');
      }

      // 验证数据合理性
      const validationErrors = this.validateHospitalData(jsonData);
      if (validationErrors.length > 0) {
        return this.createError(`数据验证失败: ${validationErrors.join('; ')}`);
      }

      const parseTime = Date.now() - startTime;
      return this.createSuccess(jsonData, parseTime, 1, Object.keys(jsonData).length);
    } catch (error) {
      return this.createError(`JSON 解析失败: ${(error as Error).message}`);
    }
  }

  // 验证医院数据合理性
  validateHospitalData(data: HospitalInfo): string[] {
    const errors: string[] = [];

    // 床位数验证
    if (data.beds > 5000) {
      errors.push(`床位数 ${data.beds} 超过合理范围(5000)`);
    }

    // 人员数量验证
    if (data.staff.total_staff > 10000) {
      errors.push(`人员总数 ${data.staff.total_staff} 超过合理范围(10000)`);
    }

    // 人员与床位比例验证（通常 1.5:1 ~ 2:1）
    if (data.beds > 0 && data.staff.total_staff > 0) {
      const ratio = data.staff.total_staff / data.beds;
      if (ratio < 0.8 || ratio > 3.0) {
        errors.push(`人员/床位比例 ${ratio.toFixed(2)}:1 超出正常范围(0.8-3.0)`);
      }
    }

    // 年度数据验证
    for (const yearData of data.annual_data) {
      if (yearData.outpatient_visits > 10000000) {
        errors.push(`年门急诊量 ${yearData.outpatient_visits} 超过合理范围(1000万)`);
      }
      if (yearData.inpatient_discharges > 1000000) {
        errors.push(`年出院量 ${yearData.inpatient_discharges} 超过合理范围(100万)`);
      }
      if (yearData.average_losing_days > 50) {
        errors.push(`平均住院日 ${yearData.average_losing_days} 超过合理范围(50天)`);
      }
    }

    return errors;
  }
}

/**
 * Excel/CSV 格式医院信息解析器
 */
export class ExcelHospitalParser extends BaseHospitalParser {
  private exceljs: any;

  constructor() {
    super('excel');
    try {
      this.exceljs = require('exceljs');
    } catch (error) {
      this.exceljs = null;
    }
  }

  // 实现抽象类要求的 parse 方法，调用异步方法
  parse(): IParseResult {
    // 同步返回错误，提示使用 parseAsync
    return this.createError(
      'Excel 解析需要异步方法，请使用 parseAsync()',
    );
  }

  async parseAsync(content: string | Buffer): Promise<IParseResult> {
    const startTime = Date.now();

    if (!this.exceljs) {
      return this.createError(
        'exceljs 依赖未安装，请运行: npm install exceljs',
      );
    }

    try {
      const workbook = new this.exceljs.Workbook();
      let buffer: Buffer;

      if (typeof content === 'string') {
        buffer = fs.readFileSync(content);
      } else {
        buffer = content as Buffer;
      }

      await workbook.xlsx.load(buffer);

      // 解析工作表数据
      const hospitalData = this.parseWorkbook(workbook);
      const parseTime = Date.now() - startTime;

      return this.createSuccess(hospitalData, parseTime);
    } catch (error) {
      return this.createError(`Excel 解析失败: ${(error as Error).message}`);
    }
  }

  // 解析工作簿
  private parseWorkbook(workbook: any): HospitalInfo {
    const sheets = workbook.worksheets;

    // 初始化默认数据
    const hospitalData: Partial<HospitalInfo> = {
      hospital_id: 'AUTO_GENERATED',
      departments: [],
      staff: {
        total_staff: 0,
        by_title: { senior: 0, associate_senior: 0, intermediate: 0, junior: 0, intern: 0 },
        by_education: { phd: 0, master: 0, bachelor: 0, associate: 0, diploma: 0 },
        by_age: { under_30: 0, age_30_40: 0, age_40_50: 0, over_50: 0 },
        key_positions: {
          president: '',
          vice_president: [],
          head_nursing: '',
          chief_medical: '',
          head_party: '',
        },
      },
      annual_data: [],
      equipment: [],
      qualification: {
        license_number: '',
        license_expired: '',
        hospital_level: '三级',
        hospital_category: '综合',
        accreditation_date: '',
        accreditation_expired: '',
        insurance_designated: false,
        emergency_answer_level: '',
        teaching_hospital: false,
        residency_training: false,
        research_projects: 0,
      },
      tags: [],
    };

    // 解析各个工作表
    for (const sheet of sheets) {
      const sheetName = sheet.name.toLowerCase();

      if (sheetName.includes('基本信息') || sheetName.includes('hospital')) {
        this.parseBasicInfoSheet(sheet, hospitalData);
      } else if (sheetName.includes('科室') || sheetName.includes('department')) {
        this.parseDepartmentsSheet(sheet, hospitalData);
      } else if (sheetName.includes('人员') || sheetName.includes('staff')) {
        this.parseStaffSheet(sheet, hospitalData);
      } else if (sheetName.includes('业务') || sheetName.includes('annual')) {
        this.parseAnnualDataSheet(sheet, hospitalData);
      } else if (sheetName.includes('设备') || sheetName.includes('equipment')) {
        this.parseEquipmentSheet(sheet, hospitalData);
      } else if (sheetName.includes('资质') || sheetName.includes('qualification')) {
        this.parseQualificationSheet(sheet, hospitalData);
      }
    }

    // 填充缺失字段
    const result: HospitalInfo = {
      hospital_id: hospitalData.hospital_id || 'AUTO_GENERATED',
      hospital_name: hospitalData.hospital_name || '未知医院',
      hospital_type: hospitalData.hospital_type || 'public',
      level: hospitalData.level || '三级',
      category: hospitalData.category || '综合',
      province: hospitalData.province || '',
      city: hospitalData.city || '',
      district: hospitalData.district || '',
      address: hospitalData.address || '',
      phone: hospitalData.phone || '',
      website: hospitalData.website || '',
      email: hospitalData.email || '',
      established_date: hospitalData.established_date || '1900-01-01',
      legal_representative: hospitalData.legal_representative || '',
      president: hospitalData.president || '',
      total_land_area: hospitalData.total_land_area || 0,
      total_building_area: hospitalData.total_building_area || 0,
      beds: hospitalData.beds || 0,
      design_beds: hospitalData.design_beds || 0,
      departments: hospitalData.departments || [],
      staff: hospitalData.staff as StaffStructure,
      annual_data: hospitalData.annual_data as AnnualData[],
      equipment: hospitalData.equipment || [],
      qualification: hospitalData.qualification as HospitalQualification,
      tags: hospitalData.tags || [],
    };

    return result;
  }

  // 解析基本信息工作表
  private parseBasicInfoSheet(sheet: any, hospitalData: Partial<HospitalInfo>): void {
    sheet.eachRow((row: any, rowNumber: number) => {
      if (rowNumber === 1) return; // 跳过表头

      const key = row.getCell(1).value?.toString()?.trim();
      const value = row.getCell(2).value;

      switch (key) {
        case '医院名称':
        case 'hospital_name':
        case '医院名':
          hospitalData.hospital_name = value?.toString() || '';
          break;
        case '医院类型':
        case 'hospital_type':
          hospitalData.hospital_type = value?.toString() === '私立' ? 'private' :
            value?.toString() === '合资' ? 'joint_venture' : 'public';
          break;
        case '医院级别':
        case 'hospital_level':
          const levelStr = value?.toString() as string;
          if (levelStr.includes('三级')) hospitalData.level = '三级';
          else if (levelStr.includes('二级')) hospitalData.level = '二级';
          else if (levelStr.includes('一级')) hospitalData.level = '一级';
          break;
        case '医院类别':
        case 'hospital_category':
          hospitalData.category = value?.toString() as '综合' | '专科' | '中医' | '民族医';
          break;
        case '地址':
        case 'address':
          hospitalData.address = value?.toString() || '';
          break;
        case '电话':
        case 'phone':
          hospitalData.phone = value?.toString() || '';
          break;
        case '网站':
        case 'website':
          hospitalData.website = value?.toString() || '';
          break;
        case '邮箱':
        case 'email':
          hospitalData.email = value?.toString() || '';
          break;
        case '建院日期':
        case 'established_date':
          hospitalData.established_date = value?.toString() || '';
          break;
        case '院长':
        case 'president':
          hospitalData.president = value?.toString() || '';
          break;
        case '占地面积':
        case 'total_land_area':
          hospitalData.total_land_area = parseFloat(value?.toString() || '0');
          break;
        case '建筑面积':
        case 'total_building_area':
          hospitalData.total_building_area = parseFloat(value?.toString() || '0');
          break;
        case '开放床位':
        case 'beds':
          hospitalData.beds = parseInt(value?.toString() || '0', 10);
          break;
        case '设计床位':
        case 'design_beds':
          hospitalData.design_beds = parseInt(value?.toString() || '0', 10);
          break;
      }
    });
  }

  // 解析科室工作表
  private parseDepartmentsSheet(sheet: any, hospitalData: Partial<HospitalInfo>): void {
    const departments: Department[] = [];
    let started = false;

    sheet.eachRow((row: any, rowNumber: number) => {
      if (!started && rowNumber === 1) {
        // 检查是否为表头
        const firstCell = row.getCell(1).value?.toString();
        if (firstCell?.includes('科室') || firstCell?.includes('department')) {
          started = true;
        }
        return;
      }

      if (started) {
        const dept: Department = {
          department_id: row.getCell(1).value?.toString() || '',
          department_name: row.getCell(2).value?.toString() || '',
          department_type: this.getDeptType(row.getCell(3).value?.toString() || ''),
          level: this.getDeptLevel(row.getCell(4).value?.toString() || ''),
          parent_id: row.getCell(5).value?.toString() || undefined,
          capacity: parseInt(row.getCell(6).value?.toString() || '0', 10),
          staff_count: parseInt(row.getCell(7).value?.toString() || '0', 10),
        };
        if (dept.department_name) {
          departments.push(dept);
        }
      }
    });

    if (departments.length > 0) {
      hospitalData.departments = departments;
    }
  }

  // 解析人员工作表
  private parseStaffSheet(sheet: any, hospitalData: Partial<HospitalInfo>): void {
    sheet.eachRow((row: any, rowNumber: number) => {
      if (rowNumber === 1) return;

      const category = row.getCell(1).value?.toString()?.trim();
      const value = parseInt(row.getCell(2).value?.toString() || '0', 10);

      const staff = hospitalData.staff || {
        total_staff: 0,
        by_title: { senior: 0, associate_senior: 0, intermediate: 0, junior: 0, intern: 0 },
        by_education: { phd: 0, master: 0, bachelor: 0, associate: 0, diploma: 0 },
        by_age: { under_30: 0, age_30_40: 0, age_40_50: 0, over_50: 0 },
        key_positions: { president: '', vice_president: [], head_nursing: '', chief_medical: '', head_party: '' },
      };

      // 职称结构
      if (category === '正高' || category === ' senior' || category === '职称-正高') {
        staff.by_title.senior = value;
      } else if (category === '副高' || category === 'associate_senior' || category === '职称-副高') {
        staff.by_title.associate_senior = value;
      } else if (category === '中级' || category === 'intermediate' || category === '职称-中级') {
        staff.by_title.intermediate = value;
      } else if (category === '初级' || category === 'junior' || category === '职称-初级') {
        staff.by_title.junior = value;
      } else if (category === '见习' || category === 'intern' || category === '职称-见习') {
        staff.by_title.intern = value;
      }

      // 学历结构
      if (category === '博士' || category === 'phd' || category === '学历-博士') {
        staff.by_education.phd = value;
      } else if (category === '硕士' || category === 'master' || category === '学历-硕士') {
        staff.by_education.master = value;
      } else if (category === '本科' || category === 'bachelor' || category === '学历-本科') {
        staff.by_education.bachelor = value;
      } else if (category === '大专' || category === 'associate' || category === '学历-大专') {
        staff.by_education.associate = value;
      } else if (category === '中专' || category === 'diploma' || category === '学历-中专') {
        staff.by_education.diploma = value;
      }

      // 年龄结构
      if (category === '30岁以下' || category === 'under_30' || category === '年龄-30岁以下') {
        staff.by_age.under_30 = value;
      } else if (category === '30-40岁' || category === 'age_30_40' || category === '年龄-30-40岁') {
        staff.by_age.age_30_40 = value;
      } else if (category === '40-50岁' || category === 'age_40_50' || category === '年龄-40-50岁') {
        staff.by_age.age_40_50 = value;
      } else if (category === '50岁以上' || category === 'over_50' || category === '年龄-50岁以上') {
        staff.by_age.over_50 = value;
      }

      // 关键岗位
      if (category === '院长') {
        staff.key_positions.president = row.getCell(3).value?.toString() || '';
      } else if (category === '副院长') {
        const vps = staff.key_positions.vice_president || [];
        if (row.getCell(3).value) {
          vps.push(row.getCell(3).value?.toString() || '');
        }
        staff.key_positions.vice_president = vps;
      } else if (category === '护理部主任') {
        staff.key_positions.head_nursing = row.getCell(3).value?.toString() || '';
      } else if (category === '医务科长') {
        staff.key_positions.chief_medical = row.getCell(3).value?.toString() || '';
      } else if (category === '党委书记') {
        staff.key_positions.head_party = row.getCell(3).value?.toString() || '';
      }

      // 计算总数
      staff.total_staff = Object.values(staff.by_title).reduce((a, b) => a + b, 0) +
        Object.values(staff.by_education).reduce((a, b) => a + b, 0);

      hospitalData.staff = staff;
    });
  }

  // 解析年度业务数据工作表
  private parseAnnualDataSheet(sheet: any, hospitalData: Partial<HospitalInfo>): void {
    const annualData: AnnualData[] = [];
    let started = false;

    sheet.eachRow((row: any, rowNumber: number) => {
      if (!started && rowNumber === 1) {
        const firstCell = row.getCell(1).value?.toString();
        if (firstCell?.includes('年份') || firstCell?.includes('year')) {
          started = true;
        }
        return;
      }

      if (started) {
        const yearData: Partial<AnnualData> = {
          year: parseInt(row.getCell(1).value?.toString() || '0', 10),
          outpatient_visits: parseInt(row.getCell(2).value?.toString() || '0', 10),
          inpatient_discharges: parseInt(row.getCell(3).value?.toString() || '0', 10),
          average_losing_days: parseFloat(row.getCell(4).value?.toString() || '0'),
          bed_utilization_rate: parseFloat(row.getCell(5).value?.toString() || '0') / 100,
          surgery_count: parseInt(row.getCell(6).value?.toString() || '0', 10),
          emergency_visits: parseInt(row.getCell(7).value?.toString() || '0', 10),
          average_cost_per_discharge: parseFloat(row.getCell(8).value?.toString() || '0'),
          drug_cost_ratio: parseFloat(row.getCell(9).value?.toString() || '0') / 100,
          examination_cost_ratio: parseFloat(row.getCell(10).value?.toString() || '0') / 100,
          crown_cost_ratio: parseFloat(row.getCell(11).value?.toString() || '0') / 100,
          average_cost_per_outpatient: parseFloat(row.getCell(12).value?.toString() || '0'),
        };

        if (yearData.year && (yearData.inpatient_discharges || 0) > 0) {
          annualData.push(yearData as AnnualData);
        }
      }
    });

    if (annualData.length > 0) {
      hospitalData.annual_data = annualData;
    }
  }

  // 解析设备工作表
  private parseEquipmentSheet(sheet: any, hospitalData: Partial<HospitalInfo>): void {
    const equipment: MedicalEquipment[] = [];
    let started = false;

    sheet.eachRow((row: any, rowNumber: number) => {
      if (!started && rowNumber === 1) {
        const firstCell = row.getCell(1).value?.toString();
        if (firstCell?.includes('设备') || firstCell?.includes('device')) {
          started = true;
        }
        return;
      }

      if (started) {
        const equip: MedicalEquipment = {
          device_id: row.getCell(1).value?.toString() || '',
          device_name: row.getCell(2).value?.toString() || '',
          quantity: parseInt(row.getCell(3).value?.toString() || '0', 10),
          level: this.getEquipmentLevel(row.getCell(4).value?.toString() || ''),
          department_id: row.getCell(5).value?.toString() || undefined,
          status: row.getCell(6).value?.toString() === '维修' ? 'maintenance' :
            row.getCell(6).value?.toString() === '报废' ? 'decommissioned' : 'operational',
        };
        if (equip.device_name) {
          equipment.push(equip);
        }
      }
    });

    if (equipment.length > 0) {
      hospitalData.equipment = equipment;
    }
  }

  // 解析资质工作表
  private parseQualificationSheet(sheet: any, hospitalData: Partial<HospitalInfo>): void {
    sheet.eachRow((row: any, rowNumber: number) => {
      if (rowNumber === 1) return;

      const key = row.getCell(1).value?.toString()?.trim();
      const value = row.getCell(2).value?.toString();

      const qualification: Partial<HospitalQualification> = hospitalData.qualification || {};

      switch (key) {
        case '许可证号':
        case 'license_number':
          qualification.license_number = value || '';
          break;
        case '许可证有效期':
        case 'license_expired':
          qualification.license_expired = value || '';
          break;
        case ' accreditation_date':
          qualification.accreditation_date = value || '';
          break;
        case ' accreditation_expired':
          qualification.accreditation_expired = value || '';
          break;
        case '医保定点':
        case 'insurance_designated':
          qualification.insurance_designated = value?.toLowerCase() === '是';
          break;
        case '医保编码':
        case 'insurance_code':
          qualification.insurance_code = value || '';
          break;
        case '急救网点':
        case 'emergency_answer_level':
          qualification.emergency_answer_level = value || '';
          break;
        case '教学医院':
        case 'teaching_hospital':
          qualification.teaching_hospital = value?.toLowerCase() === '是';
          break;
        case '住培基地':
        case 'residency_training':
          qualification.residency_training = value?.toLowerCase() === '是';
          break;
        case '在研项目':
        case 'research_projects':
          qualification.research_projects = parseInt(value?.toString() || '0', 10);
          break;
      }

      hospitalData.qualification = qualification as HospitalQualification;
    });
  }

  // 辅助函数：获取科室类型
  private getDeptType(type: string): Department['department_type'] {
    const t = type.toLowerCase();
    if (t.includes('临床') || t.includes('内科') || t.includes('外科')) {
      return 'clinical';
    } else if (t.includes('医技') || t.includes('检验') || t.includes('影像')) {
      return 'medical_technology';
    } else if (t.includes('管理') || t.includes('行政')) {
      return 'management';
    } else if (t.includes('后勤') || t.includes('support')) {
      return 'support';
    }
    return 'clinical';
  }

  // 辅助函数：获取科室级别
  private getDeptLevel(level: string): Department['level'] {
    const l = level.toLowerCase();
    if (l.includes('三级') || l.includes(' tertiary')) {
      return 'tertiary';
    } else if (l.includes('二级') || l.includes('secondary')) {
      return 'secondary';
    }
    return 'primary';
  }

  // 辅助函数：获取设备级别
  private getEquipmentLevel(level: string): MedicalEquipment['level'] {
    const l = level.toLowerCase();
    if (l.includes('高') || l.includes('精尖') || l.includes('high')) {
      return 'high';
    } else if (l.includes('中') || l.includes('medium')) {
      return 'medium';
    }
    return 'low';
  }
}

/**
 * 文本解析器（从医院汇报材料、官网信息等提取）
 */
export class TextHospitalParser extends BaseHospitalParser {
  constructor() {
    super('text');
  }

  parse(content: string | Buffer): IParseResult {
    const startTime = Date.now();
    try {
      const text = typeof content === 'string' ? content : content.toString();

      // 提取医院名称（支持中文全角/半角冒号）
      const nameMatch = text.match(/医院名称[:：\s]+([^\n]+)/i);
      const hospitalName = nameMatch ? nameMatch[1].trim() : '未知医院';

      // 提取医院级别（支持中文全角/半角冒号）
      const levelMatch = text.match(/医院级别[:：\s]+([^\n]+)/i);
      const hospitalLevel = levelMatch ? this.parseLevel(levelMatch[1].trim()) : '三级';

      // 提取床位数
      const bedsMatch = text.match(/开放床位[:：\s]+(\d+)/);
      const beds = bedsMatch ? parseInt(bedsMatch[1], 10) : 0;

      // 提取门急诊量
      const outpatientMatch = text.match(/门急诊量[:：\s]+(\d+)/);
      const outpatientVisits = outpatientMatch ? parseInt(outpatientMatch[1], 10) : 0;

      // 提出土院人数
      const dischargeMatch = text.match(/出院人数[:：\s]+(\d+)/);
      const discharges = dischargeMatch ? parseInt(dischargeMatch[1], 10) : 0;

      // 提取年份
      const yearMatch = text.match(/(\d{4})年/);
      const year = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();

      const hospitalData: HospitalInfo = {
        hospital_id: 'AUTO_GENERATED_FROM_TEXT',
        hospital_name: hospitalName,
        hospital_type: 'public',
        level: hospitalLevel,
        category: '综合',
        province: '',
        city: '',
        district: '',
        address: '',
        phone: '',
        website: '',
        email: '',
        established_date: '1900-01-01',
        legal_representative: '',
        president: '',
        total_land_area: 0,
        total_building_area: 0,
        beds: beds,
        design_beds: beds,
        departments: [],
        staff: {
          total_staff: Math.round(beds * 1.8), // 默认比例
          by_title: { senior: 0, associate_senior: 0, intermediate: 0, junior: 0, intern: 0 },
          by_education: { phd: 0, master: 0, bachelor: 0, associate: 0, diploma: 0 },
          by_age: { under_30: 0, age_30_40: 0, age_40_50: 0, over_50: 0 },
          key_positions: {
            president: '',
            vice_president: [],
            head_nursing: '',
            chief_medical: '',
            head_party: '',
          },
        },
        annual_data: [
          {
            year: year,
            outpatient_visits: outpatientVisits,
            inpatient_discharges: discharges,
            average_losing_days: 8,
            bed_utilization_rate: 0.9,
            surgery_count: Math.round(discharges * 0.15),
            emergency_visits: Math.round(outpatientVisits * 0.1),
            average_cost_per_discharge: 10000,
            drug_cost_ratio: 0.3,
            examination_cost_ratio: 0.25,
            crown_cost_ratio: 0.1,
            average_cost_per_outpatient: 200,
          },
        ],
        equipment: [],
        qualification: {
          license_number: '',
          license_expired: '',
          hospital_level: hospitalLevel,
          hospital_category: '综合',
          accreditation_date: '',
          accreditation_expired: '',
          insurance_designated: true,
          emergency_answer_level: '',
          teaching_hospital: false,
          residency_training: false,
          research_projects: 0,
        },
        tags: [],
      };

      const parseTime = Date.now() - startTime;
      return this.createSuccess(hospitalData, parseTime, 1, 15);
    } catch (error) {
      return this.createError(`文本解析失败: ${(error as Error).message}`);
    }
  }

  private parseLevel(level: string): HospitalInfo['level'] {
    if (level.includes('三级')) return '三级';
    if (level.includes('二级')) return '二级';
    if (level.includes('一级')) return '一级';
    return '三级';
  }
}

/**
 * 医院信息解析器主类
 */
export class HospitalParser {
  private jsonParser: JsonHospitalParser;
  private excelParser: ExcelHospitalParser;
  private textParser: TextHospitalParser;
  private logger: (message: string) => void;

  constructor(logger?: (message: string) => void) {
    this.jsonParser = new JsonHospitalParser();
    this.excelParser = new ExcelHospitalParser();
    this.textParser = new TextHospitalParser();
    this.logger = logger || console.log;
  }

  /**
   * 主解析方法，自动检测格式
   */
  async parse(
    filePath: string,
    format?: 'json' | 'excel' | 'csv' | 'text',
  ): Promise<IParseResult> {
    const startTime = Date.now();
    this.logger(`开始解析医院信息文件: ${filePath}`);

    // 自动检测文件格式
    const detectedFormat = format || this.detectFormat(filePath);
    this.logger(`检测到文件格式: ${detectedFormat}`);

    let result: IParseResult;

    try {
      const content = fs.readFileSync(filePath);

      switch (detectedFormat) {
        case 'json':
          result = this.jsonParser.parse(content);
          break;
        case 'excel':
        case 'csv':
          result = await this.excelParser.parseAsync(content);
          break;
        case 'text':
          result = this.textParser.parse(content);
          break;
        default:
          result = {
            success: false,
            error: `不支持的文件格式: ${detectedFormat}`,
            metadata: { sourceFormat: detectedFormat },
          };
      }
    } catch (error) {
      result = {
        success: false,
        error: `解析失败: ${(error as Error).message}`,
      };
    }

    const totalTime = Date.now() - startTime;
    if (result.metadata) {
      result.metadata.parseTime = totalTime;
    }

    this.logger(
      `解析完成: ${result.success ? '成功' : '失败'}, 耗时: ${totalTime}ms`,
    );

    return result;
  }

  /**
   * 从对象解析医院信息（用于程序间调用）
   */
  parseObject(hospitalObj: Partial<HospitalInfo>): IParseResult {
    const startTime = Date.now();

    // 验证必需字段
    const requiredFields: (keyof HospitalInfo)[] = [
      'hospital_name',
      'level',
      'departments',
      'staff',
      'annual_data',
    ];

    for (const field of requiredFields) {
      if (!hospitalObj[field]) {
        return {
          success: false,
          error: `缺少必需字段: ${field}`,
          metadata: { sourceFormat: 'object', parseTime: Date.now() - startTime },
        };
      }
    }

    // 创建完整对象
    const hospitalData: HospitalInfo = {
      hospital_id: hospitalObj.hospital_id || 'AUTO_GENERATED',
      hospital_name: hospitalObj.hospital_name!,
      hospital_type: hospitalObj.hospital_type || 'public',
      level: hospitalObj.level as '三级' | '二级' | '一级',
      category: hospitalObj.category || '综合',
      province: hospitalObj.province || '',
      city: hospitalObj.city || '',
      district: hospitalObj.district || '',
      address: hospitalObj.address || '',
      phone: hospitalObj.phone || '',
      website: hospitalObj.website || '',
      email: hospitalObj.email || '',
      established_date: hospitalObj.established_date || '1900-01-01',
      legal_representative: hospitalObj.legal_representative || '',
      president: hospitalObj.president || '',
      total_land_area: hospitalObj.total_land_area || 0,
      total_building_area: hospitalObj.total_building_area || 0,
      beds: hospitalObj.beds || 0,
      design_beds: hospitalObj.design_beds || 0,
      departments: Array.isArray(hospitalObj.departments) ? hospitalObj.departments : [],
      staff: hospitalObj.staff as StaffStructure,
      annual_data: Array.isArray(hospitalObj.annual_data) ? hospitalObj.annual_data : [],
      equipment: Array.isArray(hospitalObj.equipment) ? hospitalObj.equipment : [],
      qualification: hospitalObj.qualification as HospitalQualification,
      tags: hospitalObj.tags || [],
    };

    // 验证数据
    const validationErrors = this.jsonParser.validateHospitalData(hospitalData);
    if (validationErrors.length > 0) {
      return {
        success: false,
        error: `数据验证失败: ${validationErrors.join('; ')}`,
        metadata: { sourceFormat: 'object', parseTime: Date.now() - startTime },
      };
    }

    const parseTime = Date.now() - startTime;
    return {
      success: true,
      data: hospitalData,
      metadata: {
        sourceFormat: 'object',
        parseTime,
        fields: Object.keys(hospitalData).length,
      },
    };
  }

  /**
   * 检测文件格式
   */
  private detectFormat(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();

    switch (ext) {
      case '.json':
        return 'json';
      case '.xlsx':
      case '.xls':
      case '.csv':
        return 'excel';
      case '.txt':
      case '.md':
      case '.doc':
      case '.docx':
        return 'text';
      default:
        return 'unknown';
    }
  }

  /**
   * 验证医院数据
   */
  validate(data: HospitalInfo): boolean {
    return this.jsonParser.validateHospitalData(data).length === 0;
  }

  /**
   * 获取医院统计信息
   */
  getStatistics(data: HospitalInfo): {
    totalDepartments: number;
    totalStaff: number;
    totalBeds: number;
    yearsOfData: number;
    equipmentCount: number;
    topDepartmentsBySize: { name: string; size: number }[];
  } {
    const departments = data.departments || [];
    const staff = data.staff || {
      total_staff: 0,
      by_title: { senior: 0, associate_senior: 0, intermediate: 0, junior: 0, intern: 0 },
      by_education: { phd: 0, master: 0, bachelor: 0, associate: 0, diploma: 0 },
      by_age: { under_30: 0, age_30_40: 0, age_40_50: 0, over_50: 0 },
      key_positions: { president: '', vice_president: [], head_nursing: '', chief_medical: '', head_party: '' },
    };

    // 按人员数量排序科室
    const sortedDepartments = [...departments]
      .map(d => ({ name: d.department_name, size: d.staff_count || 0 }))
      .sort((a, b) => b.size - a.size)
      .slice(0, 5);

    return {
      totalDepartments: departments.length,
      totalStaff: staff.total_staff,
      totalBeds: data.beds,
      yearsOfData: data.annual_data.length,
      equipmentCount: (data.equipment || []).length,
      topDepartmentsBySize: sortedDepartments,
    };
  }

  /**
   * 计算医院评级得分
   */
  calculateScore(data: HospitalInfo): {
    overall: number;
    scale: number;
    staffing: number;
    dataCompleteness: number;
    trends: number;
  } {
    const scaleScore = this.calculateScaleScore(data);
    const staffingScore = this.calculateStaffingScore(data);
    const completenessScore = this.calculateCompletenessScore(data);
    const trendsScore = this.calculateTrendsScore(data);

    const overall =
      (scaleScore + staffingScore + completenessScore + trendsScore) / 4;

    return {
      overall: Math.round(overall * 100),
      scale: Math.round(scaleScore * 100),
      staffing: Math.round(staffingScore * 100),
      dataCompleteness: Math.round(completenessScore * 100),
      trends: Math.round(trendsScore * 100),
    };
  }

  // 规模评分（床位、人员、业务量）
  private calculateScaleScore(data: HospitalInfo): number {
    const beds = data.beds || 0;
    const annualData = data.annual_data || [];

    let score = 0;

    // 床位评分（最大50分）
    if (beds >= 1000) score += 50;
    else if (beds >= 500) score += 40;
    else if (beds >= 200) score += 30;
    else if (beds >= 100) score += 20;
    else score += 10;

    // 业务量评分（最大50分）
    if (annualData.length > 0) {
      const latest = annualData[annualData.length - 1];
      const outpatient = latest.outpatient_visits || 0;
      const inpatient = latest.inpatient_discharges || 0;

      let volumeScore = 0;
      if (outpatient >= 500000) volumeScore += 30;
      else if (outpatient >= 200000) volumeScore += 20;
      else if (outpatient >= 50000) volumeScore += 10;

      if (inpatient >= 50000) volumeScore += 20;
      else if (inpatient >= 20000) volumeScore += 15;
      else if (inpatient >= 5000) volumeScore += 10;

      score += volumeScore;
    }

    return Math.min(score, 100) / 100;
  }

  // 人员评分
  private calculateStaffingScore(data: HospitalInfo): number {
    const staff = data.staff;
    const beds = data.beds || 1;

    if (!staff || staff.total_staff === 0) return 0;

    // 人员/床位比（理想为 1.5:1 ~ 2:1）
    const ratio = staff.total_staff / beds;
    let score = 0;

    if (ratio >= 1.5 && ratio <= 2.0) score = 100;
    else if (ratio >= 1.2 && ratio < 1.5) score = 70;
    else if (ratio >= 2.0 && ratio <= 2.5) score = 80;
    else if (ratio < 1.2) score = 50;
    else score = 60;

    return score / 100;
  }

  // 数据完整性评分
  private calculateCompletenessScore(data: HospitalInfo): number {
    const fields = [
      data.departments?.length,
      data.staff?.total_staff,
      data.annual_data?.length,
      data.equipment?.length,
      data.qualification?.license_number,
    ];

    const filled = fields.filter(f => !!f).length;
    const total = fields.length;

    return (filled / total) * 0.8 + 0.2; // 至少20分
  }

  // 趋势评分
  private calculateTrendsScore(data: HospitalInfo): number {
    const annualData = data.annual_data || [];

    if (annualData.length < 2) return 0.5; // 一年数据，中等评分

    // 检查趋势
    let score = 100;
    let prevOutpatient = annualData[0].outpatient_visits;
    let prevDischarge = annualData[0].inpatient_discharges;

    for (let i = 1; i < annualData.length; i++) {
      const current = annualData[i];
      if (current.outpatient_visits < prevOutpatient * 0.8) score -= 10; // 业务量下降
      if (current.inpatient_discharges < prevDischarge * 0.8) score -= 10;
      if (current.drug_cost_ratio > 0.35) score -= 5; // 药占比过高
      if (current.average_losing_days > 15) score -= 5; // 平均住院日过长

      prevOutpatient = current.outpatient_visits;
      prevDischarge = current.inpatient_discharges;
    }

    return (Math.max(score, 0) / 100);
  }
}

// 导出默认实例
export const hospitalParser = new HospitalParser();
