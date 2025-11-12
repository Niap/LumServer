# LumServer

基于Node.js和Express的HTTP服务端项目，提供分镜脚本生成和图像生成的REST API服务。

## 特性

- ✅ Express.js HTTP服务框架
- ✅ 模块化路由结构
- ✅ 错误处理中间件
- ✅ 环境配置管理
- ✅ 日志记录（Winston）
- ✅ CORS支持
- ✅ 请求验证
- ✅ 速率限制
- ✅ 安全中间件（Helmet）
- ✅ PostgreSQL数据库支持
- ✅ OpenRouter AI服务集成
- ✅ 单元测试（Jest）
- ✅ 代码规范（ESLint）

## 技术栈

- **运行时**: Node.js 16+
- **框架**: Express.js
- **数据库**: PostgreSQL
- **AI服务**: OpenRouter API
- **日志**: Winston
- **测试**: Jest + Supertest
- **代码规范**: ESLint
- **安全**: Helmet, CORS, Rate Limiting

## 快速开始

### 安装依赖

```bash
npm install
```

### 环境配置

复制环境变量文件并根据需要修改：

```bash
cp .env.example .env
```

### 启动数据库（Docker）

```bash
docker-compose up postgres -d
```

### 启动开发服务器

```bash
npm run dev
```

服务器将在 http://localhost:3000 启动。

### 生产环境启动

```bash
npm start
```

## API接口

### 基础接口

| 方法 | 路径 | 描述 | 响应 |
|------|------|------|------|
| GET | `/health` | 健康检查 | 服务器和数据库状态 |
| GET | `/api` | API信息 | 版本信息和端点列表 |

### AI模型

| 方法 | 路径 | 描述 | 参数 |
|------|------|------|------|
| GET | `/api/models` | 获取可用AI模型列表 | 无 |

### 分镜脚本生成

| 方法 | 路径 | 描述 | 参数 |
|------|------|------|------|
| POST | `/api/storyboard/generate` | 生成分镜脚本（异步） | `text`, `style`, `duration`, `title`, `description` |
| GET | `/api/storyboard/:id` | 获取分镜详情 | 路径参数：`id` |
| GET | `/api/storyboard/:id/status` | 查询分镜生成状态 | 路径参数：`id` |

#### 分镜生成请求示例

```bash
curl -X POST http://localhost:3000/api/storyboard/generate \
  -H "Content-Type: application/json" \
  -d '{
    "text": "一个关于咖啡的温馨故事",
    "style": "cinematic",
    "duration": 60,
    "title": "Coffee Story",
    "description": "温馨的咖啡故事分镜"
  }'
```

#### 分镜生成响应示例

```json
{
  "success": true,
  "data": {
    "id": 1,
    "status": "pending",
    "message": "Storyboard generation started",
    "input_text": "一个关于咖啡的温馨故事",
    "style": "cinematic",
    "duration_seconds": 60,
    "polling_url": "/api/storyboard/1/status",
    "created_at": "2024-01-01T12:00:00.000Z"
  }
}
```

### 图像生成

| 方法 | 路径 | 描述 | 参数 |
|------|------|------|------|
| POST | `/api/image/generate` | 生成图像 | `prompt`, `style`, `size`, `count`, `format` |

#### 图像生成请求示例

```bash
curl -X POST http://localhost:3000/api/image/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "low-motion shot of coffee cup tipping over on a laptop keyboard in a dark apartment, droplets suspended in air",
    "style": "realistic",
    "size": "1024x1024"
  }'
```

## 参数说明

### 分镜生成参数

| 参数 | 类型 | 必需 | 默认值 | 描述 |
|------|------|------|--------|------|
| text | string | 是 | - | 用于生成分镜的文本内容（10-2000字符） |
| style | string | 否 | cinematic | 分镜风格（cinematic, documentary, commercial, artistic, minimal） |
| duration | number | 否 | 60 | 总时长（30-300秒） |
| title | string | 否 | - | 分镜标题 |
| description | string | 否 | - | 分镜描述 |

### 图像生成参数

| 参数 | 类型 | 必需 | 默认值 | 描述 |
|------|------|------|--------|------|
| prompt | string | 是 | - | 图像生成提示词 |
| style | string | 否 | realistic | 图像风格 |
| size | string | 否 | 1024x1024 | 图像尺寸 |
| count | number | 否 | 1 | 生成数量 |
| format | string | 否 | url | 返回格式 |

## 分镜状态说明

- `pending` - 生成请求已接收，等待处理
- `processing` - 正在生成中
- `completed` - 生成完成
- `failed` - 生成失败

## 测试

运行所有测试：

```bash
npm test
```

## 代码规范

检查代码规范：

```bash
npm run lint
```

自动修复代码规范问题：

```bash
npm run lint:fix
```

## 项目结构

```
├── src/                    # 源码目录
│   ├── config/            # 配置文件
│   ├── middleware/        # 中间件
│   ├── routes/            # 路由定义
│   ├── services/          # 服务层
│   ├── utils/             # 工具函数
│   └── index.js           # 入口文件
├── tests/                 # 测试文件
├── logs/                  # 日志文件
├── images/                # 生成的图像文件
├── postgreData/           # PostgreSQL数据文件
├── .env.example           # 环境变量示例
├── docker-compose.yml     # Docker编排文件
├── init.sql               # 数据库初始化脚本
└── package.json           # 项目配置
```

## 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| PORT | 服务器端口 | 3000 |
| NODE_ENV | 运行环境 | development |
| OPENROUTER_API_KEY | OpenRouter API密钥 | - |
| DB_HOST | 数据库主机 | localhost |
| DB_PORT | 数据库端口 | 5432 |
| DB_NAME | 数据库名称 | lumserver |
| DB_USER | 数据库用户 | lumserver |
| DB_PASSWORD | 数据库密码 | lumserver_password |

## 部署

### Docker Compose部署

```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps
```

### 单独部署

```bash
# 构建镜像
docker build -t lumserver .

# 运行容器
docker run -p 3000:3000 -e OPENROUTER_API_KEY=your_key lumserver
```

## 许可证

本项目使用 MIT 许可证。