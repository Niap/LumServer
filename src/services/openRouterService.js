const axios = require('axios');
const config = require('../config/config');
const StoryBoard = require('../utils/storyBoard');
const fs = require('fs').promises;
const path = require('path');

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

    async generateStoryboard(params) {
        try {
            // 验证和规范化参数
            const validatedParams = this.storyBoard.validateParams(params);
            
            // 构建提示词
            const prompt = this.storyBoard.buildPrompt(validatedParams.text, {
                style: validatedParams.style,
                duration: validatedParams.duration,
                ...params.options
            });

            console.log('Generated Prompt:', prompt);
            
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
            
            return result;
        } catch (error) {
            throw new Error(`Storyboard generation failed: ${error.message}`);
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


            // 按照x.json格式提取图片数据
            const images = [];
            
        
            // 检查choices[0].message.images
            if (response.choices && 
                response.choices[0] && 
                response.choices[0].message && 
                response.choices[0].message.images &&
                Array.isArray(response.choices[0].message.images)) {
                
                for (const imageData of response.choices[0].message.images) {
                    if (imageData.type === 'image_url' && 
                        imageData.image_url && 
                        imageData.image_url.url &&
                        imageData.image_url.url.startsWith('data:image/')) {
                        
                        const savedImage = await this.saveBase64Image(imageData.image_url.url, params.prompt);
                        images.push(savedImage);
                    }
                }
            }
            console.log("Images", images);

            const result = {
                success: true,
                model: imageModel,
                prompt: params.prompt,
                images: images,
                total_images: images.length
            };
            
            console.log('Processed image generation result:', {
                imagesCount: images.length,
                savedPaths: images.map(img => img.path)
            });
            
            return result;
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
