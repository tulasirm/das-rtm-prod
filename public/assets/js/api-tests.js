/**
 * API Tests Management
 * Handles Swagger/OpenAPI upload, test generation, and execution
 */

let currentSwaggerSpec = null;
let currentSwaggerSpecRaw = false; // Flag for YAML/raw string specs
let generatedTests = [];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('API Tests page loaded');
});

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
            
            try {
                spec = JSON.parse(content);
                isRaw = false;
            } catch {
                // If JSON parsing fails, treat as YAML/raw
                spec = content;
                isRaw = true;
            }

            currentSwaggerSpec = spec;
            currentSwaggerSpecRaw = isRaw;
            document.getElementById('generate-btn').disabled = false;
            alert(`Swagger file loaded successfully! (${file.name})`);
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
    document.getElementById('url-input-form').style.display = 'block';
    document.getElementById('json-input-form').style.display = 'none';
}

/**
 * Hide URL input form
 */
function hideUrlInput() {
    document.getElementById('url-input-form').style.display = 'none';
    document.getElementById('swagger-url').value = '';
}

/**
 * Show JSON input form
 */
function showJsonInput() {
    document.getElementById('json-input-form').style.display = 'block';
    document.getElementById('url-input-form').style.display = 'none';
}

/**
 * Hide JSON input form
 */
function hideJsonInput() {
    document.getElementById('json-input-form').style.display = 'none';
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

        if (response.ok) {
            const data = await response.json();
            currentSwaggerSpec = data;
            document.getElementById('generate-btn').disabled = false;
            hideUrlInput();
            alert('Swagger specification loaded successfully!');
        } else {
            alert('Failed to load Swagger from URL. Check the URL and try again.');
        }
    } catch (error) {
        console.error('Error loading Swagger:', error);
        alert('Error loading Swagger specification');
    }
}

/**
 * Load Swagger from JSON or YAML paste
 */
function loadSwaggerFromJson() {
    const jsonContent = document.getElementById('swagger-json').value.trim();
    
    if (!jsonContent) {
        alert('Please paste OpenAPI specification (JSON or YAML)');
        return;
    }

    try {
        const spec = JSON.parse(jsonContent);
        currentSwaggerSpec = spec;
        currentSwaggerSpecRaw = false;
        document.getElementById('generate-btn').disabled = false;
        hideJsonInput();
        alert('Swagger specification loaded successfully!');
    } catch (jsonError) {
        // If JSON fails, assume it's YAML and send raw to backend
        currentSwaggerSpec = jsonContent;
        currentSwaggerSpecRaw = true;
        document.getElementById('generate-btn').disabled = false;
        hideJsonInput();
        alert('Swagger specification loaded successfully!');
    }
}

/**
 * Generate API tests from loaded Swagger spec
 */
async function generateApiTests() {
    if (!currentSwaggerSpec) {
        alert('Please load a Swagger specification first');
        return;
    }

    try {
        const payload = currentSwaggerSpecRaw 
            ? { swaggerYaml: currentSwaggerSpec }
            : { swaggerJson: currentSwaggerSpec };
            
        console.log('Sending payload:', { isRaw: currentSwaggerSpecRaw, hasSpec: !!currentSwaggerSpec });
        
        const response = await fetch('/api/api-tests/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        console.log('Response status:', response.status);
        const data = await response.json();
        console.log('Response data:', data);

        if (response.ok) {
            generatedTests = data.tests || [];
            
            if (generatedTests.length === 0) {
                alert('No API endpoints found in the specification');
                return;
            }

            displayApiTests(generatedTests);
            document.getElementById('empty-state').style.display = 'none';
            document.getElementById('api-tests-list').style.display = 'block';
        } else {
            const errorMsg = data.error || 'Unknown error';
            console.error('Generation failed:', errorMsg);
            alert(`Failed to generate tests: ${errorMsg}`);
        }
    } catch (error) {
        console.error('Error generating tests:', error);
        alert(`Error generating API tests: ${error.message}`);
    }
}

/**
 * Display generated API tests in table
 */
function displayApiTests(tests) {
    const tbody = document.getElementById('tests-table-body');
    const countEl = document.getElementById('tests-count');

    countEl.textContent = tests.length;

    if (!tests || tests.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No API endpoints found</td></tr>';
        return;
    }

    tbody.innerHTML = tests.map((test, index) => `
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
                <button class="btn-test" onclick="copyEndpoint('${test.method}', '${test.path}')" title="Copy">
                    <i class="fas fa-copy"></i> Copy
                </button>
            </td>
        </tr>
    `).join('');
}

// ==================== Test Execution ====================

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
                <textarea id="request-body" class="form-input" 
                    placeholder='{"key": "value"}' 
                    style="min-height: 150px; font-family: monospace; font-size: 0.85rem;"></textarea>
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
    
    let html = `
        <div class="test-result ${result.success ? 'success' : 'error'}">
            <strong>${result.success ? '✓ Success' : '✗ Error'}</strong><br>
            <strong>Status:</strong> ${result.status || result.statusCode || 'N/A'}<br>
            <strong>Response:</strong><br>
            <pre>${JSON.stringify(result.data || result.error || result, null, 2)}</pre>
    `;

    if (result.time) {
        html += `<strong>Response Time:</strong> ${result.time}ms`;
    }

    html += '</div>';
    output.innerHTML = html;
}

/**
 * Close test modal
 */
function closeTestModal() {
    const modal = document.getElementById('test-data-modal');
    modal.classList.remove('show');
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
 * Clear Swagger data
 */
function clearSwaggerData() {
    if (!confirm('Clear all loaded tests and data?')) return;

    currentSwaggerSpec = null;
    generatedTests = [];
    document.getElementById('generate-btn').disabled = true;
    document.getElementById('api-tests-list').style.display = 'none';
    document.getElementById('empty-state').style.display = 'block';
    document.getElementById('tests-table-body').innerHTML = '';
    document.getElementById('swagger-url').value = '';
    document.getElementById('swagger-json').value = '';
    hideUrlInput();
    hideJsonInput();
}
