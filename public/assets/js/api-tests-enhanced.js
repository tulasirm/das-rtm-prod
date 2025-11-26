/**
 * Enhanced API Tests Management
 * Handles Swagger UI integration, test generation, execution, and API call chaining
 */

let currentSwaggerSpec = null;
let currentSwaggerSpecRaw = false;
let generatedTests = [];
let currentChain = null;
let chainStepCounter = 0;
let savedChains = [];

// Uploaded specs management
let uploadedSpecs = [];
let currentSpecId = null;

// Swagger UI instance
let swaggerUi = null;

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Enhanced API Tests page loaded');
    
    // Load existing data from localStorage first (for backwards compatibility)
    loadSavedChains();
    
    // Then load from database (newer data)
    await loadUploadedSpecs();
    await loadExistingTests();
    await loadExistingChains();
    
    // Display loaded data
    displayUploadedSpecs();
    displayApiTests();
    displaySavedChains();
    
    initializeSwaggerUI();
});

// ==================== Tab Management ====================

/**
 * Switch between different tabs
 */
function switchTab(tabName) {
    // Remove active class from all tab buttons and content
    document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    // Add active class to selected tab button and content
    event.target.classList.add('active');
    document.getElementById(`${tabName}-tab`).classList.add('active');
    
    // Special handling for different tabs
    if (tabName === 'swagger-ui') {
        displaySwaggerUI(); // This function handles the empty state internally
    } else if (tabName === 'specs') {
        displayUploadedSpecs(); // Display the uploaded specs table
    } else if (tabName === 'api-tests') {
        // Show appropriate state for API tests
        if (!generatedTests || generatedTests.length === 0) {
            document.getElementById('api-tests-list').classList.add('hidden');
            document.getElementById('api-tests-empty').classList.remove('hidden');
        } else {
            document.getElementById('api-tests-list').classList.remove('hidden');
            document.getElementById('api-tests-empty').classList.add('hidden');
        }
    } else if (tabName === 'specs') {
        displayUploadedSpecs();
    }
}

// ==================== Swagger UI Integration ====================

/**
 * Initialize Swagger UI
 */
function initializeSwaggerUI() {
    if (typeof SwaggerUIBundle === 'undefined') {
        console.warn('Swagger UI not loaded, trying to load from CDN');
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/swagger-ui-dist@4.19.1/swagger-ui-bundle.js';
        script.onload = () => {
            console.log('Swagger UI loaded successfully');
        };
        document.head.appendChild(script);
    }
}

/**
 * Display Swagger UI with current spec
 */
function displaySwaggerUI() {
    if (!currentSwaggerSpec) {
        document.getElementById('swagger-ui-container').style.display = 'none';
        document.getElementById('swagger-ui-empty').style.display = 'block';
        return;
    }

    document.getElementById('swagger-ui-empty').style.display = 'none';
    document.getElementById('swagger-ui-container').style.display = 'block';

    try {
        if (typeof SwaggerUIBundle !== 'undefined') {
            // Prepare spec based on type
            let specConfig = {};
            
            if (currentSwaggerSpecRaw) {
                // For YAML strings, we need to parse them first
                try {
                    if (typeof currentSwaggerSpec === 'string') {
                        // Try to parse as JSON first
                        try {
                            specConfig.spec = JSON.parse(currentSwaggerSpec);
                        } catch (jsonError) {
                            // If JSON parsing fails, try YAML parsing
                            if (typeof jsyaml !== 'undefined') {
                                specConfig.spec = jsyaml.load(currentSwaggerSpec);
                            } else {
                                throw new Error('YAML parser not available. Please refresh the page.');
                            }
                        }
                    } else {
                        specConfig.spec = currentSwaggerSpec;
                    }
                } catch (e) {
                    throw new Error(`Failed to parse specification: ${e.message}`);
                }
            } else {
                // For parsed JSON objects
                specConfig.spec = currentSwaggerSpec;
            }

            const ui = SwaggerUIBundle({
                ...specConfig,
                dom_id: '#swagger-ui',
                deepLinking: true,
                presets: [
                    SwaggerUIBundle.presets.apis,
                    SwaggerUIBundle.presets.standalone
                ],
                plugins: [
                    SwaggerUIBundle.plugins.DownloadUrl
                ],
                layout: "BaseLayout",
                tryItOutEnabled: true,
                requestInterceptor: (request) => {
                    console.log('Swagger UI Request:', request);
                    return request;
                },
                responseInterceptor: (response) => {
                    console.log('Swagger UI Response:', response);
                    return response;
                }
            });

            swaggerUi = ui;
        } else {
            document.getElementById('swagger-ui').innerHTML = 
                '<div class="swagger-ui-fallback">' +
                '<p>Swagger UI is loading... Please wait.</p>' +
                '<p><small>If this message persists, please refresh the page.</small></p>' +
                '</div>';
            
            // Try to load Swagger UI if it's not available
            setTimeout(() => {
                if (typeof SwaggerUIBundle !== 'undefined') {
                    displaySwaggerUI();
                }
            }, 2000);
        }
    } catch (error) {
        console.error('Error displaying Swagger UI:', error);
        document.getElementById('swagger-ui').innerHTML = 
            '<div class="swagger-ui-error">' +
            '<p><i class="fas fa-exclamation-triangle"></i> Error loading Swagger UI</p>' +
            '<p><small>Please check the API specification format.</small></p>' +
            '<details><summary>Error Details</summary><pre>' + error.message + '</pre></details>' +
            '</div>';
    }
}

// ==================== Swagger File Handling ====================

/**
 * Handle Swagger file upload
 */
function handleSwaggerFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const content = e.target.result;
            let spec;
            let isRaw = false;
            
            // Validate content is not empty
            if (!content || content.trim() === '') {
                throw new Error('File is empty');
            }

            // Determine file format and parse accordingly
            const isYamlFile = file.name.toLowerCase().endsWith('.yml') || file.name.toLowerCase().endsWith('.yaml');
            
            if (isYamlFile || content.trim().startsWith('openapi:') || content.trim().startsWith('swagger:')) {
                // Handle YAML format
                try {
                    if (typeof jsyaml !== 'undefined') {
                        spec = jsyaml.load(content);
                        isRaw = false;
                        
                        // Validate parsed YAML
                        if (!spec.openapi && !spec.swagger) {
                            throw new Error('Invalid OpenAPI/Swagger specification: missing version field');
                        }
                    } else {
                        // Fallback to raw string if YAML parser not available
                        spec = content;
                        isRaw = true;
                        console.warn('YAML parser not available, storing as raw content');
                    }
                } catch (yamlError) {
                    throw new Error(`YAML parsing error: ${yamlError.message}`);
                }
            } else {
                // Handle JSON format
                try {
                    spec = JSON.parse(content);
                    isRaw = false;
                    
                    // Basic validation for OpenAPI/Swagger
                    if (!spec.openapi && !spec.swagger) {
                        throw new Error('Invalid OpenAPI/Swagger specification: missing version field');
                    }
                } catch (jsonError) {
                    throw new Error(`JSON parsing error: ${jsonError.message}`);
                }
            }

            currentSwaggerSpec = spec;
            currentSwaggerSpecRaw = isRaw;
            
            // Add to uploaded specs list
            const specId = addUploadedSpec(file.name, spec, isRaw, 'file');
            
            // Refresh the specs display if we're on that tab
            if (document.querySelector('#specs-tab').classList.contains('active')) {
                displayUploadedSpecs();
            }
            
            const message = `Swagger file loaded successfully! (${file.name})${isRaw ? ' - YAML format detected' : ' - JSON format'}`;
            alert(message);
            
            // Stay on specs tab to show the updated list
            // User can manually switch to Swagger UI if needed
        } catch (error) {
            console.error('Error parsing Swagger file:', error);
            alert('Invalid Swagger/OpenAPI file format');
        }
    };
    reader.readAsText(file);
}

/**
 * Show URL input form
 */
function showUrlInput() {
    document.getElementById('url-input-form').classList.remove('hidden');
    document.getElementById('json-input-form').classList.add('hidden');
}

/**
 * Hide URL input form
 */
function hideUrlInput() {
    document.getElementById('url-input-form').classList.add('hidden');
    document.getElementById('swagger-url').value = '';
}

/**
 * Show JSON input form
 */
function showJsonInput() {
    document.getElementById('json-input-form').classList.remove('hidden');
    document.getElementById('url-input-form').classList.add('hidden');
}

/**
 * Hide JSON input form
 */
function hideJsonInput() {
    document.getElementById('json-input-form').classList.add('hidden');
    document.getElementById('swagger-json').value = '';
}

/**
 * Load Swagger from URL
 */
