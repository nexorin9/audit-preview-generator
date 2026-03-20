#!/usr/bin/env node
/**
 * 飞行检查预告生成器 - CLI 命令行工具
 * Audit Flight Check Preview Generator - CLI
 *
 * 命令行工具，支持 generate、preview、predict 等命令
 * 优化版本：支持交互式问题、进度条、配置文件、 better error handling
 */

import { program } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { PreviewGenerator, loadStandardDatabase, loadHospitalInfo, loadMaterialTemplates, loadProblemHistory } from '../generator/preview-generator';

// 扩展的医院信息类型（支持可选字段）
interface ExtendedHospitalInfo {
  hospital_name: string;
  hospital_level: '三级' | '二级';
  hospital_category?: string;
  established_date?: string;
  address?: string;
  bed_count: number;
  staff_count: number;
  departments?: Array<{
    dept_id: string;
    dept_name: string;
    dept_type: string;
    bed_count: number;
    staff_count: number;
    senior_staff_count: number;
  }>;
  annual_data?: Array<{
    year: number;
    outpatients: number;
    inpatients: number;
    surgeries: number;
    average_stay: number;
    bed_utilization: number;
    drug_ratio: number;
    avg_cost: number;
  }>;
}

// 类型断言函数，将 ExtendedHospitalInfo 转换为 HospitalInfo
function toHospitalInfo(info: ExtendedHospitalInfo): any {
  return {
    hospital_name: info.hospital_name,
    hospital_level: info.hospital_level,
    hospital_category: info.hospital_category || '综合医院',
    established_date: info.established_date || '2010-01-01',
    address: info.address || '未知地址',
    bed_count: info.bed_count,
    staff_count: info.staff_count,
    departments: info.departments || [],
    annual_data: info.annual_data || []
  };
}

/**
 * 显示欢迎信息
 */
function showWelcome() {
  console.log('\n=== 飞行检查预告生成器 ===');
  console.log('Audit Flight Check Preview Generator\n');
}

/**
 * 显示错误信息
 */
function showError(message: string) {
  console.error(`\n错误: ${message}\n`);
}

/**
 * 进度条显示
 */
interface ProgressBarOptions {
  total: number;
  width?: number;
  symbol?: string;
  incompleteSymbol?: string;
}

class ProgressBar {
  private current: number = 0;
  private readonly total: number;
  private readonly width: number;
  private readonly symbol: string;
  private readonly incompleteSymbol: string;

  constructor(options: ProgressBarOptions) {
    this.total = options.total;
    this.width = options.width || 40;
    this.symbol = options.symbol || '█';
    this.incompleteSymbol = options.incompleteSymbol || '░';
  }

  public update(current: number, message?: string): void {
    this.current = current;
    const progress = Math.min(1, this.current / this.total);
    const filled = Math.round(this.width * progress);
    const bar = this.symbol.repeat(filled) + this.incompleteSymbol.repeat(this.width - filled);
    const percent = Math.round(progress * 100);

    if (message) {
      console.log(`\n${message}`);
    }
    process.stdout.write(`\r[${bar}] ${percent}% (${this.current}/${this.total})`);
  }

  public complete(message?: string): void {
    this.update(this.total, message);
    console.log();
  }

  public static createTotal(total: number, options?: ProgressBarOptions) {
    return new ProgressBar({ total, ...options });
  }
}

/**
 * 显示加载信息（简化版，用于兼容）
 */
function showLoading(message: string) {
  process.stdout.write(`正在${message}...`);
}

/**
 * 显示完成信息（简化版，用于兼容）
 */
function showDone() {
  console.log('完成');
}

/**
 * 显示交互式选择Prompt
 */
function promptChoice(question: string, choices: { label: string; value: any }[]): Promise<any> {
  const readline = require('readline');

  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    console.log(`\n${question}`);
    choices.forEach((choice, index) => {
      console.log(`  ${index + 1}. ${choice.label}`);
    });

    rl.question('请选择 (输入序号): ', (answer: string) => {
      const index = parseInt(answer, 10) - 1;
      rl.close();

      if (index >= 0 && index < choices.length) {
        resolve(choices[index].value);
      } else {
        console.log('无效选择，请重新输入');
        resolve(promptChoice(question, choices));
      }
    });
  });
}

