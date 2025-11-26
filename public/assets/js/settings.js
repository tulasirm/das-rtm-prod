/**
 * Settings Management
 * Handles test execution settings and configuration
 */

// Settings state
let settings = {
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
    offline: false,
    
    // Waiting & Navigation Settings
    navigationTimeout: 30,
    waitForLoadState: 'domcontentloaded',
    autoWaitAfterActions: true,
    actionTimeout: 5,
    
    // Visual Settings
    reducedMotion: 'no-preference',
    colorScheme: 'no-preference',
    
    // Recording & Debugging
    fullPageScreenshots: false,
    traceEnabled: false,
    consoleLogging: false,
    acceptDownloads: false
};

// Initialize settings
document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    loadSchedules();
});

/**
 * Load settings from localStorage
 */
function loadSettings() {
    try {
        const saved = localStorage.getItem('testSettings');
        if (saved) {
            settings = JSON.parse(saved);
            applySettingsToUI();
        }
    } catch (error) {
        console.error('Error loading settings:', error);
        loadDefaultSettings();
    }
}

/**
 * Apply settings to UI
 */
function applySettingsToUI() {
    // Basic Settings
    document.getElementById('headless-mode').checked = settings.browserMode === 'headless';
    document.getElementById('headful-mode').checked = settings.browserMode === 'headful';
    document.getElementById('screenshot-on-failure').checked = settings.screenshotOnFailure;
    document.getElementById('test-timeout').value = settings.testTimeout;
    document.getElementById('enable-retry').checked = settings.enableRetry;
    document.getElementById('retry-count').value = settings.retryCount;
    document.getElementById('enable-video-recording').checked = settings.enableVideoRecording;
    document.getElementById('auto-accept-popups').checked = settings.autoAcceptPopups;
    
    // Browser Settings
    document.getElementById('browser-type').value = settings.browserType;
    document.getElementById('viewport-width').value = settings.viewport.width;
    document.getElementById('viewport-height').value = settings.viewport.height;
    document.getElementById('device-scale-factor').value = settings.deviceScaleFactor;
    document.getElementById('is-mobile').checked = settings.isMobile;
    document.getElementById('has-touch').checked = settings.hasTouch;
    
    // Network Settings
    document.getElementById('custom-user-agent').value = settings.customUserAgent;
    document.getElementById('proxy-url').value = settings.proxyUrl;
    document.getElementById('ignore-https-errors').checked = settings.ignoreHTTPSErrors;
    document.getElementById('bypass-csp').checked = settings.bypassCSP;
    document.getElementById('offline').checked = settings.offline;
    
    // Waiting & Navigation Settings
    document.getElementById('navigation-timeout').value = settings.navigationTimeout;
    document.getElementById('wait-for-load-state').value = settings.waitForLoadState;
    document.getElementById('auto-wait-after-actions').checked = settings.autoWaitAfterActions;
    document.getElementById('action-timeout').value = settings.actionTimeout;
    
    // Advanced Settings
    document.getElementById('slow-motion').value = settings.slowMotion;
    document.getElementById('reduced-motion').value = settings.reducedMotion;
    document.getElementById('color-scheme').value = settings.colorScheme;
    document.getElementById('full-page-screenshots').checked = settings.fullPageScreenshots;
    document.getElementById('trace-enabled').checked = settings.traceEnabled;
    document.getElementById('console-logging').checked = settings.consoleLogging;
    document.getElementById('accept-downloads').checked = settings.acceptDownloads;
    
    // Update visibility based on retry setting
    if (settings.enableRetry) {
        document.getElementById('retry-count-group').style.display = 'block';
    }
}

/**
 * Load default settings
 */
function loadDefaultSettings() {
    settings = {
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
        offline: false,
        
        // Waiting & Navigation Settings
        navigationTimeout: 30,
        waitForLoadState: 'domcontentloaded',
        autoWaitAfterActions: true,
        actionTimeout: 5,
        
        // Visual Settings
        reducedMotion: 'no-preference',
        colorScheme: 'no-preference',
        
        // Recording & Debugging
        fullPageScreenshots: false,
        traceEnabled: false,
        consoleLogging: false,
        acceptDownloads: false
    };
    saveSettingsToStorage();
    applySettingsToUI();
}

/**
 * Save settings to localStorage
 */
function saveSettingsToStorage() {
    try {
        localStorage.setItem('testSettings', JSON.stringify(settings));
        return true;
    } catch (error) {
        console.error('Error saving settings:', error);
        return false;
    }
}

/**
 * Save all comprehensive settings from UI
 */
