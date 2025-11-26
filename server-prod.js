#!/usr/bin/env node

/**
 * DAS RTM Server - Production Entry Point
 * Handles initialization, error handling, and graceful shutdown
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import config from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Import managers and routes
import TestSuiteManager from './models/TestSuiteManager.js';
import PlaywrightRunner from './models/PlaywrightRunner.js';
import ScheduleManager from './models/ScheduleManager.js';
import APITestGenerator from './models/APITestGenerator.js';
import SettingsManager from './models/SettingsManager.js';
import database from './database.js';

import createTestSuiteRoutes from './routes/testSuites.js';
import createAPITestRoutes from './routes/apiTests-enhanced.js';
import createScheduleRoutes from './routes/schedules.js';
import createResultsRoutes from './routes/results.js';
import createMetricsRoutes from './routes/metrics.js';
import createSettingsRoutes from './routes/settings.js';
import createReportsRoutes from './routes/reports.js';

const app = express();
let server;

// Middleware
app.use(cors(config.api.cors));
app.use(express.json({ limit: config.api.maxUploadSize }));
app.use(express.urlencoded({ limit: config.api.maxUploadSize, extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: config.nodeEnv
    });
});

// Ready check endpoint
app.get('/ready', (req, res) => {
    if (!database.db) {
        return res.status(503).json({ status: 'not_ready', reason: 'database_not_initialized' });
    }
    res.json({ status: 'ready' });
});

/**
 * Initialize the application
 */
