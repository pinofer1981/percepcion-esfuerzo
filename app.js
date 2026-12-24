/**
 * Percepción del Esfuerzo (RPE) — Frontend GitHub Pages
 * Corporación Deportiva Área Chica
 *
 * INSTRUCCIÓN:
 * Pega aquí la URL de tu Google Apps Script publicado como Aplicación Web (/exec):
 */
const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbwbRLDgD-FR5DRSyp0z8263eL1q0-zTbmtpUhikRLu2bGX1t4DeFsGMepGRyKZ3D-V-/exec';

const params = new URLSearchParams(window.location.search);
const API_URL = (params.get('api') || DEFAULT_API_URL).trim();

const FALLBACK_EQUIPOS = [
  '2011 Desarrollo',
  '2011 Evolución',
  '2011 Formación',
  '2012 Desarrollo',
  '2012 Evolución',
  '2013 Desarrollo',
  '2013 Evolución',
  '2014 Desarrollo',
  '2014 Evolución',
  'U15 A',
  'U15 B',
  'U17 A',
  'U17 B'
];

const BORG_LABELS = {
  1: 'Muy muy suave',
  2: 'Muy suave',
  3: 'Suave',
  4: 'Algo duro',
  5: 'Moderado',
  6: 'Algo intenso',
  7: 'Intenso',
  8: 'Muy intenso',
  9: 'Casi máximo',
  10: 'Máximo'
};

const state = {
  club: 'Corporación Deportiva Área Chica',
  equipos: [],
  deportistasPorEquipo: {},
  nextCodigo: 'PE0001',
  athlete: null,
  clockTimer: null,
  borgChart: null,
  bandChart: null
};

// Elementos DOM
const els = {
  clubName: document.getElementById('clubName'),
  configWarning: document.getElementById('configWarning'),

  authCard: document.getElementById('authCard'),
  authForm: document.getElementById('authForm'),
  loginEquipo: document.getElementById('loginEquipo'),
  loginNuip: document.getElementById('loginNuip'),
  authError: document.getElementById('authError'),
  btnIngresar: document.getElementById('btnIngresar'),

  rpeCard: document.getElementById('rpeCard'),
  rpeForm: document.getElementById('rpeForm'),
  btnHistorial: document.getElementById('btnHistorial'),
  btnCambiarDeportista: document.getElementById('btnCambiarDeportista'),

  marcaTemporal: document.getElementById('marcaTemporal'),
  codigoRpe: document.getElementById('codigoRpe'),
  equipo: document.getElementById('equipo'),
  deportista: document.getElementById('deportista'),
  nuip: document.getElementById('nuip'),
  fechaEntrenamiento: document.getElementById('fechaEntrenamiento'),

  borgRange: document.getElementById('borgRange'),
  borgBadge: document.getElementById('borgBadge'),

  seguimientoBand: document.getElementById('seguimientoBand'),
  bandFieldsSection: document.getElementById('bandFieldsSection'),

  tiempoEntrenamiento: document.getElementById('tiempoEntrenamiento'),
  distanciaRecorrida: document.getElementById('distanciaRecorrida'),
  rcMedia: document.getElementById('rcMedia'),
  rcMaxima: document.getElementById('rcMaxima'),
  ritmoMedia: document.getElementById('ritmoMedia'),
  ritmoMaximo: document.getElementById('ritmoMaximo'),
  pasosTotales: document.getElementById('pasosTotales'),

  formError: document.getElementById('formError'),
  formSuccess: document.getElementById('formSuccess'),
  btnEnviar: document.getElementById('btnEnviar'),

  postSubmitPanel: document.getElementById('postSubmitPanel'),
  postSubmitTitle: document.getElementById('postSubmitTitle'),
  postSubmitMessage: document.getElementById('postSubmitMessage'),
  btnVerHistorialPost: document.getElementById('btnVerHistorialPost'),

  historyCard: document.getElementById('historyCard'),
  historyAthleteLabel: document.getElementById('historyAthleteLabel'),
  btnVolverFormulario: document.getElementById('btnVolverFormulario'),
  historyFilterForm: document.getElementById('historyFilterForm'),
  histFrom: document.getElementById('histFrom'),
  histTo: document.getElementById('histTo'),
  btnConsultarHistorial: document.getElementById('btnConsultarHistorial'),
  presetChips: document.querySelectorAll('.preset-chip'),
  historyError: document.getElementById('historyError'),
  historyEmpty: document.getElementById('historyEmpty'),
  historyContent: document.getElementById('historyContent'),
  kpiSesiones: document.getElementById('kpiSesiones'),
  kpiBorgAvg: document.getElementById('kpiBorgAvg'),
  kpiTiempoTotal: document.getElementById('kpiTiempoTotal'),
  kpiDistanciaTotal: document.getElementById('kpiDistanciaTotal'),
  borgChartCanvas: document.getElementById('borgChart'),
  bandChartBox: document.getElementById('bandChartBox'),
  bandChartCanvas: document.getElementById('bandChart'),
  historyTableBody: document.getElementById('historyTableBody')
};

