-- LumServer Database Schema Initialization
-- This file will be automatically executed when the PostgreSQL container starts

-- 创建storyboards表
CREATE TABLE IF NOT EXISTS storyboards (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    style VARCHAR(100),
    duration INTEGER,
    scenes JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建images表
CREATE TABLE IF NOT EXISTS images (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    path VARCHAR(500) NOT NULL,
    prompt TEXT,
    size INTEGER,
    type VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建logs表
CREATE TABLE IF NOT EXISTS logs (
    id SERIAL PRIMARY KEY,
    level VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    meta JSONB,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_storyboards_created_at ON storyboards(created_at);
CREATE INDEX IF NOT EXISTS idx_images_created_at ON images(created_at);
CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_logs_level ON logs(level);

-- 插入示例数据（可选）
-- INSERT INTO storyboards (title, description, style, duration, scenes) 
-- VALUES ('Sample Storyboard', 'A sample storyboard for testing', 'cinematic', 30, '[]')
-- ON CONFLICT DO NOTHING;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO lumserver;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO lumserver;
