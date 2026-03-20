/**
 * 医院信息录入组件
 * Hospital Information Form Component
 *
 * 用于录入医院基本信息、科室设置、人员构成、业务数据等
 */

import React, { useState, useCallback } from 'react';

// ============================================
// 类型定义
// ============================================

// 科室信息
export interface Department {
  id: string;
  name: string;
  type: '临床' | '医技' | '辅助' | '管理';
  bedCount: number;
  staffCount: number;
  seniorStaffCount: number;
}

// 年度数据
export interface AnnualData {
  year: number;
  outpatients: number;
  inpatients: number;
  surgeries: number;
  averageStay: number;
  bedUtilization: number;
  drugRatio: number;
  avgCost: number;
}

// 医院信息表单数据
export interface HospitalFormValues {
  hospitalName: string;
  hospitalLevel: '三级' | '二级';
  hospitalCategory: string;
  establishedDate: string;
  address: string;
  bedCount: number;
  staffCount: number;
  departments: Department[];
  annualData: AnnualData[];
}

// ============================================
// 初始数据
// ============================================

const initialDepartment: Department = {
  id: Date.now().toString(),
  name: '',
  type: '临床',
  bedCount: 0,
  staffCount: 0,
  seniorStaffCount: 0
};

const initialAnnualData: AnnualData = {
  year: new Date().getFullYear(),
  outpatients: 0,
  inpatients: 0,
  surgeries: 0,
  averageStay: 0,
  bedUtilization: 0,
  drugRatio: 0,
  avgCost: 0
};

// ============================================
// 子组件：科室列表项
// ============================================

interface DepartmentRowProps {
  department: Department;
  index: number;
  onChange: (index: number, dept: Department) => void;
  onDelete: (index: number) => void;
}

