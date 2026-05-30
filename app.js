const API_BASE_URL = window.location.origin + '/api';
let patientModalInstance;
let glucoseChartInstance = null;
let cholesterolChartInstance = null;
let riskChartInstance = null;
let systemPatientsCache = [];

document.addEventListener("DOMContentLoaded", () => {
    patientModalInstance = new bootstrap.Modal(document.getElementById('patientModal'));
    
    // Initial setup: Place the table at the bottom of the dashboard on startup
    const tableComponent = document.getElementById('master-patient-component');
    tableComponent.classList.remove('d-none');
    document.getElementById('dashboard-table-anchor').appendChild(tableComponent);
    
    syncPlatformDataState();
});

async function syncPlatformDataState() {
    await fetchGlobalPatientsList();
    await updateDashboardAnalyticsUI();
}

function switchTab(targetViewId) {
    // 1. Hide every main tab layout section container
    document.querySelectorAll('.tab-view').forEach(view => view.classList.add('d-none'));
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    
    // 2. Un-hide target page segment layout interface
    document.getElementById(`view-${targetViewId}`).classList.remove('d-none');
    document.getElementById(`nav-${targetViewId}`).classList.add('active');
    
    // 3. Smart routing: Safely migrate the shared master table component DOM node on-demand
    const tableComponent = document.getElementById('master-patient-component');
    
    if (targetViewId === 'dashboard') {
        document.getElementById('dashboard-table-anchor').appendChild(tableComponent);
        updateDashboardAnalyticsUI();
    } else if (targetViewId === 'patients') {
        document.getElementById('patients-table-anchor').appendChild(tableComponent);
    }
}

async function fetchGlobalPatientsList() {
    try {
        const response = await fetch(`${API_BASE_URL}/patients`);
        if (!response.ok) throw new Error("Sync failure.");
        systemPatientsCache = await response.json();
        renderPatientTableRows(systemPatientsCache);
    } catch (err) {
        console.error("Connection sync dropped: ", err);
    }
}

function renderPatientTableRows(records) {
    const tbody = document.getElementById('patientTableBody');
    tbody.innerHTML = '';

    if (records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-secondary py-4">No records cache trace arrays populated.</td></tr>`;
        return;
    }

    records.forEach(patient => {
        let statusBadgeClass = 'badge-healthy';
        if (patient.health_status === "Medium") statusBadgeClass = 'badge-medium';
        if (patient.health_status === "High Risk") statusBadgeClass = 'badge-high';
        if (patient.health_status === "Critical") statusBadgeClass = 'badge-critical';

        tbody.innerHTML += `
            <tr id="row-${patient.id}">
                <td><div class="fw-bold text-white">${patient.full_name}</div><div class="small text-secondary">${patient.email}</div></td>
                <td><span class="text-info fw-bold">${patient.glucose}</span> <span class="text-secondary small">mg/dL</span></td>
                <td><span class="text-warning fw-bold">${patient.haemoglobin}</span> <span class="text-secondary small">g/dL</span></td>
                <td><span class="text-danger fw-bold">${patient.cholesterol}</span> <span class="text-secondary small">mg/dL</span></td>
                <td class="text-secondary small" style="max-width:280px; font-style: italic;">"${patient.remarks}"</td>
                <td><span class="badge ${statusBadgeClass}">${patient.health_status}</span></td>
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-info me-1" onclick="editPatientRecord(${JSON.stringify(patient).replace(/"/g, '&quot;')})"><i class="fa-solid fa-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deletePatientRecord(${patient.id})"><i class="fa-solid fa-trash-can"></i></button>
                </td>
            </tr>
        `;
    });
}

async function updateDashboardAnalyticsUI() {
    try {
        const response = await fetch(`${API_BASE_URL}/analytics/dashboard`);
        const analytics = await response.json();

        document.getElementById('kpi-total').innerText = analytics.total_patients;
        document.getElementById('kpi-healthy').innerText = analytics.healthy_patients;
        document.getElementById('kpi-high').innerText = analytics.high_risk;
        document.getElementById('kpi-critical').innerText = analytics.critical_cases;

        renderGlucoseTrendLine(analytics.glucose_trend);
        renderCholesterolTrendLine(analytics.cholesterol_trend);
        renderDonutRiskDistributionChart(analytics);
    } catch (err) {
        console.error("Dashboard calculation layout matrix sync drop error: ", err);
    }
}

