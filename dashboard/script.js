// Lógica del dashboard

const SUPABASE_URL = 'https://jcpdsgfepwvwidsxhefn.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpjcGRzZ2ZlcHd2d2lkc3hoZWZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTczNDg3ODQsImV4cCI6MjA3MjkyNDc4NH0.Ila31HPTEg_807nA2x6bGlTSCe9270es-rT1ghvZmJA';

const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

document.addEventListener('DOMContentLoaded', () => {
    console.log('Dashboard listo y cargado.');
    loadInitialData();
    subscribeToChanges();
    setupAdminModal();
    setupChangePasswordModal();
});

// --- Configuración General ---
const chartParameters = {
    'temperature': { title: 'Soil Temperature', legendTitle: 'Temp.', yLabel: '°C', dataKey: 'temperature', color: '#FF8A80' },
    'humidity': { title: 'Soil Humidity', legendTitle: 'Hum.', yLabel: '%', dataKey: 'humidity', color: '#80B3FF' },
    'conductivity': { title: 'Conductivity', legendTitle: 'CE', yLabel: 'mS/cm', dataKey: 'conductivity', color: '#FFD580' },
    'ph': { title: 'pH', legendTitle: 'pH', yLabel: 'pH', dataKey: 'ph', color: '#98FB98' },
    'nitrogen': { title: 'Nitrogen', legendTitle: 'N total', yLabel: 'mg/kg', dataKey: 'nitrogen', color: '#F08080' },
    'phosphorus': { title: 'Phosphorus', legendTitle: 'P<sub>2</sub>O<sub>5</sub>', yLabel: 'mg/kg', dataKey: 'phosphorus', color: '#9370DB' },
    'potassium': { title: 'Potassium', legendTitle: 'K<sub>2</sub>O', yLabel: 'mg/kg', dataKey: 'potassium', color: '#87CEEB' },
    'battery': { title: 'Battery Voltage', legendTitle: 'Bat.', yLabel: 'V', dataKey: 'battery', color: '#4CAF50' }
};

const PASSWORD_KEY = 'dashboardAdminPassword';

// --- Variables Globales ---
window.sensorData = [];
window.charts = {};

// --- Funciones Principales ---

async function loadInitialData() {
    console.log("Fetching initial data from Supabase...");
    const { data, error } = await supabaseClient
        .from('sensorReadings')
        .select()
        .order('timestamp', { ascending: false })
        .limit(1000); // Cargar los últimos 1000 registros

    if (error) {
        console.error("Error fetching initial data:", error);
        return;
    }

    if (data && data.length > 0) {
        console.log(`Loaded ${data.length} initial records.`);
        processNewData(data);
    } else {
        console.log("No initial data found.");
    }
}

function processNewData(data) {
    // Supabase devuelve los datos en orden descendente, los invertimos para los gráficos
    window.sensorData = data.slice().reverse(); 
    
    if (window.sensorData.length > 0) {
        const latestData = window.sensorData[window.sensorData.length - 1];
        const formattedTimestamp = new Date(latestData.timestamp).toLocaleString('es-ES');
        document.getElementById('last-update-timestamp').textContent = formattedTimestamp;
        
        if (typeof latestData.battery === 'number') {
            document.getElementById('battery-voltage').textContent = `${latestData.battery.toFixed(2)} V`;
        }
        
        applyAlerts();

        // Actualizar todos los gráficos con los nuevos datos
        for (const paramId in chartParameters) {
            // Re-seleccionar el filtro activo actual para forzar la actualización
            const activeFilter = document.querySelector(`#${paramId}-time-filters .time-filter-btn.active`);
            const range = activeFilter ? activeFilter.getAttribute('data-range') : 'today';
            updateChartWithRange(paramId, range);
        }
    }
}

function subscribeToChanges() {
    console.log("Subscribing to real-time changes...");
    supabaseClient.channel('sensor_readings')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sensorReadings' }, payload => {
            console.log('New data received:', payload.new);
            // Añadir el nuevo dato al set de datos y reprocesar
            window.sensorData.push(payload.new);
            // Mantener un máximo de ~1000 puntos para no sobrecargar el navegador
            if (window.sensorData.length > 1000) {
                window.sensorData.shift();
            }
            processNewData(window.sensorData);
        })
        .subscribe();
}

