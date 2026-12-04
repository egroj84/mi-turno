/* Núcleo: estado, almacenamiento, calendario, horas y nómina. Sin dependencias de interfaz. */
(function (root) {
  'use strict';
  const D = root.DATA;
  const LS_KEY = 'miturno.v1';

  /* Turnos, estados y colores iguales que en la app CUADRANTE (config.turnos y leyenda de CUADRANTE_2027.json) */
  const CUAD_TURNOS = [
    ['M', 'Mañana', '06:00', '14:00', '#1a738c'], ['A', 'Mañana 12 h', '06:00', '18:00', '#0f5566'], ['M1', 'Mañana (M1)', '07:00', '15:00', '#4fb0c8'],
    ['M2', 'Mañana + tarde', '06:00', '22:00', '#2f7d5b'], ['T', 'Tarde', '14:00', '22:00', '#d9a72b'], ['T1', 'Tarde (T1)', '15:00', '23:00', '#e8c25a'],
    ['T2', 'Tarde + noche', '14:00', '06:00', '#c4703a'], ['N', 'Noche', '22:00', '06:00', '#17324d'], ['B', 'Noche 12 h', '18:00', '06:00', '#3b4f7a']
  ];
  const sid = code => 'c_' + code.replace(/[^A-Za-z0-9]/g, '');
  // Estados del día (sin turno): código que se ve, nombre y color de la leyenda del Cuadrante
  const TYPES = {
    V: { code: 'V', name: 'Vacaciones', col: 'oliva' }, P: { code: 'PR', name: 'Permiso retribuido', col: 'verde' }, B: { code: 'IT', name: 'Incapacidad temporal', col: 'amarillo' },
    HS: { code: 'HS', name: 'Horas sindicales', col: 'rojo' }, AP: { code: 'AP', name: 'Asuntos propios', col: '' },
    PNR: { code: 'PNR', name: 'Permiso no retribuido', col: 'cian' }, L: { code: 'L', name: 'Libre', col: '' }
  };
  const BASE_TYPES = JSON.parse(JSON.stringify(TYPES));   // estados de serie (se pueden renombrar, recolorear u ocultar en Ajustes)
  // Colores de la leyenda del Cuadrante: naranja JOTA, amarillo IT, rojo HS, verde PR, oliva VAC, violeta CAMBIO, gris INSPECTOR, cian PNR
  const COLORS = { naranja: '#ffdbb8', amarillo: '#fff1a8', rojo: '#f9cfcf', verde: '#d4f0d8', oliva: '#e8edc2', violeta: '#e3d6fa',   // naranja, oliva y violeta medidos en los PDF del Cuadrante
    gris: '#dfe3e8', cian: '#cfeef4' };
  const COLOR_NAMES = { naranja: 'Jefe de equipo', amarillo: 'IT', rojo: 'HS', verde: 'PR', oliva: 'Vacaciones', violeta: 'Cambio', gris: 'Inspector', cian: 'PNR' };
  const ROLE_BAND = { je: '#f07f1f', insp: '#8b95a1' };   // franja fina arriba de la casilla
  const ROLE_COLOR = { je: 'naranja', insp: 'gris' };

  const defaults = () => ({
    v: 1,
    settings: {
      lang: 'es', ccaa: 'AN', prov: 'MA', localHolidays: [], level: 'vig',
      custom: { base: 0, pel: 0, transp: 0, vest: 0 },
      quinquenios: 0, trienios: 0, otros: 0,
      prorrata: false, contratoTemporal: false, irpf: 10,
      refMes: 162, jornadaAnual: 1782, pin: null, bio: false, manualSeen: false,
      theme: 'auto', style: 'app',   // style: 'app' (el de siempre) | 'ios'
      tip: '', role: 'vs',     // categoría en el cuadrante: 'vs' vigilante | 'je' jefe de equipo | 'insp' inspector (cada día se puede cambiar)
      diasDescanso: 97, horasJornada: 8,
      // Horas que cuenta cada estado (vacío = cálculo automático: IT 1.782/(días del año − 31)). Las vacaciones no computan: rebajan el cómputo del mes.
      stateHours: { V: 0, P: 7.48, B: '', HS: 8, AP: 0, PNR: 0, L: 0, FO: 5 }, stateEdit: {}, customStates: [{ id: 'FO', code: 'FO', name: 'Formación', color: '#e3d6fa', suma: true }], hiddenStates: [], xmas: true,
      importName: '', importClearBlank: true,
      // Código del cuadrante -> id de horario, o V (vacaciones), L (libre), P (permiso), B (baja), '-' (ignorar)
      importMap: Object.assign(Object.fromEntries(CUAD_TURNOS.map(t => [t[0].replace(/[^A-Z0-9]/g, ''), sid(t[0])])), { V: 'V', PR: 'P', IT: 'B', BM: 'B', HS: 'HS', AP: 'AP', PNR: 'PNR', FO: 'FO', L: 'L' })   // BM (baja médica) = IT
    },
    schedules: CUAD_TURNOS.map(([code, name, start, end, color]) => ({ id: sid(code), code, name, color, start, end, brk: 0, gun: false, lead: false })),
    days: {},      // 'YYYY-MM-DD' -> { s:[ids], t: clave de TYPES, bt:'enf'|'acc', c:'código del cuadrante', role:'vs'|'je'|'insp', col: color de la leyenda o 'sin' }
    notes: {},     // 'YYYY-MM-DD' -> { text, files:[fileId] }
    reminders: [], // { id, date, time, text }
    items: [],     // carpeta profesional: { id, cat, title, number, expires, notes, files:[fileId] }
    contacts: [],  // { id, name, phone, role }
    payslips: []   // { id, ym, net, fileId }
  });

  const schedCode = name => (String(name || '').trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 3) || '?');
  // Código que se ve en el calendario: el del cuadrante si el día vino del PDF; si no, el de cada horario
  function dayCode(k) { const c = dayCode0(k), d = state.days[k] || {}; const x = (d.x || []).filter(id => TYPES[id]).map(id => TYPES[id].code); return x.length ? (c ? c + '+' : '') + x.join('+') : c; }
  function dayCode0(k) { const d = state.days[k]; if (!d) return ''; if (d.t && TYPES[d.t]) return TYPES[d.t].code; if (d.c) return d.c; return (d.s || []).map(id => { const sc = state.schedules.find(x => x.id === id); return sc ? (sc.code || schedCode(sc.name)) : ''; }).filter(Boolean).join('/'); }
  function dayRole(k) { const d = state.days[k] || {}; return d.role || state.settings.role || 'vs'; }
  // Color de fondo del día: SOLO V, PR, PNR, HS, IT, jefe de equipo e inspector. Todo lo demás (cambios, fines de semana, festivos…) va sin fondo.
  function dayColor(k, sinRol) {   // sinRol: la app marca el rol con una franja arriba, no con relleno (el PDF sí rellena)
    const d = state.days[k]; if (!d) return '';
    if (d.col === 'sin') return '';
    if (d.t && TYPES[d.t]) return TYPES[d.t].col;
    if (d.s && d.s.length) return sinRol ? '' : ROLE_COLOR[dayRole(k)] || '';
    return '';
  }
  let state = defaults();
  const listeners = [];

  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const s = JSON.parse(raw), d = defaults(), ds = d.settings;     // ds: ajustes por defecto, para completar los que falten de versiones anteriores
        state = Object.assign(d, s);
        state.settings = Object.assign({}, ds, s.settings || {});
        state.settings.custom = Object.assign({}, ds.custom, (s.settings || {}).custom || {});
        state.settings.lang = 'es';
        state.settings.stateHours = Object.assign({}, ds.stateHours, (s.settings || {}).stateHours || {});
        state.settings.stateHours.V = 0;   // las vacaciones nunca computan horas
        if (+state.settings.stateHours.P === 4.78) state.settings.stateHours.P = 7.48;   // corrección v2.3: el PR computa 7,48 h
        state.settings.importMap = Object.assign({}, ds.importMap, (s.settings || {}).importMap || {});
        state.schedules.forEach(sc => { if (!sc.code) sc.code = schedCode(sc.name); });
        if (s.settings && s.settings.lead === 'always' && !s.settings.role) state.settings.role = 'je';
        // Limpieza (v1.8): sin códigos D, DL, DS, HSD, LIB, VAC, BAJA, M/HS, T/HS, N/HS; sin cambios de turno; sin PIN
        ['D', 'DL', 'DS', 'HSD', 'LIB', 'MHS', 'NHS', 'THS', 'VAC', 'BAJA'].forEach(k => delete state.settings.importMap[k]);
        delete state.settings.stateHours.HSD;
        const gone = new Set(state.schedules.filter(x => /\/HS$/.test(x.code || '')).map(x => x.id));
        state.schedules = state.schedules.filter(x => !gone.has(x.id));
        Object.values(state.days).forEach(d => { if (d.s) d.s = d.s.filter(id => !gone.has(id)); if (d.col === 'violeta') delete d.col; if (d.t === 'HSD') d.t = 'L'; });
        state.settings.pin = null; state.settings.bio = false;
        { const st = state.settings, P = (root.DATA || {}).prov || {}; const ok = (P[st.ccaa] || []).some(([k]) => k === st.prov); if (!ok) st.prov = st.ccaa === 'AN' ? 'MA' : ((P[st.ccaa] || [])[0] || [''])[0]; }   // provincia (fiestas locales de su capital) state.settings.level = 'vig';   // única categoría: Vigilante de Seguridad (tabla del convenio)
        if (!state.settings.migFO) {   // v3.9: estado Formación (FO, computa 5 h), una sola vez
          state.settings.migFO = true; const st = state.settings; st.customStates = st.customStates || [];
          if (!st.customStates.some(c => c.code === 'FO')) { st.customStates.push({ id: 'FO', code: 'FO', name: 'Formación', color: '#e3d6fa', suma: true }); st.stateHours.FO = 5; st.importMap.FO = 'FO'; }
        }
        { const fo = (state.settings.customStates || []).find(c => c.id === 'FO'); if (fo && !state.settings.migFOsuma) { fo.suma = true; state.settings.migFOsuma = true; } }   // FO se suma al turno
        { const sumaIds = new Set((state.settings.customStates || []).filter(c => c.suma).map(c => c.id));   // v3.11: FO sola en día libre → L + FO
          Object.values(state.days).forEach(d => { if (d.t && sumaIds.has(d.t) && !(d.s || []).length) { d.x = [d.t]; d.t = 'L'; d.xl = 1; } }); }
        if (!state.settings.migMalaga) {   // fiestas locales de Málaga capital puestas de serie (una sola vez; antes no llegaba a quien ya usaba la app)
          state.settings.migMalaga = true; state.settings.lhMalaga = true; const lm = Object.keys((root.DATA || {}).localMalaga || {});
          state.settings.localHolidays = Array.from(new Set((state.settings.localHolidays || []).concat(lm))).sort();
        }
        Object.values(state.days).forEach(d => { if (d.lead) { d.role = 'je'; delete d.lead; } });
      }
    } catch (e) { state = defaults(); }
    applyStates();
    return state;
  }

  // Estados configurables (Ajustes ▸ Turnos y estados): cambios de nombre/código/color de los de serie, estados nuevos y ocultos
  function applyStates() {
    const st = state.settings || {};
    Object.keys(TYPES).forEach(k => { if (!BASE_TYPES[k]) delete TYPES[k]; });
    Object.keys(COLORS).forEach(k => { if (k.startsWith('x_')) { delete COLORS[k]; delete COLOR_NAMES[k]; } });
    Object.keys(BASE_TYPES).forEach(k => {
      const e = (st.stateEdit || {})[k] || {}, ty = TYPES[k] = Object.assign({}, BASE_TYPES[k]);
      if (e.name) ty.name = e.name; if (e.code) ty.code = e.code;
      if (e.color === 'none') ty.col = ''; else if (e.color) { ty.col = 'x_' + k; COLORS[ty.col] = e.color; COLOR_NAMES[ty.col] = ty.name; }
    });
    (st.customStates || []).forEach(c => { TYPES[c.id] = { code: c.code, name: c.name, col: c.color ? 'x_' + c.id : '', custom: true, suma: !!c.suma }; if (c.color) { COLORS['x_' + c.id] = c.color; COLOR_NAMES['x_' + c.id] = c.name; } });
  }
  const stateList = () => Object.entries(TYPES).filter(([k]) => !((state.settings || {}).hiddenStates || []).includes(k));
  // Horas que computa un día con ese estado (fijas si se pusieron; si no, el cálculo automático)
  function stateCredit(k, y) {
    const v = (state.settings.stateHours || {})[k];
    if (v !== '' && v !== null && v !== undefined && !isNaN(+v)) return { h: +v, auto: false };
    if (k === 'V' || k === 'L') return { h: 0, auto: false };
    if (k === 'P') return { h: annualPerDayLicense(y), auto: true };
    if (k === 'B') return { h: annualPerDaySick(y), auto: true };
    if (k === 'HS') return { h: +state.settings.horasJornada || 8, auto: true };
    return { h: 0, auto: false };
  }
  function save(silent) {
    applyStates();
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { console.warn('save', e); }
    if (!silent) listeners.forEach(f => f());
  }
  function replaceState(s) { try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch (e) { } load(); save(); }
  const get = () => state;
  const onChange = f => listeners.push(f);

  /* ---------- fechas ---------- */
  const pad = n => String(n).padStart(2, '0');
  const key = (y, m, d) => y + '-' + pad(m + 1) + '-' + pad(d);          // m: 0-11
  const keyOf = dt => key(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (dt, n) => { const r = new Date(dt); r.setDate(r.getDate() + n); return r; };
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const dowMon = dt => (dt.getDay() + 6) % 7;                              // 0 = lunes
  const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const daysInYear = y => isLeap(y) ? 366 : 365;
  const hm = s => { const [h, m] = (s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  // Horas en número decimal, como en el Cuadrante: enteras sin decimales (8, 162) y si no, hasta 2 decimales con coma (7,48 · 78,38)
  const fmtH = h => { const v = Math.round((+h || 0) * 100) / 100; return (v < 0 ? '-' : '') + String(Math.abs(v)).replace('.', ','); };;
  const money = n => (Math.round((n + Number.EPSILON) * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

  /* ---------- festivos ---------- */
  const hcache = {};
  function provName(p) { for (const ps of Object.values(D.prov || {})) for (const [k, n] of ps) if (k === p) return n.replace(/^.*\((.*)\)$/, '$1'); return ''; }
  // Fiestas locales de la capital de la provincia elegida. Años sin datos: se repiten las de fecha fija del último año conocido, como «prevista».
  const MOVIBLE = /carnaval|ceniza|corpus|pascua|feria|traslado|sustituci|eid|curpillos|bando|tortillas|vaquilla|magdalena|campo|santa faz|alarcos|hiniesta|cruz|saca|toma|colombinas|mártires|semana grande|saturnino/i;
  function localesOf(prov, year) {
    const L = (D.locales || {})[prov] || {}, out = {};
    Object.entries(L).forEach(([k, n]) => { if (k.startsWith(year + '-')) out[k] = n; });
    if (Object.keys(out).length) return out;
    const years = Object.keys(L).map(k => +k.slice(0, 4)), last = years.length ? Math.max(...years) : 0;
    if (!last || year < last) return out;
    Object.entries(L).forEach(([k, n]) => { if (k.startsWith(last + '-') && !MOVIBLE.test(n)) out[year + k.slice(4)] = n.replace(/ \(prevista\)$/, '') + ' (prevista)'; });
    return out;
  }
  function holidays(year) {
    const cc = state.settings.ccaa, pv = state.settings.prov || '', ex = state.settings.extraHol || [], ck = year + cc + pv + ex.join(',');
    if (hcache[ck]) return hcache[ck];
    const map = {};
    (D.festivos[year] || fixedFestivos(year)).forEach(row => {
      const [md, name, who] = row.split('|');
      if (who === 'ALL' || who.split(' ').includes(cc)) map[year + '-' + md] = name;
    });
    const cap = provName(pv);
    Object.entries(localesOf(pv, year)).forEach(([k, n]) => { if (!map[k]) map[k] = 'Fiesta local de ' + cap + ' · ' + n; });
    ex.forEach(r => { const [k, n] = r.split('|'); if (k && k.startsWith(year + '-')) map[k] = n || 'Festivo local'; });   // añadidos por el usuario
    return (hcache[ck] = map);
  }
  // Años sin calendario publicado: sólo los festivos fijos comunes.
  // Años sin calendario oficial cargado: festivos PREVISTOS con las reglas de siempre (se sustituyen solos por los oficiales
  // cuando están en data.js o en festivos.json). Nacionales fijos + Jueves/Viernes Santo + Día de Andalucía, y en Andalucía
  // los que caen en domingo se trasladan al lunes, como hace cada año la Junta.
  function easterDate(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  }
  function fixedFestivos(y) {
    const md = dt => pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()), P = ' (previsto)';
    const e = easterDate(y), js = new Date(e), vs = new Date(e); js.setDate(e.getDate() - 3); vs.setDate(e.getDate() - 2);
    const JS = 'AN AR AS IB CN CB CM CL EX GA MD MC NC PV RI CE ML';
    const rows = [['01-01', 'Año Nuevo', 'ALL'], ['01-06', 'Epifanía del Señor', 'ALL'], ['02-28', 'Día de Andalucía', 'AN'], [md(js), 'Jueves Santo', JS], [md(vs), 'Viernes Santo', 'ALL'],
      ['05-01', 'Fiesta del Trabajo', 'ALL'], ['08-15', 'Asunción de la Virgen', 'ALL'], ['10-12', 'Fiesta Nacional de España', 'ALL'], ['11-01', 'Todos los Santos', 'ALL'],
      ['12-06', 'Día de la Constitución Española', 'ALL'], ['12-08', 'Inmaculada Concepción', 'ALL'], ['12-25', 'Natividad del Señor', 'ALL']];
    const out = rows.map(r => r[0] + '|' + r[1] + P + '|' + r[2]);
    rows.forEach(([mmdd, name, who]) => {   // Andalucía traslada al lunes las fiestas que caen en domingo
      const dt = new Date(y, +mmdd.slice(0, 2) - 1, +mmdd.slice(3));
      if (dt.getDay() === 0 && (who === 'ALL' || who.split(' ').includes('AN'))) { dt.setDate(dt.getDate() + 1); out.push(md(dt) + '|' + name + ' (traslado, previsto)|AN'); }
    });
    return out;
  }
  // Calendarios oficiales nuevos sin actualizar la app: se leen de festivos.json (junto a index.html) si existe, y se guardan para usarlos sin conexión
  function mergeFest(j) {
    if (!j || typeof j !== 'object') return;
    Object.entries(j.festivos || {}).forEach(([y, rows]) => { if (Array.isArray(rows) && rows.length) D.festivos[y] = rows; });
    D.locales = D.locales || {};
    Object.assign(D.locales.MA = D.locales.MA || {}, j.localMalaga || {});   // formato antiguo (solo Málaga)
    Object.entries(j.locales || {}).forEach(([p, o]) => { if (o && typeof o === 'object') Object.assign(D.locales[p] = D.locales[p] || {}, o); });
    clearHolidayCache();
  }
  try { mergeFest(JSON.parse(localStorage.getItem('miturno.fest') || 'null')); } catch (e) { }
  // En la APK de Android se lee el festivos.json de la web (GitHub Pages) si FEST_REMOTE tiene la dirección; si no, el que lleva dentro
  const FEST_URL = (location.hostname === 'appassets.androidplatform.net' && root.FEST_REMOTE) ? root.FEST_REMOTE : 'festivos.json';
  if (typeof fetch === 'function' && location.protocol === 'https:') setTimeout(() => fetch(FEST_URL, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j) return; localStorage.setItem('miturno.fest', JSON.stringify(j)); mergeFest(j); if (root.UI && root.UI.render) root.UI.render();
  }).catch(() => { }), 2500);
  const isHoliday = k => !!holidays(+k.slice(0, 4))[k];
  const holidayName = k => holidays(+k.slice(0, 4))[k] || '';
  const isWeekendOrHoliday = dt => { const w = dt.getDay(); return w === 0 || w === 6 || isHoliday(keyOf(dt)); };
  function clearHolidayCache() { Object.keys(hcache).forEach(k => delete hcache[k]); }

  /* ---------- tablas salariales ---------- */
  function pay(year) {
    const y = Math.min(Math.max(year, 2026), 2030), s = state.settings;
    const t = s.level === 'custom' ? s.custom : D.vig[y];
    return {
      base: +t.base || 0, pel: +t.pel || 0, transp: +t.transp || 0, vest: +t.vest || 0,
      quin: D.quinquenio[y], noct: D.nocturno[y], fin: D.finde[y], arma: D.arma[y], jefe: s.level === 'custom' ? r2((+t.base || 0) * 0.10 / D.jornadaMensual) : D.jefeEquipo[y], noche: D.nochebuena[y]
    };
  }
  function antiguedad(year) {
    const p = pay(year), s = state.settings;
    const years = (s.quinquenios || 0) * 5;
    let cap = 0; if (years >= 25) cap = 0.6; else if (years >= 20) cap = 0.4; else if (years >= 15) cap = 0.25; else if (years >= 5) cap = 0.1;
    const q = Math.min((s.quinquenios || 0) * p.quin, cap * p.base);
    return r2(q + (+s.trienios || 0));
  }

  /* ---------- horas de un turno ---------- */
  function schedById(id) { return state.schedules.find(x => x.id === id); }
  // Recorre el turno minuto a minuto: nocturnas (22-06), sábado/domingo/festivo (00-24 del día natural de cada minuto)
  // Tramos del turno en minutos desde las 00:00 del día (turno partido = dos tramos)
  function segments(sc) {
    const out = [], s1 = hm(sc.start), d1 = (hm(sc.end) - s1 + 1440) % 1440;
    if (d1) out.push([s1, s1 + d1]);
    if (sc.start2 && sc.end2) { let s2 = hm(sc.start2); if (s2 < s1) s2 += 1440; const d2 = (hm(sc.end2) - hm(sc.start2) + 1440) % 1440; if (d2) out.push([s2, s2 + d2]); }
    return out;
  }
  const schedHours = sc => sc.start + '-' + sc.end + (sc.start2 && sc.end2 ? ' + ' + sc.start2 + '-' + sc.end2 : '');
  // Horas que computa un turno (fijas si se han puesto; si no, duración menos descanso)
  function schedComp(sc) { if (+sc.comp > 0) return +sc.comp; const dur = segments(sc).reduce((a, x) => a + x[1] - x[0], 0); return Math.max(0, dur - Math.min(+sc.brk || 0, dur)) / 60; }
  const fmtNum = h => String(Math.round(h * 100) / 100).replace('.', ',');
  function shiftStats(sc, dateKey) {
    const d0 = parseKey(dateKey), segs = segments(sc);
    const dur = segs.reduce((a, s) => a + s[1] - s[0], 0);
    const brk = Math.min(+sc.brk || 0, dur);
    // «Computa»: si el turno tiene horas fijas que computa, mandan esas; si no, la duración menos el descanso
    const comp = +sc.comp > 0 ? Math.round(+sc.comp * 60) : dur - brk;
    const f = dur ? comp / dur : 0;
    let night = 0, wk = 0, covers = { d: false };
    for (const [sM, eM] of segs) for (let t = sM; t < eM; t++) {
      const off = Math.floor(t / 1440), mod = t % 1440;
      const isN = mod < 360 || mod >= 1320;
      if (isN) night++;
      const dd = off ? addDays(d0, 1) : d0;
      if (isWeekendOrHoliday(dd)) wk++;
      // Nochebuena (22:00 del 24 a 06:00 del 25) y Nochevieja
      if ((off === 0 && mod >= 1320) || (off === 1 && mod < 360)) covers.d = true;
    }
    return { hours: comp / 60, night: night * f / 60, wk: wk * f / 60, nightPay: 0, nbCover: covers.d };
  }

  /* ---------- día y mes ---------- */
  function annualPerDayLicense(year) { return state.settings.jornadaAnual / (daysInYear(year) - (+state.settings.diasDescanso || 97) - D.vacDias); }
  function annualPerDaySick(year) { return state.settings.jornadaAnual / (daysInYear(year) - D.vacDias); }
  const vacHoursPerDay = () => state.settings.refMes / D.vacDias;

  function dayInfo(k) {
    const day = state.days[k] || {};
    const ids = (day.s || []).filter(id => schedById(id));
    const r = { key: k, t: day.t || null, bt: day.bt || null, shifts: [], worked: 0, night: 0, wk: 0, nightPay: 0, gun: 0, lead: 0, credit: 0, nb: false };
    ids.forEach(id => {
      const sc = schedById(id), st = shiftStats(sc, k);
      r.shifts.push({ sc, st });
      r.worked += st.hours; r.night += st.night; r.wk += st.wk;
      r.nightPay += st.night >= 4 ? Math.min(st.hours, 8) : st.night;
      if (sc.gun) r.gun += st.hours;
      if (sc.lead || dayRole(k) === 'je') r.lead += st.hours;          // jefe de equipo: por horario, por categoría o marcado en el día
      const md = k.slice(5);
      if ((md === '12-24' || md === '12-31') && st.nbCover) r.nb = true;
    });
    const y = +k.slice(0, 4);
    // Vacaciones = 0 h (rebajan el cómputo del mes); PR, IT y HS según Ajustes
    const sh = state.settings.stateHours || {}, fixed = v => v !== '' && v !== null && v !== undefined && !isNaN(+v);
    if (r.t) {
      if (fixed(sh[r.t])) r.credit = +sh[r.t];
      else if (r.t === 'V') r.credit = 0;
      else if (r.t === 'P') r.credit = annualPerDayLicense(y);
      else if (r.t === 'B') r.credit = annualPerDaySick(y);
      else if (r.t === 'HS') r.credit = +state.settings.horasJornada || 8;
    }
    if (r.t) { r.worked = 0; r.night = 0; r.wk = 0; r.nightPay = 0; r.gun = 0; r.lead = 0; r.nb = false; r.shifts = []; }
    // Estados que se suman al turno del día (p. ej. FO Formación por la tarde en un día de mañana): sus horas se añaden
    r.extra = (day.x || []).filter(id => TYPES[id]);
    r.extra.forEach(id => { r.credit += stateCredit(id, y).h; });
    return r;
  }

  function monthStats(y, m) {
    const out = { worked: 0, night: 0, wk: 0, nightPay: 0, gun: 0, lead: 0, credit: 0, nb: 0, vac: 0, permit: 0, sick: 0, off: 0, byType: {}, days: dim(y, m), perDay: [] };
    for (let d = 1; d <= out.days; d++) {
      const k = key(y, m, d), i = dayInfo(k);
      out.perDay.push(i);
      out.worked += i.worked; out.night += i.night; out.wk += i.wk; out.nightPay += i.nightPay; out.gun += i.gun; out.lead += i.lead; out.credit += i.credit;
      if (i.nb) out.nb++;
      if (i.t) out.byType[i.t] = (out.byType[i.t] || 0) + 1;
      if (i.t === 'V') out.vac++; else if (i.t === 'P') out.permit++; else if (i.t === 'B') out.sick++; else if (i.t === 'L') out.off++;
    }
    out.total = out.worked + out.credit;
    // Cómputo del mes: 162 h menos 162/31 h por cada día de vacaciones (11 meses × 162 = 1.782 h al año)
    out.target = Math.max(0, (+state.settings.refMes || 162) - out.vac * vacHoursPerDay());
    out.extra = Math.max(0, out.total - out.target);
    return out;
  }
  // Como en el Cuadrante: la jornada anual (1.782 h) ya descuenta las vacaciones, así que el año compara las horas sin las de vacaciones
  function yearStats(y) {
    let worked = 0, credit = 0, vac = 0, vacH = 0;
    for (let m = 0; m < 12; m++) { const s = monthStats(y, m); worked += s.worked; credit += s.credit; vac += s.vac; vacH += s.perDay.filter(i => i.t === 'V').reduce((a, i) => a + i.credit, 0); }
    const total = worked + credit - vacH;
    return { worked, credit, total, vac, vacLeft: D.vacDias - vac, annual: state.settings.jornadaAnual, left: state.settings.jornadaAnual - total };
  }
  // Arrastre de horas: cada mes se compara con su cómputo (162 h menos las vacaciones del mes) y la diferencia se acumula.
  // Las vacaciones no computan, así que a final de año el arrastre equivale a comparar con las 1.782 h.
  function carryOver(y, upTo) {
    const ref = +state.settings.refMes || 162, rows = []; let acc = 0;
    const last = upTo === undefined ? 11 : upTo;
    for (let m = 0; m <= last; m++) {
      const s = monthStats(y, m), has = s.perDay.some(i => i.shifts.length || i.t || i.credit);
      const dif = has ? s.total - s.target : 0; if (has) acc += dif;
      rows.push({ m, has, total: s.total, ref: s.target, dif, acc, night: s.night, wk: s.wk, vac: s.vac });
    }
    return rows;
  }

  /* ---------- bajas ---------- */
  // Periodos de baja consecutivos del mismo tipo. Devuelve { 'YYYY-MM-DD': { n, type } } con n = día de baja (1…)
  function bajaMap(untilKey) {
    const keys = Object.keys(state.days).filter(k => state.days[k].t === 'B').sort();
    const map = {}; let prev = null, n = 0, type = null;
    keys.forEach(k => {
      const t = state.days[k].bt || 'enf';
      if (prev && keyOf(addDays(parseKey(prev), 1)) === k && t === type) n++; else { n = 1; type = t; }
      map[k] = { n, type }; prev = k;
    });
    return map;
  }
  // % de la base de cotización que se cobra el día n (art. 51 b). Orientativo.
  function sickPct(n) {
    if (n <= 3) return 0.5; if (n <= 20) return 0.8; if (n <= 40) return 1; if (n <= 60) return 0.9; if (n <= 90) return 0.8; if (n <= 100) return 0.8; return 0.75;
  }

  /* ---------- nómina estimada ---------- */
  function payroll(y, m) {
    const s = state.settings, P = pay(y), ms = monthStats(y, m), A = antiguedad(y);
    const pelVar = ms.gun * P.arma;
    const pelMes = Math.max(P.pel, pelVar);              // el mayor de los dos, nunca la suma (art. 43 a)
    const ord = P.base + pelMes + A;                    // mensualidad ordinaria (sirve de base de las pagas)
    const ordPaga = P.base + P.pel + A;                 // paga extra: base + peligrosidad mínima + antigüedad
    const nocturno = r2(ms.nightPay * P.noct);
    const finde = r2(ms.wk * P.fin);
    const hExtra = ((P.base + P.pel + A) * 15) / s.jornadaAnual;   // valor mínimo de la hora extra (art. 53)
    const extra = r2(ms.extra * hExtra);
    const jefe = r2(ms.lead * P.jefe);
    const noche = r2(ms.nb * P.noche);
    const otros = +s.otros || 0;

    // Baja: el día de baja se cobra al % del art. 51 en lugar del salario ordinario
    let bajaRed = 0; const bm = bajaMap(); let bajaDias = 0;
    ms.perDay.forEach(i => {
      if (i.t !== 'B') return; bajaDias++;
      const b = bm[i.key]; if (!b) return;
      const daily = ord / 30, baseCC = (ord + (ordPaga * 3) / 12) / 30;
      const got = b.type === 'acc' ? daily : Math.min(baseCC * sickPct(b.n), daily * 1.25);
      bajaRed += Math.max(0, daily - got);
    });
    bajaRed = r2(bajaRed);

    const pnrDias = (ms.byType.PNR || 0), pnr = r2(pnrDias * (P.base + pelMes + A + P.transp + P.vest) / 30);   // permiso no retribuido
    const pagaMes = [2, 6, 11].includes(m);               // marzo, julio y diciembre
    const pagaPaid = s.prorrata ? (ordPaga * 3) / 12 : (pagaMes ? ordPaga : 0);

    const rows = [
      ['base', P.base], ['pel', pelMes], ['antig', A], ['transp', P.transp], ['vest', P.vest],
      ['night', nocturno], ['weekend', finde], ['extraHours', extra], ['lead', jefe], ['nb', noche], ['otros', otros]
    ];
    if (s.prorrata) rows.push(['paga', r2(pagaPaid)]); else if (pagaMes) rows.push(['paga', r2(pagaPaid)]);
    if (bajaRed) rows.push(['baja', -bajaRed]);
    if (pnr) rows.push(['pnr', -pnr]);
    const gross = r2(rows.reduce((a, r) => a + r[1], 0));
    const salarial = P.base + pelMes + A + nocturno + finde + extra + jefe + noche + otros - bajaRed - pnr;
    const baseCC = Math.min(salarial + (ordPaga * 3) / 12, D.ss.topeMax);
    const des = s.contratoTemporal ? D.ss.desTemp : D.ss.desIndef;
    const ssCC = r2(baseCC * D.ss.cc / 100), ssMEI = r2(baseCC * D.ss.mei / 100), ssDes = r2(baseCC * des / 100), ssFP = r2(baseCC * D.ss.fp / 100);
    const ssTot = r2(ssCC + ssMEI + ssDes + ssFP);
    const irpfBase = gross - P.transp * 0;                // transporte tributa salvo exención: se muestra sin exención para no subestimar
    const irpf = r2(irpfBase * (+s.irpf || 0) / 100);
    return {
      y, m, P, A, ms, rows, gross, baseCC, ss: { cc: ssCC, mei: ssMEI, des: ssDes, fp: ssFP, tot: ssTot, des_pct: des },
      irpf, irpfPct: +s.irpf || 0, net: r2(gross - ssTot - irpf), hExtra: r2(hExtra), bajaDias, pagaMes
    };
  }

  /* ---------- finiquito (orientativo) ---------- */
  function finiquito(endKey, vacTaken) {
    const end = parseKey(endKey), y = end.getFullYear(), P = pay(y), A = antiguedad(y);
    const ordPaga = P.base + P.pel + A;
    const dayOfYear = Math.floor((end - new Date(y, 0, 1)) / 86400000) + 1;
    const lastJul = new Date(end.getMonth() >= 6 ? y : y - 1, 6, 1);
    const julDays = Math.floor((end - lastJul) / 86400000) + 1;
    const pNav = r2(ordPaga * dayOfYear / daysInYear(y));
    const pMar = r2(ordPaga * dayOfYear / daysInYear(y));
    const pJul = r2(ordPaga * Math.min(julDays, 365) / 365);
    const vacProp = D.vacDias * dayOfYear / daysInYear(y);
    const vacPend = Math.max(0, vacProp - (+vacTaken || 0));
    const dailyVac = (P.base + P.pel + P.transp + P.vest + A) / 30;
    const vacMoney = r2(vacPend * dailyVac);
    const diasMes = end.getDate();
    const salMes = r2(diasMes * (P.base + P.pel + P.transp + P.vest + A) / dim(y, end.getMonth()));
    const total = r2(pNav + pMar + pJul + vacMoney + salMes);
    return { dayOfYear, pNav, pMar, pJul, vacProp: r2(vacProp), vacPend: r2(vacPend), vacMoney, diasMes, salMes, total };
  }

  /* ---------- caducidades ---------- */
  function expiring(days) {
    const today = keyOf(new Date()), limit = keyOf(addDays(new Date(), days || 60)), out = [];
    state.items.forEach(it => { if (it.expires && it.expires <= limit) out.push({ it, expired: it.expires < today }); });
    return out.sort((a, b) => a.it.expires.localeCompare(b.it.expires));
  }

  /* ---------- próximo turno / widgets ---------- */
  function nextShift(from) {
    const now = from || new Date();
    for (let i = -1; i < 120; i++) {
      const d = addDays(now, i), k = keyOf(d), info = dayInfo(k);
      for (const { sc } of info.shifts) {
        const sg = segments(sc); if (!sg.length) continue;
        const s0 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, sg[0][0], 0);
        const e0 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, sg[sg.length - 1][1], 0);
        if (e0 > now) return { key: k, sc, start: s0, end: e0, running: s0 <= now };
      }
    }
    return null;
  }

  root.Core = {
    localesOf, provName,
    load, save, get, onChange, replaceState, defaults, schedHours, segments, dayCode, schedCode, dayRole, dayColor, ROLE_BAND, shiftCode: dayCode0, TYPES, stateList, stateCredit, applyStates, COLORS, COLOR_NAMES, ROLE_COLOR, CUAD_TURNOS, sid,
    schedComp, fmtNum, pad, key, keyOf, parseKey, addDays, dim, dowMon, hm, fmtH, money, r2, daysInYear,
    holidays, isHoliday, holidayName, clearHolidayCache, isWeekendOrHoliday,
    pay, antiguedad, schedById, shiftStats, dayInfo, monthStats, yearStats, carryOver, bajaMap, sickPct, payroll, finiquito, expiring, nextShift,
    vacHoursPerDay, annualPerDayLicense, annualPerDaySick
  };
})(typeof window !== 'undefined' ? window : globalThis);