async function loadSwaggerFromUrl() {
    const url = document.getElementById('swagger-url').value.trim();
    if (!url) {
        alert('Please enter a valid URL');
        return;
    }

    try {
        const response = await fetch('/api/api-tests/load-from-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const spec = await response.json();
        currentSwaggerSpec = spec;
        currentSwaggerSpecRaw = false;
        
        // Add to uploaded specs list
        const filename = url.split('/').pop().split('?')[0] || 'URL Specification';
        const specId = addUploadedSpec(filename, spec, false, 'url');
        
        // Refresh the specs display if we're on that tab
        if (document.querySelector('#specs-tab').classList.contains('active')) {
            displayUploadedSpecs();
        }
        
        hideUrlInput();
        alert('Swagger specification loaded successfully from URL!');
        
        // Stay on specs tab to show updated list
        // User can manually switch to Swagger UI if needed
    } catch (error) {
        console.error('Error loading Swagger from URL:', error);
        alert(`Failed to load Swagger from URL: ${error.message}`);
    }
}

/**
 * Load Swagger from JSON input
 */
function loadSwaggerFromJson() {
    const content = document.getElementById('swagger-json').value.trim();
    if (!content) {
        alert('Please enter a valid OpenAPI specification');
        return;
    }

    try {
        let spec;
        let isRaw = false;
        
        // Detect if content is YAML or JSON
        if (content.trim().startsWith('{') || content.trim().startsWith('[')) {
            // Looks like JSON
            try {
                spec = JSON.parse(content);
                isRaw = false;
            } catch (jsonError) {
                throw new Error(`JSON parsing error: ${jsonError.message}`);
            }
        } else if (content.includes('openapi:') || content.includes('swagger:')) {
            // Looks like YAML
            try {
                if (typeof jsyaml !== 'undefined') {
                    spec = jsyaml.load(content);
                    isRaw = false;
                } else {
                    spec = content;
                    isRaw = true;
                    console.warn('YAML parser not available, storing as raw content');
                }
            } catch (yamlError) {
                throw new Error(`YAML parsing error: ${yamlError.message}`);
            }
        } else {
            // Try JSON first, then YAML
            try {
                spec = JSON.parse(content);
                isRaw = false;
            } catch (jsonError) {
                try {
                    if (typeof jsyaml !== 'undefined') {
                        spec = jsyaml.load(content);
                        isRaw = false;
                    } else {
                        spec = content;
                        isRaw = true;
                    }
                } catch (yamlError) {
                    throw new Error(`Unable to parse as JSON or YAML: ${jsonError.message}`);
                }
            }
        }

        // Validate the parsed spec
        if (!isRaw && (!spec.openapi && !spec.swagger)) {
            throw new Error('Invalid OpenAPI/Swagger specification: missing version field');
        }

        currentSwaggerSpec = spec;
        currentSwaggerSpecRaw = isRaw;
        
        // Add to uploaded specs list
        const specName = (!isRaw && spec.info?.title) ? spec.info.title : 'Manual Input';
        const specId = addUploadedSpec(specName, spec, isRaw, 'manual');
        
        // Refresh the specs display if we're on that tab
        if (document.querySelector('#specs-tab').classList.contains('active')) {
            displayUploadedSpecs();
        }
        
        hideJsonInput();
        
        const format = isRaw ? 'raw content' : (spec.openapi ? 'OpenAPI' : 'Swagger');
        alert(`${format} specification loaded successfully!`);
        
        // Stay on specs tab to show updated list
        // User can manually switch to Swagger UI if needed
    } catch (error) {
        console.error('Error parsing OpenAPI specification:', error);
        alert('Invalid OpenAPI specification format');
    }
}

/**
 * Programmatically switch tabs
 */
function switchTabProgrammatically(tabName) {
    // Remove active class from all tab buttons and content
    document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    // Add active class to selected tab
    const tabButton = document.querySelector(`[onclick="switchTab('${tabName}')"]`);
    if (tabButton) {
        tabButton.classList.add('active');
    }
    
    const tabContent = document.getElementById(`${tabName}-tab`);
    if (tabContent) {
        tabContent.classList.add('active');
    }
    
    // Special handling for Swagger UI tab
    if (tabName === 'swagger-ui' && currentSwaggerSpec) {
        displaySwaggerUI();
    }
}

// ==================== Test Generation ====================

/**
 * Generate API tests from loaded Swagger specification
 */
async function generateApiTests() {
    if (!currentSwaggerSpec) {
        alert('Please load a Swagger/OpenAPI specification first');
        return;
    }

    try {
        const requestBody = {};
        if (currentSwaggerSpecRaw) {
            requestBody.swaggerYaml = currentSwaggerSpec;
        } else {
            requestBody.swaggerJson = currentSwaggerSpec;
        }

        const response = await fetch('/api/api-tests/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();
        generatedTests = result.tests || [];
        
        displayApiTests();
        switchTabProgrammatically('api-tests');
        
        alert(`Generated ${generatedTests.length} API tests successfully!`);
    } catch (error) {
        console.error('Error generating tests:', error);
        alert(`Failed to generate tests: ${error.message}`);
    }
}

/**
 * Display generated API tests in table
 */
function displayApiTests() {
    const listContainer = document.getElementById('api-tests-list');
    const emptyState = document.getElementById('api-tests-empty');
    const tbody = document.getElementById('tests-table-body');
    const countEl = document.getElementById('tests-count');

    if (!generatedTests || generatedTests.length === 0) {
        listContainer.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    listContainer.classList.remove('hidden');
    countEl.textContent = generatedTests.length;

    tbody.innerHTML = generatedTests.map((test, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>
                <span class="method-badge method-${test.method.toLowerCase()}">
                    ${test.method}
                </span>
            </td>
            <td class="endpoint-path">${test.path}</td>
            <td>${test.summary || test.description || '--'}</td>
            <td class="test-actions">
                <button class="btn-test" onclick="openTestModal(${index})" title="Test">
                    <i class="fas fa-play"></i> Test
                </button>
                <button class="btn-test" onclick="addToChain(${index})" title="Add to Chain">
                    <i class="fas fa-link"></i> Chain
                </button>
                <button class="btn-test" onclick="copyEndpoint('${test.method}', '${test.path}')" title="Copy">
                    <i class="fas fa-copy"></i> Copy
                </button>
            </td>
        </tr>
    `).join('');
}

// ==================== API Call Chaining ====================

/**
 * Create a new API chain
 */
function createNewChain() {
    currentChain = {
        id: Date.now(),
        name: '',
        description: '',
        steps: [],
        variables: {}
    };
    chainStepCounter = 0;
    
    document.getElementById('chain-builder').classList.remove('hidden');
    document.getElementById('chain-name').value = '';
    document.getElementById('chain-description').value = '';
    document.getElementById('chain-steps').innerHTML = '';
    document.getElementById('chain-results').classList.add('hidden');
}

/**
 * Add a test to the current chain
 */
function addToChain(testIndex) {
    const test = generatedTests[testIndex];
    if (!test) return;

    if (!currentChain) {
        createNewChain();
    }

    addChainStep(test);
    switchTabProgrammatically('api-chains');
}

/**
 * Add a new step to the chain
 */
function addChainStep(testData = null) {
    const stepId = ++chainStepCounter;
    const step = testData || {
        method: 'GET',
        path: '/api/example',
        description: 'New API Step'
    };

    const stepHtml = `
        <div class="chain-step" id="chain-step-${stepId}">
            <div class="chain-step-header">
                <div class="chain-step-title">Step ${stepId}: ${step.method} ${step.path}</div>
                <div class="chain-step-actions">
                    <button class="btn-test" onclick="editChainStep(${stepId})" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-test" onclick="removeChainStep(${stepId})" title="Remove">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <div class="chain-step-details">
                <p><strong>Method:</strong> ${step.method}</p>
                <p><strong>Path:</strong> <code>${step.path}</code></p>
                <p><strong>Description:</strong> ${step.summary || step.description || 'No description'}</p>
                
                <div class="form-group">
                    <label>Variable Mappings (Response → Next Step)</label>
                    <div class="variable-mappings" id="mappings-${stepId}">
                        <button class="btn-test" onclick="addVariableMapping(${stepId})">
                            <i class="fas fa-plus"></i> Add Mapping
                        </button>
                    </div>
                </div>
                
                <div class="form-group">
                    <label>Step Parameters</label>
                    <textarea class="form-input" id="step-params-${stepId}" placeholder='{"param1": "value1"}'></textarea>
                </div>
            </div>
        </div>
    `;

    document.getElementById('chain-steps').insertAdjacentHTML('beforeend', stepHtml);

    // Store step data
    if (!currentChain.steps) currentChain.steps = [];
    currentChain.steps.push({
        id: stepId,
        ...step,
        mappings: [],
        parameters: {}
    });
}

/**
 * Add variable mapping between steps
 */
function addVariableMapping(stepId) {
    const mappingId = Date.now();
    const mappingHtml = `
        <div class="variable-mapping" id="mapping-${mappingId}">
            <div style="display: flex; gap: 0.5rem; align-items: center; margin-bottom: 0.5rem;">
                <input type="text" placeholder="Response path (e.g., data.id)" class="form-input" style="flex: 1;" id="source-${mappingId}">
                <span>→</span>
                <input type="text" placeholder="Next step param (e.g., userId)" class="form-input" style="flex: 1;" id="target-${mappingId}">
                <button class="btn-test" onclick="removeVariableMapping(${mappingId})" title="Remove">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <small>Map response field to parameter for next steps</small>
        </div>
    `;
    
    const mappingsContainer = document.getElementById(`mappings-${stepId}`);
    mappingsContainer.insertAdjacentHTML('beforeend', mappingHtml);
}

/**
 * Remove variable mapping
 */
function removeVariableMapping(mappingId) {
    document.getElementById(`mapping-${mappingId}`).remove();
}

/**
 * Edit a step in the current chain
 */
function editChainStep(stepId) {
    if (!currentChain) return;
    
    const stepElement = document.getElementById(`chain-step-${stepId}`);
    if (!stepElement) return;
    
    // For now, just show an alert with step details
    // This can be expanded to show an edit modal in the future
    const step = currentChain.steps.find(s => s.id === stepId);
    if (step) {
        alert(`Edit Step ${stepId}: ${step.method} ${step.path}\n\nThis feature can be enhanced with a modal dialog for editing step parameters, headers, and variable mappings.`);
    }
}

/**
 * Remove chain step
 */
function removeChainStep(stepId) {
    if (!confirm('Remove this step from the chain?')) return;
    
    document.getElementById(`chain-step-${stepId}`).remove();
    
    // Remove from current chain
    if (currentChain && currentChain.steps) {
        currentChain.steps = currentChain.steps.filter(step => step.id !== stepId);
    }
}

/**
 * Execute the entire chain
 */
async function executeChain() {
    if (!currentChain || !currentChain.steps || currentChain.steps.length === 0) {
        alert('Please add steps to the chain first');
        return;
    }

    const resultsContainer = document.getElementById('chain-results');
    const resultsContent = document.getElementById('chain-results-content');
    
    resultsContainer.classList.remove('hidden');
    resultsContent.innerHTML = '<div class="loading">Executing chain...</div>';

    const chainVariables = {};
    const results = [];

    try {
        for (let i = 0; i < currentChain.steps.length; i++) {
            const step = currentChain.steps[i];
            const stepResult = await executeChainStep(step, chainVariables, i + 1);
            results.push(stepResult);

            // Update chain variables with response data
            if (stepResult.success && stepResult.data) {
                chainVariables[`step${i + 1}`] = stepResult.data;
                
                // Process variable mappings
                step.mappings?.forEach(mapping => {
                    const sourceValue = getNestedValue(stepResult.data, mapping.source);
                    if (sourceValue !== undefined) {
                        chainVariables[mapping.target] = sourceValue;
                    }
                });
            }

            // Update UI with partial results
            updateChainResults(results);
        }

        alert('Chain execution completed!');
    } catch (error) {
        console.error('Chain execution error:', error);
        alert(`Chain execution failed: ${error.message}`);
    }
}

/**
 * Execute a single chain step
 */
async function executeChainStep(step, variables, stepNumber) {
    try {
        // Replace variables in path and parameters
        let path = step.path;
        let parameters = {};
        
        // Get parameters from UI
        const paramsInput = document.getElementById(`step-params-${step.id}`);
        if (paramsInput && paramsInput.value.trim()) {
            try {
                parameters = JSON.parse(paramsInput.value);
            } catch (e) {
                console.warn('Invalid JSON in step parameters:', e);
            }
        }

        // Replace variables in path
        Object.entries(variables).forEach(([key, value]) => {
            path = path.replace(new RegExp(`{${key}}`, 'g'), value);
            path = path.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value);
        });

        // Replace variables in parameters
        Object.entries(parameters).forEach(([key, value]) => {
            if (typeof value === 'string') {
                Object.entries(variables).forEach(([varKey, varValue]) => {
                    parameters[key] = value.replace(new RegExp(`\\$\\{${varKey}\\}`, 'g'), varValue);
                });
            }
        });

        const response = await fetch('/api/api-tests/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                method: step.method,
                path: path,
                parameters: parameters,
                headers: step.headers || {}
            })
        });

        const result = await response.json();
        return {
            step: stepNumber,
            method: step.method,
            path: path,
            success: result.success,
            status: result.status,
            data: result.data,
            error: result.error,
            time: result.time
        };
    } catch (error) {
        return {
            step: stepNumber,
            method: step.method,
            path: step.path,
            success: false,
            error: error.message
        };
    }
}

/**
 * Update chain results display
 */
function updateChainResults(results) {
    const resultsContent = document.getElementById('chain-results-content');
    
    resultsContent.innerHTML = results.map(result => `
        <div class="chain-result-item ${result.success ? 'result-success' : 'result-error'}">
            <strong>Step ${result.step}: ${result.method} ${result.path}</strong>
            <div>Status: ${result.status || 'N/A'} ${result.time ? `(${result.time}ms)` : ''}</div>
            ${result.success ? 
                `<details><summary>Response Data</summary><pre>${JSON.stringify(result.data, null, 2)}</pre></details>` : 
                `<div style="color: #dc3545;">Error: ${result.error}</div>`
            }
        </div>
    `).join('');
}

/**
 * Save current chain to database and localStorage
 */
async function saveChain() {
    if (!currentChain) {
        alert('No chain to save');
        return;
    }

    const name = document.getElementById('chain-name').value.trim();
    const description = document.getElementById('chain-description').value.trim();

    if (!name) {
        alert('Please enter a chain name');
        return;
    }

    currentChain.name = name;
    currentChain.description = description;
    currentChain.createdAt = new Date().toISOString();

    try {
        // Save to database first
        const chainData = {
            name: currentChain.name,
            description: currentChain.description,
            steps: JSON.stringify(currentChain.steps || []),
            variables: JSON.stringify(currentChain.variables || {})
        };
        
        const response = await fetch('/api/api-tests/chains', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(chainData)
        });
        
        if (!response.ok) {
            throw new Error('Failed to save chain to database');
        }
        
        const savedChain = await response.json();
        currentChain.id = savedChain.id;
        
    } catch (error) {
        console.error('Error saving chain to database:', error);
        alert('Warning: Chain saved locally but failed to save to database');
    }

    // Save to localStorage as backup
    savedChains.push({ ...currentChain });
    localStorage.setItem('apiChains', JSON.stringify(savedChains));

    displaySavedChains();
    alert('Chain saved successfully!');
}

/**
 * Load saved chains from localStorage
 */
function loadSavedChains() {
    try {
        const chains = localStorage.getItem('apiChains');
        if (chains) {
            savedChains = JSON.parse(chains);
            displaySavedChains();
        }
    } catch (error) {
        console.error('Error loading saved chains:', error);
    }
}

/**
 * Display saved chains
 */
function displaySavedChains() {
    const container = document.getElementById('saved-chains-list');
    
    if (!savedChains || savedChains.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-chain"></i>
                <p>No saved chains yet</p>
            </div>
        `;
        return;
    }

    container.innerHTML = savedChains.map(chain => `
        <div class="chain-item" style="border: 1px solid var(--gray-border); border-radius: 8px; padding: 1rem; margin-bottom: 1rem;">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.5rem;">
                <div>
                    <h4 style="margin: 0;">${chain.name}</h4>
                    <p style="margin: 0.25rem 0; color: var(--text-secondary);">${chain.description || 'No description'}</p>
                    <small style="color: var(--text-secondary);">${chain.steps.length} steps • Created ${new Date(chain.createdAt).toLocaleDateString()}</small>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                    <button class="btn-test" onclick="loadChain('${chain.id}')" title="Load">
                        <i class="fas fa-play"></i>
                    </button>
                    <button class="btn-test" onclick="deleteChain('${chain.id}')" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

/**
 * Load a saved chain
 */
function loadChain(chainId) {
    const chain = savedChains.find(c => c.id == chainId);
    if (!chain) return;

    currentChain = { ...chain };
    chainStepCounter = Math.max(...chain.steps.map(s => s.id)) || 0;

    document.getElementById('chain-builder').classList.remove('hidden');
    document.getElementById('chain-name').value = chain.name;
    document.getElementById('chain-description').value = chain.description;

    // Rebuild steps UI
    const stepsContainer = document.getElementById('chain-steps');
    stepsContainer.innerHTML = '';
    
    chain.steps.forEach(step => {
        addChainStep(step);
    });

    alert('Chain loaded successfully!');
}

/**
 * Delete a saved chain
 */
function deleteChain(chainId) {
    if (!confirm('Delete this chain permanently?')) return;

    savedChains = savedChains.filter(c => c.id != chainId);
    localStorage.setItem('apiChains', JSON.stringify(savedChains));
    displaySavedChains();
}

/**
 * Load sample chain for demonstration
 */
function loadSampleChain() {
    const sampleChain = {
        id: Date.now(),
        name: 'Sample Weather API Chain',
        description: 'Get weather for multiple cities sequentially',
        steps: [
            {
                id: 1,
                method: 'GET',
                path: '/weather?q=London&appid=demo',
                description: 'Get London weather',
                mappings: [],
                parameters: {}
            },
            {
                id: 2,
                method: 'GET', 
                path: '/weather?q=Paris&appid=demo',
                description: 'Get Paris weather',
                mappings: [],
                parameters: {}
            }
        ],
        variables: {}
    };

    currentChain = sampleChain;
    chainStepCounter = 2;

    document.getElementById('chain-builder').classList.remove('hidden');
    document.getElementById('chain-name').value = sampleChain.name;
    document.getElementById('chain-description').value = sampleChain.description;

    // Rebuild steps UI
    const stepsContainer = document.getElementById('chain-steps');
    stepsContainer.innerHTML = '';
    
    sampleChain.steps.forEach(step => {
        addChainStep(step);
    });

    alert('Sample chain loaded! You can modify and execute it.');
}

// ==================== Utility Functions ====================

/**
 * Get nested value from object using dot notation
 */
function getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current && current[key], obj);
}

/**
 * Copy endpoint to clipboard
 */
function copyEndpoint(method, path) {
    const text = `${method} ${path}`;
    navigator.clipboard.writeText(text).then(() => {
        alert('Endpoint copied to clipboard!');
    });
}

/**
 * Clear all Swagger data and reset state
 */
function clearSwaggerData() {
    if (!confirm('Clear all loaded tests and data?')) return;

    currentSwaggerSpec = null;
    currentSwaggerSpecRaw = false;
    generatedTests = [];
    
    // Clear UI
    document.getElementById('api-tests-list').classList.add('hidden');
    document.getElementById('api-tests-empty').classList.remove('hidden');
    document.getElementById('swagger-ui-container').style.display = 'none';
    document.getElementById('swagger-ui-empty').style.display = 'block';
    document.getElementById('tests-table-body').innerHTML = '';
    document.getElementById('swagger-url').value = '';
    document.getElementById('swagger-json').value = '';
    
    hideUrlInput();
    hideJsonInput();
    
    if (swaggerUi) {
        document.getElementById('swagger-ui').innerHTML = '';
    }
    
    // Stay on current tab
    // User can manually navigate as needed
}

// ==================== Uploaded Specs Management ====================

/**
 * Load uploaded specs from database first, then localStorage as fallback
 */
async function loadUploadedSpecs() {
    try {
        // Try to load from database first
        const response = await fetch('/api/specs');
        if (response.ok) {
            const dbSpecs = await response.json();
            // Convert database format to expected format
            uploadedSpecs = dbSpecs.map(spec => ({
                id: spec.id,
                name: spec.name,
                title: spec.title || spec.name,
                source: 'database',
                uploadedAt: spec.created,
                isRaw: spec.is_raw === 1,
                spec: spec.spec_data,
                status: spec.status || 'active',
                version: spec.version || 'Unknown',
                description: spec.description || '',
                openApiVersion: spec.openapi_version || 'Unknown',
                endpointCount: spec.endpoint_count || '?'
            }));
            return;
        }
    } catch (error) {
        console.error('Error loading specs from database:', error);
    }
    
    // Fallback to localStorage
    try {
        const specs = localStorage.getItem('uploadedSwaggerSpecs');
        if (specs) {
            uploadedSpecs = JSON.parse(specs);
        }
    } catch (error) {
        console.error('Error loading uploaded specs:', error);
        uploadedSpecs = [];
    }
}

/**
 * Save uploaded specs to database and localStorage as backup
 */
async function saveUploadedSpecs() {
    try {
        localStorage.setItem('uploadedSwaggerSpecs', JSON.stringify(uploadedSpecs));
    } catch (error) {
        console.error('Error saving uploaded specs to localStorage:', error);
    }
}

/**
 * Load existing generated tests from database
 */
async function loadExistingTests() {
    try {
        const response = await fetch('/api/api-tests/tests');
        if (response.ok) {
            const dbTests = await response.json();
            // Merge with any existing tests
            generatedTests = [...generatedTests, ...dbTests];
            console.log(`Loaded ${dbTests.length} existing tests from database`);
        }
    } catch (error) {
        console.error('Error loading existing tests:', error);
    }
}

/**
 * Load existing test chains from database
 */
async function loadExistingChains() {
    try {
        const response = await fetch('/api/api-tests/chains');
        if (response.ok) {
            const dbChains = await response.json();
            // Convert database format to expected format
            const convertedChains = dbChains.map(chain => ({
                id: chain.id,
                name: chain.name,
                description: chain.description,
                steps: JSON.parse(chain.steps || '[]'),
                variables: JSON.parse(chain.variables || '{}'),
                createdAt: chain.created_at,
                updatedAt: chain.updated_at
            }));
            
            savedChains = [...savedChains, ...convertedChains];
            console.log(`Loaded ${dbChains.length} existing chains from database`);
        }
    } catch (error) {
        console.error('Error loading existing chains:', error);
    }
}

/**
 * Add a new spec to the uploaded specs list and save to database
 */
async function addUploadedSpec(name, spec, isRaw, source = 'file') {
    let specInfo = {
        name: name,
        source: source,
        uploadedAt: new Date().toISOString(),
        isRaw: isRaw,
        spec: spec,
        status: 'active'
    };

    // Extract metadata from spec
    try {
        if (!isRaw && spec) {
            specInfo.title = spec.info?.title || name;
            specInfo.version = spec.info?.version || 'Unknown';
            specInfo.description = spec.info?.description || '';
            specInfo.openApiVersion = spec.openapi || spec.swagger || 'Unknown';
            
            // Count endpoints
            const paths = spec.paths || {};
            let endpointCount = 0;
            Object.keys(paths).forEach(path => {
                const methods = paths[path];
                endpointCount += Object.keys(methods).filter(key => 
                    ['get', 'post', 'put', 'delete', 'patch', 'options', 'head'].includes(key.toLowerCase())
                ).length;
            });
            specInfo.endpointCount = endpointCount;
        } else {
            specInfo.title = name;
            specInfo.version = 'Unknown';
            specInfo.description = 'Raw YAML/JSON content';
            specInfo.openApiVersion = 'Unknown';
            specInfo.endpointCount = '?';
        }
    } catch (error) {
        console.error('Error extracting spec metadata:', error);
        specInfo.title = name;
        specInfo.version = 'Error';
        specInfo.endpointCount = '?';
        specInfo.status = 'error';
    }

    try {
        // Save to database first
        const dbSpec = {
            name: specInfo.name,
            content: typeof spec === 'string' ? spec : JSON.stringify(spec),
            type: isRaw ? 'yaml' : 'json',
            description: specInfo.description,
            version: specInfo.version
        };
        
        const response = await fetch('/api/specs', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(dbSpec)
        });
        
        if (!response.ok) {
            throw new Error('Failed to save spec to database');
        }
        
        const savedSpec = await response.json();
        specInfo.id = savedSpec.id;
        
    } catch (error) {
        console.error('Error saving spec to database:', error);
        // Fallback to local ID
        specInfo.id = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    uploadedSpecs.unshift(specInfo); // Add to beginning of array
    await saveUploadedSpecs();
    currentSpecId = specInfo.id;
    
    return specInfo.id;
}

/**
 * Display uploaded specs in the table
 */
function displayUploadedSpecs() {
    const listContainer = document.getElementById('specs-list');
    const emptyState = document.getElementById('specs-empty');
    const tbody = document.getElementById('specs-table-body');

    if (!uploadedSpecs || uploadedSpecs.length === 0) {
        listContainer.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    listContainer.classList.remove('hidden');

    tbody.innerHTML = uploadedSpecs.map((spec, index) => {
        const isActive = spec.id === currentSpecId;
        const uploadedDate = new Date(spec.uploadedAt).toLocaleDateString();
        const uploadedTime = new Date(spec.uploadedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        return `
            <tr ${isActive ? 'style="background-color: rgba(255, 20, 147, 0.05);"' : ''}>
                <td>${index + 1}</td>
                <td>
                    <div class="spec-name">${spec.title || spec.name}</div>
                    <small class="spec-date">${spec.description || 'No description'}</small>
                </td>
                <td>
                    <span class="spec-version">${spec.openApiVersion}</span>
                </td>
                <td class="spec-version">${spec.version}</td>
                <td class="spec-endpoints-count">${spec.endpointCount}</td>
                <td class="spec-date">
                    ${uploadedDate}<br>
                    <small>${uploadedTime}</small>
                </td>
                <td>
                    <span class="spec-status status-${spec.status}">
                        ${isActive ? 'Active' : spec.status}
                    </span>
                </td>
                <td class="test-actions">
                    <button class="btn-test btn-primary" onclick="generateTestsForSpec('${spec.id}')" title="Generate Tests">
                        <i class="fas fa-magic"></i> Generate
                    </button>
                    ${!isActive ? `<button class="btn-test" onclick="loadSpec('${spec.id}')" title="Load">
                        <i class="fas fa-play"></i> Load
                    </button>` : ''}
                    <button class="btn-test" onclick="viewSpecDetails('${spec.id}')" title="Details">
                        <i class="fas fa-info"></i> Info
                    </button>
                    <button class="btn-test" onclick="deleteSpec('${spec.id}')" title="Delete">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * Generate tests for a specific spec
 */
async function generateTestsForSpec(specId) {
    const spec = uploadedSpecs.find(s => s.id === specId);
    if (!spec) {
        alert('Specification not found');
        return;
    }
    
    // Set as current spec first
    currentSwaggerSpec = spec.spec;
    currentSwaggerSpecRaw = spec.isRaw;
    currentSpecId = specId;
    
    try {
        const requestBody = {
            swaggerSpecId: specId
        };
        
        if (spec.isRaw) {
            requestBody.swaggerYaml = spec.spec;
        } else {
            requestBody.swaggerJson = typeof spec.spec === 'string' ? JSON.parse(spec.spec) : spec.spec;
        }

        const response = await fetch('/api/generate-api-tests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();
        generatedTests = result.tests || [];
        
        displayApiTests();
        switchTabProgrammatically('api-tests');
        
        alert(`Generated ${generatedTests.length} comprehensive API tests from "${spec.title || spec.name}"!`);
    } catch (error) {
        console.error('Error generating tests for spec:', error);
        alert(`Failed to generate tests for "${spec.title || spec.name}": ${error.message}`);
    }
}

/**
 * Load a specific spec by ID
 */
function loadSpec(specId) {
    const spec = uploadedSpecs.find(s => s.id === specId);
    if (!spec) {
        alert('Specification not found');
        return;
    }

    currentSwaggerSpec = spec.spec;
    currentSwaggerSpecRaw = spec.isRaw;
    currentSpecId = specId;
    
    // Update all specs status
    uploadedSpecs.forEach(s => s.status = s.id === specId ? 'active' : 'inactive');
    saveUploadedSpecs();
    
    // Refresh the display
    displayUploadedSpecs();
    
    alert(`Loaded specification: ${spec.title || spec.name}`);
    
    // Auto-switch to Swagger UI when loading a spec from the table
    switchTabProgrammatically('swagger-ui');
}

/**
 * View spec details in a modal or alert
 */
function viewSpecDetails(specId) {
    const spec = uploadedSpecs.find(s => s.id === specId);
    if (!spec) return;

    const details = `
Specification Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Name: ${spec.title || spec.name}
Version: ${spec.version}
OpenAPI Version: ${spec.openApiVersion}
Endpoints: ${spec.endpointCount}
Source: ${spec.source}
Uploaded: ${new Date(spec.uploadedAt).toLocaleString()}
Status: ${spec.status}

Description: ${spec.description || 'No description available'}
    `.trim();

    alert(details);
}

/**
 * Delete a spec
 */
function deleteSpec(specId) {
    const spec = uploadedSpecs.find(s => s.id === specId);
    if (!spec) return;

    if (!confirm(`Delete specification "${spec.title || spec.name}"?`)) return;

    // If deleting the currently active spec, clear current data
    if (specId === currentSpecId) {
        clearSwaggerData();
    }

    uploadedSpecs = uploadedSpecs.filter(s => s.id !== specId);
    saveUploadedSpecs();
    displayUploadedSpecs();
}

/**
 * Clear all uploaded specs
 */
function clearAllSpecs() {
    if (uploadedSpecs.length === 0) {
        alert('No specifications to clear');
        return;
    }

    if (!confirm(`Delete all ${uploadedSpecs.length} uploaded specifications?`)) return;

    uploadedSpecs = [];
    currentSpecId = null;
    saveUploadedSpecs();
    clearSwaggerData();
    displayUploadedSpecs();
}

/**
 * Refresh specs list
 */
function refreshSpecsList() {
    loadUploadedSpecs();
    displayUploadedSpecs();
}

// ==================== Test Execution (Existing Functions) ====================

/**
 * Open test execution modal
 */
function openTestModal(testIndex) {
    const test = generatedTests[testIndex];
    if (!test) return;

    const modal = document.getElementById('test-data-modal');
    const endpoint = document.getElementById('modal-endpoint');
    const body = document.getElementById('modal-body');

    endpoint.textContent = `${test.method} ${test.path}`;

    let formHtml = `
        <div class="form-group">
            <label>Method</label>
            <p>${test.method}</p>
        </div>
        <div class="form-group">
            <label>Path</label>
            <p class="endpoint-path">${test.path}</p>
        </div>
        <div class="form-group">
            <label>Description</label>
            <p>${test.summary || test.description || '--'}</p>
        </div>
    `;

    if (test.parameters && test.parameters.length > 0) {
        formHtml += '<h4 style="margin-top: 1.5rem; margin-bottom: 1rem;">Parameters</h4>';
        formHtml += test.parameters.map(param => `
            <div class="form-group">
                <label for="param-${param.name}">${param.name}</label>
                <input type="text" id="param-${param.name}" class="form-input" 
                    placeholder="${param.description || 'Enter value'}"
                    data-required="${param.required}">
                <small>${param.description || ''} ${param.required ? '(Required)' : '(Optional)'}</small>
            </div>
        `).join('');
    }

    if (test.requestBody) {
        formHtml += `
            <div class="form-group">
                <label for="request-body">Request Body (JSON)</label>
                <textarea id="request-body" class="form-input json-textarea" 
                    placeholder='{"key": "value"}'></textarea>
            </div>
        `;
    }

    if (test.headers && Object.keys(test.headers).length > 0) {
        formHtml += '<h4 style="margin-top: 1.5rem; margin-bottom: 1rem;">Headers</h4>';
        formHtml += Object.entries(test.headers).map(([key, value]) => `
            <div class="form-group">
                <label>${key}</label>
                <p>${value}</p>
            </div>
        `).join('');
    }

    formHtml += `
        <div style="margin-top: 2rem; display: flex; gap: 1rem;">
            <button class="btn btn-primary" onclick="executeTest(${testIndex})" style="flex: 1;">
                <i class="fas fa-play"></i> Execute Test
            </button>
            <button class="btn btn-secondary" onclick="closeTestModal()" style="flex: 1;">
                Cancel
            </button>
        </div>
        <div id="test-output"></div>
    `;

    body.innerHTML = formHtml;
    modal.classList.add('show');
}

/**
 * Execute API test
 */
async function executeTest(testIndex) {
    const test = generatedTests[testIndex];
    if (!test) return;

    const params = {};
    if (test.parameters) {
        test.parameters.forEach(param => {
            const value = document.getElementById(`param-${param.name}`)?.value;
            if (value) params[param.name] = value;
        });
    }

    let body = null;
    const bodyInput = document.getElementById('request-body');
    if (bodyInput?.value) {
        try {
            body = JSON.parse(bodyInput.value);
        } catch {
            alert('Invalid JSON in request body');
            return;
        }
    }

    try {
        const response = await fetch('/api/api-tests/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                method: test.method,
                path: test.path,
                parameters: params,
                body: body,
                headers: test.headers || {}
            })
        });

        const result = await response.json();
        displayTestResult(result);
    } catch (error) {
        console.error('Error executing test:', error);
        displayTestResult({
            success: false,
            error: error.message
        });
    }
}

/**
 * Display test execution result
 */
function displayTestResult(result) {
    const output = document.getElementById('test-output');
    
    // Determine test execution status vs HTTP status
    const testExecuted = result.success;
    const httpStatus = result.status || result.statusCode;
    const isHttpSuccess = httpStatus >= 200 && httpStatus < 300;
    const isHttpClientError = httpStatus >= 400 && httpStatus < 500;
    const isHttpServerError = httpStatus >= 500;
    
    let statusClass, statusIcon, statusText;
    if (!testExecuted) {
        statusClass = 'error';
        statusIcon = '✗';
        statusText = 'Test Execution Failed';
    } else if (isHttpSuccess) {
        statusClass = 'success';
        statusIcon = '✓';
        statusText = 'Test Passed';
    } else if (isHttpClientError) {
        statusClass = 'warning';
        statusIcon = '⚠';
        statusText = 'Test Executed (Client Error)';
    } else if (isHttpServerError) {
        statusClass = 'error';
        statusIcon = '⚠';
        statusText = 'Test Executed (Server Error)';
    } else {
        statusClass = testExecuted ? 'success' : 'error';
        statusIcon = testExecuted ? '✓' : '✗';
        statusText = testExecuted ? 'Test Executed' : 'Test Failed';
    }
    
    let html = `
        <div class="test-result ${statusClass}">
            <div class="test-result-header">
                <strong>${statusIcon} ${statusText}</strong>
                ${result.time ? `<span class="test-time">${result.time}ms</span>` : ''}
            </div>
            <div class="test-result-details">
                <strong>HTTP Status:</strong> <span class="status-code status-${Math.floor(httpStatus / 100)}xx">${httpStatus}</span>
                ${result.error ? `<br><strong>Error:</strong> ${result.error}` : ''}
            </div>
            <div class="test-result-response">
                <strong>Response:</strong>
                <pre>${JSON.stringify(result.data || result.error || result, null, 2)}</pre>
            </div>
        </div>
    `;
    
    output.innerHTML = html;
}

/**
 * Close test modal
 */
function closeTestModal() {
    const modal = document.getElementById('test-data-modal');
    modal.classList.remove('show');
}