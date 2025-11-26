import SwaggerParser from 'swagger-parser';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import yaml from 'js-yaml';

export default class APITestGenerator {
    async generateTestsFromSwagger(swaggerInput) {
        try {
            let api;
            
            // Handle URL, YAML string, JSON string, and object input
            if (typeof swaggerInput === 'string') {
                // Check if it's a URL
                if (swaggerInput.startsWith('http://') || swaggerInput.startsWith('https://')) {
                    api = await SwaggerParser.validate(swaggerInput);
                } else {
                    // Try to parse as YAML first, then JSON
                    try {
                        api = yaml.load(swaggerInput);
                        // Validate the parsed YAML
                        api = await SwaggerParser.validate(api);
                    } catch (yamlError) {
                        try {
                            api = JSON.parse(swaggerInput);
                            // Validate the parsed JSON
                            api = await SwaggerParser.validate(api);
                        } catch (jsonError) {
                            throw new Error(`Invalid input format. YAML error: ${yamlError.message}, JSON error: ${jsonError.message}`);
                        }
                    }
                }
            } else if (typeof swaggerInput === 'object') {
                // Validate the object
                api = await SwaggerParser.validate(swaggerInput);
            } else {
                throw new Error('Invalid swagger input type. Expected string or object.');
            }

            const tests = [];

            if (!api.paths) {
                throw new Error('No paths found in Swagger/OpenAPI specification');
            }

            for (const [path, methods] of Object.entries(api.paths)) {
                for (const [method, spec] of Object.entries(methods)) {
                    if (['get', 'post', 'put', 'delete', 'patch', 'head', 'options'].includes(method.toLowerCase())) {
                        // Generate comprehensive tests for this endpoint
                        const endpointTests = this.generateComprehensiveTests(path, method, spec, api);
                        tests.push(...endpointTests);
                    }
                }
            }

            return tests;
        } catch (error) {
            throw new Error(`Failed to parse Swagger/OpenAPI: ${error.message}`);
        }
    }

    generateComprehensiveTests(path, method, spec, api) {
        const tests = [];
        const baseTest = this.createTestFromEndpoint(path, method, spec, api);
        
        // 1. Basic successful test
        tests.push({
            ...baseTest,
            name: `${baseTest.name} - Basic Success`,
            testType: 'basic_success',
            description: `${baseTest.description} (Basic successful scenario)`
        });
        
        // 2. Parameter variation tests
        const parameterTests = this.generateParameterVariationTests(baseTest, spec, api);
        tests.push(...parameterTests);
        
        // 3. Request body variation tests (for POST/PUT/PATCH)
        if (['post', 'put', 'patch'].includes(method.toLowerCase()) && spec.requestBody) {
            const bodyTests = this.generateRequestBodyVariationTests(baseTest, spec);
            tests.push(...bodyTests);
        }
        
        // 4. Error scenario tests
        const errorTests = this.generateErrorScenarioTests(baseTest, spec);
        tests.push(...errorTests);
        
        // 5. Authentication variation tests
        if (api.security || spec.security) {
            const authTests = this.generateAuthenticationTests(baseTest, spec, api);
            tests.push(...authTests);
        }
        
        return tests;
    }

