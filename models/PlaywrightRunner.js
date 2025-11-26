import { chromium } from 'playwright';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

export default class PlaywrightRunner {
    constructor(testSuiteManager) {
        this.activeRuns = new Map();
        this.testSuiteManager = testSuiteManager;
        this.variables = new Map(); // Store API response values
        this.executionOptions = {
            headless: false,
            screenshotOnFailure: true,
            timeout: 30000,
            retryCount: 0,
            slowMotion: 0,
            userAgent: undefined,
            proxy: undefined
        };
    }

    /**
     * Set execution options
     */
    setExecutionOptions(options) {
        this.executionOptions = {
            ...this.executionOptions,
            ...options
        };
    }

    async runTestSuite(suiteId, options = {}) {
        // Apply options for this run
        if (Object.keys(options).length > 0) {
            this.setExecutionOptions(options);
        }
        
        const runId = uuidv4();
        let browser;
        let context;
        let page;

        const result = {
            id: runId,
            suiteId: suiteId,
            status: 'running',
            totalScenarios: 0,
            passedScenarios: 0,
            failedScenarios: 0,
            totalSteps: 0,
            passedSteps: 0,
            failedSteps: 0,
            scenarios: [],
            executionMode: this.executionOptions.headless ? 'headless' : 'headful',
            startTime: new Date().toISOString(),
            endTime: null,
            error: null,
            duration: 0,
            message: 'Test suite execution completed'
        };

        this.activeRuns.set(runId, { result });

        try {
            // Get test suite configuration
            const testSuite = await this.testSuiteManager.getTestSuite(suiteId);
            if (!testSuite) {
                throw new Error(`Test suite with id ${suiteId} not found`);
            }

            // Get scenarios for this suite
            const scenarios = await this.testSuiteManager.getScenarios(suiteId) || [];
            result.totalScenarios = scenarios.length;
            
            console.log(`[PlaywrightRunner] Retrieved ${scenarios.length} scenarios for suite ${suiteId}`);
            if (scenarios.length > 0) {
                console.log('[PlaywrightRunner] Scenario IDs:', scenarios.map(s => `${s.id}:${s.name}`));
            }

            if (scenarios.length === 0) {
                result.status = 'passed';
                result.message = 'No scenarios to execute';
                result.endTime = new Date().toISOString();
                result.duration = new Date(result.endTime) - new Date(result.startTime);
                console.log('[PlaywrightRunner] No scenarios found, saving result and returning');
                
                // Save the result even when no scenarios
                await this.testSuiteManager.saveTestResult(result);
                return result;
            }

            // Launch browser with execution options
            const launchOptions = {
                headless: this.executionOptions.headless
            };
            
            if (this.executionOptions.proxy) {
                launchOptions.proxy = { server: this.executionOptions.proxy };
            }
            
            if (this.executionOptions.slowMotion) {
                launchOptions.slowMo = this.executionOptions.slowMotion;
            }

            browser = await chromium.launch(launchOptions);
            
            const contextOptions = {};
            if (this.executionOptions.userAgent) {
                contextOptions.userAgent = this.executionOptions.userAgent;
            }
            
            context = await browser.newContext(contextOptions);
            page = await context.newPage();
            
            // Setup popup handling based on settings
            if (this.executionOptions.autoAcceptPopups) {
                await this.setupPopupHandling(page);
            }
            
            this.activeRuns.set(runId, { result, browser });
            
            // Clear variables at start of test run
            this.clearVariables();

            // Execute each scenario
            for (const scenario of scenarios) {
                const scenarioResult = {
                    id: scenario.id,
                    name: scenario.name,
                    status: 'passed',
                    steps: [],
                    startTime: new Date().toISOString(),
                    endTime: null,
                    duration: 0,
                    passedSteps: 0,
                    failedSteps: 0
                };

                try {
                    const steps = await this.testSuiteManager.getSteps(suiteId, scenario.id) || [];
                    result.totalSteps += steps.length;
                    
                    for (const step of steps) {
                        const stepStartTime = new Date().toISOString();
                        try {
                            await this.executeScenarioStep(page, step, scenarioResult);
                            scenarioResult.passedSteps++;
                            result.passedSteps++;
                            
                            // Record successful step
                            scenarioResult.steps.push({
                                id: step.id,
                                description: step.description,
                                status: 'passed',
                                error: null,
                                screenshot: null,
                                startTime: stepStartTime,
                                endTime: new Date().toISOString()
                            });
                        } catch (error) {
                            scenarioResult.failedSteps++;
                            result.failedSteps++;
                            
                            // Take screenshot on failure if enabled
                            let screenshotPath = null;
                            try {
                                if (this.executionOptions.screenshotOnFailure) {
                                    screenshotPath = await this.captureScreenshot(page, runId, step.id);
                                }
                            } catch (screenshotError) {
                                console.warn('Failed to capture screenshot:', screenshotError.message);
                            }
                            
                            scenarioResult.status = 'failed';
                            scenarioResult.steps.push({
                                id: step.id,
                                description: step.description,
                                status: 'failed',
                                error: error.message,
                                screenshot: screenshotPath,
                                startTime: stepStartTime,
                                endTime: new Date().toISOString()
                            });
                        }
                    }
                    
                    // Mark scenario as failed if any steps failed
                    if (scenarioResult.failedSteps > 0) {
                        scenarioResult.status = 'failed';
                        result.failedScenarios++;
                    } else {
                        result.passedScenarios++;
                    }
                } catch (error) {
                    scenarioResult.status = 'failed';
                    scenarioResult.error = error.message;
                    result.failedScenarios++;
                    result.failedSteps++;
                }
                
                scenarioResult.endTime = new Date().toISOString();
                scenarioResult.duration = new Date(scenarioResult.endTime) - new Date(scenarioResult.startTime);
                result.scenarios.push(scenarioResult);
                
                console.log(`[PlaywrightRunner] Completed scenario ${scenario.name}: ${scenarioResult.status} (${scenarioResult.passedSteps}/${scenarioResult.passedSteps + scenarioResult.failedSteps} steps passed)`);
            }
            
            console.log(`[PlaywrightRunner] Final counts: ${result.passedScenarios}/${result.totalScenarios} scenarios passed, ${result.passedSteps}/${result.totalSteps} steps passed`);
            
            // Determine test suite status based on scenario and step results
            if (result.failedScenarios === 0 && result.failedSteps === 0) {
                result.status = 'passed';
                result.message = `All ${result.totalScenarios} scenarios passed (${result.passedSteps} steps)`;
            } else {
                result.status = 'failed';
                result.message = `${result.failedScenarios}/${result.totalScenarios} scenarios failed, ${result.failedSteps}/${result.totalSteps} steps failed`;
            }
        } catch (error) {
            result.status = 'failed';
            result.error = error.message;
            result.message = error.message;
            console.error('Test suite failed:', error);
        } finally {
            result.endTime = new Date().toISOString();
            result.duration = new Date(result.endTime) - new Date(result.startTime);
            
            if (browser) {
                await browser.close();
            }
            
            this.activeRuns.delete(runId);
            
            // Log final result before saving
            console.log(`[PlaywrightRunner] Saving test result:`, {
                id: result.id,
                status: result.status,
                totalScenarios: result.totalScenarios,
                passedScenarios: result.passedScenarios,
                failedScenarios: result.failedScenarios,
                totalSteps: result.totalSteps,
                passedSteps: result.passedSteps,
                failedSteps: result.failedSteps
            });
            
            // Save result to test manager
            await this.testSuiteManager.saveTestResult(result);
        }

        return result;
    }

