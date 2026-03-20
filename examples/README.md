# 飞行检查预告生成器 - 示例数据

本目录包含示例数据，用于演示和测试飞行检查预告生成器的功能。

## 目录结构

```
examples/
├── hospital-data.json          # 示例医院数据（典型三级医院）
├── sample-standards.json       # 示例评审标准（部分条款）
├── sample-preview-result.json  # 示例检查预告结果
└── README.md                   # 本说明文档
```

## 示例数据说明

### 1. hospital-data.json

这是一个典型的三级综合医院的数据示例，包含：

- **基本信息**：医院名称、等级、地址、床位数、员工数等
- **科室设置**：35个科室，包括20个临床科室、12个医技科室
- **人员配置**：各科室的医生、护士、医技人员配置情况
- **业务数据**：2023-2025年的门诊量、住院量、手术量等指标
- **设备配置**：主要医疗设备清单
- ** accreditation**：医院资质和认证信息

### 2. sample-standards.json

这是三级医院评审标准的部分条款示例，包含：

- **5个章节**：
  - 第一部分：医疗服务与管理能力（设施设备）
  - 第二部分：医疗质量与安全（核心制度、病历管理）
  - 第三部分：护理管理与质量安全
  - 第四部分：医技科室管理（检验、影像、病理、药学）
  - 第五部分：党的建设

- **共包含约50个评审条款**，每个条款包含：
  - 条款编号和标题
  - 条款描述
  - 分值
  - 标签（如"核心制度"、"人员配置"等）
  - 类别
  - 等级要求
  - 审核要点

### 3. sample-preview-result.json

这是基于示例医院数据和评审标准生成的检查预告结果，包含：

- **医院概览**：基本信息、科室分布、近三年性能指标
- **评审重点**：高优先级条款、材料要求、风险预警
- **自查清单**：按类别组织的检查项清单
- **通过率预测**：78%通过概率（信心区间73%-83%）
- **改进建议**：5条优先级排序的建议
- **附录**：条款-材料映射、问题索引
- **总结**：关键优势、劣势、评审注意事项

## 使用方法

### 1. 命令行工具

```bash
# 进入项目目录
cd audit-preview-generator

# 使用示例数据生成检查预告
npx ts-node src/index.ts generate \
  --hospital examples/hospital-data.json \
  --standard examples/sample-standards.json \
  --output examples/output/

# 预览生成结果
cat examples/output/preview-result.json
```

### 2. Web界面

启动开发服务器后，可以：

1. 打开 Web 浏览器访问 `http://localhost:3000`
2. 上传 `examples/hospital-data.json`
3. 查看自动生成的检查预告

### 3. API接口

```bash
# 上传医院信息
curl -X POST http://localhost:3000/api/hospital \
  -H "Content-Type: application/json" \
  -d @examples/hospital-data.json

# 生成检查预告
curl -X POST http://localhost:3000/api/preview \
  -H "Content-Type: application/json" \
  -d '{"hospital_id": "HOSP-2026-001"}'

# 获取生成的预告
curl http://localhost:3000/api/preview/PREV-示例市第一人民医院-1742467200000
```

## 数据验证

示例数据符合以下验证规则：

- 医院床位数与员工比合理（1800床:3200人 ≈ 1:1.78）
- 各科室人员配置符合基本标准
- 年度业务数据连续三年完整
- 评审标准条款编号格式正确（如 "1.1.1"）
- 预测结果合理（通过率在60%-90%之间）

## 自定义示例数据

您可以创建自己的示例数据：

1. 复制 `hospital-data.json` 并修改医院基本信息
2. 复制 `sample-standards.json` 并调整评审标准条款
3. 更新 `sample-preview-result.json` 中的预测结果

注意：修改数据后，确保：
- 条款编号格式一致（章节.条款.子条款）
- 人员配置比例合理
- 业务数据逻辑自洽

## 技术细节

### 数据文件格式

- 所有文件均为 JSON 格式
- 编码：UTF-8
- 条款编号格式：`{章节编号}.{section_id}.{criteria_id}`

### 示例数据生成规则

- 医院床位数：1500-2000（典型三级医院）
- 年门急诊量：100万-150万人次
- 年住院量：6万-8万人次
- 药占比：28%-32%
- 平均住院日：8-10天

## 相关文档

- [项目README](../README.md) - 项目介绍和安装说明
- [API文档](../web/docs/api.md) - API接口详细说明
- [使用文档](../web/docs/usage.md) - 使用指南

## 版本信息

- 示例数据版本：1.0
- 生成日期：2025-03-20
- 适用标准：三级医院评审标准（2022版）

---

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
