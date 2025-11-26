/**
 * Settings Manager
 * Manages application and test execution settings
 */

import DatabaseManager from '../database.js';

export default class SettingsManager {
    constructor() {
        this.settings = {
            // Basic Settings
            browserMode: 'headful',
            screenshotOnFailure: true,
            testTimeout: 30,
            enableRetry: false,
            retryCount: 2,
            enableVideoRecording: false,
            autoAcceptPopups: true,
            slowMotion: 0,
            
            // Browser Settings
            browserType: 'chromium',
            viewport: { width: 1280, height: 720 },
            deviceScaleFactor: 1,
            isMobile: false,
            hasTouch: false,
            
            // Network Settings
            customUserAgent: '',
            proxyUrl: '',
            ignoreHTTPSErrors: false,
            bypassCSP: false,
            
            // Waiting & Navigation Settings
            navigationTimeout: 30,
            waitForLoadState: 'domcontentloaded',
            autoWaitAfterActions: true,
            actionTimeout: 5,
            
            // Performance & Resource Settings
            reducedMotion: 'no-preference',
            colorScheme: 'no-preference',
            forcedColors: 'none',
            
            // Network Emulation
            offline: false,
            downloadBehavior: 'default',
            
            // Security & Permissions
            acceptDownloads: false,
            permissions: [],
            geolocation: null,
            
            // Recording & Debugging
            fullPageScreenshots: false,
            traceEnabled: false,
            consoleLogging: false
        };
    }

    /**
     * Get all settings
     */
    getSettings() {
        return { ...this.settings };
    }

    /**
     * Update settings
     */
    async init() {
        // Load settings from database if they exist
        await this.loadSettings();
    }

    async loadSettings() {
        try {
            const savedSettings = await DatabaseManager.get('SELECT settings FROM app_settings WHERE id = 1');
            if (savedSettings && savedSettings.settings) {
                this.settings = {
                    ...this.settings,
                    ...JSON.parse(savedSettings.settings)
                };
            }
        } catch (error) {
            // If table doesn't exist or error loading, use defaults
            console.log('Using default settings');
        }
    }

    async saveSettings() {
        try {
            await DatabaseManager.run(`
                INSERT OR REPLACE INTO app_settings (id, settings, updated_at)
                VALUES (1, ?, datetime('now'))
            `, [JSON.stringify(this.settings)]);
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    async updateSettings(updates) {
        this.settings = {
            ...this.settings,
            ...updates
        };
        await this.saveSettings();
        return this.settings;
    }

    /**
     * Get settings as execution options for test runner
     */
    getExecutionOptions() {
        return {
            // Basic Options
            headless: this.settings.browserMode === 'headless',
            screenshotOnFailure: this.settings.screenshotOnFailure,
            timeout: this.settings.testTimeout * 1000,
            retryCount: this.settings.enableRetry ? this.settings.retryCount : 0,
            autoAcceptPopups: this.settings.autoAcceptPopups,
            slowMotion: this.settings.slowMotion,
            
            // Browser Configuration
            browserType: this.settings.browserType,
            viewport: this.settings.viewport,
            deviceScaleFactor: this.settings.deviceScaleFactor,
            isMobile: this.settings.isMobile,
            hasTouch: this.settings.hasTouch,
            
            // Network Configuration
            userAgent: this.settings.customUserAgent || undefined,
            proxy: this.settings.proxyUrl || undefined,
            ignoreHTTPSErrors: this.settings.ignoreHTTPSErrors,
            bypassCSP: this.settings.bypassCSP,
            
            // Waiting Configuration
            navigationTimeout: this.settings.navigationTimeout * 1000,
            waitForLoadState: this.settings.waitForLoadState,
            autoWaitAfterActions: this.settings.autoWaitAfterActions,
            actionTimeout: this.settings.actionTimeout * 1000,
            
            // Visual Configuration
            reducedMotion: this.settings.reducedMotion,
            colorScheme: this.settings.colorScheme,
            forcedColors: this.settings.forcedColors,
            
            // Network Emulation
            offline: this.settings.offline,
            downloadBehavior: this.settings.downloadBehavior,
            
            // Security
            acceptDownloads: this.settings.acceptDownloads,
            permissions: this.settings.permissions,
            geolocation: this.settings.geolocation,
            
            // Recording
            videoRecording: this.settings.enableVideoRecording,
            fullPageScreenshots: this.settings.fullPageScreenshots,
            traceEnabled: this.settings.traceEnabled,
            consoleLogging: this.settings.consoleLogging
        };
    }

    /**
     * Reset to default settings
     */
    resetToDefaults() {
        this.settings = {
            // Basic Settings
            browserMode: 'headful',
            screenshotOnFailure: true,
            testTimeout: 30,
            enableRetry: false,
            retryCount: 2,
            enableVideoRecording: false,
            autoAcceptPopups: true,
            slowMotion: 0,
            
            // Browser Settings
            browserType: 'chromium',
            viewport: { width: 1280, height: 720 },
            deviceScaleFactor: 1,
            isMobile: false,
            hasTouch: false,
            
            // Network Settings
            customUserAgent: '',
            proxyUrl: '',
            ignoreHTTPSErrors: false,
            bypassCSP: false,
            
            // Waiting & Navigation Settings
            navigationTimeout: 30,
            waitForLoadState: 'domcontentloaded',
            autoWaitAfterActions: true,
            actionTimeout: 5,
            
            // Performance & Resource Settings
            reducedMotion: 'no-preference',
            colorScheme: 'no-preference',
            forcedColors: 'none',
            
            // Network Emulation
            offline: false,
            downloadBehavior: 'default',
            
            // Security & Permissions
            acceptDownloads: false,
            permissions: [],
            geolocation: null,
            
            // Recording & Debugging
            fullPageScreenshots: false,
            traceEnabled: false,
            consoleLogging: false
        };
        return this.settings;
    }
}
