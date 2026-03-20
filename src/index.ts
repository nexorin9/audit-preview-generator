#!/usr/bin/env node
/**
 * 飞行检查预告生成器 - Audit Preview Generator
 *
 * 主入口文件
 */

import { PreviewGenerator, loadStandardDatabase, loadHospitalInfo, loadMaterialTemplates, loadProblemHistory } from './generator/preview-generator';

// 医院信息类型定义（用于示例）
interface HospitalInfo {
  hospital_name: string;
  hospital_level: string;
  hospital_category: string;
  established_date: string;
  address: string;
  bed_count: number;
  staff_count: number;
  departments: {
    dept_id: string;
    dept_name: string;
    dept_type: string;
    bed_count: number;
    staff_count: number;
    senior_staff_count: number;
  }[];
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

/**
 * 示例：如何使用检查预告生成器
 */
async function exampleUsage() {
  console.log('=== 飞行检查预告生成器示例 ===\n');

  try {
    // 1. 加载评审标准
    console.log('正在加载三级医院评审标准...');
    const standard = loadStandardDatabase('./data/standard-三级医院.json');
    console.log(`已加载 ${standard.total_chapters} 个章节`);

    // 2. 加载材料模板
    console.log('正在加载材料模板...');
    const materials = loadMaterialTemplates('./data/material-template.json');
    console.log(`已加载 ${materials.length} 个材料模板`);

    // 3. 加载问题历史
    console.log('正在加载问题历史数据库...');
    const problems = loadProblemHistory('./data/problem-history.json');
    console.log(`已加载 ${problems.length} 个问题类型`);

    // 4. 创建示例医院信息
    const hospitalInfo: HospitalInfo = {
      hospital_name: '示例三级医院',
      hospital_level: '三级',
      hospital_category: '综合医院',
      established_date: '2010-01-01',
      address: '示例地址 123号',
      bed_count: 1500,
      staff_count: 2500,
      departments: [
        { dept_id: 'DEPT001', dept_name: '内科', dept_type: '临床', bed_count: 500, staff_count: 300, senior_staff_count: 50 },
        { dept_id: 'DEPT002', dept_name: '外科', dept_type: '临床', bed_count: 400, staff_count: 280, senior_staff_count: 45 },
        { dept_id: 'DEPT003', dept_name: '医技科', dept_type: '医技', bed_count: 0, staff_count: 150, senior_staff_count: 30 },
        { dept_id: 'DEPT004', dept_name: '护理部', dept_type: '护理', bed_count: 0, staff_count: 600, senior_staff_count: 80 },
      ],
      annual_data: [
        {
          year: 2025,
          outpatients: 800000,
          inpatients: 50000,
          surgeries: 15000,
          average_stay: 8.5,
          bed_utilization: 0.85,
          drug_ratio: 0.30,
          avg_cost: 15000
        }
      ]
    };

    // 5. 创建生成器实例
    console.log('\n正在创建检查预告生成器...');
    const generator = new PreviewGenerator({
      hospitalInfo,
      standard,
      materialTemplates: materials,
      problemHistory: problems
    });

    // 6. 生成报告
    console.log('正在生成检查预告报告...');
    const result = generator.generate();

    // 7. 导出结果
    console.log('\n正在导出报告...');
    generator.exportToJson('./output/preview-result.json');
    generator.exportToHtml('./output/preview-report.html');

    // 8. 显示摘要
    console.log('\n=== 检查预告报告摘要 ===');
    console.log(`报告编号: ${result.header.report_id}`);
    console.log(`医院名称: ${result.header.hospital_name}`);
    console.log(`医院等级: ${result.header.hospital_level}`);
    console.log(`评审重点条款数: ${result.review_focus.high_priority_clauses.length}`);
    console.log(`风险预警: ${result.review_focus.risk_alerts.risk_count}个（${result.review_focus.risk_alerts.risk_level}风险）`);
    console.log(`预测通过率: ${result.prediction.pass_probability}%`);
    console.log(`评估: ${result.prediction.assessment.evaluation}`);
    console.log(`改进建议数: ${result.recommendations.length}`);

    console.log('\n报告已导出到 output/ 目录');
    console.log('  - JSON: output/preview-result.json');
    console.log('  - HTML: output/preview-report.html');

  } catch (error) {
    console.error('错误:', error);
    process.exit(1);
  }
}

// 仅在直接运行此文件时执行示例
if (require.main === module) {
  exampleUsage();
}

// 导出主要组件
export {
  PreviewGenerator,
  loadStandardDatabase,
  loadHospitalInfo,
  loadMaterialTemplates,
  loadProblemHistory
};
