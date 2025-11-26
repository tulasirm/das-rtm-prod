/**
 * Test Suites Management
 * Handles: Test Suites -> Scenarios -> Test Steps
 */

// State management
let state = {
    currentSuiteId: null,
    currentScenarioId: null,
    currentEditingSuiteId: null,
    currentEditingScenarioId: null,
    currentEditingStepId: null,
    insertAfterIndex: null,
    testSteps: [],
    suites: [],
    scenarios: []
};

// Playwright actions that don't need test data
const actionsWithoutData = ['screenshot', 'wait'];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadTestSuites();
});

// ==================== Test Suite Functions ====================

/**
 * Load all test suites from API
 */
async function loadTestSuites() {
    try {
        const response = await fetch('/api/test-suites');
        const suites = await response.json();
        state.suites = suites;
        renderSuites(suites);
    } catch (error) {
        console.error('Error loading test suites:', error);
        renderSuites([]);
    }
}

/**
 * Render test suites as table rows
 */
function renderSuites(suites) {
    const tbody = document.getElementById('test-suites-table-body');
    
    if (!suites || suites.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No test suites yet. Create one to get started.</td></tr>';
        return;
    }

    tbody.innerHTML = suites.map(suite => `
        <tr>
            <td class="suite-name">
                <i class="fas fa-cube" style="color: var(--primary-magenta)"></i> ${suite.name}
            </td>
            <td class="suite-description">${suite.description || 'No description'}</td>
            <td class="suite-scenarios">
                <span class="badge">${suite.scenarioCount || 0}</span>
            </td>
            <td class="suite-created">${new Date(suite.createdAt).toLocaleDateString()}</td>
            <td class="suite-actions">
                <button class="btn-icon" onclick="openSuite('${suite.id}', '${suite.name}')" title="Open">
                    <i class="fas fa-arrow-right"></i>
                </button>
                <button class="btn-icon btn-success" onclick="runTestSuite('${suite.id}')" title="Execute">
                    <i class="fas fa-play"></i>
                </button>
                <button class="btn-icon" onclick="editSuite('${suite.id}')" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-icon btn-danger" onclick="deleteSuite('${suite.id}')" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

/**
 * Show create/edit suite modal
 */
function showSuiteModal() {
    const modal = document.getElementById('suite-modal');
    const modalTitle = modal.querySelector('.modal-header h3');
    const saveBtn = modal.querySelector('.modal-footer .btn-primary');
    
    state.currentEditingSuiteId = null;
    modal.classList.add('show');
    modalTitle.textContent = 'Create New Test Suite';
    saveBtn.textContent = 'Create Suite';
    clearSuiteForm();
}

/**
 * Close suite modal
 */
function closeSuiteModal() {
    document.getElementById('suite-modal').classList.remove('show');
}

/**
 * Save test suite (create or update)
 */
async function saveSuite() {
    const name = document.getElementById('suite-name').value.trim();
    const description = document.getElementById('suite-description').value.trim();

    if (!name) {
        alert('Please enter a suite name');
        return;
    }

    try {
        const isEdit = state.currentEditingSuiteId !== null;
        const url = isEdit 
            ? `/api/test-suites/${state.currentEditingSuiteId}`
            : '/api/test-suites';
        const method = isEdit ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description })
        });

        if (response.ok) {
            closeSuiteModal();
            loadTestSuites();
        } else {
            alert(`Error ${isEdit ? 'updating' : 'creating'} suite`);
        }
    } catch (error) {
        console.error('Error saving suite:', error);
        alert(`Error ${state.currentEditingSuiteId ? 'updating' : 'creating'} suite`);
    }
}

/**
 * Delete test suite
 */
async function deleteSuite(suiteId) {
    if (!confirm('Are you sure you want to delete this suite?')) return;

    try {
        const response = await fetch(`/api/test-suites/${suiteId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadTestSuites();
        } else {
            alert('Error deleting suite');
        }
    } catch (error) {
        console.error('Error deleting suite:', error);
        alert('Error deleting suite');
    }
}

