/**
 * Reports Page Functionality
 * Manages test run reports with filtering, pagination, and detailed views
 */

class ReportsManager {
    constructor() {
        this.currentPage = 1;
        this.pageSize = 10;
        this.currentFilters = {};
        this.reports = [];
        this.pagination = {};
        this.summary = {};
        
        this.init();
    }

    async init() {
        await this.loadTestSuites();
        await this.loadReports();
        this.setupEventListeners();
        this.setDefaultDateRange();
    }

    setupEventListeners() {
        // Filter change listeners
        const filters = ['suite-filter', 'status-filter', 'start-date', 'end-date'];
        filters.forEach(filterId => {
            const element = document.getElementById(filterId);
            if (element) {
                element.addEventListener('change', () => {
                    this.currentPage = 1; // Reset to first page when filters change
                    this.loadReports();
                });
            }
        });
    }

    setDefaultDateRange() {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 30); // Last 30 days

        document.getElementById('start-date').value = startDate.toISOString().split('T')[0];
        document.getElementById('end-date').value = endDate.toISOString().split('T')[0];
    }

    async loadTestSuites() {
        try {
            const response = await fetch('/api/test-suites');
            if (response.ok) {
                const suites = await response.json();
                this.populateSuiteFilter(suites);
            }
        } catch (error) {
            console.error('Error loading test suites:', error);
        }
    }

    populateSuiteFilter(suites) {
        const suiteFilter = document.getElementById('suite-filter');
        if (suiteFilter) {
            // Clear existing options except the first one
            while (suiteFilter.children.length > 1) {
                suiteFilter.removeChild(suiteFilter.lastChild);
            }

            suites.forEach(suite => {
                const option = document.createElement('option');
                option.value = suite.id;
                option.textContent = suite.name;
                suiteFilter.appendChild(option);
            });
        }
    }

    getFilters() {
        return {
            suiteId: document.getElementById('suite-filter')?.value || '',
            status: document.getElementById('status-filter')?.value || 'all',
            startDate: document.getElementById('start-date')?.value || '',
            endDate: document.getElementById('end-date')?.value || '',
            page: this.currentPage,
            limit: this.pageSize
        };
    }

    async loadReports() {
        this.showLoadingState(true);
        
        try {
            const filters = this.getFilters();
            const queryParams = new URLSearchParams();
            
            Object.keys(filters).forEach(key => {
                if (filters[key]) {
                    queryParams.append(key, filters[key]);
                }
            });

            const response = await fetch(`/api/reports?${queryParams.toString()}`);
            if (response.ok) {
                const data = await response.json();
                this.reports = data.results;
                this.pagination = data.pagination;
                this.summary = data.summary;
                
                this.updateSummaryStats();
                this.renderReports();
                this.renderPagination();
            } else {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            console.error('Error loading reports:', error);
            this.showError('Failed to load reports: ' + error.message);
        } finally {
            this.showLoadingState(false);
        }
    }

    showLoadingState(show) {
        const loadingState = document.getElementById('loading-state');
        const reportsContainer = document.getElementById('reports-container');
        
        if (loadingState) {
            loadingState.style.display = show ? 'flex' : 'none';
        }
        if (reportsContainer && show) {
            reportsContainer.innerHTML = '';
        }
    }

    updateSummaryStats() {
        document.getElementById('total-runs').textContent = this.summary.total || 0;
        document.getElementById('passed-runs').textContent = this.summary.passed || 0;
        document.getElementById('failed-runs').textContent = this.summary.failed || 0;
        
        const successRate = this.summary.total > 0 
            ? Math.round((this.summary.passed / this.summary.total) * 100)
            : 0;
        document.getElementById('success-rate').textContent = `${successRate}%`;
    }

    renderReports() {
        const container = document.getElementById('reports-container');
        if (!container) return;

        if (this.reports.length === 0) {
            container.innerHTML = `
                <div class="g-card g-p-xl g-text-center">
                    <i class="fas fa-inbox fa-3x g-mb-m" style="color: var(--g-color-typo-secondary);"></i>
                    <h3 class="g-font-title-3 g-mb-s">No Reports Found</h3>
                    <p class="g-color-typo-secondary">No test runs match the selected filters.</p>
                </div>
            `;
            return;
        }

        const tableHtml = this.renderReportsTable();
        container.innerHTML = tableHtml;
    }

    renderReportsTable() {
        const rowsHtml = this.reports.map(report => {
            const statusClass = report.passed ? 'passed' : 'failed';
            const statusBadge = report.passed
                ? `<span class="status-badge status-passed"><i class="fas fa-check-circle"></i> Passed</span>`
                : `<span class="status-badge status-failed"><i class="fas fa-times-circle"></i> Failed</span>`;

            const duration = this.formatDuration(report.duration);
            const timestamp = this.formatTimestamp(report.timestamp);

            // Get first error for failure reason
            const failureReason = !report.passed && report.errorSummary && report.errorSummary.length > 0
                ? this.truncateText(report.errorSummary[0].error.message || report.errorSummary[0].error || 'Unknown error', 80)
                : '-';

            // Get scenario and step metrics
            const totalScenarios = report.totalScenarios || 0;
            const passedScenarios = report.passedScenarios || 0;
            const failedScenarios = report.failedScenarios || 0;
            const totalSteps = report.totalSteps || 0;
            const passedSteps = report.passedSteps || 0;
            const failedSteps = report.failedSteps || 0;
            
            const scenarioSuccessRate = totalScenarios > 0 ? Math.round((passedScenarios / totalScenarios) * 100) : 0;
            const stepSuccessRate = totalSteps > 0 ? Math.round((passedSteps / totalSteps) * 100) : 0;

            return `
                <tr class="report-row ${statusClass}">
                    <td>
                        <div class="suite-info">
                            <strong>${report.suiteName || 'Unknown Suite'}</strong>
                            <div class="run-id">${report.id}</div>
                            <div class="execution-mode">
                                <i class="fas ${report.executionMode === 'headful' ? 'fa-desktop' : 'fa-window-minimize'}"></i>
                                ${report.executionMode || 'headless'}
                            </div>
                        </div>
                    </td>
                    <td class="text-center">${statusBadge}</td>
                    <td class="text-center">${timestamp}</td>
                    <td class="text-center">${duration}</td>
                    <td class="text-center">
                        <div class="test-counts">
                            <strong>${passedScenarios}/${totalSteps}</strong>
                        </div>
                    </td>
                    <td class="text-center">
                        <div class="count-passed-breakdown">
                            <strong>${passedScenarios}</strong><br>
                            <small>${passedSteps}</small>
                        </div>
                    </td>
                    <td class="text-center">
                        <div class="count-failed-breakdown">
                            <strong>${failedScenarios}</strong><br>
                            <small>${failedSteps}</small>
                        </div>
                    </td>
                    <td class="text-center">
                        <div class="success-rate-cell">
                            <div class="progress-bar" title="Scenario Success Rate">
                                <div class="progress-fill ${statusClass}" style="width: ${scenarioSuccessRate}%"></div>
                            </div>
                            <div class="rate-breakdown">
                                <div class="rate-text">${scenarioSuccessRate}%</div>
                                <small>${stepSuccessRate}% steps</small>
                            </div>
                        </div>
                    </td>
                    <td class="failure-reason-cell">
                        ${!report.passed ? `<div class="failure-reason">${failureReason}</div>` : '-'}
                    </td>
                    <td class="text-center">
                        <div class="action-buttons">
                            <button class="btn-icon btn-view" onclick="showReportDetails('${report.id}')" title="View Details">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="btn-icon btn-delete" onclick="deleteReport('${report.id}')" title="Delete Report">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="reports-table-container" style="max-height: 600px; overflow-y: auto; border: 1px solid var(--g-color-border-default); border-radius: 8px;">
                <table class="reports-table">
                    <thead style="position: sticky; top: 0; background: var(--g-color-base-background); z-index: 10; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                        <tr>
                            <th>Test Suite</th>
                            <th class="text-center">Status</th>
                            <th class="text-center">Timestamp</th>
                            <th class="text-center">Duration</th>
                            <th class="text-center">Scenarios/Steps</th>
                            <th class="text-center">Passed</th>
                            <th class="text-center">Failed</th>
                            <th class="text-center">Success Rate</th>
                            <th>Failure Reason</th>
                            <th class="text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>
        `;
    }

    renderPagination() {
        const container = document.getElementById('pagination-container');
        if (!container || !this.pagination) return;

        if (this.pagination.pages <= 1) {
            container.innerHTML = '';
            return;
        }

        const currentPage = this.pagination.page;
        const totalPages = this.pagination.pages;
        const hasPrev = this.pagination.hasPrev;
        const hasNext = this.pagination.hasNext;

        let paginationHtml = `
            <button class="g-button g-button--action" 
                    onclick="reportsManager.changePage(${currentPage - 1})" 
                    ${!hasPrev ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i> Previous
            </button>
            
            <div class="page-info">
                Page ${currentPage} of ${totalPages} 
                (${this.pagination.total} total results)
            </div>
            
            <button class="g-button g-button--action" 
                    onclick="reportsManager.changePage(${currentPage + 1})" 
                    ${!hasNext ? 'disabled' : ''}>
                Next <i class="fas fa-chevron-right"></i>
            </button>
        `;

        container.innerHTML = paginationHtml;
    }

    async changePage(page) {
        if (page < 1 || page > this.pagination.pages) return;
        
        this.currentPage = page;
        await this.loadReports();
        
        // Scroll to top of reports
        document.querySelector('.reports-section').scrollIntoView({ behavior: 'smooth' });
    }

    async applyFilters() {
        this.currentPage = 1; // Reset to first page when filters change
        await this.loadReports();
    }

    async deleteReport(runId) {
        try {
            const response = await fetch(`/api/reports/${runId}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                // Reload reports after successful deletion
                await this.loadReports();
                this.showSuccess('Report deleted successfully');
            } else {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            console.error('Error deleting report:', error);
            this.showError('Failed to delete report: ' + error.message);
        }
    }

    async showReportDetails(runId) {
        try {
            const response = await fetch(`/api/reports/${runId}`);
            if (response.ok) {
                const report = await response.json();
                this.renderDetailedView(report);
                document.getElementById('detailed-view').style.display = 'block';
                document.body.style.overflow = 'hidden';
            } else {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            console.error('Error loading report details:', error);
            this.showError('Failed to load report details: ' + error.message);
        }
    }

    renderDetailedView(report) {
        const title = document.getElementById('detailed-title');
        const body = document.getElementById('detailed-body');

        if (title) {
            title.textContent = `${report.suiteName || 'Unknown Suite'} - Run Details`;
        }

        if (!body) return;

        const duration = this.formatDuration(report.duration);
        const timestamp = this.formatTimestamp(report.timestamp);

        // Render scenarios table
        const scenariosHtml = this.renderScenariosTable(report.scenarios || []);

        body.innerHTML = `
            <div class="g-mb-l">
                <h4 class="g-font-title-4 g-mb-m">Run Summary</h4>
                <div class="g-flex g-gap-l g-flex-wrap g-mb-m">
                    <span><strong>Status:</strong>
                        <span class="report-status status-${report.passed ? 'passed' : 'failed'}">
                            ${report.passed ? 'Passed' : 'Failed'}
                        </span>
                    </span>
                    <span><strong>Started:</strong> ${timestamp}</span>
                    <span><strong>Duration:</strong> ${duration}</span>
                    <span><strong>Scenarios:</strong> ${report.totalScenarios || 0} (${report.passedScenarios || 0} passed, ${report.failedScenarios || 0} failed)</span>
                    <span><strong>Total Steps:</strong> ${report.totalSteps || 0} (${report.passedSteps || 0} passed, ${report.failedSteps || 0} failed)</span>
                </div>
                <div class="g-mb-m">
                    <strong>Run ID:</strong> <code>${report.id}</code>
                </div>
                ${!report.passed && (report.failedSteps > 0 || report.failedScenarios > 0) ? `
                    <div class="error-summary" style="background: #fff5f5; border: 1px solid #fecaca; border-radius: 6px; padding: 12px; margin-bottom: 16px;">
                        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                            <i class="fas fa-exclamation-triangle" style="color: #dc2626;"></i>
                            <strong style="color: #dc2626;">Test Run Failed</strong>
                        </div>
                        <p style="margin: 0; color: #7f1d1d;">
                            This test run failed because ${report.failedScenarios || 0} scenario(s) and ${report.failedSteps || 0} step(s) did not pass. 
                            All scenarios and steps must pass for a test run to be considered successful.
                        </p>
                    </div>
                ` : ''}
            </div>

            <div>
                <h4 class="g-font-title-4 g-mb-m">Scenarios (${report.totalScenarios || 0})</h4>
                ${scenariosHtml}
            </div>
        `;
    }

    renderScenariosTable(scenarios) {
        if (!scenarios || scenarios.length === 0) {
            return '<p class="g-color-typo-secondary">No scenarios found.</p>';
        }

        const rowsHtml = scenarios.map((scenario, index) => {
            const statusClass = scenario.passed ? 'passed' : 'failed';
            const statusIcon = scenario.passed ? 'fa-check-circle' : 'fa-times-circle';
            const statusColor = scenario.passed ? 'var(--g-color-semantic-positive)' : 'var(--g-color-semantic-negative)';
            const duration = this.formatDuration(scenario.duration);

            // Check if any failed steps have screenshots
            const hasScreenshots = scenario.steps && scenario.steps.some(step => 
                step.status === 'failed' && step.screenshot
            );

            return `
                <tr class="scenario-row ${statusClass}">
                    <td style="text-align: center;">${index + 1}</td>
                    <td>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <i class="fas ${statusIcon}" style="color: ${statusColor};"></i>
                            <strong>${scenario.name || 'Unnamed Scenario'}</strong>
                            ${hasScreenshots ? '<i class="fas fa-camera" style="color: #ff6b35; margin-left: 8px;" title="Screenshots available"></i>' : ''}
                        </div>
                    </td>
                    <td style="text-align: center;">
                        <span class="report-status status-${statusClass}">
                            ${scenario.status ? scenario.status.toUpperCase() : (scenario.passed ? 'PASSED' : 'FAILED')}
                        </span>
                    </td>
                    <td style="text-align: center;">${scenario.stepCount || 0}</td>
                    <td style="text-align: center;">
                        <span style="color: var(--g-color-semantic-positive); font-weight: 600;">${scenario.passedSteps || 0}</span>
                    </td>
                    <td style="text-align: center;">
                        <span style="color: var(--g-color-semantic-negative); font-weight: 600;">${scenario.failedSteps || 0}</span>
                    </td>
                    <td style="text-align: center;">${duration}</td>
                    <td style="text-align: center;">
                        ${scenario.status !== 'passed' && scenario.failedSteps > 0 
                            ? `<button class="g-button g-button--sm g-button--action" onclick="showScenarioSteps('${scenario.id}', ${JSON.stringify(scenario.steps).replace(/"/g, '&quot;')})">
                                <i class="fas fa-list"></i> View Steps
                               </button>` 
                            : '-'}
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div style="max-height: 400px; overflow-y: auto; border: 1px solid var(--g-color-border-default); border-radius: 8px;">
                <table class="g-table" style="width: 100%; border-collapse: collapse;">
                    <thead style="position: sticky; top: 0; background: var(--g-color-base-secondary); z-index: 10; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                        <tr>
                            <th style="padding: 12px; text-align: center; border-bottom: 2px solid var(--g-color-border-default);">#</th>
                            <th style="padding: 12px; text-align: left; border-bottom: 2px solid var(--g-color-border-default);">Scenario Name</th>
                            <th style="padding: 12px; text-align: center; border-bottom: 2px solid var(--g-color-border-default);">Status</th>
                            <th style="padding: 12px; text-align: center; border-bottom: 2px solid var(--g-color-border-default);">Total Steps</th>
                            <th style="padding: 12px; text-align: center; border-bottom: 2px solid var(--g-color-border-default);">Passed</th>
                            <th style="padding: 12px; text-align: center; border-bottom: 2px solid var(--g-color-border-default);">Failed</th>
                            <th style="padding: 12px; text-align: center; border-bottom: 2px solid var(--g-color-border-default);">Duration</th>
                            <th style="padding: 12px; text-align: center; border-bottom: 2px solid var(--g-color-border-default);">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>
        `;
    }

    renderTestItem(test) {
        const statusClass = test.passed ? 'passed' : 'failed';
        const statusIcon = test.passed ? 'fa-check-circle' : 'fa-times-circle';
        const duration = this.formatDuration(test.duration);
        
        let errorHtml = '';
        if (!test.passed && test.errorDetails) {
            errorHtml = `
                <div class="error-log">
                    <strong>Error Type:</strong> ${test.errorDetails.type}<br>
                    <strong>Message:</strong> ${test.errorDetails.message}<br>
                    ${test.errorDetails.stack ? `<strong>Stack Trace:</strong><br><pre>${test.errorDetails.stack}</pre>` : ''}
                </div>
            `;
        }
        
        return `
            <div class="test-item ${statusClass}">
                <div class="g-flex g-flex-between g-align-center g-mb-s">
                    <div class="g-flex g-align-center g-gap-s">
                        <i class="fas ${statusIcon}" style="color: ${test.passed ? 'var(--g-color-semantic-positive)' : 'var(--g-color-semantic-negative)'};"></i>
                        <strong>${test.name}</strong>
                    </div>
                    <span class="g-color-typo-secondary">${duration}</span>
                </div>
                ${test.description ? `<p class="g-mb-s g-color-typo-secondary">${test.description}</p>` : ''}
                ${errorHtml}
            </div>
        `;
    }

    closeDetailedView() {
        document.getElementById('detailed-view').style.display = 'none';
        document.body.style.overflow = '';
    }

    formatDuration(duration) {
        if (!duration) return 'N/A';
        
        const seconds = Math.floor(duration / 1000);
        const minutes = Math.floor(seconds / 60);
        
        if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    }

    formatTimestamp(timestamp) {
        return new Date(timestamp).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    truncateText(text, maxLength) {
        if (typeof text !== 'string') text = String(text);
        return text.length <= maxLength ? text : text.substring(0, maxLength) + '...';
    }

    showError(message) {
        const container = document.getElementById('reports-container');
        if (container) {
            container.innerHTML = `
                <div class="g-card g-p-xl g-text-center" style="border-left: 4px solid var(--g-color-semantic-negative);">
                    <i class="fas fa-exclamation-triangle fa-3x g-mb-m" style="color: var(--g-color-semantic-negative);"></i>
                    <h3 class="g-font-title-3 g-mb-s">Error Loading Reports</h3>
                    <p class="g-color-typo-secondary">${message}</p>
                    <button class="g-button g-button--primary g-mt-m" onclick="reportsManager.loadReports()">
                        <i class="fas fa-retry"></i> Retry
                    </button>
                </div>
            `;
        }
    }

    showSuccess(message) {
        console.log('Success:', message);
        // Simple success notification - could be replaced with a proper toast system
        if (typeof window !== 'undefined') {
            // Create a temporary success message element
            const successDiv = document.createElement('div');
            successDiv.className = 'success-notification';
            successDiv.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: var(--g-color-semantic-positive);
                color: white;
                padding: 12px 20px;
                border-radius: 4px;
                z-index: 9999;
                box-shadow: 0 2px 10px rgba(0,0,0,0.2);
            `;
            successDiv.innerHTML = `<i class="fas fa-check-circle"></i> ${message}`;
            document.body.appendChild(successDiv);
            
            // Remove after 3 seconds
            setTimeout(() => {
                if (successDiv.parentNode) {
                    successDiv.parentNode.removeChild(successDiv);
                }
            }, 3000);
        }
    }
}

// Global functions
function refreshReports() {
    if (window.reportsManager) {
        window.reportsManager.loadReports();
    }
}

function applyFilters() {
    if (window.reportsManager) {
        window.reportsManager.currentPage = 1;
        window.reportsManager.loadReports();
    }
}

function showReportDetails(runId) {
    if (window.reportsManager) {
        window.reportsManager.showReportDetails(runId);
    }
}

function closeDetailedView() {
    if (window.reportsManager) {
        window.reportsManager.closeDetailedView();
    }
}

function exportReports() {
    // TODO: Implement CSV/PDF export functionality
    alert('Export functionality will be implemented in the next update.');
}

async function deleteReport(reportId) {
    if (!confirm('Are you sure you want to delete this test report? This action cannot be undone.')) {
        return;
    }

    try {
        const response = await fetch(`/api/reports/${reportId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            // Reload reports after successful deletion
            if (window.reportsManager) {
                window.reportsManager.loadReports();
            }
        } else {
            const error = await response.json();
            alert('Failed to delete report: ' + (error.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Error deleting report:', error);
        alert('Error deleting report: ' + error.message);
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    window.reportsManager = new ReportsManager();
});

// Close modal on ESC key
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeDetailedView();
    }
});

// Close modal on background click
document.addEventListener('click', function(e) {
    if (e.target.id === 'detailed-view') {
        closeDetailedView();
    }
    if (e.target.id === 'steps-modal') {
        closeStepsModal();
    }
    if (e.target.id === 'screenshot-modal') {
        closeScreenshotModal();
    }
});

// Global function to show scenario steps
function showScenarioSteps(scenarioId, steps) {
    const modal = document.getElementById('steps-modal') || createStepsModal();
    const modalBody = modal.querySelector('.steps-modal-body');
    
    if (!steps || steps.length === 0) {
        modalBody.innerHTML = '<p class="g-color-typo-secondary">No steps found for this scenario.</p>';
    } else {
        const stepsHtml = steps.map((step, index) => {
            const statusClass = step.status === 'passed' ? 'passed' : 'failed';
            const statusIcon = step.status === 'passed' ? 'fa-check-circle' : 'fa-times-circle';
            const statusColor = step.status === 'passed' ? 'var(--g-color-semantic-positive)' : 'var(--g-color-semantic-negative)';
            
            return `
                <div class="step-item ${statusClass}" style="border: 1px solid var(--g-color-border-default); border-radius: 8px; padding: 16px; margin-bottom: 12px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="background: var(--g-color-base-secondary); padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">#${index + 1}</span>
                        <i class="fas ${statusIcon}" style="color: ${statusColor};"></i>
                        <strong>${step.description || step.name || 'Unnamed Step'}</strong>
                        ${step.screenshot ? `<i class="fas fa-camera screenshot-icon" style="color: #ff6b35; cursor: pointer; margin-left: auto;" onclick="showScreenshot('${step.screenshot}')" title="View Screenshot"></i>` : ''}
                    </div>
                    ${step.status === 'failed' && step.error ? `
                        <div class="error-details" style="background: #fff5f5; border: 1px solid #fecaca; border-radius: 4px; padding: 12px; margin-top: 8px;">
                            <strong style="color: #dc2626;">Error:</strong> ${step.error}
                            ${step.errorDetails && step.errorDetails.stack ? `
                                <details style="margin-top: 8px;">
                                    <summary style="cursor: pointer; color: #6b7280;">Stack Trace</summary>
                                    <pre style="background: #f9fafb; padding: 8px; border-radius: 4px; font-size: 11px; overflow-x: auto; margin-top: 4px; white-space: pre-wrap;">${step.errorDetails.stack}</pre>
                                </details>
                            ` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');
        
        modalBody.innerHTML = stepsHtml;
    }
    
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

function createStepsModal() {
    const modal = document.createElement('div');
    modal.id = 'steps-modal';
    modal.className = 'detailed-view';
    modal.innerHTML = `
        <div class="detailed-content" style="width: 800px;">
            <div class="detailed-header">
                <h3 class="g-font-title-3">Scenario Steps</h3>
                <button class="g-button g-button--action" onclick="closeStepsModal()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="detailed-body steps-modal-body">
                <!-- Steps will be populated here -->
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    return modal;
}

function closeStepsModal() {
    const modal = document.getElementById('steps-modal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function showScreenshot(screenshotPath) {
    const modal = document.getElementById('screenshot-modal') || createScreenshotModal();
    const img = modal.querySelector('.screenshot-image');
    
    img.src = screenshotPath;
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

function createScreenshotModal() {
    const modal = document.createElement('div');
    modal.id = 'screenshot-modal';
    modal.className = 'detailed-view';
    modal.innerHTML = `
        <div class="detailed-content" style="width: 90vw; height: 90vh;">
            <div class="detailed-header">
                <h3 class="g-font-title-3">Failure Screenshot</h3>
                <button class="g-button g-button--action" onclick="closeScreenshotModal()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="detailed-body" style="text-align: center; overflow: auto;">
                <img class="screenshot-image" style="max-width: 100%; max-height: 100%; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);" />
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    return modal;
}

function closeScreenshotModal() {
    const modal = document.getElementById('screenshot-modal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

// Global functions for HTML onclick handlers
window.applyFilters = function() {
    if (window.reportsManager) {
        window.reportsManager.applyFilters();
    }
};

window.showReportDetails = function(runId) {
    if (window.reportsManager) {
        window.reportsManager.showReportDetails(runId);
    }
};

window.deleteReport = function(runId) {
    if (window.reportsManager && confirm('Are you sure you want to delete this report?')) {
        window.reportsManager.deleteReport(runId);
    }
};

window.closeDetailedView = function() {
    const detailedView = document.getElementById('detailed-view');
    if (detailedView) {
        detailedView.style.display = 'none';
        document.body.style.overflow = '';
    }
};