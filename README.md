# LumServer

基于Node.js和Express的HTTP服务端项目，提供RESTful API服务。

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
- ✅ 单元测试（Jest）
- ✅ 代码规范（ESLint）

## 技术栈

- **运行时**: Node.js 16+
- **框架**: Express.js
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

- `GET /health` - 健康检查
- `GET /api` - API信息

### 用户管理

- `GET /api/users` - 获取用户列表（支持分页）
- `GET /api/users/:id` - 获取单个用户
- `POST /api/users` - 创建用户
- `PUT /api/users/:id` - 更新用户
- `DELETE /api/users/:id` - 删除用户

### 认证

- `POST /api/auth/login` - 用户登录
- `POST /api/auth/register` - 用户注册
- `GET /api/auth/profile` - 获取用户信息
- `POST /api/auth/logout` - 用户登出

## 测试

运行所有测试：

```bash
npm test
```

运行测试并生成覆盖率报告：

```bash
npm run test:coverage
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
│   ├── utils/             # 工具函数
│   └── index.js           # 入口文件
├── tests/                 # 测试文件
├── logs/                  # 日志文件
├── .env.example           # 环境变量示例
├── .eslintrc.json         # ESLint配置
├── jest.config.js         # Jest配置
└── package.json           # 项目配置
```

## 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| PORT | 服务器端口 | 3000 |
| NODE_ENV | 运行环境 | development |
| CORS_ORIGIN | CORS允许的源 | * |
| LOG_LEVEL | 日志级别 | info |

## 开发指南

### 添加新路由

1. 在 `src/routes/` 目录下创建新的路由文件
2. 在 `src/routes/index.js` 中注册新路由
3. 添加相应的测试文件

### 添加中间件

1. 在 `src/middleware/` 目录下创建中间件文件
2. 在需要的地方引入并使用

### 日志记录

使用 `src/utils/logger.js` 中的logger实例：

```javascript
const { logger } = require('./utils/logger');

logger.info('信息日志');
logger.error('错误日志');
logger.debug('调试日志');
```

## 部署

### Docker部署

```bash
# 构建镜像
docker build -t lumserver .

# 运行容器
docker run -p 3000:3000 lumserver
```

### PM2部署

```bash
# 安装PM2
npm install -g pm2

# 启动应用
pm2 start src/index.js --name lumserver

# 查看状态
pm2 status
```

## 贡献指南

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

## 许可证

本项目使用 MIT 许可证。详见 [LICENSE](LICENSE) 文件。