/**
 * 显示交互式输入Prompt
 */
function promptInput(question: string, defaultValue?: string, validator?: (value: string) => boolean): Promise<string> {
  const readline = require('readline');

  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    const promptText = defaultValue ? `${question} (默认: ${defaultValue}): ` : `${question}: `;

    rl.question(promptText, (answer: string) => {
      const value = answer.trim() || defaultValue || '';
      rl.close();

      if (value && validator && !validator(value)) {
        console.log('输入无效，请重新输入');
        resolve(promptInput(question, defaultValue, validator));
      } else {
        resolve(value);
      }
    });
  });
}

/**
 * 显示警告信息
 */
function showWarning(message: string) {
  console.log(`\n⚠️  警告: ${message}\n`);
}

/**
 * 显示成功信息
 */
function showSuccess(message: string) {
  console.log(`\n✅ 成功: ${message}\n`);
}

/**
 * 显示调试信息（仅在调试模式下）
 */
function showDebug(message: string) {
  if (process.env.DEBUG === 'true') {
    console.log(`\n🔍 调试: ${message}\n`);
  }
}

/**
 * 配置文件类型
 */
interface AuditPreviewConfig {
  standardPath?: string;
  materialsPath?: string;
  problemsPath?: string;
  outputPath?: string;
  hospitalLevel?: '三级' | '二级';
  autoSelectStandard?: boolean;
}

const DEFAULT_CONFIG: AuditPreviewConfig = {
  standardPath: './data/standard-三级医院.json',
  materialsPath: './data/material-template.json',
  problemsPath: './data/problem-history.json',
  outputPath: './output',
  hospitalLevel: '三级',
  autoSelectStandard: true
};

/**
 * 加载配置文件
 */
function loadConfig(): AuditPreviewConfig {
  const homeDir = os.homedir();
  const configPaths = [
    path.join(process.cwd(), '.audit-previewrc'),
    path.join(process.cwd(), '.audit-previewrc.json'),
    path.join(homeDir, '.audit-previewrc'),
    path.join(homeDir, '.audit-previewrc.json')
  ];

  for (const configPath of configPaths) {
    try {
      if (fs.existsSync(configPath)) {
        const content = fs.readFileSync(configPath, 'utf8');
        const config = JSON.parse(content);
        showDebug(`配置文件已加载: ${configPath}`);
        return { ...DEFAULT_CONFIG, ...config };
      }
    } catch (error) {
      showDebug(`加载配置文件失败 ${configPath}: ${error}`);
    }
  }

  return DEFAULT_CONFIG;
}

/**
 * 保存配置文件
 */
function saveConfig(config: AuditPreviewConfig): void {
  const homeDir = os.homedir();
  const configPath = path.join(homeDir, '.audit-previewrc');

  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
    showSuccess(`配置已保存到 ${configPath}`);
  } catch (error) {
    showWarning(`无法保存配置文件: ${error}`);
  }
}

/**
 * 创建生成器实例（带进度条）
 */
async function createGenerator(
  hospitalInfoPath: string,
  standardPath: string,
  materialsPath: string,
  problemsPath: string
): Promise<PreviewGenerator> {
  console.log('\n=== 数据加载阶段 ===');

  // 创建总进度条（4步）
  const progressBar = new ProgressBar({ total: 4, width: 30, symbol: '█', incompleteSymbol: '░' });

  try {
    // 步骤1：加载医院信息
    progressBar.update(1, '正在加载医院信息...');
    const hospitalInfo = toHospitalInfo(loadHospitalInfo(hospitalInfoPath) as ExtendedHospitalInfo);

    // 步骤2：加载评审标准
    progressBar.update(2, '正在加载评审标准...');
    const standard = loadStandardDatabase(standardPath);

    // 步骤3：加载材料模板
    progressBar.update(3, '正在加载材料模板...');
    const materials = loadMaterialTemplates(materialsPath);

    // 步骤4：加载问题历史
    progressBar.update(4, '正在加载问题历史...');
    const problems = loadProblemHistory(problemsPath);

    progressBar.complete('数据加载完成');
    console.log('');

    return new PreviewGenerator({
      hospitalInfo,
      standard,
      materialTemplates: materials,
      problemHistory: problems
    });
  } catch (error: any) {
    progressBar.complete('数据加载失败');
    throw error;
  }
}

