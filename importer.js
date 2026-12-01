/* Importar el cuadrante individual en PDF: extrae el texto con pdf.js, localiza los días 1…31 y el código de cada día,
   y rellena el mes tras una vista previa. Funciona con tres disposiciones: días en fila, días en columna o calendario. */
(function (root) {
  'use strict';
  const C = root.Core;
  const S = () => C.get();
  const MONTHS = [
    ['enero', 'gener', 'urtarrila', 'ene'], ['febrero', 'febrer', 'otsaila', 'feb'], ['marzo', 'marc', 'martxoa'], ['abril', 'apirila', 'abr'],
    ['mayo', 'maig', 'maiatza', 'may'], ['junio', 'juny', 'ekaina', 'jun'], ['julio', 'juliol', 'uztaila', 'jul'], ['agosto', 'agost', 'abuztua', 'ago'],
    ['septiembre', 'setiembre', 'setembre', 'iraila', 'sep', 'sept'], ['octubre', 'urria', 'oct'], ['noviembre', 'novembre', 'azaroa', 'nov'], ['diciembre', 'desembre', 'abendua', 'dic']
  ];
  const WD1 = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const WD2 = ['LU', 'MA', 'MI', 'JU', 'VI', 'SA', 'DO'];
  const WD3 = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'];
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
  const median = a => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const DAYRE = /^0?([1-9]|[12]\d|3[01])$/;
  const RANGE = /(\d{1,2})(?:[:.h](\d{2}))?\s*(?:-|–|a)\s*(\d{1,2})(?:[:.h](\d{2}))?/i;

  /* ---------- 1. Texto con posiciones ---------- */
  async function extract(buf) {
    const pdfjs = await import('./lib/pdfjs/pdf.min.js');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs/pdf.worker.min.js', location.href).href;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const toks = []; let yBase = 0;
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p), vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent();
      tc.items.forEach(it => {
        if (!it.str || !it.str.trim()) return;
        const tr = it.transform, h = Math.abs(it.height || tr[3]) || 8, w = it.width || h * it.str.length * 0.5;
        const x0 = tr[4], yc = yBase + (vp.height - tr[5]) - h / 2;
        // Un mismo trozo de texto puede traer varias palabras: se reparten proporcionalmente
        const str = it.str, item = { x0, w, k: 0 }; let re = /\S+/g, m;
        while ((m = re.exec(str))) {
          const a = m.index / str.length, b = (m.index + m[0].length) / str.length;
          toks.push({ s: m[0], n: norm(m[0]), x: x0 + w * a, w: w * (b - a), cx: x0 + w * (a + b) / 2, cy: yc, h, page: p, item, ti: item.k++ });
        }
      });
      yBase += vp.height + 40;
    }
    return toks;
  }

  /* ---------- 2. Mes y año ---------- */
  function detectMonth(toks) {
    let month = -1, year = 0, best = -1;
    const yearAt = i => { for (let j = Math.max(0, i - 2); j <= Math.min(toks.length - 1, i + 3); j++) { const y = toks[j].s.match(/\b(20[2-4]\d)\b/); if (y) return +y[1]; } return 0; };
    toks.forEach((t, i) => {
      const n = t.n.replace(/[^A-Z]/g, '').toLowerCase();
      const mi = MONTHS.findIndex(a => a.includes(n));
      if (mi >= 0) { const y = yearAt(i), score = y ? 2 : 1; if (score > best) { best = score; month = mi; if (y) year = y; } }
      const mm = t.s.match(/\b(\d{1,2})[\/-](20[2-4]\d)\b/); if (mm && +mm[1] >= 1 && +mm[1] <= 12 && best < 2) { best = 2; month = +mm[1] - 1; year = +mm[2]; }
    });
    if (!year) for (const t of toks) { const y = t.s.match(/\b(20[2-4]\d)\b/); if (y) { year = +y[1]; break; } }
    return { month, year };
  }

  // Leyenda del PDF: «M 06:00 A 14:00  T 14:00 A 22:00». También vale el mismo patrón dentro del calendario.
  function detectLegend(toks) {
    const votes = {};
    for (let i = 0; i < toks.length - 1; i++) {
      const code = toks[i].n.replace(/[^A-Z0-9]/g, '');
      if (!/^[A-Z][A-Z0-9]{0,3}$/.test(code)) continue;
      const rest = toks.slice(i + 1, i + 5).map(t => t.s).join(' '), m = rest.match(new RegExp('^' + RANGE.source, 'i'));
      if (!m) continue;
      const r = C.pad(+m[1]) + ':' + (m[2] || '00') + '-' + C.pad(+m[3]) + ':' + (m[4] || '00');
      (votes[code] = votes[code] || {})[r] = (votes[code][r] || 0) + 1;
    }
    const out = {};
    Object.entries(votes).forEach(([c, v]) => { const best = Object.entries(v).sort((a, b) => b[1] - a[1])[0][0]; out[c] = best.split('-'); });
    return out;
  }

  /* ---------- 3. Localizar los días ---------- */
  function groupBy(list, key, tol) {
    const s = list.slice().sort((a, b) => key(a) - key(b)), g = [];
    s.forEach(t => { const last = g[g.length - 1]; if (last && Math.abs(key(t) - last.k) <= tol) { last.items.push(t); last.k = (last.k * (last.items.length - 1) + key(t)) / last.items.length; } else g.push({ k: key(t), items: [t] }); });
    return g;
  }
  // Días en línea (fila o columna). Admite días partidos en varias líneas (1-15 y 16-31).
  function lineLayout(toks, axis) {
    const along = axis === 'row' ? (t => t.cx) : (t => t.cy), perp = axis === 'row' ? (t => t.cy) : (t => t.cx);
    const days = toks.filter(t => DAYRE.test(t.s));
    if (days.length < 28) return null;
    const tol = Math.max(2, median(days.map(t => t.h)) * 0.6);
    const lines = groupBy(days, perp, tol);
    const runs = [];
    lines.forEach(L => {
      const s = L.items.slice().sort((a, b) => along(a) - along(b));
      for (let i = 0; i < s.length; i++) {
        const v0 = +s[i].s; const run = [s[i]];
        for (let j = i + 1; j < s.length && +s[j].s === v0 + run.length; j++) run.push(s[j]);
        if (run.length >= 5) runs.push({ start: v0, toks: run, perp: L.k });
      }
    });
    // Encadenar tramos 1…N
    let next = 1; const chain = [];
    while (next <= 31) {
      const r = runs.filter(x => x.start === next).sort((a, b) => b.toks.length - a.toks.length)[0];
      if (!r) break; chain.push(r); next += r.toks.length;
    }
    const n = next - 1;
    if (n < 28) return null;
    const dayToks = []; chain.forEach(r => r.toks.forEach(t => dayToks.push(Object.assign({ seg: r }, t))));
    const gaps = []; chain.forEach(r => { for (let i = 1; i < r.toks.length; i++) gaps.push(along(r.toks[i]) - along(r.toks[i - 1])); });
    return { axis, along, perp, n, chain, dayToks, step: median(gaps) || 10, tol };
  }

  // Filas/columnas candidatas con los códigos de cada día
  function lineCandidates(toks, L) {
    const used = new Set(L.dayToks.map(t => t.s + '@' + t.cx + ',' + t.cy));
    const others = toks.filter(t => !used.has(t.s + '@' + t.cx + ',' + t.cy));
    const lines = groupBy(others, L.perp, L.tol);
    const cands = [];
    // Para cada tramo de días se buscan las líneas que quedan después (debajo o a la derecha), en orden
    const perSeg = L.chain.map(seg => lines.filter(l => l.k > seg.perp + L.tol * 0.5).sort((a, b) => a.k - b.k));
    const maxRows = Math.max(...perSeg.map(p => p.length));
    for (let r = 0; r < maxRows; r++) {
      const cells = {}; let filled = 0; let label = '';
      L.chain.forEach((seg, si) => {
        const line = perSeg[si][r]; if (!line) return;
        // Cada texto de la línea se asigna a una columna de día. Si un bloque con N palabras cubre justo N columnas, una por columna.
        const asg = new Map();
        if (L.axis === 'row') {
          const byItem = new Map(); line.items.forEach(t => { if (t.item && t.item.k > 1) { if (!byItem.has(t.item)) byItem.set(t.item, []); byItem.get(t.item).push(t); } });
          byItem.forEach((ts, it) => {
            const cols = seg.toks.filter(d => d.cx >= it.x0 - L.step * 0.35 && d.cx <= it.x0 + it.w + L.step * 0.35).sort((a, b) => a.cx - b.cx);
            if (cols.length === it.k) ts.sort((a, b) => a.ti - b.ti).forEach((t, i) => asg.set(t, +cols[i].s));
          });
        }
        // Dos reglas: por centro (texto centrado) o por borde derecho de la casilla (números alineados a la derecha, como en LibreOffice).
        const rules = {
          center: t => { let best = null, bd = L.step * 0.5; seg.toks.forEach(d => { const dd = Math.abs(L.along(t) - L.along(d)); if (dd < bd) { bd = dd; best = +d.s; } }); return best; },
          right: t => { const c = L.along(t); for (const d of seg.toks) { const re = (L.axis === 'row' ? d.x + d.w : d.cy + d.h / 2); if (c > re - L.step && c <= re + 1) return +d.s; } return null; }
        };
        let pickA = null, pickScore = Infinity;
        ['center', 'right'].forEach(rn => {
          const a = new Map(asg), used = {}; let miss = 0, coll = 0;
          line.items.forEach(t => { if (a.has(t)) return; const v = rules[rn](t); if (v === null) miss++; else a.set(t, v); });
          a.forEach(v => { used[v] = (used[v] || 0) + 1; }); Object.values(used).forEach(c => { if (c > 1) coll += c - 1; });
          const sc = coll * 2 + miss; if (sc < pickScore) { pickScore = sc; pickA = a; }
        });
        pickA.forEach((v, t) => asg.set(t, v));
        const segDays = new Set(seg.toks.map(d => +d.s));
        line.items.slice().sort((x, y) => L.along(x) - L.along(y)).forEach(t => {
          const v = asg.get(t); if (v === undefined || !segDays.has(v)) return;
          if (cells[v] === undefined) { cells[v] = t.s; filled++; } else cells[v] += ' ' + t.s;
        });
        if (si === 0) { const first = L.along(seg.toks[0]); label = line.items.filter(t => !asg.has(t) && L.along(t) < first - L.step * 0.5).map(t => t.s).join(' '); }
      });
      if (filled >= 5) cands.push({ label: label.trim(), cells, filled });
    }
    return cands;
  }

  // Calendario mensual (7 columnas, número del día y el código debajo o al lado)
  function gridLayout(toks) {
    const ordered = toks.slice().sort((a, b) => (Math.abs(a.cy - b.cy) < 3 ? a.cx - b.cx : a.cy - b.cy));
    const seq = []; let want = 1;
    for (const t of ordered) { if (DAYRE.test(t.s) && +t.s === want) { seq.push(t); want++; } }
    if (seq.length < 28) return null;
    const xg = []; for (let i = 1; i < seq.length; i++) if (Math.abs(seq[i].cy - seq[i - 1].cy) < 3) xg.push(seq[i].cx - seq[i - 1].cx);
    const yg = []; for (let i = 7; i < seq.length; i++) yg.push(seq[i].cy - seq[i - 7].cy);
    const colW = median(xg.filter(g => g > 0)) || 40, rowH = median(yg.filter(g => g > 0)) || 40;
    const daySet = new Set(seq);
    const cells = {};
    seq.forEach(d => {
      const hit = toks.filter(t => !daySet.has(t) && t.cx > d.cx - colW * 0.5 && t.cx < d.cx + colW * 0.9 && t.cy > d.cy - d.h * 0.6 && t.cy < d.cy + rowH * 0.85)
        .sort((a, b) => a.cy - b.cy || a.cx - b.cx);
      if (hit.length) cells[+d.s] = hit.map(t => t.s).join(' ');
    });
    return { axis: 'grid', n: seq.length, cands: [{ label: '', cells, filled: Object.keys(cells).length }] };
  }

  // Descarta la fila de letras del día de la semana (L M X J V S D)
  function isWeekdayRow(c, y, m) {
    if (y < 2000 || m < 0) return false;
    let ok = 0, tot = 0;
    Object.entries(c.cells).forEach(([d, txt]) => { const w = C.dowMon(new Date(y, m, +d)); const n = norm(txt); tot++; if (n === WD1[w] || n === WD2[w] || n === WD3[w]) ok++; });
    return tot >= 5 && ok / tot >= 0.7;
  }

  function analyse(toks, fallback) {
    let { month, year } = detectMonth(toks);
    if (month < 0) month = fallback.m; if (!year) year = fallback.y;
    let layout = lineLayout(toks, 'row') || lineLayout(toks, 'col');
    let cands;
    if (layout) cands = lineCandidates(toks, layout).filter(c => !isWeekdayRow(c, year, month));
    else { layout = gridLayout(toks); cands = layout ? layout.cands : []; }
    const legend = detectLegend(toks);
    if (!layout || !cands.length) return { ok: false, month, year, toks, legend };
    const name = norm(S().settings.importName);
    let pick = 0;
    if (name) { const i = cands.findIndex(c => norm(c.label).includes(name) || name.includes(norm(c.label)) && c.label); if (i >= 0) pick = i; }
    return { ok: true, month, year, n: layout.n, axis: layout.axis, cands, pick, toks, legend };
  }

  /* ---------- 4. Traducir códigos ---------- */
  function cellActions(txt) {
    const map = S().settings.importMap, out = { s: [], t: null, unknown: [], ranges: [] };
    if (!txt) return out;
    const r = txt.match(RANGE);
    if (r) { const st = C.pad(+r[1]) + ':' + (r[2] || '00'), en = C.pad(+r[3]) + ':' + (r[4] || '00'); out.ranges.push([st, en]); txt = txt.replace(RANGE, ' '); }
    txt.split(/[\s\/+,;|]+/).forEach(raw => {
      const k = norm(raw).replace(/[^A-Z0-9]/g, ''); if (!k) return;
      if (/^\d+([.,]\d+)?$/.test(k)) return;      // horas sueltas o totales
      const a = map[k];
      if (a === undefined) { out.unknown.push(k); return; }
      if (a === '-') return;
      if (['V', 'L', 'P', 'B'].includes(a)) out.t = a; else if (C.schedById(a) && !out.s.includes(a)) out.s.push(a);
    });
    return out;
  }
  function scheduleForRange(st, en, create) {
    const s = S(); let sc = s.schedules.find(x => x.start === st && x.end === en);
    if (!sc && create) { sc = { id: 's' + root.UI.uid(), code: (+st.slice(0, 2)) + '-' + (+en.slice(0, 2)), name: st + '-' + en, color: ['#2aa3a3', '#8a5fb5', '#d9a72b', '#d46a9b'][s.schedules.length % 4], start: st, end: en, brk: 0, gun: false, lead: false }; s.schedules.push(sc); }
    return sc;
  }

  /* ---------- 5. Vista previa y aplicar ---------- */
  let cur = null;
  const U = () => root.UI;
  function actionLabel(a) {
    const parts = a.s.map(id => { const sc = C.schedById(id); return sc ? `<span class="chip" style="padding:2px 8px;font-size:12px"><i style="background:${sc.color}"></i>${U().esc(sc.name)}</span>` : ''; });
    if (a.t) parts.push(`<span class="tag ${a.t}" style="font-size:12px;padding:2px 8px;border-radius:8px">${{ V: 'Vacaciones', L: 'Libre', P: 'Permiso', B: 'Baja' }[a.t]}</span>`);
    a.ranges.forEach(([x, y]) => { if (!scheduleForRange(x, y, false)) parts.push(`<span class="small">${x}-${y} (horario nuevo)</span>`); else { const sc = scheduleForRange(x, y, false); parts.push(`<span class="chip" style="padding:2px 8px;font-size:12px"><i style="background:${sc.color}"></i>${U().esc(sc.name)}</span>`); } });
    if (a.unknown.length) parts.push(`<span class="badge warn">${U().esc(a.unknown.join(' '))}?</span>`);
    return parts.join(' ') || '<span class="muted small">—</span>';
  }
  function optionList(sel) {
    const o = [['-', 'Ignorar'], ['V', 'Vacaciones'], ['L', 'Libre'], ['P', 'Permiso'], ['B', 'Baja']].concat(S().schedules.map(s => [s.id, s.name + ' (' + s.start + '-' + s.end + ')']));
    return o.map(([v, n]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${U().esc(n)}</option>`).join('');
  }
  function preview() {
    const u = U(), a = cur, esc = u.esc;
    if (!a.ok) {
      u.modal(`<div class="row sp"><h2>Importar cuadrante</h2><button class="icon" data-act="close">×</button></div>
        <div class="alert bad">No he encontrado los días del mes (del 1 al 28-31) en este PDF.</div>
        <p class="small">Comprueba que es el PDF individual del cuadrante y que no es una foto escaneada (tiene que tener texto seleccionable).</p>
        <details><summary class="small">Ver el texto que se ha leído</summary><div class="body small">${esc(a.toks.slice(0, 300).map(t => t.s).join(' '))}</div></details>`);
      return;
    }
    const c = a.cands[a.pick], dim = C.dim(a.year, a.month), codes = new Set();
    let rows = '';
    for (let d = 1; d <= dim; d++) {
      const txt = c.cells[d] || '', act = cellActions(txt);
      txt.split(/[\s\/+,;|]+/).forEach(x => { const k = norm(x).replace(/[^A-Z0-9]/g, ''); if (k && !/^\d+$/.test(k)) codes.add(k); });
      const dt = new Date(a.year, a.month, d), wd = root.I18N.days[S().settings.lang][C.dowMon(dt)];
      rows += `<tr><td>${d} <span class="muted small">${wd}</span></td><td style="text-align:left">${esc(txt)}</td><td style="text-align:left">${actionLabel(act)}</td></tr>`;
    }
    const map = S().settings.importMap;
    const mon = root.I18N.months.es;
    let h = `<div class="row sp"><h2>Importar cuadrante</h2><button class="icon" data-act="close">×</button></div>
      <div class="row"><select id="imM">${mon.map((n, i) => `<option value="${i}" ${i === a.month ? 'selected' : ''}>${n}</option>`).join('')}</select><input id="imY" type="number" value="${a.year}" style="width:100px"></div>
      ${a.n !== dim ? `<div class="alert">El PDF tiene ${a.n} días y ${mon[a.month]} tiene ${dim}. Revisa el mes.</div>` : ''}`;
    if (a.cands.length > 1) h += `<label>Tu fila en el cuadrante</label><select id="imRow">${a.cands.map((x, i) => `<option value="${i}" ${i === a.pick ? 'selected' : ''}>${esc(x.label || 'Fila ' + (i + 1))} · ${esc(Object.values(x.cells).slice(0, 6).join(' '))}…</option>`).join('')}</select>`;
    h += `<label>Qué significa cada código</label><div class="card" style="padding:8px 12px">`;
    [...codes].sort().forEach(k => h += `<div class="row sp" style="margin:4px 0"><b style="min-width:54px">${esc(k)}${a.legend[k] ? `<div class="muted small" style="font-weight:400">${a.legend[k][0]}-${a.legend[k][1]}</div>` : ''}</b><select data-imcode="${esc(k)}">${map[k] === undefined ? '<option value="" selected>¿Qué es?</option>' : ''}${optionList(map[k])}</select></div>`);
    h += `</div>`;
    if (Object.keys(a.legend).length) h += `<label class="chk"><input type="checkbox" id="imLeg" ${a.useLegend !== false ? 'checked' : ''}> Ajustar mis horarios a las horas de la leyenda del PDF (${esc(Object.entries(a.legend).map(([c, r]) => c + ' ' + r.join('-')).join(' · '))})</label>`;
    h += `<label class="chk"><input type="checkbox" id="imClear" ${S().settings.importClearBlank ? 'checked' : ''}> Dejar vacíos los días que el PDF tiene en blanco</label>
      <table class="t" style="margin-top:8px"><tr><th>Día</th><th style="text-align:left">PDF</th><th style="text-align:left">Se marcará</th></tr>${rows}</table>
      <div class="row" style="margin-top:14px;position:sticky;bottom:0"><button class="btn block" data-act="imapply">Aplicar a ${mon[a.month]} ${a.year}</button><button class="btn soft" data-act="close">Cancelar</button></div>
      <p class="small muted">Las notas y los recordatorios del mes no se tocan.</p>`;
    u.modal(h);
  }
  function apply() {
    const a = cur, c = a.cands[a.pick], s = S(), dim = C.dim(a.year, a.month), clear = document.getElementById('imClear').checked;
    s.settings.importClearBlank = clear;
    const leg = document.getElementById('imLeg');
    if (leg && leg.checked) applyLegend(a.legend);
    let n = 0, unknown = new Set();
    for (let d = 1; d <= dim; d++) {
      const k = C.key(a.year, a.month, d), txt = c.cells[d] || '', act = cellActions(txt);
      act.unknown.forEach(x => unknown.add(x));
      act.ranges.forEach(([x, y]) => { const sc = scheduleForRange(x, y, true); if (!act.s.includes(sc.id)) act.s.push(sc.id); });
      if (!txt.trim() || (!act.s.length && !act.t)) { if (clear && !txt.trim()) delete s.days[k]; continue; }
      const day = { s: act.t && act.t !== 'P' ? [] : act.s, t: act.t };
      const codes = txt.split(/[\s\/+,;|]+/).map(x => norm(x).replace(/[^A-Z0-9]/g, '')).filter(x => x && !/^\d+$/.test(x) && S().settings.importMap[x] && C.schedById(S().settings.importMap[x]));
      if (day.s.length && codes.length) day.c = codes.join('/');      // se ve el código original del cuadrante (M1, T2…)
      if (act.t === 'B') day.bt = 'enf';
      if (!day.t) delete day.t;
      s.days[k] = day; n++;
    }
    const u = U(); u.closeModal(); u.ui.y = a.year; u.ui.m = a.month; u.ui.tab = 'cal';
    C.save();
    u.toast(`${n} días importados` + (unknown.size ? ` · sin asignar: ${[...unknown].join(', ')}` : ''));
  }

  function applyLegend(legend) {
    const s = S(), map = s.settings.importMap;
    // Horas que pide cada horario según los códigos que lo usan
    const want = {};
    Object.entries(legend).forEach(([code, r]) => { const id = map[code]; if (id && C.schedById(id)) (want[id] = want[id] || []).push([code, r]); });
    Object.entries(legend).forEach(([code, [st, en]]) => {
      const id = map[code];
      if (id === undefined) { map[code] = scheduleForRange(st, en, true).id; const sc = C.schedById(map[code]); if (/^\d/.test(sc.name)) sc.name = code; sc.code = code; return; }
      const sc = C.schedById(id); if (!sc) return;                       // V, L, P, B o ignorar: no se toca
      const same = (want[id] || []).every(([, r]) => r[0] === st && r[1] === en);
      if (same) { sc.start = st; sc.end = en; }                          // un único horario para ese código: se ajusta
      else map[code] = scheduleForRange(st, en, true).id;                // horas distintas: horario propio para el código
    });
  }

  async function run(buf) {
    const u = U();
    u.modal('<h2>Leyendo el PDF…</h2><div class="muted small">Un momento.</div>');
    try {
      const toks = await extract(buf);
      cur = analyse(toks, { y: u.ui.y, m: u.ui.m });
      preview();
    } catch (e) {
      console.error(e);
      u.modal(`<div class="row sp"><h2>Importar cuadrante</h2><button class="icon" data-act="close">×</button></div><div class="alert bad">No se ha podido abrir el PDF. ¿Está protegido con contraseña o dañado?</div>`);
    }
  }
  function pick() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,.pdf';
    i.onchange = async () => { if (i.files[0]) run(await i.files[0].arrayBuffer()); };
    i.click();
  }
  // PDF compartido desde otra app (WhatsApp, correo…) hacia Mi Turno
  root.onSharedPdf = function () {
    const A = root.Android; if (!A || !A.takeSharedPdf) return;
    const b64 = A.takeSharedPdf(); if (!b64) return;
    const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    run(u8.buffer);
  };

  // Eventos de la vista previa
  document.addEventListener('change', e => {
    const el = e.target; if (!cur) return;
    if (el.dataset && el.dataset.imcode !== undefined && el.closest('#modal')) { S().settings.importMap[el.dataset.imcode] = el.value || '-'; C.save(true); preview(); }
    else if (el.id === 'imRow') { cur.pick = +el.value; preview(); }
    else if (el.id === 'imLeg') { cur.useLegend = el.checked; }
    else if (el.id === 'imM' || el.id === 'imY') { cur.month = +document.getElementById('imM').value; cur.year = +document.getElementById('imY').value || cur.year; preview(); }
  });
  Object.assign(root.UI.acts, { importpdf: pick, imapply: apply });

  root.Importer = { extract, analyse, cellActions, detectMonth, run, pick, _norm: norm };
})(window);
