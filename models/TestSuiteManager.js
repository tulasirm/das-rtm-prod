import { v4 as uuidv4 } from "uuid";
import DatabaseManager from '../database.js';

export default class TestSuiteManager {
  constructor() {
    // Removed in-memory storage - all data is now stored in the database
    this.loadDataFromDatabase();
  }

  async loadDataFromDatabase() {
    try {
      // Load existing data from database
      const suites = await DatabaseManager.getAllTestSuites();
      // Sample data initialization disabled for production use
      // if (suites.length === 0) {
      //   await this.initializeSampleData();
      // }
    } catch (error) {
      console.error('Error loading data from database:', error);
      throw error;
    }
  }

  async initializeSampleData() {
    try {
      const sampleSuite = await DatabaseManager.createTestSuite({
        name: "Sample E2E Test Suite",
        description: "Sample end-to-end test suite for demonstration"
      });

      // Add sample steps
      await DatabaseManager.addTestStep(sampleSuite.id, {
        type: "navigate",
        name: "Navigate to Example.com",
        url: "https://example.com",
        order: 0
      });

      await DatabaseManager.addTestStep(sampleSuite.id, {
        type: "assert",
        name: "Verify page title",
        selector: "h1",
        expected: "Example Domain",
        order: 1
      });

      console.log('Sample data initialized in database');
    } catch (error) {
      console.error('Error initializing sample data:', error);
      throw error;
    }
  }

  async getAllTestSuites() {
    const suites = await DatabaseManager.getAllTestSuites();
    // Fetch scenario counts for each suite
    const suitesWithCounts = await Promise.all(suites.map(async (suite) => {
      const scenarios = await DatabaseManager.getAllScenarios(suite.id);
      return {
        ...suite,
        createdAt: suite.created,
        updatedAt: suite.updated,
        scenarioCount: scenarios ? scenarios.length : 0
      };
    }));
    return suitesWithCounts;
  }

  async getTestSuite(id) {
    const suite = await DatabaseManager.getTestSuite(id);
    if (suite) {
      const scenarios = await DatabaseManager.getAllScenarios(id);
      return {
        ...suite,
        createdAt: suite.created,
        updatedAt: suite.updated,
        scenarioCount: scenarios ? scenarios.length : 0
      };
    }
    return null;
  }

  async createTestSuite(suiteData) {
    const suite = await DatabaseManager.createTestSuite({
      name: suiteData.name,
      description: suiteData.description
    });

    // Add steps if provided
    if (suiteData.steps && suiteData.steps.length > 0) {
      for (let i = 0; i < suiteData.steps.length; i++) {
        const step = suiteData.steps[i];
        await DatabaseManager.addTestStep(suite.id, {
          ...step,
          order: i
        });
      }
      // Reload suite with steps
      return await DatabaseManager.getTestSuite(suite.id);
    }

    return {
      ...suite,
      createdAt: suite.created,
      updatedAt: suite.updated
    };
  }

  async updateTestSuite(id, suiteData) {
    const updatedSuite = await DatabaseManager.updateTestSuite(id, {
      name: suiteData.name,
      description: suiteData.description
    });

    return {
      ...updatedSuite,
      createdAt: updatedSuite.created,
      updatedAt: updatedSuite.updated
    };
  }

  async deleteTestSuite(id) {
    await DatabaseManager.deleteTestSuite(id);
    return true;
  }

  // ==================== SCENARIO METHODS ====================

  async getScenarios(suiteId) {
    const scenarios = await DatabaseManager.getAllScenarios(suiteId);
    // Fetch step counts for each scenario
    const scenariosWithCounts = await Promise.all(scenarios.map(async (scenario) => {
      const steps = await this.getSteps(suiteId, scenario.id);
      return {
        ...scenario,
        createdAt: scenario.created,
        updatedAt: scenario.updated,
        stepCount: steps ? steps.length : 0
      };
    }));
    return scenariosWithCounts;
  }

