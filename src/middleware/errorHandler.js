const { logger } = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
    // 记录错误日志
    logger.error(`错误: ${err.message}`, {
        stack: err.stack,
        url: req.originalUrl,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent')
    });

    // 默认错误信息
    let status = 500;
    let message = '服务器内部错误';

    // 根据错误类型设置状态码和消息
    if (err.name === 'ValidationError') {
        status = 400;
        message = '请求参数验证失败';
    } else if (err.name === 'UnauthorizedError') {
        status = 401;
        message = '未授权访问';
    } else if (err.name === 'CastError') {
        status = 400;
        message = '无效的ID格式';
    } else if (err.code === 11000) {
        status = 400;
        message = '数据已存在';
    } else if (err.status) {
        status = err.status;
        message = err.message;
    }

    // 开发环境下返回详细错误信息
    const errorResponse = {
        error: message,
        timestamp: new Date().toISOString(),
        path: req.originalUrl
    };

    // 只在开发环境下返回堆栈信息
    if (process.env.NODE_ENV === 'development') {
        errorResponse.stack = err.stack;
        errorResponse.details = err.message;
    }

    res.status(status).json(errorResponse);
};

module.exports = errorHandler;