/**
 * 交互式获取医院信息
 */
async function interactiveHospitalInfo(config: AuditPreviewConfig): Promise<ExtendedHospitalInfo> {
  console.log('\n=== 交互式医院信息录入 ===\n');

  // 1. 选择医院等级
  const level = await promptChoice(
    '请选择医院等级',
    [
      { label: '三级医院', value: '三级' },
      { label: '二级医院', value: '二级' }
    ]
  );

  // 2. 输入医院名称
  const name = await promptInput('请输入医院名称', 'XX市第一人民医院');

  // 3. 输入医院类别
  const category = await promptInput('请输入医院类别（如：综合医院、专科医院等）', '综合医院');

  // 4. 输入床位数
  const bedCount = await promptInput(
    '请输入床位数（张）',
    '1000',
    (value) => !isNaN(parseInt(value)) && parseInt(value) > 0
  );

  // 5. 输入员工数
  const staffCount = await promptInput(
    '请输入员工数（人）',
    '1500',
    (value) => !isNaN(parseInt(value)) && parseInt(value) > 0
  );

  // 6. 选择是否配置详细科室信息
  const hasDepartments = await promptChoice(
    '是否配置详细科室信息？（不配置将使用默认数据）',
    [
      { label: '是，配置详细科室', value: true },
      { label: '否，使用默认科室配置', value: false }
    ]
  );

  let departments: ExtendedHospitalInfo['departments'] = [];
  if (hasDepartments) {
    console.log('\n--- 科室信息配置 ---\n');
    const deptCount = await promptInput(
      '请输入科室数量',
      '10',
      (value) => !isNaN(parseInt(value)) && parseInt(value) > 0
    );

    for (let i = 0; i < parseInt(deptCount); i++) {
      console.log(`\n科室 ${i + 1}/${deptCount}:`);
      const deptName = await promptInput('科室名称', `科室${i + 1}`);
      const deptType = await promptChoice(
        '科室类型',
        [
          { label: '临床', value: '临床' },
          { label: '医技', value: '医技' },
          { label: '护理', value: '护理' },
          { label: '行政', value: '行政' }
        ]
      );

      const deptBedCount = await promptInput(
        '床位数',
        '50',
        (value) => !isNaN(parseInt(value)) && parseInt(value) >= 0
      );

      const deptStaffCount = await promptInput(
        '员工数',
        '20',
        (value) => !isNaN(parseInt(value)) && parseInt(value) > 0
      );

      const seniorCount = await promptInput(
        '高级职称人数',
        '3',
        (value) => !isNaN(parseInt(value)) && parseInt(value) >= 0
      );

      departments.push({
        dept_id: `DEPT${String(i + 1).padStart(3, '0')}`,
        dept_name: deptName,
        dept_type: deptType,
        bed_count: parseInt(deptBedCount),
        staff_count: parseInt(deptStaffCount),
        senior_staff_count: parseInt(seniorCount)
      });
    }
  } else {
    // 使用默认科室配置
    departments = [
      { dept_id: 'DEPT001', dept_name: '内科', dept_type: '临床', bed_count: 300, staff_count: 150, senior_staff_count: 20 },
      { dept_id: 'DEPT002', dept_name: '外科', dept_type: '临床', bed_count: 250, staff_count: 130, senior_staff_count: 18 },
      { dept_id: 'DEPT003', dept_name: '医技科', dept_type: '医技', bed_count: 0, staff_count: 80, senior_staff_count: 10 },
      { dept_id: 'DEPT004', dept_name: '护理部', dept_type: '护理', bed_count: 0, staff_count: 300, senior_staff_count: 40 },
      { dept_id: 'DEPT005', dept_name: '行政后勤', dept_type: '行政', bed_count: 0, staff_count: 50, senior_staff_count: 5 }
    ];
  }

  // 7. 选择是否配置年度数据
  const hasAnnualData = await promptChoice(
    '\n是否配置年度业务数据？（不配置将使用默认数据）',
    [
      { label: '是，配置年度数据', value: true },
      { label: '否，使用默认年度数据', value: false }
    ]
  );

  let annualData: ExtendedHospitalInfo['annual_data'] = [];
  if (hasAnnualData) {
    console.log('\n--- 年度业务数据配置 ---\n');
    const year = await promptInput('报告年份', new Date().getFullYear().toString(), (value) => !isNaN(parseInt(value)));

    const outpatients = await promptInput(
      '年门诊量（人次）',
      '500000',
      (value) => !isNaN(parseInt(value)) && parseInt(value) >= 0
    );

    const inpatients = await promptInput(
      '年住院量（人次）',
      '30000',
      (value) => !isNaN(parseInt(value)) && parseInt(value) >= 0
    );

    const surgeries = await promptInput(
      '年手术量（人次）',
      '10000',
      (value) => !isNaN(parseInt(value)) && parseInt(value) >= 0
    );

    const avgStay = await promptInput(
      '平均住院日（天）',
      '8.5',
      (value) => !isNaN(parseFloat(value)) && parseFloat(value) > 0
    );

    const bedUtil = await promptInput(
      '床位使用率（0-1）',
      '0.85',
      (value) => !isNaN(parseFloat(value)) && parseFloat(value) >= 0 && parseFloat(value) <= 1
    );

    const drugRatio = await promptInput(
      '药占比（0-1）',
      '0.30',
      (value) => !isNaN(parseFloat(value)) && parseFloat(value) >= 0 && parseFloat(value) <= 1
    );

    const avgCost = await promptInput(
      '次均费用（元）',
      '12000',
      (value) => !isNaN(parseInt(value)) && parseInt(value) > 0
    );

    annualData = [{
      year: parseInt(year),
      outpatients: parseInt(outpatients),
      inpatients: parseInt(inpatients),
      surgeries: parseInt(surgeries),
      average_stay: parseFloat(avgStay),
      bed_utilization: parseFloat(bedUtil),
      drug_ratio: parseFloat(drugRatio),
      avg_cost: parseInt(avgCost)
    }];
  } else {
    // 使用默认年度数据
    annualData = [{
      year: new Date().getFullYear(),
      outpatients: 500000,
      inpatients: 30000,
      surgeries: 10000,
      average_stay: 8.5,
      bed_utilization: 0.85,
      drug_ratio: 0.30,
      avg_cost: 12000
    }];
  }

  return {
    hospital_name: name,
    hospital_level: level,
    hospital_category: category,
    established_date: '2010-01-01', // 默认日期
    address: '未知地址', // 可以进一步交互获取
    bed_count: parseInt(bedCount),
    staff_count: parseInt(staffCount),
    departments: departments,
    annual_data: annualData
  };
}

