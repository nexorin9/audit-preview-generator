# 常见问题 - 飞行检查预告生成器

## 目录

- [安装与配置](#安装与配置)
- [使用问题](#使用问题)
- [数据与格式](#数据与格式)
- [API 与服务](#api-与服务)
- [Web 界面](#web-界面)
- [性能与优化](#性能与优化)
- [错误排查](#错误排查)

---

## 安装与配置

### Q1: npm install 失败，提示 "EAI_AGAIN" 或网络错误

**问题描述：**

```bash
npm ERR! network EAI_AGAIN registry.npmjs.org
```

**解决方案：**

1. **切换 npm 源：**

```bash
npm config set registry https://registry.npmmirror.com
```

2. **配置代理（如需要）：**

```bash
npm config set proxy http://proxy.example.com:8080
npm config set https-proxy http://proxy.example.com:8080
```

3. **清除缓存：**

```bash
npm cache clean --force
```

---

### Q2: 安装依赖时提示 "尚 Sachs 不支持 Node.js 版本"

**问题描述：**

```bash
error sax@1.2.4: The node version you are using does not support BigInt
```

**解决方案：**

升级 Node.js 到 18+ 版本：

```bash
# 使用 nvm 升级
nvm install 20
nvm use 20

# 或直接安装 Node.js 20
# https://nodejs.org/
```

---

### Q3: 构建失败，提示 "Cannot find module"

**问题描述：**

```bash
error TS2307: Cannot find module './generator/preview-generator'
```

**解决方案：**

1. **清理并重新安装：**

```bash
rm -rf node_modules package-lock.json
npm install
npm run build
```

2. **检查 TypeScript 配置：**

确保 `tsconfig.json` 中的 `baseUrl` 和 `paths` 配置正确。

---

### Q4: 如何配置代理访问外部数据？

**解决方案：**

```bash
# 设置 npm 代理
npm config set proxy http://username:password@proxy.example.com:port
npm config set https-proxy http://username:password@proxy.example.com:port

# 设置环境变量
export HTTPS_PROXY=http://proxy.example.com:8080
export HTTP_PROXY=http://proxy.example.com:8080
```

---

## 使用问题

### Q5: 生成报告时提示 "评审标准文件不存在"

**问题描述：**

```bash
Error:评审标准文件不存在: ./data/standard-三级医院.json
```

**解决方案：**

1. **检查文件路径：**

```bash
ls -la data/standard-*.json
```

2. **使用绝对路径：**

```bash
npm run cli -- generate \
  --input ./data/hospital.json \
  --standard /absolute/path/to/data/standard-三级医院.json
```

3. **使用example 命令创建示例文件：**

```bash
npm run cli -- example
```

---

### Q6: 如何批量处理多个医院数据？

**解决方案：**

创建批处理脚本 `batch-process.sh`:

```bash
#!/bin/bash

HOSPITALS=(
  "./data/hospital1.json"
  "./data/hospital2.json"
  "./data/hospital3.json"
)

OUTPUT_DIR="./output/batch-$(date +%Y%m%d)"

mkdir -p "$OUTPUT_DIR"

for hospital in "${HOSPITALS[@]}"; do
  filename=$(basename "$hospital" .json)
  echo "Processing $filename..."

  npm run cli -- generate \
    --input "$hospital" \
    --output-dir "$OUTPUT_DIR/$filename"
done

echo "Batch processing completed!"
```

运行：

```bash
chmod +x batch-process.sh
./batch-process.sh
```

---

### Q7: 如何导出报告为 PDF？

**解决方案：**

1. **使用 HTML 导出功能：**

报告自动生成 HTML 格式，可直接在浏览器中打印为 PDF。

2. **使用 Puppeteer（已在依赖中）：**

```typescript
// src/scripts/export-pdf.ts
import puppeteer from 'puppeteer';

async function exportToPDF(htmlPath: string, pdfPath: string) {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle0' });
  await page.pdf({ path: pdfPath, format: 'A4' });

  await browser.close();
}
```

---

### Q8: 如何修改默认的评审标准？

**解决方案：**

1. **编辑标准文件：**

```json
// data/standard-三级医院.json
{
  "version": "2022版",
  "level": "三级",
  "total_chapters": 15,
  "chapters": [...]
}
```

2. **使用自定义标准文件：**

```bash
npm run cli -- generate \
  --input ./data/hospital.json \
  --standard ./data/my-custom-standard.json
```

---

### Q9: 预测通过率的计算公式是什么？

**说明：**

通过率预测基于以下因素：

1. **材料完整性（40%）**：已准备材料占所需材料的比例
2. **历史问题影响（30%）**：历史问题的整改情况
3. **异常指标影响（30%）**：数据异常的数量和严重度

**计算公式：**

```
pass_probability = 0.4 * material_score
                 + 0.3 * (100 - history_impact)
                 + 0.3 * (100 - anomaly_impact)
```

---

## 数据与格式

### Q10: 医院信息 JSON 文件的完整格式是什么？

**示例：**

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

**必填字段：**

- `hospital_name`：医院名称
- `hospital_level`：医院等级（"三级" 或 "二级"）
- `bed_count`：床位数
- `staff_count`：员工总数

---

### Q11: 科室类型（dept_type）支持哪些值？

**支持的值：**

| 值 | 说明 |
|----|------|
| 临床 | 临床科室（如内科、外科） |
| 医技 | 医技科室（如检验科、放射科） |
| 辅助 | 辅助科室（如药剂科、营养科） |
| 管理 | 管理部门（如医务科、护理部） |

---

### Q12: 如何处理省市级差异？

**解决方案：**

在评审标准文件中添加地区字段：

```json
{
  "version": "广东省2023版",
  "level": "二级",
  "region": " Guangdong",
  "chapters": [...]
}
```

使用时指定对应的标准文件：

```bash
npm run cli -- generate \
  --input ./data/hospital.json \
  --standard ./data/standard-二级-广东.json
```

---

### Q13: 数据文件中的日期格式是什么？

**推荐格式：**

```
YYYY-MM-DD
```

**示例：**

```json
{
  "established_date": "2010-01-01",
  "annual_data": [
    {
      "year": 2025
    }
  ]
}
```

---

## API 与服务

### Q14: 如何启用 API 鉴权？

**解决方案：**

1. **配置 API Key：**

创建 `.env.production`:

```env
API_KEYS=your-api-key-1,another-api-key-2
```

2. **添加鉴权中间件：**

```typescript
// src/middleware/auth.ts
const API_KEYS = process.env.API_KEYS?.split(',') || [];

export function authenticate(req, res, next) {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey || !API_KEYS.includes(apiKey as string)) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  next();
}

// 在路由中使用
router.use('/api/', authenticate);
```

---

### Q15: API 的速率限制是多少？

**默认配置：**

- 窗口大小：15 分钟
- 最大请求：100 次/15 分钟

**自定义配置：**

```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 分钟
  max: parseInt(process.env.API_RATE_LIMIT || '100'),
  message: 'Too many requests from this IP, please try again later.'
});

app.use('/api/', limiter);
```

---

### Q16: 如何自定义 API 端口？

**解决方案：**

1. **使用环境变量：**

```bash
PORT=8080 npm start
```

2. **修改配置文件：**

```env
# .env
PORT=8080
```

3. **在 CLI 中指定：**

```bash
npx ts-node src/api/preview.ts --port 8080
```

---

### Q17: API 返回的数据格式是什么？

**成功响应：**

```json
{
  "success": true,
  "data": {
    "report_id": "pre_20260320120000",
    "hospital_name": "示例医院",
    "pass_probability": 85,
    "confidence_interval": {"min": 78, "max": 91},
    "high_priority_clauses": [],
    "risk_alerts": {...},
    "recommendations": []
  },
  "timestamp": "2026-03-20T12:00:00.000Z"
}
```

**错误响应：**

```json
{
  "success": false,
  "error": "错误描述",
  "timestamp": "2026-03-20T12:00:00.000Z"
}
```

---

## Web 界面

### Q18: Web 界面打不开，提示 "Cannot GET/"

**问题原因：**

- 静态文件未正确配置
- 服务未启动

**解决方案：**

1. **检查 dist 目录：**

```bash
ls -la dist/
```

2. **启动静态文件服务：**

```bash
npx http-server web -p 8080
```

3. **检查 Nginx 配置：**

```nginx
location / {
    root /path/to/audit-preview-generator/web;
    index index.html;
    try_files $uri $uri/ /index.html;
}
```

---

### Q19: Web 界面提交后无响应

**解决方案：**

1. **检查浏览器控制台：**

```
F12 → Console
```

2. **检查 API 服务：**

```bash
curl http://localhost:3000/health
```

3. **检查 CORS 配置：**

确保 API 服务的 CORS 配置包含 Web 界面的域名。

---

### Q20: 如何自定义 Web 界面主题？

**解决方案：**

编辑 `web/css/theme.css`:

```css
/* 主题配色 */
:root {
  --primary-color: #1890ff;
  --secondary-color: #0050b3;
  --background-color: #f5f7fa;
  --text-color: #333;
}

/* 修改主色调 */
--primary-color: #52c41a; /* 改为绿色 */
```

---

## 性能与优化

### Q21: 处理大型医院数据时内存不足

**解决方案：**

1. **增加 Node.js 内存限制：**

```bash
node --max-old-space-size=8192 dist/api/preview.js
```

2. **优化数据结构：**

只加载必要的科室数据，避免冗余信息。

3. **启用数据分页：**

```typescript
// 只加载前 N 个科室
const departments = hospital.departments.slice(0, 50);
```

---

### Q22: 报告生成太慢

**优化建议：**

1. **启用缓存：**

```typescript
// 缓存预加载的评审标准
const standardCache = new Map<string, StandardData>();

function loadStandardDatabase(path: string): StandardData {
  if (standardCache.has(path)) {
    return standardCache.get(path)!;
  }
  const data = loadFromFile(path);
  standardCache.set(path, data);
  return data;
}
```

2. **并行处理：**

```typescript
// 并行处理多个科室
const results = await Promise.all(
  departments.map(dept => processDepartment(dept))
);
```

3. **使用流式处理：**

对于大型文件，使用流式读取。

---

### Q23: 如何备份和恢复数据？

**备份脚本：**

```bash
#!/bin/bash

BACKUP_DIR="/backup/audit-preview"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_DIR"

# 备份数据
tar -czf "$BACKUP_DIR/data-$DATE.tar.gz" ./data

# 备份配置
cp .env "$BACKUP_DIR/.env-$DATE"

# 清理旧备份（保留 30 天）
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +30 -delete

echo "Backup completed: $BACKUP_DIR/data-$DATE.tar.gz"
```

**恢复数据：**

```bash
tar -xzf backup/data-20260320.tar.gz -C ./
```

---

## 错误排查

### Q24: 错误 "Cannot find module 'commander'"

**解决方案：**

```bash
npm install commander
```

如果已安装但仍报错，尝试：

```bash
rm -rf node_modules
npm install
```

---

### Q25: 错误 "EACCES: permission denied"

**解决方案：**

1. **修复权限：**

```bash
sudo chown -R $(whoami) $(npm config get prefix)/{lib/node_modules,bin,share}
```

2. **使用 nvm 管理 Node.js：**

```bash
nvm install --lts
nvm use --lts
```

---

### Q26: 如何查看详细日志？

**启用详细日志：**

```bash
# 设置日志级别
export LOG_LEVEL=debug

# 或在 .env 中
LOG_LEVEL=debug
```

**查看日志文件：**

```bash
tail -f logs/combined.log
```

---

### Q27: Docker 部署时端口已被占用

**解决方案：**

```bash
# 查看端口占用
lsof -i :3000

# 或使用 netstat
netstat -tulpn | grep :3000

# 更改端口映射
docker run -d -p 8080:3000 --name audit-preview audit-preview-generator
```

---

### Q28: 容器启动后立即退出

**排查步骤：**

1. **查看容器日志：**

```bash
docker logs audit-preview
```

2. **检查入口点：**

确保 Dockerfile 中的 CMD 正确：

```dockerfile
CMD ["node", "dist/api/preview.js"]
```

3. **手动运行测试：**

```bash
docker run -it --rm audit-preview-generator sh
node dist/api/preview.js
```

---

### Q29: MySQL 连接错误（如使用 MySQL）

**解决方案：**

```bash
# 检查 MySQL 服务
systemctl status mysql

# 允许远程连接
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
# 注释掉 bind-address = 127.0.0.1

# 重启 MySQL
sudo systemctl restart mysql

# 授权远程访问
mysql -u root -p
GRANT ALL PRIVILEGES ON *.* TO 'user'@'%' IDENTIFIED BY 'password';
FLUSH PRIVILEGES;
```

---

### Q30: Webpack 构建失败（如使用前端框架）

**解决方案：**

```bash
# 清理构建缓存
rm -rf dist .cache

# 重新构建
npm run build

# 检查 TypeScript 配置
npx tsc --noEmit
```

---

## 更多帮助

- [查看文档](./)
- [报告 Issue](https://github.com/your-repo/issues)
- [加入讨论组](https://github.com/your-repo/discussions)