  async createScenario(suiteId, scenarioData) {
    // Check if suite exists using database
    const suite = await this.getTestSuite(suiteId);
    if (!suite) {
      throw new Error(`Test suite with id ${suiteId} not found`);
    }

    // Save to database
    const scenario = await DatabaseManager.createScenario({
      suiteId: suiteId,
      name: scenarioData.name,
      description: scenarioData.description || ''
    });

    return {
      ...scenario,
      createdAt: scenario.created,
      updatedAt: scenario.updated
    };
  }

  async updateScenario(suiteId, scenarioId, scenarioData) {
    const updated = await DatabaseManager.updateScenario(scenarioId, {
      name: scenarioData.name,
      description: scenarioData.description || ''
    });

    return {
      ...updated,
      createdAt: updated.created,
      updatedAt: updated.updated
    };
  }

  async deleteScenario(suiteId, scenarioId) {
    await DatabaseManager.deleteScenario(scenarioId);
    return true;
  }

  // ==================== STEP METHODS (under scenarios) ====================

  async getSteps(suiteId, scenarioId) {
    const scenario = await DatabaseManager.getScenario(scenarioId);
    if (!scenario || !scenario.steps) {
      return [];
    }

    // Convert database format to step format
    return scenario.steps.map(step => ({
      id: step.id,
      action: step.type,
      selector: step.selector || '',
      testData: step.url || '',
      description: step.name || '',
      scenarioId: scenarioId,
      createdAt: step.created,
      updatedAt: step.updated
    }));
  }

  async createStep(suiteId, scenarioId, stepData) {
    // Save to database - will validate scenario exists
    const dbStep = await DatabaseManager.addScenarioStep(scenarioId, {
      type: stepData.action || stepData.type,
      name: stepData.description || stepData.name || 'Unnamed Step',
      selector: stepData.selector,
      url: stepData.testData,
      value: stepData.value,
      order: stepData.order || 0
    });

    return {
      id: dbStep.id,
      action: dbStep.type,
      selector: dbStep.selector || '',
      testData: dbStep.url || '',
      description: dbStep.name || '',
      scenarioId: scenarioId,
      createdAt: dbStep.created,
      updatedAt: dbStep.updated,
    };
  }

