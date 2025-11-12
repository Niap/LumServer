require('dotenv').config();

const config = {
    server: {
        port: process.env.PORT || 3000,
        env: process.env.NODE_ENV || 'development'
    },
    openRouter: {
        apiKey: process.env.OPENROUTER_API_KEY,
        appName: process.env.APP_NAME || 'LumServer'
    },
    database: {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT) || 5432,
        name: process.env.DB_NAME || 'lumserver',
        user: process.env.DB_USER || 'lumserver',
        password: process.env.DB_PASSWORD || 'lumserver_password',
        maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS) || 20,
        idleTimeout: parseInt(process.env.DB_IDLE_TIMEOUT) || 30000,
        connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT) || 10000
    }
};

module.exports = config;