const DepartmentRow: React.FC<DepartmentRowProps> = ({ department, index, onChange, onDelete }) => {
  const handleChange = (field: keyof Department, value: string | number) => {
    onChange(index, { ...department, [field]: value });
  };

  return (
    <div className="department-row">
      <div className="form-row">
        <div className="form-group">
          <label>科室名称</label>
          <input
            type="text"
            value={department.name}
            placeholder="例如：内科、外科"
            onChange={(e) => handleChange('name', e.target.value)}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label>科室类型</label>
          <select
            value={department.type}
            onChange={(e) => handleChange('type', e.target.value as Department['type'])}
            className="form-input"
          >
            <option value="临床">临床</option>
            <option value="医技">医技</option>
            <option value="辅助">辅助</option>
            <option value="管理">管理</option>
          </select>
        </div>
      </div>
      <div className="form-row form-row-3">
        <div className="form-group">
          <label>bed_count">床位数</label>
          <input
            type="number"
            min="0"
            value={department.bedCount}
            onChange={(e) => handleChange('bedCount', parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label>staff_count">员工数</label>
          <input
            type="number"
            min="0"
            value={department.staffCount}
            onChange={(e) => handleChange('staffCount', parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label>高级职称数</label>
          <input
            type="number"
            min="0"
            value={department.seniorStaffCount}
            onChange={(e) => handleChange('seniorStaffCount', parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
      </div>
      <div className="form-actions">
        <button type="button" onClick={() => onDelete(index)} className="btn-delete">
          删除
        </button>
      </div>
    </div>
  );
};

// ============================================
// 子组件：年度数据行
// ============================================

interface AnnualDataRowProps {
  data: AnnualData;
  index: number;
  onChange: (index: number, data: AnnualData) => void;
  onDelete: (index: number) => void;
}

const AnnualDataRow: React.FC<AnnualDataRowProps> = ({ data, index, onChange, onDelete }) => {
  const handleChange = (field: keyof AnnualData, value: number) => {
    onChange(index, { ...data, [field]: value });
  };

  return (
    <div className="annual-data-row">
      <div className="form-row form-row-2">
        <div className="form-group">
          <label>年份</label>
          <input
            type="number"
            min="1900"
            max="2100"
            value={data.year}
            onChange={(e) => handleChange('year', parseInt(e.target.value) || new Date().getFullYear())}
            className="form-input"
          />
        </div>
      </div>
      <div className="form-row form-row-3">
        <div className="form-group">
          <label>outpatients">门诊量</label>
          <input
            type="number"
            min="0"
            value={data.outpatients}
            onChange={(e) => handleChange('outpatients', parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label>inpatients">出院人数</label>
          <input
            type="number"
            min="0"
            value={data.inpatients}
            onChange={(e) => handleChange('inpatients', parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label>surgeries">手术台次</label>
          <input
            type="number"
            min="0"
            value={data.surgeries}
            onChange={(e) => handleChange('surgeries', parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
      </div>
      <div className="form-row form-row-3">
        <div className="form-group">
          <label>average_stay">平均住院日</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={data.averageStay}
            onChange={(e) => handleChange('averageStay', parseFloat(e.target.value) || 0)}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label>bed_utilization">床位使用率</label>
          <input
            type="number"
            min="0"
            max="1"
            step="0.01"
            value={data.bedUtilization}
            onChange={(e) => handleChange('bedUtilization', parseFloat(e.target.value) || 0)}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label>drug_ratio">药占比</label>
          <input
            type="number"
            min="0"
            max="1"
            step="0.01"
            value={data.drugRatio}
            onChange={(e) => handleChange('drugRatio', parseFloat(e.target.value) || 0)}
            className="form-input"
          />
        </div>
      </div>
      <div className="form-row form-row-1">
        <div className="form-group">
          <label>avg_cost">次均费用</label>
          <input
            type="number"
            min="0"
            value={data.avgCost}
            onChange={(e) => handleChange('avgCost', parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
      </div>
      <div className="form-actions">
        <button type="button" onClick={() => onDelete(index)} className="btn-delete">
          删除
        </button>
      </div>
    </div>
  );
};

// ============================================
// 主组件：医院信息录入表单
// ============================================

export interface HospitalFormProps {
  onSubmit: (values: HospitalFormValues) => void;
  onCancel?: () => void;
  defaultValue?: HospitalFormValues;
  isEditing?: boolean;
}

const HospitalForm: React.FC<HospitalFormProps> = ({
  onSubmit,
  onCancel,
  defaultValue,
  isEditing = false
}) => {
  const [formValues, setFormValues] = useState<HospitalFormValues>(
    defaultValue || {
      hospitalName: '',
      hospitalLevel: '三级',
      hospitalCategory: '综合医院',
      establishedDate: '',
      address: '',
      bedCount: 0,
      staffCount: 0,
      departments: [],
      annualData: [initialAnnualData]
    }
  );

  // 表单字段变更处理
  const handleFieldChange = useCallback((field: keyof HospitalFormValues, value: any) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
  }, []);

  // 科室列表管理
  const handleAddDepartment = useCallback(() => {
    setFormValues((prev) => ({
      ...prev,
      departments: [...prev.departments, { ...initialDepartment, id: Date.now().toString() }]
    }));
  }, []);

  const handleUpdateDepartment = useCallback((index: number, department: Department) => {
    setFormValues((prev) => {
      const newDepartments = [...prev.departments];
      newDepartments[index] = department;
      return { ...prev, departments: newDepartments };
    });
  }, []);

  const handleDeleteDepartment = useCallback((index: number) => {
    setFormValues((prev) => ({
      ...prev,
      departments: prev.departments.filter((_, i) => i !== index)
    }));
  }, []);

  // 年度数据管理
  const handleAddAnnualData = useCallback(() => {
    setFormValues((prev) => ({
      ...prev,
      annualData: [...prev.annualData, { ...initialAnnualData, year: new Date().getFullYear() }]
    }));
  }, []);

  const handleUpdateAnnualData = useCallback((index: number, data: AnnualData) => {
    setFormValues((prev) => {
      const newData = [...prev.annualData];
      newData[index] = data;
      return { ...prev, annualData: newData };
    });
  }, []);

  const handleDeleteAnnualData = useCallback((index: number) => {
    setFormValues((prev) => ({
      ...prev,
      annualData: prev.annualData.filter((_, i) => i !== index)
    }));
  }, []);

  // 表单验证
  const validate = useCallback((): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];

    if (!formValues.hospitalName.trim()) {
      errors.push('医院名称为必填项');
    }

    if (formValues.bedCount <= 0) {
      errors.push('床位数必须大于0');
    }

    if (formValues.staffCount <= 0) {
      errors.push('员工数必须大于0');
    }

    if (formValues.departments.length === 0) {
      errors.push('请至少添加一个科室');
    }

    // 验证年份数据
    const validYears = formValues.annualData.map(d => d.year);
    const uniqueYears = new Set(validYears);
    if (uniqueYears.size < validYears.length) {
      errors.push('年份不能重复');
    }

    return { valid: errors.length === 0, errors };
  }, [formValues]);

  // 提交处理
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { valid, errors } = validate();

    if (!valid) {
      alert(`表单验证失败：\n${errors.join('\n')}`);
      return;
    }

    onSubmit(formValues);
  };

  // 测试数据加载
  const loadTestData = () => {
    setFormValues({
      hospitalName: '示例三级医院',
      hospitalLevel: '三级',
      hospitalCategory: '综合医院',
      establishedDate: '2010-01-01',
      address: '示例地址 123号',
      bedCount: 1500,
      staffCount: 2500,
      departments: [
        { id: '1', name: '内科', type: '临床', bedCount: 500, staffCount: 300, seniorStaffCount: 50 },
        { id: '2', name: '外科', type: '临床', bedCount: 400, staffCount: 280, seniorStaffCount: 45 },
        { id: '3', name: '医技科', type: '医技', bedCount: 0, staffCount: 150, seniorStaffCount: 30 },
        { id: '4', name: '护理部', type: '护理', bedCount: 0, staffCount: 600, seniorStaffCount: 80 },
      ],
      annualData: [
        {
          year: 2025,
          outpatients: 800000,
          inpatients: 50000,
          surgeries: 15000,
          averageStay: 8.5,
          bedUtilization: 0.85,
          drugRatio: 0.30,
          avgCost: 15000
        }
      ]
    });
  };

  return (
    <form className="hospital-form" onSubmit={handleSubmit}>
      {/* 基本信息 */}
      <section className="form-section">
        <h3 className="section-title">一、医院基本信息</h3>

        <div className="form-row form-row-2">
          <div className="form-group">
            <label htmlFor="hospitalName">医院名称 *</label>
            <input
              id="hospitalName"
              type="text"
              value={formValues.hospitalName}
              onChange={(e) => handleFieldChange('hospitalName', e.target.value)}
              placeholder="请输入医院全称"
              className="form-input"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="hospitalLevel">医院等级 *</label>
            <select
              id="hospitalLevel"
              value={formValues.hospitalLevel}
              onChange={(e) => handleFieldChange('hospitalLevel', e.target.value)}
              className="form-input"
            >
              <option value="三级">三级医院</option>
              <option value="二级">二级医院</option>
            </select>
          </div>
        </div>

        <div className="form-row form-row-3">
          <div className="form-group">
            <label htmlFor="hospitalCategory">医院类别</label>
            <select
              id="hospitalCategory"
              value={formValues.hospitalCategory}
              onChange={(e) => handleFieldChange('hospitalCategory', e.target.value)}
              className="form-input"
            >
              <option value="综合医院">综合医院</option>
              <option value="专科医院">专科医院</option>
              <option value="中医医院">中医医院</option>
              <option value="中西医结合医院">中西医结合医院</option>
              <option value="民族医院">民族医院</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="establishedDate">成立日期</label>
            <input
              id="establishedDate"
              type="date"
              value={formValues.establishedDate}
              onChange={(e) => handleFieldChange('establishedDate', e.target.value)}
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="address">地址</label>
            <input
              id="address"
              type="text"
              value={formValues.address}
              onChange={(e) => handleFieldChange('address', e.target.value)}
              placeholder="请输入医院地址"
              className="form-input"
            />
          </div>
        </div>

        <div className="form-row form-row-2">
          <div className="form-group">
            <label htmlFor="bedCount">开放床位数 * (张)</label>
            <input
              id="bedCount"
              type="number"
              min="1"
              value={formValues.bedCount}
              onChange={(e) => handleFieldChange('bedCount', parseInt(e.target.value) || 0)}
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="staffCount">员工总数 * (人)</label>
            <input
              id="staffCount"
              type="number"
              min="1"
              value={formValues.staffCount}
              onChange={(e) => handleFieldChange('staffCount', parseInt(e.target.value) || 0)}
              className="form-input"
            />
          </div>
        </div>
      </section>

      {/* 科室设置 */}
      <section className="form-section">
        <div className="section-header">
          <h3 className="section-title">二、科室设置</h3>
          <button type="button" onClick={handleAddDepartment} className="btn-add">
            + 添加科室
          </button>
        </div>

        {formValues.departments.length > 0 ? (
          <div className="departments-list">
            {formValues.departments.map((dept, index) => (
              <DepartmentRow
                key={dept.id}
                department={dept}
                index={index}
                onChange={handleUpdateDepartment}
                onDelete={handleDeleteDepartment}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>暂无科室信息，点击"添加科室"按钮添加</p>
          </div>
        )}
      </section>

      {/* 近三年数据 */}
      <section className="form-section">
        <div className="section-header">
          <h3 className="section-title">三、近三年业务数据</h3>
          <button type="button" onClick={handleAddAnnualData} className="btn-add">
            + 添加年度数据
          </button>
        </div>

        {formValues.annualData.length > 0 ? (
          <div className="annual-data-list">
            {formValues.annualData.map((data, index) => (
              <AnnualDataRow
                key={index}
                data={data}
                index={index}
                onChange={handleUpdateAnnualData}
                onDelete={handleDeleteAnnualData}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>暂无年度数据，点击"添加年度数据"按钮添加</p>
          </div>
        )}
      </section>

      {/* 操作按钮 */}
      <div className="form-actions">
        <button type="button" onClick={loadTestData} className="btn-secondary">
          测试数据
        </button>
        <button type="submit" className="btn-primary">
          {isEditing ? '更新信息' : '提交信息'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-cancel">
            取消
          </button>
        )}
      </div>
    </form>
  );
};

// ============================================
// 导出默认组件
// ============================================

export default HospitalForm;
