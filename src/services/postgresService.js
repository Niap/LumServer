const { Pool } = require('pg');
const config = require('../config/config');

class PostgresService {
    constructor() {
        this.pool = null;
        this.isConnected = false;
    }

    // 初始化数据库连接池
    async initialize() {
        try {
            this.pool = new Pool({
                host: config.database.host || process.env.DB_HOST || 'localhost',
                port: config.database.port || process.env.DB_PORT || 5432,
                database: config.database.name || process.env.DB_NAME || 'lumserver',
                user: config.database.user || process.env.DB_USER || 'lumserver',
                password: config.database.password || process.env.DB_PASSWORD || 'lumserver_password',
                max: config.database.maxConnections || 20,
                idleTimeoutMillis: config.database.idleTimeout || 30000,
                connectionTimeoutMillis: config.database.connectionTimeout || 10000,
            });

            // 测试连接
            const client = await this.pool.connect();
            await client.query('SELECT NOW()');
            client.release();

            this.isConnected = true;
            console.log('PostgreSQL connected successfully');
            
        } catch (error) {
            console.error('PostgreSQL connection failed:', error.message);
            throw new Error(`Database connection failed: ${error.message}`);
        }
    }

    // 执行查询
    async query(text, params = []) {
        if (!this.isConnected) {
            throw new Error('Database not connected');
        }

        const client = await this.pool.connect();
        try {
            const result = await client.query(text, params);
            return result;
        } catch (error) {
            console.error('Database query error:', error.message);
            throw error;
        } finally {
            client.release();
        }
    }

    // 开始事务
    async transaction(callback) {
        if (!this.isConnected) {
            throw new Error('Database not connected');
        }

        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            const result = await callback(client);
            await client.query('COMMIT');
            return result;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    // Storyboard相关操作
    async saveStoryboard(storyboardData) {
        const { title, description, style, duration, scenes, status = 'completed' } = storyboardData;
        const result = await this.query(
            'INSERT INTO storyboards (title, description, style, duration, scenes, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
            [title, description, style, duration, JSON.stringify(scenes), status]
        );
        return result.rows[0];
    }

    async getStoryboards(limit = 50, offset = 0) {
        const result = await this.query(
            'SELECT * FROM storyboards ORDER BY created_at DESC LIMIT $1 OFFSET $2',
            [limit, offset]
        );
        return result.rows;
    }

    async getStoryboardById(id) {
        const result = await this.query('SELECT * FROM storyboards WHERE id = $1', [id]);
        return result.rows[0];
    }

    async updateStoryboard(id, updateData) {
        const { title, description, style, duration, scenes, status } = updateData;
        
        // Build dynamic update query based on provided fields
        const fields = [];
        const values = [id];
        let paramCount = 1;

        if (title !== undefined) {
            fields.push(`title = $${++paramCount}`);
            values.push(title);
        }
        if (description !== undefined) {
            fields.push(`description = $${++paramCount}`);
            values.push(description);
        }
        if (style !== undefined) {
            fields.push(`style = $${++paramCount}`);
            values.push(style);
        }
        if (duration !== undefined) {
            fields.push(`duration = $${++paramCount}`);
            values.push(duration);
        }
        if (scenes !== undefined) {
            fields.push(`scenes = $${++paramCount}`);
            values.push(JSON.stringify(scenes));
        }
        if (status !== undefined) {
            fields.push(`status = $${++paramCount}`);
            values.push(status);
        }

        fields.push(`updated_at = CURRENT_TIMESTAMP`);

        const query = `UPDATE storyboards SET ${fields.join(', ')} WHERE id = $1 RETURNING *`;
        const result = await this.query(query, values);
        return result.rows[0];
    }

    async deleteStoryboard(id) {
        const result = await this.query('DELETE FROM storyboards WHERE id = $1 RETURNING *', [id]);
        return result.rows[0];
    }

    // Image相关操作
    async saveImage(imageData) {
        const { filename, path, prompt, size, type, model, created_at } = imageData;
        const result = await this.query(
            'INSERT INTO images (filename, path, prompt, size, type, model, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
            [filename, path, prompt, size, type, model, created_at || new Date()]
        );
        return result.rows[0];
    }

    async getImages(limit = 50, offset = 0) {
        const result = await this.query(
            'SELECT * FROM images ORDER BY created_at DESC LIMIT $1 OFFSET $2',
            [limit, offset]
        );
        return result.rows;
    }

    async getImageById(id) {
        const result = await this.query('SELECT * FROM images WHERE id = $1', [id]);
        return result.rows[0];
    }

    async getImagesByPrompt(prompt) {
        const result = await this.query(
            'SELECT * FROM images WHERE prompt = $1 ORDER BY created_at DESC',
            [prompt]
        );
        return result.rows;
    }

    async deleteImage(id) {
        const result = await this.query('DELETE FROM images WHERE id = $1 RETURNING *', [id]);
        return result.rows[0];
    }

    // 日志相关操作
    async saveLog(logData) {
        const { level, message, meta } = logData;
        const result = await this.query(
            'INSERT INTO logs (level, message, meta) VALUES ($1, $2, $3) RETURNING *',
            [level, message, JSON.stringify(meta)]
        );
        return result.rows[0];
    }

    async getLogs(level = null, limit = 100, offset = 0) {
        let query = 'SELECT * FROM logs';
        const params = [];
        
        if (level) {
            query += ' WHERE level = $1';
            params.push(level);
        }
        
        query += ` ORDER BY timestamp DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
        params.push(limit, offset);
        
        const result = await this.query(query, params);
        return result.rows;
    }

    // 健康检查
    async healthCheck() {
        try {
            const result = await this.query('SELECT 1 as healthy');
            return {
                status: 'healthy',
                connected: this.isConnected,
                timestamp: new Date().toISOString()
            };
        } catch (error) {
            return {
                status: 'unhealthy',
                connected: false,
                error: error.message,
                timestamp: new Date().toISOString()
            };
        }
    }

    // 关闭连接
    async close() {
        if (this.pool) {
            await this.pool.end();
            this.isConnected = false;
            console.log('PostgreSQL connection closed');
        }
    }
}

module.exports = new PostgresService();
