/* Interfaz: marco, calendario, hojas de día, horarios, puente con Android. */
(function (root) {
  'use strict';
  const C = root.Core, $ = s => document.querySelector(s);
  const S = () => C.get();
  const L = () => S().settings.lang;
  const t = k => ((root.I18N[L()] || {})[k]) || root.I18N.es[k] || k;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const ui = { tab: 'cal', y: new Date().getFullYear(), m: new Date().getMonth(), quick: null, add: false, py: new Date().getFullYear(), pm: new Date().getMonth(), sub: {} };
  const acts = {};
  const android = () => root.Android || null;

  /* ---------- ficheros (fotos, PDF) en IndexedDB ---------- */
  const Files = (() => {
    let dbp;
    const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('miturno-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
    const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const q = fn(d.transaction('f', mode).objectStore('f')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
    return {
      put: async (blob, name) => { const id = uid(); await tx('readwrite', s => s.put({ blob, name: name || '', type: blob.type }, id)); return id; },
      get: id => tx('readonly', s => s.get(id)),
      del: id => tx('readwrite', s => s.delete(id)),
      keys: () => tx('readonly', s => s.getAllKeys()),
      set: (id, rec) => tx('readwrite', s => s.put(rec, id))
    };
  })();
  const urlCache = {};
  async function fileUrl(id) { if (urlCache[id]) return urlCache[id]; const r = await Files.get(id); if (!r) return null; return (urlCache[id] = URL.createObjectURL(r.blob)); }
  async function shrink(file) {
    if (!/^image\//.test(file.type)) return file;
    try {
      const bmp = await createImageBitmap(file), max = 1600, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      return await new Promise(r => cv.toBlob(b => r(b || file), 'image/jpeg', 0.82));
    } catch (e) { return file; }
  }
  function pickFiles(capture) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = capture ? 'image/*' : 'image/*,application/pdf'; i.multiple = !capture;
      if (capture) i.setAttribute('capture', 'environment');
      i.onchange = async () => { const out = []; for (const f of i.files) { const b = await shrink(f); out.push(await Files.put(b, f.name)); } res(out); };
      i.click();
    });
  }
  // Rejilla de miniaturas con botón de borrar
  async function photosHtml(ids, removable) {
    let h = '<div class="photos">';
    for (const id of ids || []) {
      const rec = await Files.get(id); if (!rec) continue;
      const isImg = /^image\//.test(rec.type);
      h += `<div class="ph" data-open="${id}">${isImg ? `<img src="${await fileUrl(id)}" alt="">` : 'PDF'}${removable ? `<button class="x" data-act="rmfile" data-id="${id}">×</button>` : ''}</div>`;
    }
    return h + '</div>';
  }
  function openFile(id) {
    Files.get(id).then(r => { if (!r) return; const u = URL.createObjectURL(r.blob);
      if (android() && android().openFile) { const fr = new FileReader(); fr.onload = () => android().openFile(r.name || 'archivo', r.type, String(fr.result).split(',')[1]); fr.readAsDataURL(r.blob); }
      else window.open(u, '_blank'); });
  }

  /* ---------- utilidades de interfaz ---------- */
  function toast(msg) { const e = $('#toast'); e.textContent = msg; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 2600); }
  function modal(html, mount) {
    const m = $('#modal'); m.innerHTML = '<div class="sheet">' + html + '</div>'; m.hidden = false;
    m.onclick = e => { if (e.target === m) closeModal(); };
    sheetDrag(m.firstChild);
    if (mount) mount(m.firstChild);
  }
  // Arrastrar la ventana hacia abajo (desde la rayita de arriba, o desde cualquier sitio si está arriba del todo) la cierra
  function sheetDrag(sh) {
    let y0 = null, x0 = 0, dy = 0, drag = false, t0 = 0, hdr = false;
    sh.addEventListener('touchstart', e => {
      y0 = null; if (e.touches.length !== 1 || e.target.closest('input,textarea,select')) return;
      const p = e.touches[0]; hdr = p.clientY - sh.getBoundingClientRect().top < 64;
      if (sh.scrollTop > 0 && !hdr) return;
      y0 = p.clientY; x0 = p.clientX; dy = 0; drag = false; t0 = Date.now();
    }, { passive: true });
    sh.addEventListener('touchmove', e => {
      if (y0 === null) return;
      const p = e.touches[0], d = p.clientY - y0, dx = Math.abs(p.clientX - x0);
      if (!drag) {
        if (d > 8 && d > dx && (hdr || sh.scrollTop <= 0)) { drag = true; sh.style.transition = 'none'; }
        else { if (Math.abs(d) > 8 || dx > 8) y0 = null; return; }
      }
      dy = Math.max(0, d); sh.style.transform = 'translateY(' + dy + 'px)'; e.preventDefault();
    }, { passive: false });
    const end = () => {
      if (y0 === null || !drag) { y0 = null; return; }
      const fast = dy / Math.max(1, Date.now() - t0) > 0.6; y0 = null; drag = false;
      sh.style.transition = 'transform .22s ease-out';
      if (dy > 110 || (fast && dy > 30)) { sh.style.transform = 'translateY(100%)'; setTimeout(closeModal, 200); }
      else sh.style.transform = '';
    };
    sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
  }
  function closeModal() {
    const nt = document.getElementById('ntext'); if (nt) { clearTimeout(ui.nt); saveNote(nt.dataset.k, nt.value); }
    const m = $('#modal'); const wasDay = !!nt; m.hidden = true; m.innerHTML = ''; ui.dayOpen = null; if (wasDay) render();
  }
  function confirmBox(msg, ok, label) {
    modal(`<h2>${esc(msg)}</h2><div class="row"><button class="btn bad block" data-act="confirm-yes">${esc(label || t('del'))}</button><button class="btn soft block" data-act="close">${t('cancel')}</button></div>`);
    acts['confirm-yes'] = () => { closeModal(); ok(); };
  }
  const monthName = (m, l) => root.I18N.months[l || L()][m];
  const fmtDate = k => { const d = C.parseKey(k); return d.getDate() + ' ' + monthName(d.getMonth()) + ' ' + d.getFullYear(); };
  const help = topic => `<button class="icon" style="width:26px;height:26px;font-size:13px" data-act="help" data-topic="${topic}">?</button>`;

  /* ---------- navegación ---------- */
  const TABS = [
    ['cal', 'cal', '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>'],
    ['pay', 'pay', '<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/>'],
    ['conv', 'conv', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>'],
    ['folder', 'folder', '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
    ['set', 'more', '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>']
  ];
  function renderTabs() {
    $('#tabs').innerHTML = TABS.map(([id, k, ico]) => `<button class="${ui.tab === id ? 'on' : ''}" data-act="tab" data-id="${id}"><svg viewBox="0 0 24 24">${ico}</svg>${t(k)}</button>`).join('');
    const tk = (TABS.find(x => x[0] === ui.tab) || [])[1];
    $('#title').textContent = tk ? t(tk) : t('app');   // título grande con el nombre de la sección
    const tp = $('#topplus'); if (tp) tp.hidden = !(ui.tab === 'cal' && !ui.quick);   // el + va en la barra de arriba
    const te = $('#topedit'); if (te) te.hidden = !(ui.tab === 'cal' && !ui.quick);   // lápiz: poner turnos directamente
    document.body.classList.toggle('editing', !!ui.quick && ui.tab === 'cal');
  }
  async function render() {
    renderTabs();
    const v = $('#view'), st = v.scrollTop;
    document.documentElement.setAttribute('data-theme', S().settings.theme || 'auto');
    document.documentElement.setAttribute('data-style', S().settings.style || 'app');
    document.documentElement.setAttribute('data-fill', 'full');   // días con turno rellenos del color del turno (opción A)
    // Especial de Navidad: solo del 1 de diciembre al 6 de enero; después la app vuelve sola a la normalidad
    const ss = S().settings.xmas !== false ? seasonOf(new Date()) : '';
    document.documentElement.toggleAttribute('data-xmas', ss === 'navidad');
    if (ss) document.documentElement.setAttribute('data-season', ss); else document.documentElement.removeAttribute('data-season');
    seasonFx(ss);
    const fn = { cal: renderCal, pay: root.UI2.renderPay, conv: root.UI2.renderConv, folder: root.UI2.renderFolder, set: root.UI2.renderSettings }[ui.tab];
    v.innerHTML = await fn();
    if (ui.tab === 'folder' || ui.tab === 'cal') hydratePhotos();
    if (ui.tab === 'cal' && root.UI_fit) root.UI_fit();
    if (ui.anim) { const el = document.querySelector('.swipeable'); if (el && el.animate) el.animate([{ transform: `translateX(${ui.anim * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' }); ui.anim = 0; }
    v.scrollTop = st;
  }
  async function hydratePhotos() { /* las miniaturas se resuelven en cada render */ }

  /* ---------- calendario ---------- */
  // Parte transcurrida (0-1) del turno de ese día que está en curso ahora mismo; null si no hay ninguno en curso
  function shiftProgress(k, info) {
    if (!info.shifts.length) return null;
    const base = C.parseKey(k).getTime(), now = Date.now();
    for (const { sc } of info.shifts) for (const [s, e] of C.segments(sc)) {
      const a = base + s * 60000, b = base + e * 60000;   // los minutos pasan de 1440 si el turno acaba al día siguiente
      if (now >= a && now < b) return (now - a) / (b - a);
    }
    return null;
  }
  // Texto blanco u oscuro según lo claro que sea el color de fondo
  const tint = n => `var(--c-${n},${C.COLORS[n]})`;   // relleno de estado (en modo oscuro se atenúa por CSS)
  function inkOn(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff'; const n = parseInt(m[1], 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 165 ? '#1d1c22' : '#fff'; }
  function cellParts(k, today) {
    const info = C.dayInfo(k), dt = C.parseKey(k), hol = C.isHoliday(k), we = dt.getDay() === 0 || dt.getDay() === 6;
    const note = S().notes[k], rem = S().reminders.some(r => r.date === k);
    let inner = `<span class="n">${dt.getDate()}</span><div class="bars">` + info.shifts.map(x => `<div class="bar" style="background:${x.sc.color}"></div>`).join('') + '</div>';
    if (info.t) inner += `<span class="code">${esc(C.TYPES[info.t] ? C.TYPES[info.t].code : info.t)}</span>`;
    if (info.shifts.length && !info.t) {   // el código del turno va en una «pastilla» con el color del turno (en el estilo Mi Turno)
      const cs = info.shifts.map(x => x.sc.color), bgc = cs.length > 1 ? `linear-gradient(90deg,${cs.map((c, i) => `${c} ${i * 100 / cs.length}% ${(i + 1) * 100 / cs.length}%`).join(',')})` : cs[0];
      inner += `<span class="code sc" style="--c:${bgc};--tc:${inkOn(cs[0])}">${esc(C.shiftCode(k))}</span>`;
    }
    if (info.extra && info.extra.length) {   // estado que se suma al turno (FO…): etiqueta pequeña con su color
      if (!info.shifts.length && !info.t) inner += `<span class="code">${esc(info.extra.map(id => C.TYPES[id].code).join('+'))}</span>`;
      else inner += `<span class="xst">${info.extra.map(id => { const ty = C.TYPES[id]; return `<b style="background:${ty.col ? C.COLORS[ty.col] : '#e6e6eb'};color:#1d1c22">${esc(ty.code)}</b>`; }).join('')}</span>`;
    }
    const dd = S().days[k] || {};
    const col = C.dayColor(k, true);     // relleno solo para estados (V, PR, IT, HS, PNR); el rol va en una franja fina arriba
    const role = info.shifts.length && !info.t ? C.dayRole(k) : '', band = C.ROLE_BAND[role] || '';
    if (rem) inner += `<div class="dots"><span class="dot r"></span></div>`;
    if (note) inner += `<i class="ntri" aria-label="Con anotación"></i>`;   // anotación: triángulo en la esquina de abajo a la derecha
    // (el texto de la anotación ya no se muestra en la casilla: basta el triángulo; se lee al abrir el día)
    // Relleno con el color del turno (en vez de las rayitas): --sc color, --sctx texto legible encima
    const sf = !col && info.shifts.length && !info.t ? info.shifts[0].sc.color : '';
    return { cls: 'cell' + (hol ? ' hol' : '') + (we ? ' we' : '') + (col ? ' tint' : '') + (band ? ' rb' : '') + (sf ? ' sf' : '') + (k === today ? ' today' : ''), inner, style: (col ? 'background:' + tint(col) + ';' : '') + (band ? '--band:' + band + ';' : '') + (sf ? `--sc:${sf};--sctx:${inkOn(sf)}` : '') };
  }
  // Leyenda de colores del mes (solo los que aparecen), como en el PDF del Cuadrante
  function legendHtml(y, m) {
    const used = new Set(), roles = new Set(); for (let d = 1; d <= C.dim(y, m); d++) { const k = C.key(y, m, d), c = C.dayColor(k, true); if (c) used.add(c); const di = C.dayInfo(k); if (di.shifts.length && !di.t && C.ROLE_BAND[C.dayRole(k)]) roles.add(C.dayRole(k)); }
    if (!used.size) return '';
    return '<div class="legend">' + [...roles].map(r => `<span><i class="band" style="--band:${C.ROLE_BAND[r]}"></i>${r === 'je' ? 'Jefe de equipo' : 'Inspector'}</span>`).join('') + [...used].map(c => `<span><i style="background:${tint(c)}"></i>${C.COLOR_NAMES[c]}</span>`).join('') + '</div>';
  }
  // Tarjeta «Hoy»: el turno de hoy (o el siguiente) en grande y cómo vas en el mes actual

  /* ---------- Adornos de temporada: Navidad, Semana Santa, Feria de Málaga, San Juan, Halloween y fiestas nacionales ----------
     Se activan solos en sus fechas y la app vuelve sola a la normalidad. Ajustes ▸ Apariencia ▸ «Adornos de temporada». */
  function easter(y) {   // Domingo de Resurrección (calendario gregoriano)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  }
  function feriaStart(y) {   // la Feria de Málaga va de sábado a sábado e incluye el 19 de agosto (2026: 15-22 ago)
    for (let d = 13; d <= 19; d++) { const x = new Date(y, 7, d); if (x.getDay() === 6) return x; }
    return new Date(y, 7, 15);
  }
  const dayNum = dt => Math.round(new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 864e5);
  function seasonOf(dt) {
    const y = dt.getFullYear(), m = dt.getMonth() + 1, d = dt.getDate(), n = dayNum(dt);
    if (m === 12 || (m === 1 && d <= 6)) return 'navidad';
    const es = dayNum(easter(y)); if (n >= es - 7 && n <= es) return 'semanasanta';
    const fs = dayNum(feriaStart(y)); if (n >= fs && n <= fs + 7) return 'feria';
    if (m === 2 && d === 28) return 'andalucia';
    if (m === 6 && (d === 23 || d === 24)) return 'sanjuan';
    if (m === 10 && d === 12) return 'hispanidad';
    if ((m === 10 && d >= 25) || (m === 11 && d === 1)) return 'halloween';
    return '';
  }
  function seasonMsg(k) {
    const ss = document.documentElement.getAttribute('data-season'); if (!ss) return '';
    const dt = C.parseKey(k), md = k.slice(5), n = dayNum(dt), es = dayNum(easter(dt.getFullYear())), fs = dayNum(feriaStart(dt.getFullYear()));
    const fixed = { '12-24': '🎄 ¡Feliz Nochebuena!', '12-25': '🎄 ¡Feliz Navidad!', '12-31': '✨ ¡Feliz Nochevieja!', '01-01': '✨ ¡Feliz Año Nuevo!', '01-05': '👑 Noche de Reyes', '01-06': '👑 ¡Feliz día de Reyes!',
      '02-28': '💚 ¡Feliz Día de Andalucía!', '06-23': '🔥 ¡Feliz Noche de San Juan!', '06-24': '🔥 San Juan', '10-12': '🇪🇸 Fiesta Nacional de España', '10-31': '🎃 ¡Feliz Halloween!', '11-01': '🕯️ Día de Todos los Santos', '08-19': '💃 ¡Viva Málaga! Día grande de la Feria' };
    if (ss === 'semanasanta') return { [es - 7]: '🌿 Domingo de Ramos', [es - 3]: '🕯️ Jueves Santo', [es - 2]: '🕯️ Viernes Santo', [es]: '🌸 Domingo de Resurrección' }[n] || '';
    if (ss === 'feria') return n === fs ? '💃 ¡Arranca la Feria de Málaga!' : (fixed[md] || '💃 Feria de Málaga');
    return fixed[md] || '';
  }
  // Efectos que caen o suben: nieve (Navidad), lunares (Feria), chispas (San Juan), murciélagos (Halloween). No se pueden tocar.
  function seasonFx(ss) {
    let fx = document.getElementById('snow');
    const kind = { navidad: 'nieve', feria: 'lunares', sanjuan: 'chispas', halloween: 'murcielagos' }[ss] || '';
    if (fx && fx.dataset.kind !== kind) { fx.remove(); fx = null; }
    if (!kind || fx) return;
    fx = document.createElement('div'); fx.id = 'snow'; fx.dataset.kind = kind; fx.setAttribute('aria-hidden', 'true');
    const cols = ['#e63946', '#ffffff', '#2a9d5c', '#f4c430', '#e63946', '#2a9d5c'];
    const nItems = kind === 'murcielagos' ? 7 : kind === 'lunares' ? 18 : 22;
    let h = '';
    for (let i = 0; i < nItems; i++) {
      const x = (i * 4.6 + (i % 3) * 7) % 100, d = (kind === 'murcielagos' ? 14 : 9) + (i % 5) * 2.3, del = -(i * 1.7) % d, sz = kind === 'lunares' ? 6 + (i % 3) * 2 : 3 + (i % 4);
      const extra = kind === 'lunares' ? `;background:${cols[i % cols.length]}` : '';
      h += `<i style="left:${x}%;width:${sz}px;height:${sz}px;animation-duration:${d}s,${3 + (i % 3)}s;animation-delay:${del}s,${-i * .4}s${extra}">${kind === 'murcielagos' ? '🦇' : ''}</i>`;
    }
    fx.innerHTML = h; document.body.appendChild(fx);
  }
  function todayCard() {
    const now = new Date(), k = C.keyOf(now), info = C.dayInfo(k), nx = C.nextShift(now);
    const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 1440 ? Math.floor(m / 1440) + ' d ' + Math.floor(m % 1440 / 60) + ' h' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
    let big = '', sub = '', col = C.dayColor(k, true);
    if (nx && nx.key === k) {
      big = C.dayCode(k) || nx.sc.code; sub = C.schedHours(nx.sc) + ' · ' + (nx.running ? 'quedan ' + dur(nx.end - now) : 'empieza en ' + dur(nx.start - now));
    } else if (nx && nx.running) {   // turno de noche de ayer aún en curso
      big = C.dayCode(nx.key) || nx.sc.code; sub = C.schedHours(nx.sc) + ' · quedan ' + dur(nx.end - now); col = C.dayColor(nx.key, true);
    } else {
      const hecho = !info.t && C.dayCode(k);   // hoy hubo turno y ya terminó
      big = info.t ? C.TYPES[info.t].code : (hecho || '—'); sub = info.t ? C.TYPES[info.t].name : (hecho ? 'Turno terminado' : 'Sin turno');
      if (nx) { const d = C.parseKey(nx.key), man = C.keyOf(C.addDays(now, 1)) === nx.key; sub += ' · próximo: <b>' + esc(C.dayCode(nx.key) || nx.sc.code) + '</b> ' + (man ? 'mañana' : d.getDate() + ' ' + monthName(d.getMonth())) + ' a las ' + nx.sc.start; }
    }
    // (el resumen del mes ya aparece debajo del calendario)
    const bg = col ? 'background:' + tint(col) + ';color:#17324d' : '';
    return `<div class="hoy" data-act="openday" data-k="${k}">
      <div class="hoy-code" style="${bg}">${esc(big)}</div>
      <div class="hoy-txt"><div class="hoy-t">HOY · ${now.getDate()} ${monthName(now.getMonth())}</div><div class="hoy-s">${sub}</div>${seasonMsg(k) ? `<div class="hoy-x">${seasonMsg(k)}</div>` : ''}
</div></div>`;
  }
  function renderCal() {
    const y = ui.y, m = ui.m, today = C.keyOf(new Date());
    const first = new Date(y, m, 1), lead = C.dowMon(first), days = C.dim(y, m);
    const ms = C.monthStats(y, m), ys = C.yearStats(y), l = L();
    let h = '';
    const exp = C.expiring(30);
    if (exp.length && ui.tab === 'cal') h += `<div class="alert ${exp.some(e => e.expired) ? 'bad' : ''}" data-act="tab" data-id="folder">${exp.map(e => esc(e.it.title) + (e.expired ? ' · caducado' : ' · caduca ' + fmtDate(e.it.expires))).join('<br>')}</div>`;
    if (!ui.quick) h += todayCard();
    const view = ui.quick ? 'm' : (ui.view || 'm');
    if (!ui.quick) h += `<div class="seg vsel">${[['w', 'Semana'], ['m', 'Mes'], ['y', 'Año']].map(([v, n]) => `<button class="${view === v ? 'on' : ''}" data-act="cview" data-id="${v}">${n}</button>`).join('')}</div>`;
    if (view === 'w') return h + weekView(today);
    if (view === 'y') return h + yearView(today);
    h += `<div class="nav"><button data-act="prevA">‹</button><div class="t" data-act="today" title="Volver a hoy">${monthName(m)} ${y}</div><button data-act="nextA">›</button></div>`;
    if (ui.quick) {
      // Los más usados (M, T, N y L) primero y en grande; el resto debajo, en pequeño
      const MAIN = ['M', 'T', 'N'], big = MAIN.map(c => S().schedules.find(x => x.code === c)).filter(Boolean);
      const tile = (id, code, sub, bgc, tc, extra) => `<button class="qt ${ui.quick === id ? 'on' : ''} ${extra || ''}" data-act="qsel" data-id="${id}" style="--c:${bgc};--tc:${tc}"><b>${esc(code)}</b><span>${esc(sub)}</span></button>`;
      h += `<div class="quick qbar"><div class="qhead"><span class="qhint">Elige y toca los días</span><label class="qadd"><input type="checkbox" id="qadd" ${ui.add ? 'checked' : ''}> 2 turnos/día</label><button class="btn sm" data-act="qstop">Hecho</button></div><div class="qrow">`;
      big.forEach(s => h += tile(s.id, s.code, C.schedHours(s).replace(/:00/g, ''), s.color, inkOn(s.color)));
      h += tile('L', 'L', 'Libre', 'var(--card)', 'var(--ink)', 'lib');
      S().schedules.filter(s => !big.includes(s)).forEach(s => h += tile(s.id, s.code || '?', C.schedHours(s).replace(/:00/g, ''), s.color, inkOn(s.color)));
      C.stateList().filter(([id]) => id !== 'L').forEach(([id, ty]) => h += tile(id, ty.code, ty.name, ty.col ? tint(ty.col) : '#e6e6eb', '#1d1c22', 'st'));
      h += `<button class="qt del ${ui.quick === 'X' ? 'on' : ''}" data-act="qsel" data-id="X"><b>⌫</b><span>${t('clear')}</span></button></div></div>`;
    }
    // Días de la semana fijos; debajo, una «tira» con el mes anterior, el actual y el siguiente para deslizar como un scroll
    h += `<div class="grid dowrow">` + root.I18N.days[l].map(d => `<div class="dow">${d}</div>`).join('') + '</div>';
    const pane = (yy, mm, id) => {
      const f = new Date(yy, mm, 1); let g = `<div class="mpane"><div class="grid"${id ? ' id="grid"' : ''}>`;
      // Los huecos del principio y del final se rellenan con los días del mes anterior / siguiente, tenues
      const ghost = dt => { const k = C.keyOf(dt), p = cellParts(k, ''); return `<div class="${p.cls.replace(' today', '')} out" style="${p.style}" aria-hidden="true">${p.inner}</div>`; };
      const ld = C.dowMon(f), nd = C.dim(yy, mm);
      for (let i = ld; i > 0; i--) g += ghost(new Date(yy, mm, 1 - i));
      for (let d = 1; d <= nd; d++) { const k = C.key(yy, mm, d), p = cellParts(k, today); g += `<div class="${p.cls}" style="${p.style}" data-k="${k}">${p.inner}</div>`; }
      const tail = (7 - (ld + nd) % 7) % 7;
      for (let i = 1; i <= tail; i++) g += ghost(new Date(yy, mm + 1, i));
      return g + '</div></div>';
    };
    const pv = new Date(y, m - 1, 1), nxm = new Date(y, m + 1, 1);
    h += `<div class="mview" id="mview"><div class="mtrack" id="mtrack">${pane(pv.getFullYear(), pv.getMonth())}${pane(y, m, true)}${pane(nxm.getFullYear(), nxm.getMonth())}</div></div>`;
    h += legendHtml(y, m);
    if (ui.quick) return h;   // poniendo turnos: solo el calendario y la barra de fichas
    // Un solo resumen del mes: tres cifras; al tocarlo se despliega el detalle
    const ca = C.carryOver(y, m)[m], pct = Math.min(100, Math.floor(ys.total / ys.annual * 1000) / 10), open = !!ui.sumOpen;
    h += `<div class="card sum">
      <div data-act="sumtoggle" style="cursor:pointer"><div class="sum3"><div><b>${C.fmtH(ms.total)}</b><span>Horas</span></div><div><b>${C.fmtH(ms.target)}</b><span>Cómputo</span></div><div><b style="color:${ca.acc < 0 ? 'var(--bad)' : 'var(--ok)'}">${(ca.acc >= 0 ? '+' : '') + C.fmtH(ca.acc)}</b><span>Arrastre</span></div></div>
      <div class="sum-more">${open ? '▲ Menos' : '▼ Más detalle'}</div></div>
      ${open ? `<div class="sum-det">
        <div class="kv"><span>Diferencia de ${monthName(m)}</span><b style="color:${ca.dif < 0 ? 'var(--bad)' : 'var(--ok)'}">${ca.has ? (ca.dif >= 0 ? '+' : '') + C.fmtH(ca.dif) : '—'}</b></div>
        <div class="kv"><span>${t('hoursNight')}</span><b>${C.fmtH(ms.night)}</b></div>
        <div class="kv"><span>${t('hoursWeekend')}</span><b>${C.fmtH(ms.wk)}</b></div>
        <div class="kv"><span>${t('hoursExtra')}</span><b>${C.fmtH(ms.extra)}</b></div>
        <div class="kv"><span>${t('yearHours')} ${y}</span><b>${C.fmtH(ys.total)} / ${ys.annual} h (${String(pct).replace(".", ",")} %)</b></div>
        <div class="kv"><span>${t('vacLeft')}</span><b>${ys.vacLeft} / 31</b></div>
      </div>` : ''}</div>`;
    h += `<p class="small muted" style="text-align:center">${t('disclaimer')}</p>`;

    return h;
  }

  /* ---------- vistas Semana y Año ---------- */
  const DOWL = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  function mondayOf(dt) { const r = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()); r.setDate(r.getDate() - C.dowMon(r)); return r; }
  function dayChips(k, info) {
    if (info.t) { const ty = C.TYPES[info.t], c = ty && ty.col ? tint(ty.col) : ''; return `<span class="wchip st" style="--c:${c || '#e6e6eb'};--tc:#1d1c22">${esc(ty ? ty.code : info.t)}</span>` + xchips(info); }
    return info.shifts.map(x => `<span class="wchip ${liveF && liveF(k, x.sc) ? 'live' : ''}" style="--c:${x.sc.color};--tc:${inkOn(x.sc.color)}">${esc(x.sc.code || '?')}</span>`).join('')
      + xchips(info);
  }
  const xchips = info => (info.extra || []).map(id => { const ty = C.TYPES[id], c = ty.col ? tint(ty.col) : ''; return `<span class="wchip st" style="--c:${c || '#e6e6eb'};--tc:#1d1c22">${esc(ty.code)}</span>`; }).join('');
  let liveF = null;
  function weekView(today) {
    const w0 = ui.wk ? new Date(ui.wk) : mondayOf(new Date()), w6 = C.addDays(w0, 6);
    const lbl = w0.getMonth() === w6.getMonth() ? `${w0.getDate()}–${w6.getDate()} ${monthName(w0.getMonth())} ${w6.getFullYear()}` : `${w0.getDate()} ${monthName(w0.getMonth()).slice(0, 3)} – ${w6.getDate()} ${monthName(w6.getMonth()).slice(0, 3)} ${w6.getFullYear()}`;
    let h = `<div class="nav"><button data-act="prevA">‹</button><div class="t" data-act="today">${lbl}</div><button data-act="nextA">›</button></div><div class="wview swipeable">`;
    let tot = 0, night = 0;
    // ¿Qué turno está en marcha ahora mismo? (una noche empezada ayer también cuenta)
    const now = new Date(), live = (k, sc) => { const d0 = C.parseKey(k), m = (now - new Date(d0.getFullYear(), d0.getMonth(), d0.getDate())) / 60000; return C.segments(sc).some(([a, b]) => m >= a && m < b); };
    liveF = live;
    for (let i = 0; i < 7; i++) {
      const dt = C.addDays(w0, i), k = C.keyOf(dt), info = C.dayInfo(k), col = C.dayColor(k, true), note = S().notes[k];
      const hol = C.isHoliday(k), we = dt.getDay() === 0 || dt.getDay() === 6, hrs = info.worked + info.credit; tot += hrs; night += info.night;
      const role = info.shifts.length ? C.dayRole(k) : '';
      const desc = info.t ? (C.TYPES[info.t] ? C.TYPES[info.t].name : '') : info.shifts.map(x => `${esc(x.sc.name)} · ${C.schedHours(x.sc)}`).join('<br>');
      h += `<div class="wrow ${k === today ? 'today' : ''} ${C.ROLE_BAND[role] ? 'rb' : ''}" data-act="openday" data-k="${k}" style="${col ? 'background:' + tint(col) + ';color:#1d1c22;' : ''}${C.ROLE_BAND[role] ? '--band:' + C.ROLE_BAND[role] : ''}">
        <div class="wd ${hol || we ? 'red' : ''}"><span>${DOWL[dt.getDay()]}</span><b>${dt.getDate()}</b></div>
        <div class="wmain">${dayChips(k, info) || '<span class="muted small">Sin turno</span>'}<div class="wdesc">${desc}${role === 'je' ? ' · Jefe de equipo' : role === 'insp' ? ' · Inspector' : ''}${hol ? `<div class="wnote" style="color:var(--holiday)">${esc(C.holidayName(k) || 'Festivo')}</div>` : ''}${note && note.text.trim() ? `<div class="wnote">${esc(note.text.trim().split('\n')[0])}</div>` : ''}</div></div>
        <div class="wh">${hrs ? C.fmtH(hrs) : ''}</div></div>`;
    }
    liveF = null;
    h += `</div><div class="card sum"><div class="sum3"><div><b>${C.fmtH(tot)}</b><span>Horas de la semana</span></div><div><b>${C.fmtH(night)}</b><span>Nocturnas</span></div></div></div>`;
    return h + `<p class="small muted" style="text-align:center">${t('disclaimer')}</p>`;
  }
  function yearView(today) {
    const y = ui.y, ys = C.yearStats(y), co = C.carryOver(y, 11), last = co[11];
    let h = `<div class="nav"><button data-act="prevA">‹</button><div class="t" data-act="today">${y}</div><button data-act="nextA">›</button></div><div class="yview swipeable">`;
    for (let m = 0; m < 12; m++) {
      const f = new Date(y, m, 1), ms = C.monthStats(y, m);
      h += `<div class="ymon" data-act="ymon" data-id="${m}"><div class="ymt"><b>${monthName(m).slice(0, 3)}</b><span>${ms.total ? C.fmtH(ms.total) : ''}</span></div><div class="ygrid">`;
      for (let i = 0; i < C.dowMon(f); i++) h += '<i class="e"></i>';
      for (let d = 1; d <= C.dim(y, m); d++) {
        const k = C.key(y, m, d), info = C.dayInfo(k), col = C.dayColor(k, true), rl = info.shifts.length && !info.t ? C.ROLE_BAND[C.dayRole(k)] : '';
        let bg = '', txt = '';
        if (info.t && info.t !== 'L') { bg = col ? tint(col) : 'var(--line)'; }
        else if (info.shifts.length) { bg = info.shifts[0].sc.color; }
        const dt = C.parseKey(k), red = C.isHoliday(k) || dt.getDay() === 0 || dt.getDay() === 6;
        h += `<i class="${k === today ? 'td' : ''} ${bg ? '' : red ? 'r' : ''}" style="${bg ? 'background:' + bg : ''}${rl ? ';box-shadow:inset 0 2px 0 0 ' + rl : ''}">${bg ? '' : d}</i>`;
      }
      h += '</div></div>';
    }
    h += `</div><div class="card sum"><div class="sum3"><div><b>${C.fmtH(ys.total)}</b><span>Horas ${y}</span></div><div><b>${ys.annual}</b><span>Jornada anual</span></div><div><b style="color:${last && last.acc < 0 ? 'var(--bad)' : 'var(--ok)'}">${last ? (last.acc >= 0 ? '+' : '') + C.fmtH(last.acc) : '—'}</b><span>Arrastre</span></div></div>
      <div class="row" style="margin-top:12px"><button class="btn soft block" data-act="carry">Arrastre del año</button></div></div>`;
    return h + `<p class="small muted" style="text-align:center">${t('disclaimer')}</p>`;
  }
  function openFab() {
    modal(`<div class="row sp"><h2>¿Qué quieres hacer?</h2><button class="icon" data-act="close">×</button></div>
      <div class="fabmenu">
        <button data-act="importpdf"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3"/></svg>Importar PDF</button>
        <button data-act="pdfmonth"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9 15l3-3 3 3"/></svg>Exportar PDF</button>
      </div>`);
  }

  /* ---------- hoja del día ---------- */
  async function openDay(k) {
    const day = S().days[k] || {}, ids = day.s || [], d = C.parseKey(k), hol = C.holidayName(k), note = S().notes[k] || { text: '', files: [] };
    const info = C.dayInfo(k);
    const rems = S().reminders.filter(r => r.date === k);
    let h = `<div class="row sp"><h2>${d.getDate()} ${monthName(d.getMonth())} ${d.getFullYear()}</h2><button class="icon" data-act="close">×</button></div>`;
    if (hol) h += `<div class="muted small" style="margin:-6px 0 8px;color:var(--holiday)">${esc(hol)}</div>`;
    // Mismas fichas que al poner turnos: los más usados primero (M, T, N, L), luego el resto y los estados
    const MAIN = ['M', 'T', 'N'], big = MAIN.map(c => S().schedules.find(x => x.code === c)).filter(Boolean);
    const dt = (act, id, on, code, sub, bgc, tc, extra) => `<button class="qt ${on ? 'on' : ''} ${extra || ''}" data-act="${act}" data-k="${k}" data-id="${id}" style="--c:${bgc};--tc:${tc}"><b>${esc(code)}</b><span>${esc(sub)}</span></button>`;
    h += `<div class="qgrid">`;
    big.forEach(s => h += dt('dtoggle', s.id, ids.includes(s.id), s.code, C.schedHours(s).replace(/:00/g, ''), s.color, inkOn(s.color)));
    h += dt('dtype', 'L', day.t === 'L', 'L', 'Libre', 'var(--card)', 'var(--ink)', 'lib');
    S().schedules.filter(s => !big.includes(s)).forEach(s => h += dt('dtoggle', s.id, ids.includes(s.id), s.code || '?', C.schedHours(s).replace(/:00/g, ''), s.color, inkOn(s.color)));
    C.stateList().filter(([c]) => c !== 'L').forEach(([c, ty]) => h += dt('dtype', c, day.t === c || (day.x || []).includes(c), ty.code, ty.name, ty.col ? tint(ty.col) : '#e6e6eb', '#1d1c22', 'st'));
    h += `<button class="qt del" data-act="dclear" data-k="${k}"><b>⌫</b><span>${t('clear')}</span></button></div>`;
    h += `<label class="chk small" style="margin:-4px 0 8px;font-size:13px"><input type="checkbox" data-act="dadd" ${ui.add ? 'checked' : ''}> 2 turnos/día (tocar suma un segundo turno)</label>`;
    if (ids.length) h += `<div class="small muted" style="margin:0 0 8px">${ids.map(id => { const sc = S().schedules.find(x => x.id === id); return sc ? `<b>${esc(sc.code)}</b> ${esc(sc.name)} · ${C.schedHours(sc)}` : ''; }).join('<br>')}</div>`;
    if ((day.x || []).length) h += `<div class="small muted" style="margin:-4px 0 8px">${day.x.filter(id => C.TYPES[id]).map(id => `+ <b>${esc(C.TYPES[id].code)}</b> ${esc(C.TYPES[id].name)} · ${day.t === 'L' ? 'día libre: computa' : 'suma'} ${C.fmtNum(C.stateCredit(id, +k.slice(0, 4)).h)} h${day.t === 'L' ? '' : ' al turno'}`).join('<br>')}</div>`;
    if (day.t === 'B') h += `<div class="seg"><button class="${(day.bt || 'enf') === 'enf' ? 'on' : ''}" data-act="dbt" data-k="${k}" data-id="enf">Enfermedad</button><button class="${day.bt === 'acc' ? 'on' : ''}" data-act="dbt" data-k="${k}" data-id="acc">Accidente laboral</button></div><div class="small muted">Se cobra según el art. 51 del convenio (orientativo).</div>`;
    if (info.shifts.length) {
      const role = C.dayRole(k);
      h += `<label>Ese día haces de</label><div class="seg">${[['vs', 'Vigilante', ''], ['je', 'Jefe de equipo', 'naranja'], ['insp', 'Inspector', 'gris']].map(([r, n, c]) => `<button class="${role === r ? 'on' : ''}" data-act="drole" data-k="${k}" data-id="${r}">${c ? `<i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${C.ROLE_BAND[r]};margin-right:4px"></i>` : ''}${n}</button>`).join('')}</div>`;
    }
    if (info.shifts.length || info.credit) h += `<div class="card small"><div class="kv"><span>${t('hoursWorked')}</span><b>${C.fmtH(info.worked + info.credit)}</b></div><div class="kv"><span>${t('hoursNight')}</span><b>${C.fmtH(info.night)}</b></div><div class="kv"><span>${t('hoursWeekend')}</span><b>${C.fmtH(info.wk)}</b></div>${info.lead ? `<div class="kv"><span>Horas de jefe de equipo</span><b>${C.fmtH(info.lead)}</b></div>` : ''}</div>`;
    h += `<label>Anotación del día</label><textarea id="ntext" data-k="${k}" placeholder="Escribe aquí (puesto, compañero, incidencias, cambio de turno…). Se guarda sola.">${esc(note.text)}</textarea><div id="nphotos">${await photosHtml(note.files, true)}</div>
      <div class="row" style="margin-top:8px"><button class="btn soft sm" data-act="nfoto" data-k="${k}">Foto</button><button class="btn soft sm" data-act="nfile" data-k="${k}">Archivo</button>${note.text || note.files.length ? `<button class="btn bad sm" data-act="ndel" data-k="${k}">${t('del')}</button>` : ''}</div>`;
    h += `<label>${t('reminders')}</label>${rems.map(r => `<div class="kv"><span>${esc(r.time)} · ${esc(r.text)}</span><button class="link" data-act="rmrem" data-id="${r.id}" data-k="${k}">×</button></div>`).join('')}
      <div class="row"><input type="time" id="rtime" value="08:00" style="width:110px"><input id="rtext" placeholder="${t('reminder')}"><button class="btn sm" data-act="addrem" data-k="${k}">${t('add')}</button></div>`;
    modal(h);
    ui.dayOpen = k;
  }
  const reopenDay = () => ui.dayOpen && openDay(ui.dayOpen);

  function setDay(k, fn, silent) { const s = S(); const d = Object.assign({}, s.days[k] || {}); fn(d); delete d.c; if (!(d.s && d.s.length)) delete d.role; if (!(d.s && d.s.length) && !d.t) delete s.days[k]; else s.days[k] = d; C.save(silent); }

  /* ---------- horarios ---------- */
  function openSched() {
    let h = `<div class="row sp"><h2>${t('shifts')}</h2><button class="icon" data-act="close">×</button></div>`;
    h += `<div class="small muted" style="margin-bottom:6px">Toca un turno para cambiar su horario y las horas que computa.</div>` + schedList();
    h += `<button class="btn block" data-act="schedit" data-id="">${t('add')}</button>`;
    modal(h);
  }
  // Lista de turnos: código, nombre, horario y lo que computa (se usa en Ajustes y en Mis turnos)

  // Estados en la misma lista que los turnos: código con su color, nombre y horas que computa
  function stateRows() {
    const y = new Date().getFullYear();
    return `<div class="slist">` + C.stateList().map(([k, ty]) => { const cr = C.stateCredit(k, y), c = ty.col ? tint(ty.col) : '#e6e6eb';
      return `<button class="srow" data-act="stedit" data-id="${k}"><span class="wchip" style="--c:${c};--tc:#1d1c22;min-width:46px;text-align:center">${esc(ty.code)}</span><span class="sinfo"><b>${esc(ty.name)}</b><span>${k === 'V' ? 'Estado · rebaja el cómputo del mes' : k === 'L' ? 'Estado · día libre' : ty.suma ? 'Estado · se suma al turno del día' : 'Estado'}</span></span><span class="scomp">${C.fmtNum(cr.h)} h<small>${cr.auto ? 'automático' : 'computa'}</small></span></button>`; }).join('') + `</div>`;
  }
  const STATE_COLORS = [['oliva', '#e8edc2'], ['verde', '#d4f0d8'], ['amarillo', '#fff1a8'], ['rojo', '#f9cfcf'], ['cian', '#cfeef4'], ['violeta', '#e3d6fa'], ['naranja', '#ffdbb8'], ['gris', '#dfe3e8'], ['', '#fde2f0'], ['', '#e6e0d4']];
  function editState(id) {
    const isNew = !id, base = id ? C.TYPES[id] : { code: '', name: '', col: '' }, st = S().settings;
    const curHex = base.col ? C.COLORS[base.col] : '', cr = id ? C.stateCredit(id, new Date().getFullYear()) : { h: 0, auto: false };
    const shv = id ? st.stateHours[id] : '', fixedH = id === 'V' || id === 'L';
    modal(`<div class="row sp"><h2>${isNew ? 'Nuevo estado' : 'Editar estado'}</h2><button class="icon" data-act="schedback">×</button></div>
      <div class="row"><div style="flex:2"><label>Nombre</label><input id="stn" value="${esc(base.name)}" placeholder="Ej. Formación"></div><div style="flex:1"><label>Código</label><input id="stc" value="${esc(base.code)}" maxlength="4" placeholder="FO" style="text-transform:uppercase"></div></div>
      <label>Color</label><div class="swatches">${['none'].concat(STATE_COLORS.map(x => x[1])).map(hx => `<button class="sw ${hx === 'none' ? (curHex ? '' : 'on') : (curHex.toLowerCase() === hx ? 'on' : '')}" data-act="stcol" data-id="${hx}" style="${hx === 'none' ? '' : 'background:' + hx}">${hx === 'none' ? '∅' : ''}</button>`).join('')}</div>
      ${fixedH ? `<p class="small muted" style="margin-top:10px">${id === 'V' ? 'Las vacaciones computan 0 h y rebajan el cómputo del mes (162 / 31 por día).' : 'El día libre computa 0 h.'}</p>` : `<label>Computa (horas al día)</label><input id="sth" type="text" inputmode="decimal" value="${shv === '' || shv === undefined || shv === null ? '' : C.fmtNum(+shv)}" placeholder="${id && cr.auto ? 'automático: ' + C.fmtNum(cr.h) : '0'}">${id === 'B' || id === 'P' || id === 'HS' ? '<div class="small muted" style="margin-top:4px">Déjalo vacío para que lo calcule la app.</div>' : ''}`}
      ${!id || (C.TYPES[id] && C.TYPES[id].custom) ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="stsuma" ${base.suma ? 'checked' : ''}> Se suma al turno del día (no lo sustituye). Ej.: formación por la tarde en un día de mañana.</label>` : ''}
      <div class="row" style="margin-top:14px"><button class="btn block" data-act="stsave" data-id="${id || ''}">${t('save')}</button></div>
      ${id && id !== 'L' ? `<button class="btn warn block" style="margin-top:8px" data-act="stdel" data-id="${id}">Eliminar estado</button>` : ''}`, sh => { sh.dataset.col = curHex || 'none'; });
  }
  function afterSched() { if (ui.tab === 'set') { closeModal(); render(); } else openSched(); }   // al guardar desde Ajustes se vuelve a Ajustes
  function schedList() {
    return `<div class="slist">` + S().schedules.map(s => `<button class="srow" data-act="schedit" data-id="${s.id}"><span class="wchip" style="--c:${s.color};--tc:${inkOn(s.color)};min-width:46px;text-align:center">${esc(s.code || '?')}</span><span class="sinfo"><b>${esc(s.name)}</b><span>${C.schedHours(s)}${s.start2 ? ' (partido)' : ''}</span></span><span class="scomp">${C.fmtNum(C.schedComp(s))} h<small>computa</small></span></button>`).join('') + `</div>`;
  }
  const PALETTE = ['#1a738c', '#d9a72b', '#17324d', '#2f7d5b', '#b91c1c', '#6b4fb0', '#4fb0c8', '#c4703a', '#7a8794', '#c2558a'];
  function editSched(id) {
    const s = S().schedules.find(x => x.id === id) || { id: '', name: '', color: PALETTE[S().schedules.length % PALETTE.length], start: '07:00', end: '15:00', brk: 0, gun: false, lead: false };
    modal(`<div class="row sp"><h2>${s.id ? t('edit') : t('add')}</h2><button class="icon" data-act="schedback">×</button></div>
      <div class="row"><div style="flex:2"><label>${t('schedName')}</label><input id="sn" value="${esc(s.name)}"></div><div style="flex:1"><label>Código</label><input id="sc" value="${esc(s.code || '')}" maxlength="4" placeholder="M" style="text-transform:uppercase"></div></div>
      <div class="row"><div style="flex:1"><label>${t('start')}</label><input type="time" id="ss" value="${s.start}"></div><div style="flex:1"><label>${t('end')}</label><input type="time" id="se" value="${s.end}"></div></div>
      <label class="chk" style="margin-top:12px"><input type="checkbox" id="sp" ${s.start2 ? 'checked' : ''} onchange="document.getElementById('sp2').hidden=!this.checked"> <b>Turno partido</b> (dos tramos en el mismo día)</label>
      <div class="row" id="sp2" ${s.start2 ? '' : 'hidden'}><div style="flex:1"><label>Entrada 2.º tramo</label><input type="time" id="ss2" value="${s.start2 || '17:00'}"></div><div style="flex:1"><label>Salida 2.º tramo</label><input type="time" id="se2" value="${s.end2 || '21:00'}"></div></div>
      <div class="row"><div style="flex:1"><label>Computa (horas)</label><input id="scomp" type="text" inputmode="decimal" value="${+s.comp > 0 ? C.fmtNum(+s.comp) : ''}" placeholder="${C.fmtNum(C.schedComp(Object.assign({}, s, { comp: 0 })))} (según horario)"></div><div style="flex:1"><label>Descanso sin pagar (min)</label><input type="number" id="sb" value="${s.brk || 0}" min="0" inputmode="numeric"></div></div>
      <div class="small muted" style="margin-top:4px">Déjalo vacío para que compute las horas del horario (menos el descanso). Pon un número si tu cuadrante le da otras horas.</div>
      <label>${t('color')}</label><div class="chips" id="pal">${PALETTE.map(c => `<button class="chip ${c === s.color ? 'on' : ''}" data-act="pal" data-c="${c}" style="padding:10px"><i style="background:${c};width:18px;height:18px"></i></button>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button class="btn block" data-act="schedsave" data-id="${s.id}">${t('save')}</button>${s.id ? `<button class="btn bad" data-act="scheddel" data-id="${s.id}">${t('del')}</button>` : ''}</div>`);
    ui.palColor = s.color;
  }

  /* ---------- arrastre de horas del año ---------- */
  function openCarry() {
    const y = ui.y, rows = C.carryOver(y), ys = C.yearStats(y);
    let h = `<div class="row sp"><h2>Arrastre de horas ${y}</h2><button class="icon" data-act="close">×</button></div>
      <p class="small muted">Cada mes se compara con su cómputo (${S().settings.refMes} h menos 162/31 h por cada día de vacaciones) y la diferencia se acumula. Las vacaciones no computan horas: 11 meses × ${S().settings.refMes} h = ${S().settings.jornadaAnual} h al año.</p>
      <table class="t"><tr><th>Mes</th><th>Horas</th><th>Cómputo</th><th>Dif.</th><th>Acumulado</th></tr>`;
    rows.forEach(r => h += `<tr style="${r.has ? '' : 'color:var(--muted)'}"><td style="text-transform:capitalize">${monthName(r.m)}</td><td>${r.has ? C.fmtH(r.total) : '—'}</td><td>${C.fmtH(r.ref)}</td><td style="color:${r.has ? (r.dif < 0 ? 'var(--bad)' : 'var(--ok)') : ''}">${r.has ? (r.dif >= 0 ? '+' : '') + C.fmtH(r.dif) : '—'}</td><td style="color:${r.acc < 0 ? 'var(--bad)' : 'var(--ok)'}"><b>${r.has ? (r.acc >= 0 ? '+' : '') + C.fmtH(r.acc) : ''}</b></td></tr>`);
    h += `</table><div class="card small" style="margin-top:10px"><div class="kv"><span>Horas del año (sin vacaciones)</span><b>${C.fmtH(ys.total)} / ${ys.annual} h</b></div><div class="kv"><span>Te faltan</span><b>${C.fmtH(Math.max(0, ys.left))} h</b></div></div>
      <button class="btn block" data-act="carrypdf">Exportar arrastre en PDF</button>`;
    modal(h);
  }

  /* ---------- impresión del mes ---------- */
  function printMonth() {
    const y = ui.y, m = ui.m, ms = C.monthStats(y, m);
    let rows = '';
    ms.perDay.forEach((i, idx) => {
      const d = idx + 1, dt = new Date(y, m, d), nm = root.I18N.days[L()][C.dowMon(dt)];
      const txt = i.t ? C.TYPES[i.t].code + ' · ' + C.TYPES[i.t].name : (i.shifts.length ? C.dayCode(i.key) + ' · ' : '') + i.shifts.map(x => C.schedHours(x.sc)).join(' + ');
      const pc = C.dayColor(i.key); rows += `<tr class="" style="${pc ? 'background:' + C.COLORS[pc] + ';-webkit-print-color-adjust:exact;print-color-adjust:exact' : ''}"><td>${d} ${nm}</td><td>${esc(txt)}</td><td class="r">${i.worked + i.credit ? C.fmtH(i.worked + i.credit) : ''}</td><td class="r">${i.night ? C.fmtH(i.night) : ''}</td><td class="r">${i.wk ? C.fmtH(i.wk) : ''}</td><td>${esc(((S().notes[i.key] || {}).text || '').replace(/\n/g, ' · '))}</td></tr>`;
    });
    $('#print').innerHTML = `<h1>${esc(t('app'))} · ${monthName(m)} ${y}</h1><table><tr><th>Día</th><th>Horario</th><th class="r">Horas</th><th class="r">Noct.</th><th class="r">Fin sem./fest.</th><th>Anotaciones</th></tr>${rows}
      <tr><th colspan="2">Total</th><th class="r">${C.fmtH(ms.total)}</th><th class="r">${C.fmtH(ms.night)}</th><th class="r">${C.fmtH(ms.wk)}</th><th>${ms.lead ? 'Jefe de equipo: ' + C.fmtH(ms.lead) + ' h' : ''}</th></tr></table>
      <p>Horas extra (más de ${C.fmtH(ms.target)} h): ${C.fmtH(ms.extra)} · Vacaciones: ${ms.vac} d · Permisos: ${ms.permit} d · IT: ${ms.sick} d</p>`;
    if (android() && android().printPage) android().printPage(); else window.print();
  }

  /* ---------- puente con Android: alarmas y widgets ---------- */
  let syncT;
  function syncNative() {
    clearTimeout(syncT);
    syncT = setTimeout(() => {
      const A = android(); if (!A) return;
      try {
        if (A.clearAlarms) {
          A.clearAlarms();
          const now = Date.now();
          S().reminders.forEach(r => { const [hh, mm] = r.time.split(':').map(Number), d = C.parseKey(r.date); d.setHours(hh, mm, 0, 0); if (d.getTime() > now) A.setAlarm(r.id, d.getTime(), r.text || t('reminder')); });
          // aviso 1 hora antes de cada turno de los próximos 14 días no se programa: sólo recordatorios del usuario
        }
        if (A.pushWidgetData) A.pushWidgetData(JSON.stringify(widgetData()));
      } catch (e) { console.warn('native', e); }
    }, 400);
  }
  function widgetData() {
    const now = new Date(), nx = C.nextShift(now), l = L();
    const week = []; const mon = C.addDays(now, -C.dowMon(now));
    for (let i = 0; i < 7; i++) { const d = C.addDays(mon, i), k = C.keyOf(d), inf = C.dayInfo(k);
      week.push({ d: root.I18N.days[l][i], n: d.getDate(), today: k === C.keyOf(now), hol: C.isHoliday(k), txt: C.dayCode(k), bg: C.dayColor(k) ? C.COLORS[C.dayColor(k)] : '', color: inf.shifts[0] ? inf.shifts[0].sc.color : '' }); }
    const ms = C.monthStats(now.getFullYear(), now.getMonth());
    const notes = Object.keys(S().notes).filter(k => k >= C.keyOf(now)).sort().slice(0, 3).map(k => k.slice(8) + '/' + k.slice(5, 7) + ': ' + (S().notes[k].text || '').slice(0, 40));
    return {
      next: nx ? { name: (C.dayCode(nx.key) || nx.sc.code) + ' · ' + nx.sc.name, day: nx.key, start: nx.sc.start, end: nx.sc.end2 || nx.sc.end, running: nx.running, startMs: nx.start.getTime(), endMs: nx.end.getTime(), color: nx.sc.color } : null,
      week, month: { label: monthName(now.getMonth()) + ' ' + now.getFullYear(), hours: C.fmtH(ms.total), night: C.fmtH(ms.night), wk: C.fmtH(ms.wk), extra: C.fmtH(ms.extra), vac: ms.vac }, notes, updated: Date.now()
    };
  }

  /* ---------- candado ---------- */
  async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('miturno:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  function showLock() {
    const el = $('#lock'); el.hidden = false;
    el.innerHTML = `<h2>${esc(t('app'))}</h2><div class="muted">${t('enterPin')}</div><input id="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off"><div id="pinerr" class="small" style="color:var(--bad);min-height:18px"></div>
      <button class="btn" data-act="unlock">${t('unlock')}</button>${S().settings.bio && android() && android().authenticate ? `<button class="btn soft" data-act="bio">${t('biometric')}</button>` : ''}`;
    setTimeout(() => { const p = $('#pin'); p && p.focus(); if (S().settings.bio && android() && android().authenticate) android().authenticate(); }, 200);
  }
  root.onBiometricResult = ok => { if (ok) { $('#lock').hidden = true; } };
  acts.unlock = async () => { const v = $('#pin').value; if ((await sha(v)) === S().settings.pin) $('#lock').hidden = true; else { $('#pinerr').textContent = t('wrongPin'); $('#pin').value = ''; } };
  acts.bio = () => android() && android().authenticate();

  /* ---------- acciones ---------- */
  Object.assign(acts, {
    tab: el => { ui.tab = el.dataset.id; closeModal(); render(); $('#view').scrollTop = 0; },
    close: closeModal,
    prev: () => { ui.m--; if (ui.m < 0) { ui.m = 11; ui.y--; } render(); },
    next: () => { ui.m++; if (ui.m > 11) { ui.m = 0; ui.y++; } render(); },
    prevA: () => moveView(-1),   // flechas: el mismo deslizamiento suave (o semana / año)
    nextA: () => moveView(1),
    cview: el => { const v = el.dataset.id; if (v === 'w' && ui.view !== 'w') { const n = new Date(); ui.wk = +(n.getFullYear() === ui.y && n.getMonth() === ui.m ? mondayOf(n) : mondayOf(new Date(ui.y, ui.m, 1))); } ui.view = v; render(); },
    ymon: el => { ui.m = +el.dataset.id; ui.view = 'm'; render(); $('#view').scrollTop = 0; },
    today: () => { const n = new Date(); ui.y = n.getFullYear(); ui.m = n.getMonth(); ui.wk = +mondayOf(n); render(); $('#view').scrollTop = 0; },
    quickstart: () => { closeModal(); const m = S().schedules.find(x => x.code === 'M') || S().schedules[0]; ui.quick = m ? m.id : 'L'; render(); $('#view').scrollTop = 0; },
    fab: openFab,
    sumtoggle: () => { ui.sumOpen = !ui.sumOpen; render(); },
    qsel: el => { ui.quick = el.dataset.id; render(); },
    qstop: () => { ui.quick = null; render(); },
    sched: openSched,
    schedit: el => editSched(el.dataset.id),
    schedback: () => afterSched(),
    stedit: el => editState(el.dataset.id),
    strestore: () => { S().settings.hiddenStates = []; C.save(); toast('Estados recuperados'); },
    stcol: el => { const sh = el.closest('.sheet') || document.querySelector('#modal .sheet') || document.querySelector('#modal'); sh.dataset.col = el.dataset.id; el.parentElement.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b === el)); },
    stsave: el => {
      const id = el.dataset.id, st = S().settings, name = $('#stn').value.trim(), code = $('#stc').value.trim().toUpperCase();
      if (!name || !code) { toast('Pon nombre y código'); return; }
      const clash = S().schedules.some(x => x.code === code) || Object.entries(C.TYPES).some(([k, ty]) => k !== id && ty.code === code);
      if (clash) { toast('Ese código ya lo usa otro turno o estado'); return; }
      const holder = document.querySelector('#modal [data-col]'), col = holder ? holder.dataset.col : 'none';
      const hEl = $('#sth'), hv = hEl ? hEl.value.trim().replace(',', '.') : null;
      if (id && C.TYPES[id] && !C.TYPES[id].custom) {
        st.stateEdit = st.stateEdit || {}; st.stateEdit[id] = { name, code, color: col };
        if (hEl) st.stateHours[id] = hv === '' ? '' : (+hv || 0);
        st.importMap[code] = id;
      } else {
        st.customStates = st.customStates || [];
        let c = st.customStates.find(x => x.id === id);
        if (!c) { c = { id: 'S' + Date.now().toString(36).toUpperCase() }; st.customStates.push(c); }
        Object.assign(c, { name, code, color: col === 'none' ? '' : col, suma: !!($('#stsuma') && $('#stsuma').checked) });
        st.stateHours[c.id] = hv === '' || hv === null ? 0 : (+hv || 0);
        st.importMap[code] = c.id;
      }
      C.save(); afterSched();
    },
    stdel: el => { const id = el.dataset.id, ty = C.TYPES[id], n = Object.values(S().days).filter(d => d.t === id).length;
      confirmBox(`¿Eliminar «${ty.name}»?` + (n ? ` Hay ${n} día(s) con este estado: ${ty.custom ? 'se quedarán vacíos' : 'se conservan, pero el estado no aparecerá para elegirlo'}.` : ''), () => {
        const st = S().settings;
        if (ty.custom) { st.customStates = st.customStates.filter(x => x.id !== id); Object.entries(S().days).forEach(([k, d]) => { if (d.t === id) delete S().days[k]; }); delete st.stateHours[id]; Object.keys(st.importMap).forEach(c => { if (st.importMap[c] === id) delete st.importMap[c]; }); }
        else { st.hiddenStates = Array.from(new Set((st.hiddenStates || []).concat(id))); }
        C.save(); afterSched(); }); },

    pal: el => { ui.palColor = el.dataset.c; document.querySelectorAll('#pal .chip').forEach(c => c.classList.toggle('on', c.dataset.c === ui.palColor)); },
    schedsave: el => {
      const id = el.dataset.id, name = $('#sn').value.trim(); if (!name) return toast('Pon un nombre');
      const o = { id: id || 's' + uid(), code: ($('#sc').value || '').trim().toUpperCase() || C.schedCode(name), name, color: ui.palColor, start: $('#ss').value || '07:00', end: $('#se').value || '15:00', brk: +$('#sb').value || 0, gun: false, lead: false };
      const cp = parseFloat(($('#scomp').value || '').replace(',', '.')); if (cp > 0) o.comp = cp;
      if ($('#sp').checked && $('#ss2').value && $('#se2').value) { o.start2 = $('#ss2').value; o.end2 = $('#se2').value; }
      const s = S(); const i = s.schedules.findIndex(x => x.id === id); if (i >= 0) s.schedules[i] = o; else s.schedules.push(o); C.save(); afterSched();
    },
    scheddel: el => confirmBox('¿Borrar este horario? Se quitará de los días donde esté.', () => { const s = S(); s.schedules = s.schedules.filter(x => x.id !== el.dataset.id); Object.values(s.days).forEach(d => d.s = (d.s || []).filter(i => i !== el.dataset.id)); C.save(); afterSched(); }),
    dtoggle: el => { setDay(el.dataset.k, d => { d.s = d.s || []; const id = el.dataset.id, i = d.s.indexOf(id);
      if (i >= 0) d.s.splice(i, 1); else if (ui.add) d.s.push(id); else d.s = [id];   // tocar = poner ese turno; con «2 turnos/día» se suma
      d.t = null; delete d.bt; }); reopenDay(); },
    dadd: el => { ui.add = el.checked; },
    dtype: el => { setDay(el.dataset.k, d => { const id = el.dataset.id;
      if (C.TYPES[id] && C.TYPES[id].suma && ((d.s || []).length ? !d.t : (!d.t || d.t === 'L'))) { if (!(d.s || []).length && !d.t) { d.t = 'L'; d.xl = 1; } d.x = d.x || []; const i = d.x.indexOf(id); if (i >= 0) d.x.splice(i, 1); else d.x.push(id); if (!d.x.length) { delete d.x; if (d.xl) { delete d.t; delete d.xl; } } return; }   // se suma al turno
      if (d.t === id) { d.t = null; delete d.bt; delete d.x; delete d.xl; } else { d.t = id; if (d.t === 'B') d.bt = d.bt || 'enf'; else delete d.bt; d.s = []; delete d.x; delete d.xl; } }); reopenDay(); },
    drole: el => { const k = el.dataset.k, s = S(), d = s.days[k]; if (!d) return; if (el.dataset.id === (s.settings.role || 'vs')) delete d.role; else d.role = el.dataset.id; C.save(true); reopenDay(); },
    dbt: el => { setDay(el.dataset.k, d => d.bt = el.dataset.id); reopenDay(); },
    dclear: el => { const s = S(); delete s.days[el.dataset.k]; C.save(); reopenDay(); },
    ndel: el => confirmBox('¿Borrar la anotación y sus fotos?', () => { const s = S(), n = s.notes[el.dataset.k]; if (n) { n.files.forEach(f => Files.del(f)); delete s.notes[el.dataset.k]; } C.save(); openDay(el.dataset.k); }),
    nsave: el => { const k = el.dataset.k, s = S(), n = s.notes[k] || { text: '', files: [] }; n.text = $('#ntext').value; if (!n.text.trim() && !n.files.length) delete s.notes[k]; else s.notes[k] = n; C.save(); toast(t('save') + ' ✓'); },
    nfoto: async el => { const ids = await pickFiles(true); addNoteFiles(el.dataset.k, ids); },
    nfile: async el => { const ids = await pickFiles(false); addNoteFiles(el.dataset.k, ids); },
    rmfile: async el => {
      const id = el.dataset.id, s = S(); let hit = false;
      Object.keys(s.notes).forEach(k => { const i = s.notes[k].files.indexOf(id); if (i >= 0) { s.notes[k].files.splice(i, 1); hit = true; } });
      s.items.forEach(it => { const i = it.files.indexOf(id); if (i >= 0) { it.files.splice(i, 1); hit = true; } });
      if (ui.editItem) { const i = ui.editItem.files.indexOf(id); if (i >= 0) { ui.editItem.files.splice(i, 1); hit = true; } }
      await Files.del(id); C.save(); if (ui.editItem) root.UI2.openItem(ui.editItem.id, true); else reopenDay();
    },
    addrem: el => { const k = el.dataset.k, tx = $('#rtext').value.trim() || t('reminder'); S().reminders.push({ id: uid(), date: k, time: $('#rtime').value || '08:00', text: tx }); C.save(); reopenDay(); toast(t('reminder') + ' ✓'); },
    rmrem: el => { const s = S(); s.reminders = s.reminders.filter(r => r.id !== el.dataset.id); C.save(); if (el.dataset.k) reopenDay(); },
    pdfmonth: () => { closeModal(); root.PdfOut.run(() => root.PdfOut.monthPdf(ui.y, ui.m)); },
    carry: openCarry,
    carrypdf: () => root.PdfOut.run(() => root.PdfOut.carryPdf(ui.y)),
    openday: el => openDay(el.dataset.k),
    help: el => root.UI2.openHelp(el && el.dataset ? el.dataset.topic : null)
  });
  async function addNoteFiles(k, ids) { const s = S(), n = s.notes[k] || { text: '', files: [] }; if ($('#ntext')) n.text = $('#ntext').value; n.files.push(...ids); s.notes[k] = n; C.save(); reopenDay(); }

  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o && !e.target.closest('.x')) return openFile(o.dataset.open);
    const el = e.target.closest('[data-act]'); if (!el) {
      const cell = e.target.closest('.cell[data-k]'); if (!cell || (ui.swiped && Date.now() - ui.swiped < 400)) return;
      if (ui.quick) { lastK = null; paint(cell.dataset.k); C.save(); } else openDay(cell.dataset.k); return;
    }
    const f = acts[el.dataset.act] || (root.UI2.acts || {})[el.dataset.act]; if (f) f(el, e);
  });
  // Marcado rápido: se marca tocando cada día (sin arrastrar)
  let lastK = null;
  function paint(k) {
    if (!k || k === lastK || !ui.quick) return; lastK = k;
    const add = $('#qadd') && $('#qadd').checked; ui.add = add;
    setDay(k, d => {
      const q = ui.quick;
      if (q === 'X') { delete d.s; d.t = null; delete d.bt; return; }
      if (C.TYPES[q] && C.TYPES[q].suma && ((d.s || []).length ? !d.t : (!d.t || d.t === 'L'))) { if (!(d.s || []).length && !d.t) { d.t = 'L'; d.xl = 1; } d.x = d.x || []; const i = d.x.indexOf(q); if (i >= 0) d.x.splice(i, 1); else d.x.push(q); if (!d.x.length) { delete d.x; if (d.xl) { delete d.t; delete d.xl; } } return; }   // se suma al turno
      if (C.TYPES[q]) { delete d.x; delete d.xl; if (d.t === q) { d.t = null; d.s = []; delete d.bt; return; } d.s = []; d.t = q; if (q === 'B') d.bt = d.bt || 'enf'; else delete d.bt; return; }
      if (!add && !d.t && d.s && d.s.length === 1 && d.s[0] === q) { d.s = []; return; }   // tocar otra vez el mismo turno lo quita
      d.t = null; delete d.bt; d.s = d.s || [];
      if (add) { if (!d.s.includes(q)) d.s.push(q); } else d.s = [q];
    }, true);
    const el = document.querySelector('.cell[data-k="' + k + '"]');   // se actualiza la celda al momento
    if (el) { const p = cellParts(k, C.keyOf(new Date())); el.className = p.cls; el.setAttribute('style', p.style); el.innerHTML = p.inner; }
  }
  // Deslizar a izquierda/derecha sobre el calendario: el mes sigue al dedo y se ve llegar el siguiente, como un scroll
  let sw = null, sliding = false;
  const track = () => $('#mtrack');
  function fitHeight() { const mv = $('#mview'), g = $('#grid'); if (mv && g) mv.style.height = g.parentElement.offsetHeight + 'px'; }
  root.UI_fit = fitHeight;
  function setX(px, anim) { const tr = track(); if (!tr) return; tr.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1)' : 'none'; tr.style.transform = `translateX(calc(-100% / 3 + ${px}px))`; }
  // dir: 1 = mes siguiente, -1 = anterior, 0 = volver a su sitio
  function slide(dir) {
    const tr = track(); if (!tr || sliding) { if (dir) acts[dir > 0 ? 'next' : 'prev'](); return; }
    const w = $('#mview').offsetWidth;
    if (!dir) { setX(0, true); return; }
    sliding = true; setX(-dir * w, true);
    const mv = $('#mview'), target = tr.children[dir > 0 ? 2 : 0].firstElementChild; if (mv && target) mv.style.height = target.offsetHeight + 'px';
    let done = false; const fin = () => { if (done) return; done = true; sliding = false; acts[dir > 0 ? 'next' : 'prev'](); };
    tr.addEventListener('transitionend', fin, { once: true }); setTimeout(fin, 400);
  }
  root.UI_slide = slide;
  root.UI_season = { seasonOf, easter, feriaStart };
  function moveView(dir) {
    const v = ui.quick ? 'm' : (ui.view || 'm');
    if (v === 'm') return slide(dir);
    if (v === 'w') { const w = C.addDays(ui.wk ? new Date(ui.wk) : mondayOf(new Date()), 7 * dir); ui.wk = +w; ui.y = w.getFullYear(); ui.m = w.getMonth(); }
    else ui.y += dir;
    ui.anim = dir; render();
  }
  document.addEventListener('touchstart', e => {
    const simple = !!(e.target.closest && e.target.closest('.swipeable'));
    if (ui.tab !== 'cal' || sliding || !(simple || e.target.closest('#mview'))) { sw = null; return; }
    const t0 = e.touches[0]; sw = { x: t0.clientX, y: t0.clientY, t: Date.now(), mode: null, dx: 0, simple };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!sw) return; const t1 = e.touches[0], dx = t1.clientX - sw.x, dy = t1.clientY - sw.y;
    if (!sw.mode) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; sw.mode = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; }
    if (sw.mode !== 'h') return;
    sw.dx = dx; if (sw.simple) { const el = $('.swipeable'); if (el) { el.style.transition = 'none'; el.style.transform = `translateX(${dx * 0.35}px)`; el.style.opacity = 1 - Math.min(.5, Math.abs(dx) / 600); } return; } setX(dx, false);
  }, { passive: true });
  const endSwipe = e => {
    if (!sw) return; const s0 = sw; sw = null; if (s0.mode !== 'h') return;
    ui.swiped = Date.now();
    if (s0.simple) { const el = $('.swipeable'); if (Math.abs(s0.dx) > 60) moveView(s0.dx < 0 ? 1 : -1); else if (el) { el.style.transition = 'transform .2s, opacity .2s'; el.style.transform = ''; el.style.opacity = ''; } return; }
    const w = $('#mview').offsetWidth, v = Math.abs(s0.dx) / Math.max(1, Date.now() - s0.t);
    if (e.type !== 'touchcancel' && (Math.abs(s0.dx) > w * 0.25 || (v > 0.35 && Math.abs(s0.dx) > 30))) slide(s0.dx < 0 ? 1 : -1); else slide(0);
  };
  document.addEventListener('touchend', endSwipe, { passive: true }); document.addEventListener('touchcancel', endSwipe, { passive: true });
  document.addEventListener('input', e => {
    if (e.target.id === 'qadd') ui.add = e.target.checked;
    if (e.target.id === 'ntext') { clearTimeout(ui.nt); const k = e.target.dataset.k, v = e.target.value; ui.nt = setTimeout(() => saveNote(k, v), 500); }
  });
  function saveNote(k, text) { const s = S(), n = s.notes[k] || { text: '', files: [] }; n.text = text; if (!n.text.trim() && !n.files.length) delete s.notes[k]; else s.notes[k] = n; C.save(true); }


  /* ---------- arranque ---------- */
  root.UI = { ui, acts, t, esc, inkOn, schedList, stateRows, uid, Files, fileUrl, photosHtml, pickFiles, toast, modal, closeModal, confirmBox, render, fmtDate, monthName, help, openFile, syncNative, sha, android };
  C.load();
  // Resaltado dinámico de hoy: al cambiar de día (medianoche) el halo pasa al día siguiente
  let lastToday = C.keyOf(new Date());
  function tick() {
    const today = C.keyOf(new Date());
    if (today !== lastToday) { lastToday = today; if (ui.tab === 'cal') render(); }
  }
  setInterval(tick, 60000);
  // Al volver a la app tras cerrarla (o tras un rato en segundo plano), se abre otra vez en el Calendario, en el mes actual
  let hiddenAt = 0;
  function goToday() { const n = new Date(); ui.tab = 'cal'; ui.y = n.getFullYear(); ui.m = n.getMonth(); ui.wk = +mondayOf(n); ui.quick = null; render(); const v = $('#view'); if (v) v.scrollTop = 0; }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    if (away >= 2 * 60000 && !document.querySelector('#modal:not([hidden])')) goToday();
    else tick();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) goToday(); });   // Safari: vuelve desde la caché
  document.addEventListener('DOMContentLoaded', () => {   // ui2.js se carga después de este archivo
    C.onChange(() => { render(); syncNative(); });
    if (S().settings.pin) showLock();
    render(); syncNative();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); syncNative(); } });
    if (!S().settings.manualSeen) { S().settings.manualSeen = true; C.save(); setTimeout(() => root.UI2.openHelp(null), 600); }
  });
})(window);