function setupTimeFilters(paramId) {
    const filterContainer = document.getElementById(`${paramId}-time-filters`);
    if (!filterContainer) return;
    const moreBtn = filterContainer.querySelector('#more-btn');
    const dropdown = moreBtn ? moreBtn.parentElement : null;
    filterContainer.addEventListener('click', (event) => {
        if (moreBtn && event.target.id === 'more-btn') {
            dropdown.classList.toggle('active');
            return;
        }
        if (event.target.classList.contains('time-filter-btn')) {
            if(dropdown) dropdown.classList.remove('active');
            filterContainer.querySelectorAll('.time-filter-btn.active').forEach(btn => btn.classList.remove('active'));
            event.target.classList.add('active');
            const range = event.target.getAttribute('data-range');
            updateChartWithRange(paramId, range);
        }
    });
    if (paramId === 'temperature') {
        document.addEventListener('click', (event) => {
            document.querySelectorAll('.dropdown.active').forEach(d => {
                if (!d.contains(event.target)) { d.classList.remove('active'); }
            });
        });
    }
}

function updateChartWithRange(paramId, range) {
    const allData = window.sensorData;
    if (allData.length === 0) return;

    if (window.charts[paramId]) {
        window.charts[paramId].destroy();
    }

    const config = chartParameters[paramId];
    const dataKey = config.dataKey;
    const lastDataDate = new Date(allData[allData.length - 1].timestamp);
    let startDate = new Date(lastDataDate);

    // Definir la configuración por defecto aquí
    let timeUnit = 'day';
    let stepSize = 1;
    let minRange = null;
    let maxRange = null;
    const displayFormats = {
        hour: 'HH:mm',
        day: 'MMM d',
        month: 'MMM yyyy',
        year: 'yyyy'
    };

    // Aplicar configuraciones específicas basadas en el rango
    switch (range) {
        case 'today':
            startDate = new Date(new Date().setHours(0, 0, 0, 0));
            timeUnit = 'hour';
            stepSize = 2;
            minRange = startDate.getTime();
            maxRange = new Date(new Date().setHours(23, 59, 59, 999)).getTime();
            break;
        case '1D':
            startDate.setDate(lastDataDate.getDate() - 1);
            timeUnit = 'hour';
            stepSize = 4;
            break;
        case '5D':
            startDate.setDate(lastDataDate.getDate() - 5);
            timeUnit = 'day';
            stepSize = 1;
            break;
        case '15D':
            startDate.setDate(lastDataDate.getDate() - 15);
            timeUnit = 'day';
            stepSize = 2;
            break;
        case '1M':
            startDate.setMonth(lastDataDate.getMonth() - 1);
            timeUnit = 'day';
            stepSize = 5;
            break;
        case '6M':
            startDate.setMonth(lastDataDate.getMonth() - 6);
            timeUnit = 'month';
            stepSize = 1;
            break;
        case '1Y':
            startDate.setFullYear(lastDataDate.getFullYear() - 1);
            timeUnit = 'month';
            stepSize = 2;
            break;
        case '2Y':
            startDate.setFullYear(lastDataDate.getFullYear() - 2);
            timeUnit = 'year';
            stepSize = 1;
            break;
        case '5Y':
            startDate.setFullYear(lastDataDate.getFullYear() - 5);
            timeUnit = 'year';
            stepSize = 1;
            break;
        case '10Y':
            startDate.setFullYear(lastDataDate.getFullYear() - 10);
            timeUnit = 'year';
            stepSize = 2;
            break;
    }

    const filteredRawData = allData.filter(entry => new Date(entry.timestamp) >= startDate);
    const processedData = processRawData(filteredRawData, dataKey);

    const ctx = document.getElementById(`${paramId}-chart`).getContext('2d');
    const newChartConfig = {
        type: 'line',
        data: {
            datasets: [{
                label: config.title, data: processedData.data,
                borderColor: config.color, borderWidth: 1.5, fill: false,
                pointRadius: 0, pointHitRadius: 10
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: {
                x: {
                    type: 'timeseries',
                    time: {
                        unit: timeUnit,
                        tooltipFormat: 'dd/MM/yyyy HH:mm',
                        stepSize: stepSize,
                        displayFormats: displayFormats
                    },
                    ticks: { color: '#EAEAEA', major: { enabled: true }, font: { size: 12 }, maxRotation: 0, minRotation: 0 },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    min: minRange,
                    max: maxRange
                },
                y: {
                    ticks: { color: '#EAEAEA' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    title: { display: true, text: config.yLabel, color: '#EAEAEA' }
                }
            },
            plugins: {
                legend: { display: false },
                title: { display: true, text: config.title, position: 'top', align: 'start', color: '#EAEAEA', font: { size: 16, weight: 'normal' } }
            }
        }
    };
    window.charts[paramId] = new Chart(ctx, newChartConfig);
    
    updateLegend(paramId, processedData.data.map(d => d.y));
}

function updateLegend(paramId, data) {
    const legendContainer = document.getElementById(`${paramId}-legend`);
    const config = chartParameters[paramId];
    if (!legendContainer) return;
    
    if (data.length === 0) {
        legendContainer.innerHTML = `<div class="legend-item">Datos no disponibles</div>`;
        return;
    };

    const min = Math.min(...data).toFixed(2);
    const max = Math.max(...data).toFixed(2);
    const avg = (data.reduce((a, b) => a + b, 0) / data.length).toFixed(2);
    const last = data[data.length - 1].toFixed(2);

    legendContainer.innerHTML = `
        <div class="legend-item">
            <div class="legend-title">
                <span class="legend-color-box" style="background-color: ${config.color};"></span>
                <span class="legend-label">${config.legendTitle}</span>
            </div>
            <div class="legend-stats">
                <span class="legend-stat">Min: <strong>${min}</strong></span>
                <span class="legend-stat">Max: <strong>${max}</strong></span>
                <span class="legend-stat">Avg: <strong>${avg}</strong></span>
                <span class="legend-stat">Last*: <strong>${last}</strong></span>
            </div>
        </div>
    `;
}

function applyAlerts() {
    if (!window.sensorData || window.sensorData.length === 0) return;
    const latestData = window.sensorData[window.sensorData.length - 1];
    const sensorAlerts = latestData.alerts ? latestData.alerts.split(';').map(s => s.trim()).filter(Boolean) : [];
    const finalAlerts = [...sensorAlerts];
    const batteryIcon = document.querySelector('.battery-icon');
    batteryIcon.classList.remove('alert-active');
    if (typeof latestData.battery === 'number' && latestData.battery <= 3.65) {
        finalAlerts.push('Battery');
        batteryIcon.classList.add('alert-active');
    }
    const alertMap = { 'Temp': 'temperature-box', 'Hum': 'humidity-box', 'Cond': 'conductivity-box', 'pH': 'ph-box', 'N': 'nitrogen-box', 'P': 'phosphorus-box', 'K': 'potassium-box' };
    document.querySelectorAll('.chart-box').forEach(box => box.classList.remove('alert-active'));
    finalAlerts.forEach(alertKey => {
        const boxId = alertMap[alertKey];
        if (boxId) { document.getElementById(boxId)?.classList.add('alert-active'); }
    });
    const alertListEl = document.getElementById('alerts-list');
    const headerStatusEl = document.getElementById('header-alert-status');
    if (alertListEl) alertListEl.innerHTML = '';
    if (finalAlerts.length === 0) {
        if (alertListEl) alertListEl.innerHTML = '<li>No hay alertas activas.</li>';
        if (headerStatusEl) { headerStatusEl.textContent = 'Alertas: OK'; headerStatusEl.className = 'alert-ok'; }
    } else {
        if (headerStatusEl) { headerStatusEl.textContent = 'Alerta: ver sección'; headerStatusEl.className = 'alert-triggered'; }
        finalAlerts.forEach(alertKey => {
            if (alertListEl) {
                const li = document.createElement('li');
                li.textContent = alertKey === 'Battery' ? 'Debe recargar urgentemente la batería' : `Alerta activa para: ${alertKey}`;
                alertListEl.appendChild(li);
            }
        });
    }
}

function setupAdminModal() {
    const configBtn = document.getElementById('config-btn');
    const loginModal = document.getElementById('login-modal');
    const settingsModal = document.getElementById('settings-modal');
    const loginCloseBtn = document.getElementById('login-close-btn');
    const settingsCloseBtn = document.getElementById('settings-close-btn');
    const loginSubmitBtn = document.getElementById('login-submit-btn');
    const passwordInput = document.getElementById('password-input');
    const loginErrorMsg = document.getElementById('login-error-msg');
    const settingsSaveBtn = document.getElementById('settings-save-btn');
    const changePasswordBtn = document.getElementById('change-password-btn');

    configBtn.onclick = () => {
        loginModal.style.display = 'block';
        loginErrorMsg.textContent = '';
        passwordInput.value = '';
    }
    loginCloseBtn.onclick = () => { loginModal.style.display = 'none'; }
    settingsCloseBtn.onclick = () => { settingsModal.style.display = 'none'; }
    window.onclick = (event) => {
        if (event.target == loginModal) { loginModal.style.display = 'none'; }
        if (event.target == settingsModal) { settingsModal.style.display = 'none'; }
    }
    loginSubmitBtn.onclick = () => {
        const storedPassword = localStorage.getItem(PASSWORD_KEY) || '123';
        if (passwordInput.value === storedPassword) {
            loginModal.style.display = 'none';
            populateSettingsForm();
            settingsModal.style.display = 'block';
        } else {
            loginErrorMsg.textContent = 'Contraseña incorrecta.';
        }
    }

    settingsSaveBtn.onclick = () => {
        settingsModal.style.display = 'none';
        showToastNotification('Configuración guardada');
    }

    changePasswordBtn.onclick = () => {
        document.getElementById('change-password-modal').style.display = 'block';
    }
}

function populateSettingsForm() {
    const form = document.getElementById('settings-form');
    form.innerHTML = '';
    const paramsToConfigure = {...chartParameters};
    delete paramsToConfigure.battery;
    for (const paramId in paramsToConfigure) {
        const config = paramsToConfigure[paramId];
        const formGroup = document.createElement('div');
        formGroup.className = 'form-group';
        const label = document.createElement('label');
        label.textContent = config.title;
        formGroup.appendChild(label);
        const inputGroup = document.createElement('div');
        inputGroup.className = 'input-group';
        const minInput = document.createElement('input');
        minInput.type = 'number';
        minInput.placeholder = 'Mínimo';
        minInput.id = `${paramId}-min-setting`;
        const maxInput = document.createElement('input');
        maxInput.type = 'number';
        maxInput.placeholder = 'Máximo';
        maxInput.id = `${paramId}-max-setting`;
        inputGroup.appendChild(minInput);
        inputGroup.appendChild(maxInput);
        formGroup.appendChild(inputGroup);
        form.appendChild(formGroup);
    }
}

function processRawData(rawData, dataKey) {
    const processed = { data: [] };
    rawData.forEach(entry => {
        if (!entry.timestamp || typeof entry[dataKey] !== 'number' || isNaN(entry[dataKey])) return;
        processed.data.push({
            x: new Date(entry.timestamp), // Usar new Date() directamente
            y: entry[dataKey]
        });
    });
    return processed;
}

function showToastNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'toast-notification';
    notification.textContent = message;
    document.body.appendChild(notification);

    // Force a reflow to enable the transition
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);

    // Hide and remove the notification after 3 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 500); // Wait for the fade-out transition to finish
    }, 3000);
}

