# API 文档 - 飞行检查预告生成器

## 基础信息

- **Base URL**: `http://localhost:3000`
- **Content-Type**: `application/json`
- **编码**: UTF-8

## 通用响应格式

### 成功响应

```json
{
  "success": true,
  "data": { /*实际数据*/ },
  "timestamp": "2026-03-20T12:00:00.000Z"
}
```

### 错误响应

```json
{
  "success": false,
  "error": "错误描述",
  "timestamp": "2026-03-20T12:00:00.000Z"
}
```

---

## 端点说明

### 1. 健康检查

健康检查端点，用于验证服务是否正常运行。

**端点**: `GET /health`

**示例**:

```bash
curl http://localhost:3000/health
```

**响应**:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "audit-preview-generator",
    "timestamp": "2026-03-20T12:00:00.000Z"
  }
}
```

---

### 2. 生成检查预告

根据医院信息生成完整的检查预告报告。

**端点**: `POST /api/preview`

**认证**: 无

**请求体**:

```json
{
  "hospitalInfo": {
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
  },
  "standardPath": "./data/standard-三级医院.json",
  "materialsPath": "./data/material-template.json",
  "problemsPath": "./data/problem-history.json"
}
```

**请求参数**:

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| hospitalInfo | object | 是 | 医院信息对象 |
| hospitalInfo.hospital_name | string | 是 | 医院名称 |
| hospitalInfo.hospital_level | string | 是 | 医院等级（三级/二级） |
| hospitalInfo.hospital_category | string | 否 | 医院类别 |
| hospitalInfo.established_date | string | 否 | 成立日期 |
| hospitalInfo.address | string | 否 | 医院地址 |
| hospitalInfo.bed_count | number | 是 | 床位数 |
| hospitalInfo.staff_count | number | 是 | 员工总数 |
| hospitalInfo.departments | array | 否 | 科室信息数组 |
| hospitalInfo.annual_data | array | 否 | 近三年业务数据 |
| standardPath | string | 否 | 评审标准文件路径 |
| materialsPath | string | 否 | 材料模板文件路径 |
| problemsPath | string | 否 | 问题历史文件路径 |

**响应**:

```json
{
  "success": true,
  "data": {
    "report_id": "pre_20260320120000_abc123def456",
    "hospital_name": "示例三级医院",
    "hospital_level": "三级",
    "pass_probability": 85,
    "confidence_interval": {
      "min": 78,
      "max": 91
    },
    "high_priority_clauses": [
      {
        "clause_id": "1.2.3",
        "clause_title": "重点科室设置",
        "priority": "high",
        "reason": "近3年无重点科室评审记录"
      }
    ],
    "risk_alerts": {
      "risk_level": "medium",
      "risk_count": 3,
      "high_risk_items": [
        {
          "description": "高级职称人员比例低于标准",
          "affected_clauses": ["2.3.1", "2.3.2"],
          "suggestions": ["加强高层次人才引进", "完善人才培养计划"]
        }
      ]
    },
    "recommendations": [
      {
        "priority": "高",
        "action": "补充完善质量管理制度",
        "estimated_effort": "中",
        "expected_impact": "高"
      }
    ],
    "html_path": "output/pre_20260320120000_abc123def456.html",
    "json_path": "output/pre_20260320120000_abc123def456.json"
  },
  "timestamp": "2026-03-20T12:00:00.000Z"
}
```

**响应字段说明**:

| 字段 | 类型 | 说明 |
|------|------|------|
| report_id | string | 报告唯一标识 |
| hospital_name | string | 医院名称 |
| hospital_level | string | 医院等级 |
| pass_probability | number | 预测通过率 (0-100) |
| confidence_interval | object | 信心区间 |
| high_priority_clauses | array | 高优先级条款列表 |
| risk_alerts | object | 风险预警 |
| recommendations | array | 改进建议 |
| html_path | string | HTML 报告路径 |
| json_path | string | JSON 结果路径 |

**错误码**:

| 状态码 | 错误 | 说明 |
|--------|------|------|
| 400 | Parameter missing | 请求参数缺失 |
| 500 | File not found | 数据文件不存在 |
| 500 | Generation failed | 报告生成失败 |

---

### 3. 查询预告详情

根据报告 ID 查询已生成的检查预告详情。

**端点**: `GET /api/preview/:id`

**示例**:

```bash
curl http://localhost:3000/api/preview/pre_20260320120000_abc123
```

**响应**:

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
  }
}
```

