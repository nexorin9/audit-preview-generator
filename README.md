# 飞行检查预告生成器 - Audit Flight Check Preview Generator

将'飞行检查'流程反转：从'事后检查'变为'事前预测'。基于医院和科室历史数据，预测飞行检查重点关注领域，生成自查清单和通过率预测，帮助医院主动整改、提升评审通过率。

## 核心功能

- **三级/二级医院评审标准解析**：支持国家卫健委最新评审标准的结构化存储和查询
- **医院信息智能解析**：从医院汇报材料中自动提取关键信息（科室、床位、人员、业务数据）
- **材料匹配生成**：根据评审条款自动匹配所需材料，生成材料准备清单
- **历史问题匹配预测**：分析医院历史评审问题，预测本次评审可能被关注的风险点
- **异常数据检测**：检测医院数据异常（人员配置、业务量、费用等），识别潜在检查重点
- **通过率预测**：基于准备情况预测评审通过概率（0-100%）和信心区间
- **风险扫描预警**：扫描医院潜在风险点（合规、质量、安全、管理），生成风险预警清单
- **CLI 命令行工具**：支持命令行分析医院数据并生成检查预告
- **Web 界面**：提供直观的 Web 界面进行操作和查看结果

## 技术栈

- **后端**：Node.js + TypeScript
- **CLI 工具**：Commander
- **数据解析**：pdf-parse（PDF）、exceljs（Excel）
- **模板渲染**：Handlebars
- **Web 框架**：Fastify/Express（可选）
- **前端**：原生 HTML/CSS/JavaScript + TypeScript

## 快速开始

### 安装依赖

```bash
npm install
```

### 构建项目

```bash
npm run build
```

### 运行 CLI 工具

```bash
# 生成检查预告
npm start -- generate --hospital ./data/hospital.json --output ./output/preview.md

# 预览检查重点
npm start -- preview --hospital ./data/hospital.json

# 仅预测通过率
npm start -- predict --hospital ./data/hospital.json
```

### 启动 Web 服务

```bash
npm run dev
```

访问 `http://localhost:3000` 查看 Web 界面。

## 项目结构

```
audit-preview-generator/
├── src/                  # 源代码
│   ├── parser/          # 解析器模块
│   │   ├── standard-parser.ts    # 评审标准解析器
│   │   └── hospital-parser.ts    # 医院信息解析器
│   ├── matcher/         # 匹配器模块
│   │   ├── material-matcher.ts   # 材料匹配器
│   │   └── history-matcher.ts    # 历史问题匹配器
│   ├── anomaly-detector.ts   # 异常检测器
│   ├── predictor/           # 预测器模块
│   │   └── pass-rate.ts     # 通过率预测器
│   ├── risk-scanner.ts      # 风险扫描器
│   ├── generator/           # 生成器模块
│   │   └── preview-generator.ts  # 检查预告生成器
│   ├── api/              # API 服务
│   │   ├── preview.ts    # 检查预告 API
│   │   ├── report.ts     # 报告生成 API
│   │   └── predict.ts    # 预测分析 API
│   └── cli/              # CLI 工具
│       └── index.ts
├── web/                  # 前端文件
│   ├── index.html
│   ├── app.ts
│   └── components/
│       ├── hospital-form.tsx
│       ├── preview-view.tsx
│       ├── material-list.tsx
│       └── risk-view.tsx
├── data/                 # 数据文件
│   ├── standard-三级.json
│   ├── standard-二级.json
│   └── hospital-example.json
├── examples/            # 示例数据
├── tests/               # 单元测试
├── package.json
└── README.md
```

## 配置文件

项目支持 `.audit-previewrc` 配置文件（JSON 或 YAML 格式）：

```json
{
  "outputDir": "./output",
  "defaultStandard": "三级",
  "language": "zh-CN"
}
```

## 示例数据

项目包含示例医院数据和评审标准片段：

```bash
# 使用示例数据生成预告
npm start -- generate --hospital ./examples/hospital.json --output ./output/preview.md
```

查看 `examples/` 目录了解示例数据格式。

## API 文档

启动 Web 服务后，访问以下端点：

- `POST /api/preview` - 生成检查预告
- `GET /api/preview/:id` - 查询已生成预告
- `POST /api/hospital` - 上传医院信息
- `POST /api/report/pdf` - 生成 PDF 报告
- `POST /api/predict/pass-rate` - 预测通过率
- `POST /api/predict/risk` - 扫描风险

完整 API 文档见 `web/docs/api.md`。

## 单元测试

```bash
npm run test
```

测试覆盖率目标：≥ 80%

## 常见问题

见 `web/docs/FAQ.md`。

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT License

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