/**
 * Open suite to view scenarios
 */
function openSuite(suiteId, suiteName) {
    state.currentSuiteId = suiteId;
    document.getElementById('suite-name-display').textContent = suiteName;
    document.getElementById('suite-name-display2').textContent = suiteName;
    
    showView('scenarios-view');
    loadScenarios();
}

/**
 * Edit test suite
 */
function editSuite(suiteId) {
    const suite = state.suites.find(s => s.id === suiteId);
    if (!suite) return;

    const modal = document.getElementById('suite-modal');
    const modalTitle = modal.querySelector('.modal-header h3');
    const saveBtn = modal.querySelector('.modal-footer .btn-primary');
    
    state.currentEditingSuiteId = suiteId;
    modal.classList.add('show');
    modalTitle.textContent = 'Edit Test Suite';
    saveBtn.textContent = 'Update Suite';
    
    document.getElementById('suite-name').value = suite.name;
    document.getElementById('suite-description').value = suite.description || '';
}

/**
 * Clear suite form
 */
function clearSuiteForm() {
    document.getElementById('suite-name').value = '';
    document.getElementById('suite-description').value = '';
}

// ==================== Scenario Functions ====================

/**
 * Load scenarios for current suite
 */
async function loadScenarios() {
    if (!state.currentSuiteId) return;

    try {
        const response = await fetch(`/api/test-suites/${state.currentSuiteId}/scenarios`);
        const scenarios = await response.json();
        state.scenarios = scenarios;
        renderScenarios(scenarios);
    } catch (error) {
        console.error('Error loading scenarios:', error);
        renderScenarios([]);
    }
}

/**
 * Render scenarios list as table
 */
function renderScenarios(scenarios) {
    const tbody = document.getElementById('scenarios-table-body');

    if (!scenarios || scenarios.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No scenarios yet. Create one to get started.</td></tr>';
        return;
    }

    tbody.innerHTML = scenarios.map(scenario => `
        <tr>
            <td class="scenario-name">
                <i class="fas fa-film" style="color: var(--primary-magenta)"></i> ${scenario.name}
            </td>
            <td class="scenario-description">${scenario.description || '--'}</td>
            <td class="scenario-steps">${scenario.stepCount || 0}</td>
            <td class="scenario-actions">
                <button class="btn-icon" onclick="openScenario('${scenario.id}', '${scenario.name}')" title="Open">
                    <i class="fas fa-arrow-right"></i>
                </button>
                <button class="btn-icon" onclick="runScenario('${scenario.id}')" title="Execute">
                    <i class="fas fa-play"></i>
                </button>
                <button class="btn-icon" onclick="editScenario('${scenario.id}')" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-icon btn-danger" onclick="deleteScenario('${scenario.id}')" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

/**
 * Show create/edit scenario modal
 */
function showScenarioModal() {
    const modal = document.getElementById('scenario-modal');
    const modalTitle = modal.querySelector('.modal-header h3');
    const saveBtn = modal.querySelector('.modal-footer .btn-primary');
    
    state.currentEditingScenarioId = null;
    modal.classList.add('show');
    modalTitle.textContent = 'Create New Scenario';
    saveBtn.textContent = 'Create Scenario';
    clearScenarioForm();
}

/**
 * Close scenario modal
 */
function closeScenarioModal() {
    document.getElementById('scenario-modal').classList.remove('show');
}

/**
 * Save scenario (create or update)
 */
async function saveScenario() {
    const name = document.getElementById('scenario-name').value.trim();
    const description = document.getElementById('scenario-description').value.trim();

    if (!name) {
        alert('Please enter a scenario name');
        return;
    }

    try {
        const isEdit = state.currentEditingScenarioId !== null;
        const url = isEdit 
            ? `/api/test-suites/${state.currentSuiteId}/scenarios/${state.currentEditingScenarioId}`
            : `/api/test-suites/${state.currentSuiteId}/scenarios`;
        const method = isEdit ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description })
        });

        if (response.ok) {
            closeScenarioModal();
            loadScenarios();
        } else {
            alert(`Error ${isEdit ? 'updating' : 'creating'} scenario`);
        }
    } catch (error) {
        console.error('Error saving scenario:', error);
        alert(`Error ${state.currentEditingScenarioId ? 'updating' : 'creating'} scenario`);
    }
}

/**
 * Delete scenario
 */
async function deleteScenario(scenarioId) {
    if (!confirm('Are you sure? This will delete all steps in this scenario.')) return;

    try {
        const response = await fetch(`/api/test-suites/${state.currentSuiteId}/scenarios/${scenarioId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadScenarios();
        } else {
            alert('Error deleting scenario');
        }
    } catch (error) {
        console.error('Error deleting scenario:', error);
        alert('Error deleting scenario');
    }
}

