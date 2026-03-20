# 部署文档 - 飞行检查预告生成器

## 目录

- [快速部署](#快速部署)
- [本地开发部署](#本地开发部署)
- [生产环境部署](#生产环境部署)
- [Docker 部署](#docker-部署)
- [云平台部署](#云平台部署)
- [性能优化](#性能优化)
- [安全配置](#安全配置)
- [监控与日志](#监控与日志)
- [扩容与高可用](#扩容与高可用)

---

## 快速部署

### 环境要求

- Node.js 18+ LTS
- npm 8+ 或 pnpm 7+
- 8GB+ 内存
- 10GB+ 可用磁盘空间

### 一键部署脚本

**Windows (PowerShell):**

```powershell
.\deploy.ps1 -Environment development
```

**Linux/Mac (Bash):**

```bash
./deploy.sh --env development
```

### 手动部署步骤

```bash
# 1. 克隆或复制项目
git clone <repository-url>
cd audit-preview-generator

# 2. 安装依赖
npm install

# 3. 构建项目
npm run build

# 4. 配置环境变量（可选）
cp .env.example .env
# 编辑 .env 文件

# 5. 运行服务
npm run start
```

---

## 本地开发部署

### 开发环境配置

```bash
# 安装依赖
npm install

# 运行开发服务器（自动重启）
npm run dev

# 或使用 ts-node
npx ts-node src/index.ts
```

### 开发配置文件

创建 `.env.development`:

```env
NODE_ENV=development
PORT=3000
LOG_LEVEL=debug
API_CORS_ORIGIN=http://localhost:8080
```

### 调试配置

#### VS Code

创建 `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Launch API Server",
      "program": "${workspaceFolder}/src/api/preview.ts",
      "outFiles": ["${workspaceFolder}/dist/**/*.js"],
      "skipFiles": ["<node_internals>/**"],
      "env": {
        "NODE_ENV": "development"
      }
    }
  ]
}
```

---

## 生产环境部署

### 环境要求

| 组件 | 最低配置 | 推荐配置 |
|------|----------|----------|
| Node.js | 18.x | 20.x |
| 内存 | 4GB | 8GB+ |
| CPU | 2核 | 4核+ |
| 磁盘 | 10GB | 50GB+ SSD |

### 基础部署

#### 1. 安装依赖

```bash
npm ci --production
```

#### 2. 构建项目

```bash
npm run build
```

#### 3. 配置环境变量

创建 `.env.production`:

```env
# 服务配置
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# 日志配置
LOG_LEVEL=info
LOG_DIR=./logs

# 性能配置
MAX_PREVIEW_CACHE=100
CACHE_TTL=3600
```

#### 4. 启动服务

**使用 npm:**

```bash
npm start
```

**使用 pm2（推荐）:**

```bash
# 安装 pm2
npm install -g pm2

# 启动服务
pm2 start dist/api/preview.js --name audit-preview --instances 2

# 保存进程配置
pm2 save

# 设置开机自启
pm2 startup
```

**使用 forever:**

```bash
npm install -g forever
forever start -l forever.log -o out.log -e err.log dist/api/preview.js
```

### Nginx 反向代理配置

```nginx
upstream audit_preview {
    server 127.0.0.1:3000;
}

server {
    listen 80;
    server_name api.example.com;

    # 响应头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # 日志
    access_log /var/log/nginx/nginx.vhost.access.log;
    error_log /var/log/nginx/nginx.vhost.error.log;

    # 代理配置
    location / {
        proxy_pass http://audit_preview;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # 超时设置
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;

        # 缓存设置
        proxy_cache_valid 200 302 10m;
        proxy_cache_valid 404 1m;
    }

    # 健康检查端点
    location /health {
        proxy_pass http://audit_preview;
        access_log off;
    }
}
```

---

## Docker 部署

### 构建镜像

**使用 Dockerfile:**

```dockerfile
FROM node:20-alpine

# 安装依赖
RUN apk add --no-cache libc6-compat

WORKDIR /app

# 复制依赖
COPY package*.json ./
RUN npm ci --production

# 复制源代码
COPY dist/ ./dist/
COPY data/ ./data/
COPY web/ ./web/

# 创建非 root 用户
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# 修改目录权限
RUN chown -R nodejs:nodejs /app

USER nodejs

# 暴露端口
EXPOSE 3000

# 启动命令
CMD ["node", "dist/api/preview.js"]
```

**构建镜像:**

```bash
docker build -t audit-preview-generator:latest .
```

### 运行容器

```bash
# 基本运行
docker run -d \
  --name audit-preview \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -v $(pwd)/output:/app/output \
  -v $(pwd)/logs:/app/logs \
  -e NODE_ENV=production \
  audit-preview-generator:latest

# 使用 docker-compose
docker-compose up -d
```

### docker-compose.yml

```yaml
version: '3.8'

services:
  audit-preview:
    image: audit-preview-generator:latest
    container_name: audit-preview
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
      - ./output:/app/output
      - ./logs:/app/logs
    environment:
      - NODE_ENV=production
      - LOG_LEVEL=info
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

### Docker Compose 多服务部署

```yaml
version: '3.8'

services:
  # API 服务
  audit-preview:
    image: audit-preview-generator:latest
    container_name: audit-preview-api
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
      - ./output:/app/output
    environment:
      - NODE_ENV=production
    depends_on:
      - redis
    restart: unless-stopped

  # Redis 缓存
  redis:
    image: redis:7-alpine
    container_name: audit-preview-redis
    volumes:
      - redis-data:/data
    restart: unless-stopped

  # Nginx 反向代理
  nginx:
    image: nginx:alpine
    container_name: audit-preview-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/nginx/certs:ro
    depends_on:
      - audit-preview
    restart: unless-stopped

volumes:
  redis-data:
```

---

## 云平台部署

### 阿里云部署

#### 方案 1：ECS 部署

```bash
# 1. 创建 ECS 实例
# - Ubuntu 22.04 64位
# - 4核8GB 或更高

# 2. 安装 Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# 3. 部署项目
git clone <repository-url>
cd audit-preview-generator
npm install
npm run build

# 4. 启动服务
npm start &
```

#### 方案 2：容器服务 ACK

使用阿里云容器服务部署 Docker 镜像。

#### 方案 3：Serverless 函数计算

适用于低频使用场景，按需付费。

---

### 腾讯云部署

#### COS + SCF 方案

1. 将项目打包为 zip
2. 上传到 COS
3. 配置 SCF 触发器
4. 设置 API 网关暴露 HTTP 接口

---

### AWS 部署

#### 方案 1：EC2 部署

```bash
# 启动 EC2 实例
# OS: Amazon Linux 2
# Instance: t3.medium (2核4GB)

# 安装 Node.js
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo yum install -y nodejs

# 部署
git clone <repository-url>
cd audit-preview-generator
npm install
npm run build

# 启动服务
pm2 start dist/api/preview.js
```

#### 方案 2：ECS + ECR

1. 构建 Docker 镜像
2. 推送到 ECR
3. 创建 ECS 集群
4. 部署服务

---

### GitHub Codespaces（开发）

```yaml
# .devcontainer/devcontainer.json
{
  "name": "Audit Preview Generator",
  "image": "mcr.microsoft.com/vscode/devcontainers/javascript-node:20",
  "features": {
    "ghcr.io/devcontainers/features/node:1": {
      "version": "20"
    }
  },
  "postCreateCommand": "npm ci",
  "customizations": {
    "vscode": {
      "settings": {
        "terminal.integrated.profiles.linux": {
          "bash": {
            "path": "/bin/bash"
          }
        }
      }
    }
  }
}
```

---

## 性能优化

### 1. 内存优化

```javascript
// src/config/memory.ts
export const MEMORY_CONFIG = {
  // 最大缓存报告数
  MAX_CACHE: 100,
  // 缓存过期时间（秒）
  CACHE_TTL: 3600,
  // 最大并发请求数
  MAX_CONCURRENT: 10,
  // 单次处理最大数据大小（MB）
  MAX_PAYLOAD_SIZE: 50
};
```

### 2. 数据库优化

使用 Redis 缓存频繁访问的数据：

```typescript
import Redis from 'ioredis';

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD
});

// 缓存评审标准
await redis.set('standard:三级', JSON.stringify(standard), 'EX', 3600);
```

### 3. 文件优化

```nginx
# Nginx 静态文件缓存
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
    proxy_pass http://audit_preview;
    expires 30d;
    add_header Cache-Control "public, immutable";
}
```

### 4. 压缩配置

```nginx
# 启用 Gzip 压缩
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_min_length 1000;
gzip_types
    text/plain
    text/css
    text/xml
    application/json
    application/javascript
    application/xml
    application/x-javascript;
```

---

## 安全配置

### 1. HTTPS 配置

**Nginx 配置:**

```nginx
server {
    listen 443 ssl http2;
    server_name api.example.com;

    ssl_certificate /etc/nginx/certs/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256';
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;

    # HSTS
    add_header Strict-Transport-Security "max-age=31536000" always;
}
```

### 2. API Key 鉴权（可选）

```typescript
// src/middleware/auth.ts
const API_KEYS = process.env.API_KEYS?.split(',') || [];

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const apiKey = req.headers['x-api-key'] as string;

  if (!apiKey || !API_KEYS.includes(apiKey)) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  next();
}
```

### 3. CORS 配置

```typescript
import cors from 'cors';

const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:8080'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  maxAge: 86400
};

app.use(cors(corsOptions));
```

### 4. 速率限制

```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 分钟
  max: 100, // 限制 100 个请求
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', limiter);
```

---

## 监控与日志

### 日志配置

```typescript
// src/utils/logger.ts
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error'
    }),
    new winston.transports.File({
      filename: 'logs/combined.log'
    })
  ]
});
```

### 监控端点

```typescript
// GET /api/health
{
  "status": "ok",
  "uptime": 3600,
  "memory": {
    "heapUsed": "50MB",
    "heapTotal": "100MB"
  },
  "cache": {
    "size": 45,
    "hits": 1234,
    "misses": 56
  }
}
```

### 集成 Prometheus（可选）

```typescript
import client from 'prom-client';

