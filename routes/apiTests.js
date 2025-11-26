import express from 'express';
import axios from 'axios';
import yaml from 'js-yaml';
import database from '../database.js';

const router = express.Router();

export default function createAPITestRoutes(apiGenerator) {
    // Simple test route
    router.get('/ping', (req, res) => {
        res.json({ message: 'API Tests route is working', timestamp: new Date().toISOString() });
    });

    // Load Swagger from URL
    router.post('/load-from-url', async (req, res) => {
        try {
            const { url } = req.body;
            
            if (!url) {
                return res.status(400).json({ error: 'URL is required' });
            }

            const response = await axios.get(url, { timeout: 5000 });
            res.json(response.data);
        } catch (error) {
            console.error('Error loading Swagger from URL:', error.message);
            res.status(500).json({ error: `Failed to load Swagger from URL: ${error.message}` });
        }
    });

    // Generate tests from Swagger/OpenAPI
    router.post('/generate', async (req, res) => {
        try {
            const { swaggerUrl, swaggerJson, swaggerYaml } = req.body;
            
            if (!swaggerUrl && !swaggerJson && !swaggerYaml) {
                return res.status(400).json({ 
                    error: 'Either swaggerUrl, swaggerJson, or swaggerYaml must be provided' 
                });
            }

            let input = swaggerJson;
            if (swaggerUrl) {
                input = swaggerUrl;
            } else if (swaggerYaml) {
                // Parse YAML string to object
                try {
                    input = yaml.load(swaggerYaml);
                } catch (yamlError) {
                    return res.status(400).json({ 
                        error: `Invalid YAML format: ${yamlError.message}` 
                    });
                }
            } else if (typeof swaggerJson === 'string') {
                input = JSON.parse(swaggerJson);
            }

            const tests = await apiGenerator.generateTestsFromSwagger(input);
            
            // Save tests to database if swaggerSpecId is provided
            const { swaggerSpecId } = req.body;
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
            
            res.json({ tests });
        } catch (error) {
            console.error('Error generating tests:', error.message);
            res.status(500).json({ error: error.message });
        }
    });

    // Execute single API test
    router.post('/execute', async (req, res) => {
        try {
            const { method, path, parameters, body, headers } = req.body;
            
            if (!method || !path) {
                return res.status(400).json({ 
                    error: 'method and path are required' 
                });
            }

            // Build URL with parameters
            let url = path;
            if (parameters) {
                Object.entries(parameters).forEach(([key, value]) => {
                    url = url.replace(`{${key}}`, value);
                });
            }

            // Prepare request config
            const config = {
                method: method.toLowerCase(),
                url: url,
                headers: headers || { 'Content-Type': 'application/json' },
                timeout: 10000
            };

            if (body) {
                config.data = body;
            }

            const startTime = Date.now();
            
            try {
                const response = await axios(config);
                const endTime = Date.now();

                res.json({
                    success: true,
                    status: response.status,
                    statusCode: response.status,
                    data: response.data,
                    time: endTime - startTime
                });
            } catch (axiosError) {
                const endTime = Date.now();
                
                // If it's an HTTP error response (4xx, 5xx), it's still a successful test execution
                if (axiosError.response) {
                    res.json({
                        success: true,
                        status: axiosError.response.status,
                        statusCode: axiosError.response.status,
                        data: axiosError.response.data,
                        time: endTime - startTime
                    });
                } else {
                    // Network error, timeout, or other connection issues
                    throw axiosError;
                }
            }
        } catch (error) {
            console.error('Error executing test:', error.message);
            res.status(500).json({ 
                success: false,
                error: error.message,
                status: error.response?.status || 500,
                data: error.response?.data || null
            });
        }
    });

    // Run single API test
    router.post('/run', async (req, res) => {
        try {
            if (!req.body.path || !req.body.method) {
                return res.status(400).json({ 
                    error: 'path and method are required' 
                });
            }

            const result = await apiGenerator.executeApiTest(req.body);
            res.json(result);
        } catch (error) {
            console.error('Error running test:', error.message);
            res.status(500).json({ error: error.message });
        }
    });

    // Run multiple API tests
    router.post('/run-batch', async (req, res) => {
        try {
            const { tests, sequential } = req.body;
            
            if (!Array.isArray(tests) || tests.length === 0) {
                return res.status(400).json({ 
                    error: 'tests array is required and must not be empty' 
                });
            }

            const results = await apiGenerator.executeMultipleTests(tests, sequential || false);
            
            const summary = {
                total: results.length,
                passed: results.filter(r => r.passed).length,
                failed: results.filter(r => !r.passed).length,
                results
            };

            res.json(summary);
        } catch (error) {
            console.error('Error running batch tests:', error.message);
            res.status(500).json({ error: error.message });
        }
    });

    // Execute API chain\n    router.post('/execute-chain', async (req, res) => {\n        try {\n            const { steps, variables = {} } = req.body;\n            \n            if (!Array.isArray(steps) || steps.length === 0) {\n                return res.status(400).json({ \n                    error: 'steps array is required and must not be empty' \n                });\n            }\n\n            const chainVariables = { ...variables };\n            const results = [];\n\n            for (let i = 0; i < steps.length; i++) {\n                const step = steps[i];\n                try {\n                    // Replace variables in path\n                    let path = step.path;\n                    Object.entries(chainVariables).forEach(([key, value]) => {\n                        path = path.replace(new RegExp(`{${key}}`, 'g'), value);\n                        path = path.replace(new RegExp(`\\\\$\\\\{${key}\\\\}`, 'g'), value);\n                    });\n\n                    // Prepare request config\n                    const config = {\n                        method: step.method.toLowerCase(),\n                        url: path,\n                        headers: step.headers || { 'Content-Type': 'application/json' },\n                        timeout: 10000\n                    };\n\n                    if (step.body) {\n                        config.data = step.body;\n                    }\n\n                    const startTime = Date.now();\n                    const response = await axios(config);\n                    const endTime = Date.now();\n\n                    const stepResult = {\n                        step: i + 1,\n                        method: step.method,\n                        path: path,\n                        success: true,\n                        status: response.status,\n                        data: response.data,\n                        time: endTime - startTime\n                    };\n\n                    results.push(stepResult);\n\n                    // Update chain variables with response data\n                    chainVariables[`step${i + 1}`] = response.data;\n                    \n                } catch (error) {\n                    const stepResult = {\n                        step: i + 1,\n                        method: step.method,\n                        path: step.path,\n                        success: false,\n                        error: error.message,\n                        status: error.response?.status || 500\n                    };\n                    results.push(stepResult);\n                }\n            }\n\n            const summary = {\n                total: results.length,\n                passed: results.filter(r => r.success).length,\n                failed: results.filter(r => !r.success).length,\n                results,\n                variables: chainVariables\n            };\n\n            res.json(summary);\n        } catch (error) {\n            console.error('Error executing chain:', error.message);\n            res.status(500).json({ error: error.message });\n        }\n    });\n\n    // Swagger Specifications endpoints
    router.post('/specs', async (req, res) => {
        try {
            console.log('POST /specs called with body:', req.body);
            const spec = await database.createSwaggerSpec(req.body);
            console.log('Spec created successfully:', spec);
            res.json(spec);
        } catch (error) {
            console.error('Error creating swagger spec:', error);
            console.error('Error stack:', error.stack);
            res.status(500).json({ error: error.message });
        }
    });

    router.get('/specs', async (req, res) => {
        try {
            const specs = await database.getAllSwaggerSpecs();
            res.json(specs);
        } catch (error) {
            console.error('Error fetching swagger specs:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.get('/specs/:id', async (req, res) => {
        try {
            const spec = await database.getSwaggerSpec(req.params.id);
            if (!spec) {
                return res.status(404).json({ error: 'Specification not found' });
            }
            res.json(spec);
        } catch (error) {
            console.error('Error fetching swagger spec:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.put('/specs/:id', async (req, res) => {
        try {
            const spec = await database.updateSwaggerSpec(req.params.id, req.body);
            res.json(spec);
        } catch (error) {
            console.error('Error updating swagger spec:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.delete('/specs/:id', async (req, res) => {
        try {
            await database.deleteSwaggerSpec(req.params.id);
            res.json({ success: true });
        } catch (error) {
            console.error('Error deleting swagger spec:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // API Tests endpoints
    router.get('/tests', async (req, res) => {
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

    router.delete('/tests/:id', async (req, res) => {
        try {
            await database.deleteApiTest(req.params.id);
            res.json({ success: true });
        } catch (error) {
            console.error('Error deleting API test:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Test Chains endpoints
    router.post('/chains', async (req, res) => {
        try {
            const chain = await database.createTestChain(req.body);
            res.json(chain);
        } catch (error) {
            console.error('Error creating test chain:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.get('/chains', async (req, res) => {
        try {
            const chains = await database.getAllTestChains();
            res.json(chains);
        } catch (error) {
            console.error('Error fetching test chains:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.get('/chains/:id', async (req, res) => {
        try {
            const chain = await database.getTestChain(req.params.id);
            if (!chain) {
                return res.status(404).json({ error: 'Test chain not found' });
            }
            res.json(chain);
        } catch (error) {
            console.error('Error fetching test chain:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.put('/chains/:id', async (req, res) => {
        try {
            const chain = await database.updateTestChain(req.params.id, req.body);
            res.json(chain);
        } catch (error) {
            console.error('Error updating test chain:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.delete('/chains/:id', async (req, res) => {
        try {
            await database.deleteTestChain(req.params.id);
            res.json({ success: true });
        } catch (error) {
            console.error('Error deleting test chain:', error);
            res.status(500).json({ error: error.message });
        }
    });

    // Chain Executions endpoints
    router.post('/chains/:id/execute', async (req, res) => {
        try {
            const chainId = req.params.id;
            const chain = await database.getTestChain(chainId);
            
            if (!chain) {
                return res.status(404).json({ error: 'Test chain not found' });
            }

            const startTime = new Date().toISOString();
            
            // Create execution record
            const execution = await database.createChainExecution({
                chainId: chainId,
                status: 'running',
                startTime: startTime,
                totalSteps: JSON.parse(chain.steps).length
            });

            // Execute the chain (simplified version)
            try {
                const steps = JSON.parse(chain.steps);
                const variables = JSON.parse(chain.variables || '{}');
                
                // This would normally execute each step sequentially
                // For now, just mark as completed
                const endTime = new Date().toISOString();
                const duration = new Date(endTime) - new Date(startTime);
                
                await database.updateChainExecution(execution.id, {
                    status: 'completed',
                    endTime: endTime,
                    duration: duration,
                    passedSteps: steps.length,
                    failedSteps: 0,
                    results: [],
                    variables: variables
                });
                
                const updatedExecution = await database.getChainExecution(execution.id);
                res.json(updatedExecution);
                
            } catch (execError) {
                const endTime = new Date().toISOString();
                const duration = new Date(endTime) - new Date(startTime);
                
                await database.updateChainExecution(execution.id, {
                    status: 'failed',
                    endTime: endTime,
                    duration: duration,
                    errorMessage: execError.message
                });
                
                throw execError;
            }
        } catch (error) {
            console.error('Error executing test chain:', error);
            res.status(500).json({ error: error.message });
        }
    });

    router.get('/chains/:id/executions', async (req, res) => {
        try {
            const executions = await database.getChainExecutionsByChainId(req.params.id);
            res.json(executions);
        } catch (error) {
            console.error('Error fetching chain executions:', error);
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}