    async runScenario(suiteId, scenarioId, options = {}) {
        // Apply options for this run
        if (Object.keys(options).length > 0) {
            this.setExecutionOptions(options);
        }

        const runId = uuidv4();
        let browser;
        let context;
        let page;

        const result = {
            id: runId,
            suiteId: suiteId,
            scenarioId: scenarioId,
            status: 'running',
            totalSteps: 0,
            passedSteps: 0,
            failedSteps: 0,
            steps: [],
            executionMode: this.executionOptions.headless ? 'headless' : 'headful',
            startTime: new Date().toISOString(),
            endTime: null,
            error: null,
            duration: 0,
            message: 'Scenario execution completed'
        };

        this.activeRuns.set(runId, { result });

        try {
            // Get scenario steps from database
            const steps = await this.testSuiteManager.getSteps(suiteId, scenarioId) || [];
            result.totalSteps = steps.length;

            if (steps.length === 0) {
                result.status = 'passed';
                result.message = 'No steps to execute';
                return result;
            }

            // Launch browser with execution options
            const launchOptions = {
                headless: this.executionOptions.headless,
                timeout: 30000 // Add timeout for browser launch
            };
            
            if (this.executionOptions.proxy) {
                launchOptions.proxy = { server: this.executionOptions.proxy };
            }
            
            if (this.executionOptions.slowMotion) {
                launchOptions.slowMo = this.executionOptions.slowMotion;
            }

            try {
                browser = await chromium.launch(launchOptions);
            } catch (launchError) {
                // If headful mode fails due to display issues, provide helpful error
                if (!this.executionOptions.headless && launchError.message.includes('Executable doesn\'t exist')) {
                    throw new Error('Headful mode requires a display server. Please run with headless mode or set up an X11 display.');
                }
                if (!this.executionOptions.headless && launchError.message.includes('Cannot find executable')) {
                    throw new Error('Playwright Chromium not found. Please install with: npx playwright install chromium');
                }
                throw launchError;
            }
            
            const contextOptions = {};
            if (this.executionOptions.userAgent) {
                contextOptions.userAgent = this.executionOptions.userAgent;
            }
            
            context = await browser.newContext(contextOptions);
            page = await context.newPage();
            
            // Setup popup handling based on settings
            if (this.executionOptions.autoAcceptPopups) {
                await this.setupPopupHandling(page);
            }
            
            this.activeRuns.set(runId, { result, browser });
            
            // Clear variables at start of test run
            this.clearVariables();

            // Execute steps
            for (const step of steps) {
                try {
                    await this.executeScenarioStep(page, step, result);
                    result.passedSteps++;
                } catch (error) {
                    result.failedSteps++;
                    
                    // Take screenshot on failure if enabled
                    let screenshotPath = null;
                    try {
                        if (this.executionOptions.screenshotOnFailure) {
                            screenshotPath = await this.captureScreenshot(page, runId, step.id);
                        }
                    } catch (screenshotError) {
                        console.warn('Failed to capture screenshot:', screenshotError.message);
                    }
                    
                    result.steps.push({
                        id: step.id,
                        name: step.description || step.action,
                        description: step.description,
                        status: 'failed',
                        error: error.message,
                        errorDetails: {
                            type: error.name || 'Error',
                            message: error.message,
                            stack: error.stack
                        },
                        screenshot: screenshotPath,
                        startTime: new Date().toISOString(),
                        endTime: new Date().toISOString()
                    });
                }
            }
            
            // Test passes only if NO steps failed
            result.status = result.failedSteps === 0 ? 'passed' : 'failed';
        } catch (error) {
            result.status = 'failed';
            result.error = error.message;
            
            // Provide better error messages for common issues
            if (!this.executionOptions.headless) {
                if (error.message.includes('Cannot find executable') || error.message.includes('Executable doesn\'t exist')) {
                    result.message = 'Headful mode not available: No X11 display detected. Switch to headless mode or configure a display.';
                    result.error = 'Display server not available - running in headless mode is recommended for servers without a display.';
                } else {
                    result.message = `Headful mode error: ${error.message}`;
                }
            } else {
                result.message = error.message;
            }
            
            console.error('Scenario execution failed:', error);
        } finally {
            result.endTime = new Date().toISOString();
            result.duration = new Date(result.endTime) - new Date(result.startTime);
            
            if (browser) {
                await browser.close();
            }
            
            this.activeRuns.delete(runId);
            
            // Save result to test manager
            await this.testSuiteManager.saveTestResult(result);
        }

        return result;
    }