function setupChangePasswordModal() {
    const modal = document.getElementById('change-password-modal');
    const closeBtn = document.getElementById('password-close-btn');
    const submitBtn = document.getElementById('password-submit-btn');
    const oldPasswordInput = document.getElementById('old-password-input');
    const newPasswordInput = document.getElementById('new-password-input');
    const confirmPasswordInput = document.getElementById('confirm-password-input');
    const errorMsg = document.getElementById('password-error-msg');

    const clearForm = () => {
        oldPasswordInput.value = '';
        newPasswordInput.value = '';
        confirmPasswordInput.value = '';
        errorMsg.textContent = '';
    };

    closeBtn.onclick = () => {
        modal.style.display = 'none';
        clearForm();
    }

    window.addEventListener('click', (event) => {
        if (event.target == modal) {
            modal.style.display = 'none';
            clearForm();
        }
    });

    submitBtn.onclick = () => {
        const oldPassword = oldPasswordInput.value;
        const newPassword = newPasswordInput.value;
        const confirmPassword = confirmPasswordInput.value;
        const storedPassword = localStorage.getItem(PASSWORD_KEY) || '123';

        if (!oldPassword || !newPassword || !confirmPassword) {
            errorMsg.textContent = 'Por favor, rellene todos los campos.';
            return;
        }

        if (oldPassword !== storedPassword) {
            errorMsg.textContent = 'La contraseña antigua es incorrecta.';
            return;
        }

        if (newPassword.length < 4) {
            errorMsg.textContent = 'La nueva contraseña debe tener al menos 4 caracteres.';
            return;
        }

        if (newPassword !== confirmPassword) {
            errorMsg.textContent = 'Las nuevas contraseñas no coinciden.';
            return;
        }

        localStorage.setItem(PASSWORD_KEY, newPassword);
        modal.style.display = 'none';
        clearForm();
        showToastNotification('Contraseña actualizada correctamente.');
    };
}}