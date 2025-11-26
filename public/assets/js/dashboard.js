// Enhanced Dashboard JS with Chart.js Integration
const REFRESH_INTERVAL = 30000; // Refresh every 30 seconds
let refreshTimer;
let charts = {};

// Chart configurations and colors
const chartColors = {
    primary: '#ff1493',
    secondary: '#ff69b4',
    success: '#4caf50',
    danger: '#f44336',
    warning: '#ff9800',
    info: '#2196f3',
    dark: '#0a0e27',
    light: '#f5f5f5'
};

async function loadDashboardData() {
    try {
        // Load all data in parallel
        const [metricsRes, resultsRes, healthRes, suitesRes] = await Promise.all([
            fetch('/api/metrics/overview'),
            fetch('/api/results?limit=10'),
            fetch('/api/metrics/health'),
            fetch('/api/test-suites')
        ]);

        const metrics = await metricsRes.json();
        const results = await resultsRes.json();
        const health = await healthRes.json();
        const suites = await suitesRes.json();

        // Update all dashboard components
        updateKPIMetrics(metrics);
        updateExecutionSummary(metrics, health);
        updateRecentResults(results);
        updateQuickStats(metrics, results);

        // Initialize or update charts
        initializeCharts(metrics, results, suites);

        // Update timestamp
        updateLastUpdated();

        console.log('Dashboard data loaded successfully');
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showErrorMessage('Failed to load dashboard data. Please try again.');
    }
}

function updateKPIMetrics(metrics) {
    // Use enhanced metrics if available, fallback to legacy metrics
    const totalSuites = metrics.totalRuns || metrics.totalTests || 0;
    const passedSuites = metrics.passedTests || 0;
    const failedSuites = metrics.failedTests || 0;
    
    // Update main metrics (test runs/suites)
    document.getElementById('total-tests').textContent = totalSuites;
    document.getElementById('passed-tests').textContent = passedSuites;
    document.getElementById('failed-tests').textContent = failedSuites;
    
    // Calculate and update success rate
    const successRate = totalSuites > 0 ? Math.round((passedSuites / totalSuites) * 100) : 0;
    document.getElementById('success-rate-pct').textContent = `${successRate}%`;
    
    // Update summary stats with enhanced metrics if available
    if (metrics.totalScenarios) {
        document.getElementById('summary-passed').textContent = `${passedSuites} suites, ${metrics.passedScenarios} scenarios`;
        document.getElementById('summary-failed').textContent = `${failedSuites} suites, ${metrics.failedScenarios} scenarios`;
        document.getElementById('summary-total').textContent = `${totalSuites} suites, ${metrics.totalScenarios} scenarios`;
        
        // Add scenario success rate if available
        const scenarioSuccessElement = document.getElementById('scenario-success-rate');
        if (scenarioSuccessElement && metrics.scenarioSuccessRate) {
            scenarioSuccessElement.textContent = metrics.scenarioSuccessRate;
        }
        
        // Add step metrics if available
        const stepMetricsElement = document.getElementById('step-metrics');
        if (stepMetricsElement && metrics.totalSteps) {
            stepMetricsElement.innerHTML = `
                <div class="step-metric">
                    <span class="metric-label">Total Steps:</span>
                    <span class="metric-value">${metrics.totalSteps}</span>
                </div>
                <div class="step-metric">
                    <span class="metric-label">Step Success Rate:</span>
                    <span class="metric-value">${metrics.stepSuccessRate}</span>
                </div>
            `;
        }
    } else {
        // Fallback to legacy display
        document.getElementById('summary-passed').textContent = passedSuites || 0;
        document.getElementById('summary-failed').textContent = failedSuites || 0;
        document.getElementById('summary-total').textContent = totalSuites || 0;
    }
}

function updateExecutionSummary(metrics, health) {
    // Update system health section
    document.getElementById('total-suites').textContent = metrics.totalSuites || 0;

    // Active schedules from metrics
    document.getElementById('active-schedules').textContent = metrics.activeSchedules || 0;

    const status = (health && health.status === 'OK') ? '● Online' : '● Offline';
    document.getElementById('system-status').textContent = status;
}