    async executeScenarioStep(page, step, result) {
        const stepResult = {
            id: step.id,
            description: step.description,
            action: step.action,
            status: 'running',
            startTime: new Date().toISOString(),
            endTime: null,
            error: null,
            duration: 0
        };

        try {
            switch (step.action) {
                case 'navigate':
                    const urlWithVars = this.replaceVariables(step.testData);
                    await page.goto(urlWithVars, { 
                        waitUntil: this.executionOptions.waitForLoadState || 'networkidle'
                    });
                    if (this.executionOptions.autoWaitAfterActions) {
                        await page.waitForLoadState(this.executionOptions.waitForLoadState || 'domcontentloaded');
                    }
                    break;
                    
                case 'click':
                    await page.locator(step.selector).waitFor({ state: 'visible' });
                    await page.click(step.selector);
                    if (this.executionOptions.autoWaitAfterActions) {
                        await page.waitForLoadState(this.executionOptions.waitForLoadState || 'domcontentloaded');
                        await page.waitForTimeout(100); // Brief wait for UI updates
                    }
                    break;
                    
                case 'type':
                    await page.locator(step.selector).waitFor({ state: 'visible' });
                    const textWithVars = this.replaceVariables(step.testData);
                    await page.fill(step.selector, textWithVars);
                    if (this.executionOptions.autoWaitAfterActions) {
                        await page.waitForTimeout(100); // Brief wait for UI updates
                    }
                    break;
                    
                case 'select':
                    await page.locator(step.selector).waitFor({ state: 'visible' });
                    const optionWithVars = this.replaceVariables(step.testData);
                    await page.selectOption(step.selector, optionWithVars);
                    if (this.executionOptions.autoWaitAfterActions) {
                        await page.waitForTimeout(100);
                    }
                    break;
                    
                case 'hover':
                    await page.locator(step.selector).waitFor({ state: 'visible' });
                    await page.hover(step.selector);
                    if (this.executionOptions.autoWaitAfterActions) {
                        await page.waitForTimeout(100);
                    }
                    break;
                    
                case 'fill':
                    const formData = JSON.parse(step.testData);
                    for (const [key, value] of Object.entries(formData)) {
                        await page.fill(`[name="${key}"]`, value);
                    }
                    break;
                    
                case 'check':
                    await page.locator(step.selector).waitFor({ state: 'visible' });
                    await page.check(step.selector);
                    if (this.executionOptions.autoWaitAfterActions) {
                        await page.waitForTimeout(100);
                    }
                    break;
                    
                case 'uncheck':
                    await page.locator(step.selector).waitFor({ state: 'visible' });
                    await page.uncheck(step.selector);
                    if (this.executionOptions.autoWaitAfterActions) {
                        await page.waitForTimeout(100);
                    }
                    break;
                    
                case 'screenshot':
                    const screenshotPath = path.join('screenshots', `${step.id}.png`);
                    if (!fs.existsSync('screenshots')) {
                        fs.mkdirSync('screenshots', { recursive: true });
                    }
                    if (step.selector) {
                        const element = await page.$(step.selector);
                        if (element) {
                            await element.screenshot({ path: screenshotPath });
                        }
                    } else {
                        if (this.executionOptions.fullPageScreenshots) {
                            await page.screenshot({ path: screenshotPath, fullPage: true });
                        } else {
                            await page.screenshot({ path: screenshotPath });
                        }
                    }
                    break;
                    
                case 'wait':
                    const waitTime = parseInt(step.testData) || 1000;
                    if (step.selector) {
                        await page.waitForSelector(step.selector);
                    } else {
                        await page.waitForTimeout(waitTime);
                    }
                    break;
                    
                case 'verify-text':
                    const element = await page.$(step.selector);
                    const text = await element?.textContent();
                    if (text !== step.testData) {
                        throw new Error(`Expected text "${step.testData}" but got "${text}"`);
                    }
                    break;
                    
                case 'verify-element':
                    const exists = await page.$(step.selector);
                    if (!exists) {
                        throw new Error(`Element "${step.selector}" not found`);
                    }
                    break;
                    
                case 'api-call':
                    const apiResult = await this.executeApiCall(step.testData);
                    const variableName = step.selector; // Using selector field as variable name
                    this.variables.set(variableName, apiResult);
                    console.log(`API call completed. Stored response in variable: ${variableName}`);
                    break;
                    
                case 'decrypt-api-call':
                    const decryptResult = await this.executeApiCall(step.testData);
                    const decryptVariableName = step.selector;
                    this.variables.set(decryptVariableName, decryptResult);
                    console.log(`Decrypt API call completed. Stored decrypted response in variable: ${decryptVariableName}`);
                    break;

                default:
                    throw new Error(`Unknown action type: ${step.action}`);
            }
            
            stepResult.status = 'passed';
        } catch (error) {
            stepResult.status = 'failed';
            stepResult.error = error.message;
            throw error;
        } finally {
            stepResult.endTime = new Date().toISOString();
            stepResult.duration = new Date(stepResult.endTime) - new Date(stepResult.startTime);
            result.steps.push(stepResult);
        }
    }