/**
 * 生成完整报告（优化版：支持交互式输入、进度条、错误提示）
 */
async function generateReport(
  hospitalInfoPath: string,
  outputDir: string,
  options: { standard?: string; materials?: string; problems?: string; interactive?: boolean }
) {
  showWelcome();

  // 加载配置
  const config = loadConfig();
  const standardPath = options.standard || config.standardPath || './data/standard-三级医院.json';
  const materialsPath = options.materials || config.materialsPath || './data/material-template.json';
  const problemsPath = options.problems || config.problemsPath || './data/problem-history.json';

  // 处理交互式模式
  let finalHospitalInfoPath = hospitalInfoPath;
  if (options.interactive) {
    console.log('\n=== 交互式模式 ===');
    console.log('您可以选择：');
    console.log('  1. 使用示例医院数据（快速开始）');
    console.log('  2. 交互式录入医院信息（完整配置）');
    console.log('  3. 从文件加载医院信息');

    const choice = await promptChoice('\n请选择录入方式', [
      { label: '使用示例数据（推荐新手）', value: 'example' },
      { label: '交互式录入', value: 'interactive' },
      { label: '从文件加载', value: 'file' }
    ]);

    if (choice === 'example') {
      finalHospitalInfoPath = path.join(__dirname, '..', '..', 'data', 'hospital-info.json');
      if (!fs.existsSync(finalHospitalInfoPath)) {
        // 创建示例文件
        createExampleHospitalFile(finalHospitalInfoPath);
      }
      console.log(`\n使用示例医院数据: ${finalHospitalInfoPath}`);
    } else if (choice === 'interactive') {
      // 交互式录入，保存到临时文件
      const tempHospitalData = await interactiveHospitalInfo(config);
      const tempPath = path.join(outputDir, `hospital-${Date.now()}.json`);
      fs.writeFileSync(tempPath, JSON.stringify(tempHospitalData, null, 2), 'utf8');
      finalHospitalInfoPath = tempPath;
      console.log(`\n医院信息已保存到: ${finalHospitalInfoPath}`);
    } else {
      finalHospitalInfoPath = await promptInput('请输入医院信息文件路径', hospitalInfoPath);
    }
  }

  // 验证输入文件
  if (!fs.existsSync(finalHospitalInfoPath)) {
    console.log(`\n错误: 医院信息文件不存在: ${finalHospitalInfoPath}`);
    console.log('\n可以选择:');
    console.log('  1. 使用示例数据: --example');
    console.log('  2. 交互式录入: --interactive');
    console.log('  3. 指定正确的文件路径: -i /path/to/file.json\n');
    process.exit(1);
  }

  // 创建输出目录
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  try {
    console.log('\n=== 数据加载阶段 ===');
    const generator = await createGenerator(finalHospitalInfoPath, standardPath, materialsPath, problemsPath);

    console.log('\n=== 报告生成阶段 ===');
    const progressBar = new ProgressBar({ total: 3, width: 30, symbol: '█', incompleteSymbol: '░' });

    // 生成报告
    progressBar.update(1, '正在生成检查预告报告...');
    const result = generator.generate();
    progressBar.update(2, '正在导出 JSON 报告...');

    // 生成 JSON 输出
    const jsonOutputPath = path.join(outputDir, 'preview-result.json');
    generator.exportToJson(jsonOutputPath);
    progressBar.update(3, '正在导出 HTML 报告...');

    // 生成 HTML 输出
    const htmlOutputPath = path.join(outputDir, 'preview-report.html');
    generator.exportToHtml(htmlOutputPath);

    progressBar.complete('报告生成完成');

    // 显示摘要
    console.log('\n=== 检查预告报告摘要 ===');
    console.log(`报告编号: ${result.header.report_id}`);
    console.log(`医院名称: ${result.header.hospital_name}`);
    console.log(`医院等级: ${result.header.hospital_level}`);
    console.log(`评审重点条款数: ${result.review_focus.high_priority_clauses.length}`);
    console.log(`风险预警: ${result.review_focus.risk_alerts.risk_count}个（${result.review_focus.risk_alerts.risk_level}风险）`);
    console.log(`预测通过率: ${result.prediction.pass_probability}%`);
    console.log(`评估: ${result.prediction.assessment.evaluation}`);
    console.log(`改进建议数: ${result.recommendations.length}`);
    console.log(`\n✅ 报告已成功导出到: ${outputDir}`);
    console.log(`  - JSON: ${jsonOutputPath}`);
    console.log(`  - HTML: ${htmlOutputPath}`);

    // 询问是否保存配置
    const saveConfigChoice = await promptChoice('\n是否保存当前配置以便下次使用？', [
      { label: '是，保存配置', value: true },
      { label: '否，仅本次使用', value: false }
    ]);

    if (saveConfigChoice) {
      saveConfig({
        standardPath,
        materialsPath,
        problemsPath,
        outputPath: outputDir,
        hospitalLevel: result.header.hospital_level as '三级' | '二级'
      });
    }

  } catch (error: any) {
    console.log('\n' + '='.repeat(50));
    console.log('❌ 报告生成失败');
    console.log('='.repeat(50));
    console.log(`错误信息: ${error.message}`);
    console.log('\n可能的解决方案:');
    if (error.message.includes('ENOENT') || error.message.includes('文件不存在')) {
      console.log('  1. 检查输入文件路径是否正确');
      console.log('  2. 使用 --example 创建示例数据');
      console.log('  3. 使用 --interactive 交互式录入数据');
    } else if (error.message.includes('JSON')) {
      console.log('  1. 检查 JSON 文件格式是否正确');
      console.log('  2. 确保文件编码为 UTF-8');
    } else {
      console.log('  1. 检查所有输入文件是否存在且格式正确');
      console.log('  2. 查看详细错误信息: DEBUG=true npm run cli -- <command>');
    }
    console.log('='.repeat(50) + '\n');
    process.exit(1);
  }
}

