const express = require('express');
const openRouterService = require('../services/openRouterService');
const { validateStoryboardRequest } = require('../middleware/validation');
const router = express.Router();


// API版本信息
router.get('/', (req, res) => {
    res.json({
        message: 'LumServer API',
        version: '1.0.0',
        docs: '/api/docs',
        endpoints: {
            health: '/health',
            models: '/models',
            storyboard: '/storyboard/generate',
            image: '/image/generate'
        }
    });
});

// 获取可用模型列表
router.get('/models', async (req, res) => {
    try {
        const models = await openRouterService.listModels();
        
        res.json({
            success: true,
            data: {
                models: models,
                total_count: models.length,
                retrieved_at: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('List Models Error:', error.message);
        res.status(500).json({
            error: 'Failed to retrieve models',
            message: error.message
        });
    }
});

// 分镜生成端点
router.post('/storyboard/generate', validateStoryboardRequest, async (req, res) => {
    try {
        const { text, style = 'cinematic', duration = 60 } = req.body;
        
        const storyboard = await openRouterService.generateStoryboard({
            text,
            style,
            duration
        });
        console.log('Generated Storyboard:', storyboard);

        res.json({
            success: true,
            data: {
                input_text: text,
                duration_seconds: duration,
                style: style,
                scenes: storyboard.scenes,
                total_scenes: storyboard.scenes.length,
                generated_at: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Storyboard Generation Error:', error.message);
        res.status(500).json({
            error: 'Failed to generate storyboard',
            message: error.message
        });
    }
});

router.post('/image/generate', async (req, res) => {
    try {
        const { prompt, style = 'realistic', size = '1024x1024', count = 1, format = 'url' } = req.body;
        const result = await openRouterService.generateImage({ prompt, style, size, count, format });
        const images = Array.isArray(result) ? result : [result];

        res.json({
            success: true,
            data: {
                prompt,
                style,
                size,
                requested_count: count,
                returned_count: images.length,
                format,
                images,
                generated_at: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Image Generation Error:', error.message);
        res.status(500).json({
            error: 'Failed to generate image',
            message: error.message
        });
    }
});

module.exports = router;