**错误码**:

| 状态码 | 错误 | 说明 |
|--------|------|------|
| 404 | Report not found | 未找到报告 ID |

---

### 4. 获取预告列表

获取已生成的检查预告列表，支持分页。

**端点**: `GET /api/preview/list`

**查询参数**:

| 参数 | 类型 | 默认 | 说明 |
|------|------|------|------|
| limit | number | 20 | 每页数量 |
| offset | number | 0 | 偏移量 |

**示例**:

```bash
# 获取前 20 条
curl http://localhost:3000/api/preview/list

# 分页查询
curl "http://localhost:3000/api/preview/list?limit=10&offset=20"
```

**响应**:

```json
{
  "success": true,
  "data": {
    "total": 100,
    "limit": 10,
    "offset": 0,
    "previews": [
      {
        "id": "pre_20260320120000_abc123",
        "hospital_name": "示例三级医院",
        "hospital_level": "三级",
        "generated_at": "2026-03-20T12:00:00.000Z",
        "pass_probability": 85
      }
    ]
  }
}
```

---

### 5. 上传医院信息

上传医院信息，可用于后续报告生成。

**端点**: `POST /api/hospital`

**请求体**:

```json
{
  "hospital_name": "某三甲医院",
  "hospital_level": "三级",
  "hospital_category": "综合医院",
  "established_date": "2010-01-01",
  "address": "某市某区某路 123 号",
  "bed_count": 2000,
  "staff_count": 3500,
  "departments": [...],
  "annual_data": [...]
}
```

**响应**:

```json
{
  "success": true,
  "data": {
    "hospital_id": "uuid-123e4567-e89b-12d3-a456-426614174000",
    "hospital_name": "某三甲医院",
    "created_at": "2026-03-20T12:00:00.000Z"
  }
}
```

**错误码**:

| 状态码 | 错误 | 说明 |
|--------|------|------|
| 400 | Hospital info missing | 医院信息缺失 |

---

### 6. 查询医院信息

根据医院 ID 查询医院信息。

**端点**: `GET /api/hospital/:id`

**示例**:

```bash
curl http://localhost:3000/api/hospital/uuid-123e4567-e89b-12d3-a456-426614174000
```

**响应**:

```json
{
  "success": true,
  "data": {
    "hospital_id": "uuid-123e4567-e89b-12d3-a456-426614174000",
    "hospital_name": "某三甲医院",
    "hospital_level": "三级",
    "created_at": "2026-03-20T12:00:00.000Z",
    "bed_count": 2000,
    "staff_count": 3500
  }
}
```

**错误码**:

| 状态码 | 错误 | 说明 |
|--------|------|------|
| 404 | Hospital not found | 未找到医院 ID |

---

### 7. 获取评审标准信息

获取评审标准文件的信息。

**端点**: `GET /api/standard`

**响应**:

```json
{
  "success": true,
  "data": {
    "path": "./data/standard-三级医院.json",
    "version": "2022版",
    "total_chapters": 15,
    "available": true
  }
}
```

**错误码**:

| 状态码 | 错误 | 说明 |
|--------|------|------|
| 500 | Standard file not found | 评审标准文件不存在 |

---

### 8. 获取统计信息

获取服务的统计信息。

**端点**: `GET /api/statistics`

**响应**:

```json
{
  "success": true,
  "data": {
    "total_previews": 150,
    "total_hospitals": 45,
    "avg_pass_rate": 78,
    "cache_size": 123456
  }
}
```

**字段说明**:

| 字段 | 类型 | 说明 |
|------|------|------|
| total_previews | number | 总生成报告数 |
| total_hospitals | number | 总医院数 |
| avg_pass_rate | number | 平均通过率 |
| cache_size | number | 缓存大小（字节） |