/**
 * 显示简要检查重点（优化版：支持交互式、更详细的错误提示）
 */
async function showPreview(hospitalInfoPath: string, options: { standard?: string; materials?: string; problems?: string; interactive?: boolean }) {
  showWelcome();

  // 加载配置
  const config = loadConfig();
  const standardPath = options.standard || config.standardPath || './data/standard-三级医院.json';
  const materialsPath = options.materials || config.materialsPath || './data/material-template.json';
  const problemsPath = options.problems || config.problemsPath || './data/problem-history.json';

  // 处理交互式模式
  let finalHospitalInfoPath = hospitalInfoPath;
  if (options.interactive) {
    console.log('\n=== 交互式模式 ===');
    const choice = await promptChoice('请选择录入方式', [
      { label: '使用示例数据', value: 'example' },
      { label: '从文件加载', value: 'file' }
    ]);

    if (choice === 'example') {
      finalHospitalInfoPath = path.join(__dirname, '..', '..', 'data', 'hospital-info.json');
      if (!fs.existsSync(finalHospitalInfoPath)) {
        createExampleHospitalFile(finalHospitalInfoPath);
      }
      console.log(`\n使用示例医院数据: ${finalHospitalInfoPath}`);
    } else {
      finalHospitalInfoPath = await promptInput('请输入医院信息文件路径', hospitalInfoPath);
    }
  }

  // 验证文件
  if (!fs.existsSync(finalHospitalInfoPath)) {
    console.log(`\n错误: 医院信息文件不存在: ${finalHospitalInfoPath}`);
    console.log('\n解决方案:');
    console.log('  1. 使用 --example 创建示例数据');
    console.log('  2. 指定正确的文件路径: -i /path/to/file.json\n');
    process.exit(1);
  }

  try {
    const generator = await createGenerator(finalHospitalInfoPath, standardPath, materialsPath, problemsPath);

    console.log('\n=== 检查重点预览 ===\n');

    // 显示医院信息
    console.log('医院信息:');
    console.log(`  名称: ${generator['hospitalInfo'].hospital_name}`);
    console.log(`  等级: ${generator['hospitalInfo'].hospital_level}`);
    console.log(`  床位: ${generator['hospitalInfo'].bed_count}张`);
    console.log(`  员工: ${generator['hospitalInfo'].staff_count}人`);

    // 显示高优先级条款
    console.log('\n高优先级条款:');
    const highPriority = generator['identifyHighPriorityClauses']() as Array<{ clause_id: string; clause_title: string; priority: string }>;
    highPriority.slice(0, 5).forEach(item => {
      console.log(`  [${item.priority.toUpperCase()}] ${item.clause_id} ${item.clause_title}`);
    });

    // 显示风险预警
    const riskAlerts = generator['identifyRiskAlerts']() as any;
    console.log(`\n风险预警: ${riskAlerts.risk_count}个（${riskAlerts.risk_level}风险）`);
    if (riskAlerts.high_risk_items && riskAlerts.high_risk_items.length > 0) {
      console.log('高风险项:');
      riskAlerts.high_risk_items.slice(0, 3).forEach((item: any) => {
        console.log(`  - ${item.description}`);
      });
    }

    // 显示材料要求
    const materialReqs = generator['identifyMaterialRequirements']() as any;
    console.log(`\n材料需求: ${materialReqs.length}个材料需要准备`);

  } catch (error: any) {
    console.log('\n' + '='.repeat(50));
    console.log('❌ 预览失败');
    console.log('='.repeat(50));
    console.log(`错误信息: ${error.message}`);
    console.log('\n可能的解决方案:');
    if (error.message.includes('ENOENT') || error.message.includes('文件不存在')) {
      console.log('  1. 检查输入文件路径是否正确');
      console.log('  2. 使用 --example 创建示例数据');
    } else if (error.message.includes('JSON')) {
      console.log('  1. 检查 JSON 文件格式是否正确');
      console.log('  2. 确保文件编码为 UTF-8');
    } else {
      console.log('  1. 检查所有输入文件是否存在且格式正确');
      console.log('  2. 查看详细错误信息: DEBUG=true npm run cli -- <command>');
    }
    console.log('='.repeat(50) + '\n');
    process.exit(1);
  }
}

