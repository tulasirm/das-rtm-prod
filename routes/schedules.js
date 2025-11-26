import express from 'express';

const router = express.Router();

export default function createScheduleRoutes(scheduleManager) {
    // Get all schedules
    router.get('/', async (req, res) => {
        try {
            const schedules = await scheduleManager.getAllSchedules();
            res.json(schedules);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Get single schedule
    router.get('/:id', async (req, res) => {
        try {
            const schedule = await scheduleManager.getSchedule(req.params.id);
            if (!schedule) {
                return res.status(404).json({ error: 'Schedule not found' });
            }
            res.json(schedule);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // Create schedule
    router.post('/', async (req, res) => {
        try {
            if (!req.body.name || !req.body.suiteId || !req.body.cronExpression) {
                return res.status(400).json({ 
                    error: 'name, suiteId, and cronExpression are required' 
                });
            }
            const schedule = await scheduleManager.createSchedule(req.body);
            res.status(201).json(schedule);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    // Update schedule
    router.put('/:id', async (req, res) => {
        try {
            const schedule = await scheduleManager.updateSchedule(req.params.id, req.body);
            res.json(schedule);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Delete schedule
    router.delete('/:id', (req, res) => {
        try {
            const deleted = scheduleManager.deleteSchedule(req.params.id);
            res.json({ success: deleted });
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Trigger schedule manually
    router.post('/:id/trigger', async (req, res) => {
        try {
            const result = await scheduleManager.triggerSchedule(req.params.id);
            res.json(result);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Enable schedule
    router.post('/:id/enable', async (req, res) => {
        try {
            const schedule = await scheduleManager.enableSchedule(req.params.id);
            res.json(schedule);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    // Disable schedule
    router.post('/:id/disable', async (req, res) => {
        try {
            const schedule = await scheduleManager.disableSchedule(req.params.id);
            res.json(schedule);
        } catch (error) {
            res.status(404).json({ error: error.message });
        }
    });

    return router;
}