    async executeStep(page, step, result) {
        const stepResult = {
            id: uuidv4(),
            name: step.name,
            type: step.type,
            status: 'running',
            startTime: new Date().toISOString(),
            endTime: null,
            error: null,
            duration: 0
        };

        try {
            switch (step.type) {
                case 'navigate':
                    await page.goto(step.url, { waitUntil: 'networkidle' });
                    break;
                    
                case 'click':
                    await page.click(step.selector, { timeout: 5000 });
                    break;
                    
                case 'fill':
                    await page.fill(step.selector, step.value, { timeout: 5000 });
                    break;
                    
                case 'select':
                    await page.selectOption(step.selector, step.value, { timeout: 5000 });
                    break;
                    
                case 'assert':
                    const element = await page.$(step.selector);
                    if (!element) {
                        if (step.required) {
                            throw new Error(`Element ${step.selector} not found`);
                        }
                    } else if (step.expected) {
                        const text = await page.textContent(step.selector);
                        if (!text.includes(step.expected)) {
                            throw new Error(`Expected text "${step.expected}" not found in element`);
                        }
                    }
                    break;
                    
                case 'wait':
                    await page.waitForTimeout(step.duration || 1000);
                    break;
                    
                case 'waitFor':
                    await page.waitForSelector(step.selector, { timeout: 10000 });
                    break;
                    
                case 'screenshot':
                    try {
                        const screenshotName = `${step.name}-${Date.now()}.png`;
                        const screenshotsDir = 'screenshots';
                        if (!fs.existsSync(screenshotsDir)) {
                            fs.mkdirSync(screenshotsDir, { recursive: true });
                        }
                        await page.screenshot({ path: path.join(screenshotsDir, screenshotName) });
                        stepResult.screenshot = screenshotName;
                    } catch (err) {
                        console.warn('Screenshot failed (continuing):', err.message);
                    }
                    break;
                    
                case 'type':
                    await page.type(step.selector, step.value, { delay: 50 });
                    break;

                default:
                    throw new Error(`Unknown step type: ${step.type}`);
            }
            
            stepResult.status = 'passed';
        } catch (error) {
            stepResult.status = 'failed';
            stepResult.error = error.message;
            throw error;
        } finally {
            stepResult.endTime = new Date().toISOString();
            stepResult.duration = new Date(stepResult.endTime) - new Date(stepResult.startTime);
            result.steps.push(stepResult);
        }
    }