/**
 * 仅输出通过率预测（优化版：支持交互式、更详细的错误提示）
 */
async function showPrediction(hospitalInfoPath: string, options: { standard?: string; materials?: string; problems?: string; interactive?: boolean }) {
  showWelcome();

  // 加载配置
  const config = loadConfig();
  const standardPath = options.standard || config.standardPath || './data/standard-三级医院.json';
  const materialsPath = options.materials || config.materialsPath || './data/material-template.json';
  const problemsPath = options.problems || config.problemsPath || './data/problem-history.json';

  // 处理交互式模式
  let finalHospitalInfoPath = hospitalInfoPath;
  if (options.interactive) {
    console.log('\n=== 交互式模式 ===');
    const choice = await promptChoice('请选择录入方式', [
      { label: '使用示例数据', value: 'example' },
      { label: '从文件加载', value: 'file' }
    ]);

    if (choice === 'example') {
      finalHospitalInfoPath = path.join(__dirname, '..', '..', 'data', 'hospital-info.json');
      if (!fs.existsSync(finalHospitalInfoPath)) {
        createExampleHospitalFile(finalHospitalInfoPath);
      }
      console.log(`\n使用示例医院数据: ${finalHospitalInfoPath}`);
    } else {
      finalHospitalInfoPath = await promptInput('请输入医院信息文件路径', hospitalInfoPath);
    }
  }

  // 验证文件
  if (!fs.existsSync(finalHospitalInfoPath)) {
    console.log(`\n错误: 医院信息文件不存在: ${finalHospitalInfoPath}`);
    console.log('\n解决方案:');
    console.log('  1. 使用 --example 创建示例数据');
    console.log('  2. 指定正确的文件路径: -i /path/to/file.json\n');
    process.exit(1);
  }

  try {
    const generator = await createGenerator(finalHospitalInfoPath, standardPath, materialsPath, problemsPath);

    console.log('\n=== 通过率预测 ===\n');

    // 显示医院信息
    console.log('医院信息:');
    console.log(`  名称: ${generator['hospitalInfo'].hospital_name}`);
    console.log(`  等级: ${generator['hospitalInfo'].hospital_level}`);

    // 显示预测结果
    const prediction = generator['predictPassRate']() as any;
    console.log('\n预测结果:');
    console.log(`  通过概率: ${prediction.pass_probability}%`);
    console.log(`  信心区间: ${prediction.confidence_interval.min}% - ${prediction.confidence_interval.max}%`);
    console.log(`  评估: ${prediction.assessment.evaluation}`);

    // 显示得分构成
    console.log('\n得分构成:');
    console.log(`  材料完整性: ${prediction.assessment.material_completeness}分`);
    console.log(`  历史问题影响: ${prediction.assessment.history_impact}分`);
    console.log(`  异常指标影响: ${prediction.assessment.anomaly_impact}分`);
    console.log(`  当前总分: ${prediction.assessment.total_score}分`);

    // 判断是否通过
    const passProbability = prediction.pass_probability;
    if (passProbability >= 90) {
      console.log('\n通过可能性: 非常大');
    } else if (passProbability >= 75) {
      console.log('\n通过可能性: 较大');
    } else if (passProbability >= 60) {
      console.log('\n通过可能性: 有一定风险');
    } else {
      console.log('\n通过风险: 较高，建议重点整改');
    }

    // 显示help提示
    console.log('\n💡 提示: 使用 "audit-preview --help" 查看更多命令和选项');

  } catch (error: any) {
    console.log('\n' + '='.repeat(50));
    console.log('❌ 预测失败');
    console.log('='.repeat(50));
    console.log(`错误信息: ${error.message}`);
    console.log('\n可能的解决方案:');
    if (error.message.includes('ENOENT') || error.message.includes('文件不存在')) {
      console.log('  1. 检查输入文件路径是否正确');
      console.log('  2. 使用 --example 创建示例数据');
    } else if (error.message.includes('JSON')) {
      console.log('  1. 检查 JSON 文件格式是否正确');
      console.log('  2. 确保文件编码为 UTF-8');
    } else {
      console.log('  1. 检查所有输入文件是否存在且格式正确');
      console.log('  2. 查看详细错误信息: DEBUG=true npm run cli -- <command>');
    }
    console.log('='.repeat(50) + '\n');
    process.exit(1);
  }
}