/**
 * Open scenario to view/edit test steps
 */
function openScenario(scenarioId, scenarioName) {
    state.currentScenarioId = scenarioId;
    document.getElementById('scenario-name-display').textContent = scenarioName;
    
    showView('steps-view');
    loadTestSteps();
}

/**
 * Edit scenario
 */
function editScenario(scenarioId) {
    const scenario = state.scenarios.find(s => s.id === scenarioId);
    if (!scenario) return;

    const modal = document.getElementById('scenario-modal');
    const modalTitle = modal.querySelector('.modal-header h3');
    const saveBtn = modal.querySelector('.modal-footer .btn-primary');
    
    state.currentEditingScenarioId = scenarioId;
    modal.classList.add('show');
    modalTitle.textContent = 'Edit Scenario';
    saveBtn.textContent = 'Update Scenario';
    
    document.getElementById('scenario-name').value = scenario.name;
    document.getElementById('scenario-description').value = scenario.description || '';
}

/**
 * Clear scenario form
 */
function clearScenarioForm() {
    document.getElementById('scenario-name').value = '';
    document.getElementById('scenario-description').value = '';
}

// ==================== Test Step Functions ====================

/**
 * Load test steps for current scenario
 */
async function loadTestSteps() {
    if (!state.currentSuiteId || !state.currentScenarioId) return;

    try {
        const response = await fetch(`/api/test-suites/${state.currentSuiteId}/scenarios/${state.currentScenarioId}/steps`);
        const steps = await response.json();
        state.testSteps = steps;
        renderTestSteps(steps);
    } catch (error) {
        console.error('Error loading test steps:', error);
        state.testSteps = [];
        renderTestSteps([]);
    }
}

/**
 * Render test steps table
 */
