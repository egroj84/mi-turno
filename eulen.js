/* Importar el cuadrante ANUAL en PDF de VIVO EULEN («Informe cuadrante gráfico por empleado»): una página por mes,
   cada día con su hora de entrada y salida; las incidencias (VA = vacaciones…) en una fila aparte. Los días vacíos son L (libre).
   Cada mes se comprueba contra el total de horas que trae el propio PDF. */
(function (root) {
  'use strict';
  const C = root.Core, S = () => C.get();
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
  // Códigos de incidencia de EULEN -> estado de Mi Turno
  const INC = { VA: 'V', VAC: 'V', V: 'V', IT: 'B', BA: 'B', BAJA: 'B', AT: 'B', PR: 'P', PE: 'P', LR: 'P', AP: 'AP', AS: 'AP', HS: 'HS', PNR: 'PNR', PN: 'PNR', L: 'L', LI: 'L', DL: 'L' };
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
  const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };

  async function pagesText(buf) {
    const pdfjs = await import('./lib/pdfjs/pdf.min.js');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs/pdf.worker.min.js', location.href).href;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise, out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p), vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent(), toks = [];
      tc.items.forEach(it => {
        if (!it.str || !it.str.trim()) return;
        // Coordenadas de pantalla con la rotación de la página aplicada (los PDF de EULEN vienen girados)
        const m = pdfjs.Util.transform(vp.transform, it.transform), str = it.str;
        const fs = Math.hypot(m[0], m[1]) || 1, ux = m[0] / fs, uy = m[1] / fs, h = Math.hypot(m[2], m[3]) || 6;
        const w = (it.width || 0) * (fs / (Math.hypot(it.transform[0], it.transform[1]) || 1)) || h * str.length * 0.5;
        const vx = m[2] / h, vy = m[3] / h;
        let re = /\S+/g, mm;
        while ((mm = re.exec(str))) {
          const a = mm.index / str.length, b = (mm.index + mm[0].length) / str.length, along = w * (a + b) / 2;
          toks.push({ s: mm[0], cx: m[4] + ux * along + vx * h / 2, cy: m[5] + uy * along + vy * h / 2, h });
        }
      });
      out.push({ toks, text: tc.items.map(i => i.str).join(' ') });
    }
    return out;
  }

  // Una página = un mes
  function parsePage(pg) {
    const txt = norm(pg.text);
    const mm = txt.match(/MES\s*:\s*([A-Z]+)/), ym = txt.match(/ANO\s*:\s*(20\d\d)/);
    if (!mm || !ym) return null;
    const month = MESES.indexOf(mm[1].toLowerCase()); if (month < 0) return null;
    const year = +ym[1], dim = C.dim(year, month);
    // Fila con los números de día 1…N (la más larga seguida)
    const nums = pg.toks.filter(t => /^\d{1,2}$/.test(t.s) && +t.s >= 1 && +t.s <= 31);
    const rows = {}; nums.forEach(t => { const k = Math.round(t.cy / 3); (rows[k] = rows[k] || []).push(t); });
    let head = null;
    Object.values(rows).forEach(r => { r.sort((a, b) => a.cx - b.cx); const seq = []; let want = 1; r.forEach(t => { if (+t.s === want) { seq.push(t); want++; } }); if (seq.length >= 28 && (!head || seq.length > head.length)) head = seq; });
    if (!head) return null;
    const step = median(head.slice(1).map((t, i) => t.cx - head[i].cx)) || 20, hy = median(head.map(t => t.cy));
    const col = t => { let best = null, bd = step * 0.55; head.forEach(d => { const dd = Math.abs(t.cx - d.cx); if (dd < bd) { bd = dd; best = +d.s; } }); return best; };
    // Totales del PDF para comprobar
    const tot = txt.match(/TOTAL\.\s*([\d.,]+)/), totH = tot ? parseFloat(tot[1].replace(',', '.')) : null;
    // Debajo de la cabecera: horas (entrada/salida) y códigos de incidencia, por columna
    // Límite inferior: la fila «Turnos no facturables» (horas por día) y los totales; las incidencias van por encima
    const lim = (pg.toks.find(t => /^facturables$/i.test(t.s)) || {}).cy || Infinity;
    const below = pg.toks.filter(t => t.cy > hy + 4 && t.cy < lim - 3);
    const days = {};
    for (let d = 1; d <= dim; d++) days[d] = { times: [], inc: [] };
    below.filter(t => TIME.test(t.s)).forEach(t => { const d = col(t); if (d && days[d]) days[d].times.push(t); });
    below.filter(t => /^[A-Z]{1,4}$/.test(norm(t.s)) && !/^[LMXJVSD]$/.test(t.s) && !['TOT', 'INC'].includes(norm(t.s))).forEach(t => {
      const d = col(t); if (d && days[d]) days[d].inc.push(norm(t.s));
    });
    // Cada día: pares entrada/salida en orden vertical; 00:00-23:59 es una incidencia de día completo
    const out = {};
    for (let d = 1; d <= dim; d++) {
      const ts = days[d].times.sort((a, b) => a.cy - b.cy).map(t => t.s), pairs = [];
      for (let i = 0; i + 1 < ts.length; i += 2) if (!(ts[i] === '00:00' && ts[i + 1] === '23:59')) pairs.push([ts[i], ts[i + 1]]);
      const inc = days[d].inc.filter(c => c.length >= 2 || INC[c]);
      out[d] = { pairs, inc };
    }
    return { year, month, dim, days: out, totH };
  }

  function schedFor(st, en, create) {
    const s = S(); let sc = s.schedules.find(x => x.start === st && x.end === en && !x.start2);
    if (!sc && create) { sc = { id: 's' + root.UI.uid(), code: (+st.slice(0, 2)) + '-' + (+en.slice(0, 2)), name: st + '-' + en, color: ['#2aa3a3', '#8a5fb5', '#c4703a', '#7a8794'][s.schedules.length % 4], start: st, end: en, brk: 0, gun: false, lead: false }; s.schedules.push(sc); }
    return sc;
  }
  // Qué se marcará cada día
  function dayPlan(day) {
    const st = S().settings, map = Object.assign({}, INC, st.eulenMap || {});
    const codes = day.inc.map(c => map[c]).filter(Boolean), unknown = day.inc.filter(c => !map[c]);
    if (codes.length) return { t: codes[0], unknown };
    if (day.pairs.length) return { pairs: day.pairs, unknown };
    return { t: 'L', unknown };
  }
  // Horas del mes calculadas como lo hace la app, para compararlas con el total del PDF
  function monthHours(m) {
    let h = 0;
    Object.values(m.days).forEach(d => { const p = dayPlan(d); (p.pairs || []).forEach(([a, b]) => { const sc = schedFor(a, b, false) || { start: a, end: b }; h += C.shiftStats(sc, C.key(m.year, m.month, 1)).hours; }); });
    return h;
  }

  let CUR = null;
  const U = () => root.UI;
  function preview() {
    const u = U(), esc = u.esc, months = CUR.months;
    if (!months.length) { u.modal(`<div class="row sp"><h2>Cuadrante anual VIVO EULEN</h2><button class="icon" data-act="close">×</button></div><div class="alert bad">No he encontrado meses en este PDF. Tiene que ser el «Informe cuadrante gráfico por empleado» de VIVO EULEN.</div>`); return; }
    let h = `<div class="row sp"><h2>Cuadrante anual VIVO EULEN</h2><button class="icon" data-act="close">×</button></div>
      <div class="alert"><b>Comprueba la importación.</b> La lectura del PDF es automática y puede fallar. Revisa que cada mes cuadra con el total de horas del PDF (✓) y, después, compara el calendario con el PDF.</div>
      ${CUR.name ? `<div class="small muted" style="margin-bottom:6px">${esc(CUR.name)}</div>` : ''}
      <table class="t"><tr><th>Mes</th><th>Turnos</th><th>V</th><th>L</th><th>Horas</th><th>PDF</th></tr>`;
    const unk = new Set();
    months.forEach(m => {
      let sh = 0, v = 0, l = 0, other = 0; const byCode = {};
      Object.values(m.days).forEach(d => { const p = dayPlan(d); p.unknown.forEach(x => unk.add(x)); if (p.pairs) { sh++; p.pairs.forEach(([a, b]) => { const sc = schedFor(a, b, false); const c = sc ? sc.code : a + '-' + b; byCode[c] = (byCode[c] || 0) + 1; }); } else if (p.t === 'V') v++; else if (p.t === 'L') l++; else other++; });
      const hh = monthHours(m), ok = m.totH === null || Math.abs(hh - m.totH) < 0.01;
      h += `<tr><td style="text-transform:capitalize">${MESES[m.month]}</td><td title="${esc(Object.entries(byCode).map(([c, n]) => c + ' ' + n).join(' · '))}">${sh}<div class="muted small">${esc(Object.entries(byCode).map(([c, n]) => c + ' ' + n).join(' '))}</div></td><td>${v || ''}</td><td>${l}</td><td>${C.fmtH(hh)}</td><td>${m.totH === null ? '—' : `<span class="badge ${ok ? 'ok' : 'warn'}">${ok ? '✓' : '⚠ ' + C.fmtH(m.totH)}</span>`}</td></tr>`;
    });
    h += `</table>`;
    if (unk.size) h += `<label>Códigos de incidencia sin traducir</label><div class="card" style="padding:8px 12px">${[...unk].map(c => `<div class="row sp" style="margin:4px 0"><b>${esc(c)}</b><select data-eulen="${esc(c)}"><option value="">¿Qué es?</option>${Object.entries(C.TYPES).map(([k, ty]) => `<option value="${k}">${ty.code} · ${esc(ty.name)}</option>`).join('')}</select></div>`).join('')}</div>`;
    const news = new Set(); months.forEach(m => Object.values(m.days).forEach(d => (dayPlan(d).pairs || []).forEach(([a, b]) => { if (!schedFor(a, b, false)) news.add(a + '-' + b); })));
    if (news.size) h += `<div class="small muted">Horarios nuevos que se crearán: ${esc([...news].join(', '))}.</div>`;
    h += `<p class="small muted">Se sustituyen los turnos de ${months.length === 12 ? 'todo ' + months[0].year : 'esos meses'}. Las anotaciones y los recordatorios no se tocan. Los días vacíos del PDF se marcan como L (libre).</p>
      <button class="btn block" data-act="eulenapply">Importar ${months.length} mes(es)</button>`;
    u.modal(h);
  }
  function apply() {
    const s = S(); let n = 0;
    CUR.months.forEach(m => {
      for (let d = 1; d <= m.dim; d++) {
        const k = C.key(m.year, m.month, d), p = dayPlan(m.days[d]), prev = s.days[k] || {};
        if (p.pairs) {
          const ids = p.pairs.map(([a, b]) => schedFor(a, b, true).id), day = { s: ids };
          if (prev.role && prev.s && prev.s.length) day.role = prev.role;    // se conserva el rol marcado a mano
          s.days[k] = day;
        } else { s.days[k] = { s: [], t: p.t }; if (p.t === 'B') s.days[k].bt = 'enf'; }
        n++;
      }
    });
    const u = U(), first = CUR.months[0]; u.closeModal(); u.ui.tab = 'cal'; u.ui.y = first.year; u.ui.m = first.month;
    C.save(); u.toast(`${n} días importados de ${CUR.months.length} mes(es) · compáralos con tu PDF`);
  }
  async function run(buf) {
    const u = U(); u.modal('<h2>Leyendo el cuadrante anual…</h2><div class="muted small">Un momento.</div>');
    try {
      const pages = await pagesText(buf), months = [];
      pages.forEach(pg => { const m = parsePage(pg); if (m && !months.some(x => x.year === m.year && x.month === m.month)) months.push(m); });
      months.sort((a, b) => a.year - b.year || a.month - b.month);
      const nm = pages.length ? (pages[0].text.match(/Nombre\s*:\s*([^\n]+?)\s{2,}|Nombre\s*:\s*([A-ZÁÉÍÓÚÑ ]+?)\s+TIP/i) || []) : [];
      CUR = { months, name: ((nm[1] || nm[2] || '').trim()) };
      preview();
    } catch (e) { console.error(e); u.modal(`<div class="row sp"><h2>Cuadrante anual VIVO EULEN</h2><button class="icon" data-act="close">×</button></div><div class="alert bad">No se ha podido abrir el PDF.</div>`); }
  }
  function pick() { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,.pdf'; i.onchange = async () => { if (i.files[0]) run(await i.files[0].arrayBuffer()); }; i.click(); }
  document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.eulen !== undefined && CUR) { const st = S().settings; st.eulenMap = st.eulenMap || {}; if (el.value) st.eulenMap[el.dataset.eulen] = el.value; else delete st.eulenMap[el.dataset.eulen]; C.save(true); preview(); } });
  Object.assign(root.UI.acts, { importeulen: pick, eulenapply: apply });
  root.Eulen = { run, pick, parsePage, pagesText, dayPlan, monthHours };
})(window);
