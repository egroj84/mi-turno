/* Interfaz (2): nómina, convenio, carpeta profesional, ajustes y manual. */
(function (root) {
  'use strict';
  const C = root.Core, U = root.UI, $ = s => document.querySelector(s);
  const S = () => C.get(), esc = U.esc, t = U.t, ui = U.ui;
  const acts = {};
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ================= NÓMINA ================= */
  const LABEL = { lead: 'Plus jefe de equipo', nb: 'Plus Nochebuena / Nochevieja', otros: 'Otros complementos', baja: 'IT (ajuste según art. 51)', pnr: 'Permiso no retribuido (PNR)' };
  async function renderPay() {
    const y = ui.py, m = ui.pm, p = C.payroll(y, m), l = S().settings.lang, ym = y + '-' + C.pad(m + 1);
    const lab = k => LABEL[k] || t(k === 'paga' ? 'extraPay' : k);
    let h = `<div class="nav"><button data-act="pprev">‹</button><div class="t">${U.monthName(m)} ${y}</div><button data-act="pnext">›</button></div>`;
    if (y < 2026 || y > 2030) h += `<div class="alert">El convenio 2026-2030 sólo tiene tablas para esos años; se usa la tabla más cercana.</div>`;
    h += `<div class="card" style="text-align:center"><div class="muted small">${t('net')}</div><div class="big">${C.money(p.net)}</div><div class="muted small">${t('gross')}: ${C.money(p.gross)}</div></div>`;
    h += `<div class="card"><div class="row sp"><h2>${t('breakdown')}</h2>${U.help('nomina')}</div>`;
    p.rows.forEach(([k, v]) => { if (v !== 0 || ['base', 'pel'].includes(k) || (k === 'lead' && S().settings.role !== 'insp')) h += `<div class="kv"><span>${esc(lab(k))}${k === 'lead' ? ` <span class="muted small">(${C.fmtH(p.ms.lead)} h × ${C.money(p.P.jefe)})</span>` : ''}${k === 'night' ? ` <span class="muted small">(${C.fmtH(p.ms.nightPay)} h)</span>` : ''}${k === 'weekend' ? ` <span class="muted small">(${C.fmtH(p.ms.wk)} h)</span>` : ''}${k === 'extraHours' ? ` <span class="muted small">(${C.fmtH(p.ms.extra)} h × ${C.money(p.hExtra)})</span>` : ''}</span><b>${C.money(v)}</b></div>`; });
    h += `<div class="kv"><span><b>${t('gross')}</b></span><b>${C.money(p.gross)}</b></div></div>`;
    h += `<div class="card"><h2>${t('deductions')}</h2>
      <div class="kv"><span>Base de cotización</span><b>${C.money(p.baseCC)}</b></div>
      <div class="kv"><span>Contingencias comunes (4,70 %)</span><b>-${C.money(p.ss.cc)}</b></div>
      <div class="kv"><span>MEI (0,15 %)</span><b>-${C.money(p.ss.mei)}</b></div>
      <div class="kv"><span>Desempleo (${String(p.ss.des_pct).replace('.', ',')} %)</span><b>-${C.money(p.ss.des)}</b></div>
      <div class="kv"><span>Formación profesional (0,10 %)</span><b>-${C.money(p.ss.fp)}</b></div>
      <div class="kv"><span>${t('irpf')} (${String(p.irpfPct).replace('.', ',')} %)</span><b>-${C.money(p.irpf)}</b></div></div>`;
    if (!p.ms.lead && S().settings.role === 'vs') h += `<div class="small muted" style="margin:-4px 2px 8px">Plus jefe de equipo: en la hoja de cada día elige «Ese día haces de ▸ Jefe de equipo», o en Ajustes ▸ Calendario ▸ Días de jefe de equipo elige «Todos mis turnos».</div>`;
    if (p.bajaDias) h += `<div class="alert">Este mes tienes ${p.bajaDias} día(s) de IT. La estimación aplica los porcentajes del art. 51 del convenio. Los 3 primeros días y los dos primeros procesos del año tienen reglas propias: compruébalo con tu empresa.</div>`;
    // Nómina real
    const mine = S().payslips.filter(x => x.ym === ym);
    h += `<div class="card"><div class="row sp"><h2>${t('payslips')}</h2>${U.help('nominareal')}</div>`;
    for (const ps of mine) {
      const diff = ps.net ? C.r2(ps.net - p.net) : null;
      h += `<div class="kv"><span>Líquido real: <b>${C.money(ps.net)}</b>${diff !== null ? ` <span class="badge ${Math.abs(diff) < 15 ? 'ok' : 'warn'}">${diff >= 0 ? '+' : ''}${C.money(diff)} frente a la estimación</span>` : ''}</span><button class="link" data-act="rmps" data-id="${ps.id}">×</button></div>`;
    }
    h += `<label>Líquido real que has cobrado este mes (€)</label><input id="psnet" type="text" inputmode="decimal" placeholder="Ej. 1350,25"><button class="btn block" style="margin-top:8px" data-act="pssave" data-ym="${ym}">${t('save')}</button></div>`;
    // Finiquito
    const today = C.keyOf(new Date());
    h += `<div class="card"><div class="row sp"><h2>${t('severance')}</h2>${U.help('finiquito')}</div><div class="muted small">Cálculo orientativo: pagas extra proporcionales, vacaciones no disfrutadas y días del mes. No incluye indemnización.</div>
      <label>Fecha de baja en la empresa</label><input type="date" id="fqd" value="${today}"><label>Días de vacaciones ya disfrutados este año</label><input type="number" id="fqv" value="${C.yearStats(+today.slice(0, 4)).vac}" min="0" max="31">
      <button class="btn block" style="margin-top:10px" data-act="fq">Calcular</button><div id="fqres"></div></div>`;
    h += `<p class="small muted" style="text-align:center">${t('disclaimer')}</p>`;
    return h;
  }
  acts.pprev = () => { ui.pm--; if (ui.pm < 0) { ui.pm = 11; ui.py--; } U.render(); };
  acts.pnext = () => { ui.pm++; if (ui.pm > 11) { ui.pm = 0; ui.py++; } U.render(); };
  acts.psfile = async el => { const ids = await U.pickFiles(false); if (ids[0]) { ui.psFile = ids[0]; U.toast('Archivo listo: pulsa Guardar'); } };
  acts.pssave = el => { const net = parseFloat(String($('#psnet').value).replace(',', '.')); if (isNaN(net) || net <= 0) return U.toast('Escribe el líquido de tu nómina'); const s = S(); s.payslips = s.payslips.filter(x => x.ym !== el.dataset.ym); s.payslips.push({ id: U.uid(), ym: el.dataset.ym, net }); C.save(); };
  acts.rmps = el => { const s = S(), i = s.payslips.findIndex(x => x.id === el.dataset.id); if (i >= 0) { if (s.payslips[i].fileId) U.Files.del(s.payslips[i].fileId); s.payslips.splice(i, 1); C.save(); } };
  acts.fq = () => {
    const f = C.finiquito($('#fqd').value, $('#fqv').value);
    $('#fqres').innerHTML = `<div style="margin-top:10px"><div class="kv"><span>Paga de Navidad (${f.dayOfYear} días)</span><b>${C.money(f.pNav)}</b></div><div class="kv"><span>Paga de marzo (${f.dayOfYear} días)</span><b>${C.money(f.pMar)}</b></div><div class="kv"><span>Paga de julio</span><b>${C.money(f.pJul)}</b></div>
      <div class="kv"><span>Vacaciones: ${String(f.vacProp).replace('.', ',')} d generadas − disfrutadas = ${String(f.vacPend).replace('.', ',')} d</span><b>${C.money(f.vacMoney)}</b></div><div class="kv"><span>Salario de ${f.diasMes} día(s) del mes</span><b>${C.money(f.salMes)}</b></div>
      <div class="kv"><span><b>Total bruto orientativo</b></span><b>${C.money(f.total)}</b></div></div>`;
  };

  /* ================= CONVENIO ================= */
  function renderConv() {
    const sub = ui.sub.conv || 'sal';
    let h = `<div class="seg"><button class="${sub === 'sal' ? 'on' : ''}" data-act="csub" data-id="sal">${t('salaryTable')}</button><button class="${sub === 'perm' ? 'on' : ''}" data-act="csub" data-id="perm">${t('permits')}</button><button class="${sub === 'txt' ? 'on' : ''}" data-act="csub" data-id="txt">${t('text')}</button></div>`;
    if (sub === 'sal') {
      const y = ui.cy || Math.min(Math.max(new Date().getFullYear(), 2026), 2030), V = root.DATA.vig[y];
      h += `<div class="card"><div class="row sp"><h2>Vigilante de Seguridad</h2><select id="cyear" style="width:100px">${[2026, 2027, 2028, 2029, 2030].map(a => `<option ${a === y ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
        <div class="kv"><span>Salario base (mes)</span><b>${C.money(V.base)}</b></div><div class="kv"><span>Plus de peligrosidad mínimo</span><b>${C.money(V.pel)}</b></div><div class="kv"><span>Plus de transporte</span><b>${C.money(V.transp)}</b></div><div class="kv"><span>Plus de vestuario</span><b>${C.money(V.vest)}</b></div>
        <div class="kv"><span>Plus de jefe de equipo <span class="muted small">(${C.money(root.DATA.jefeEquipo[y])}/h)</span></span><b>${C.money(root.DATA.jefeEquipoMes[y])}</b></div>
        <div class="kv"><span><b>Total mensual</b></span><b>${C.money(V.base + V.pel + V.transp + V.vest)}</b></div><div class="kv"><span><b>Total anual</b> (3 pagas extra)</span><b>${C.money((V.base + V.pel) * 15 + (V.transp + V.vest) * 12)}</b></div></div>
        <div class="card"><h2>Pluses por hora</h2><div class="kv"><span>Trabajo nocturno (22 a 6 h)</span><b>${C.money(root.DATA.nocturno[y])}</b></div><div class="kv"><span>Sábado, domingo y festivo</span><b>${C.money(root.DATA.finde[y])}</b></div><div class="kv"><span>Peligrosidad con arma</span><b>${C.money(root.DATA.arma[y])}</b></div><div class="kv"><span>Jefe de equipo</span><b>${C.money(root.DATA.jefeEquipo[y])}</b></div>
        <div class="kv"><span>Nochebuena o Nochevieja</span><b>${C.money(root.DATA.nochebuena[y])}</b></div><div class="kv"><span>Quinquenio de antigüedad</span><b>${C.money(root.DATA.quinquenio[y])}</b></div></div>
        <div class="card small"><b>Jornada:</b> 1.782 h al año, 162 h al mes (art. 52). <b>Vacaciones:</b> 31 días naturales (art. 57). <b>Descanso anual:</b> mínimo 96 días (art. 55). <b>Pagas extra:</b> julio, Navidad y marzo (art. 45).<br><br>Fuente: Convenio colectivo estatal de empresas de seguridad 2026-2030, anexos 1 y 2 (BOE-A-2026-8569).</div>`;
    } else if (sub === 'perm') {
      h += `<div class="card">${root.DATA.permisos.map(p => `<div class="kv" style="display:block"><b>${esc(p[1])}</b><div>${esc(p[0])}</div><div class="muted small">${esc(p[2])}</div></div>`).join('')}</div><p class="small muted">Resumen sencillo. Las licencias se justifican y se avisa antes. Texto completo en el art. 56 del convenio.</p>`;
    } else {
      h += `<input id="csearch" type="search" placeholder="${esc(t('search'))}" value="${esc(ui.sub.q || '')}"><div id="convres"></div>`;
      setTimeout(convResults, 0);
    }
    return h;
  }
  function convResults() {
    const box = $('#convres'); if (!box) return;
    const q = norm(ui.sub.q || '').trim(), A = root.CONVENIO; let n = 0, h = '';
    if (!Array.isArray(A)) {   // si el texto del convenio no llegó a cargarse, se vuelve a pedir
      box.innerHTML = '<p class="small muted">Cargando el texto del convenio…</p>';
      const sc = document.createElement('script'); sc.src = 'convenio.js?r=' + Date.now();
      sc.onload = convResults; sc.onerror = () => { box.innerHTML = '<p class="small">No se pudo cargar el texto del convenio. Cierra la app y vuelve a abrirla con conexión.</p>'; };
      document.head.appendChild(sc); return;
    }
    A.forEach((a, i) => {
      if (q) { const hay = norm(a.n + ' ' + a.t + ' ' + a.x); if (!hay.includes(q)) return; }
      n++;
      let snip = '';
      if (q) { const idx = norm(a.x).indexOf(q); if (idx >= 0) snip = '…' + esc(a.x.slice(Math.max(0, idx - 40), idx + 90)).replace(/\s+/g, ' ') + '…'; }
      h += `<details data-i="${i}" ${q && n <= 3 ? 'open' : ''}><summary>${esc(a.n)}. ${esc(a.t)}</summary>${snip ? `<div class="small muted">${snip}</div>` : ''}<div class="body"></div></details>`;
    });
    box.innerHTML = (q ? `<div class="small muted" style="margin:8px 0">${n} resultado(s)</div>` : '') + h;
    box.querySelectorAll('details[open]').forEach(fillArt);
  }
  function fillArt(d) {
    const b = d.querySelector('.body'); if (!b || b.dataset.done) return; b.dataset.done = 1;
    const a = root.CONVENIO[+d.dataset.i], q = (ui.sub.q || '').trim();
    let x = esc(a.x);
    if (q) { try { const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); x = x.replace(re, '<mark>$1</mark>'); } catch (e) { } }
    b.innerHTML = x;
  }
  // En algunos iPhone el evento «toggle» no llega: al tocar el título del artículo se rellena igualmente
  document.addEventListener('click', e => { const sm = e.target.closest && e.target.closest('#convres summary'); if (sm) setTimeout(() => { const d = sm.parentElement; if (d.open) fillArt(d); }, 0); });
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('#convres details') && e.target.open) fillArt(e.target); }, true);
  document.addEventListener('input', e => { if (e.target.id === 'csearch') { ui.sub.q = e.target.value; convResults(); } });
  document.addEventListener('change', e => { if (e.target.id === 'cyear') { ui.cy = +e.target.value; U.render(); } });
  acts.csub = el => { ui.sub.conv = el.dataset.id; U.render(); };

  /* ================= CARPETA PROFESIONAL ================= */
  const CATS = () => [['tip', 'TIP (tarjeta de identidad profesional)'], ['curso', t('courses')], ['tiro', t('gunBook')], ['doc', t('docs')]];
  const EMERG = [['Emergencias', '112'], ['Policía Nacional', '091'], ['Guardia Civil', '062'], ['Policía Local', '092'], ['Urgencias sanitarias', '061'], ['Bomberos', '080'], ['Toxicología', '915620420']];
  const FIRST = [
    ['Antes de actuar (PAS)', 'Protege: comprueba que la zona es segura para ti y para la víctima.\nAvisa: llama al 112 y di qué ha pasado, dónde estás y cuántas víctimas hay.\nSocorre: atiende a la víctima sin ponerte en peligro. No la muevas si sospechas lesión de columna, salvo peligro inmediato.'],
    ['Parada cardiorrespiratoria (RCP)', '1. Si no responde y no respira con normalidad (menos de 10 segundos de comprobación), llama al 112 y pide un desfibrilador (DEA).\n2. Compresiones en el centro del pecho, con el talón de la mano, a 5-6 cm de profundidad y a un ritmo de 100-120 por minuto.\n3. Alterna 30 compresiones con 2 insuflaciones, si sabes y quieres hacerlas. Si no, sólo compresiones continuas.\n4. En cuanto llegue el DEA, enciéndelo y sigue sus indicaciones. No pares hasta que lleguen los servicios de emergencia o la víctima reaccione.'],
    ['Atragantamiento', 'Si tose con fuerza, anímale a toser. Si no puede toser, hablar ni respirar: 5 golpes secos entre los omóplatos con la víctima inclinada hacia delante; si no sale, 5 compresiones abdominales (maniobra de Heimlich). Alterna ambas. Si pierde la consciencia, llama al 112 e inicia RCP.'],
    ['Hemorragias', 'Presión directa y mantenida sobre la herida con una gasa o tela limpia. Si se empapa, añade otra encima sin retirar la primera. Mantén la presión hasta que lleguen los servicios de emergencia. Torniquete sólo si es una extremidad y la presión no controla una hemorragia que pone en peligro la vida.'],
    ['Quemaduras', 'Enfría con agua fresca (no helada) durante 10-20 minutos. Retira anillos y ropa que no esté pegada. No pongas hielo, cremas ni pomadas y no revientes las ampollas. Cubre con un apósito limpio. Llama al 112 si es extensa, en cara, manos o genitales, o es profunda.'],
    ['Pérdida de consciencia', 'Si respira: colócala en posición lateral de seguridad y vigila su respiración hasta que lleguen los servicios de emergencia. Si no respira con normalidad: RCP. Si se ha desmayado y se recupera, túmbala y eleva las piernas.'],
    ['Ictus', 'Cara caída, brazo débil o dormido, habla torpe: llama al 112 de inmediato. Anota la hora en que empezó. No le des comida ni bebida ni medicación.'],
    ['Fracturas y traumatismos', 'Inmoviliza la zona tal como esté, sin intentar recolocar. Aplica frío envuelto en un paño. Si sospechas lesión de cabeza, cuello o espalda, no la muevas y llama al 112.'],
    ['Convulsiones', 'Protege la cabeza con algo blando, aparta objetos peligrosos y no la sujetes ni le metas nada en la boca. Cuando termine, colócala en posición lateral. Llama al 112 si dura más de 5 minutos o es la primera vez.']
  ];
  async function renderFolder() {
    let h = '';
    const ex = C.expiring(60); if (ex.length) h += `<div class="alert ${ex.some(e => e.expired) ? 'bad' : ''}">${ex.map(e => esc(e.it.title) + (e.expired ? ' · <b>caducado</b>' : ' · caduca ' + U.fmtDate(e.it.expires))).join('<br>')}</div>`;
    CATS().forEach(([c, name]) => {
      const items = S().items.filter(i => i.cat === c);
      h += `<div class="card"><div class="row sp"><h2>${esc(name)}</h2><button class="btn soft sm" data-act="itemnew" data-cat="${c}">${t('add')}</button></div>`;
      if (!items.length) h += `<div class="muted small">—</div>`;
      items.forEach(i => { const tag = i.expires ? (i.expires < C.keyOf(new Date()) ? '<span class="badge bad">caducado</span>' : i.expires <= C.keyOf(C.addDays(new Date(), 60)) ? '<span class="badge warn">caduca pronto</span>' : '<span class="badge ok">vigente</span>') : '';
        h += `<div class="kv" data-act="itemedit" data-id="${i.id}" style="cursor:pointer"><span><b>${esc(i.title)}</b>${i.number ? ' · ' + esc(i.number) : ''}<div class="muted small">${i.expires ? 'Caduca ' + U.fmtDate(i.expires) : ''}${i.files.length ? ' · ' + i.files.length + ' archivo(s)' : ''}</div></span>${tag}</div>`; });
      h += '</div>';
    });
    h += `<div class="card"><div class="row sp"><h2>${t('contacts')}</h2><button class="btn soft sm" data-act="contnew">${t('add')}</button></div>`;
    S().contacts.forEach(c => h += `<div class="kv"><span><b>${esc(c.name)}</b><div class="muted small">${esc(c.role || '')}</div></span><span><a class="link" href="tel:${esc(c.phone)}">${esc(c.phone)}</a> <button class="link" data-act="contdel" data-id="${c.id}">×</button></span></div>`);
    h += `</div><div class="card"><h2>Teléfonos de emergencia</h2>${EMERG.map(([n, p]) => `<div class="kv"><span>${n}</span><a class="link" href="tel:${p}">${p}</a></div>`).join('')}</div>`;
    h += `<div class="card"><h2>${t('firstAid')}</h2>${FIRST.map(([a, b]) => `<details><summary>${esc(a)}</summary><div class="body">${esc(b)}</div></details>`).join('')}<p class="small muted">Guía básica de orientación. No sustituye a un curso de primeros auxilios. Ante cualquier duda grave, llama al 112.</p></div>`;
    return h;
  }
  async function openItem(id, keep) {
    let it = keep && ui.editItem && ui.editItem.id === id ? ui.editItem : null;
    if (!it) { const src = S().items.find(i => i.id === id); it = src ? JSON.parse(JSON.stringify(src)) : { id: '', cat: ui.newCat, title: ({ tip: 'TIP', tiro: 'Cartilla de tiro' })[ui.newCat] || '', number: '', expires: '', notes: '', files: [] }; }
    ui.editItem = it;
    U.modal(`<div class="row sp"><h2>${it.id ? t('edit') : t('add')}</h2><button class="icon" data-act="itemclose">×</button></div>
      <label>Nombre</label><input id="itt" value="${esc(it.title)}"><label>Número</label><input id="itn" value="${esc(it.number)}"><label>Fecha de caducidad (aviso 60 días antes)</label><input type="date" id="ite" value="${esc(it.expires)}">
      <label>Notas</label><textarea id="itnotes">${esc(it.notes)}</textarea>${await U.photosHtml(it.files, true)}
      <div class="row" style="margin-top:8px"><button class="btn soft sm" data-act="itfoto">Hacer foto</button><button class="btn soft sm" data-act="itfile">Archivo</button></div>
      <div class="row" style="margin-top:14px"><button class="btn block" data-act="itsave">${t('save')}</button>${it.id ? `<button class="btn bad" data-act="itdel">${t('del')}</button>` : ''}</div>`);
  }
  const readItem = () => { const it = ui.editItem; it.title = $('#itt').value.trim() || 'Documento'; it.number = $('#itn').value.trim(); it.expires = $('#ite').value; it.notes = $('#itnotes').value; return it; };
  Object.assign(acts, {
    itemnew: el => { ui.newCat = el.dataset.cat; ui.editItem = null; openItem(''); },
    itemedit: el => openItem(el.dataset.id),
    itemclose: () => { ui.editItem = null; U.closeModal(); },
    itfoto: async () => { readItem(); const ids = await U.pickFiles(true); ui.editItem.files.push(...ids); openItem(ui.editItem.id, true); },
    itfile: async () => { readItem(); const ids = await U.pickFiles(false); ui.editItem.files.push(...ids); openItem(ui.editItem.id, true); },
    itsave: () => { const it = readItem(), s = S(); if (!it.id) { it.id = U.uid(); s.items.push(it); } else { const i = s.items.findIndex(x => x.id === it.id); s.items[i] = it; } ui.editItem = null; U.closeModal(); C.save(); },
    itdel: () => U.confirmBox('¿Borrar este documento y sus fotos?', () => { const s = S(), it = ui.editItem; it.files.forEach(f => U.Files.del(f)); s.items = s.items.filter(x => x.id !== it.id); ui.editItem = null; C.save(); }),
    contnew: () => U.modal(`<div class="row sp"><h2>${t('contacts')}</h2><button class="icon" data-act="close">×</button></div><label>Nombre</label><input id="cn"><label>Teléfono</label><input id="cp" type="tel"><label>Cargo o relación</label><input id="cr"><button class="btn block" style="margin-top:14px" data-act="contsave">${t('save')}</button>`),
    contsave: () => { const n = $('#cn').value.trim(), p = $('#cp').value.trim(); if (!n || !p) return U.toast('Nombre y teléfono'); S().contacts.push({ id: U.uid(), name: n, phone: p, role: $('#cr').value.trim() }); U.closeModal(); C.save(); },
    contdel: el => { const s = S(); s.contacts = s.contacts.filter(c => c.id !== el.dataset.id); C.save(); }
  });

  /* ================= AJUSTES ================= */
  const bind = (path, type) => `data-bind="${path}" data-type="${type || 'str'}"`;
  const val = path => path.split('.').reduce((o, k) => o && o[k], S());
  function renderSettings() {
    const s = S().settings;
    const inp = (label, path, type, extra) => `<label>${label}</label><input ${bind(path, type === 'number' ? 'num' : 'str')} type="${type || 'text'}" value="${esc(val(path))}" ${extra || ''}>`;
    const chk = (label, path) => `<label class="chk"><input type="checkbox" ${bind(path, 'bool')} ${val(path) ? 'checked' : ''}> ${label}</label>`;
    const sec = (title, topic) => `<div class="sset"><span>${title}</span>${topic ? U.help(topic) : ''}</div>`;
    const y = new Date().getFullYear();
    let h = '';
    // 1 · Turnos y estados (lo que más se usa)
    h += sec('Turnos y estados', 'turnos') + `<div class="card"><div class="small muted" style="margin-bottom:4px">Toca uno para cambiar su horario, color o las horas que computa, o para eliminarlo.</div>${U.schedList()}${U.stateRows()}
      <div class="row" style="margin-top:10px"><button class="btn soft block" data-act="schedit" data-id="">Añadir turno</button><button class="btn soft block" data-act="stedit" data-id="">Añadir estado</button></div>${(s.hiddenStates || []).length ? `<button class="link small" style="margin-top:8px" data-act="strestore">Recuperar estados eliminados (${s.hiddenStates.map(k => esc(C.TYPES[k] ? C.TYPES[k].code : k)).join(', ')})</button>` : ''}</div>`;
    // 2 · Calendario: festivos y jefe de equipo
    h += sec('Calendario') + `<div class="card">
      <label style="margin-top:0">Comunidad autónoma</label><select ${bind('settings.ccaa')} data-after="holidays">${Object.entries(root.DATA.ccaa).map(([k, n]) => `<option value="${k}" ${s.ccaa === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${(root.DATA.prov[s.ccaa] || []).length > 1 ? `<label>Provincia</label><select ${bind('settings.prov')} data-after="holidays">${root.DATA.prov[s.ccaa].map(([k, n]) => `<option value="${k}" ${s.prov === k ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}
      <div class="small muted" style="margin-top:6px">${(() => { const y = new Date().getFullYear(), cap = C.provName(s.prov), f = yy => Object.keys(C.localesOf(s.prov, yy)).sort().map(k => { const d = C.parseKey(k); return d.getDate() + ' ' + U.monthName(d.getMonth()).slice(0, 3).toLowerCase(); }).join(' y ') || 'sin publicar'; return `Se marcan solos los festivos nacionales, los de la comunidad y las fiestas locales de <b>${esc(cap)}</b> capital: ${f(y)} (${y}) · ${f(y + 1)} (${y + 1}).`; })()}</div>
      <details class="lhd" style="border:0;padding:0;margin-top:10px" ${ui.lhOpen ? 'open' : ''}><summary>Festivos añadidos por ti (${(s.extraHol || []).length})</summary>
        <div class="small muted" style="margin:2px 0 6px">Para un festivo que no esté puesto (de otro municipio, un traslado…). Se suma a los automáticos.</div>
        ${(s.extraHol || []).map(r => { const [k, n] = r.split('|'); return `<div class="kv"><span>${U.fmtDate(k)}${n ? ` <span class="muted small">· ${esc(n)}</span>` : ''}</span><button class="link" data-act="xhdel" data-id="${esc(r)}">×</button></div>`; }).join('')}
        <div class="grid2" style="margin-top:6px"><div><label style="margin-top:0">Fecha</label><input type="date" id="xhd"></div><div><label style="margin-top:0">Nombre (opcional)</label><input id="xhn" placeholder="Fiesta local"></div></div>
        <button class="btn soft block" style="margin-top:8px" data-act="xhadd">Añadir festivo</button></details>
      <label>Días de jefe de equipo</label><select ${bind('settings.role')}>${[['vs', 'Solo los días marcados'], ['je', 'Todos mis turnos'], ['insp', 'Inspector']].map(([o, n]) => `<option value="${o}" ${(s.role || 'vs') === o ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <div class="small muted" style="margin-top:4px">Llevan una franja fina <b style="border-top:4px solid ${C.ROLE_BAND.je};padding:0 4px">naranja</b> arriba de la casilla (inspector: <b style="border-top:4px solid ${C.ROLE_BAND.insp};padding:0 4px">gris</b>). Cada día se puede cambiar en su hoja.</div></div>`;
    // 3 · Nómina (Vigilante de Seguridad, tabla del convenio)
    h += sec('Nómina', 'nomina') + `<div class="card">
      <div class="small muted">Vigilante de Seguridad · tabla del convenio ${y}. Plus jefe de equipo: ${C.money(C.pay(y).jefe)} por hora.</div>
      <div class="grid2"><div>${inp('Quinquenios', 'settings.quinquenios', 'number', 'min="0" step="1"')}</div><div>${inp('Trienios (€/mes)', 'settings.trienios', 'number', 'step="0.01"')}</div></div>
      <div class="grid2"><div>${inp('Otros fijos (€/mes)', 'settings.otros', 'number', 'step="0.01"')}</div><div>${inp('IRPF (%)', 'settings.irpf', 'number', 'step="0.01"')}</div></div>
      <div class="small muted" style="margin-top:6px">Quinquenios cumplidos desde 1997; trienios: importe de los anteriores a 1997.</div>
      <div class="grid2"><div>${inp('Horas al mes', 'settings.refMes', 'number', 'step="1"')}</div><div>${inp('Jornada anual (h)', 'settings.jornadaAnual', 'number', 'step="1"')}</div></div>
      <div class="small muted" style="margin-top:4px">Horas al mes: a partir de ellas cuentan como extra.</div>
      ${chk('Pagas extra prorrateadas en 12 mensualidades', 'settings.prorrata')}${chk('Contrato temporal (desempleo 1,60 %)', 'settings.contratoTemporal')}</div>`;
    // 4 · Importar
    h += sec('Importar cuadrante', 'eulen') + `<div class="card">
      <div class="small muted">El PDF del mes se importa desde el botón + del Calendario. Aquí, el «Informe cuadrante gráfico por empleado» de VIVO EULEN: los 12 meses de una vez, comprobando cada mes con el total de horas del PDF.</div>
      <button class="btn warn block" style="margin-top:10px" data-act="importeulen">Importar cuadrante anual (PDF VIVO EULEN)</button></div>`;
    // 5 · Copias
    h += sec('Copias de seguridad') + `<div class="card"><p class="small muted" style="margin-top:0">Todo se guarda sólo en este móvil. Sin registro, sin anuncios y sin datos del servicio.</p>
      <div class="row" style="margin-top:10px"><button class="btn soft block" data-act="export">${t('backup')}</button><button class="btn soft block" data-act="import">${t('restore')}</button></div>${autoBackupPart()}</div>`;
    // 6 · Apariencia
    h += sec('Apariencia') + `<div class="card">
      <label style="margin-top:0">Estilo</label><div class="seg">${[['app', 'Mi Turno'], ['ios', 'iOS']].map(([v, n]) => `<button class="${(s.style || 'app') === v ? 'on' : ''}" data-act="setstyle" data-id="${v}">${n}</button>`).join('')}</div>
      <label>Tema</label><select ${bind('settings.theme')}>${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([v, n]) => `<option value="${v}" ${s.theme === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${chk('Adornos de temporada (Navidad, Semana Santa, Feria, San Juan, Halloween…)', 'settings.xmas')}</div>`;
    // 7 · Ayuda e información
    h += sec('Ayuda') + `<div class="card"><button class="btn soft block" data-act="help">Abrir manual</button>
      <details class="small" style="margin-top:10px;border:0"><summary>Fuentes oficiales</summary><div style="margin-top:6px">
      <a class="link" href="https://www.boe.es/buscar/doc.php?id=BOE-A-2026-8569">Convenio colectivo estatal de empresas de seguridad 2026-2030 (BOE-A-2026-8569)</a><br>
      <a class="link" href="https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430">Estatuto de los Trabajadores</a><br>
      <a class="link" href="https://www.boe.es/buscar/doc.php?id=BOE-A-2025-21667">Fiestas laborales 2026 (BOE-A-2025-21667)</a><br>
      <a class="link" href="https://www.boe.es/buscar/doc.php?id=BOE-A-2026-21254">Fiestas laborales 2027 (BOE-A-2026-21254)</a><br>
      <a class="link" href="https://www.boe.es/buscar/doc.php?id=BOE-A-2026-7296">Cotización a la Seguridad Social 2026 (BOE-A-2026-7296)</a><br>
      <a class="link" href="https://sede.agenciatributaria.gob.es">Agencia Tributaria (IRPF)</a><p class="muted">Mi Turno es una app independiente. No representa ni está vinculada a ningún organismo público, sindicato ni asociación empresarial. ${t('disclaimer')}</p></div></details></div>`;
    h += `<div class="card" style="margin-top:18px"><button class="btn bad block" data-act="wipe">Borrar todos mis datos</button></div>`;
    h += `<p class="small muted" style="text-align:center;margin:14px 0 4px">Mi Turno · versión ${root.APP_VERSION || ''}</p>`;
    return h;
  }
  document.addEventListener('change', e => {
    const el = e.target; if (!el.dataset || !el.dataset.bind) return;
    const path = el.dataset.bind.split('.'), type = el.dataset.type; let v = el.type === 'checkbox' ? el.checked : el.value;
    if (type === 'num') v = parseFloat(v) || 0;
    let o = S(); for (let i = 0; i < path.length - 1; i++) o = o[path[i]]; o[path[path.length - 1]] = v;
    if (el.dataset.bind === 'settings.ccaa') { const ps = root.DATA.prov[v] || []; S().settings.prov = v === 'AN' ? 'MA' : (ps[0] || [''])[0]; }
    if (el.dataset.after === 'holidays' || el.dataset.bind === 'settings.ccaa') C.clearHolidayCache();
    C.save();
  });
  document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.shk !== undefined) { const t = String(el.value).trim().replace(',', '.'); S().settings.stateHours[el.dataset.shk] = t === '' ? '' : (isNaN(+t) ? '' : +t); C.save(); return; } if (el.dataset && el.dataset.mapcode !== undefined) { S().settings.importMap[el.dataset.mapcode] = el.value; C.save(); } });

  try { indexedDB.deleteDatabase('miturno-auto'); } catch (e) { }   // quita las copias automáticas de la v3.5 (función retirada)
  async function buildBackup() {
    const files = {}; for (const id of await U.Files.keys()) { const r = await U.Files.get(id); const b64 = await new Promise(res => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1]); f.readAsDataURL(r.blob); }); files[id] = { name: r.name, type: r.type, b64 }; }
    return JSON.stringify({ app: 'miturno', v: 1, date: new Date().toISOString(), state: S(), files });
  }
  /* ---------- copia automática (solo en la app de Android): carpeta elegida una vez, una copia por día, las 10 últimas ---------- */
  const AB = () => { const A = U.android(); return A && A.autoBackup && A.pickBackupFolder ? A : null; };
  let abT = null, abDirty = false, abBusy = false;
  async function runAuto() {
    abT = null; const A = AB(), s = S().settings;
    if (!A || !s.autoBk || !abDirty || abBusy) return;
    abDirty = false; abBusy = true;
    try {
      const r = A.autoBackup(C.keyOf(new Date()), await buildBackup());
      if (r) { if (s.autoBkErr !== r) U.toast('Copia automática: ' + r); s.autoBkErr = r; }
      else { s.autoBkLast = Date.now(); delete s.autoBkErr; }
      C.save(true);
    } catch (e) { } finally { abBusy = false; }
  }
  function queueAuto(now) { if (!AB() || !S().settings.autoBk) return; abDirty = true; clearTimeout(abT); abT = setTimeout(runAuto, now ? 50 : 8000); }
  C.onChange(() => queueAuto());
  document.addEventListener('visibilitychange', () => { if (document.hidden && abT) { clearTimeout(abT); runAuto(); } });   // al salir de la app, guarda lo pendiente
  setTimeout(() => { const s = S().settings; if (s.autoBk && s.autoBkErr) queueAuto(true); }, 3000);   // reintenta si la última falló
  root.onBackupFolder = name => {
    const s = S().settings;
    if (name) { s.autoBk = true; s.autoBkDir = name; delete s.autoBkErr; C.save(); queueAuto(true); U.toast('Copia automática activada'); }
    else C.save();   // cancelado: se queda como estaba
  };
  function autoBackupPart() {
    if (!AB()) return '';
    const s = S().settings, last = s.autoBkLast ? new Date(s.autoBkLast) : null;
    const when = last ? (C.keyOf(last) === C.keyOf(new Date()) ? 'hoy' : last.getDate() + '/' + (last.getMonth() + 1)) + ' a las ' + C.pad(last.getHours()) + ':' + C.pad(last.getMinutes()) : 'todavía ninguna';
    return `<div style="border-top:1px solid var(--line);margin-top:14px;padding-top:6px">
      <label class="chk"><input type="checkbox" data-act="abtoggle" ${s.autoBk ? 'checked' : ''}> Copia automática en una carpeta</label>
      <div class="small muted">Eliges la carpeta una vez (del móvil, la tarjeta SD o una nube como Google Drive, si aparece en el selector). Cada vez que cambias algo se guarda la copia del día; se quedan las 10 últimas. Para recuperarla: «Restaurar copia» y eliges el archivo MiTurno_auto_….json.</div>
      ${s.autoBk ? `<div class="small" style="margin-top:8px">Carpeta: <b>${esc(s.autoBkDir || 'elegida')}</b> · Última copia: <b>${when}</b></div>
      ${s.autoBkErr ? `<div class="small" style="color:var(--red,#c0392b);margin-top:4px">No se pudo guardar: ${esc(s.autoBkErr)}</div>` : ''}
      <div class="row" style="margin-top:10px"><button class="btn soft block" data-act="abfolder">Cambiar carpeta</button><button class="btn soft block" data-act="abnow">Copiar ahora</button></div>` : ''}</div>`;
  }
  async function exportAll() {
    const json = await buildBackup();
    const name = 'MiTurno_copia_' + C.keyOf(new Date()) + '.json';
    const A = U.android();
    if (A && A.saveFile) A.saveFile(name, 'application/json', btoa(unescape(encodeURIComponent(json))));
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; a.click(); }
  }
  function importAll() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (d.app !== 'miturno') throw 0;
      for (const [id, f] of Object.entries(d.files || {})) { const bin = atob(f.b64), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); await U.Files.set(id, { blob: new Blob([u], { type: f.type }), name: f.name, type: f.type }); }
      C.clearHolidayCache(); C.replaceState(d.state); U.toast('Copia restaurada'); } catch (e) { U.toast('Ese archivo no es una copia de Mi Turno'); } };
    i.click();
  }
  Object.assign(acts, {
    lang: el => { S().settings.lang = el.dataset.id; C.save(); },
    setstyle: el => { S().settings.style = el.dataset.id; C.save(); },
    pinset: () => U.modal(`<div class="row sp"><h2>${t('setPin')}</h2><button class="icon" data-act="close">×</button></div><label>PIN (4 a 8 cifras)</label><input id="p1" type="password" inputmode="numeric" maxlength="8"><label>Repite el PIN</label><input id="p2" type="password" inputmode="numeric" maxlength="8"><button class="btn block" style="margin-top:14px" data-act="pinsave">${t('save')}</button>`),
    pinsave: async () => { const a = $('#p1').value, b = $('#p2').value; if (!/^\d{4,8}$/.test(a)) return U.toast('4 a 8 cifras'); if (a !== b) return U.toast('No coinciden'); S().settings.pin = await U.sha(a); U.closeModal(); C.save(); },
    pinoff: () => U.confirmBox('¿Quitar el PIN?', () => { S().settings.pin = null; S().settings.bio = false; C.save(); }, t('removePin')),
    xhadd: () => { ui.lhOpen = true; const k = $('#xhd').value, n = ($('#xhn').value || '').trim().replace(/[|,]/g, ' '); if (!k) return U.toast('Elige la fecha'); const s = S().settings; s.extraHol = (s.extraHol || []).filter(r => !r.startsWith(k + '|')).concat(k + '|' + n).sort(); C.clearHolidayCache(); C.save(); },
    xhdel: el => { ui.lhOpen = true; const s = S().settings; s.extraHol = (s.extraHol || []).filter(r => r !== el.dataset.id); C.clearHolidayCache(); C.save(); },
    export: exportAll, import: importAll,
    abtoggle: () => { const s = S().settings, A = AB(); if (!A) return; if (s.autoBk) { s.autoBk = false; C.save(); return; } const dir = A.backupFolder(); if (dir) { s.autoBk = true; s.autoBkDir = dir; delete s.autoBkErr; C.save(); queueAuto(true); } else { A.pickBackupFolder(); } },
    abfolder: () => { const A = AB(); if (A) A.pickBackupFolder(); },
    abnow: async () => { abDirty = true; clearTimeout(abT); await runAuto(); U.toast(S().settings.autoBkErr ? 'No se pudo hacer la copia' : 'Copia guardada'); U.render(); },
    mapadd: () => { const k = ($('#mapnew').value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!k) return; S().settings.importMap[k] = S().settings.importMap[k] || '-'; C.save(); },
    mapdel: el => { delete S().settings.importMap[el.dataset.id]; C.save(); },
    wipe: () => U.confirmBox('Se borrarán turnos, notas, fotos y ajustes de este móvil. No se puede deshacer.', async () => { for (const k of await U.Files.keys()) await U.Files.del(k); localStorage.removeItem('miturno.v1'); location.reload(); })
  });

  /* ================= MANUAL ================= */
  const HELP = [
    ['inicio', 'Primeros pasos', 'Mi Turno guarda tus turnos, tus horas y una estimación de tu nómina. Todo se queda en tu móvil: sin registro, sin anuncios y sin envío de datos.\n\n1. En Ajustes ▸ Calendario elige tu comunidad autónoma (festivos) y si haces de jefe de equipo; en Ajustes ▸ Nómina, tus quinquenios y tu IRPF.\n2. Mete tus turnos: importa el cuadrante (botón + ▸ Importar cuadrante, mes a mes, o Ajustes ▸ Importar cuadrante ▸ VIVO EULEN, el año entero) o márcalos a mano.\n3. Comprueba siempre lo importado con tu PDF.'],
    ['pantalla', 'La pantalla principal', 'Arriba, la tarjeta «Hoy» enseña tu turno de hoy en grande (o el próximo, si hoy libras), y cuánto falta para empezar o terminar. Tócala para abrir el día.\n\nCambia de mes deslizando el dedo a izquierda o derecha sobre el calendario, o con las flechas. Toca el nombre del mes para volver a hoy. El día de hoy lleva un halo que «respira». Cada día con turno se rellena del color de ese turno; los días de jefe de equipo llevan además una franja naranja arriba.\n\nDebajo, el resumen del mes con tres cifras: Horas, Cómputo y Arrastre. Toca «Más detalle» para ver nocturnas, fines de semana y festivos, horas extra, jornada anual y vacaciones que te quedan.\n\nArriba a la derecha, el lápiz pone turnos (marcado rápido) y el botón + abre Importar PDF (el cuadrante del mes) y Exportar PDF (el mes en PDF). Encima del calendario puedes cambiar entre las vistas Semana, Mes y Año.'],
    ['marcado', 'Marcado rápido', 'Toca el lápiz de arriba. Abajo aparece una fila de fichas de colores: M, T, N y L primero, luego el resto de turnos, los estados (V, PR, IT, HS, AP, PNR) y Borrar. Toca una ficha y después los días: cada toque pone ese turno. Si vuelves a tocar un día con el mismo turno, se quita. Puedes cambiar de mes con las flechas o deslizando sobre el calendario sin salir. Marca «2 turnos/día» para sumar un segundo turno al mismo día. Pulsa «Hecho» al acabar.'],
    ['dia', 'Un día en detalle', 'Toca un día para abrir su hoja: cambia el turno o el estado (V, PR, IT, HS, AP, PNR, L), elige si ese día haces de vigilante, jefe de equipo o inspector, escribe una anotación con fotos o archivos (se guarda sola) y añade recordatorios. Los días con anotación llevan un punto naranja y se ve el principio del texto; los que tienen recordatorio, un punto azul. Los recordatorios solo suenan con alarma en la app de Android (APK).'],
    ['turnos', 'Mis turnos', 'Ajustes ▸ Turnos y estados. Toca un turno para editarlo o eliminarlo. Son los mismos que en la app Cuadrante: M 06-14, A 06-18, M1 07-15, M2 06-22 (16 h), T 14-22, T1 15-23, T2 14-06 (16 h), N 22-06 y B 18-06. Puedes cambiar el nombre, el código, las horas y el color, y crear turnos nuevos, también partidos (dos tramos en el mismo día).'],
    ['estados', 'Estados y colores', 'Estados: V vacaciones, PR permiso retribuido (7,48 h), IT incapacidad temporal (1.782/(días del año − 31) h), HS horas sindicales (8 h), AP asuntos propios y PNR permiso no retribuido (0 h; el PNR se descuenta en la nómina) y L libre. Las horas de PR, IT, HS, AP y PNR se cambian en Ajustes ▸ Turnos y estados (toca el estado).\n\nSolo llevan color de fondo estos días: oliva vacaciones, verde PR, amarillo IT, rojo HS y cian PNR. Los días de jefe de equipo llevan una franja naranja arriba y los de inspector una gris. En modo oscuro los rellenos tienen menos brillo para no deslumbrar. El resto va sin fondo; los fines de semana y festivos llevan el número en rojo.'],
    ['horas', 'Cómo se cuentan las horas', 'Nocturnas: de 22:00 a 06:00. Fin de semana y festivos: de las 00:00 del sábado a las 24:00 del domingo y los festivos (nacionales, de tu comunidad y los locales que añadas en Ajustes).\n\nJornada anual: 1.782 h (art. 52), es decir, 11 meses de 162 h. Los 31 días de vacaciones no computan horas: cada día de vacaciones rebaja el cómputo de su mes en 162/31 h. Horas extra: las que pasan del cómputo del mes (art. 53).'],
    ['arrastre', 'Arrastre de horas', 'Cada mes se compara con su cómputo (162 h, o el tuyo si tienes reducción, menos las vacaciones) y la diferencia se va acumulando desde enero. Lo ves en la tarjeta «Hoy» y en el resumen del mes. En la vista Año, el botón «Arrastre del año» abre la tabla mes a mes; su PDF trae una segunda hoja con todo el año, una fila por mes con el código de cada día y el cómputo al final.'],
    ['importar', 'Importar el cuadrante del mes (PDF)', 'Botón + ▸ Importar PDF y elige tu PDF individual de la app Cuadrante. La app detecta el mes, tu fila, los códigos, la fila de VACACIONES y el color de las casillas (jefe de equipo, vacaciones…), y te enseña una vista previa antes de aplicar. Las casillas vacías se marcan como L (libre). Si aparece un código nuevo, te pregunta qué es y lo recuerda.\n\nSi el PDF tiene varias personas, elige tu fila en la vista previa. Si aparece un código que la app no conoce, te pregunta qué es y lo recuerda. El PDF tiene que tener texto (no sirve una foto escaneada).\n\nImportante: la lectura es automática y puede fallar. Revisa siempre la vista previa y, después, compara el calendario con tu PDF.'],
    ['eulen', 'Cuadrante anual VIVO EULEN', 'Ajustes ▸ Cuadrante anual VIVO EULEN: elige el PDF «Informe cuadrante gráfico por empleado». Importa los 12 meses de una vez: cada día con horas pasa a tu turno según la entrada y la salida (06:00-14:00 es M, 14:00-22:00 es T, 22:00-06:00 es N…; si un horario no existe, se crea), las incidencias VA son vacaciones y los días vacíos son L.\n\nLa vista previa compara las horas de cada mes con el total del PDF: ✓ si cuadra, ⚠ si no. Se sustituyen los turnos de esos meses; las anotaciones no se tocan.'],
    ['nomina', 'Nómina estimada', 'Se calcula con la tabla salarial del convenio 2026-2030: salario base, plus de peligrosidad, transporte y vestuario, antigüedad (quinquenios), nocturnidad, fines de semana y festivos, horas extra, plus de jefe de equipo y plus de Nochebuena y Nochevieja. Las pagas de marzo, julio y diciembre salen en su mes o prorrateadas. Se descuentan la Seguridad Social (4,70 % contingencias comunes, 0,15 % MEI, desempleo y formación) y el IRPF que indiques en Ajustes. Es una estimación: tu empresa puede aplicar condiciones distintas.'],
    ['nominareal', 'Comparar con tu nómina real', 'En Nómina, escribe el líquido que has cobrado ese mes y pulsa Guardar. Verás la diferencia con la estimación.'],
    ['bajas', 'IT por enfermedad o accidente', 'En la hoja del día pulsa «IT» y elige enfermedad o accidente laboral. Los días de IT seguidos forman un proceso. En accidente laboral se complementa hasta el 100 %. En enfermedad se aplican los tramos del art. 51: días 1-3 el 50 % (una vez al año), 4-20 hasta el 80 %, 21-40 el 100 %, 41-60 el 90 %, 61-90 el 80 %.'],
    ['finiquito', 'Finiquito', 'En Nómina, indica la fecha de baja en la empresa y los días de vacaciones que ya has disfrutado. Se calculan las pagas extra proporcionales, las vacaciones no disfrutadas y los días del mes trabajados. No incluye indemnizaciones.'],
    ['convenio', 'Convenio siempre a mano', 'En Convenio tienes la tabla salarial del Vigilante de Seguridad (con el plus de jefe de equipo), los permisos retribuidos explicados de forma sencilla y el texto oficial completo con buscador. Funciona sin cobertura.'],
    ['carpeta', 'Tu carpeta profesional', 'Guarda tu TIP, títulos y cursos, cartilla de tiro y otros documentos con fotos. Si pones la fecha de caducidad, la app te avisa 60 días antes en el calendario. También tienes tu agenda de contactos, teléfonos de emergencia y una guía básica de primeros auxilios.'],
    ['copias', 'Copias de seguridad', 'Ajustes ▸ Copia de seguridad crea un archivo que puedes guardar en el teléfono, en iCloud Drive o en Drive. «Restaurar copia» lo recupera, también en otro móvil. Hazla de vez en cuando y antes de actualizar.']
  ];
  function openHelp(topic) {
    ui.helpQ = ''; U.modal(`<div class="row sp"><h2>${t('help')}</h2><button class="icon" data-act="close">×</button></div><input id="hq" type="search" placeholder="Buscar…"><div id="hres"></div>`);
    const draw = () => { const q = norm(ui.helpQ); $('#hres').innerHTML = HELP.filter(h => !q || norm(h[1] + h[2]).includes(q)).map(h => `<details ${topic === h[0] || (q && true) ? 'open' : ''}><summary>${esc(h[1])}</summary><div class="body">${esc(h[2])}</div></details>`).join('') || '<div class="muted">Sin resultados</div>'; };
    $('#hq').oninput = e => { ui.helpQ = e.target.value; topic = null; draw(); }; draw();
    if (topic) setTimeout(() => { const o = document.querySelector('#hres details[open]'); o && o.scrollIntoView(); }, 50);
  }

  root.UI2 = { renderPay, renderConv, renderFolder, renderSettings, openHelp, openItem, acts };
})(window);