function saveAllSettings() {
    try {
        // Basic Settings
        const headlessRadio = document.querySelector('input[name="browser-mode"]:checked');
        if (headlessRadio) {
            settings.browserMode = headlessRadio.value;
        }
        settings.screenshotOnFailure = document.getElementById('screenshot-on-failure').checked;
        settings.testTimeout = parseInt(document.getElementById('test-timeout').value) || 30;
        settings.enableRetry = document.getElementById('enable-retry').checked;
        settings.retryCount = parseInt(document.getElementById('retry-count').value) || 2;
        settings.enableVideoRecording = document.getElementById('enable-video-recording').checked;
        settings.autoAcceptPopups = document.getElementById('auto-accept-popups').checked;
        
        // Browser Settings
        settings.browserType = document.getElementById('browser-type').value;
        settings.viewport.width = parseInt(document.getElementById('viewport-width').value) || 1280;
        settings.viewport.height = parseInt(document.getElementById('viewport-height').value) || 720;
        settings.deviceScaleFactor = parseFloat(document.getElementById('device-scale-factor').value) || 1;
        settings.isMobile = document.getElementById('is-mobile').checked;
        settings.hasTouch = document.getElementById('has-touch').checked;
        
        // Network Settings
        settings.customUserAgent = document.getElementById('custom-user-agent').value.trim();
        settings.proxyUrl = document.getElementById('proxy-url').value.trim();
        settings.ignoreHTTPSErrors = document.getElementById('ignore-https-errors').checked;
        settings.bypassCSP = document.getElementById('bypass-csp').checked;
        settings.offline = document.getElementById('offline').checked;
        
        // Waiting & Navigation Settings
        settings.navigationTimeout = parseInt(document.getElementById('navigation-timeout').value) || 30;
        settings.waitForLoadState = document.getElementById('wait-for-load-state').value;
        settings.autoWaitAfterActions = document.getElementById('auto-wait-after-actions').checked;
        settings.actionTimeout = parseInt(document.getElementById('action-timeout').value) || 5;
        
        // Advanced Settings
        settings.slowMotion = parseInt(document.getElementById('slow-motion').value) || 0;
        settings.reducedMotion = document.getElementById('reduced-motion').value;
        settings.colorScheme = document.getElementById('color-scheme').value;
        settings.fullPageScreenshots = document.getElementById('full-page-screenshots').checked;
        settings.traceEnabled = document.getElementById('trace-enabled').checked;
        settings.consoleLogging = document.getElementById('console-logging').checked;
        settings.acceptDownloads = document.getElementById('accept-downloads').checked;

        // Save to storage and sync to server
        if (saveSettingsToStorage()) {
            syncSettingsToServer();
            showStatusMessage('Settings saved successfully!', 'success');
        } else {
            showStatusMessage('Error saving settings', 'error');
        }
    } catch (error) {
        console.error('Error saving settings:', error);
        showStatusMessage('Error saving settings', 'error');
    }
}

/**
 * Save basic settings (legacy function)
 */
function saveSettings() {
    saveAllSettings();
}

/**
 * Sync settings to server via API
 */
async function syncSettingsToServer() {
    try {
        const response = await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });

        if (!response.ok) {
            console.warn('Failed to sync settings to server');
        }
    } catch (error) {
        console.warn('Error syncing settings to server:', error);
        // Don't show error to user - local settings are still saved
    }
}

/**
 * Reset settings to defaults
 */
function resetSettings() {
    if (confirm('Are you sure you want to reset all settings to defaults? This cannot be undone.')) {
        loadDefaultSettings();
        showStatusMessage('Settings reset to defaults', 'info');
    }
}

/**
 * Toggle retry count input visibility
 */
function toggleRetryOptions() {
    const enableRetry = document.getElementById('enable-retry').checked;
    const retryCountGroup = document.getElementById('retry-count-group');
    
    if (enableRetry) {
        retryCountGroup.style.display = 'block';
    } else {
        retryCountGroup.style.display = 'none';
    }
}

/**
 * Show status message
 */
function showStatusMessage(message, type) {
    const statusDiv = document.getElementById('settings-status');
    const messageDiv = statusDiv.querySelector('.status-message');
    
    statusDiv.classList.remove('hidden');
    statusDiv.classList.remove('success', 'error', 'info');
    statusDiv.classList.add(type);
    messageDiv.textContent = message;
    
    // Auto-hide after 3 seconds
    setTimeout(() => {
        statusDiv.classList.add('hidden');
    }, 3000);
}

/**
 * Get comprehensive settings for test execution
 */
