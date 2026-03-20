# 使用说明 - 飞行检查预告生成器

## 目录

- [ Overview](# overview)
- [安装与配置](#安装与配置)
- [使用方法](#使用方法)
- [CLI 命令详解](#cli-命令详解)
- [API 使用示例](#api-使用示例)
- [Web 界面使用](#web-界面使用)
- [数据文件说明](#数据文件说明)

---

## Overview

飞行检查预告生成器是一个帮助医院进行三级/二级医院评审准备的智能工具。它将'飞行检查'流程反转，从'事后检查'变为'事前预测'。

主要功能包括：

- **评审标准解析**：支持三级/二级医院评审标准的结构化存储和查询
- **材料匹配生成**：根据评审条款自动生成材料准备清单
- **历史问题匹配**：分析历史问题，预测可能被关注的风险点
- **异常数据检测**：检测医院数据异常，识别潜在检查重点
- **通过率预测**：预测评审通过概率（0-100%）和信心区间
- **风险扫描预警**：扫描风险点，生成风险预警清单

---

## 安装与配置

### 系统要求

- Node.js 16+ (推荐 18+)
- npm 8+ 或 pnpm 7+
- 8GB+ 内存（处理大型数据集时）

### 安装依赖

```bash
cd audit-preview-generator
npm install
```

### 配置文件（可选）

项目支持 `.audit-previewrc` 配置文件，放在项目根目录：

```json
{
  "outputDir": "./output",
  "defaultStandard": "三级",
  "language": "zh-CN",
  "api": {
    "port": 3000,
    "corsOrigin": "*"
  }
}
```

配置项说明：

| 配置项 | 类型 | 说明 | 默认值 |
|--------|------|------|--------|
| outputDir | string | 输出目录 | ./output |
| defaultStandard | string | 默认评审标准 | 三级 |
| language | string | 语言 | zh-CN |
| api.port | number | API 服务端口 | 3000 |
| api.corsOrigin | string | CORS 允许源 | * |

---

## 使用方法

### 快速开始

1. **使用示例数据快速体验**

```bash
# 创建示例医院数据
npm run cli -- example

# 预览检查重点
npm run cli -- preview --input ./data/hospital-info.json

# 生成完整报告
npm run cli -- generate --input ./data/hospital-info.json
```

2. **使用自己的医院数据**

准备医院信息 JSON 文件（参考 `data/hospital-info.json` 格式），然后运行：

```bash
npm run cli -- generate --input ./path/to/your-hospital.json
```

---

## CLI 命令详解

### 1. generate - 生成完整检查预告报告

```bash
npm run cli -- generate [options]
```

**必需参数：**

| 参数 | 说明 | 示例 |
|------|------|------|
| -i, --input | 医院信息 JSON 文件路径 | ./data/hospital.json |

**可选参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| -o, --output-dir | 输出目录 | ./output |
| -s, --standard | 评审标准文件路径 | ./data/standard-三级医院.json |
| -m, --materials | 材料模板文件路径 | ./data/material-template.json |
| -p, --problems | 问题历史文件路径 | ./data/problem-history.json |

**示例：**

```bash
# 基本用法
npm run cli -- generate --input ./data/hospital.json

# 指定输出目录和评审标准
npm run cli -- generate \
  --input ./data/hospital.json \
  --output-dir ./reports/2026 \
  --standard ./data/standard-三级医院.json
```

**输出文件：**

- `{reportId}-result.json`：结构化结果（可用于 API 查询）
- `{reportId}-report.html`：可打印的 HTML 报告

---

### 2. preview - 显示简要检查重点预览

```bash
npm run cli -- preview [options]
```

**必需参数：**

| 参数 | 说明 |
|------|------|
| -i, --input | 医院信息 JSON 文件路径 |

**可选参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| -s, --standard | 评审标准文件路径 | ./data/standard-三级医院.json |

**输出内容：**

- 医院基本信息
- 高优先级条款列表
- 风险预警（高风险项）
- 材料需求概览

**示例：**

```bash
npm run cli -- preview --input ./data/hospital.json
```

---

### 3. predict - 仅输出通过率预测

```bash
npm run cli -- predict [options]
```

**必需参数：**

| 参数 | 说明 |
|------|------|
| -i, --input | 医院信息 JSON 文件路径 |

**可选参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| -s, --standard | 评审标准文件路径 | ./data/standard-三级医院.json |

**输出内容：**

- 预测通过率（0-100%）
- 信心区间
- 评估等级
- 得分构成明细

**示例：**

```bash
npm run cli -- predict --input ./data/hospital.json
```

---

### 4. example - 创建示例医院数据文件

```bash
npm run cli -- example [options]
```

**可选参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| -o, --output | 输出文件路径 | ./data/hospital-info.json |

**示例：**

```bash
# 创建示例文件
npm run cli -- example

# 指定输出路径
npm run cli -- example --output ./examples/new-hospital.json
```

---

### 5. help - 显示帮助信息

```bash
npm run cli -- --help
```

---

## API 使用示例

### 启动 API 服务

```bash
# 使用 ts-node 直接运行（开发环境）
npx ts-node src/api/preview.ts

# 或构建后运行
npm run build
node dist/api/preview.js
```

API 服务默认运行在 `http://localhost:3000`

### API 端点说明

| 端点 | 方法 | 说明 |
|------|------|------|
| `/health` | GET | 健康检查 |
| `/api/preview` | POST | 生成检查预告 |
| `/api/preview/:id` | GET | 查询预告详情 |
| `/api/preview/list` | GET | 获取预告列表 |
| `/api/hospital` | POST | 上传医院信息 |
| `/api/hospital/:id` | GET | 查询医院信息 |
| `/api/standard` | GET | 获取评审标准信息 |
| `/api/statistics` | GET | 获取统计信息 |

### 1. 生成检查预告

**请求：**

```bash
curl -X POST http://localhost:3000/api/preview \
  -H "Content-Type: application/json" \
  -d @./data/hospital-info.json
```

**响应示例：**

```json
{
  "success": true,
  "data": {
    "report_id": "pre_20260320120000_abc123",
    "hospital_name": "示例三级医院",
    "hospital_level": "三级",
    "pass_probability": 85,
    "confidence_interval": { "min": 78, "max": 91 },
    "high_priority_clauses": [...],
    "risk_alerts": {...},
    "recommendations": [...]
  },
  "timestamp": "2026-03-20T12:00:00.000Z"
}
```

---

### 2. 查询预告详情

```bash
curl http://localhost:3000/api/preview/pre_20260320120000_abc123
```

---

### 3. 获取预告列表

```bash
# 获取前 20 条
curl http://localhost:3000/api/preview/list

# 分页查询
curl "http://localhost:3000/api/preview/list?limit=10&offset=20"
```

---

### 4. 上传医院信息

```bash
curl -X POST http://localhost:3000/api/hospital \
  -H "Content-Type: application/json" \
  -d '{
    "hospital_name": "某三甲医院",
    "hospital_level": "三级",
    "bed_count": 2000,
    "staff_count": 3500
  }'
```

**响应：**

```json
{
  "success": true,
  "data": {
    "hospital_id": "uuid-here",
    "hospital_name": "某三甲医院",
    "created_at": "2026-03-20T12:00:00.000Z"
  }
}
```

---

## Web 界面使用

### 启动 Web 界面

```bash
# 方法1：使用 http-server（推荐）
npx http-server web -p 8080

# 方法2：使用 Python.http.server
cd web
python -m http.server 8080
```

### Web 界面功能

1. **医院信息录入**
   - 填写医院基本信息（名称、等级、床位等）
   - 科室信息（可批量导入）
   - 近三年业务数据

2. **检查预告生成**
   - 点击"生成预告"按钮
   - 等待分析完成
   - 查看结果

3. **结果查看**
   - **总览区**：通过率进度条、风险等级
   - **详细分析**：高优先级条款、材料清单
   - **风险预警**：风险列表和建议

### Web 界面快捷操作

- **保存模板**：将当前医院信息保存为模板
- **导出报告**：将结果导出为 PDF 或 Word
- **打印**：直接打印报告

---

## 数据文件说明

### 1. 医院信息文件 (hospital-info.json)

```json
{
  "hospital_name": "示例三级医院",
  "hospital_level": "三级",
  "hospital_category": "综合医院",
  "established_date": "2010-01-01",
  "address": "示例地址 123号",
  "bed_count": 1500,
  "staff_count": 2500,
  "departments": [
    {
      "dept_id": "DEPT001",
      "dept_name": "内科",
      "dept_type": "临床",
      "bed_count": 500,
      "staff_count": 300,
      "senior_staff_count": 50
    }
  ],
  "annual_data": [
    {
      "year": 2025,
      "outpatients": 800000,
      "inpatients": 50000,
      "surgeries": 15000,
      "average_stay": 8.5,
      "bed_utilization": 0.85,
      "drug_ratio": 0.30,
      "avg_cost": 15000
    }
  ]
}
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| hospital_name | string | 是 | 医院名称 |
| hospital_level | "三级" \| "二级" | 是 | 医院等级 |
| hospital_category | string | 否 | 医院类别（综合/专科等） |
| established_date | string (YYYY-MM-DD) | 否 | 成立日期 |
| address | string | 否 | 医院地址 |
| bed_count | number | 是 | 床位数 |
| staff_count | number | 是 | 员工总数 |
| departments | array | 否 | 科室信息数组 |
| annual_data | array | 否 | 近三年业务数据 |

---

### 2. 评审标准文件 (standard-三级医院.json)

评审标准文件包含完整的评审条款结构：

```json
{
  "version": "2022版",
  "level": "三级",
  "total_chapters": 15,
  "total_clauses": 93,
  "total_score": 1000,
  "chapters": [
    {
      "chapter_id": "1",
      "chapter_title": "医院设置",
      " clauses": [
        {
          "clause_id": "1.1.1",
          "clause_title": "资源配置",
          "score": 20,
          "category": "医疗质量",
          "sub_clauses": [...]
        }
      ]
    }
  ]
}
```

---

### 3. 材料模板文件 (material-template.json)

```json
[
  {
    "material_id": "MAT001",
    "material_name": "医院工作报告",
    "requirements": "包含医院基本情况、重点工作、质控情况等",
    "check_points": [
      "医院概况是否完整",
      "重点工作是否突出",
      "质控数据是否准确"
    ],
    "common_missing": ["近年来的工作成绩不足", "质控分析不深入"],
    "related_clauses": ["1.1.1", "2.2.3"],
    "suggestion": "建议包含近3年数据对比"
  }
]
```

---

### 4. 问题历史文件 (problem-history.json)

```json
[
  {
    "problem_id": "PROB001",
    "category": "材料缺失",
    "description": "质量管理制度不完善",
    "typical_scenarios": ["二级医院申请三级", "评审周期间突击整改"],
    "severity": "medium",
    "整改难度": "中",
    "related_clauses": ["3.1.2", "3.1.3"],
    "recommendation": "建立质量管理制度体系，定期评审更新"
  }
]
```

---

## 常见数据问题

### 1. 数据格式错误

**问题：** JSON 格式不正确

**解决：** 使用 JSON 校验工具检查格式

### 2. 必填字段缺失

**问题：** 缺少 hospital_name、hospital_level、bed_count 等必填字段

**解决：** 参考示例文件补充缺失字段

### 3. 数据不一致

**问题：** 床位数与科室床位数之和不匹配

**解决：** 检查数据录入，确保一致性

### 4. 年度数据格式

**问题：** annual_data 年份格式错误

**正确格式：**

```json
"annual_data": [
  {
    "year": 2025,
    "outpatients": 800000,
    ...
  }
]
```

---

## 性能优化建议

1. **大型数据集处理**
   - 使用 `--output-dir` 指定独立输出目录
   - 减少 departments 数量（只保留主要科室）

2. **内存优化**
   - 确保系统有 8GB+ 内存
   - 避免同时处理多个大型报告

3. **缓存策略**
   - 使用 API 的 `/api/preview/:id` 查询缓存结果
   - Web 界面建议使用浏览器缓存

---

## 故障诊断

### 常见错误码

| 错误码 | 说明 | 解决方法 |
|--------|------|----------|
| 400 | 请求参数错误 | 检查输入文件格式 |
| 404 | 文件不存在 | 检查文件路径是否正确 |
| 500 | 服务器内部错误 | 查看服务日志 |
| 503 | 服务不可用 | 检查服务是否启动 |

### 日志查看

CLI 模式：查看终端输出

API 模式：查看服务输出日志

---

## 下一步

- 阅读 [API 文档](./api.md) 了解更详细的 API 说明
- 阅读 [部署文档](./deployment.md) 了解部署选项
- 查看 [常见问题](./FAQ.md)
