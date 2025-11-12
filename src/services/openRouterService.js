const axios = require('axios');
const config = require('../config/config');
const StoryBoard = require('../utils/storyBoard');
const fs = require('fs').promises;
const path = require('path');
const postgresService = require('./postgresService');

class OpenRouterService {
    constructor() {
        this.baseURL = 'https://openrouter.ai/api/v1';
        this.apiKey = config.openRouter.apiKey;
        this.appName = config.openRouter.appName || 'LumServer';
        this.storyBoard = new StoryBoard();
    }

    async chatCompletion(params) {
        try {
            const response = await axios.post(
                `${this.baseURL}/chat/completions`,
                {
                    model: params.model,
                    messages: params.messages,
                    max_tokens: params.max_tokens,
                    temperature: params.temperature || 0.7
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'X-Title': this.appName,
                        'Content-Type': 'application/json'
                    }
                }
            );

            return response.data;
        } catch (error) {
            if (error.response) {
                throw new Error(`OpenRouter API Error: ${error.response.status} - ${error.response.data.error?.message || 'Unknown error'}`);
            } else if (error.request) {
                throw new Error('Network error: Unable to reach OpenRouter API');
            } else {
                throw new Error(`Request setup error: ${error.message}`);
            }
        }
    }

    async listModels() {
        try {
            const response = await axios.get(`${this.baseURL}/models`, {
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`
                }
            });
            return response.data;
        } catch (error) {
            throw new Error(`Failed to fetch models: ${error.message}`);
        }
    }

    async getStoryboard(id) {
        try {
            if (!id) throw new Error('Storyboard ID is required');
            const storyboard = await postgresService.getStoryboardById(id);
            if (!storyboard) throw new Error('Storyboard not found');
            return {
                success: true,
                id: storyboard.id,
                title: storyboard.title,
                description: storyboard.description,
                style: storyboard.style,
                duration: storyboard.duration,
                scenes: storyboard.scenes,
                created_at: storyboard.created_at,
                updated_at: storyboard.updated_at
            };
        } catch (error) {
            throw new Error(`Get storyboard failed: ${error.message}`);
        }
    }

    async generateStoryboard(params) {
        try {
            // 立即创建一个pending状态的storyboard记录
            const validatedParams = this.storyBoard.validateParams(params);
            
            const pendingStoryboard = {
                title: params.title || `Storyboard - ${new Date().toISOString()}`,
                description: params.description || validatedParams.text.substring(0, 255),
                style: validatedParams.style,
                duration: validatedParams.duration,
                scenes: [],
                status: 'pending'
            };

            const savedRecord = await postgresService.saveStoryboard(pendingStoryboard);
            console.log(`Created pending storyboard with ID: ${savedRecord.id}`);

            // 异步处理生成，不等待结果
            this.processStoryboardGeneration(savedRecord.id, params).catch(error => {
                console.error(`Background storyboard generation failed for ID ${savedRecord.id}:`, error.message);
            });

            return {
                id: savedRecord.id,
                status: 'pending',
                message: 'Storyboard generation started',
                created_at: savedRecord.created_at
            };
        } catch (error) {
            throw new Error(`Failed to start storyboard generation: ${error.message}`);
        }
    }

    async processStoryboardGeneration(storyboardId, params) {
        try {
            // 更新状态为processing
            await postgresService.updateStoryboard(storyboardId, { status: 'processing' });

            // 验证和规范化参数
            const validatedParams = this.storyBoard.validateParams(params);
            
            // 构建提示词
            const prompt = this.storyBoard.buildPrompt(validatedParams.text, {
                style: validatedParams.style,
                duration: validatedParams.duration,
                ...params.options
            });

            console.log(`Processing storyboard ${storyboardId} with prompt:`, prompt);
            
            // 获取配置
            const storyBoardConfig = this.storyBoard.getConfig(params.options);
            
            // 动态构建系统提示
            const systemPrompt = `You are a professional storyboard artist and director. Generate detailed storyboards for video production with precise formatting.

            CRITICAL REQUIREMENTS:
            1. Return ONLY valid JSON format
            2. Follow all parameter constraints exactly as specified in the user prompt
            3. Ensure all required fields are present
            4. Use only allowed values for constrained parameters

            Parameter constraints:
            ${this.buildParameterConstraints()}`;
            
            const response = await this.chatCompletion({
                model: storyBoardConfig.model,
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                max_tokens: storyBoardConfig.maxTokens,
                temperature: storyBoardConfig.temperature
            });

            const result = this.storyBoard.formatResponse(response.choices[0].message.content);
            
            // 动态验证结果
            this.validateStoryboardResult(result);
            
            // 更新数据库记录为completed状态
            await postgresService.updateStoryboard(storyboardId, {
                scenes: result.scenes,
                status: 'completed'
            });

            console.log(`Storyboard ${storyboardId} generation completed successfully`);
        } catch (error) {
            console.error(`Storyboard ${storyboardId} generation failed:`, error.message);
            
            // 更新状态为failed
            await postgresService.updateStoryboard(storyboardId, {
                status: 'failed',
                description: `Generation failed: ${error.message}`
            });
        }
    }

    buildParameterConstraints() {
        const parameters = this.storyBoard.getParameters();
        return Object.entries(parameters)
            .map(([key, param]) => {
                let constraint = `- ${key}: ${param.description}`;
                if (param.options) {
                    constraint += ` (allowed: ${param.options.join(', ')})`;
                }
                if (param.min !== undefined || param.max !== undefined) {
                    constraint += ` (range: ${param.min || 'any'}-${param.max || 'any'})`;
                }
                if (param.required) {
                    constraint += ` (required)`;
                }
                return constraint;
            })
            .join('\n');
    }

    validateStoryboardResult(result) {
        if (!result.scenes || !Array.isArray(result.scenes)) {
            throw new Error('Invalid storyboard format: scenes array missing');
        }

        const parameters = this.storyBoard.getParameters();

        result.scenes.forEach((scene, index) => {
            Object.entries(parameters).forEach(([key, param]) => {
                // 验证可选值约束
                if (param.options && scene[key] && !param.options.includes(scene[key])) {
                    console.warn(`Scene ${index + 1}: Invalid ${key} '${scene[key]}', using default '${param.default}'`);
                    scene[key] = param.default;
                }

                // 验证数值范围约束
                if (param.type === 'number' && scene[key] !== undefined) {
                    const value = scene[key];
                    if (param.min !== undefined && value < param.min) {
                        console.warn(`Scene ${index + 1}: ${key} ${value} below minimum ${param.min}, adjusting`);
                        scene[key] = param.min;
                    }
                    if (param.max !== undefined && value > param.max) {
                        console.warn(`Scene ${index + 1}: ${key} ${value} above maximum ${param.max}, adjusting`);
                        scene[key] = param.max;
                    }
                }
            });
        });

        return result;
    }

    async generateImage(params) {
        try {
            // 先查询数据库是否已有相同prompt的图片
            const existingImages = await postgresService.getImagesByPrompt(params.prompt);
            
            if (existingImages && existingImages.length > 0) {
                console.log(`Found ${existingImages.length} existing images for prompt: "${params.prompt}"`);
                
                return {
                    success: true,
                    model: 'cached',
                    prompt: params.prompt,
                    images: existingImages.map(img => ({
                        id: img.id,
                        filename: img.filename,
                        path: img.path,
                        prompt: img.prompt,
                        size: img.size,
                        type: img.type,
                        model: img.model,
                        created_at: img.created_at
                    })),
                    total_images: existingImages.length,
                    cached: true
                };
            }

            const imageModel = 'google/gemini-2.5-flash-image-preview';
            
            const imagePrompt = `Generate an image: ${params.prompt}`;
            
            const requestParams = {
                model: imageModel,
                messages: [
                    {
                        role: 'user',
                        content: imagePrompt
                    }
                ],
                max_tokens: params.max_tokens || 1000,
                temperature: params.temperature || 0.7
            };

            console.log('Image generation params:', requestParams);

            const response = await this.chatCompletion(requestParams);

            // 只处理第一张图片
            const firstImage = response?.choices?.[0]?.message?.images?.[0];
            if (
                firstImage &&
                firstImage.type === 'image_url' &&
                firstImage.image_url &&
                firstImage.image_url.url &&
                firstImage.image_url.url.startsWith('data:image/')
            ) {
                const fileInfo = await this.saveBase64Image(firstImage.image_url.url, params.prompt);
                
                const imageRecord = {
                    filename: fileInfo.filename,
                    path: fileInfo.path,
                    prompt: params.prompt,
                    size: fileInfo.size,
                    type: fileInfo.type,
                    model: imageModel,
                    created_at: new Date()
                };

                const savedImage = await postgresService.saveImage(imageRecord);

                const result = {
                    success: true,
                    model: imageModel,
                    prompt: params.prompt,
                    image: {
                        id: savedImage.id,
                        filename: fileInfo.filename,
                        path: fileInfo.path,
                        prompt: params.prompt,
                        size: fileInfo.size,
                        type: fileInfo.type,
                        model: imageModel,
                        created_at: savedImage.created_at
                    },
                    cached: false
                };
                
                console.log('Processed image generation result:', {
                    savedPath: fileInfo.path
                });
                
                return result;
            }

            throw new Error('No valid image data received from API');
        } catch (error) {
            console.error('Image generation error:', error.message);
            throw new Error(`Image generation failed: ${error.message}`);
        }
    }

    async saveBase64Image(base64Data, prompt = 'generated') {
        try {
            // 解析base64数据
            const matches = base64Data.match(/^data:image\/([a-zA-Z]*);base64,(.+)$/);
            if (!matches) {
                throw new Error('Invalid base64 image format');
            }

            const imageType = matches[1]; // png, jpg, etc.
            const imageBuffer = Buffer.from(matches[2], 'base64');

            // 创建文件名
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const sanitizedPrompt = prompt.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 50);
            const filename = `${timestamp}_${sanitizedPrompt}.${imageType}`;
            
            // 确保images目录存在
            const imagesDir = path.join(__dirname, '../../images');
            await fs.mkdir(imagesDir, { recursive: true });
            
            const filepath = path.join(imagesDir, filename);
            
            // 保存文件
            await fs.writeFile(filepath, imageBuffer);
            
            console.log(`Image saved to: ${filepath}`);
            
            return {
                filename: filename,
                path: filepath,
                size: imageBuffer.length,
                type: imageType
            };
        } catch (error) {
            console.error('Failed to save image:', error.message);
            throw new Error(`Image save failed: ${error.message}`);
        }
    }
}

module.exports = new OpenRouterService();
