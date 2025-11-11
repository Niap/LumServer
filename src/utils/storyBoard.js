class StoryBoard {
    constructor(options = {}) {
        this.defaultConfig = {
            duration: 60,
            style: 'cinematic',
            sceneDuration: 10,
            language: 'zh-CN',
            imagePromptLanguage: 'en',
            model: 'deepseek/deepseek-r1',
            temperature: 0.7,
            maxTokens: 2000,
            ...options
        };

        // 可动态配置的场景参数
        this.sceneParameters = {
            scene_number: { type: 'number', required: true, description: '镜头编号' },
            duration: { type: 'number', required: true, description: '镜头时长（秒）', min: 1, max: 30 },
            image_prompt: { type: 'string', required: true, description: `AI图像生成描述（${this.defaultConfig.imagePromptLanguage}）` },
            narration: { type: 'string', required: true, description: `旁白内容（${this.defaultConfig.language}）` },
            camera_movement: { 
                type: 'string', 
                required: false, 
                description: '镜头运动方式', 
                default: 'static', 
                options: ['static', 'up', 'down', 'left', 'right', 'zoomIn', 'zoomOut']
            },
            mood: { type: 'string', required: false, description: '情绪氛围', default: 'neutral' },
            lighting: { type: 'string', required: false, description: '光线描述', default: 'natural lighting' },
            composition: { type: 'string', required: false, description: '构图方式', default: 'medium shot' },
            ...options.customParameters
        };
    }

    /**
     * 添加自定义参数
     */
    addParameter(name, config) {
        if (!name || typeof name !== 'string') {
            throw new Error('Parameter name must be a non-empty string');
        }
        
        this.sceneParameters[name] = {
            type: config.type || 'string',
            required: config.required || false,
            description: config.description || name,
            default: config.default,
            min: config.min,
            max: config.max,
            options: config.options // 可选值列表
        };
    }

    /**
     * 移除参数
     */
    removeParameter(name) {
        if (this.sceneParameters[name] && !this.sceneParameters[name].required) {
            delete this.sceneParameters[name];
        }
    }

    /**
     * 获取所有参数定义
     */
    getParameters() {
        return { ...this.sceneParameters };
    }

    /**
     * 构建分镜提示词
     */
    buildPrompt(text, options = {}) {
        const config = { ...this.defaultConfig, ...options };
        const scenesCount = Math.ceil(config.duration / config.sceneDuration);
        
        // 动态构建参数描述
        const parameterDescriptions = Object.entries(this.sceneParameters)
            .map(([key, param]) => {
                let description = `            - ${key}: ${param.description}`;
                // 如果有可选值，添加到描述中
                if (param.options && param.options.length > 0) {
                    description += ` (可选值: ${param.options.join(', ')})`;
                }
                // 如果有数值范围，添加到描述中
                if (param.type === 'number' && (param.min !== undefined || param.max !== undefined)) {
                    const range = [];
                    if (param.min !== undefined) range.push(`最小${param.min}`);
                    if (param.max !== undefined) range.push(`最大${param.max}`);
                    if (range.length > 0) {
                        description += ` (${range.join('，')})`;
                    }
                }
                return description;
            })
            .join('\n');

        // 动态构建约束提示
        const constraintHints = this.buildConstraintHints();

        // 动态构建示例JSON
        const exampleScene = this.buildExampleScene(config);

        return `
            请为以下文字内容生成一个${config.duration}秒的视频分镜脚本，风格为${config.style}。

            原文内容：
            "${text}"

            分镜要求：
            1. 生成${scenesCount}个左右的镜头场景
            2. 每个镜头约${config.sceneDuration}秒
            3. 总时长控制在${config.duration}秒左右

            每个镜头包含以下信息：
${parameterDescriptions}

${constraintHints}

            请按照以下JSON格式输出：
            {
                "scenes": [
                    ${JSON.stringify(exampleScene, null, 20)}
                ]
            }`;
    }

    /**
     * 动态构建约束提示
     */
    buildConstraintHints() {
        const constraints = [];
        
        Object.entries(this.sceneParameters).forEach(([key, param]) => {
            if (param.options && param.options.length > 0) {
                constraints.push(`${key} 必须使用指定的可选值: ${param.options.join(', ')}`);
            }
            
            if (param.type === 'number' && (param.min !== undefined || param.max !== undefined)) {
                let rangeText = `${key} 数值范围`;
                if (param.min !== undefined && param.max !== undefined) {
                    rangeText += `: ${param.min}-${param.max}`;
                } else if (param.min !== undefined) {
                    rangeText += `不得小于 ${param.min}`;
                } else if (param.max !== undefined) {
                    rangeText += `不得大于 ${param.max}`;
                }
                constraints.push(rangeText);
            }
            
            if (param.required) {
                constraints.push(`${key} 为必填参数，不可省略`);
            }
        });

        if (constraints.length > 0) {
            return `            约束要求：
            - ${constraints.join('\n            - ')}
            - 所有参数必须按照指定的格式和约束进行填写`;
        }

        return '';
    }

    /**
     * 构建示例场景
     */
    buildExampleScene(config) {
        const example = {};
        
        Object.entries(this.sceneParameters).forEach(([key, param]) => {
            switch (key) {
                case 'scene_number':
                    example[key] = 1;
                    break;
                case 'duration':
                    example[key] = config.sceneDuration;
                    break;
                case 'image_prompt':
                    example[key] = `A ${config.style} scene with detailed visual description, professional lighting, high quality`;
                    break;
                case 'narration':
                    example[key] = "该镜头的旁白内容";
                    break;
                case 'camera_movement':
                    example[key] = 'static';
                    break;
                default:
                    example[key] = param.default || `${param.description}示例`;
            }
        });

        return example;
    }

    /**
     * 解析和格式化分镜响应
     */
    formatResponse(rawResponse) {
        try {
            // 尝试解析JSON响应
            const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return this.validateAndFormatScenes(parsed);
            }
            
            // 如果不是JSON格式，尝试解析文本格式
            return this.parseTextStoryboard(rawResponse);
        } catch (error) {
            console.error('Failed to parse storyboard response:', error);
            return this.getDefaultResponse();
        }
    }

    /**
     * 验证和格式化场景数据
     */
    validateAndFormatScenes(data) {
        if (!data.scenes || !Array.isArray(data.scenes)) {
            throw new Error('Invalid scenes format');
        }

        const formattedScenes = data.scenes.map((scene, index) => {
            const formattedScene = {};
            
            // 动态处理所有定义的参数
            Object.entries(this.sceneParameters).forEach(([key, param]) => {
                let value = scene[key];
                
                // 处理默认值
                if (value === undefined || value === null) {
                    if (param.required) {
                        value = this.getDefaultValueForParameter(key, param, index);
                    } else if (param.default !== undefined) {
                        value = param.default;
                    }
                }

                // 类型验证和转换
                if (value !== undefined) {
                    formattedScene[key] = this.validateParameterValue(key, value, param);
                }
            });

            return formattedScene;
        });

        return { scenes: formattedScenes };
    }

    /**
     * 获取参数默认值
     */
    getDefaultValueForParameter(key, param, index) {
        switch (key) {
            case 'scene_number':
                return index + 1;
            case 'duration':
                return 10;
            case 'image_prompt':
                return "A cinematic scene, high quality, detailed";
            case 'narration':
                return "场景旁白";
            case 'camera_movement':
                return 'static';
            default:
                return param.default || (param.type === 'number' ? 0 : '');
        }
    }

    /**
     * 验证参数值
     */
    validateParameterValue(key, value, param) {
        switch (param.type) {
            case 'number':
                const numValue = Number(value);
                if (isNaN(numValue)) return param.default || 0;
                
                if (param.min !== undefined && numValue < param.min) {
                    return param.min;
                }
                if (param.max !== undefined && numValue > param.max) {
                    return param.max;
                }
                return numValue;
                
            case 'string':
                const stringValue = String(value || param.default || '');
                
                // 验证可选值列表
                if (param.options && param.options.length > 0) {
                    return param.options.includes(stringValue) ? stringValue : param.default;
                }
                return stringValue;
                
            case 'array':
                return Array.isArray(value) ? value : (param.default || []);
                
            case 'boolean':
                return Boolean(value);
                
            default:
                return value;
        }
    }

    /**
     * 解析文本格式的分镜脚本
     */
    parseTextStoryboard(text) {
        const scenes = [];
        const lines = text.split('\n').filter(line => line.trim());
        
        let currentScene = null;
        let sceneNumber = 1;

        for (const line of lines) {
            if (line.includes('镜头') || line.includes('Scene') || line.includes('场景')) {
                if (currentScene) {
                    scenes.push(currentScene);
                }
                
                // 使用动态参数构建场景
                currentScene = this.createDefaultScene(sceneNumber++);
                currentScene.image_prompt = `${line}, cinematic style, high quality, detailed`;
                currentScene.narration = line;
            } else if (currentScene && line.trim()) {
                currentScene.image_prompt += `, ${line}`;
                if (!currentScene.narration.includes(line)) {
                    currentScene.narration += ` ${line}`;
                }
            }
        }

        if (currentScene) {
            scenes.push(currentScene);
        }

        return { scenes: scenes.length > 0 ? scenes : [this.createDefaultScene(1)] };
    }

    /**
     * 创建默认场景（使用动态参数）
     */
    createDefaultScene(sceneNumber = 1) {
        const scene = {};
        
        Object.entries(this.sceneParameters).forEach(([key, param]) => {
            scene[key] = this.getDefaultValueForParameter(key, param, sceneNumber - 1);
        });

        return scene;
    }

    /**
     * 获取默认场景
     */
    getDefaultScene() {
        return this.createDefaultScene(1);
    }

    /**
     * 获取默认响应
     */
    getDefaultResponse() {
        return {
            scenes: [this.getDefaultScene()]
        };
    }

    /**
     * 验证输入参数
     */
    validateParams(params) {
        const { text, style, duration } = params;
        
        if (!text || typeof text !== 'string') {
            throw new Error('Text content is required and must be a string');
        }

        return {
            text: text.trim(),
            style: style || this.defaultConfig.style,
            duration: Math.max(10, Math.min(300, duration || this.defaultConfig.duration))
        };
    }

    /**
     * 获取配置
     */
    getConfig(options = {}) {
        return { ...this.defaultConfig, ...options };
    }
}

module.exports = StoryBoard;