// ==========================================
// 1. GLUCOSE TREND: SMOOTH TIMELINE LINE CHART
// ==========================================
function renderGlucoseTrendLine(trendData) {
    const canvas = document.getElementById('glucoseChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    if (window.glucoseChartInstance) window.glucoseChartInstance.destroy();

    window.glucoseChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: Object.keys(trendData),
            datasets: [{
                label: 'Glucose (mg/dL)',
                data: Object.values(trendData),
                borderColor: '#3b82f6', // Electric Blue
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
                tension: 0.4, // Smooth Bezier curves
                fill: true,
                pointBackgroundColor: '#3b82f6',
                pointHoverRadius: 6,
                radius: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { 
                x: { grid: { color: '#1f2937' }, ticks: { color: '#9ca3af' } }, 
                y: { grid: { color: '#1f2937' }, ticks: { color: '#9ca3af' } } 
            }
        }
    });
}

// ==========================================
// 2. HEMOGLOBIN TREND: HIGH-TECH SCATTER PLOT
// ==========================================
function renderHemoglobinTrendScatter() {
    const canvas = document.getElementById('hemoglobinChart');
    
    if (!canvas) {
        console.warn("Retrying Hemoglobin chart layout render...");
        return false;
    }
    
    const ctxHemo = canvas.getContext('2d');
    
    if (window.hemoChartInstance) {
        window.hemoChartInstance.destroy();
    }

    window.hemoChartInstance = new Chart(ctxHemo, {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Hemoglobin Levels (g/dL)',
                data: [
                    { x: 1, y: 12.5 },
                    { x: 2, y: 13.1 },
                    { x: 3, y: 13.8 },
                    { x: 4, y: 13.2 },
                    { x: 5, y: 14.0 },
                    { x: 6, y: 13.5 }
                ],
                backgroundColor: '#10b981',
                borderColor: 'rgba(16, 185, 129, 0.4)',
                borderWidth: 4,
                pointRadius: 7,
                pointHoverRadius: 10
            }]
        },
        options: { 
            responsive: true, 
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { 
                x: { 
                    grid: { color: '#1f2937' }, 
                    ticks: { 
                        color: '#9ca3af',
                        callback: function(value) {
                            const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
                            return months[value] || value;
                        }
                    },
                    min: 0,
                    max: 7
                }, 
                y: { 
                    grid: { color: '#1f2937' }, 
                    ticks: { color: '#9ca3af' },
                    suggestedMin: 11,
                    suggestedMax: 16
                } 
            }
        }
    });
    return true;
}

// FORCE RENDERING SEGMENT AT WINDOW INITIALIZATION
window.addEventListener('load', () => {
    // A tiny 100ms delay ensures Bootstrap structures are completely loaded first
    setTimeout(() => {
        const standardLoad = renderHemoglobinTrendScatter();
        
        // If it failed because the DOM wasn't ready, hook it into your tab switcher function
        if(!standardLoad) {
            console.error("Canvas was not ready on load. Injecting safety anchors.");
        }
    }, 100);
});
// ==========================================
// 3. CHOLESTEROL TREND: STEPPED AREA CHART (Episodic Data)
// ==========================================
function renderCholesterolTrendLine(trendData) {
    const canvas = document.getElementById('cholesterolChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    if (window.cholesterolChartInstance) window.cholesterolChartInstance.destroy();

    window.cholesterolChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: Object.keys(trendData),
            datasets: [{
                label: 'Cholesterol (mg/dL)',
                data: Object.values(trendData),
                borderColor: '#eab308', // Amber Warning
                backgroundColor: 'rgba(234, 179, 8, 0.03)',
                stepped: true, // Changed to Stepped chart layout style
                fill: true,
                pointBackgroundColor: '#eab308',
                pointBorderColor: '#0b0f19',
                pointBorderWidth: 2,
                radius: 5, // Larger nodes to mark isolated testing events
                hoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { 
                x: { grid: { color: '#1f2937' }, ticks: { color: '#9ca3af' } }, 
                y: { grid: { color: '#1f2937' }, ticks: { color: '#9ca3af' } } 
            }
        }
    });
}
function renderDonutRiskDistributionChart(analytics) {
    const ctx = document.getElementById('riskChart').getContext('2d');
    if (riskChartInstance) riskChartInstance.destroy();

    riskChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Healthy Set', 'Medium Exposure', 'High Risk Matrix', 'Critical Warning'],
            datasets: [{
                data: [analytics.healthy_patients, analytics.medium_cases, analytics.high_risk, analytics.critical_cases],
                backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#7f1d1d'], borderWidth: 0
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom', labels: { color: '#9ca3af', boxWidth: 10, padding: 15 } } },
            cutout: '75%'
        }
    });
}