function updateRecentResults(results) {
    const recentContainer = document.getElementById('recent-results');

    if (!results || results.length === 0) {
        recentContainer.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 1rem; color: var(--text-secondary);">No recent executions</td>
            </tr>
        `;
        return;
    }

    // Get last 5 results for the dashboard
    const recent = results.slice(0, 5);

    const html = recent.map(result => {
        const timestamp = result.start_time || result.timestamp || new Date().toISOString();
        const status = (result.status || 'unknown').toLowerCase();
        const suiteName = result.suite_name || 'Unknown Suite';
        
        // Get metrics from database columns or fallback to 0
        const totalScenarios = result.total_scenarios || 0;
        const passedScenarios = result.passed_scenarios || 0;
        const failedScenarios = result.failed_scenarios || 0;
        
        const statusBadge = status === 'passed' 
            ? '<span class="status-badge status-passed"><i class="fas fa-check-circle"></i> Passed</span>'
            : '<span class="status-badge status-failed"><i class="fas fa-times-circle"></i> Failed</span>';

        return `
            <tr>
                <td>${suiteName}</td>
                <td>${statusBadge}</td>
                <td><strong>${totalScenarios}</strong></td>
                <td><span style="color: var(--success);">${passedScenarios}</span></td>
                <td><span style="color: var(--danger);">${failedScenarios}</span></td>
                <td><small>${new Date(timestamp).toLocaleString()}</small></td>
            </tr>
        `;
    }).join('');

    recentContainer.innerHTML = html;
}

function updateQuickStats(metrics, results) {
    // Calculate pass rate
    const total = metrics.totalTests || 1;
    const passRate = total > 0 ? Math.round((metrics.passedTests / total) * 100) : 0;
    document.getElementById('quick-pass-rate').textContent = `${passRate}%`;
    
    // Total Executions
    document.getElementById('quick-executions').textContent = metrics.totalTests || 0;
    
    // Issues Found (failed tests)
    document.getElementById('quick-issues').textContent = metrics.failedTests || 0;
    
    // Last Execution
    let lastExecText = 'Never';
    if (results && results.length > 0) {
        const lastResult = results[0];
        const timestamp = lastResult.start_time || lastResult.timestamp || new Date().toISOString();
        const lastExec = new Date(timestamp);
        const now = new Date();
        const diffMs = now - lastExec;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffMins < 1) {
            lastExecText = 'Just now';
        } else if (diffMins < 60) {
            lastExecText = `${diffMins}m ago`;
        } else if (diffHours < 24) {
            lastExecText = `${diffHours}h ago`;
        } else {
            lastExecText = `${diffDays}d ago`;
        }
    }
    document.getElementById('quick-last-run').textContent = lastExecText;
}

// Chart Initialization and Management
function initializeCharts(metrics, results, suites) {
    initializeTrendsChart(results);
    initializeSuccessRateChart(metrics);
    initializeSuitePerformanceChart(suites, results);
    initializeExecutionTimeChart(results);
}

function initializeTrendsChart(results) {
    const ctx = document.getElementById('trendsChart');
    if (!ctx) return;

    // Process results data for trends (last 30 days)
    const trendsData = processTrendsData(results);
    
    if (charts.trendsChart) {
        charts.trendsChart.destroy();
    }

    charts.trendsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: trendsData.labels,
            datasets: [{
                label: 'Passed Tests',
                data: trendsData.passed,
                borderColor: chartColors.success,
                backgroundColor: chartColors.success + '20',
                fill: true,
                tension: 0.4
            }, {
                label: 'Failed Tests',
                data: trendsData.failed,
                borderColor: chartColors.danger,
                backgroundColor: chartColors.danger + '20',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                },
                x: {
                    ticks: {
                        maxTicksLimit: 10
                    }
                }
            },
            plugins: {
                legend: {
                    position: 'top',
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}

function initializeSuccessRateChart(metrics) {
    const ctx = document.getElementById('successRateChart');
    if (!ctx) return;

    const passed = metrics.passedTests || 0;
    const failed = metrics.failedTests || 0;
    const total = passed + failed;

    if (charts.successRateChart) {
        charts.successRateChart.destroy();
    }

    charts.successRateChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Passed', 'Failed'],
            datasets: [{
                data: [passed, failed],
                backgroundColor: [chartColors.success, chartColors.danger],
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const percentage = total > 0 ? Math.round((context.parsed / total) * 100) : 0;
                            return `${context.label}: ${context.parsed} (${percentage}%)`;
                        }
                    }
                }
            },
            cutout: '60%'
        }
    });
}

function initializeSuitePerformanceChart(suites, results) {
    const ctx = document.getElementById('suitePerformanceChart');
    if (!ctx) return;

    const performanceData = processSuitePerformanceData(suites, results);

    if (charts.suitePerformanceChart) {
        charts.suitePerformanceChart.destroy();
    }

    charts.suitePerformanceChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: performanceData.labels,
            datasets: [{
                label: 'Success Rate %',
                data: performanceData.successRates,
                backgroundColor: performanceData.colors,
                borderColor: performanceData.colors,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Success Rate: ${context.parsed.y}%`;
                        }
                    }
                }
            }
        }
    });
}

