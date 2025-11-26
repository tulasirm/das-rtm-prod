import express from 'express';

const router = express.Router();

export default function createTestSuiteRoutes(testSuiteManager, testRunner, settingsManager) {
    // Get all test suites
    router.get('/', async (req, res) => {
        try {
            const suites = await testSuiteManager.getAllTestSuites();
            res.json(suites);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Get single test suite
    router.get('/:id', async (req, res) => {
        try {
            const suite = await testSuiteManager.getTestSuite(req.params.id);
            if (!suite) {
                return res.status(404).json({ error: 'Test suite not found' });
            }
            res.json(suite);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Create test suite
    router.post('/', async (req, res) => {
        try {
            if (!req.body.name) {
                return res.status(400).json({ error: 'Name is required' });
            }
            const suite = await testSuiteManager.createTestSuite(req.body);
            res.status(201).json(suite);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // Update test suite
    router.put('/:id', async (req, res) => {
        try {
            const suite = await testSuiteManager.updateTestSuite(req.params.id, req.body);
            res.json(suite);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Delete test suite
    router.delete('/:id', async (req, res) => {
        try {
            const deleted = await testSuiteManager.deleteTestSuite(req.params.id);
            res.json({ success: deleted });
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Run test suite
    router.post('/:id/run', async (req, res) => {
        try {
            const executionOptions = settingsManager.getExecutionOptions();
            const result = await testRunner.runTestSuite(req.params.id, executionOptions);
            res.json(result);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // ==================== SCENARIOS ====================
    
    // Get all scenarios for a suite
    router.get('/:id/scenarios', async (req, res) => {
        try {
            const scenarios = await testSuiteManager.getScenarios(req.params.id) || [];
            res.json(scenarios);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Create scenario
    router.post('/:id/scenarios', async (req, res) => {
        try {
            if (!req.body.name) {
                return res.status(400).json({ error: 'Scenario name is required' });
            }
            const scenario = await testSuiteManager.createScenario(req.params.id, req.body);
            res.status(201).json(scenario);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // Update scenario
    router.put('/:id/scenarios/:scenarioId', async (req, res) => {
        try {
            const scenario = await testSuiteManager.updateScenario(req.params.id, req.params.scenarioId, req.body);
            res.json(scenario);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Delete scenario
    router.delete('/:id/scenarios/:scenarioId', async (req, res) => {
        try {
            const deleted = await testSuiteManager.deleteScenario(req.params.id, req.params.scenarioId);
            res.json({ success: deleted });
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Run scenario
    router.post('/:id/scenarios/:scenarioId/run', async (req, res) => {
        try {
            const executionOptions = settingsManager.getExecutionOptions();
            const result = await testRunner.runScenario(req.params.id, req.params.scenarioId, executionOptions);
            res.json(result);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // ==================== TEST STEPS (under scenarios) ====================
    
    // Get all steps for a scenario
    router.get('/:id/scenarios/:scenarioId/steps', async (req, res) => {
        try {
            const steps = await testSuiteManager.getSteps(req.params.id, req.params.scenarioId) || [];
            res.json(steps);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Create step
    router.post('/:id/scenarios/:scenarioId/steps', async (req, res) => {
        try {
            if (!req.body.action || !req.body.description) {
                return res.status(400).json({ error: 'Action and description are required' });
            }
            const step = await testSuiteManager.createStep(req.params.id, req.params.scenarioId, req.body);
            res.status(201).json(step);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // Update step
    router.put('/:id/scenarios/:scenarioId/steps/:stepId', async (req, res) => {
        try {
            const step = await testSuiteManager.updateStep(req.params.id, req.params.scenarioId, req.params.stepId, req.body);
            res.json(step);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Delete step
    router.delete('/:id/scenarios/:scenarioId/steps/:stepId', async (req, res) => {
        try {
            const deleted = await testSuiteManager.deleteStep(req.params.id, req.params.scenarioId, req.params.stepId);
            res.json({ success: deleted });
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // ==================== LEGACY TEST STEPS (for backward compatibility) ====================
    
    // Add test step
    router.post('/:id/steps', (req, res) => {
        try {
            if (!req.body.name || !req.body.type) {
                return res.status(400).json({ error: 'Name and type are required' });
            }
            const step = testSuiteManager.addTestStep(req.params.id, req.body);
            res.status(201).json(step);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Update test step
    router.put('/:id/steps/:stepId', (req, res) => {
        try {
            const step = testSuiteManager.updateTestStep(req.params.id, req.params.stepId, req.body);
            res.json(step);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Delete test step
    router.delete('/:id/steps/:stepId', (req, res) => {
        try {
            const deleted = testSuiteManager.deleteTestStep(req.params.id, req.params.stepId);
            res.json({ success: deleted });
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Get test results for suite
    router.get('/:id/results', (req, res) => {
        try {
            const limit = parseInt(req.query.limit) || 10;
            const results = testSuiteManager.getTestResults(req.params.id).slice(0, limit);
            res.json(results);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}