function getExecutionSettings() {
    return {
        // Basic Options
        headless: settings.browserMode === 'headless',
        screenshotOnFailure: settings.screenshotOnFailure,
        timeout: settings.testTimeout * 1000,
        retryCount: settings.enableRetry ? settings.retryCount : 0,
        autoAcceptPopups: settings.autoAcceptPopups,
        slowMotion: settings.slowMotion,
        
        // Browser Configuration
        browserType: settings.browserType,
        viewport: settings.viewport,
        deviceScaleFactor: settings.deviceScaleFactor,
        isMobile: settings.isMobile,
        hasTouch: settings.hasTouch,
        
        // Network Configuration
        userAgent: settings.customUserAgent || undefined,
        proxy: settings.proxyUrl || undefined,
        ignoreHTTPSErrors: settings.ignoreHTTPSErrors,
        bypassCSP: settings.bypassCSP,
        offline: settings.offline,
        
        // Waiting Configuration
        navigationTimeout: settings.navigationTimeout * 1000,
        waitForLoadState: settings.waitForLoadState,
        autoWaitAfterActions: settings.autoWaitAfterActions,
        actionTimeout: settings.actionTimeout * 1000,
        
        // Visual Configuration
        reducedMotion: settings.reducedMotion,
        colorScheme: settings.colorScheme,
        
        // Recording
        videoRecording: settings.enableVideoRecording,
        fullPageScreenshots: settings.fullPageScreenshots,
        traceEnabled: settings.traceEnabled,
        consoleLogging: settings.consoleLogging,
        acceptDownloads: settings.acceptDownloads
    };
}

/**
 * Export settings as JSON
 */