function initializeExecutionTimeChart(results) {
    const ctx = document.getElementById('executionTimeChart');
    if (!ctx) return;

    const executionData = processExecutionTimeData(results);

    if (charts.executionTimeChart) {
        charts.executionTimeChart.destroy();
    }

    charts.executionTimeChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: executionData.labels,
            datasets: [{
                label: 'Execution Count',
                data: executionData.counts,
                backgroundColor: chartColors.info + '80',
                borderColor: chartColors.info,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Tests: ${context.parsed.y}`;
                        }
                    }
                }
            }
        }
    });
}

// Data Processing Functions
function processTrendsData(results) {
    const last30Days = [];
    const now = new Date();
    
    // Generate last 30 days
    for (let i = 29; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        last30Days.push(date);
    }

    const labels = last30Days.map(date => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    const passed = new Array(30).fill(0);
    const failed = new Array(30).fill(0);

    // Process results data
    if (results && results.length > 0) {
        results.forEach(result => {
            const resultDate = new Date(result.start_time || result.timestamp);
            const daysDiff = Math.floor((now - resultDate) / (1000 * 60 * 60 * 24));
            
            if (daysDiff >= 0 && daysDiff < 30) {
                const index = 29 - daysDiff;
                if (result.status === 'passed') {
                    passed[index]++;
                } else if (result.status === 'failed') {
                    failed[index]++;
                }
            }
        });
    }

    return { labels, passed, failed };
}

function processSuitePerformanceData(suites, results) {
    const labels = [];
    const successRates = [];
    const colors = [];

    if (!suites || !Array.isArray(suites) || suites.length === 0) {
        return { labels: ['No Data'], successRates: [0], colors: [chartColors.light] };
    }

    // Filter suites that have results
    const suitesWithResults = suites.filter(suite => {
        const suiteResults = results ? results.filter(r => r.suite_id === suite.id) : [];
        return suiteResults.length > 0;
    });

    // If no suites with results, show all suites with 0% rate
    const displaySuites = suitesWithResults.length > 0 ? suitesWithResults.slice(0, 10) : suites.slice(0, 10);

    displaySuites.forEach(suite => {
        const suiteResults = results ? results.filter(r => r.suite_id === suite.id) : [];
        const passed = suiteResults.filter(r => r.status === 'passed').length;
        const total = suiteResults.length;
        const successRate = total > 0 ? Math.round((passed / total) * 100) : 0;

        labels.push(suite.name || 'Unnamed Suite');
        successRates.push(successRate);

        // Color based on success rate
        if (total === 0) {
            colors.push(chartColors.light);
        } else if (successRate >= 80) {
            colors.push(chartColors.success);
        } else if (successRate >= 60) {
            colors.push(chartColors.warning);
        } else {
            colors.push(chartColors.danger);
        }
    });

    return { labels, successRates, colors };
}

function processExecutionTimeData(results) {
    const timeRanges = ['<1min', '1-5min', '5-15min', '15-30min', '>30min'];
    const counts = [0, 0, 0, 0, 0];

    if (results && results.length > 0) {
        results.forEach(result => {
            const startTime = new Date(result.start_time || result.timestamp);
            const endTime = new Date(result.end_time || result.timestamp);
            const durationMs = endTime - startTime;
            const durationMin = durationMs / (1000 * 60);

            if (durationMin < 1) counts[0]++;
            else if (durationMin < 5) counts[1]++;
            else if (durationMin < 15) counts[2]++;
            else if (durationMin < 30) counts[3]++;
            else counts[4]++;
        });
    }

    return { labels: timeRanges, counts };
}

function updateLastUpdated() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString();
    document.getElementById('last-updated').textContent = timeStr;
}

function refreshDashboard(event) {
    const btn = event?.target;
    if (btn) {
        btn.style.transform = 'rotate(0deg)';
        btn.style.transition = 'transform 0.6s ease-in-out';
    }

    loadDashboardData().then(() => {
        if (btn) {
            btn.style.transform = 'rotate(360deg)';
        }
    });
}

function showErrorMessage(message) {
    console.error(message);
    // You could show a toast notification or update UI to show error state
}

// Auto-refresh data
function startAutoRefresh() {
    refreshTimer = setInterval(loadDashboardData, REFRESH_INTERVAL);
}

function stopAutoRefresh() {
    if (refreshTimer) {
        clearInterval(refreshTimer);
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    loadDashboardData();
    startAutoRefresh();
});

// Stop refresh when page is hidden, resume when visible
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        stopAutoRefresh();
    } else {
        loadDashboardData();
        startAutoRefresh();
    }
});

// Cleanup on page unload
window.addEventListener('beforeunload', stopAutoRefresh);
