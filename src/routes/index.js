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

// 获取指定分镜
router.get('/storyboard/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const storyboard = await openRouterService.getStoryboard(id);
        if (!storyboard) {
            return res.status(404).json({
                error: 'Storyboard not found',
                message: `No storyboard found with id ${id}`
            });
        }
        res.json({
            success: true,
            data: {
                id,
                scenes: storyboard.scenes || [],
                total_scenes: (storyboard.scenes || []).length,
                style: storyboard.style,
                duration_seconds: storyboard.duration,
                retrieved_at: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Get Storyboard Error:', error.message);
        res.status(500).json({
            error: 'Failed to retrieve storyboard',
            message: error.message
        });
    }
});

// 分镜生成端点 (现在使用异步生成)
router.post('/storyboard/generate', validateStoryboardRequest, async (req, res) => {
    try {
        const { text, style = 'cinematic', duration = 60, title, description } = req.body;
        
        const result = await openRouterService.generateStoryboard({
            text,
            style,
            duration,
            title,
            description
        });

        res.json({
            success: true,
            data: {
                id: result.id,
                status: result.status,
                message: result.message,
                input_text: text,
                style,
                duration_seconds: duration,
                polling_url: `/api/storyboard/${result.id}/status`,
                created_at: result.created_at
            }
        });
    } catch (error) {
        console.error('Storyboard Generation Error:', error.message);
        res.status(500).json({
            error: 'Failed to start storyboard generation',
            message: error.message
        });
    }
});

// 分镜状态查询端点
router.get('/storyboard/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const storyboard = await openRouterService.getStoryboard(id);
        
        if (!storyboard) {
            return res.status(404).json({
                error: 'Storyboard not found',
                message: `No storyboard found with id ${id}`
            });
        }

        const responseData = {
            success: true,
            data: {
                id: storyboard.id,
                status: storyboard.status || 'unknown',
                title: storyboard.title,
                description: storyboard.description,
                style: storyboard.style,
                duration_seconds: storyboard.duration,
                created_at: storyboard.created_at,
                updated_at: storyboard.updated_at
            }
        };

        // 只有在completed状态时才返回scenes
        if (storyboard.status === 'completed') {
            responseData.data.scenes = storyboard.scenes || [];
            responseData.data.total_scenes = (storyboard.scenes || []).length;
        }

        res.json(responseData);
    } catch (error) {
        console.error('Get Storyboard Status Error:', error.message);
        res.status(500).json({
            error: 'Failed to retrieve storyboard status',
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