async function savePatientForm(event) {
    event.preventDefault();
    const id = document.getElementById('form-id').value;
    
    const payload = {
        full_name: document.getElementById('form-name').value,
        email: document.getElementById('form-email').value,
        dob: document.getElementById('form-dob').value,
        glucose: parseInt(document.getElementById('form-glucose').value),
        haemoglobin: parseFloat(document.getElementById('form-hemo').value),
        cholesterol: parseInt(document.getElementById('form-choles').value)
    };

    const targetUrl = id ? `${API_BASE_URL}/patients/${id}` : `${API_BASE_URL}/patients`;
    const targetMethod = id ? 'PUT' : 'POST';

    try {
        const response = await fetch(targetUrl, {
            method: targetMethod, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Server processing execution fault.");

        patientModalInstance.hide();
        await syncPlatformDataState();
    } catch (err) {
        alert(`Validation Protocol Notification: ${err.message}`);
    }
}

function openPatientModal() {
    document.getElementById('patientForm').reset();
    document.getElementById('form-id').value = '';
    document.getElementById('modalTitle').innerText = "Register New Diagnostic Record";
    patientModalInstance.show();
}

function editPatientRecord(patient) {
    document.getElementById('form-id').value = patient.id;
    document.getElementById('form-name').value = patient.full_name;
    document.getElementById('form-email').value = patient.email;
    document.getElementById('form-dob').value = patient.dob;
    document.getElementById('form-glucose').value = patient.glucose;
    document.getElementById('form-hemo').value = patient.haemoglobin;
    document.getElementById('form-choles').value = patient.cholesterol;
    document.getElementById('modalTitle').innerText = "Modify Active Patient Telemetry File";
    patientModalInstance.show();
}

async function deletePatientRecord(id) {
    if (!confirm("Are you sure you want to permanently erase this biological profile?")) return;
    try {
        const response = await fetch(`${API_BASE_URL}/patients/${id}`, { method: 'DELETE' });
        if(response.ok) await syncPlatformDataState();
    } catch (err) {
        alert("Fatal Error clearing target data vector files.");
    }
}
function filterPatientTable() {
    // 1. Grab values from both filter inputs
    const searchText = document.getElementById('tableSearchInput').value.toLowerCase();
    const selectedStatus = document.getElementById('tableStatusFilter').value;

    // 2. Apply combined array filtering criteria
    const filteredRecords = systemPatientsCache.filter(patient => {
        // Check if name or email matches search query
        const matchesSearch = patient.full_name.toLowerCase().includes(searchText) || 
                              patient.email.toLowerCase().includes(searchText);
        
        // Check if health status matches selection dropdown
        const matchesStatus = (selectedStatus === "All Status") || 
                              (patient.health_status === selectedStatus);
        
        return matchesSearch && matchesStatus;
    });

    // 3. Re-render only rows that pass both filter criteria
    renderPatientTableRows(filteredRecords);
}
function executeSandboxAnalysis(event) {
    event.preventDefault();
    
    const glucose = parseInt(document.getElementById('sb-glucose').value);
    const hemo = parseFloat(document.getElementById('sb-hemo').value);
    const choles = parseInt(document.getElementById('sb-choles').value);

    let score = 100;
    let recs = [];

    if (glucose > 140) { 
        score -= 25; 
        recs.push({ class: 'orange', icon: 'fas fa-cookie-bite', text: 'Reduce sugar intake' }); 
    } else {
        recs.push({ class: 'blue', icon: 'fas fa-apple-whole', text: 'Maintain balanced diet' });
    }

    if (hemo < 11.0) { 
        score -= 20; 
        recs.push({ class: 'red', icon: 'fas fa-user-doctor', text: 'Consult physician' }); 
    } else {
        recs.push({ class: 'green', icon: 'fas fa-dumbbell', text: 'Exercise regularly' });
    }

    if (choles > 240) { 
        score -= 25; 
        recs.push({ class: 'brown', icon: 'fas fa-burger', text: 'Reduce cholesterol-rich foods' }); 
    } else {
        recs.push({ class: 'darkblue', icon: 'fas fa-heart-pulse', text: 'Monitor blood pressure' });
    }

    const ringElement = document.querySelector('.score-ring');
    let ringColor = '#10b981';
    if (score < 60) ringColor = '#ef4444';
    else if (score < 80) ringColor = '#f59e0b';

    ringElement.style.background = `conic-gradient(${ringColor} ${score}%, #1f2937 ${score}%)`;

    document.getElementById('healthScore').innerText = score;
    document.getElementById('confidenceValue').innerText = "96%";
    document.getElementById('confidenceFill').style.width = "96%";

    const listContainer = document.getElementById('recommendationList');
    listContainer.innerHTML = '';
    recs.forEach(item => {
        listContainer.innerHTML += `
            <div class="recommendation ${item.class}">
                <i class="${item.icon}"></i>
                <span>${item.text}</span>
            </div>
        `;
    });
}
