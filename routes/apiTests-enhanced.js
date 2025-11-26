import express from 'express';
import axios from 'axios';
import yaml from 'js-yaml';

const router = express.Router();

export default function createAPITestRoutes(apiGenerator) {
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

    // Execute API chain
    router.post('/execute-chain', async (req, res) => {
        try {
            const { steps, variables = {} } = req.body;
            
            if (!Array.isArray(steps) || steps.length === 0) {
                return res.status(400).json({ 
                    error: 'steps array is required and must not be empty' 
                });
            }

            const chainVariables = { ...variables };
            const results = [];

            for (let i = 0; i < steps.length; i++) {
                const step = steps[i];
                try {
                    // Replace variables in path
                    let path = step.path;
                    Object.entries(chainVariables).forEach(([key, value]) => {
                        path = path.replace(new RegExp(`{${key}}`, 'g'), value);
                        path = path.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value);
                    });

                    // Prepare request config
                    const config = {
                        method: step.method.toLowerCase(),
                        url: path,
                        headers: step.headers || { 'Content-Type': 'application/json' },
                        timeout: 10000
                    };

                    if (step.body) {
                        config.data = step.body;
                    }

                    const startTime = Date.now();
                    let stepResult;
                    
                    try {
                        const response = await axios(config);
                        const endTime = Date.now();

                        stepResult = {
                            step: i + 1,
                            method: step.method,
                            path: path,
                            success: true,
                            status: response.status,
                            data: response.data,
                            time: endTime - startTime
                        };

                        // Update chain variables with response data
                        chainVariables[`step${i + 1}`] = response.data;
                        
                        // Process variable mappings if defined
                        if (step.mappings && Array.isArray(step.mappings)) {
                            step.mappings.forEach(mapping => {
                                const sourceValue = getNestedValue(response.data, mapping.source);
                                if (sourceValue !== undefined) {
                                    chainVariables[mapping.target] = sourceValue;
                                }
                            });
                        }
                    } catch (axiosError) {
                        const endTime = Date.now();
                        
                        // If it's an HTTP error response (4xx, 5xx), it's still a successful test execution
                        if (axiosError.response) {
                            stepResult = {
                                step: i + 1,
                                method: step.method,
                                path: path,
                                success: true,
                                status: axiosError.response.status,
                                data: axiosError.response.data,
                                time: endTime - startTime
                            };

                            // Update chain variables even with error responses
                            chainVariables[`step${i + 1}`] = axiosError.response.data;
                            
                            // Process variable mappings if defined
                            if (step.mappings && Array.isArray(step.mappings)) {
                                step.mappings.forEach(mapping => {
                                    const sourceValue = getNestedValue(axiosError.response.data, mapping.source);
                                    if (sourceValue !== undefined) {
                                        chainVariables[mapping.target] = sourceValue;
                                    }
                                });
                            }
                        } else {
                            // Network error, timeout, or other connection issues
                            stepResult = {
                                step: i + 1,
                                method: step.method,
                                path: step.path,
                                success: false,
                                error: axiosError.message,
                                status: axiosError.response?.status || 500
                            };
                        }
                    }

                    results.push(stepResult);
                    
                    // Optionally continue or break on error (only for network errors)
                    if (!stepResult.success && !step.continueOnError) {
                        break;
                    }
                } catch (stepError) {
                    // This should not happen as axios errors are handled above
                    const stepResult = {
                        step: i + 1,
                        method: step.method,
                        path: step.path,
                        success: false,
                        error: stepError.message
                    };
                    results.push(stepResult);
                    
                    if (!step.continueOnError) {
                        break;
                    }
                }
            }

            const summary = {
                total: results.length,
                passed: results.filter(r => r.success).length,
                failed: results.filter(r => !r.success).length,
                results,
                variables: chainVariables
            };

            res.json(summary);
        } catch (error) {
            console.error('Error executing chain:', error.message);
            res.status(500).json({ error: error.message });
        }
    });

    // Helper function to get nested values from objects
    function getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => current && current[key], obj);
    }

    return router;
}