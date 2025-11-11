const validateStoryboardRequest = (req, res, next) => {
    const { text, duration, style } = req.body;
    const errors = [];

    // 验证文本内容
    if (!text || typeof text !== 'string') {
        errors.push('text is required and must be a string');
    } else if (text.trim().length < 10) {
        errors.push('text must be at least 10 characters long');
    } else if (text.length > 2000) {
        errors.push('text must not exceed 2000 characters');
    }

    // 验证时长
    if (duration && (typeof duration !== 'number' || duration < 30 || duration > 300)) {
        errors.push('duration must be a number between 30 and 300 seconds');
    }

    // 验证风格
    const validStyles = ['cinematic', 'documentary', 'commercial', 'artistic', 'minimal'];
    if (style && !validStyles.includes(style)) {
        errors.push(`style must be one of: ${validStyles.join(', ')}`);
    }

    if (errors.length > 0) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors
        });
    }

    next();
};

module.exports = {
    validateStoryboardRequest
};