function setButtonLoading(button, isLoading) {
  const spinner = button.querySelector('.btn__spinner');
  button.disabled = isLoading;
  if (spinner) {
    spinner.classList.toggle('hidden', !isLoading);
  }
}

function showAlert(el, message) {
  el.textContent = message;
  el.classList.remove('hidden');
}

function hideAlert(el) {
  el.textContent = '';
  el.classList.add('hidden');
}

function formatNowTimestamp(date = new Date()) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
}

function getTodayIsoDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function startTimestampClock() {
  stopTimestampClock();
  els.marcaTemporal.value = formatNowTimestamp();
  state.clockTimer = setInterval(() => {
    els.marcaTemporal.value = formatNowTimestamp();
  }, 1000);
}

function stopTimestampClock() {
  if (state.clockTimer) {
    clearInterval(state.clockTimer);
    state.clockTimer = null;
  }
}

function populateEquipoSelect(selectEl, equipos, selectedValue = '') {
  selectEl.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecciona un equipo...';
  selectEl.appendChild(placeholder);

  equipos.forEach((eq) => {
    const opt = document.createElement('option');
    opt.value = eq;
    opt.textContent = eq;
    if (eq === selectedValue) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

function populateDeportistaSelect(equipo, selectedNombre = '') {
  els.deportista.innerHTML = '';
  const baseList = Array.isArray(state.deportistasPorEquipo[equipo])
    ? [...state.deportistasPorEquipo[equipo]]
    : [];

  if (selectedNombre && !baseList.includes(selectedNombre)) {
    baseList.unshift(selectedNombre);
  }

  if (baseList.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '—';
    els.deportista.appendChild(opt);
    return;
  }

  baseList.forEach((nombre) => {
    const opt = document.createElement('option');
    opt.value = nombre;
    opt.textContent = nombre;
    if (nombre === selectedNombre) opt.selected = true;
    els.deportista.appendChild(opt);
  });

  if (selectedNombre) {
    els.deportista.value = selectedNombre;
  }
}

function updateBorgDisplay() {
  const val = Number(els.borgRange.value || 5);
  const label = BORG_LABELS[val] || '';
  els.borgBadge.textContent = `${val} · ${label}`;
}

function updateBandVisibility() {
  const isOn = els.seguimientoBand.checked;
  els.seguimientoBand.setAttribute('aria-checked', String(isOn));
  els.bandFieldsSection.classList.toggle('hidden', !isOn);
  els.bandFieldsSection.setAttribute('aria-hidden', String(!isOn));

  const bandInputs = [
    els.tiempoEntrenamiento,
    els.distanciaRecorrida,
    els.rcMedia,
    els.rcMaxima,
    els.ritmoMedia,
    els.ritmoMaximo,
    els.pasosTotales
  ];

  bandInputs.forEach((input) => {
    input.required = isOn;
    if (!isOn) {
      input.value = '';
    }
  });
}

async function loadInitialData() {
  if (!API_URL) {
    els.configWarning.classList.remove('hidden');
    state.equipos = FALLBACK_EQUIPOS;
    populateEquipoSelect(els.loginEquipo, state.equipos);
    populateEquipoSelect(els.equipo, state.equipos);
    return;
  }

  try {
    const res = await fetch(`${API_URL}?action=init`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Error cargando datos iniciales.');

    state.club = data.club || state.club;
    state.equipos = Array.isArray(data.equipos) && data.equipos.length ? data.equipos : FALLBACK_EQUIPOS;
    state.deportistasPorEquipo = data.deportistasPorEquipo || {};
    state.nextCodigo = data.nextCodigo || 'PE0001';

    els.clubName.textContent = state.club;
    populateEquipoSelect(els.loginEquipo, state.equipos);
    populateEquipoSelect(els.equipo, state.equipos);
  } catch (err) {
    state.equipos = FALLBACK_EQUIPOS;
    populateEquipoSelect(els.loginEquipo, state.equipos);
    populateEquipoSelect(els.equipo, state.equipos);
    showAlert(
      els.authError,
      'No se pudo conectar con Google Sheets para cargar los equipos. Verifica la conexión o la URL del script.'
    );
  }
}

function getCurrentSlotInfo() {
  const now = new Date();
  const dateIso = getTodayIsoDate();
  const totalMinutes = now.getHours() * 60 + now.getMinutes();
  const isAm = totalMinutes <= 12 * 60;
  return {
    dateIso,
    slot: isAm ? 'AM' : 'PM',
    slotLabel: isAm ? '00:00 - 12:00' : '12:01 - 23:59'
  };
}

function getSlotStorageKey(nuip, slotInfo) {
  return `rpe_submitted_${nuip}_${slotInfo.dateIso}_${slotInfo.slot}`;
}

function hasLocalSlotSubmission(nuip) {
  try {
    const info = getCurrentSlotInfo();
    return localStorage.getItem(getSlotStorageKey(nuip, info)) === '1';
  } catch (e) {
    return false;
  }
}

function markLocalSlotSubmission(nuip) {
  try {
    const info = getCurrentSlotInfo();
    localStorage.setItem(getSlotStorageKey(nuip, info), '1');
  } catch (e) {
    // ignore storage errors
  }
}

function showPostSubmitState(title, message) {
  stopTimestampClock();
  els.rpeForm.classList.add('hidden');
  els.btnHistorial.classList.remove('hidden');
  els.postSubmitTitle.textContent = title;
  els.postSubmitMessage.textContent = message;
  els.postSubmitPanel.classList.remove('hidden');
}

function enterFormWithAthlete(athlete, nextCodigo, slotInfo = {}) {
  state.athlete = athlete;
  state.nextCodigo = nextCodigo || state.nextCodigo;

  if (athlete.equipo && !state.equipos.includes(athlete.equipo)) {
    state.equipos = [...state.equipos, athlete.equipo];
  }

  const localSlot = getCurrentSlotInfo();
  const slotLabel = slotInfo.slotLabel || localSlot.slotLabel;
  const alreadySubmitted = Boolean(slotInfo.alreadySubmittedSlot) || hasLocalSlotSubmission(athlete.nuip);

  hideAlert(els.formError);
  hideAlert(els.formSuccess);

  els.authCard.classList.add('hidden');
  els.rpeCard.classList.remove('hidden');

  if (alreadySubmitted) {
    showPostSubmitState(
      'Registro de jornada completado',
      `${athlete.nombre}, ya registraste tu formulario en la jornada actual (${slotLabel}). Solo se permite 1 registro de 00:00 a 12:00 y 1 registro de 12:01 a 23:59 el mismo día.`
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  // Mostrar formulario y ocultar botón Historial hasta que envíe
  els.postSubmitPanel.classList.add('hidden');
  els.btnHistorial.classList.add('hidden');
  els.rpeForm.classList.remove('hidden');

  els.codigoRpe.value = state.nextCodigo;
  populateEquipoSelect(els.equipo, state.equipos, athlete.equipo);
  els.equipo.value = athlete.equipo || '';
  populateDeportistaSelect(athlete.equipo, athlete.nombre);
  els.nuip.value = athlete.nuip;
  els.fechaEntrenamiento.value = getTodayIsoDate();

  els.borgRange.value = '5';
  updateBorgDisplay();

  els.seguimientoBand.checked = false;
  updateBandVisibility();

  startTimestampClock();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  hideAlert(els.authError);

  const equipo = els.loginEquipo.value.trim();
  const nuip = els.loginNuip.value.trim();

  if (!equipo) {
    showAlert(els.authError, 'Por favor selecciona tu equipo.');
    els.loginEquipo.focus();
    return;
  }

  if (!/^\d{10}$/.test(nuip)) {
    showAlert(els.authError, 'El documento (NUIP) debe tener exactamente 10 dígitos numéricos.');
    els.loginNuip.focus();
    return;
  }

  if (!API_URL) {
    // Modo vista previa sin Apps Script configurado
    enterFormWithAthlete(
      {
        equipo,
        nombre: 'Deportista Demo (Vista Previa)',
        nuip
      },
      'PE0001'
    );
    return;
  }

  setButtonLoading(els.btnIngresar, true);
  try {
    const url = `${API_URL}?action=login&equipo=${encodeURIComponent(equipo)}&nuip=${encodeURIComponent(nuip)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data.ok || !data.deportista) {
      showAlert(els.authError, data.error || 'No se pudo validar el deportista.');
      return;
    }

    enterFormWithAthlete(data.deportista, data.nextCodigo, {
      alreadySubmittedSlot: data.alreadySubmittedSlot,
      slotLabel: data.slotLabel
    });
  } catch (err) {
    showAlert(els.authError, 'Error de red al validar el ingreso. Intenta nuevamente.');
  } finally {
    setButtonLoading(els.btnIngresar, false);
  }
}

function validateBandNumbers() {
  const fields = [
    { el: els.tiempoEntrenamiento, label: 'Tiempo Entrenamiento (Min)', integer: false },
    { el: els.distanciaRecorrida, label: 'Distancia Recorrida en (Km)', integer: false },
    { el: els.rcMedia, label: 'Ritmo Cardíaco (LPM) Media', integer: true },
    { el: els.rcMaxima, label: 'Ritmo Cardíaco (LPM) Máxima', integer: true },
    { el: els.ritmoMedia, label: 'Ritmo Media', integer: false },
    { el: els.ritmoMaximo, label: 'Ritmo Máximo', integer: false },
    { el: els.pasosTotales, label: 'Pasos Totales', integer: true }
  ];

  for (const f of fields) {
    const raw = f.el.value.trim();
    if (raw === '') {
      f.el.focus();
      return `Completa el campo "${f.label}".`;
    }
    const num = Number(raw);
    if (isNaN(num) || num < 0) {
      f.el.focus();
      return `El campo "${f.label}" debe ser un número válido mayor o igual a 0.`;
    }
    if (f.integer && !Number.isInteger(num)) {
      f.el.focus();
      return `El campo "${f.label}" debe ser un número entero sin decimales.`;
    }
  }
  return null;
}

async function handleRpeSubmit(e) {
  e.preventDefault();
  hideAlert(els.formError);
  hideAlert(els.formSuccess);

  if (!state.athlete) {
    showAlert(els.formError, 'Sesión no válida. Por favor vuelve a ingresar.');
    return;
  }

  const fechaEntrenamiento = els.fechaEntrenamiento.value;
  if (!fechaEntrenamiento) {
    showAlert(els.formError, 'Selecciona la Fecha de Entrenamiento.');
    els.fechaEntrenamiento.focus();
    return;
  }

  const borg = parseInt(els.borgRange.value, 10);
  if (isNaN(borg) || borg < 1 || borg > 10) {
    showAlert(els.formError, 'El Esfuerzo de la Sesión (Borg) debe estar entre 1 y 10.');
    return;
  }

  const seguimientoBand = els.seguimientoBand.checked;
  if (seguimientoBand) {
    const bandErr = validateBandNumbers();
    if (bandErr) {
      showAlert(els.formError, bandErr);
      return;
    }
  }

  const payload = {
    action: 'submit',
    equipo: state.athlete.equipo,
    nuip: state.athlete.nuip,
    deportista: state.athlete.nombre,
    fechaEntrenamiento,
    borg,
    seguimientoBand,
    tiempoEntrenamiento: seguimientoBand ? Number(els.tiempoEntrenamiento.value) : null,
    distanciaRecorrida: seguimientoBand ? Number(els.distanciaRecorrida.value) : null,
    rcMedia: seguimientoBand ? parseInt(els.rcMedia.value, 10) : null,
    rcMaxima: seguimientoBand ? parseInt(els.rcMaxima.value, 10) : null,
    ritmoMedia: seguimientoBand ? Number(els.ritmoMedia.value) : null,
    ritmoMaximo: seguimientoBand ? Number(els.ritmoMaximo.value) : null,
    pasosTotales: seguimientoBand ? parseInt(els.pasosTotales.value, 10) : null
  };

  if (!API_URL) {
    showAlert(
      els.formSuccess,
      `Vista previa: registro ${els.codigoRpe.value} validado correctamente para ${state.athlete.nombre}. Configura API_URL en app.js para guardarlo en RPEAC.`
    );
    return;
  }

  setButtonLoading(els.btnEnviar, true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!data.ok) {
      if (data.alreadySubmitted) {
        markLocalSlotSubmission(state.athlete.nuip);
        showPostSubmitState(
          'Registro de jornada completado',
          data.error || 'Ya registraste un formulario en esta jornada.'
        );
        return;
      }
      showAlert(els.formError, data.error || 'No se pudo guardar el registro.');
      return;
    }

    markLocalSlotSubmission(state.athlete.nuip);
    const slotInfo = getCurrentSlotInfo();
    showPostSubmitState(
      'Guardado Exitosamente',
      `Tu registro (${data.codigoRpe}) para ${state.athlete.nombre} fue guardado en la jornada ${slotInfo.slotLabel}.`
    );
  } catch (err) {
    showAlert(els.formError, 'Error de conexión al enviar el formulario. Intenta de nuevo.');
  } finally {
    setButtonLoading(els.btnEnviar, false);
  }
}

function handleSwitchAthlete() {
  stopTimestampClock();
  state.athlete = null;
  els.loginNuip.value = '';
  hideAlert(els.authError);
  hideAlert(els.formError);
  hideAlert(els.formSuccess);
  hideAlert(els.historyError);
  els.historyCard.classList.add('hidden');
  els.rpeCard.classList.add('hidden');
  els.authCard.classList.remove('hidden');
  els.loginNuip.focus();
}

function getDateDaysAgoIso(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function openHistoryView() {
  if (!state.athlete) return;
  els.historyAthleteLabel.textContent = `${state.athlete.nombre} · ${state.athlete.equipo} · NUIP ${state.athlete.nuip}`;
  els.histTo.value = getTodayIsoDate();
  els.histFrom.value = getDateDaysAgoIso(30);

  els.presetChips.forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.days === '30');
  });

  els.rpeCard.classList.add('hidden');
  els.historyCard.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  fetchAndRenderHistory();
}

function closeHistoryView() {
  els.historyCard.classList.add('hidden');
  els.rpeCard.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderHistoryCharts(records) {
  if (typeof Chart === 'undefined') return;

  const labels = records.map((r) => r.fecha);
  const borgValues = records.map((r) => r.borg);
  const borgColors = borgValues.map((v) => {
    if (v >= 8) return '#DC2626';
    if (v >= 5) return '#0284C7';
    return '#153E7E';
  });

  if (state.borgChart) {
    state.borgChart.destroy();
  }

  state.borgChart = new Chart(els.borgChartCanvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Esfuerzo Borg (1–10)',
          data: borgValues,
          backgroundColor: borgColors,
          borderRadius: 6,
          maxBarThickness: 36
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          max: 10,
          ticks: { stepSize: 1 }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });

  const bandRecords = records.filter((r) => r.seguimientoBand === 'Si');
  if (state.bandChart) {
    state.bandChart.destroy();
    state.bandChart = null;
  }

  if (bandRecords.length === 0) {
    els.bandChartBox.classList.add('hidden');
    return;
  }

  els.bandChartBox.classList.remove('hidden');
  state.bandChart = new Chart(els.bandChartCanvas, {
    type: 'line',
    data: {
      labels: bandRecords.map((r) => r.fecha),
      datasets: [
        {
          label: 'Tiempo (Min)',
          data: bandRecords.map((r) => r.tiempo),
          borderColor: '#0B2249',
          backgroundColor: 'rgba(11, 34, 73, 0.12)',
          tension: 0.3,
          yAxisID: 'y'
        },
        {
          label: 'Distancia (Km)',
          data: bandRecords.map((r) => r.distancia),
          borderColor: '#0284C7',
          backgroundColor: 'rgba(2, 132, 199, 0.15)',
          tension: 0.3,
          yAxisID: 'y1'
        },
        {
          label: 'FC Media (LPM)',
          data: bandRecords.map((r) => r.rcMedia),
          borderColor: '#DC2626',
          backgroundColor: 'rgba(220, 38, 38, 0.12)',
          tension: 0.3,
          yAxisID: 'y'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        y: {
          type: 'linear',
          position: 'left',
          beginAtZero: true,
          title: { display: true, text: 'Min / LPM' }
        },
        y1: {
          type: 'linear',
          position: 'right',
          beginAtZero: true,
          grid: { drawOnChartArea: false },
          title: { display: true, text: 'Km' }
        }
      }
    }
  });
}

function renderHistoryView(records) {
  els.historyTableBody.innerHTML = '';

  if (!records || records.length === 0) {
    els.historyContent.classList.add('hidden');
    els.historyEmpty.classList.remove('hidden');
    return;
  }

  els.historyEmpty.classList.add('hidden');
  els.historyContent.classList.remove('hidden');

  const sesiones = records.length;
  const borgAvg = (records.reduce((sum, r) => sum + (r.borg || 0), 0) / sesiones).toFixed(1);
  const tiempoTotal = records.reduce((sum, r) => sum + (r.tiempo || 0), 0);
  const distanciaTotal = records.reduce((sum, r) => sum + (r.distancia || 0), 0);

  els.kpiSesiones.textContent = String(sesiones);
  els.kpiBorgAvg.textContent = `${borgAvg} / 10`;
  els.kpiTiempoTotal.textContent = tiempoTotal > 0 ? tiempoTotal.toFixed(1) : '—';
  els.kpiDistanciaTotal.textContent = distanciaTotal > 0 ? distanciaTotal.toFixed(2) : '—';

  renderHistoryCharts(records);

  // Tabla más reciente primero
  [...records].reverse().forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.fecha}</td>
      <td>${r.codigoRpe || '—'}</td>
      <td><strong>${r.borg}</strong></td>
      <td>${r.seguimientoBand}</td>
      <td>${r.tiempo !== null ? r.tiempo.toFixed(2) : '—'}</td>
      <td>${r.distancia !== null ? r.distancia.toFixed(2) : '—'}</td>
      <td>${r.rcMedia !== null ? r.rcMedia : '—'}</td>
      <td>${r.rcMax !== null ? r.rcMax : '—'}</td>
      <td>${r.pasos !== null ? r.pasos : '—'}</td>
    `;
    els.historyTableBody.appendChild(tr);
  });
}

async function fetchAndRenderHistory() {
  if (!state.athlete) return;
  hideAlert(els.historyError);
  els.historyEmpty.classList.add('hidden');

  const from = els.histFrom.value;
  const to = els.histTo.value;

  if (from && to && from > to) {
    showAlert(els.historyError, 'La fecha inicial no puede ser mayor a la fecha final.');
    return;
  }

  setButtonLoading(els.btnConsultarHistorial, true);
  try {
    const url = `${API_URL}?action=history&nuip=${encodeURIComponent(state.athlete.nuip)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data.ok) {
      if (String(data.error || '').includes('Acción GET no válida')) {
        showAlert(
          els.historyError,
          'Falta actualizar el Google Apps Script con la nueva versión de Code.gs para habilitar el historial.'
        );
      } else {
        showAlert(els.historyError, data.error || 'No se pudo consultar el historial.');
      }
      els.historyContent.classList.add('hidden');
      return;
    }

    renderHistoryView(data.records || []);
  } catch (err) {
    showAlert(els.historyError, 'Error de conexión al consultar el historial.');
  } finally {
    setButtonLoading(els.btnConsultarHistorial, false);
  }
}

// Solo permitir dígitos en NUIP
els.loginNuip.addEventListener('input', () => {
  els.loginNuip.value = els.loginNuip.value.replace(/\D/g, '').slice(0, 10);
});

els.borgRange.addEventListener('input', updateBorgDisplay);
els.seguimientoBand.addEventListener('change', updateBandVisibility);
els.authForm.addEventListener('submit', handleAuthSubmit);
els.rpeForm.addEventListener('submit', handleRpeSubmit);
els.btnCambiarDeportista.addEventListener('click', handleSwitchAthlete);
els.btnHistorial.addEventListener('click', openHistoryView);
els.btnVerHistorialPost.addEventListener('click', openHistoryView);
els.btnVolverFormulario.addEventListener('click', closeHistoryView);

els.historyFilterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  els.presetChips.forEach((c) => c.classList.remove('is-active'));
  fetchAndRenderHistory();
});

els.presetChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const days = chip.dataset.days;
    els.presetChips.forEach((c) => c.classList.toggle('is-active', c === chip));
    els.histTo.value = getTodayIsoDate();
    els.histFrom.value = days === 'all' ? '' : getDateDaysAgoIso(Number(days));
    fetchAndRenderHistory();
  });
});

// Inicialización
updateBorgDisplay();
updateBandVisibility();
loadInitialData();
