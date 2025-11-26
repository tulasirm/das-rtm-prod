/**
 * Production Configuration
 * Environment-based configuration for the DAS RTM application
 */

export default {
    // Server
    port: process.env.PORT || 3009,
    host: process.env.HOST || '0.0.0.0',
    nodeEnv: process.env.NODE_ENV || 'development',
    
    // Database
    database: {
        path: process.env.DATABASE_PATH || './test-platform.db',
        timeout: 5000,
        maxConnections: 10
    },
    
    // API
    api: {
        timeout: parseInt(process.env.API_TIMEOUT || '30000'),
        maxUploadSize: process.env.MAX_UPLOAD_SIZE || '50mb',
        cors: {
            origin: process.env.CORS_ORIGIN || '*',
            credentials: true,
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization']
        }
    },
    
    // Test Execution
    execution: {
        headlessMode: process.env.HEADLESS_MODE === 'true',
        browserTimeout: parseInt(process.env.BROWSER_TIMEOUT || '60000'),
        maxParallelTests: parseInt(process.env.MAX_PARALLEL_TESTS || '5'),
        screenshotsPath: process.env.SCREENSHOTS_PATH || './screenshots'
    },
    
    // Logging
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        format: process.env.LOG_FORMAT || 'json',
        maxFileSize: 10 * 1024 * 1024, // 10MB
        maxFiles: 5
    },
    
    // Security
    security: {
        trustProxy: process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1',
        rateLimit: {
            windowMs: 15 * 60 * 1000, // 15 minutes
            max: 100 // limit each IP to 100 requests per windowMs
        }
    },
    
    // Monitoring
    monitoring: {
        enabled: process.env.MONITORING_ENABLED === 'true',
        metricsPort: parseInt(process.env.METRICS_PORT || '9090')
    }
};