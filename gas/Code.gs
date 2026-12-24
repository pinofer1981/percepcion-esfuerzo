/**
 * Google Apps Script Web App Backend — Percepción del Esfuerzo (RPE)
 * Corporación Deportiva Área Chica
 *
 * Despliegue recomendado (sin mensajes de advertencia en el formulario):
 *   1. En Google Sheets: Extensiones -> Apps Script.
 *   2. Pegar este código en Code.gs.
 *   3. Implementar -> Nueva implementación -> Tipo: Aplicación web.
 *   4. Ejecutar como: Yo (propietario de la hoja).
 *   5. Quién tiene acceso: Cualquier persona.
 *   6. Copiar la URL de la aplicación web (/exec) y pegarla en app.js (API_URL).
 */

const SPREADSHEET_ID = '1_5WjQ-nEzfqh-1G4qVQgCWzts2nSCZ_BNopv65_KvJ8';
const SHEET_DEPORTISTAS = 'Deportistas';
const SHEET_RPEAC = 'RPEAC';
const SHEET_CONFIG = 'Configuracion';

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'init';

    if (action === 'init') {
      return jsonResponse(getInitData());
    }

    if (action === 'login') {
      const equipo = (e.parameter.equipo || '').trim();
      const nuip = (e.parameter.nuip || '').trim();
      return jsonResponse(authenticateAthlete(equipo, nuip));
    }

    if (action === 'history') {
      const nuip = (e.parameter.nuip || '').trim();
      const from = (e.parameter.from || '').trim();
      const to = (e.parameter.to || '').trim();
      return jsonResponse(getAthleteHistory(nuip, from, to));
    }

    return jsonResponse({ ok: false, error: 'Acción GET no válida.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action || 'submit';

    if (action === 'login') {
      return jsonResponse(authenticateAthlete(String(body.equipo || '').trim(), String(body.nuip || '').trim()));
    }

    if (action === 'submit') {
      return jsonResponse(submitRpeRecord(body));
    }

    return jsonResponse({ ok: false, error: 'Acción POST no válida.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function getSpreadsheet() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function getClubName(ss) {
  const sheet = ss.getSheetByName(SHEET_CONFIG);
  if (!sheet) return 'Corporación Deportiva Área Chica';
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const clubColIdx = headers.findIndex(h => String(h).trim().toLowerCase() === 'club');
  if (clubColIdx === -1) return 'Corporación Deportiva Área Chica';
  const clubVal = sheet.getRange(2, clubColIdx + 1).getValue();
  return String(clubVal || 'Corporación Deportiva Área Chica').trim();
}

function getDeportistasData(ss) {
  const sheet = ss.getSheetByName(SHEET_DEPORTISTAS);
  if (!sheet) throw new Error('No se encontró la hoja Deportistas.');

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2) return [];

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(h => String(h).trim());

  const idxNuip = headers.indexOf('NUIP');
  const idxEstado = headers.indexOf('Estado');
  const idxNombre = headers.indexOf('Deportistas');
  const idxEquipo = headers.indexOf('Equipo');

  if (idxNuip === -1 || idxNombre === -1 || idxEquipo === -1) {
    throw new Error('Columnas requeridas (NUIP, Deportistas, Equipo) no encontradas en Deportistas.');
  }

  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const nuip = String(row[idxNuip] || '').trim();
    const nombre = String(row[idxNombre] || '').trim();
    const equipo = String(row[idxEquipo] || '').trim();
    const estado = idxEstado !== -1 ? String(row[idxEstado] || '').trim() : 'Activo';

    if (!nuip || !nombre || !equipo) continue;
    if (estado && estado.toLowerCase() !== 'activo') continue;

    list.push({ nuip, nombre, equipo, estado });
  }
  return list;
}

function getNextRpeCode(sheet) {
  const lastRow = sheet.getLastRow();
  let maxNum = 0;

  if (lastRow >= 2) {
    const codes = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    for (let i = 0; i < codes.length; i++) {
      const val = String(codes[i][0] || '').trim().toUpperCase();
      const match = val.match(/^PE(\d{4,})$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
  }

  const nextNum = maxNum + 1;
  return 'PE' + String(nextNum).padStart(4, '0');
}

function getInitData() {
  const ss = getSpreadsheet();
  const club = getClubName(ss);
  const deportistas = getDeportistasData(ss);

  const equiposSet = new Set();
  const deportistasPorEquipo = {};

  deportistas.forEach(d => {
    equiposSet.add(d.equipo);
    if (!deportistasPorEquipo[d.equipo]) {
      deportistasPorEquipo[d.equipo] = [];
    }
    deportistasPorEquipo[d.equipo].push(d.nombre);
  });

  const equipos = Array.from(equiposSet).sort((a, b) => a.localeCompare(b, 'es'));
  Object.keys(deportistasPorEquipo).forEach(eq => {
    deportistasPorEquipo[eq].sort((a, b) => a.localeCompare(b, 'es'));
  });

  const rpeSheet = ss.getSheetByName(SHEET_RPEAC);
  const nextCodigo = rpeSheet ? getNextRpeCode(rpeSheet) : 'PE0001';

  return {
    ok: true,
    club: club,
    equipos: equipos,
    deportistasPorEquipo: deportistasPorEquipo,
    nextCodigo: nextCodigo
  };
}

function getSlotInfo(date) {
  const tz = 'America/Bogota';
  const dateIso = Utilities.formatDate(date, tz, 'yyyy-MM-dd');
  const hh = parseInt(Utilities.formatDate(date, tz, 'HH'), 10);
  const mm = parseInt(Utilities.formatDate(date, tz, 'mm'), 10);
  const totalMinutes = hh * 60 + mm;
  const isAm = totalMinutes <= 12 * 60; // 00:00 a 12:00
  return {
    dateIso: dateIso,
    slot: isAm ? 'AM' : 'PM',
    slotLabel: isAm ? '00:00 - 12:00' : '12:01 - 23:59'
  };
}

function hasSubmissionInSlot(rpeSheet, nuip, nombre, targetDateIso, targetSlot) {
  if (!rpeSheet) return false;
  const lastRow = rpeSheet.getLastRow();
  if (lastRow < 2) return false;

  const tz = 'America/Bogota';
  const targetName = String(nombre || '').trim().toLowerCase();
  const rows = rpeSheet.getRange(2, 1, lastRow - 1, 5).getValues();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowName = String(row[3] || '').trim().toLowerCase();
    const rowNuip = String(row[4] || '').trim();
    const sameAthlete = rowNuip === nuip || (targetName && rowName === targetName);
    if (!sameAthlete) continue;

    const ts = row[0];
    if (!(ts instanceof Date) || isNaN(ts.getTime())) continue;

    const rowSlot = getSlotInfo(ts);
    if (rowSlot.dateIso === targetDateIso && rowSlot.slot === targetSlot) {
      return true;
    }
  }
  return false;
}

function authenticateAthlete(equipo, nuip) {
  if (!equipo) {
    return { ok: false, error: 'Selecciona un equipo.' };
  }
  if (!/^\d{10}$/.test(nuip)) {
    return { ok: false, error: 'El documento NUIP debe tener exactamente 10 dígitos numéricos.' };
  }

  const ss = getSpreadsheet();
  const deportistas = getDeportistasData(ss);
  const found = deportistas.find(d => d.nuip === nuip && d.equipo === equipo);

  if (!found) {
    const otherTeam = deportistas.find(d => d.nuip === nuip);
    if (otherTeam) {
      return {
        ok: false,
        error: 'El NUIP ingresado pertenece a otro equipo. Verifica el equipo seleccionado.'
      };
    }
    return {
      ok: false,
      error: 'No se encontró un deportista activo con ese NUIP en el equipo seleccionado.'
    };
  }

  const rpeSheet = ss.getSheetByName(SHEET_RPEAC);
  const nextCodigo = rpeSheet ? getNextRpeCode(rpeSheet) : 'PE0001';
  const nowSlot = getSlotInfo(new Date());
  const alreadySubmittedSlot = hasSubmissionInSlot(
    rpeSheet,
    found.nuip,
    found.nombre,
    nowSlot.dateIso,
    nowSlot.slot
  );

  return {
    ok: true,
    deportista: found,
    nextCodigo: nextCodigo,
    alreadySubmittedSlot: alreadySubmittedSlot,
    currentSlot: nowSlot.slot,
    slotLabel: nowSlot.slotLabel
  };
}

function parseLocalDate(yyyyMmDd) {
  if (!yyyyMmDd || !/^\d{4}-\d{2}-\d{2}$/.test(yyyyMmDd)) {
    return new Date();
  }
  const parts = yyyyMmDd.split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0);
}

function submitRpeRecord(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const equipo = String(payload.equipo || '').trim();
    const nuip = String(payload.nuip || '').trim();

    if (!equipo || !/^\d{10}$/.test(nuip)) {
      return { ok: false, error: 'Datos de autenticación inválidos.' };
    }

    const ss = getSpreadsheet();
    const deportistas = getDeportistasData(ss);
    const athlete = deportistas.find(d => d.nuip === nuip && d.equipo === equipo);

    if (!athlete) {
      return { ok: false, error: 'Deportista no verificado en la tabla Deportistas.' };
    }

    const rpeSheet = ss.getSheetByName(SHEET_RPEAC);
    if (!rpeSheet) {
      return { ok: false, error: 'No se encontró la hoja RPEAC.' };
    }

    const now = new Date();
    const nowSlot = getSlotInfo(now);
    if (hasSubmissionInSlot(rpeSheet, athlete.nuip, athlete.nombre, nowSlot.dateIso, nowSlot.slot)) {
      return {
        ok: false,
        alreadySubmitted: true,
        currentSlot: nowSlot.slot,
        slotLabel: nowSlot.slotLabel,
        error: `Ya registraste un formulario en esta jornada (${nowSlot.slotLabel}).`
      };
    }

    const borg = parseInt(payload.borg, 10);
    if (isNaN(borg) || borg < 1 || borg > 10) {
      return { ok: false, error: 'El esfuerzo de la sesión (Borg) debe estar entre 1 y 10.' };
    }

    const seguimientoBand = payload.seguimientoBand ? 'Si' : 'No';
    const fechaEntrenamiento = parseLocalDate(String(payload.fechaEntrenamiento || ''));

    // Encontrar la primera fila realmente vacía en la columna A (para no escribir debajo de filas vacías con formato)
    const colA = rpeSheet.getRange(1, 1, rpeSheet.getMaxRows(), 1).getValues();
    let targetRow = 2;
    for (let i = colA.length - 1; i >= 1; i--) {
      if (colA[i][0] !== '' && colA[i][0] !== null) {
        targetRow = i + 2;
        break;
      }
    }

    const codigoRpe = getNextRpeCode(rpeSheet);
    const nuipFormula = `=IF(D${targetRow}="";"";XLOOKUP(D${targetRow};Deportistas[Deportistas];Deportistas[NUIP];0))`;

    let tiempo = '';
    let distancia = '';
    let rcMedia = '';
    let rcMax = '';
    let ritmoMedia = '';
    let ritmoMax = '';
    let pasos = '';

    if (seguimientoBand === 'Si') {
      tiempo = Number(payload.tiempoEntrenamiento);
      distancia = Number(payload.distanciaRecorrida);
      rcMedia = Math.round(Number(payload.rcMedia));
      rcMax = Math.round(Number(payload.rcMaxima));
      ritmoMedia = Number(payload.ritmoMedia);
      ritmoMax = Number(payload.ritmoMaximo);
      pasos = Math.round(Number(payload.pasosTotales));

      if (
        isNaN(tiempo) || isNaN(distancia) ||
        isNaN(rcMedia) || isNaN(rcMax) ||
        isNaN(ritmoMedia) || isNaN(ritmoMax) ||
        isNaN(pasos)
      ) {
        return { ok: false, error: 'Completa todos los campos numéricos del Seguimiento Band.' };
      }
    }

    const rowValues = [[
      now,                  // A: Marca temporal
      codigoRpe,            // B: Codigo RPE (PE0001...)
      athlete.equipo,       // C: Equipo
      athlete.nombre,       // D: Deportistas
      nuipFormula,          // E: NUIP (fórmula tabla RPE)
      fechaEntrenamiento,   // F: Fecha Entrenamiento
      borg,                 // G: Esfuerzo de la Sesión (Escala de Borg)
      seguimientoBand,      // H: Seguimiento Band (Si / No)
      tiempo,               // I: Tiempo Entrenamiento (Min)
      distancia,            // J: Distancia Recorrida en (Km)
      rcMedia,              // K: Ritmo Cardiaco (LPM) Media
      rcMax,                // L: Ritmo Cardiaco (LPM) Maxima
      ritmoMedia,           // M: Ritmo Media
      ritmoMax,             // N: Ritmo Maximo
      pasos                 // O: Pasos Totales
    ]];

    rpeSheet.getRange(targetRow, 1, 1, 15).setValues(rowValues);

    return {
      ok: true,
      codigoRpe: codigoRpe,
      row: targetRow,
      message: 'Registro guardado correctamente.'
    };
  } finally {
    lock.releaseLock();
  }
}