async function initialize() {
    try {
        console.log(`[${new Date().toISOString()}] Initializing DAS RTM in ${config.nodeEnv} mode...`);

        // Initialize database
        await database.initialize().catch(error => {
            console.error('Database initialization error:', error);
            throw error;
        });

        // Initialize managers
        const testSuiteManager = new TestSuiteManager();
        const testRunner = new PlaywrightRunner(config.execution);
        const scheduleManager = new ScheduleManager();
        const apiGenerator = new APITestGenerator();
        const settingsManager = new SettingsManager();

        // Initialize settings
        await settingsManager.init();

        // Apply settings
        const executionOptions = settingsManager.getExecutionOptions();
        testRunner.setExecutionOptions(executionOptions);

        // Setup routes
        app.use('/api/test-suites', createTestSuiteRoutes(testSuiteManager, testRunner, settingsManager));
        app.use('/api/api-tests', createAPITestRoutes(apiGenerator));
        app.use('/api/schedules', createScheduleRoutes(scheduleManager));
        app.use('/api/results', createResultsRoutes(testSuiteManager));
        app.use('/api/metrics', createMetricsRoutes(testSuiteManager, scheduleManager));
        app.use('/api/settings', createSettingsRoutes(settingsManager, testRunner));
        app.use('/api/reports', createReportsRoutes());

        // API Specs endpoint
        app.post('/api/specs', async (req, res) => {
            try {
                const spec = await database.createSwaggerSpec(req.body);
                res.json(spec);
            } catch (error) {
                console.error('Error creating swagger spec:', error);
                res.status(500).json({ error: error.message });
            }
        });

        app.get('/api/specs', async (req, res) => {
            try {
                const specs = await database.getAllSwaggerSpecs();
                res.json(specs);
            } catch (error) {
                console.error('Error fetching swagger specs:', error);
                res.status(500).json({ error: error.message });
            }
        });

        // API Tests endpoints
        app.get('/api/tests', async (req, res) => {
            try {
                const { specId } = req.query;
                let tests;
                if (specId) {
                    tests = await database.getApiTestsBySpecId(specId);
                } else {
                    tests = await database.getAllApiTests();
                }
                res.json(tests);
            } catch (error) {
                console.error('Error fetching API tests:', error);
                res.status(500).json({ error: error.message });
            }
        });

        app.get('/api/api-tests/tests', async (req, res) => {
            try {
                const { specId } = req.query;
                let tests;
                if (specId) {
                    tests = await database.getApiTestsBySpecId(specId);
                } else {
                    tests = await database.getAllApiTests();
                }
                res.json(tests);
            } catch (error) {
                console.error('Error fetching API tests:', error);
                res.status(500).json({ error: error.message });
            }
        });

        // Chains endpoints
        app.post('/api/chains', async (req, res) => {
            try {
                const chain = await database.createTestChain(req.body);
                res.json(chain);
            } catch (error) {
                console.error('Error creating test chain:', error);
                res.status(500).json({ error: error.message });
            }
        });

        app.get('/api/chains', async (req, res) => {
            try {
                const chains = await database.getAllTestChains();
                res.json(chains);
            } catch (error) {
                console.error('Error fetching test chains:', error);
                res.status(500).json({ error: error.message });
            }
        });

        app.get('/api/api-tests/chains', async (req, res) => {
            try {
                const chains = await database.getAllTestChains();
                res.json(chains);
            } catch (error) {
                console.error('Error fetching test chains:', error);
                res.status(500).json({ error: error.message });
            }
        });

        // Legacy endpoints for backward compatibility
        app.post('/api/generate-api-tests', async (req, res) => {
            try {
                const { swaggerUrl, swaggerJson, swaggerSpecId } = req.body;
                let input = swaggerJson;
                if (swaggerUrl) {
                    input = swaggerUrl;
                } else if (typeof swaggerJson === 'string') {
                    input = JSON.parse(swaggerJson);
                }
                const tests = await apiGenerator.generateTestsFromSwagger(input);
                
                if (swaggerSpecId && tests.length > 0) {
                    try {
                        for (const test of tests) {
                            await database.createApiTest({
                                ...test,
                                swaggerSpecId: swaggerSpecId
                            });
                        }
                    } catch (dbError) {
                        console.error('Error saving tests to database:', dbError);
                    }
                }
                
                res.json(tests);
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        // 404 handler
        app.use((req, res) => {
            res.status(404).json({ error: 'Endpoint not found' });
        });

        // Error handler
        app.use((err, req, res, next) => {
            console.error('Application error:', err);
            res.status(err.status || 500).json({
                error: config.nodeEnv === 'production' ? 'Internal Server Error' : err.message,
                ...(config.nodeEnv !== 'production' && { stack: err.stack })
            });
        });

        // Start server
        const port = config.port;
        const host = config.host;
        
        server = app.listen(port, host, () => {
            console.log(`\n✓ DAS RTM Server started successfully`);
            console.log(`✓ Server running on http://${host}:${port}`);
            console.log(`✓ API available at http://${host}:${port}/api`);
            console.log(`✓ Dashboard available at http://${host}:${port}/dashboard`);
            console.log(`✓ Health check: http://${host}:${port}/health`);
            console.log(`✓ Ready check: http://${host}:${port}/ready\n`);
        });

        // Graceful shutdown
        setupGracefulShutdown();

    } catch (error) {
        console.error('Failed to initialize application:', error);
        process.exit(1);
    }
}

/**
 * Setup graceful shutdown handlers
 */
function setupGracefulShutdown() {
    const shutdown = async (signal) => {
        console.log(`\n[${new Date().toISOString()}] Received ${signal}, shutting down gracefully...`);
        
        if (server) {
            server.close(async () => {
                console.log('HTTP server closed');
                
                try {
                    // Close database connections
                    if (database.db) {
                        await new Promise((resolve, reject) => {
                            database.db.close((err) => {
                                if (err) reject(err);
                                else resolve();
                            });
                        });
                        console.log('Database connection closed');
                    }
                    
                    process.exit(0);
                } catch (error) {
                    console.error('Error during shutdown:', error);
                    process.exit(1);
                }
            });

            // Force shutdown after 30 seconds
            setTimeout(() => {
                console.error('Forced shutdown after timeout');
                process.exit(1);
            }, 30000);
        }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
        console.error('Uncaught exception:', error);
        process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
        console.error('Unhandled rejection at:', promise, 'reason:', reason);
        process.exit(1);
    });
}

// Start the application
initialize().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});