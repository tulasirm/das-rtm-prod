import express from 'express';
import DatabaseManager from '../database.js';

const router = express.Router();

export default function createResultsRoutes(testSuiteManager) {
    // Get all test results
    router.get('/', async (req, res) => {
        try {
            const suiteId = req.query.suiteId;
            const limit = parseInt(req.query.limit) || 10;
            
            const results = await DatabaseManager.getTestResults(suiteId, limit);
            res.json(results);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Get results for specific suite
    router.get('/suite/:suiteId', async (req, res) => {
        try {
            const limit = parseInt(req.query.limit) || 10;
            const results = await DatabaseManager.getTestResults(req.params.suiteId, limit);
            res.json(results);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    return router;
}
