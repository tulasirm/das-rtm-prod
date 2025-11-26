import express from 'express';
import DatabaseManager from '../database.js';

const router = express.Router();

export default function createMetricsRoutes(testSuiteManager, scheduleManager) {
    // Get test metrics
    router.get('/tests', async (req, res) => {
        try {
            const metrics = await testSuiteManager.getMetrics();
            res.json(metrics);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Get overview metrics
    router.get('/overview', async (req, res) => {
        try {
            // Use DatabaseManager to get data
            const [suites, results, schedules] = await Promise.all([
                DatabaseManager.getAllTestSuites(),
                DatabaseManager.getTestResults(null, 100),
                DatabaseManager.getAllSchedules()
            ]);
            
            // Calculate metrics
            const totalTests = results.length;
            const passedTests = results.filter(r => r.status === 'passed').length;
            const failedTests = results.filter(r => r.status === 'failed').length;
            const successRate = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;
            
            const overview = {
                totalSuites: suites.length,
                totalTests: totalTests,
                passedTests: passedTests,
                failedTests: failedTests,
                successRate: successRate,
                activeSchedules: schedules.filter(s => s.enabled).length,
                recentRuns: results.slice(0, 10)
            };
            
            res.json(overview);
        } catch (error) {
            console.error('Error getting overview metrics:', error);
            res.status(500).json({ 
                error: error.message,
                totalSuites: 0,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                successRate: 0,
                activeSchedules: 0,
                recentRuns: []
            });
        }
    });

    // Get schedules metrics
    router.get('/schedules', (req, res) => {
        try {
            const schedules = scheduleManager.getAllSchedules();
            const metrics = {
                totalSchedules: schedules.length,
                enabledSchedules: schedules.filter(s => s.enabled).length,
                disabledSchedules: schedules.filter(s => !s.enabled).length,
                schedules
            };
            res.json(metrics);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Health check
    router.get('/health', (req, res) => {
        res.json({ 
            status: 'OK', 
            timestamp: new Date().toISOString(),
            uptime: process.uptime()
        });
    });

    return router;
}