---

## 数据类型定义

### HospitalInfo

医院信息对象：

```typescript
interface HospitalInfo {
  hospital_name: string;
  hospital_level: '三级' | '二级';
  hospital_category?: string;
  established_date?: string;
  address?: string;
  bed_count: number;
  staff_count: number;
  departments?: Department[];
  annual_data?: AnnualData[];
}

interface Department {
  dept_id: string;
  dept_name: string;
  dept_type: '临床' | '医技' | '辅助' | '管理';
  bed_count: number;
  staff_count: number;
  senior_staff_count?: number;
}

interface AnnualData {
  year: number;
  outpatients: number;
  inpatients: number;
  surgeries: number;
  average_stay: number;
  bed_utilization: number;
  drug_ratio: number;
  avg_cost: number;
}
```

### PreviewResponse

检查预告响应：

```typescript
interface PreviewResponse {
  report_id: string;
  hospital_name: string;
  hospital_level: string;
  pass_probability: number;
  confidence_interval: {
    min: number;
    max: number;
  };
  high_priority_clauses: Array<{
    clause_id: string;
    clause_title: string;
    priority: 'high' | 'medium' | 'low';
    reason: string;
  }>;
  risk_alerts: {
    risk_level: 'high' | 'medium' | 'low';
    risk_count: number;
    high_risk_items: Array<{
      description: string;
      affected_clauses: string[];
      suggestions: string[];
    }>;
  };
  recommendations: Array<{
    priority: string;
    action: string;
    estimated_effort: string;
    expected_impact: string;
  }>;
}
```

---

## 鉴权说明

目前 API 未启用鉴权，所有端点均可匿名访问。

**生产环境建议**：

- 启用 API Key 鉴权
- 限制请求频率
- 启用 HTTPS

---

## 错误处理

### 通用错误格式

```json
{
  "success": false,
  "error": "错误描述",
  "timestamp": "2026-03-20T12:00:00.000Z"
}
```

### HTTP 状态码

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 400 | 请求参数错误 |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |
| 503 | 服务不可用 |

### 常见错误

| 错误代码 | 错误消息 | 解决方法 |
|----------|----------|----------|
| INVALID_INPUT | 请求参数格式错误 | 检查 JSON 格式和必填字段 |
| FILE_NOT_FOUND | 数据文件不存在 | 检查文件路径 |
| GENERATION_FAILED | 报告生成失败 | 查看服务日志 |
| CACHE_EXPIRED | 缓存已过期 | 重新生成报告 |

---

## 客户端示例

### JavaScript/TypeScript

```typescript
const API_URL = 'http://localhost:3000';

// 生成检查预告
async function generatePreview(hospitalInfo: HospitalInfo) {
  const response = await fetch(`${API_URL}/api/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hospitalInfo })
  });

  const result = await response.json();
  if (result.success) {
    console.log('报告 ID:', result.data.report_id);
    console.log('预测通过率:', result.data.pass_probability);
  } else {
    console.error('错误:', result.error);
  }
}

// 查询预告详情
async function getPreviewDetails(reportId: string) {
  const response = await fetch(`${API_URL}/api/preview/${reportId}`);
  const result = await response.json();
  return result;
}
```

### Python

```python
import requests
import json

API_URL = 'http://localhost:3000'

# 生成检查预告
def generate_preview(hospital_info):
    response = requests.post(
        f"{API_URL}/api/preview",
        json={"hospitalInfo": hospital_info}
    )
    result = response.json()
    if result['success']:
        print("报告 ID:", result['data']['report_id'])
        print("预测通过率:", result['data']['pass_probability'])
    else:
        print("错误:", result['error'])
    return result

# 查询预告详情
def get_preview_details(report_id):
    response = requests.get(f"{API_URL}/api/preview/{report_id}")
    return response.json()
```

---

## Webhook（可选）

未来版本可能支持 webhook 功能，用于报告生成完成后的通知。

**预期配置**:

```json
{
  "webhook_url": "https://your-server.com/api/preview-complete",
  "webhook_events": ["preview_generated", "preview_failed"]
}
```
