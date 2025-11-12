const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { logger } = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');
const postgresService = require('./services/postgresService');

const app = express();
const PORT = process.env.PORT || 3000;

// 初始化数据库连接
async function initializeDatabase() {
    try {
        logger.info('正在初始化数据库连接...');
        await postgresService.initialize();
        logger.info('数据库连接初始化成功');
    } catch (error) {
        logger.error('数据库连接初始化失败:', error.message);
        process.exit(1);
    }
}

// 安全中间件
app.use(helmet());

// CORS配置
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true
}));

// 请求日志
app.use(morgan('combined', {
    stream: { write: message => logger.info(message.trim()) }
}));

// 请求解析
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 速率限制
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100, // 限制每个IP 15分钟内最多100个请求
    message: {
        error: '请求过于频繁，请稍后再试'
    }
});
app.use(limiter);

// 路由
app.use('/api', routes);

// 健康检查
app.get('/health', async (req, res) => {
    try {
        const dbHealth = await postgresService.healthCheck();
        res.json({
            status: 'OK',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            database: dbHealth
        });
    } catch (error) {
        res.status(500).json({
            status: 'ERROR',
            timestamp: new Date().toISOString(),
            error: error.message
        });
    }
});

// 404处理
app.use('*', (req, res) => {
    res.status(404).json({
        error: '接口不存在',
        path: req.originalUrl
    });
});

// 错误处理中间件
app.use(errorHandler);

// 启动服务器
async function startServer() {
    try {
        // 先初始化数据库
        await initializeDatabase();
        
        // 启动HTTP服务器
        app.listen(PORT, () => {
            logger.info(`服务器启动成功，端口: ${PORT}`);
            logger.info(`环境: ${process.env.NODE_ENV || 'development'}`);
        });
    } catch (error) {
        logger.error('服务器启动失败:', error.message);
        process.exit(1);
    }
}

// 优雅关闭
async function gracefulShutdown() {
    logger.info('正在关闭服务器...');
    try {
        await postgresService.close();
        logger.info('数据库连接已关闭');
        process.exit(0);
    } catch (error) {
        logger.error('关闭服务器时发生错误:', error.message);
        process.exit(1);
    }
}

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// 启动应用
startServer();

module.exports = app;