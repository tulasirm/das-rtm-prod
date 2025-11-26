import express from 'express';

const router = express.Router();

export default function createSettingsRoutes(settingsManager, playwrightRunner) {
    /**
     * Get current settings
     */
    router.get('/', (req, res) => {
        try {
            const settings = settingsManager.getSettings();
            res.json(settings);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    /**
     * Update settings
     */
    router.post('/', (req, res) => {
        try {
            const updated = settingsManager.updateSettings(req.body);
            
            // Apply settings to test runner
            const executionOptions = settingsManager.getExecutionOptions();
            playwrightRunner.setExecutionOptions(executionOptions);
            
            res.json({
                success: true,
                settings: updated,
                message: 'Settings updated successfully'
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    /**
     * Get execution options
     */
    router.get('/execution-options', (req, res) => {
        try {
            const options = settingsManager.getExecutionOptions();
            res.json(options);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    /**
     * Reset settings to defaults
     */
    router.post('/reset', (req, res) => {
        try {
            const defaults = settingsManager.resetToDefaults();
            
            // Apply default settings to test runner
            const executionOptions = settingsManager.getExecutionOptions();
            playwrightRunner.setExecutionOptions(executionOptions);
            
            res.json({
                success: true,
                settings: defaults,
                message: 'Settings reset to defaults'
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    });

    return router;
}