    createTestFromEndpoint(path, method, spec, api) {
        return {
            id: uuidv4(),
            apiId: `${method.toLowerCase()}-${path}`.replace(/[{}]/g, '').replace(/\//g, '-'),
            name: spec.summary || `${method.toUpperCase()} ${path}`,
            description: spec.description || '',
            method: method.toUpperCase(),
            path: path,
            baseUrl: api.servers?.[0]?.url || '',
            parameters: this.extractParameters(spec.parameters || [], api),
            requestBody: this.extractRequestBody(spec.requestBody),
            assertions: this.generateDefaultAssertions(spec.responses || {}),
            dependencies: [],
            created: new Date().toISOString(),
            tags: spec.tags || [],
            testType: 'basic'
        };
    }

    generateParameterVariationTests(baseTest, spec, api) {
        const tests = [];
        const parameters = this.extractParameters(spec.parameters || [], api);
        
        if (parameters.length === 0) return tests;
        
        // Test with minimal required parameters only
        const requiredParams = parameters.filter(p => p.required);
        if (requiredParams.length > 0 && requiredParams.length < parameters.length) {
            tests.push({
                ...baseTest,
                id: uuidv4(),
                name: `${baseTest.name} - Required Parameters Only`,
                testType: 'minimal_params',
                description: `${baseTest.description} (Testing with only required parameters)`,
                parameters: requiredParams
            });
        }
        
        // Test with boundary values for numeric parameters
        const numericParams = parameters.filter(p => ['integer', 'number'].includes(p.type));
        numericParams.forEach(param => {
            if (param.minimum !== undefined || param.maximum !== undefined) {
                // Test minimum boundary
                if (param.minimum !== undefined) {
                    const boundaryTest = { ...baseTest };
                    boundaryTest.id = uuidv4();
                    boundaryTest.name = `${baseTest.name} - ${param.name} Minimum Value`;
                    boundaryTest.testType = 'boundary_min';
                    boundaryTest.description = `Test ${param.name} with minimum value ${param.minimum}`;
                    boundaryTest.parameters = parameters.map(p => 
                        p.name === param.name ? { ...p, value: param.minimum } : p
                    );
                    tests.push(boundaryTest);
                }
                
                // Test maximum boundary
                if (param.maximum !== undefined) {
                    const boundaryTest = { ...baseTest };
                    boundaryTest.id = uuidv4();
                    boundaryTest.name = `${baseTest.name} - ${param.name} Maximum Value`;
                    boundaryTest.testType = 'boundary_max';
                    boundaryTest.description = `Test ${param.name} with maximum value ${param.maximum}`;
                    boundaryTest.parameters = parameters.map(p => 
                        p.name === param.name ? { ...p, value: param.maximum } : p
                    );
                    tests.push(boundaryTest);
                }
            }
        });
        
        // Test with enum values
        const enumParams = parameters.filter(p => p.enum && p.enum.length > 1);
        enumParams.forEach(param => {
            param.enum.forEach((enumValue, index) => {
                const enumTest = { ...baseTest };
                enumTest.id = uuidv4();
                enumTest.name = `${baseTest.name} - ${param.name}=${enumValue}`;
                enumTest.testType = 'enum_variation';
                enumTest.description = `Test with ${param.name} set to '${enumValue}'`;
                enumTest.parameters = parameters.map(p => 
                    p.name === param.name ? { ...p, value: enumValue } : p
                );
                tests.push(enumTest);
            });
        });
        
        return tests;
    }
    
    generateRequestBodyVariationTests(baseTest, spec) {
        const tests = [];
        
        if (!spec.requestBody?.content) return tests;
        
        const contentTypes = Object.keys(spec.requestBody.content);
        const jsonContent = spec.requestBody.content['application/json'];
        
        if (jsonContent?.schema) {
            // Test with minimal required properties
            if (jsonContent.schema.required && jsonContent.schema.required.length > 0) {
                const minimalBody = this.generateMinimalExample(jsonContent.schema);
                tests.push({
                    ...baseTest,
                    id: uuidv4(),
                    name: `${baseTest.name} - Minimal Body`,
                    testType: 'minimal_body',
                    description: `${baseTest.description} (Testing with minimal required properties)`,
                    requestBody: { ...baseTest.requestBody, example: minimalBody }
                });
            }
            
            // Test with invalid/missing required fields
            if (jsonContent.schema.required) {
                jsonContent.schema.required.forEach(requiredField => {
                    const invalidBody = this.generateExampleWithMissingField(jsonContent.schema, requiredField);
                    tests.push({
                        ...baseTest,
                        id: uuidv4(),
                        name: `${baseTest.name} - Missing ${requiredField}`,
                        testType: 'missing_required_field',
                        description: `Test with missing required field: ${requiredField}`,
                        requestBody: { ...baseTest.requestBody, example: invalidBody },
                        assertions: [{ type: 'status_code', expected: 400, actual: null }]
                    });
                });
            }
        }
        
        // Test different content types if available
        contentTypes.forEach(contentType => {
            if (contentType !== 'application/json') {
                tests.push({
                    ...baseTest,
                    id: uuidv4(),
                    name: `${baseTest.name} - ${contentType}`,
                    testType: 'content_type_variation',
                    description: `Test with content type: ${contentType}`,
                    requestBody: {
                        ...baseTest.requestBody,
                        contentType: contentType,
                        example: this.generateExampleForContentType(contentType, spec.requestBody.content[contentType])
                    }
                });
            }
        });
        
        return tests;
    }
    
    generateErrorScenarioTests(baseTest, spec) {
        const tests = [];
        const responses = spec.responses || {};
        
        // Generate tests for each error response code
        Object.keys(responses).forEach(statusCode => {
            const code = parseInt(statusCode);
            if (code >= 400) {
                tests.push({
                    ...baseTest,
                    id: uuidv4(),
                    name: `${baseTest.name} - Error ${statusCode}`,
                    testType: 'error_scenario',
                    description: `Test scenario that should return ${statusCode}: ${responses[statusCode].description || 'Error response'}`,
                    assertions: [{ type: 'status_code', expected: code, actual: null }],
                    parameters: this.generateErrorTriggeringParameters(baseTest.parameters, code)
                });
            }
        });
        
        // Common error scenarios
        if (!responses['400']) {
            tests.push({
                ...baseTest,
                id: uuidv4(),
                name: `${baseTest.name} - Invalid Parameters`,
                testType: 'invalid_params',
                description: 'Test with invalid parameter values',
                assertions: [{ type: 'status_code', expected: 400, actual: null }],
                parameters: this.generateInvalidParameters(baseTest.parameters)
            });
        }
        
        if (!responses['404']) {
            tests.push({
                ...baseTest,
                id: uuidv4(),
                name: `${baseTest.name} - Not Found`,
                testType: 'not_found',
                description: 'Test with parameters that should result in not found',
                assertions: [{ type: 'status_code', expected: 404, actual: null }],
                parameters: this.generateNotFoundParameters(baseTest.parameters)
            });
        }
        
        return tests;
    }
    
    generateAuthenticationTests(baseTest, spec, api) {
        const tests = [];
        
        // Test without authentication
        tests.push({
            ...baseTest,
            id: uuidv4(),
            name: `${baseTest.name} - No Auth`,
            testType: 'no_auth',
            description: 'Test without authentication',
            assertions: [{ type: 'status_code', expected: 401, actual: null }],
            headers: {} // Remove auth headers
        });
        
        // Test with invalid authentication
        tests.push({
            ...baseTest,
            id: uuidv4(),
            name: `${baseTest.name} - Invalid Auth`,
            testType: 'invalid_auth',
            description: 'Test with invalid authentication',
            assertions: [{ type: 'status_code', expected: 401, actual: null }],
            headers: { ...baseTest.headers, 'Authorization': 'Bearer invalid_token' }
        });
        
        return tests;
    }

    extractParameters(parameters, api) {
        if (!parameters || parameters.length === 0) return [];

        return parameters.map(param => {
            let resolvedParam = param;
            
            if (param.$ref) {
                resolvedParam = this.resolveReference(param.$ref, api);
            }

            return {
                name: resolvedParam.name,
                in: resolvedParam.in,
                description: resolvedParam.description || '',
                required: resolvedParam.required || false,
                type: resolvedParam.schema?.type || 'string',
                format: resolvedParam.schema?.format,
                enum: resolvedParam.schema?.enum,
                minimum: resolvedParam.schema?.minimum,
                maximum: resolvedParam.schema?.maximum,
                pattern: resolvedParam.schema?.pattern,
                example: resolvedParam.schema?.example || resolvedParam.example,
                value: this.generateExample(resolvedParam.schema || { type: 'string' })
            };
        });
    }

    resolveReference($ref, api) {
        const parts = $ref.split('/').slice(1);
        let current = api;
        
        for (const part of parts) {
            current = current[part];
            if (!current) {
                throw new Error(`Could not resolve reference: ${$ref}`);
            }
        }
        
        return current;
    }

    extractRequestBody(requestBody) {
        if (!requestBody) return null;

        const content = requestBody.content;
        if (content && content['application/json']) {
            const jsonSchema = content['application/json'].schema;
            return {
                contentType: 'application/json',
                schema: jsonSchema,
                example: this.generateExample(jsonSchema),
                required: requestBody.required || false
            };
        }

        return null;
    }

    generateExample(schema) {
        if (!schema) return {};
        
        switch (schema.type) {
            case 'string':
                if (schema.enum) return schema.enum[0];
                return schema.example || 'example_string';
            case 'number':
            case 'integer':
                return schema.example || 123;
            case 'boolean':
                return schema.example !== undefined ? schema.example : true;
            case 'object':
                const example = {};
                if (schema.properties) {
                    Object.keys(schema.properties).forEach(key => {
                        example[key] = this.generateExample(schema.properties[key]);
                    });
                }
                return example;
            case 'array':
                return [this.generateExample(schema.items)];
            default:
                return null;
        }
    }

    generateMinimalExample(schema) {
        if (!schema.properties || !schema.required) return {};
        
        const minimal = {};
        schema.required.forEach(field => {
            if (schema.properties[field]) {
                minimal[field] = this.generateExample(schema.properties[field]);
            }
        });
        return minimal;
    }
    
    generateExampleWithMissingField(schema, missingField) {
        const example = this.generateExample(schema);
        delete example[missingField];
        return example;
    }
    
    generateExampleForContentType(contentType, content) {
        if (contentType.includes('xml')) {
            return '<root><example>value</example></root>';
        } else if (contentType.includes('form')) {
            return 'key1=value1&key2=value2';
        } else if (content.schema) {
            return this.generateExample(content.schema);
        }
        return 'example data';
    }
    
    generateErrorTriggeringParameters(parameters, errorCode) {
        return parameters.map(param => {
            let errorValue = param.value;
            
            switch (errorCode) {
                case 400:
                    // Generate invalid values for 400 errors
                    if (param.type === 'integer') errorValue = 'not_a_number';
                    else if (param.type === 'string' && param.pattern) errorValue = 'invalid_format';
                    else if (param.enum) errorValue = 'not_in_enum';
                    break;
                case 404:
                    // Generate values that might not exist
                    if (param.name.toLowerCase().includes('id')) errorValue = '99999';
                    else if (param.type === 'string') errorValue = 'nonexistent';
                    break;
            }
            
            return { ...param, value: errorValue };
        });
    }
    
    generateInvalidParameters(parameters) {
        return parameters.map(param => {
            let invalidValue = param.value;
            
            if (param.type === 'integer') invalidValue = 'not_a_number';
            else if (param.type === 'number') invalidValue = 'not_a_number';
            else if (param.type === 'boolean') invalidValue = 'not_boolean';
            else if (param.enum) invalidValue = 'invalid_enum_value';
            else if (param.pattern) invalidValue = 'invalid_pattern';
            
            return { ...param, value: invalidValue };
        });
    }
    
    generateNotFoundParameters(parameters) {
        return parameters.map(param => {
            let notFoundValue = param.value;
            
            if (param.name.toLowerCase().includes('id')) {
                notFoundValue = '99999';
            } else if (param.name.toLowerCase().includes('name') || param.type === 'string') {
                notFoundValue = 'nonexistent_item';
            }
            
            return { ...param, value: notFoundValue };
        });
    }

    generateDefaultAssertions(responses) {
        if (!responses || Object.keys(responses).length === 0) {
            return [{ type: 'status_code', expected: 200, actual: null }];
        }

        return Object.keys(responses).map(statusCode => ({
            type: 'status_code',
            expected: parseInt(statusCode),
            actual: null
        }));
    }

    async executeApiTest(testConfig) {
        const startTime = new Date().toISOString();
        
        try {
            let url = testConfig.baseUrl + testConfig.path;
            const config = {
                method: testConfig.method,
                url: url,
                headers: {
                    'Content-Type': 'application/json',
                    ...testConfig.headers
                },
                timeout: 30000,
                validateStatus: () => true // Don't throw on any status code
            };

            // Add parameters
            if (testConfig.parameters && testConfig.parameters.length > 0) {
                testConfig.parameters.forEach(param => {
                    if (param.value !== undefined && param.value !== '') {
                        if (param.in === 'query') {
                            config.params = config.params || {};
                            config.params[param.name] = param.value;
                        } else if (param.in === 'header') {
                            config.headers[param.name] = param.value;
                        } else if (param.in === 'path') {
                            config.url = config.url.replace(`{${param.name}}`, param.value);
                        }
                    }
                });
            }

            // Add request body
            if (testConfig.requestBody && testConfig.requestBody.example) {
                config.data = testConfig.requestBody.example;
            }

            const response = await axios(config);
            
            // Process assertions
            const assertionResults = [];
            if (testConfig.assertions && testConfig.assertions.length > 0) {
                testConfig.assertions.forEach(assertion => {
                    if (assertion.type === 'status_code') {
                        assertionResults.push({
                            type: 'status_code',
                            expected: assertion.expected,
                            actual: response.status,
                            passed: response.status === assertion.expected
                        });
                    }
                });
            } else {
                assertionResults.push({
                    type: 'status_code',
                    expected: 200,
                    actual: response.status,
                    passed: response.status >= 200 && response.status < 300
                });
            }

            const endTime = new Date().toISOString();
            const passed = assertionResults.every(a => a.passed);

            return {
                id: uuidv4(),
                testId: testConfig.id,
                status: 'completed',
                passed,
                response: {
                    status: response.status,
                    statusText: response.statusText,
                    data: response.data,
                    headers: response.headers,
                    size: JSON.stringify(response.data).length
                },
                assertions: assertionResults,
                request: {
                    method: testConfig.method,
                    url,
                    headers: config.headers,
                    body: config.data
                },
                startTime,
                endTime,
                duration: new Date(endTime) - new Date(startTime)
            };
        } catch (error) {
            const endTime = new Date().toISOString();
            
            return {
                id: uuidv4(),
                testId: testConfig.id,
                status: 'failed',
                passed: false,
                error: error.message,
                startTime,
                endTime,
                duration: new Date(endTime) - new Date(startTime),
                assertions: []
            };
        }
    }

    async executeMultipleTests(tests, executeSequentially = false) {
        if (executeSequentially) {
            const results = [];
            for (const test of tests) {
                const result = await this.executeApiTest(test);
                results.push(result);
            }
            return results;
        } else {
            return Promise.all(tests.map(test => this.executeApiTest(test)));
        }
    }
}