  async updateStep(suiteId, scenarioId, stepId, stepData) {
    const dbUpdate = {
      type: stepData.action || stepData.type,
      name: stepData.description || stepData.name,
      selector: stepData.selector,
      url: stepData.testData,
      value: stepData.value,
      expected: stepData.expected
    };

    await DatabaseManager.run(`
      UPDATE test_steps
      SET type = ?, name = ?, selector = ?, url = ?, value = ?, expected = ?, updated = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      dbUpdate.type,
      dbUpdate.name,
      dbUpdate.selector || null,
      dbUpdate.url || null,
      dbUpdate.value || null,
      dbUpdate.expected || null,
      stepId
    ]);

    return {
      id: stepId,
      action: stepData.action || stepData.type,
      selector: stepData.selector || '',
      testData: stepData.testData || '',
      description: stepData.description || stepData.name || '',
      scenarioId: scenarioId,
      updatedAt: new Date().toISOString()
    };
  }

  async deleteStep(suiteId, scenarioId, stepId) {
    await DatabaseManager.run(`DELETE FROM test_steps WHERE id = ?`, [stepId]);
    return true;
  }

  // ==================== LEGACY TEST STEP METHODS ====================

  async addTestStep(suiteId, step) {
    // Legacy method - kept for backward compatibility
    // Verify suite exists in database
    const suite = await this.getTestSuite(suiteId);
    if (!suite) {
      throw new Error(`Test suite with id ${suiteId} not found`);
    }

    const newStep = {
      id: uuidv4(),
      ...step,
      order: step.order || 1,
    };

    return newStep;
  }

  updateTestStep(suiteId, stepId, stepData) {
    // Legacy method - kept for backward compatibility
    return { id: stepId, ...stepData };
  }

  deleteTestStep(suiteId, stepId) {
    // Legacy method - kept for backward compatibility
    return true;
  }

  async saveTestResult(result) {
    // Convert result format to database format with comprehensive metrics
    let stepsData = [];
    let scenariosData = [];

    if (result.scenarios && Array.isArray(result.scenarios)) {
      // Save scenarios with their steps (preserves grouping for reports)
      scenariosData = result.scenarios.map(scenario => ({
        id: scenario.id,
        name: scenario.name,
        status: scenario.status,
        duration: scenario.duration || 0,
        startTime: scenario.startTime,
        endTime: scenario.endTime,
        passedSteps: scenario.passedSteps || 0,
        failedSteps: scenario.failedSteps || 0,
        steps: scenario.steps || []
      }));
      
      // Flatten steps for legacy compatibility
      stepsData = result.scenarios.flatMap(scenario => 
        (scenario.steps || []).map(step => ({
          ...step,
          scenarioId: scenario.id,
          scenarioName: scenario.name
        }))
      );
    } else if (result.tests || result.steps) {
      // Fallback: if no scenarios, save as flat steps array
      stepsData = result.tests || result.steps || [];
    }

    const dbResult = {
      id: result.id || uuidv4(),
      suiteId: result.suiteId,
      status: result.status || (result.passed ? 'passed' : 'failed'),
      startTime: result.startTime || result.timestamp,
      endTime: result.endTime || new Date().toISOString(),
      duration: result.duration || 0,
      totalScenarios: result.totalScenarios || scenariosData.length,
      passedScenarios: result.passedScenarios || scenariosData.filter(s => s.status === 'passed').length,
      failedScenarios: result.failedScenarios || scenariosData.filter(s => s.status === 'failed').length,
      totalSteps: result.totalSteps || stepsData.length,
      passedSteps: result.passedSteps || stepsData.filter(s => s.status === 'passed').length,
      failedSteps: result.failedSteps || stepsData.filter(s => s.status === 'failed').length,
      executionMode: result.executionMode || 'headless',
      error: result.error ? (typeof result.error === 'object' ? JSON.stringify(result.error) : result.error) : null,
      steps: stepsData,
      scenarios: scenariosData
    };

    await DatabaseManager.saveTestResult(dbResult);
  }

  async getTestResults(suiteId = null, limit = 10) {
    const results = await DatabaseManager.getTestResults(suiteId, limit);
    return results.map(result => ({
      id: result.id,
      suiteId: result.suite_id,
      suiteName: result.suite_name,
      passed: result.status === 'passed',
      status: result.status,
      startTime: result.start_time,
      endTime: result.end_time,
      duration: result.duration || 0,
      timestamp: result.start_time,
      // Enhanced metrics
      totalScenarios: result.total_scenarios || 0,
      passedScenarios: result.passed_scenarios || 0,
      failedScenarios: result.failed_scenarios || 0,
      totalSteps: result.total_steps || 0,
      passedSteps: result.passed_steps || 0,
      failedSteps: result.failed_steps || 0,
      executionMode: result.execution_mode || 'headless',
      // Success rates
      scenarioSuccessRate: result.total_scenarios > 0 ? ((result.passed_scenarios / result.total_scenarios) * 100).toFixed(1) : 0,
      stepSuccessRate: result.total_steps > 0 ? ((result.passed_steps / result.total_steps) * 100).toFixed(1) : 0,
      // Data structures
      error: result.error_message ? {
        message: result.error_message
      } : null,
      scenarios: result.scenarios_data ? JSON.parse(result.scenarios_data) : [],
      tests: result.steps_data ? JSON.parse(result.steps_data) : [],
      steps: result.steps_data ? JSON.parse(result.steps_data) : []
    }));
  }

  async getMetrics() {
    const results = await this.getTestResults(null, 50);
    const totalRuns = results.length;
    const passedTests = results.filter(r => r.passed).length;
    const failedTests = results.filter(r => !r.passed).length;
    const successRate = totalRuns > 0 ? ((passedTests / totalRuns) * 100).toFixed(1) : 0;

    // Calculate comprehensive metrics from detailed data
    const totalScenarios = results.reduce((sum, r) => sum + (r.totalScenarios || 0), 0);
    const passedScenarios = results.reduce((sum, r) => sum + (r.passedScenarios || 0), 0);
    const failedScenarios = results.reduce((sum, r) => sum + (r.failedScenarios || 0), 0);
    const scenarioSuccessRate = totalScenarios > 0 ? ((passedScenarios / totalScenarios) * 100).toFixed(1) : 0;

    const totalSteps = results.reduce((sum, r) => sum + (r.totalSteps || 0), 0);
    const passedSteps = results.reduce((sum, r) => sum + (r.passedSteps || 0), 0);
    const failedSteps = results.reduce((sum, r) => sum + (r.failedSteps || 0), 0);
    const stepSuccessRate = totalSteps > 0 ? ((passedSteps / totalSteps) * 100).toFixed(1) : 0;

    // Calculate average execution times
    const avgDuration = results.length > 0 ? 
      (results.reduce((sum, r) => sum + (r.duration || 0), 0) / results.length / 1000).toFixed(2) : 0;

    return {
      // Suite-level metrics
      totalRuns,
      passedTests,
      failedTests,
      successRate: `${successRate}%`,
      avgDuration: `${avgDuration}s`,
      
      // Scenario-level metrics
      totalScenarios,
      passedScenarios,
      failedScenarios,
      scenarioSuccessRate: `${scenarioSuccessRate}%`,
      
      // Step-level metrics
      totalSteps,
      passedSteps,
      failedSteps,
      stepSuccessRate: `${stepSuccessRate}%`,
      
      // Recent activity
      recentRuns: results.slice(0, 5),
    };
  }

  async getOverviewMetrics() {
    const [suites, results] = await Promise.all([
      this.getAllTestSuites(),
      this.getTestResults(null, 100)
    ]);

    const totalSuites = suites.length;
    const totalRuns = results.length;
    const passedTests = results.filter(r => r.passed).length;
    const successRate = totalRuns > 0 ? ((passedTests / totalRuns) * 100).toFixed(1) : 0;

    // Enhanced metrics with scenario and step data
    const totalScenarios = results.reduce((sum, r) => sum + (r.totalScenarios || 0), 0);
    const passedScenarios = results.reduce((sum, r) => sum + (r.passedScenarios || 0), 0);
    const totalSteps = results.reduce((sum, r) => sum + (r.totalSteps || 0), 0);
    const passedSteps = results.reduce((sum, r) => sum + (r.passedSteps || 0), 0);

    // Calculate trends (last 10 vs previous 10)
    const recent = results.slice(0, 10);
    const previous = results.slice(10, 20);
    const recentSuccessRate = recent.length > 0 ? 
      ((recent.filter(r => r.passed).length / recent.length) * 100).toFixed(1) : 0;
    const previousSuccessRate = previous.length > 0 ? 
      ((previous.filter(r => r.passed).length / previous.length) * 100).toFixed(1) : 0;
    const trend = recentSuccessRate - previousSuccessRate;

    return {
      // Suite-level overview
      totalSuites,
      totalRuns,
      passedTests,
      failedTests: totalRuns - passedTests,
      successRate: `${successRate}%`,
      
      // Detailed breakdown
      totalScenarios,
      passedScenarios,
      failedScenarios: totalScenarios - passedScenarios,
      scenarioSuccessRate: totalScenarios > 0 ? `${((passedScenarios / totalScenarios) * 100).toFixed(1)}%` : '0%',
      
      totalSteps,
      passedSteps,
      failedSteps: totalSteps - passedSteps,
      stepSuccessRate: totalSteps > 0 ? `${((passedSteps / totalSteps) * 100).toFixed(1)}%` : '0%',
      
      // Trends
      trend: trend > 0 ? `+${trend.toFixed(1)}%` : `${trend.toFixed(1)}%`,
      trendDirection: trend > 0 ? 'up' : trend < 0 ? 'down' : 'stable',
      
      // Recent activity
      recentRuns: results.slice(0, 5),
    };
  }
}
