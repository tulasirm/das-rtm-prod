# Auto Accept Popups Feature

## Overview

The "Auto Accept Popups" feature automatically handles browser popup dialogs during test execution, eliminating the need for manual intervention and preventing tests from hanging due to unhandled popups.

## Feature Details

### What it does:
- **Alert Dialogs**: Automatically accepts `alert()` dialogs
- **Confirm Dialogs**: Automatically accepts `confirm()` dialogs (returns `true`)
- **Prompt Dialogs**: Automatically accepts `prompt()` dialogs with default value or empty string
- **Before Unload**: Automatically accepts page leave confirmations
- **Popup Windows**: Automatically handles new browser windows/tabs

### Settings Configuration:

**Location**: Settings Page → Test Execution Settings → Auto Accept Popups
**Default**: Enabled (checked)
**API Setting**: `autoAcceptPopups: true/false`

### How to Use:

1. **Enable/Disable in UI**:
   - Go to Settings page (`/settings.html`)
   - Find "Auto Accept Popups" checkbox
   - Check to enable, uncheck to disable
   - Click "Save Settings"

2. **API Configuration**:
   ```json
   {
     "autoAcceptPopups": true,
     "browserMode": "headless",
     "// ... other settings"
   }
   ```

3. **Test Behavior**:
   - When **enabled**: All popups are automatically accepted
   - When **disabled**: Popups will block test execution and require manual handling

### Implementation Details:

**Backend (PlaywrightRunner.js)**:
- Sets up dialog event listeners on page creation
- Handles different dialog types with appropriate responses
- Logs popup interactions for debugging
- Recursively handles popups in new browser windows

**Frontend (Settings)**:
- New checkbox control in settings UI
- Persisted to localStorage and synced to server
- Included in execution options passed to test runner

**Settings Management**:
- Added to SettingsManager default configuration
- Included in execution options for PlaywrightRunner
- Proper serialization/deserialization

### Testing the Feature:

A test page is available at `/popup-test.html` with buttons to trigger:
- Alert dialogs
- Confirm dialogs  
- Prompt dialogs
- Before unload events

### Console Logging:

When auto-accept is enabled, you'll see console messages like:
```
Auto-accepting dialog: alert - "This is an alert message"
Auto-accepting dialog: confirm - "Are you sure?"
Auto-accepting dialog: prompt - "Enter your name:"
Popup auto-acceptance enabled
```

### Use Cases:

**When to Enable** (Default):
- Automated test runs
- CI/CD pipelines
- Headless browser testing
- Unattended test execution

**When to Disable**:
- Interactive testing where you want to see actual popups
- Debugging popup-related functionality
- Testing popup content and user interactions
- Manual testing scenarios

### Technical Notes:

- Works in both headless and headful browser modes
- Applied to all new pages and browser contexts
- Handles nested popups and popup windows
- Does not affect legitimate page functionality
- Compatible with all supported browser types (Chromium, Firefox, WebKit)

### Error Handling:

- Non-blocking: If popup handling setup fails, tests continue
- Graceful fallback: Falls back to default browser behavior
- Logging: All errors are logged for debugging
- No impact on test results unless popups actually block execution

This feature significantly improves test reliability by preventing common popup-related test failures and timeouts.