function exportSettings() {
    const dataStr = JSON.stringify(settings, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `test-settings-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

/**
 * Import settings from JSON file
 */
function importSettings() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const imported = JSON.parse(event.target.result);
                // Validate imported settings structure
                if (typeof imported === 'object' && imported !== null) {
                    settings = { ...settings, ...imported };
                    if (saveSettingsToStorage()) {
                        applySettingsToUI();
                        syncSettingsToServer();
                        showStatusMessage('Settings imported successfully!', 'success');
                    } else {
                        showStatusMessage('Error saving imported settings', 'error');
                    }
                } else {
                    showStatusMessage('Invalid settings file format', 'error');
                }
            } catch (error) {
                console.error('Error importing settings:', error);
                showStatusMessage('Error parsing settings file', 'error');
            }
        };
        reader.readAsText(file);
    };
    input.click();
}

/**
 * Validate settings values
 */
function validateSettings(settingsToValidate) {
    const validated = { ...settingsToValidate };
    
    // Ensure numeric values are within bounds
    validated.testTimeout = Math.max(5, Math.min(300, validated.testTimeout || 30));
    validated.navigationTimeout = Math.max(5, Math.min(120, validated.navigationTimeout || 30));
    validated.actionTimeout = Math.max(1, Math.min(30, validated.actionTimeout || 5));
    validated.retryCount = Math.max(1, Math.min(5, validated.retryCount || 2));
    validated.slowMotion = Math.max(0, Math.min(5000, validated.slowMotion || 0));
    
    // Ensure viewport values are reasonable
    if (validated.viewport) {
        validated.viewport.width = Math.max(320, Math.min(2560, validated.viewport.width || 1280));
        validated.viewport.height = Math.max(240, Math.min(1600, validated.viewport.height || 720));
    }
    
    // Ensure device scale factor is valid
    validated.deviceScaleFactor = Math.max(0.5, Math.min(3, validated.deviceScaleFactor || 1));
    
    return validated;
}

// ========== SCHEDULES MANAGEMENT ==========

/**
 * Load schedules from API
 */
async function loadSchedules() {
    try {
        const response = await fetch('/api/schedules');
        const schedules = await response.json();

        const container = document.getElementById('schedules-list');

        if (!schedules || schedules.length === 0) {
            container.innerHTML = '<p class="g-font-body-2" style="color: var(--text-secondary);">No schedules yet. Create one to automate your tests!</p>';
            return;
        }

        const html = schedules.map(schedule => {
            const cronExpression = schedule.cronExpression || schedule.cron_expression || schedule.cron || 'N/A';
            const suiteName = schedule.suiteName || schedule.suite_name || schedule.suiteId || 'Unknown';

            return `
            <div class="schedule-card g-card g-p-m g-mb-m" style="background: white; border: 1px solid var(--gray-border); border-radius: 8px;">
                <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                    <div style="flex: 1;">
                        <h4 class="g-font-title-4" style="margin-bottom: 0.5rem;">${schedule.name}</h4>
                        <p class="g-font-body-2" style="color: var(--text-secondary); margin-bottom: 0.5rem;">${schedule.description || 'No description'}</p>
                        <div class="cron" style="background: #f5f5f5; padding: 0.5rem; border-radius: 4px; font-family: monospace; font-size: 0.9rem; display: inline-block;">${cronExpression}</div>
                    </div>
                    <span class="badge ${schedule.enabled ? 'badge-success' : 'badge-disabled'}" style="padding: 0.25rem 0.75rem; border-radius: 20px; font-size: 0.85rem; font-weight: 600; ${schedule.enabled ? 'background: #e8f5e9; color: #2e7d32;' : 'background: #ffebee; color: #c62828;'}">
                        ${schedule.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                </div>
                <div class="meta g-font-body-2" style="color: var(--text-secondary); margin-bottom: 1rem;">
                    <strong>Test Suite:</strong> ${suiteName}
                </div>
                <div class="actions" style="display: flex; gap: 0.5rem;">
                    <button class="btn btn-primary" onclick="triggerSchedule('${schedule.id}')" style="flex: 1; padding: 0.5rem; font-size: 0.85rem;">
                        <i class="fas fa-play"></i> Trigger
                    </button>
                    <button class="btn btn-primary" onclick="toggleSchedule('${schedule.id}', ${schedule.enabled})" style="flex: 1; padding: 0.5rem; font-size: 0.85rem;">
                        <i class="fas fa-${schedule.enabled ? 'pause' : 'play'}"></i> ${schedule.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button class="btn btn-secondary" onclick="deleteSchedule('${schedule.id}')" style="flex: 1; padding: 0.5rem; font-size: 0.85rem;">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        `;
        }).join('');

        container.innerHTML = html;
    } catch (error) {
        console.error('Error loading schedules:', error);
        document.getElementById('schedules-list').innerHTML = '<p style="color: var(--danger);">Error loading schedules</p>';
    }
}

/**
 * Load test suites for schedule modal
 */
async function loadTestSuitesForSchedule() {
    try {
        const response = await fetch('/api/test-suites');
        const suites = await response.json();

        const select = document.getElementById('schedule-suite');
        select.innerHTML = suites.map(suite =>
            `<option value="${suite.id}">${suite.name}</option>`
        ).join('');
    } catch (error) {
        console.error('Error loading test suites:', error);
    }
}

/**
 * Show create schedule modal
 */
function showCreateScheduleModal() {
    loadTestSuitesForSchedule();
    const modal = document.getElementById('schedule-modal');
    modal.classList.add('show');
    modal.style.display = 'flex';
}

/**
 * Close schedule modal
 */
function closeScheduleModal() {
    const modal = document.getElementById('schedule-modal');
    modal.classList.remove('show');
    modal.style.display = 'none';
    document.getElementById('schedule-form').reset();
}

/**
 * Handle create schedule form submission
 */
async function handleCreateSchedule(event) {
    event.preventDefault();

    const name = document.getElementById('schedule-name').value;
    const cronExpression = document.getElementById('schedule-cron').value;
    const suiteId = document.getElementById('schedule-suite').value;

    try {
        const response = await fetch('/api/schedules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, cronExpression, suiteId })
        });

        if (response.ok) {
            closeScheduleModal();
            loadSchedules();
            showStatusMessage('Schedule created successfully!', 'success');
        } else {
            const error = await response.json();
            showStatusMessage(error.error || 'Failed to create schedule', 'error');
        }
    } catch (error) {
        console.error('Error creating schedule:', error);
        showStatusMessage('Error creating schedule', 'error');
    }
}

/**
 * Trigger a schedule manually
 */
async function triggerSchedule(scheduleId) {
    try {
        const response = await fetch(`/api/schedules/${scheduleId}/trigger`, {
            method: 'POST'
        });

        if (response.ok) {
            showStatusMessage('Schedule triggered successfully', 'success');
            loadSchedules();
        } else {
            const error = await response.json();
            showStatusMessage(error.error || 'Failed to trigger schedule', 'error');
        }
    } catch (error) {
        console.error('Error triggering schedule:', error);
        showStatusMessage('Error triggering schedule', 'error');
    }
}

/**
 * Toggle schedule enabled/disabled
 */
async function toggleSchedule(scheduleId, currentEnabled) {
    const action = currentEnabled ? 'disable' : 'enable';
    try {
        const response = await fetch(`/api/schedules/${scheduleId}/${action}`, {
            method: 'POST'
        });

        if (response.ok) {
            loadSchedules();
            showStatusMessage(`Schedule ${action}d successfully`, 'success');
        } else {
            const error = await response.json();
            showStatusMessage(error.error || `Failed to ${action} schedule`, 'error');
        }
    } catch (error) {
        console.error(`Error toggling schedule:`, error);
        showStatusMessage(`Error toggling schedule`, 'error');
    }
}

/**
 * Delete a schedule
 */
async function deleteSchedule(scheduleId) {
    if (confirm('Are you sure you want to delete this schedule?')) {
        try {
            const response = await fetch(`/api/schedules/${scheduleId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                loadSchedules();
                showStatusMessage('Schedule deleted successfully', 'success');
            } else {
                const error = await response.json();
                showStatusMessage(error.error || 'Failed to delete schedule', 'error');
            }
        } catch (error) {
            console.error('Error deleting schedule:', error);
            showStatusMessage('Error deleting schedule', 'error');
        }
    }
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('schedule-modal');
    if (event.target == modal) {
        closeScheduleModal();
    }
}
