/* PDF del mes y del arrastre de horas, generados como archivo (funciona en iPhone y Android sin imprimir). Usa pdf-lib (licencia MIT). */
(function (root) {
  'use strict';
  const C = root.Core, S = () => C.get();
  const hex = h => { const n = parseInt(String(h || '#ffffff').slice(1), 16); return root.PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
  // Las fuentes estándar del PDF solo admiten Latin-1: se cambian o quitan los caracteres que no caben
  const safe = s => String(s == null ? '' : s).replace(/[–—]/g, '-').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/\n/g, ' · ').replace(/[^\x20-\x7E\xA0-\xFF·]/g, '');
  const NAVY = '#17324D', TEAL = '#1A738C', MUTED = '#586B7F', LINE = '#D5DDE6', WEEKEND = '#EDF2F5', HOL = '#FCE8E8';

  async function newDoc(title, subtitle) {
    const { PDFDocument, StandardFonts } = root.PDFLib;
    const doc = await PDFDocument.create(), f = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold);
    doc.setTitle(safe(title)); doc.setCreator('Mi Turno');
    const W = 595.28, H = 841.89, M = 36;
    const ctx = { doc, f, fb, W, H, M, page: null, y: 0 };
    ctx.newPage = () => {
      ctx.page = doc.addPage([W, H]); ctx.y = H - M;
      ctx.text(safe(title).toUpperCase(), M, ctx.y - 14, 15, fb, NAVY);
      ctx.text(safe(subtitle), M, ctx.y - 30, 9, f, MUTED);
      ctx.page.drawRectangle({ x: M, y: ctx.y - 40, width: W - 2 * M, height: 2, color: hex(TEAL) });
      ctx.y -= 56;
    };
    ctx.text = (s, x, y, size, font, col, maxW) => {
      let t = safe(s); const fo = font || f;
      if (maxW) while (t && fo.widthOfTextAtSize(t, size) > maxW) t = t.slice(0, -2) + '…'.replace('…', '.');
      ctx.page.drawText(t, { x, y, size, font: fo, color: hex(col || NAVY) });
    };
    ctx.rect = (x, y, w, h, fill, border) => ctx.page.drawRectangle({ x, y, width: w, height: h, color: fill ? hex(fill) : undefined, borderColor: border ? hex(border) : undefined, borderWidth: border ? 0.5 : 0 });
    // Tabla: cols = [{t, w, align}], filas = [{cells:[...], bg, bold}]
    ctx.table = (cols, rows, opt) => {
      const rh = (opt && opt.rh) || 16, x0 = M;
      const head = () => {
        ctx.rect(x0, ctx.y - rh, W - 2 * M, rh, '#F2F5FA', LINE);
        let x = x0; cols.forEach(c => { ctx.text(c.t, c.align === 'r' ? x + c.w - 4 - fb.widthOfTextAtSize(safe(c.t), 8) : x + 4, ctx.y - rh + 5, 8, fb, MUTED); x += c.w; });
        ctx.y -= rh;
      };
      head();
      rows.forEach(r => {
        if (ctx.y - rh < M + 30) { ctx.newPage(); head(); }
        ctx.rect(x0, ctx.y - rh, W - 2 * M, rh, r.bg || '#FFFFFF', LINE);
        let x = x0;
        r.cells.forEach((v, i) => {
          const c = cols[i], fo = r.bold ? fb : f, s = safe(v), sz = 8.5;
          const tx = c.align === 'r' ? x + c.w - 4 - fo.widthOfTextAtSize(s, sz) : x + 4;
          ctx.text(s, tx, ctx.y - rh + 5, sz, fo, r.color && r.color[i] ? r.color[i] : NAVY, c.w - 8);
          x += c.w;
        });
        ctx.y -= rh;
      });
    };
    ctx.footer = () => {
      const pages = doc.getPages();
      pages.forEach((p, i) => p.drawText(safe(`Mi Turno · generado el ${new Date().toLocaleDateString('es-ES')} ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · página ${i + 1} de ${pages.length}`), { x: M, y: 20, size: 7.5, font: f, color: hex(MUTED) }));
    };
    ctx.newPage();
    return ctx;
  }

  const MONTHS = () => root.I18N.months.es, DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const fh = h => h ? C.fmtH(h) : '';

  async function monthPdf(y, m) {
    const st = S().settings, ms = C.monthStats(y, m), name = st.importName || '';
    const ctx = await newDoc(`Mis turnos · ${MONTHS()[m]} ${y}`, (name ? name + (st.tip ? ' · TIP ' + st.tip : '') + ' · ' : '') + 'Horas, nocturnas, fines de semana y festivos');
    const cols = [{ t: 'Día', w: 46 }, { t: 'Turno', w: 52 }, { t: 'Horario', w: 92 }, { t: 'Horas', w: 44, align: 'r' }, { t: 'Noct.', w: 40, align: 'r' }, { t: 'Fin s./fest.', w: 54, align: 'r' }, { t: 'Anotaciones', w: ctx.W - 2 * ctx.M - 328 }];
    const rows = ms.perDay.map((i, idx) => {
      const d = idx + 1, dt = new Date(y, m, d), hol = C.isHoliday(i.key), we = dt.getDay() === 0 || dt.getDay() === 6, col = C.dayColor(i.key);
      const code = C.dayCode(i.key), hor = i.t ? C.TYPES[i.t].name : i.shifts.map(x => x.sc.start + '-' + x.sc.end).join(' + ');
      const note = ((S().notes[i.key] || {}).text || '') + (hol ? (S().notes[i.key] && S().notes[i.key].text ? ' · ' : '') + C.holidayName(i.key) : '');
      return { cells: [d + ' ' + DOW[C.dowMon(dt)], code, hor, fh(i.worked + i.credit), fh(i.night), fh(i.wk), note], bg: col ? C.COLORS[col] : hol ? HOL : we ? WEEKEND : null, color: [hol || we ? '#B91C1C' : null] };
    });
    rows.push({ cells: ['TOTAL', '', '', C.fmtH(ms.total), C.fmtH(ms.night), C.fmtH(ms.wk), ''], bold: true, bg: '#F2F5FA' });
    ctx.table(cols, rows);
    // Resumen y arrastre
    const ca = C.carryOver(y, m), cm = ca[m], ref = cm.ref;
    ctx.y -= 14;
    const line = (a, b) => { if (ctx.y < ctx.M + 40) ctx.newPage(); ctx.text(a, ctx.M, ctx.y, 9.5, ctx.f, MUTED); ctx.text(b, ctx.M + 260, ctx.y, 9.5, ctx.fb, NAVY); ctx.y -= 15; };
    line('Cómputo del mes' + (ms.vac ? ' (' + ms.vac + ' d de vacaciones)' : ''), C.fmtH(ref) + ' h');
    line('Diferencia del mes', (cm.dif >= 0 ? '+' : '') + C.fmtH(cm.dif) + ' h');
    line('Arrastre acumulado (enero-' + MONTHS()[m] + ')', (cm.acc >= 0 ? '+' : '') + C.fmtH(cm.acc) + ' h');
    if (ms.extra) line('Horas extra (más de ' + C.fmtH(ref) + ' h)', C.fmtH(ms.extra) + ' h');
    if (ms.lead) line('Horas como jefe de equipo', C.fmtH(ms.lead) + ' h');
    const bt = Object.entries(ms.byType || {}).map(([k, n]) => C.TYPES[k].code + ' ' + n).join(' · ');
    if (bt) line('Días de ausencia o estado', bt);
    legend(ctx, y, m);
    ctx.footer();
    return { bytes: await ctx.doc.save(), name: `MiTurno_${MONTHS()[m].toUpperCase()}_${y}.pdf` };
  }
  function legend(ctx, y, m) {
    const used = new Set(); for (let d = 1; d <= C.dim(y, m); d++) { const c = C.dayColor(C.key(y, m, d)); if (c) used.add(c); }
    if (!used.size) return;
    ctx.y -= 6; let x = ctx.M;
    ctx.text('Leyenda:', x, ctx.y, 8.5, ctx.fb, MUTED); x += 44;
    used.forEach(c => { ctx.rect(x, ctx.y - 2, 10, 10, C.COLORS[c], LINE); ctx.text(C.COLOR_NAMES[c], x + 14, ctx.y, 8.5, ctx.f, NAVY); x += 22 + ctx.f.widthOfTextAtSize(C.COLOR_NAMES[c], 8.5) + 8; });
    ctx.y -= 16;
  }

  async function carryPdf(y) {
    const st = S().settings, rows = C.carryOver(y), ys = C.yearStats(y);
    const ctx = await newDoc(`Arrastre de horas · ${y}`, (st.importName ? st.importName + ' · ' : '') + `Cómputo mensual ${st.refMes} h · jornada anual ${st.jornadaAnual} h`);
    const cols = [{ t: 'Mes', w: 110 }, { t: 'Horas', w: 70, align: 'r' }, { t: 'Cómputo', w: 70, align: 'r' }, { t: 'Diferencia', w: 80, align: 'r' }, { t: 'Arrastre acumulado', w: 100, align: 'r' }, { t: 'Vacaciones', w: ctx.W - 2 * ctx.M - 430, align: 'r' }];
    ctx.table(cols, rows.map(r => ({
      cells: [MONTHS()[r.m], r.has ? C.fmtH(r.total) : '-', C.fmtH(r.ref), r.has ? (r.dif >= 0 ? '+' : '') + C.fmtH(r.dif) : '-', r.has ? (r.acc >= 0 ? '+' : '') + C.fmtH(r.acc) : '-', r.vac ? r.vac + ' d' : ''],
      color: [null, null, null, r.dif < 0 ? '#B91C1C' : '#2F7D5B', r.acc < 0 ? '#B91C1C' : '#2F7D5B'], bg: r.has ? null : '#FAFBFD'
    })), { rh: 18 });
    ctx.y -= 16;
    ctx.text(`Horas del año sin vacaciones: ${C.fmtH(ys.total)} de ${ys.annual} h · faltan ${C.fmtH(Math.max(0, ys.left))} h`, ctx.M, ctx.y, 9.5, ctx.fb, NAVY); ctx.y -= 14;
    ctx.text('Arrastre: horas de cada mes menos su cómputo (162 h menos 162/31 h por día de vacaciones), acumulado desde enero. 11 meses x 162 h = 1.782 h (art. 52).', ctx.M, ctx.y, 8, ctx.f, MUTED, ctx.W - 2 * ctx.M);
    ctx.footer();
    return { bytes: await ctx.doc.save(), name: `MiTurno_ARRASTRE_${y}.pdf` };
  }

  // Entrega: Android -> visor/compartir; iPhone -> hoja de compartir (Guardar en Archivos, WhatsApp…); navegador -> descarga
  async function deliver(out) {
    const blob = new Blob([out.bytes], { type: 'application/pdf' });
    const A = root.Android;
    if (A && A.openFile) {
      let bin = ''; const u8 = out.bytes; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      A.openFile(out.name, 'application/pdf', btoa(bin)); return;
    }
    try {
      const file = new File([blob], out.name, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: out.name }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = out.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function run(fn) {
    const U = root.UI; U.toast('Generando PDF…');
    try { await deliver(await fn()); } catch (e) { console.error(e); U.toast('No se pudo generar el PDF'); }
  }
  root.PdfOut = { monthPdf, carryPdf, deliver, run };
})(window);