const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics({ timeout: 5000 });

// 暴露指标端点
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
```

---

## 扩容与高可用

### 横向扩容

```bash
# 启动多个实例
pm2 start dist/api/preview.js --name audit-preview --instances 4

# 配合 Nginx 负载均衡
upstream audit_preview {
    server 127.0.0.1:3000;
    server 127.0.0.1:3001;
    server 127.0.0.1:3002;
    server 127.0.0.1:3003;
}
```

### 数据持久化

**建设议使用数据库存储：**

```typescript
// 使用 PostgreSQL 存储
import { Pool } from 'pg';

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD
});
```

### 备份策略

```bash
# 每日备份脚本
#!/bin/bash
BACKUP_DIR="/backup/audit-preview"
DATE=$(date +%Y%m%d)

# 备份数据
tar -czf ${BACKUP_DIR}/data-${DATE}.tar.gz ./data

# 删除旧备份（保留 30 天）
find ${BACKUP_DIR} -name "*.tar.gz" -mtime +30 -delete
```

---

## 故障恢复

### 常见故障处理

#### 1. 服务无法启动

```bash
# 检查日志
tail -f logs/error.log

# 检查端口占用
lsof -i :3000
```

#### 2. 内存溢出

```bash
# 增加 Node.js 内存限制
node --max-old-space-size=4096 dist/api/preview.js

# 或设置 pm2 配置
pm2 start dist/api/preview.js --max-memory-restart 2G
```

#### 3. 数据库连接失败

```bash
# 检查数据库连接
nc -zv <db-host> <db-port>

# 检查防火墙
ufw status
```

### HAProxy 配置（可选）

```haproxy
global
    log /dev/log local0
    maxconn 4096
    daemon

defaults
    mode http
    timeout connect 5000ms
    timeout client 50000ms
    timeout server 50000ms
    option httplog
    option dontlognull

frontend http_front
    bind *:80
    default_backend http_back

backend http_back
    balance roundrobin
    server server1 127.0.0.1:3000 check
    server server2 127.0.0.1:3001 check
    server server3 127.0.0.1:3002 check
    server server4 127.0.0.1:3003 check
```