function renderTestSteps(steps) {
    const tbody = document.getElementById('steps-table-body');
    const count = document.getElementById('steps-count');

    count.textContent = steps.length;

    if (!steps || steps.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No steps added yet. Add a step above to get started.</td></tr>';
        return;
    }

    tbody.innerHTML = steps.map((step, index) => {
        // Truncate description for display, full text in tooltip
        const description = step.description || '';
        const displayDescription = description.length > 50
            ? description.substring(0, 50) + '...'
            : description;

        return `
            <tr>
                <td class="step-number">${index + 1}</td>
                <td class="step-action"><span class="badge badge-action">${step.action}</span></td>
                <td class="step-selector"><code>${step.selector}</code></td>
                <td class="step-data">${step.testData || '--'}</td>
                <td class="step-description" title="${description.replace(/"/g, '&quot;')}">${displayDescription}</td>
                <td class="step-actions">
                    <button class="btn-icon btn-success" onclick="insertStepAfter(${index})" title="Add step after this">
                        <i class="fas fa-plus"></i>
                    </button>
                    <button class="btn-icon" onclick="moveStepUp(${index})" title="Move up" ${index === 0 ? 'disabled' : ''}>
                        <i class="fas fa-arrow-up"></i>
                    </button>
                    <button class="btn-icon" onclick="moveStepDown(${index})" title="Move down" ${index === steps.length - 1 ? 'disabled' : ''}>
                        <i class="fas fa-arrow-down"></i>
                    </button>
                    <button class="btn-icon" onclick="editTestStep('${step.id}')" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-danger" onclick="deleteTestStep('${step.id}')" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * Update step form based on selected action
 */
function updateStepForm() {
    const action = document.getElementById('step-action').value;
    const selectorGroup = document.getElementById('selector-group');
    const testDataGroup = document.getElementById('test-data-group');
    const testDataLabel = document.getElementById('test-data-label');
    const testDataInput = document.getElementById('step-test-data');

    // Action field configurations
    const actionConfigs = {
        'click': {
            selectorRequired: true,
            testDataRequired: false,
            testDataLabel: 'Test Data',
            selectorLabel: 'Element Selector',
            selectorPlaceholder: 'e.g., #button-id or .class-name'
        },
        'type': {
            selectorRequired: true,
            testDataRequired: true,
            testDataLabel: 'Text to Type',
            selectorLabel: 'Input Field Selector',
            selectorPlaceholder: 'e.g., #input-id or [name="field"]'
        },
        'select': {
            selectorRequired: true,
            testDataRequired: true,
            testDataLabel: 'Option Value',
            selectorLabel: 'Dropdown Selector',
            selectorPlaceholder: 'e.g., #dropdown-id'
        },
        'hover': {
            selectorRequired: true,
            testDataRequired: false,
            testDataLabel: 'Test Data',
            selectorLabel: 'Element Selector',
            selectorPlaceholder: 'e.g., .hover-element'
        },
        'fill': {
            selectorRequired: true,
            testDataRequired: true,
            testDataLabel: 'Form Data (JSON)',
            selectorLabel: 'Form Selector',
            selectorPlaceholder: 'e.g., #form-id'
        },
        'check': {
            selectorRequired: true,
            testDataRequired: false,
            testDataLabel: 'Test Data',
            selectorLabel: 'Checkbox Selector',
            selectorPlaceholder: 'e.g., #checkbox-id'
        },
        'uncheck': {
            selectorRequired: true,
            testDataRequired: false,
            testDataLabel: 'Test Data',
            selectorLabel: 'Checkbox Selector',
            selectorPlaceholder: 'e.g., #checkbox-id'
        },
        'screenshot': {
            selectorRequired: false,
            testDataRequired: false,
            testDataLabel: 'Test Data',
            selectorLabel: 'Selector',
            selectorPlaceholder: 'Optional screenshot region'
        },
        'wait': {
            selectorRequired: false,
            testDataRequired: true,
            testDataLabel: 'Wait Time (ms)',
            selectorLabel: 'Selector',
            selectorPlaceholder: 'Optional: element to wait for'
        },
        'navigate': {
            selectorRequired: false,
            testDataRequired: true,
            testDataLabel: 'URL',
            selectorLabel: 'Selector',
            selectorPlaceholder: 'Leave empty for navigate action'
        },
        'verify-text': {
            selectorRequired: true,
            testDataRequired: true,
            testDataLabel: 'Expected Text / Value',
            selectorLabel: 'Element Selector',
            selectorPlaceholder: 'e.g., #message or xpath=//h1'
        },
        'verify-element': {
            selectorRequired: true,
            testDataRequired: false,
            testDataLabel: 'Test Data',
            selectorLabel: 'Element Selector (to verify presence)',
            selectorPlaceholder: 'e.g., .success-message'
        },
        'api-call': {
            selectorRequired: true,
            testDataRequired: true,
            testDataLabel: 'API Configuration (JSON)',
            selectorLabel: 'Response Variable Name',
            selectorPlaceholder: 'e.g., userToken, userId, responseData',
            testDataPlaceholder: '{"method":"POST", "url":"https://api.example.com/endpoint", "body":{"key":"value"}, "responseField":"data.token"}'
        },
        'decrypt-api-call': {
            selectorRequired: true,
            testDataRequired: true,
            testDataLabel: 'Decrypt API Configuration (JSON)',
            selectorLabel: 'Decrypted Variable Name',
            selectorPlaceholder: 'e.g., decryptedToken, decryptedData',
            testDataPlaceholder: '{"method":"POST", "url":"https://api.example.com/decrypt", "body":{"encryptedData":"{{encryptedResponse}}"}, "responseField":"decrypted"}'
        }
    };

    const config = actionConfigs[action];

    if (!config) {
        // Default state - all hidden
        selectorGroup.style.display = 'none';
        testDataGroup.style.display = 'none';
        return;
    }

    // Update selector group visibility and label
    if (config.selectorRequired || action === 'screenshot' || action === 'wait' || action === 'navigate' || action === 'api-call' || action === 'decrypt-api-call') {
        selectorGroup.style.display = 'block';
    } else {
        selectorGroup.style.display = 'none';
    }

    // Update test data group visibility and label
    if (config.testDataRequired || action === 'screenshot' || action === 'wait' || action === 'navigate' || action === 'verify-element' || action === 'api-call' || action === 'decrypt-api-call') {
        testDataGroup.style.display = 'block';
        testDataLabel.textContent = config.testDataLabel;
        testDataInput.placeholder = config.testDataPlaceholder || config.testDataLabel;
    } else {
        testDataGroup.style.display = 'none';
    }
    
    // Show/hide API help text
    const apiHelp = document.getElementById('api-help');
    if (apiHelp) {
        apiHelp.style.display = (action === 'api-call' || action === 'decrypt-api-call') ? 'block' : 'none';
    }

    // Update placeholder texts
    const selectorInput = document.getElementById('step-selector');
    const selectorLabel = document.querySelector('label[for="step-selector"]');
    if (selectorInput) {
        selectorInput.placeholder = config.selectorPlaceholder;
    }
    if (selectorLabel) {
        selectorLabel.textContent = config.selectorLabel;
    }
}

/**
 * Add or update test step
 */
async function addTestStep() {
    const action = document.getElementById('step-action').value.trim();
    const selector = document.getElementById('step-selector').value.trim();
    const testData = document.getElementById('step-test-data').value.trim();
    const description = document.getElementById('step-description').value.trim();

    if (!action) {
        alert('Please select an action type');
        return;
    }

    if (!description) {
        alert('Please enter a step description');
        return;
    }

    // Validation based on action type
    const requiredSelectorActions = ['click', 'type', 'select', 'hover', 'fill', 'check', 'uncheck', 'verify-text', 'verify-element'];
    const requiredTestDataActions = ['type', 'select', 'fill', 'wait', 'navigate', 'verify-text'];

    if (requiredSelectorActions.includes(action) && !selector) {
        alert('Please enter a selector for this action');
        return;
    }

    if (requiredTestDataActions.includes(action) && !testData) {
        alert('Please enter a value for this action');
        return;
    }

    try {
        const isEdit = state.currentEditingStepId !== null;
        const isInsert = state.insertAfterIndex !== null && state.insertAfterIndex !== undefined;

        if (isInsert) {
            // Handle insertion: create new step and reorder
            const response = await fetch(`/api/test-suites/${state.currentSuiteId}/scenarios/${state.currentScenarioId}/steps`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action,
                    selector,
                    testData: testData || null,
                    description
                })
            });

            if (response.ok) {
                const newStep = await response.json();

                // Reload steps to get the current order
                await loadTestSteps();

                // Now reorder: move the new step to the correct position
                const steps = [...state.testSteps];
                const newStepInArray = steps[steps.length - 1]; // New step is at the end
                const targetIndex = state.insertAfterIndex + 1;

                // Remove from end and insert at target position
                steps.splice(steps.length - 1, 1);
                steps.splice(targetIndex, 0, newStepInArray);

                // Update order for all steps
                await updateStepOrder(steps);

                // Clear insertion state
                state.insertAfterIndex = null;
                clearStepForm();
                loadTestSteps();
            } else {
                alert('Error inserting step');
            }
        } else {
            // Normal create or edit
            const url = isEdit
                ? `/api/test-suites/${state.currentSuiteId}/scenarios/${state.currentScenarioId}/steps/${state.currentEditingStepId}`
                : `/api/test-suites/${state.currentSuiteId}/scenarios/${state.currentScenarioId}/steps`;
            const method = isEdit ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action,
                    selector,
                    testData: testData || null,
                    description
                })
            });

            if (response.ok) {
                clearStepForm();
                loadTestSteps();
            } else {
                alert(`Error ${isEdit ? 'updating' : 'creating'} step`);
            }
        }
    } catch (error) {
        console.error('Error saving step:', error);
        alert(`Error ${state.currentEditingStepId ? 'updating' : 'creating'} step`);
    }
}

/**
 * Edit test step
 */
function editTestStep(stepId) {
    const step = state.testSteps.find(s => s.id === stepId);
    if (!step) return;

    state.currentEditingStepId = stepId;
    
    // Pre-fill form with step data
    document.getElementById('step-action').value = step.action;
    document.getElementById('step-selector').value = step.selector;
    document.getElementById('step-test-data').value = step.testData || '';
    document.getElementById('step-description').value = step.description;

    // Update button text
    const addBtn = document.getElementById('add-step-btn');
    const stepBuilderHeader = document.querySelector('.step-builder-card h3');
    addBtn.innerHTML = '<i class="fas fa-save"></i> Update Step';
    stepBuilderHeader.innerHTML = '<i class="fas fa-cog"></i> Edit Step';

    updateStepForm();

    // Scroll to form
    document.querySelector('.step-builder-card').scrollIntoView({ behavior: 'smooth' });
}

/**
 * Delete test step
 */
async function deleteTestStep(stepId) {
    if (!confirm('Are you sure you want to delete this step?')) return;

    try {
        const response = await fetch(`/api/test-suites/${state.currentSuiteId}/scenarios/${state.currentScenarioId}/steps/${stepId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadTestSteps();
        } else {
            alert('Error deleting step');
        }
    } catch (error) {
        console.error('Error deleting step:', error);
        alert('Error deleting step');
    }
}

/**
 * Clear step form
 */
function clearStepForm() {
    state.currentEditingStepId = null;
    state.insertAfterIndex = null;
    document.getElementById('step-action').value = '';
    document.getElementById('step-selector').value = '';
    document.getElementById('step-test-data').value = '';
    document.getElementById('step-description').value = '';

    // Reset button text
    const addBtn = document.getElementById('add-step-btn');
    const stepBuilderHeader = document.querySelector('.step-builder-card h3');
    addBtn.innerHTML = '<i class="fas fa-check"></i> Add Step';
    stepBuilderHeader.innerHTML = '<i class="fas fa-cog"></i> Add New Step';

    updateStepForm();
}

/**
 * Insert a new step after the specified index
 */
function insertStepAfter(afterIndex) {
    // Clear the form and set focus
    clearStepForm();

    // Store the position where we want to insert
    state.insertAfterIndex = afterIndex;

    // Update the button to indicate insertion mode
    const addBtn = document.getElementById('add-step-btn');
    const stepBuilderHeader = document.querySelector('.step-builder-card h3');
    addBtn.innerHTML = '<i class="fas fa-plus"></i> Insert Step';
    stepBuilderHeader.innerHTML = `<i class="fas fa-plus"></i> Insert Step After #${afterIndex + 1}`;

    // Scroll to the form
    document.querySelector('.step-builder-card').scrollIntoView({ behavior: 'smooth' });

    // Focus on the action dropdown
    document.getElementById('step-action').focus();
}

/**
 * Move a step up in the order
 */
async function moveStepUp(index) {
    if (index === 0) return; // Already at the top

    try {
        // Swap the steps in the array
        const steps = [...state.testSteps];
        [steps[index - 1], steps[index]] = [steps[index], steps[index - 1]];

        // Update order for both steps
        await updateStepOrder(steps);

        // Reload to reflect changes
        await loadTestSteps();
    } catch (error) {
        console.error('Error moving step up:', error);
        alert('Error moving step up');
    }
}

/**
 * Move a step down in the order
 */
async function moveStepDown(index) {
    if (index >= state.testSteps.length - 1) return; // Already at the bottom

    try {
        // Swap the steps in the array
        const steps = [...state.testSteps];
        [steps[index], steps[index + 1]] = [steps[index + 1], steps[index]];

        // Update order for both steps
        await updateStepOrder(steps);

        // Reload to reflect changes
        await loadTestSteps();
    } catch (error) {
        console.error('Error moving step down:', error);
        alert('Error moving step down');
    }
}

/**
 * Update the order of all steps
 */
async function updateStepOrder(steps) {
    // Update each step with its new order
    const updatePromises = steps.map((step, newIndex) =>
        fetch(`/api/test-suites/${state.currentSuiteId}/scenarios/${state.currentScenarioId}/steps/${step.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: step.action,
                selector: step.selector,
                testData: step.testData,
                description: step.description,
                order: newIndex
            })
        })
    );

    await Promise.all(updatePromises);
}

// ==================== Test Execution Functions ====================

/**
 * Run/Execute a test suite
 */
async function runTestSuite(suiteId) {
    const suite = state.suites.find(s => s.id === suiteId);
    if (!suite) {
        alert('Suite not found');
        return;
    }

    try {
        const scenarioCount = suite.scenarioCount || 0;
        showExecutionModal(
            `Executing: ${suite.name}`,
            `Preparing to run ${scenarioCount} scenario${scenarioCount !== 1 ? 's' : ''}...`,
            true
        );
        
        const response = await fetch(`/api/test-suites/${suiteId}/run`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        const result = await response.json();
        
        if (response.ok) {
            // Update progress to 100%
            updateProgressBar(result.totalScenarios, result.totalScenarios);
            
            const finalStatus = result.status === 'passed' ? '✓ Passed' : '✗ Failed';
            updateExecutionModal(
                `${finalStatus} - Suite Execution Complete`,
                generateExecutionReport(result),
                false
            );
        } else {
            updateExecutionModal(`✗ Execution Failed`, result.error || 'Unknown error occurred', false);
        }
    } catch (error) {
        console.error('Error running suite:', error);
        updateExecutionModal(`✗ Execution Failed`, error.message, false);
    }
}

/**
 * Run/Execute a specific scenario
 */
async function runScenario(scenarioId) {
    const scenario = state.scenarios.find(s => s.id === scenarioId);
    if (!scenario) {
        alert('Scenario not found');
        return;
    }

    try {
        showExecutionModal(`Executing: ${scenario.name}`, 'Preparing to run scenario...', true);
        
        const response = await fetch(`/api/test-suites/${state.currentSuiteId}/scenarios/${scenarioId}/run`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        const result = await response.json();
        
        if (response.ok) {
            // Update with final result
            const finalStatus = result.status === 'passed' ? 'Completed' : result.status === 'failed' ? 'Failed' : 'Unknown';
            const icon = result.status === 'passed' ? '✓' : '✗';
            updateExecutionModal(`${icon} Scenario Execution ${finalStatus}`, generateExecutionReport(result), false);
        } else {
            updateExecutionModal(`✗ Execution Failed`, result.error || 'Unknown error occurred', false);
        }
    } catch (error) {
        console.error('Error running scenario:', error);
        updateExecutionModal(`✗ Execution Failed`, error.message, false);
    }
}

/**
 * Show execution status modal
 */
function showExecutionModal(title, message, showProgress = false) {
    const modal = document.createElement('div');
    modal.id = 'execution-modal';
    modal.className = 'modal show';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header g-flex g-flex-between g-mb-m">
                <h3 class="g-font-title-3">${title}</h3>
                <button class="modal-close" onclick="closeExecutionModal()" title="Close">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body" id="execution-content">
                <div class="execution-status">
                    <div class="spinner"></div>
                    <p class="g-mt-m">${message}</p>
                    ${showProgress ? `
                    <div class="progress-container g-mt-xl">
                        <div class="progress-bar-wrapper">
                            <div class="progress-bar" id="progress-fill" style="width: 0%"></div>
                        </div>
                        <div class="progress-text g-mt-m g-flex g-flex-between">
                            <span id="progress-count">0 / 0 tests completed</span>
                            <span id="progress-percent">0%</span>
                        </div>
                    </div>
                    ` : ''}
                </div>
            </div>
            <div class="modal-footer g-flex g-gap-m">
                <button class="btn btn-secondary" onclick="closeExecutionModal()">Close</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

/**
 * Update execution modal with results
 */
function updateExecutionModal(title, content, isProgress = false) {
    const modal = document.getElementById('execution-modal');
    if (!modal) return;
    
    const header = modal.querySelector('.modal-header h3');
    const contentArea = document.getElementById('execution-content');
    
    header.textContent = title;
    contentArea.innerHTML = content;
}

/**
 * Update progress bar in execution modal
 */
function updateProgressBar(completed, total) {
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    const progressFill = document.getElementById('progress-fill');
    const progressCount = document.getElementById('progress-count');
    const progressPercent = document.getElementById('progress-percent');
    
    if (progressFill) progressFill.style.width = percentage + '%';
    if (progressCount) progressCount.textContent = `${completed} / ${total} scenarios completed`;
    if (progressPercent) progressPercent.textContent = `${percentage}%`;
}

/**
 * Close execution modal
 */
function closeExecutionModal() {
    const modal = document.getElementById('execution-modal');
    if (modal) {
        modal.remove();
    }
}

/**
 * Generate execution report HTML
 */
function generateExecutionReport(result) {
    const status = result.status || 'unknown';
    const displayStatus = status === 'passed' ? 'COMPLETED' : status.toUpperCase();
    const statusClass = status === 'passed' ? 'status-passed' : status === 'failed' ? 'status-failed' : 'status-pending';
    const totalScenarios = result.totalScenarios || 0;
    const passedScenarios = result.passedScenarios || 0;
    const failedScenarios = result.failedScenarios || 0;
    const scenariosPercentage = totalScenarios > 0 ? Math.round((passedScenarios / totalScenarios) * 100) : 0;
    
    return `
        <div class="execution-report">
            <div class="report-status ${statusClass}">
                <strong>Status:</strong> ${displayStatus}
            </div>
            <div class="progress-container g-mt-xl" style="margin-bottom: 15px;">
                <div class="progress-bar-wrapper">
                    <div class="progress-bar" style="width: 100%; background-color: ${status === 'passed' ? '#4caf50' : '#f44336'}"></div>
                </div>
                <div class="progress-text g-mt-m g-flex g-flex-between">
                    <span><strong>Scenarios:</strong> ${passedScenarios} / ${totalScenarios} passed</span>
                    <span>${scenariosPercentage}%</span>
                </div>
            </div>
            ${totalScenarios ? `<p><strong>Total Scenarios:</strong> ${totalScenarios}</p>` : ''}
            ${passedScenarios > 0 ? `<p><strong>Passed:</strong> ${passedScenarios}</p>` : ''}
            ${failedScenarios > 0 ? `<p><strong>Failed:</strong> ${failedScenarios}</p>` : ''}
            ${result.duration ? `<p><strong>Duration:</strong> ${(result.duration / 1000).toFixed(2)}s</p>` : ''}
            ${result.message ? `<p class="g-mt-m"><strong>Message:</strong> ${result.message}</p>` : ''}
            ${result.error ? `<p class="error-message g-mt-m"><strong>Error:</strong> ${result.error}</p>` : ''}
        </div>
    `;
}

// ==================== Navigation Functions ====================

/**
 * Show specific view
 */
function showView(viewId) {
    document.getElementById('suites-view').classList.add('hidden');
    document.getElementById('scenarios-view').classList.add('hidden');
    document.getElementById('steps-view').classList.add('hidden');

    document.getElementById(viewId).classList.remove('hidden');
}

/**
 * Go back to suites view
 */
function backToSuites() {
    state.currentSuiteId = null;
    state.currentScenarioId = null;
    showView('suites-view');
    loadTestSuites();
}

/**
 * Go back to scenarios view
 */
function backToScenarios() {
    state.currentScenarioId = null;
    showView('scenarios-view');
    loadScenarios();
}
