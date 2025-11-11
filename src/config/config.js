require('dotenv').config();

module.exports = {
    server: {
        port: process.env.PORT || 3000,
        env: process.env.NODE_ENV || 'development'
    },
    openRouter: {
        apiKey: process.env.OPENROUTER_API_KEY,
        appName: process.env.APP_NAME || 'LumServer'
    }
};