/**
 * 创建示例 hospital-info.json 文件
 */
function createExampleHospitalFile(outputPath: string) {
  const sampleData = {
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

  fs.writeFileSync(outputPath, JSON.stringify(sampleData, null, 2), 'utf8');
  console.log(`示例医院数据已创建: ${outputPath}`);
}

// CLI 程序设置
program
  .name('audit-preview')
  .description('飞行检查预告生成器 - 审前预测工具')
  .version('1.0.0');

// 全局选项
program
  .option('-s, --standard <path>', '评审标准 JSON 文件路径', './data/standard-三级医院.json')
  .option('-m, --materials <path>', '材料模板 JSON 文件路径', './data/material-template.json')
  .option('-p, --problems <path>', '问题历史 JSON 文件路径', './data/problem-history.json');

// generate 命令：生成完整报告
program
  .command('generate')
  .description('从医院数据生成完整检查预告报告')
  .requiredOption('-i, --input <path>', '医院信息 JSON 文件路径')
  .option('-o, --output-dir <dir>', '输出目录', './output')
  .action((options) => {
    generateReport(options.input, options.outputDir, {
      standard: options.standard,
      materials: options.materials,
      problems: options.problems
    });
  });

// preview 命令：显示简要检查重点
program
  .command('preview')
  .description('显示简要检查重点预览')
  .requiredOption('-i, --input <path>', '医院信息 JSON 文件路径')
  .action((options) => {
    showPreview(options.input, {
      standard: options.standard,
      materials: options.materials,
      problems: options.problems
    });
  });

// predict 命令：仅输出通过率预测
program
  .command('predict')
  .description('仅输出通过率预测')
  .requiredOption('-i, --input <path>', '医院信息 JSON 文件路径')
  .action((options) => {
    showPrediction(options.input, {
      standard: options.standard,
      materials: options.materials,
      problems: options.problems
    });
  });

// example 命令：创建示例医院数据文件
program
  .command('example')
  .description('创建示例医院数据文件')
  .option('-o, --output <path>', '输出文件路径', './data/hospital-info.json')
  .action((options) => {
    createExampleHospitalFile(options.output);
  });

// 交互式命令：启动交互式向导
program
  .command('wizard')
  .description('启动交互式向导（推荐首次使用）')
  .option('-o, --output-dir <dir>', '输出目录', './output')
  .action(async (options) => {
    // 交互式模式下，generateReport 会自动提示选择录入方式
    await generateReport('', options.outputDir, {
      standard: options.standard,
      materials: options.materials,
      problems: options.problems,
      interactive: true
    });
  });

// 如果没有参数，显示增强的帮助信息
if (!process.argv.slice(2).length) {
  showWelcome();
  console.log('快速开始:');
  console.log('  audit-preview wizard          启动交互式向导（推荐新手）');
  console.log('  audit-preview generate -i <file>  从文件生成报告');
  console.log('  audit-preview example         创建示例数据');
  console.log('\n命令:');
  console.log('  generate [options]    生成完整检查预告报告');
  console.log('  preview [options]     显示简要检查重点预览');
  console.log('  predict [options]     仅输出通过率预测');
  console.log('  example [options]     创建示例医院数据文件');
  console.log('  wizard [options]      启动交互式向导');
  console.log('\n全局选项:');
  console.log('  -s, --standard <path>   评审标准 JSON 文件路径');
  console.log('  -m, --materials <path>  材料模板 JSON 文件路径');
  console.log('  -p, --problems <path>   问题历史 JSON 文件路径');
  console.log('  -h, --help              显示帮助信息');
  console.log('  -v, --version           显示版本号');
  console.log('\n配置:');
  console.log('  首次运行时选择保存配置后，配置将保存到:');
  console.log('  - Windows: %USERPROFILE%\\.audit-previewrc');
  console.log('  - Linux/Mac: ~/.audit-previewrc');
  console.log('\n调试:');
  console.log('  设置 DEBUG=true 可显示详细调试信息');
  console.log('\n文档和示例请参考: https://github.com/XUNHUAN-MED/audit-preview-generator');
  process.exit(0);
}

// 解析命令行参数
program.parse();
