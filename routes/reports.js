import express from 'express';
import DatabaseManager from '../database.js';

const router = express.Router();

export default function createReportsRoutes() {
    // Get all test run reports with detailed information
    router.get('/', async (req, res) => {
        try {
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 20;
            const suiteId = req.query.suiteId;
            const status = req.query.status; // 'passed', 'failed', 'all'
            const startDate = req.query.startDate;
            const endDate = req.query.endDate;

            // Fetch results from database
            let results = await DatabaseManager.getTestResults();

            // Ensure results is an array
            if (!Array.isArray(results)) {
                results = [];
            }

            // Filter by suite if specified
            if (suiteId) {
                results = results.filter(result => result.suite_id === suiteId);
            }

            // Filter by status if specified
            if (status && status !== 'all') {
                results = results.filter(result => {
                    if (status === 'passed') return result.status === 'passed';
                    if (status === 'failed') return result.status === 'failed';
                    return true;
                });
            }

            // Filter by date range if specified
            if (startDate || endDate) {
                results = results.filter(result => {
                    const resultDate = new Date(result.start_time);
                    if (startDate && resultDate < new Date(startDate + 'T00:00:00')) return false;
                    if (endDate && resultDate > new Date(endDate + 'T23:59:59')) return false;
                    return true;
                });
            }

            // Sort by timestamp (most recent first)
            results.sort((a, b) => new Date(b.start_time) - new Date(a.start_time));
            
            // Pagination
            const startIndex = (page - 1) * limit;
            const endIndex = startIndex + limit;
            const paginatedResults = results.slice(startIndex, endIndex);

            // Add additional metadata for each result
            const enrichedResults = paginatedResults.map(result => {
                const passed = result.status === 'passed';

                // Parse error summary from JSON if available
                let errorSummary = [];
                if (result.steps_data) {
                    try {
                        const stepsData = JSON.parse(result.steps_data);
                        if (Array.isArray(stepsData) && stepsData.length > 0 && stepsData[0].scenarioName) {
                            // New format: scenarios with steps
                            stepsData.forEach(scenario => {
                                const steps = scenario.steps || [];
                                const errors = steps
                                    .filter(s => (s.status === 'failed' || s.passed === false) && s.error)
                                    .map(s => ({ testName: s.name || s.title, error: s.error }));
                                errorSummary = errorSummary.concat(errors);
                            });
                        } else {
                            // Old format: flat steps array
                            errorSummary = stepsData
                                .filter(s => (s.status === 'failed' || s.passed === false) && s.error)
                                .map(s => ({ testName: s.name || s.title, error: s.error }));
                        }
                    } catch (e) {
                        console.warn('Error parsing steps data for report', result.id, e);
                    }
                }

                return {
                    id: result.id,
                    suiteId: result.suite_id,
                    suiteName: result.suite_name,
                    status: result.status,
                    passed: passed,
                    timestamp: result.start_time,
                    startTime: result.start_time,
                    endTime: result.end_time,
                    duration: result.end_time && result.start_time
                        ? new Date(result.end_time) - new Date(result.start_time)
                        : 0,
                    // Use database columns for metrics
                    totalScenarios: result.total_scenarios || 0,
                    passedScenarios: result.passed_scenarios || 0,
                    failedScenarios: result.failed_scenarios || 0,
                    totalSteps: result.total_steps || 0,
                    passedSteps: result.passed_steps || 0,
                    failedSteps: result.failed_steps || 0,
                    executionMode: result.execution_mode || 'headless',
                    errorSummary: errorSummary,
                    // Legacy support for old reports
                    testCount: result.total_steps || 0,
                    passedTests: result.passed_steps || 0,
                    failedTests: result.failed_steps || 0
                };
            });

            res.json({
                results: enrichedResults,
                pagination: {
                    page,
                    limit,
                    total: results.length,
                    pages: Math.ceil(results.length / limit),
                    hasNext: endIndex < results.length,
                    hasPrev: page > 1
                },
                summary: {
                    total: results.length,
                    passed: results.filter(r => r.status === 'passed').length,
                    failed: results.filter(r => r.status === 'failed').length
                }
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Get detailed report for a specific test run
    router.get('/:runId', async (req, res) => {
        try {
            const runId = req.params.runId;

            // Fetch the specific test run from database
            const result = await DatabaseManager.getTestResult(runId);

            if (!result) {
                return res.status(404).json({ error: 'Test run not found' });
            }

            // Parse steps from JSON
            const stepsData = result.steps_data ? JSON.parse(result.steps_data) : [];

            // Check if steps_data contains scenarios or flat steps
            let scenarios = [];
            let totalSteps = 0;
            let passedSteps = 0;
            let failedSteps = 0;

            if (Array.isArray(stepsData) && stepsData.length > 0 && stepsData[0].scenarioName) {
                // New format: scenarios with steps
                scenarios = stepsData.map(scenario => {
                    const steps = scenario.steps || [];
                    const passedCount = steps.filter(s => s.status === 'passed' || s.passed === true).length;
                    const failedCount = steps.filter(s => s.status === 'failed' || s.passed === false).length;

                    totalSteps += steps.length;
                    passedSteps += passedCount;
                    failedSteps += failedCount;

                    return {
                        id: scenario.scenarioId,
                        name: scenario.scenarioName,
                        status: scenario.scenarioStatus,
                        passed: scenario.scenarioStatus === 'passed',
                        duration: scenario.scenarioDuration || 0,
                        startTime: scenario.scenarioStartTime,
                        endTime: scenario.scenarioEndTime,
                        stepCount: steps.length,
                        passedSteps: passedCount,
                        failedSteps: failedCount,
                        steps: steps
                    };
                });
            } else {
                // Old format: flat steps array (for backward compatibility)
                totalSteps = stepsData.length;
                passedSteps = stepsData.filter(s => s.status === 'passed' || s.passed === true).length;
                failedSteps = stepsData.filter(s => s.status === 'failed' || s.passed === false).length;

                // Group into a single "default" scenario
                scenarios = [{
                    id: 'default',
                    name: 'Test Steps',
                    status: failedSteps > 0 ? 'failed' : 'passed',
                    passed: failedSteps === 0,
                    duration: 0,
                    stepCount: stepsData.length,
                    passedSteps: passedSteps,
                    failedSteps: failedSteps,
                    steps: stepsData
                }];
            }

            // Enrich with additional details
            const detailedResult = {
                id: result.id,
                suiteId: result.suite_id,
                suiteName: result.suite_name,
                status: result.status,
                passed: result.status === 'passed',
                startTime: result.start_time,
                endTime: result.end_time,
                timestamp: result.start_time,
                duration: result.end_time && result.start_time
                    ? new Date(result.end_time) - new Date(result.start_time)
                    : 0,
                // Use database columns for metrics
                totalScenarios: result.total_scenarios || 0,
                passedScenarios: result.passed_scenarios || 0,
                failedScenarios: result.failed_scenarios || 0,
                totalSteps: result.total_steps || 0,
                passedSteps: result.passed_steps || 0,
                failedSteps: result.failed_steps || 0,
                executionMode: result.execution_mode || 'headless',
                scenarios: scenarios,
                // Legacy support
                testCount: result.total_steps || totalSteps,
                passedTests: result.passed_steps || passedSteps,
                failedTests: result.failed_steps || failedSteps,
                scenarioCount: result.total_scenarios || scenarios.length
            };

            res.json(detailedResult);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Get test run statistics
    router.get('/stats/summary', async (req, res) => {
        try {
            const days = parseInt(req.query.days) || 30;
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - days);

            // Fetch all results from database
            const allResults = await DatabaseManager.getTestResults(null, 1000);

            // Filter by date range
            const recentResults = allResults.filter(result =>
                new Date(result.start_time) >= cutoffDate
            );

            // Calculate daily stats
            const dailyStats = {};
            recentResults.forEach(result => {
                const date = new Date(result.start_time).toISOString().split('T')[0];
                if (!dailyStats[date]) {
                    dailyStats[date] = { total: 0, passed: 0, failed: 0 };
                }
                dailyStats[date].total++;
                if (result.status === 'passed') {
                    dailyStats[date].passed++;
                } else {
                    dailyStats[date].failed++;
                }
            });

            // Calculate suite-wise stats
            const suiteStats = {};
            recentResults.forEach(result => {
                const suiteId = result.suite_id;
                if (!suiteStats[suiteId]) {
                    suiteStats[suiteId] = {
                        name: result.suite_name || 'Unknown Suite',
                        total: 0,
                        passed: 0,
                        failed: 0,
                        avgDuration: 0
                    };
                }
                suiteStats[suiteId].total++;
                if (result.status === 'passed') {
                    suiteStats[suiteId].passed++;
                } else {
                    suiteStats[suiteId].failed++;
                }

                const duration = result.end_time && result.start_time
                    ? new Date(result.end_time) - new Date(result.start_time)
                    : result.duration || 0;
                suiteStats[suiteId].avgDuration += duration;
            });

            // Calculate average durations
            Object.keys(suiteStats).forEach(suiteId => {
                if (suiteStats[suiteId].total > 0) {
                    suiteStats[suiteId].avgDuration = Math.round(
                        suiteStats[suiteId].avgDuration / suiteStats[suiteId].total
                    );
                }
            });

            res.json({
                period: `${days} days`,
                overall: {
                    total: recentResults.length,
                    passed: recentResults.filter(r => r.status === 'passed').length,
                    failed: recentResults.filter(r => r.status === 'failed').length,
                    successRate: recentResults.length > 0
                        ? Math.round((recentResults.filter(r => r.status === 'passed').length / recentResults.length) * 100)
                        : 0
                },
                dailyStats: Object.keys(dailyStats)
                    .sort()
                    .map(date => ({
                        date,
                        ...dailyStats[date]
                    })),
                suiteStats: Object.keys(suiteStats).map(suiteId => ({
                    suiteId,
                    ...suiteStats[suiteId]
                }))
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Delete a test report
    router.delete('/:runId', async (req, res) => {
        try {
            const runId = req.params.runId;

            // Delete from database
            const deleted = await DatabaseManager.deleteTestResult(runId);

            if (deleted) {
                res.json({ success: true, message: 'Test report deleted successfully' });
            } else {
                res.status(404).json({ error: 'Test report not found' });
            }
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}