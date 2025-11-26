import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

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

async function startServer() {
    const app = express();
    const PORT = process.env.PORT || 3000;

    // Middleware
    app.use(cors());
    app.use(express.json({ limit: '10mb' }));
    app.use(express.urlencoded({ limit: '10mb', extended: true }));
    app.use(express.static(path.join(__dirname, 'public')));
    
    // Serve screenshots directory
    app.use('/screenshots', express.static(path.join(__dirname, 'screenshots')));

    // Initialize database first
    await database.initialize().catch(error => {
        console.error('Database initialization error:', error);
    });

    // Initialize managers after database is ready
    const testSuiteManager = new TestSuiteManager();
    const testRunner = new PlaywrightRunner(testSuiteManager);
    const scheduleManager = new ScheduleManager(testRunner);
    const apiGenerator = new APITestGenerator();
    const settingsManager = new SettingsManager();
    await settingsManager.init(); // Load settings from database

    // Apply initial settings to test runner
    const executionOptions = settingsManager.getExecutionOptions();
    testRunner.setExecutionOptions(executionOptions);

    // API Routes
    app.use('/api/test-suites', createTestSuiteRoutes(testSuiteManager, testRunner, settingsManager));
    app.use('/api/api-tests', createAPITestRoutes(apiGenerator));
    app.use('/api/schedules', createScheduleRoutes(scheduleManager));
    app.use('/api/results', createResultsRoutes(testSuiteManager));
    app.use('/api/metrics', createMetricsRoutes(testSuiteManager, scheduleManager));
    app.use('/api/settings', createSettingsRoutes(settingsManager, testRunner));
    app.use('/api/reports', createReportsRoutes());

    // Legacy endpoints for backward compatibility with database persistence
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
        
        // Save tests to database if swaggerSpecId is provided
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
                // Continue without failing the request
            }
        }
        
        res.json(tests);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

    app.post('/api/run-api-test', async (req, res) => {
    try {
        const result = await apiGenerator.executeApiTest(req.body.test || req.body);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

    // Direct database endpoints for specs (bypassing route modules)
    app.post('/api/specs', async (req, res) => {
        try {
            console.log('POST /api/specs called with body:', req.body);
            const spec = await database.createSwaggerSpec(req.body);
            console.log('Spec created successfully:', spec);
            res.json(spec);
        } catch (error) {
            console.error('Error creating swagger spec:', error);
            console.error('Error stack:', error.stack);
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

    app.post('/api/run-api-tests', async (req, res) => {
        try {
            const { tests, sequence } = req.body;
            const sequential = sequence && sequence.length > 0;
            const results = await apiGenerator.executeMultipleTests(tests || [], sequential);
            res.json(results);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    app.get('/api/overview-metrics', async (req, res) => {
        try {
            const [metrics, schedules] = await Promise.all([
                testSuiteManager.getOverviewMetrics(),
                scheduleManager.getAllSchedules()
            ]);
            res.json({
                ...metrics,
                activeSchedules: schedules.filter(s => s.enabled).length
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Health check endpoint
    app.get('/api/health', (req, res) => {
        res.json({ 
            status: 'OK', 
            timestamp: new Date().toISOString(),
            uptime: process.uptime()
        });
    });

    // 404 handler
    app.use((req, res) => {
        res.status(404).json({ error: 'Endpoint not found' });
    });

    // Error handler
    app.use((err, req, res, next) => {
        console.error('Server error:', err);
        res.status(500).json({ error: err.message || 'Internal server error' });
    });

    // Start server
    app.listen(PORT, () => {
        console.log(`\n✓ Test Automation Platform running on http://localhost:${PORT}`);
        console.log(`✓ API available at http://localhost:${PORT}/api`);
        console.log(`✓ Dashboard available at http://localhost:${PORT}/dashboard\n`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
        console.log('SIGTERM received, shutting down gracefully...');
        process.exit(0);
    });

    process.on('SIGINT', () => {
        console.log('SIGINT received, shutting down gracefully...');
        process.exit(0);
    });
}

// Start the server
startServer().catch(error => {
    console.error('Failed to start server:', error);
    process.exit(1);
});