import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class DatabaseManager {
    constructor() {
        this.db = null;
    }

    async initialize() {
        return new Promise((resolve, reject) => {
            this.db = new sqlite3.Database(join(__dirname, 'test-platform.db'), (err) => {
                if (err) {
                    reject(err);
                    return;
                }
                this.createTables()
                    .then(() => {
                        console.log('Database initialized');
                        resolve();
                    })
                    .catch(reject);
            });
        });
    }

    async run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) reject(err);
                else resolve(this);
            });
        });
    }

    async get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    async all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows || []);
            });
        });
    }

    async createTables() {
        const tables = [
            // Test Suites table
            `CREATE TABLE IF NOT EXISTS test_suites (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,
            // Scenarios table
            `CREATE TABLE IF NOT EXISTS scenarios (
                id TEXT PRIMARY KEY,
                suite_id TEXT NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (suite_id) REFERENCES test_suites (id)
            )`,
            // Test Steps table
            `CREATE TABLE IF NOT EXISTS test_steps (
                id TEXT PRIMARY KEY,
                scenario_id TEXT,
                suite_id TEXT NOT NULL,
                type TEXT NOT NULL,
                name TEXT NOT NULL,
                selector TEXT,
                url TEXT,
                value TEXT,
                expected TEXT,
                duration INTEGER,
                order_index INTEGER,
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (suite_id) REFERENCES test_suites (id),
                FOREIGN KEY (scenario_id) REFERENCES scenarios (id)
            )`,
            // Test Results table
            `CREATE TABLE IF NOT EXISTS test_results (
                id TEXT PRIMARY KEY,
                suite_id TEXT NOT NULL,
                status TEXT NOT NULL,
                start_time DATETIME,
                end_time DATETIME,
                duration INTEGER DEFAULT 0,
                total_scenarios INTEGER DEFAULT 0,
                passed_scenarios INTEGER DEFAULT 0,
                failed_scenarios INTEGER DEFAULT 0,
                total_steps INTEGER DEFAULT 0,
                passed_steps INTEGER DEFAULT 0,
                failed_steps INTEGER DEFAULT 0,
                execution_mode TEXT DEFAULT 'headless',
                error_message TEXT,
                steps_data TEXT,
                scenarios_data TEXT,
                FOREIGN KEY (suite_id) REFERENCES test_suites (id)
            )`,
            // App settings table
            `CREATE TABLE IF NOT EXISTS app_settings (
                id INTEGER PRIMARY KEY,
                settings TEXT NOT NULL,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,
            // Schedules table
            `CREATE TABLE IF NOT EXISTS schedules (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                suite_id TEXT NOT NULL,
                cron_expression TEXT NOT NULL,
                enabled BOOLEAN DEFAULT 1,
                last_run DATETIME,
                next_run DATETIME,
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (suite_id) REFERENCES test_suites (id)
            )`,
            // API Tests table
            `CREATE TABLE IF NOT EXISTS api_tests (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                method TEXT NOT NULL,
                base_url TEXT NOT NULL,
                path TEXT NOT NULL,
                parameters TEXT,
                request_body TEXT,
                assertions TEXT,
                test_type TEXT DEFAULT 'basic',
                swagger_spec_id TEXT,
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (swagger_spec_id) REFERENCES swagger_specifications (id)
            )`,
            // Swagger Specifications table
            `CREATE TABLE IF NOT EXISTS swagger_specifications (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                title TEXT,
                description TEXT,
                version TEXT,
                openapi_version TEXT,
                spec_data TEXT NOT NULL,
                is_raw BOOLEAN DEFAULT 0,
                source_type TEXT DEFAULT 'file',
                endpoint_count INTEGER DEFAULT 0,
                status TEXT DEFAULT 'active',
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,
            // API Test Chains table
            `CREATE TABLE IF NOT EXISTS api_test_chains (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                steps TEXT NOT NULL,
                variables TEXT,
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,
            // Test Chain Executions table
            `CREATE TABLE IF NOT EXISTS test_chain_executions (
                id TEXT PRIMARY KEY,
                chain_id TEXT NOT NULL,
                status TEXT NOT NULL,
                start_time DATETIME,
                end_time DATETIME,
                duration INTEGER DEFAULT 0,
                total_steps INTEGER DEFAULT 0,
                passed_steps INTEGER DEFAULT 0,
                failed_steps INTEGER DEFAULT 0,
                results TEXT,
                variables TEXT,
                error_message TEXT,
                created DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (chain_id) REFERENCES api_test_chains (id)
            )`
        ];

        for (const table of tables) {
            await this.run(table);
        }
    }

    // Test Suites methods
    async getAllTestSuites() {
        return await this.all(`
            SELECT * FROM test_suites ORDER BY created DESC
        `);
    }

    async getTestSuite(id) {
        const suite = await this.get(`
            SELECT * FROM test_suites WHERE id = ?
        `, [id]);

        if (suite) {
            suite.steps = await this.all(`
                SELECT * FROM test_steps 
                WHERE suite_id = ? 
                ORDER BY order_index ASC
            `, [id]);
        }

        return suite;
    }

    async createTestSuite(suiteData) {
        const id = uuidv4();
        
        await this.run(`
            INSERT INTO test_suites (id, name, description)
            VALUES (?, ?, ?)
        `, [id, suiteData.name, suiteData.description]);

        return this.getTestSuite(id);
    }

    async updateTestSuite(id, suiteData) {
        await this.run(`
            UPDATE test_suites 
            SET name = ?, description = ?, updated = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [suiteData.name, suiteData.description, id]);

        return this.getTestSuite(id);
    }

    async deleteTestSuite(id) {
        await this.run(`DELETE FROM test_steps WHERE suite_id = ?`, [id]);
        await this.run(`DELETE FROM test_suites WHERE id = ?`, [id]);
        return true;
    }

    async addTestStep(suiteId, stepData) {
        const stepId = uuidv4();
        
        await this.run(`
            INSERT INTO test_steps (id, suite_id, type, name, selector, url, value, expected, order_index)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            stepId, suiteId, stepData.type, stepData.name, 
            stepData.selector || null, stepData.url || null, 
            stepData.value || null, stepData.expected || null, stepData.order
        ]);

        return this.get(`SELECT * FROM test_steps WHERE id = ?`, [stepId]);
    }

    // Test Results methods
    async saveTestResult(result) {
        await this.run(`
            INSERT INTO test_results (
                id, suite_id, status, start_time, end_time, duration,
                total_scenarios, passed_scenarios, failed_scenarios,
                total_steps, passed_steps, failed_steps,
                execution_mode, error_message, steps_data, scenarios_data
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            result.id,
            result.suiteId,
            result.status,
            result.startTime,
            result.endTime,
            result.duration || 0,
            result.totalScenarios || 0,
            result.passedScenarios || 0,
            result.failedScenarios || 0,
            result.totalSteps || 0,
            result.passedSteps || 0,
            result.failedSteps || 0,
            result.executionMode || 'headless',
            result.error,
            JSON.stringify(result.steps || []),
            JSON.stringify(result.scenarios || [])
        ]);
    }

    async getTestResults(suiteId = null, limit = 10) {
        let query = `
            SELECT 
                tr.id, tr.suite_id, ts.name as suite_name,
                tr.status, tr.start_time, tr.end_time, tr.duration,
                tr.total_scenarios, tr.passed_scenarios, tr.failed_scenarios,
                tr.total_steps, tr.passed_steps, tr.failed_steps,
                tr.execution_mode, tr.error_message, tr.steps_data, tr.scenarios_data
            FROM test_results tr
            LEFT JOIN test_suites ts ON tr.suite_id = ts.id
        `;
        let params = [];

        if (suiteId) {
            query += ` WHERE tr.suite_id = ?`;
            params.push(suiteId);
        }

        query += ` ORDER BY tr.start_time DESC LIMIT ?`;
        params.push(limit);

        return await this.all(query, params);
    }

    async getTestResult(id) {
        return await this.get(`
            SELECT tr.*, ts.name as suite_name
            FROM test_results tr
            LEFT JOIN test_suites ts ON tr.suite_id = ts.id
            WHERE tr.id = ?
        `, [id]);
    }

    async deleteTestResult(id) {
        const result = await this.run(`
            DELETE FROM test_results WHERE id = ?
        `, [id]);
        return result.changes > 0;
    }

    // Schedule methods
    async getAllSchedules() {
        return await this.all(`
            SELECT s.*, ts.name as suite_name 
            FROM schedules s
            LEFT JOIN test_suites ts ON s.suite_id = ts.id
            ORDER BY s.created DESC
        `);
    }

    async createSchedule(scheduleData) {
        const id = uuidv4();
        
        await this.run(`
            INSERT INTO schedules (id, name, suite_id, cron_expression, enabled, next_run)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            id,
            scheduleData.name,
            scheduleData.suiteId,
            scheduleData.cronExpression,
            scheduleData.enabled ? 1 : 0,
            scheduleData.nextRun
        ]);

        return this.getSchedule(id);
    }

    async getSchedule(id) {
        return await this.get(`
            SELECT s.*, ts.name as suite_name 
            FROM schedules s
            LEFT JOIN test_suites ts ON s.suite_id = ts.id
            WHERE s.id = ?
        `, [id]);
    }

    async updateSchedule(id, scheduleData) {
        // Build dynamic UPDATE query based on provided fields
        const updates = [];
        const values = [];

        if (scheduleData.name !== undefined) {
            updates.push('name = ?');
            values.push(scheduleData.name);
        }
        if (scheduleData.cronExpression !== undefined) {
            updates.push('cron_expression = ?');
            values.push(scheduleData.cronExpression);
        }
        if (scheduleData.enabled !== undefined) {
            updates.push('enabled = ?');
            values.push(scheduleData.enabled ? 1 : 0);
        }
        if (scheduleData.nextRun !== undefined) {
            updates.push('next_run = ?');
            values.push(scheduleData.nextRun);
        }
        if (scheduleData.lastRun !== undefined) {
            updates.push('last_run = ?');
            values.push(scheduleData.lastRun);
        }

        if (updates.length === 0) {
            return this.getSchedule(id);
        }

        values.push(id);

        await this.run(`
            UPDATE schedules
            SET ${updates.join(', ')}
            WHERE id = ?
        `, values);

        return this.getSchedule(id);
    }

    async deleteSchedule(id) {
        await this.run(`DELETE FROM schedules WHERE id = ?`, [id]);
        return true;
    }

    // Scenario methods
    async getAllScenarios(suiteId) {
        return await this.all(`
            SELECT * FROM scenarios 
            WHERE suite_id = ?
            ORDER BY created DESC
        `, [suiteId]);
    }

    async getScenario(id) {
        const scenario = await this.get(`
            SELECT * FROM scenarios WHERE id = ?
        `, [id]);

        if (scenario) {
            scenario.steps = await this.all(`
                SELECT * FROM test_steps 
                WHERE scenario_id = ? 
                ORDER BY order_index ASC
            `, [id]);
        }

        return scenario;
    }

    async createScenario(scenarioData) {
        const id = uuidv4();
        
        await this.run(`
            INSERT INTO scenarios (id, suite_id, name, description)
            VALUES (?, ?, ?, ?)
        `, [id, scenarioData.suiteId, scenarioData.name, scenarioData.description || '']);

        return this.getScenario(id);
    }

    async updateScenario(id, scenarioData) {
        await this.run(`
            UPDATE scenarios 
            SET name = ?, description = ?, updated = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [scenarioData.name, scenarioData.description || '', id]);

        return this.getScenario(id);
    }

    async deleteScenario(id) {
        // Delete associated steps
        await this.run(`DELETE FROM test_steps WHERE scenario_id = ?`, [id]);
        // Delete scenario
        await this.run(`DELETE FROM scenarios WHERE id = ?`, [id]);
        return true;
    }

    // Methods for adding steps to scenarios
    async addScenarioStep(scenarioId, stepData) {
        const stepId = uuidv4();
        const scenario = await this.get(`SELECT suite_id FROM scenarios WHERE id = ?`, [scenarioId]);
        
        if (!scenario) {
            throw new Error('Scenario not found');
        }
        
        await this.run(`
            INSERT INTO test_steps (id, scenario_id, suite_id, type, name, selector, url, value, expected, order_index)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            stepId, 
            scenarioId,
            scenario.suite_id,
            stepData.type, 
            stepData.name, 
            stepData.selector || null, 
            stepData.url || null, 
            stepData.value || null, 
            stepData.expected || null, 
            stepData.order || 0
        ]);

        return this.get(`SELECT * FROM test_steps WHERE id = ?`, [stepId]);
    }

    // Swagger Specifications methods
    async createSwaggerSpec(specData) {
        const id = uuidv4();
        const content = specData.content || specData.data;
        const isRaw = specData.type === 'yaml' || specData.isRaw || false;
        
        await this.run(`
            INSERT INTO swagger_specifications (
                id, name, title, description, version, openapi_version, 
                spec_data, is_raw, source_type, endpoint_count, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            id, specData.name, specData.title || specData.name, specData.description || '',
            specData.version || '1.0.0', specData.openApiVersion || '', 
            content, isRaw ? 1 : 0, 
            specData.sourceType || 'file', specData.endpointCount || 0, 'active'
        ]);
        return this.getSwaggerSpec(id);
    }

    async getSwaggerSpec(id) {
        return this.get(`SELECT * FROM swagger_specifications WHERE id = ?`, [id]);
    }

    async getAllSwaggerSpecs() {
        return this.all(`SELECT * FROM swagger_specifications ORDER BY created DESC`);
    }

    async updateSwaggerSpec(id, specData) {
        const content = specData.content || specData.data;
        const isRaw = specData.type === 'yaml' || specData.isRaw || false;
        
        await this.run(`
            UPDATE swagger_specifications 
            SET name = ?, title = ?, description = ?, version = ?, 
                openapi_version = ?, spec_data = ?, is_raw = ?, 
                endpoint_count = ?, updated = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            specData.name, specData.title || specData.name, specData.description || '',
            specData.version || '1.0.0', specData.openApiVersion || '',
            content, isRaw ? 1 : 0,
            specData.endpointCount || 0, id
        ]);
        return this.getSwaggerSpec(id);
    }

    async deleteSwaggerSpec(id) {
        // Delete associated API tests first
        await this.run(`DELETE FROM api_tests WHERE swagger_spec_id = ?`, [id]);
        // Delete the spec
        await this.run(`DELETE FROM swagger_specifications WHERE id = ?`, [id]);
        return true;
    }

    // API Tests methods
    async createApiTest(testData) {
        const id = uuidv4();
        await this.run(`
            INSERT INTO api_tests (
                id, name, description, method, base_url, path, 
                parameters, request_body, assertions, test_type, swagger_spec_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            id, testData.name, testData.description || '', testData.method,
            testData.baseUrl || '', testData.path, 
            JSON.stringify(testData.parameters || []), 
            JSON.stringify(testData.requestBody || {}),
            JSON.stringify(testData.assertions || []),
            testData.testType || 'basic', testData.swaggerSpecId || null
        ]);
        return this.getApiTest(id);
    }

    async getApiTest(id) {
        return this.get(`SELECT * FROM api_tests WHERE id = ?`, [id]);
    }

    async getApiTestsBySpecId(specId) {
        return this.all(`SELECT * FROM api_tests WHERE swagger_spec_id = ? ORDER BY created DESC`, [specId]);
    }

    async getAllApiTests() {
        return this.all(`SELECT * FROM api_tests ORDER BY created DESC`);
    }

    async deleteApiTest(id) {
        await this.run(`DELETE FROM api_tests WHERE id = ?`, [id]);
        return true;
    }

    async deleteApiTestsBySpecId(specId) {
        await this.run(`DELETE FROM api_tests WHERE swagger_spec_id = ?`, [specId]);
        return true;
    }

    // API Test Chains methods
    async createTestChain(chainData) {
        const id = uuidv4();
        await this.run(`
            INSERT INTO api_test_chains (id, name, description, steps, variables)
            VALUES (?, ?, ?, ?, ?)
        `, [
            id, chainData.name, chainData.description || '',
            JSON.stringify(chainData.steps || []), JSON.stringify(chainData.variables || {})
        ]);
        return this.getTestChain(id);
    }

    async getTestChain(id) {
        return this.get(`SELECT * FROM api_test_chains WHERE id = ?`, [id]);
    }

    async getAllTestChains() {
        return this.all(`SELECT * FROM api_test_chains ORDER BY created DESC`);
    }

    async updateTestChain(id, chainData) {
        await this.run(`
            UPDATE api_test_chains 
            SET name = ?, description = ?, steps = ?, variables = ?, updated = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            chainData.name, chainData.description || '',
            JSON.stringify(chainData.steps || []), JSON.stringify(chainData.variables || {}), id
        ]);
        return this.getTestChain(id);
    }

    async deleteTestChain(id) {
        // Delete associated executions first
        await this.run(`DELETE FROM test_chain_executions WHERE chain_id = ?`, [id]);
        // Delete the chain
        await this.run(`DELETE FROM api_test_chains WHERE id = ?`, [id]);
        return true;
    }

    // Test Chain Executions methods
    async createChainExecution(executionData) {
        const id = uuidv4();
        await this.run(`
            INSERT INTO test_chain_executions (
                id, chain_id, status, start_time, end_time, duration,
                total_steps, passed_steps, failed_steps, results, variables, error_message
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            id, executionData.chainId, executionData.status, executionData.startTime,
            executionData.endTime, executionData.duration || 0, executionData.totalSteps || 0,
            executionData.passedSteps || 0, executionData.failedSteps || 0,
            JSON.stringify(executionData.results || []), JSON.stringify(executionData.variables || {}),
            executionData.errorMessage || null
        ]);
        return this.getChainExecution(id);
    }

    async getChainExecution(id) {
        return this.get(`SELECT * FROM test_chain_executions WHERE id = ?`, [id]);
    }

    async getChainExecutionsByChainId(chainId) {
        return this.all(`SELECT * FROM test_chain_executions WHERE chain_id = ? ORDER BY created DESC`, [chainId]);
    }

    async getAllChainExecutions() {
        return this.all(`SELECT * FROM test_chain_executions ORDER BY created DESC`);
    }

    async updateChainExecution(id, executionData) {
        await this.run(`
            UPDATE test_chain_executions 
            SET status = ?, end_time = ?, duration = ?, total_steps = ?, 
                passed_steps = ?, failed_steps = ?, results = ?, variables = ?, error_message = ?
            WHERE id = ?
        `, [
            executionData.status, executionData.endTime, executionData.duration || 0,
            executionData.totalSteps || 0, executionData.passedSteps || 0, executionData.failedSteps || 0,
            JSON.stringify(executionData.results || []), JSON.stringify(executionData.variables || {}),
            executionData.errorMessage || null, id
        ]);
        return this.getChainExecution(id);
    }
}

export default new DatabaseManager();