    getActiveRuns() {
        return Array.from(this.activeRuns.values());
    }

    getActiveRunCount() {
        return this.activeRuns.size;
    }

    /**
     * Setup popup handling for automatic acceptance
     */
    async setupPopupHandling(page) {
        try {
            // Handle alert dialogs
            page.on('dialog', async dialog => {
                console.log(`Auto-accepting dialog: ${dialog.type()} - "${dialog.message()}"`);
                
                switch (dialog.type()) {
                    case 'alert':
                        await dialog.accept();
                        break;
                    case 'confirm':
                        await dialog.accept(); // Always accept confirm dialogs
                        break;
                    case 'prompt':
                        await dialog.accept(dialog.defaultValue() || ''); // Accept with default or empty value
                        break;
                    case 'beforeunload':
                        await dialog.accept(); // Accept page leave confirmations
                        break;
                    default:
                        await dialog.accept();
                }
            });

            // Handle popup windows (new browser contexts/pages)
            page.context().on('page', async newPage => {
                if (this.executionOptions.autoAcceptPopups) {
                    console.log('Auto-handling popup window');
                    // Setup popup handling for the new page as well
                    await this.setupPopupHandling(newPage);
                }
            });

            console.log('Popup auto-acceptance enabled');
        } catch (error) {
            console.error('Error setting up popup handling:', error);
        }
    }