function formatIsoDateLocal(val) {
  if (!val) return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return isoMatch[0];
  const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }
  return '';
}

function toNullableNumber(val) {
  if (val === '' || val === null || val === undefined) return null;
  if (typeof val === 'number') return isNaN(val) ? null : val;
  const cleaned = String(val).replace(/[^\d.,-]/g, '').replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return isNaN(num) ? null : num;
}

function getAthleteHistory(nuip, fromDate, toDate) {
  if (!/^\d{10}$/.test(nuip)) {
    return { ok: false, error: 'NUIP inválido para consultar historial.' };
  }

  const ss = getSpreadsheet();
  const deportistas = getDeportistasData(ss);
  const athlete = deportistas.find(d => d.nuip === nuip);
  const athleteName = athlete ? athlete.nombre.toLowerCase() : '';

  const rpeSheet = ss.getSheetByName(SHEET_RPEAC);
  if (!rpeSheet) {
    return { ok: false, error: 'No se encontró la hoja RPEAC.' };
  }

  const lastRow = rpeSheet.getLastRow();
  if (lastRow < 2) {
    return { ok: true, records: [] };
  }

  const values = rpeSheet.getRange(2, 1, lastRow - 1, 15).getValues();
  const records = [];

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const rowName = String(row[3] || '').trim().toLowerCase();
    const rowNuip = String(row[4] || '').trim();

    const matchesAthlete =
      rowNuip === nuip || (athleteName && rowName === athleteName);
    if (!matchesAthlete) continue;

    const fechaIso = formatIsoDateLocal(row[5]) || formatIsoDateLocal(row[0]);
    if (!fechaIso) continue;

    if (fromDate && fechaIso < fromDate) continue;
    if (toDate && fechaIso > toDate) continue;

    const borg = toNullableNumber(row[6]);
    if (borg === null) continue;

    const bandRaw = String(row[7] || '').trim().toLowerCase();
    const seguimientoBand = bandRaw === 'si' || bandRaw === 'sí' || bandRaw === 'true';

    records.push({
      fecha: fechaIso,
      codigoRpe: String(row[1] || '').trim(),
      equipo: String(row[2] || '').trim(),
      borg: borg,
      seguimientoBand: seguimientoBand ? 'Si' : 'No',
      tiempo: toNullableNumber(row[8]),
      distancia: toNullableNumber(row[9]),
      rcMedia: toNullableNumber(row[10]),
      rcMax: toNullableNumber(row[11]),
      ritmoMedia: toNullableNumber(row[12]),
      ritmoMax: toNullableNumber(row[13]),
      pasos: toNullableNumber(row[14])
    });
  }

  records.sort((a, b) => a.fecha.localeCompare(b.fecha));

  return {
    ok: true,
    deportista: athlete || { nuip, nombre: '' },
    records: records
  };
}