    /**
     * Execute API call and return response data
     */
    async executeApiCall(configJson) {
        try {
            // Replace variables in the configuration JSON first
            const configWithVars = this.replaceVariables(configJson);
            const config = JSON.parse(configWithVars);
            
            let { method = 'GET', url, headers = {}, body, responseField, chainedCalls } = config;
            
            // Replace variables in individual fields
            url = this.replaceVariables(url);
            
            // Replace variables in headers
            if (headers && typeof headers === 'object') {
                for (const [key, value] of Object.entries(headers)) {
                    headers[key] = this.replaceVariables(String(value));
                }
            }
            
            // Replace variables in body
            if (body) {
                if (typeof body === 'string') {
                    body = this.replaceVariables(body);
                } else if (typeof body === 'object') {
                    body = JSON.parse(this.replaceVariables(JSON.stringify(body)));
                }
            }
            
            const axiosConfig = {
                method: method.toLowerCase(),
                url: url,
                headers: {
                    'Content-Type': 'application/json',
                    ...headers
                },
                data: body
            };
            
            console.log(`Making API call to: ${url} with method: ${method}`);
            const response = await axios(axiosConfig);
            const responseData = response.data;
            
            let result = responseData;
            
            // If responseField is specified, extract specific field from response
            if (responseField) {
                result = this.extractValueByPath(responseData, responseField);
            }
            
            // Handle chained calls (for multi-step API operations like encrypt/decrypt)
            if (chainedCalls && Array.isArray(chainedCalls)) {
                for (const chainedCall of chainedCalls) {
                    // Store intermediate result in a temporary variable
                    const tempVar = chainedCall.inputVariable || 'previousResponse';
                    this.variables.set(tempVar, result);
                    
                    // Execute the chained call
                    result = await this.executeApiCall(JSON.stringify(chainedCall));
                }
            }
            
            return result;
        } catch (error) {
            if (error.response) {
                throw new Error(`API call failed: ${error.response.status} ${error.response.statusText} - ${JSON.stringify(error.response.data)}`);
            } else if (error.message.includes('JSON')) {
                throw new Error(`Invalid API configuration JSON: ${error.message}`);
            } else {
                throw new Error(`API call execution failed: ${error.message}`);
            }
        }
    }

    /**
     * Extract value from object using dot notation path (e.g., "user.id", "data[0].token")
     */
    extractValueByPath(obj, path) {
        return path.split('.').reduce((current, key) => {
            // Handle array access like data[0]
            if (key.includes('[') && key.includes(']')) {
                const [arrayKey, indexStr] = key.split('[');
                const index = parseInt(indexStr.replace(']', ''));
                return current?.[arrayKey]?.[index];
            }
            return current?.[key];
        }, obj);
    }

    /**
     * Replace variables in text using {{variableName}} syntax
     */
    replaceVariables(text) {
        if (typeof text !== 'string') return text;
        
        return text.replace(/\{\{(\w+)\}\}/g, (match, variableName) => {
            if (this.variables.has(variableName)) {
                const value = this.variables.get(variableName);
                return typeof value === 'object' ? JSON.stringify(value) : String(value);
            }
            return match; // Return original if variable not found
        });
    }

    /**
     * Clear stored variables (called at start of each test run)
     */
    clearVariables() {
        this.variables.clear();
    }

    /**
     * Capture screenshot on test failure
     */
    async captureScreenshot(page, runId, stepId) {
        try {
            const fs = await import('fs');
            const path = await import('path');
            
            // Create screenshots directory if it doesn't exist
            const screenshotsDir = path.join(process.cwd(), 'screenshots');
            if (!fs.existsSync(screenshotsDir)) {
                fs.mkdirSync(screenshotsDir, { recursive: true });
            }
            
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const filename = `failure_${runId}_${stepId}_${timestamp}.png`;
            const screenshotPath = path.join(screenshotsDir, filename);
            
            await page.screenshot({
                path: screenshotPath,
                fullPage: true
            });
            
            console.log(`Screenshot captured: ${screenshotPath}`);
            return `/screenshots/${filename}`;
        } catch (error) {
            console.error('Failed to capture screenshot:', error);
            throw error;
        }
    }
}
