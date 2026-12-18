import * as E from './engine.js';
export const APP_VERSION = '1.6.55';
// ---------- actualización: compara con version.json publicado ----------
const UPD = { latest: null, checking: false, dismissed: null };
async function checkUpdate(manual = false) {
  UPD.checking = true; if (manual) render();
  try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); const j = await r.json(); UPD.latest = j.version; }
  catch { if (manual) toast('Sin conexión: no se pudo comprobar'); }
  UPD.checking = false; render();
  if (manual && UPD.latest === APP_VERSION) toast('Ya tenés la última versión');
  syncUpdateModal(manual);
}
// Pop-up de actualización: vive fuera de #app (render() no lo toca). "Más tarde" lo oculta para esa versión
// hasta que se reinicie la app; el aviso de arriba y Ajustes → Actualizar siguen disponibles.
function syncUpdateModal(force = false) {
  const has = UPD.latest && UPD.latest !== APP_VERSION;
  const old = document.getElementById('updmodal');
  if (!has) { old?.remove(); return; }
  if (old) return;
  if (!force && UPD.dismissed === UPD.latest) return;
  const m = document.createElement('div'); m.id = 'updmodal'; m.className = 'modal';
  m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true"><h3>Hay una actualización</h3><div class="sub" style="margin:6px 0 14px">Nueva versión ${esc(UPD.latest)} disponible (tenés la ${APP_VERSION}). Actualizar recarga la app; tus datos no se tocan.</div><div class="row"><button class="grow" data-a="updlater">Más tarde</button><button class="p grow" data-a="update">Actualizar ahora</button></div></div>`;
  document.body.appendChild(m);
}
// ---------- pantallas de actualización: negra, con logo, por pasos ----------
// 1) "Espere un momento" (comprueba lo publicado)  2) "Actualizando aplicación"  3) tras recargar: "Versión X instalada".
// El paso 3 lo muestra la app ya recargada: lo que se instaló es el APP_VERSION que está corriendo, no lo que se esperaba.
const UPD_KEY = 'nutricios_upd';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UBTN_CLOSE = '<button class="grow" data-a="updclose">Cerrar</button>', UBTN_RETRY = '<button class="p grow" data-a="updretry">Reintentar</button>';
function updScreen(kind, o = {}) {
  let el = document.getElementById('updscreen');
  if (!el) { el = document.createElement('div'); el.id = 'updscreen'; el.className = 'upds'; document.body.appendChild(el); }
  el.innerHTML = `<div class="ulogo ${kind}"><i class="ring"></i><img src="icon-192.png" alt="NutriciOS"></div><h1 class="utt">${esc(o.title)}</h1>${o.sub ? `<div class="sub usub">${esc(o.sub)}</div>` : ''}${o.buttons ? `<div class="row ubtn">${o.buttons}</div>` : ''}`;
}
let updating = false;
async function applyUpdate() {
  if (updating) return; updating = true;
  document.getElementById('updmodal')?.remove();
  updScreen('wait', { title: 'Espere un momento', sub: 'Buscando la versión nueva…' });
  const t0 = Date.now(); let target = null;
  try {
    // GitHub Pages sirve con max-age=600: un simple recargar puede devolver el app.js viejo desde la caché y parecer que
    // "no hace nada". Se fuerzan las descargas sin caché y se comprueba qué versión está realmente publicada.
    const files = ['app.js', 'engine.js', 'index.html', 'sw.js', 'manifest.webmanifest', './'];
    const res = await Promise.all(files.map(f => fetch(f, { cache: 'reload' })));
    target = (await res[0].text()).match(/APP_VERSION = '([^']+)'/)?.[1] || null;
  } catch { updating = false; updScreen('late', { title: 'Sin conexión', sub: 'No se pudo comprobar la actualización. Probá de nuevo con internet.', buttons: UBTN_CLOSE + UBTN_RETRY }); return; }
  await sleep(Math.max(0, 1200 - (Date.now() - t0)));
  if (!target || target === APP_VERSION) {
    updating = false;
    updScreen('late', { title: 'Todavía no está lista', sub: `La versión nueva se está publicando y puede tardar hasta 10 minutos en aparecer. Seguís en la ${APP_VERSION}.`, buttons: UBTN_CLOSE + UBTN_RETRY }); return;
  }
  updScreen('work', { title: 'Actualizando aplicación', sub: `${APP_VERSION} → ${target}` });
  try { localStorage.setItem(UPD_KEY, JSON.stringify({ from: APP_VERSION, target, ts: Date.now() })); } catch {}
  await sleep(1500);
  location.replace(location.pathname + '?v=' + Date.now());
  setTimeout(() => { updating = false; updScreen('late', { title: 'No se pudo recargar', sub: 'Cerrá la app y abrila de nuevo, o reintentá.', buttons: UBTN_CLOSE + UBTN_RETRY }); }, 8000);
}
function showUpdateResult() {
  let f = null;
  try { f = JSON.parse(localStorage.getItem(UPD_KEY) || 'null'); localStorage.removeItem(UPD_KEY); } catch {}
  if (!f || Date.now() - f.ts > 120000) return;
  if (APP_VERSION === f.target) updScreen('ok', { title: `Versión ${APP_VERSION} instalada`, sub: 'Tus datos no se tocaron. Si algún cambio no se ve todavía, puede tardar hasta 10 minutos en aparecer.', buttons: '<button class="p grow" data-a="updclose">Listo</button>' });
  else updScreen('late', { title: 'Todavía no se instaló', sub: `Seguís en la versión ${APP_VERSION}. La ${f.target} puede tardar hasta 10 minutos en aparecer.`, buttons: UBTN_CLOSE + UBTN_RETRY });
}

// ---------- persistencia: log de eventos en IndexedDB (fallback localStorage) ----------
const DB = 'nutricios', STORE = 'events';
let idb = null;
function openDB() {
  return new Promise(res => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'seq' });
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    } catch { res(null); }
  });
}
async function loadEvents() {
  if (idb) return new Promise(res => { const out = []; const c = idb.transaction(STORE).objectStore(STORE).openCursor(); c.onsuccess = e => { const cur = e.target.result; if (cur) { out.push(cur.value); cur.continue(); } else res(out); }; c.onerror = () => res(out); });
  try { return JSON.parse(localStorage.getItem('nutricios_events') || '[]'); } catch { return []; }
}
async function saveEvent(ev) {
  if (idb) return new Promise(res => { const tx = idb.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(ev); tx.oncomplete = res; tx.onerror = res; });
  try { localStorage.setItem('nutricios_events', JSON.stringify(EVENTS)); } catch {}
}
async function clearAll() {
  if (idb) await new Promise(res => { const tx = idb.transaction(STORE, 'readwrite'); tx.objectStore(STORE).clear(); tx.oncomplete = res; tx.onerror = res; });
  try { localStorage.removeItem('nutricios_events'); } catch {}
}

let EVENTS = [], S = null;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
async function emit(type, payload) {
  const ev = { seq: EVENTS.length + 1, id: uid(), ts: new Date().toISOString(), type, payload, v: 1 };
  EVENTS.push(ev); E.reduce(S, ev); await saveEvent(ev); render();
}
// 1.6.50: relee el log desde IndexedDB (por si otra pestaña o una importación lo cambió) y rehace el estado
async function reloadFromDB() { try { const evs = (await loadEvents()).sort((a, b) => a.seq - b.seq); if (evs.length >= EVENTS.length) { EVENTS = evs; S = E.replay(EVENTS); } } catch {} }
async function emitMany(list) {
  for (const [type, payload] of list) { const ev = { seq: EVENTS.length + 1, id: uid(), ts: new Date().toISOString(), type, payload, v: 1 }; EVENTS.push(ev); E.reduce(S, ev); await saveEvent(ev); }
  render();
}

// ---------- utilidades UI ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parseKg = v => { const t = String(v || '').trim().replace(',', '.'); let k = parseFloat(t); if (!t.includes('.') && k >= 300 && k < 3000) k = k / 10; if (!t.includes('.') && k >= 3000 && k < 30000) k = k / 100; return k; };
const r0 = x => E.round(x).toLocaleString('es-ES');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const DOW = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dLabel = s => { const d = E.toDate(s); return `${DOW[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
// 1.6.42: opciones de proteína = las guardadas en el plan + todo alimento marcado `prot` (un alimento proteico nuevo aparece solo en la lista)
const protChoices = pl => !pl.choices ? null : pl.role === 'carb' ? pl.choices : [...pl.choices, ...Object.entries(S.foods).filter(([id, f]) => f.prot && !pl.choices.includes(id)).sort((x, y) => x[1].name.localeCompare(y[1].name)).map(([id]) => id)];
const foodUnit = id => id !== 'pb2' && S.foods[id]?.unitG ? (S.foods[id].unitName || 'u') : 'g';
const unitLbl = id => ML.includes(id) ? 'ml' : foodUnit(id);
const ML = ['icetea', 'limonada', 'naranjab', 'jugoantiox', 'jugopina', 'jugomerc']; // bebidas: se anotan en ml (1 ml ≈ 1 g) y el stepper va de a 50
const qtyLabel = it => it.unit === 'u' ? `${it.qty}×` : `${it.qty} ${ML.includes(it.foodId) ? 'ml' : 'g'}`;
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function download(name, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const file = new File([blob], name, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// ---------- estado de navegación ----------
const UI = { tab: 'hoy', day: null, open: {}, review: null, proposal: null, editPlan: null, draft: {}, skipCap: null };
const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2m-1 0v14H9V6m1 4v6m4-6v6"/></svg>';
// Borrador del panel Modificar: lo que el usuario tocó (cantidades, quitados, cambios de alimento) y aún no guardó.
// Sin esto, cualquier render() (p. ej. al "+ Añadir") volvía a dibujar el panel desde lo guardado y reaparecía lo quitado.
function captureDrafts() {
  document.querySelectorAll('.items[data-k]').forEach(box => {
    const k = box.dataset.k; if (!k.startsWith(UI.day) || UI.skipCap === k) return;
    const rows = [...box.querySelectorAll('.swipe')]; const out = {}; let any = false;
    rows.forEach((r, i) => {
      const q = r.querySelector('[data-f="qty"]'), f = r.querySelector('[data-f="food"]'); const gone = r.classList.contains('gone');
      const dq = q && q.value !== q.dataset.o, df = f && f.value !== f.dataset.o;
      if (gone || dq || df) { out[i] = { gone, qty: q ? q.value : undefined, food: f ? f.value : undefined }; any = true; }
    });
    if (any) UI.draft[k] = { n: rows.length, rows: out }; else delete UI.draft[k];
  });
}
const dropDraft = k => { delete UI.draft[k]; UI.skipCap = k; };

function render() {
  const T = todayStr(); if (!UI.day) UI.day = T; applyTheme();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
  const f = { hoy: vHoy, semana: vSemana, plan: vPlan, datos: vDatos, ajustes: vAjustes }[UI.tab];
  const banner = UPD.latest && UPD.latest !== APP_VERSION ? `<div class="card hi row sp"><span>Nueva versión ${esc(UPD.latest)} disponible</span><button class="p s" data-a="update">Actualizar</button></div>` : '';
  captureDrafts();
  const before = {}; document.querySelectorAll('[data-meal]').forEach(el => before[el.dataset.meal] = el.getBoundingClientRect().top);
  // 1.6.22: el extra personalizado sobrevive a un re-render (p. ej. al volver de otra app)
  const cx = $('#customx'), xkeep = cx && !cx.classList.contains('hidden') ? { day: UI.day, v: ['xn', 'xk', 'xp', 'xc', 'xf', 'xa', 'xlo', 'xhi'].map(id => $('#' + id)?.value ?? ''), focus: document.activeElement?.id } : null;
  $('#app').innerHTML = banner + f(T);
  if (xkeep && xkeep.day === UI.day && $('#customx')) { $('#customx').classList.remove('hidden'); ['xn', 'xk', 'xp', 'xc', 'xf', 'xa', 'xlo', 'xhi'].forEach((id, i) => { const el = $('#' + id); if (el) el.value = xkeep.v[i]; }); if (xkeep.focus && /^x(n|k|p|c|f|a|lo|hi)$/.test(xkeep.focus)) $('#' + xkeep.focus)?.focus({ preventScroll: true }); }
  animate();
  document.querySelectorAll('[data-meal]').forEach(el => { const t0 = before[el.dataset.meal]; if (t0 == null) return; const dy = t0 - el.getBoundingClientRect().top; if (Math.abs(dy) < 4) return;
    el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`; requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'transform .45s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; })); });
}
// ---------- animaciones ----------
const PREV = {};
function animate() {
  const els = [...document.querySelectorAll('[data-k][data-to]')];
  els.forEach(el => { const k = el.dataset.k; el.style[el.dataset.p] = PREV[k] ?? el.dataset.from; });
  void document.body.offsetHeight;
  requestAnimationFrame(() => els.forEach(el => { el.style[el.dataset.p] = el.dataset.to; PREV[el.dataset.k] = el.dataset.to; }));
  document.querySelectorAll('[data-count]').forEach(el => {
    const k = 'n' + el.dataset.ck, to = +el.dataset.count, from = PREV[k] ?? 0; PREV[k] = to; if (from === to) return;
    const t0 = performance.now(), dur = 700;
    const step = t => { const x = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - x, 3); el.textContent = r0(from + (to - from) * e); if (x < 1) requestAnimationFrame(step); };
    el.textContent = r0(from); requestAnimationFrame(step);
  });
}
// Pop-up de cierre del día: anillos + sello CUMPLIDO (98–108 % de la meta) + comidas con check.
function closeSummary(date) {
  document.getElementById('closesum')?.remove();
  const T = todayStr(), v = E.dayView(S, date, T), a = v.actual, tg = v.target, pct = a.kcal / tg.kcal;
  const ok = pct >= 0.98 && pct <= 1.08, diff = E.round(a.kcal - tg.kcal);
  const ring = (r, f, col, dl) => { const C = 2 * Math.PI * r; return `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${col}" stroke-opacity=".16" stroke-width="9"/><circle class="csr" cx="70" cy="70" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" transform="rotate(-90 70 70)" style="--C:${C.toFixed(1)};--o:${(C * (1 - Math.min(1, f || 0))).toFixed(1)};animation-delay:${dl}s"/>`; };
  const meals = v.meals.map(m => { const eaten = ['confirmed', 'edited', 'replaced'].includes(m.status), extra = m.actualItems.some(it => it.role === 'extra' && it.qty > 0);
    return `<div class="${eaten ? '' : 'sk'}"><span class="ck ${eaten ? '' : 'x'}">${eaten ? '✓' : '–'}</span>${esc(m.name.replace(/ \(.*\)/, ''))}${!eaten ? ' <em>omitida</em>' : extra ? ' <em>+ añadido</em>' : ''}<b class="num">${r0(eaten ? m.actualTot.kcal : 0)}</b></div>`; }).join('');
  const title = ok ? '¡Felicidades!<br>Cumpliste tu día' : diff < 0 ? 'Día cerrado' : 'Día cerrado';
  const sub = ok ? '' : diff < 0 ? `<div class="sub">Te faltaron <b>${r0(-diff)} kcal</b>: se suman al saldo de la semana (se recuperan hasta +300 por día).</div>` : `<div class="sub">Te pasaste <b>${r0(diff)} kcal</b>: se descuentan del saldo de la semana.</div>`;
  const d = document.createElement('div'); d.id = 'closesum'; d.className = 'modal';
  d.innerHTML = `<div class="mbox cs"><div class="eyebrow">Día cerrado · ${dLabel(date)}</div>
    <div class="csring"><svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label="Anillos del día">${ring(62, a.kcal / tg.kcal, 'var(--kc)', 0)}${ring(50, a.p / tg.p, 'var(--p)', .15)}${ring(38, a.c / tg.c, 'var(--c)', .3)}${ring(26, a.f / tg.f, 'var(--f)', .45)}</svg>${ok ? '<div class="gstamp">CUMPLIDO</div>' : ''}</div>
    <p class="cst">${title}</p>${sub}
    <div class="sub"><span class="num" style="font-size:20px;color:var(--ink)">${r0(a.kcal)}</span> / ${r0(tg.kcal)} kcal · ${(pct * 100).toFixed(1).replace('.', ',')} %</div>
    <div class="csm"><div><b style="color:var(--p)">${r0(a.p)}</b><span>/${r0(tg.p)} prot</span></div><div><b style="color:var(--c)">${r0(a.c)}</b><span>/${r0(tg.c)} carb</span></div><div><b style="color:var(--f)">${r0(a.f)}</b><span>/${r0(tg.f)} grasa</span></div></div>
    <div class="mlist">${meals}</div>
    <div class="csbk"><div class="sub" style="color:var(--ink)">¿Hacés el backup ahora?</div><div class="row" style="gap:8px"><button class="p grow" data-a="closebk">Sí, guardar</button><button class="grow" data-a="closesum">No</button></div></div></div>`;
  document.body.appendChild(d); if (ok) burst();
}
function burst() {
  const b = document.createElement('div'); b.className = 'burst';
  const cols = ['var(--acc)', 'var(--p)', 'var(--c)', 'var(--f)'];
  for (let i = 0; i < 28; i++) { const sp = document.createElement('i'); const ang = Math.random() * Math.PI * 2, dist = 90 + Math.random() * 140;
    sp.style.cssText = `background:${cols[i % 4]};--x:${Math.cos(ang) * dist}px;--y:${Math.sin(ang) * dist}px;--r:${Math.random() * 720}deg;animation-delay:${Math.random() * 80}ms`; b.appendChild(sp); }
  const msg = document.createElement('div'); msg.className = 'burstmsg'; msg.textContent = 'Día cerrado'; b.appendChild(msg);
  document.body.appendChild(b); setTimeout(() => b.remove(), 1600);
}
const MEAL_TIME = { desayuno: '10:15', almuerzo: '15:00', merienda: '17:00', pre: '17:45', intra: '19:15', post: '19:30', cena: '20:45', recena: '22:30' };
function countdown(time) {
  if (!time) return '';
  const [hh, mm] = time.split(':').map(Number); const now = new Date(); const diff = Math.round((hh * 60 + mm) - (now.getHours() * 60 + now.getMinutes()));
  const fmtm = n => n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ' ' + String(n % 60).padStart(2, '0') : ''}` : `${n} min`;
  const txt = diff > 5 ? `en ${fmtm(diff)}` : diff >= -30 ? 'ahora' : `hace ${fmtm(-diff)}`;
  const f = Math.max(0, Math.min(1, 1 - diff / 240)); const C = 2 * Math.PI * 6;
  return `<span class="cd ${diff < -30 ? 'late' : diff <= 5 ? 'now' : ''}"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="${C * f} ${C}" transform="rotate(-90 8 8)"/></svg>${time} · ${txt}</span>`;
}
function goalBanner(T, E_, TG) {
  const st = S.settings, ph = st.phases, start = ph[0]?.from || st.startDate, planEnd = st.endDate || E.addDays(ph.at(-1).from, 13), end = st.goalDate || planEnd;
  const left = Math.max(0, E.diffDays(end, T)), total = Math.max(1, E.diffDays(end, start) + 1), done = Math.min(1, Math.max(0, (E.diffDays(T, start) + 1) / total));
  const cols = { volumen: 'var(--acc)', volumen_agresivo: 'var(--p)', mantenimiento: 'var(--f)', deficit: 'var(--c)' };
  const segs = ph.map((p, i) => { const to = i < ph.length - 1 ? ph[i + 1].from : E.addDays(Math.max(end, planEnd) === end ? end : planEnd, 1); return `<i style="flex:${Math.max(1, E.diffDays(to, p.from))};background:${cols[p.phase] || 'var(--mute)'}"></i>`; }).join('');
  // silueta que se llena con lo comido, por macro
  const f = Math.min(1, E_.kcal / TG.kcal), kp = E_.p * 4, kc = E_.c * 4, kf = E_.f * 9, kt = Math.max(1, kp + kc + kf);
  const o1 = f * kf / kt, o2 = f * (kf + kc) / kt;
  const body = `<circle cx="50" cy="17" r="13"/><path d="M33 34h34c7 0 11 4 12 11l8 50c1 5-2 8-6 8s-6-3-7-7l-6-38v54l-3 80c0 5-3 8-8 8s-7-3-7-8l-1-60h-2l-1 60c0 5-2 8-7 8s-8-3-8-8l-3-80V58l-6 38c-1 4-3 7-7 7s-7-3-6-8l8-50c1-7 5-11 12-11z"/>`;
  const sil = `<svg width="78" height="156" viewBox="0 0 100 200" role="img" aria-label="Silueta: ${Math.round(f * 100)} % del día comido">
    <defs><clipPath id="silc">${body}</clipPath><linearGradient id="silg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--f)"/><stop offset="${o1}" stop-color="var(--f)"/><stop offset="${o1}" stop-color="var(--c)"/><stop offset="${o2}" stop-color="var(--c)"/><stop offset="${o2}" stop-color="var(--p)"/><stop offset="1" stop-color="var(--p)"/></linearGradient></defs>
    <g fill="#ffffff" fill-opacity=".07">${body}</g>
    <g clip-path="url(#silc)"><rect class="tr" x="0" y="0" width="100" height="200" fill="url(#silg)" data-k="sil" data-p="transform" data-from="translateY(200px)" data-to="translateY(${(200 * (1 - f)).toFixed(1)}px)"/></g>
    <g fill="none" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1.5">${body}</g></svg>`;
  return `<div class="card goal"><div class="row" style="gap:12px;align-items:center"><div class="grow">
    <div class="eyebrow">Objetivo actual</div><div class="goalt">${esc(st.goalName || 'Verano en Paraguay')}</div>
    <div class="row" style="gap:8px;align-items:baseline;margin-top:6px"><span class="big" data-count="${left}" data-ck="left">${left}</span><span class="sub">días · ${dLabel(end)}</span></div>
    <div class="phbar">${segs}<b style="left:${(done * 100).toFixed(1)}%"></b></div>
    <div class="sub" style="margin-top:6px">${E.PHASE_LABEL[E.phaseAt(st, T)]} · día ${Math.max(1, E.diffDays(T, start) + 1)} de ${total}</div>
    </div><div style="text-align:center">${sil}<div class="cond" style="font-size:15px;font-weight:700"><span data-count="${Math.round(f * 100)}" data-ck="silp">${Math.round(f * 100)}</span> %</div></div></div></div>`;
}

// ---------- pista de carbos: bloque (Modificar, en vivo) ----------
const fname = id => esc(S.foods[id]?.name.split(',')[0].toLowerCase() || id);
const addUnit = x => x.unit === 'u' ? ' ' + (S.foods[x.foodId]?.unitName || 'u') : ' g';
function hintBlock(h) {
  if (!h) return '';
  const u = x => x.unit === 'u' ? '' : ' g';
  const lines = h.adds
    ? h.items.map(x => `＋ añadir ${E.round(x.dq, 2)}${addUnit(x)} ${fname(x.foodId)} (+${r0(x.kcal)} kcal)`)
    : h.items.map(x => x.dq > 0 ? `${fname(x.foodId)}: ↑ +${E.round(x.dq)}${u(x)} (+${r0(x.kcal)} kcal)` : x.dq < 0 ? `${fname(x.foodId)}: ↓ −${E.round(-x.dq)}${u(x)} (−${r0(-x.kcal)} kcal)` : x.atLimit === 'max' ? `${fname(x.foodId)}: ya al máximo` : x.atLimit === 'min' ? `${fname(x.foodId)}: ya al mínimo` : '').filter(Boolean);
  if (Math.abs(h.remaining) > 50) lines.push(h.dir > 0 ? `Quedan ${r0(h.remaining)} kcal sin cubrir.` : `Quedan ${r0(-h.remaining)} kcal sobre la meta.`);
  return lines.length ? `<div class="chint">${h.dir > 0 ? 'Para llegar a la meta:' : 'Para no pasarte:'}</div>` + lines.map(l => `<div class="chint">${l}</div>`).join('') + (h.mix ? `<div style="margin-top:6px"><button type="button" class="s" data-a="applyhint">Aplicar sugerencia</button></div>` : '') : '';
}
function panelItems(card, m) {
  const items = m.actualItems.map(it => ({ ...it }));
  card.querySelectorAll('[data-f]').forEach(inp => { const i = +inp.dataset.i; if (!items[i]) return; if (inp.dataset.f === 'qty') items[i].qty = parseFloat(String(inp.value).replace(',', '.')) || 0; else items[i].foodId = inp.value; });
  card.querySelectorAll('.swipe.gone').forEach(r => { if (items[+r.dataset.i]) items[+r.dataset.i].qty = 0; });
  return items;
}
// 1.6.23: "Restantes hoy / de la semana" en vivo mientras se arma una comida en Modificar (sin guardar):
// cuenta lo del panel como comido (reemplaza lo ya guardado de esa comida) y avisa abajo.
function liveDebt(card, m) {
  const T = todayStr(); if (UI.day !== T) return;
  const el = document.querySelector('#debtcard'); if (!el) return;
  const dv0 = E.dayView(S, T, T), mm = dv0.meals.find(x => x.id === m.id); if (!mm) return;
  const base = dv0.eatenConfirmed.kcal - (['confirmed', 'edited', 'replaced'].includes(mm.status) ? mm.actualTot.kcal : 0);
  const pkm = E.sumItems(S.foods, panelItems(card, mm).filter(it => it.qty > 0)), pk = pkm.kcal;
  const today = dv0.target.kcal - (base + pk), prior = weekDebt(T).prior, week = prior + today;
  const f = v => v >= 0 ? r0(v) + ' kcal' : 'pasado ' + r0(-v) + ' kcal';
  el.querySelector('.dt-today').textContent = f(today); el.querySelector('.dt-week').textContent = f(week);
  const pe = el.querySelector('.dt-prot'); if (pe) pe.textContent = protHint(protProj(dv0, m.id) + pkm.p, dv0.target.p);
  const n = el.querySelector('.dt-live'); n.style.display = ''; n.textContent = `Incluye lo que estás armando en ${mm.name.split(' (')[0]} (${r0(pk)} kcal, sin guardar).`;
}
function liveHint(card) {
  const box = card?.querySelector('.livehint'); if (!box) return;
  const T = todayStr(), d = UI.day, m = E.dayView(S, d, T).meals.find(x => x.id === card.dataset.meal); if (!m) return;
  liveDebt(card, m);
  const h = E.lastMealCarbHint(S, d, T, { asPending: m.id, items: panelItems(card, m) });
  box.innerHTML = h && h.mealId === m.id ? hintBlock(h) : '';
}
// 1.6.16: panqueques en el pre-entreno — guarda el pre y compensa la cena si todavía no se comió
async function savePancake(d, T, items) {
  const dv0 = E.dayView(S, d, T), pre = dv0.meals.find(m => m.id === 'pre'), cena = dv0.meals.find(m => m.id === 'cena');
  const extra = E.sumItems(S.foods, items).kcal - pre.plannedTot.kcal;
  const list = [['MEAL_SET', { date: d, mealId: 'pre', status: 'replaced', items }]]; let msg = 'Panqueques guardados';
  const auto = S.mealSets[d]?.cena?.auto === 'pancake';
  if (cena && (auto || (['pending', 'assumed'].includes(cena.status) && !cena.touched))) {
    const c = E.compensateDinner(S.foods, cena.planned, extra > 30 ? extra : 0);
    if (c.removed) { list.push(['MEAL_SET', { date: d, mealId: 'cena', status: 'edited', items: c.items, auto: 'pancake' }]); msg += ` · cena −${E.round(c.removed)} kcal`; }
    else if (auto) list.push(['MEAL_RESET', { date: d, mealId: 'cena' }]); }
  await emitMany(list); return msg;
}
// 1.6.49: en Modificar, al cambiar los gramos de pasta la salsa de tomate de esa comida toma el mismo valor
function syncSauceRow(card, qtyInput) {
  if (!card || !qtyInput) return; const row = qtyInput.closest('.swipe') || qtyInput.closest('.it'); if (!row) return;
  const m = (UI.day ? E.dayView(S, UI.day, todayStr()) : null)?.meals.find(x => x.id === card.dataset.meal); if (!m) return;
  const fidOf = r => { const sel = r.querySelector('[data-f="food"]'); return sel ? sel.value : m.actualItems[+r.dataset.i]?.foodId; };
  if (!['pasta', 'fusilli'].includes(fidOf(row))) return;
  const v = qtyInput.value; card.querySelectorAll('.swipe').forEach(r => { if (r === row || r.classList.contains('gone')) return; if (['tomate', 'tomateart'].includes(fidOf(r))) { const q = r.querySelector('[data-f="qty"]'); if (q && +String(q.value).replace(',', '.') > 0) q.value = v; } });
}
document.addEventListener('input', e => { if (e.target.matches('.items [data-f]')) { if (e.target.matches('[data-f="qty"]')) syncSauceRow(e.target.closest('[data-meal]'), e.target); liveHint(e.target.closest('[data-meal]')); } });

// ---------- estimado del próximo lunes (1.5.36) ----------
function liveBlock(T, full) {
  let p; try { p = recProp(T); } catch { return ''; } if (!p) return '';
  const d = p.deltaKcal, head = !p.hist.calibrable ? 'faltan datos' : d ? `${d > 0 ? '+' : ''}${r0(d)} kcal/día` : 'sin cambio';
  return `<div class="sub" style="margin-top:6px">Ajuste según los últimos 14 días: <b style="color:var(--ink)">${head}</b> · detalle en Semana.</div>`;
}

// ---------- restantes del día y de la semana en tiempo real (1.5.47, pedido del usuario) ----------
function weekDebt(T) {
  const ws = E.weekStart(T); let prior = 0;
  for (const d of E.range(ws, E.diffDays(T, ws))) { const v = E.dayView(S, d, T); if (v.unknown) continue; /* 1.6.26: "No registré" no suma ni resta (igual que weekBank) */ prior += v.target.kcal - v.actual.kcal; }
  const dv = E.dayView(S, T, T), today = dv.target.kcal - dv.eatenConfirmed.kcal;
  return { prior, today, week: prior + today };
}
// ---------- 1.6.45: "armar el resto del día" (calculadora de la última comida) ----------
const REST = { open: false, v: {}, out: null };
const rsv = (id, def) => REST.v[id] ?? def;
function restSetup(dv) {
  const pend = dv.meals.filter(m => ['pending', 'assumed'].includes(m.status)); if (!pend.length) return null;
  const m = dv.meals.find(x => x.id === REST.v['rs-m']) && pend.some(x => x.id === REST.v['rs-m']) ? dv.meals.find(x => x.id === REST.v['rs-m']) : ([...pend].reverse().find(x => x.plannedTot.kcal > 0) || pend[pend.length - 1]);
  return { pend, m };
}
function restRemaining(dv, m) {
  const own = ['confirmed', 'edited', 'replaced'].includes(m.status) ? m.actualTot.kcal : 0;
  const others = dv.meals.filter(x => x.id !== m.id && ['pending', 'assumed'].includes(x.status)).reduce((s, x) => s + x.plannedTot.kcal, 0);
  return dv.target.kcal - (dv.eatenConfirmed.kcal - own) - others;
}
function restKeepers(m, pick) { const ex = new Set(pick.filter(Boolean)); return m.actualItems.filter(it => it.qty > 0 && !it.choices && it.role !== 'carb' && !ex.has(it.foodId)); }
function restCard(dv) {
  const st = restSetup(dv); if (!st) return '';
  const { pend, m } = st, F = S.foods, sorted = ids => ids.sort((a, b) => F[a].name.localeCompare(F[b].name));
  const opts = (ids, sel, none) => (none ? `<option value="">(ninguno)</option>` : '') + ids.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(F[id].name)}</option>`).join('');
  const pIt = m.actualItems.find(i => i.choices && i.role !== 'carb'), cIt = m.actualItems.find(i => i.role === 'carb');
  const protIds = sorted(Object.keys(F).filter(id => F[id].prot || id === pIt?.foodId)), carbIds = sorted(Object.keys(F).filter(id => F[id].per100.c >= 40 && F[id].per100.p < 20 || id === cIt?.foodId)), allIds = sorted(Object.keys(F));
  const keep = restKeepers(m, [rsv('rs-p', pIt?.foodId), rsv('rs-c', cIt?.foodId), rsv('rs-f', '')]);
  const rem = restRemaining(dv, m);
  const num = (id, def, ph) => `<input id="${id}" class="rsin" type="text" inputmode="decimal" value="${rsv(id, def) ?? ''}" placeholder="${ph || ''}" style="width:80px">`;
  return `<div class="card" id="restcard"><div class="row sp"><b>Armar el resto del día</b><button class="s" data-a="restopen">${REST.open ? 'Cerrar' : 'Abrir'}</button></div>
    ${REST.open ? `<div class="sub" style="margin-top:6px">Calcula los gramos para que ${esc(m.name.split(' (')[0])} cierre el día. Faltan <b class="num">${r0(rem)} kcal</b> para esa comida (cuenta lo marcado y lo planificado de las demás).</div>
    <label>Comida</label><select id="rs-m" class="rsin">${pend.map(x => `<option value="${x.id}"${x.id === m.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
    <label>Proteína (gramos fijos)</label><div class="row"><select id="rs-p" class="rsin grow">${opts(protIds, rsv('rs-p', pIt?.foodId))}</select>${num('rs-pq', pIt?.qty, 'g')}</div>
    <label>Carbo (rango en g)</label><div class="row"><select id="rs-c" class="rsin grow">${opts(carbIds, rsv('rs-c', cIt?.foodId), true)}</select>${num('rs-cmin', cIt?.qty, 'mín')}${num('rs-cmax', cIt ? cIt.qty + 30 : '', 'máx')}</div>
    <label>Relleno (salsa, etc.) y gramos que quedan en el envase</label><div class="row"><select id="rs-f" class="rsin grow">${opts(allIds, rsv('rs-f', ''), true)}</select>${num('rs-pack', '', 'envase g')}</div>
    ${keep.length ? `<label>Del resto de la comida, mantener:</label>${keep.map((it, i) => `<label style="display:flex;gap:8px;align-items:center;margin-top:2px"><input class="rsk" type="checkbox" data-id="${it.foodId}" ${REST.v['k-' + it.foodId] === false ? '' : 'checked'} style="width:auto"> ${esc(F[it.foodId].name.split(' (')[0])} · ${r0(E.sumItems(F, [it]).kcal)} kcal</label>`).join('')}` : ''}
    <button class="p s" style="margin-top:8px" data-a="restcalc">Calcular</button>${REST.out && REST.out.mealId === m.id ? REST.out.html : ''}` : ''}</div>`;
}
function restCompute(dv) {
  const st = restSetup(dv); if (!st) return; const { m } = st, F = S.foods, g = id => +(String(rsv(id, '')).replace(',', '.')) || 0;
  const pIt = m.actualItems.find(i => i.choices && i.role !== 'carb'), cIt = m.actualItems.find(i => i.role === 'carb');
  const pId = rsv('rs-p', pIt?.foodId || ''), cId = rsv('rs-c', cIt?.foodId || ''), fId = rsv('rs-f', '');
  const keepers = restKeepers(m, [pId, cId, fId]).filter(it => REST.v['k-' + it.foodId] !== false), fixedKcal = E.sumItems(F, keepers).kcal;
  const gd = (id, def) => REST.v[id] != null ? g(id) : (def || 0), protein = pId ? { foodId: pId, qty: gd('rs-pq', pIt?.qty) } : null, cmin = gd('rs-cmin', cIt?.qty), cmax = Math.max(cmin, gd('rs-cmax', cIt ? cIt.qty + 30 : 0));
  const r = E.solveRest(F, { remaining: restRemaining(dv, m), fixedKcal, protein, carb: cId ? { foodId: cId, min: cmin, max: cmax, step: 5 } : null, filler: fId ? { foodId: fId, pack: g('rs-pack') } : null });
  const rows = r.options.map((o, i) => `<div class="row sp" style="margin-top:6px;${i === r.best ? 'border-left:3px solid var(--acc);padding-left:6px' : ''}"><span class="sub">${cId ? esc(F[cId].name.split(/\s*[,(]/)[0]) + ' ' + o.carbG + ' g' : ''}${fId ? ' · ' + esc(F[fId].name.split(/\s*[,(]/)[0]) + ' ' + o.fillerG + ' g' : ''}${o.note ? ' · ' + o.note : ''}<br>${r0(o.kcal)} kcal (${o.diff > 0 ? '+' : ''}${o.diff}) · P ${r0(o.p)} C ${r0(o.c)} G ${r0(o.f)}</span><button class="s" data-a="restapply" data-i="${i}">Aplicar</button></div>`).join('');
  REST.out = { mealId: m.id, html: `<div style="margin-top:10px">${rows || '<div class="sub">Elegí una proteína o un carbo.</div>'}<div class="sub" style="margin-top:6px">La diferencia es contra lo que falta. "Aplicar" guarda la comida con esos gramos y la marca como comida (como Guardar): hacelo cuando la vayas a comer.</div></div>`, opts: r.options, pId, cId, fId, pq: protein?.qty || 0, keepers: keepers.map(it => ({ ...it })) };
}
function savedExtrasHtml() {
  const l = S.settings.savedExtras || []; if (!l.length) return '';
  return `<div class="sub" style="margin-bottom:4px">Guardadas (tocá para cargar los datos)</div><div class="row wrap" style="margin-bottom:8px">${l.map((x, i) => `<span class="row" style="gap:2px"><button class="s" data-a="xuse" data-i="${i}">${esc(x.n)} · ${r0(x.k + 7 * (x.a || 0))}</button><button class="s del" data-a="xdel" data-i="${i}" aria-label="Quitar">×</button></span>`).join('')}</div>`;
}
// 1.6.46: proteína proyectada del día = lo comido + lo planificado de las comidas pendientes (y, en vivo, lo que hay en el panel abierto)
function protHint(proj, tgt) {
  const gap = tgt - proj; if (!(gap >= 15)) return '';
  const F = S.foods, o = [];
  const cas = F.caseina, cp = cas?.unitG ? cas.unitG * cas.per100.p / 100 : 0; if (cp > 0) o.push(`${E.round(Math.ceil(gap / cp * 2) / 2, 1)} scoop de caseína`);
  const hu = F.huevo, hp = hu?.unitG ? hu.unitG * hu.per100.p / 100 : 0; if (hp > 0) o.push(`${Math.ceil(gap / hp)} huevos`);
  const po = F.pollo; if (po?.per100.p > 0) o.push(`${Math.ceil(gap / po.per100.p * 10) * 10} g de pechuga cruda`);
  return `Proteína proyectada hoy: ${r0(proj)} g de ${r0(tgt)}. Faltan ~${r0(gap)} g (${o.join(' · ')}).`;
}
function protProj(dv, skipId) { const own = skipId ? dv.meals.find(x => x.id === skipId) : null, ownEaten = own && ['confirmed', 'edited', 'replaced'].includes(own.status) ? own.actualTot.p : 0;
  return dv.eatenConfirmed.p - ownEaten + dv.meals.filter(x => x.id !== skipId && ['pending', 'assumed'].includes(x.status)).reduce((s, x) => s + x.plannedTot.p, 0); }
function debtCard(T) {
  const x = weekDebt(T), f = v => `${v < 0 ? '+' : ''}${r0(Math.abs(v))} kcal`;
  return `<div class="card" id="debtcard"><div class="row sp"><span>Restantes hoy</span><b class="num dt-today">${x.today >= 0 ? r0(x.today) + ' kcal' : 'pasado ' + r0(-x.today) + ' kcal'}</b></div>
    <div class="row sp" style="margin-top:6px"><span>Restantes de la semana</span><b class="num dt-week" style="color:var(--acc)">${x.week >= 0 ? r0(x.week) + ' kcal' : 'pasado ' + r0(-x.week) + ' kcal'}</b></div>
    <div class="sub" style="margin-top:6px">Desde el lunes: lo que faltó suma y lo que te pasaste resta (incluye hoy). De días anteriores: ${Math.abs(x.prior) < 1 ? 'al día' : x.prior > 0 ? 'te faltaron ' + r0(x.prior) + ' kcal (se suman)' : 'te pasaste ' + r0(-x.prior) + ' kcal (se restan)'}.</div><div class="sub dt-prot" style="margin-top:4px;color:var(--warn)">${(() => { const dv = E.dayView(S, T, T); return dv.close ? '' : protHint(protProj(dv), dv.target.p); })()}</div>
    <div class="sub dt-ifok" style="margin-top:4px">Si hoy cerrás justo en la meta, la semana queda ${Math.abs(x.prior) < 1 ? 'al día' : x.prior > 0 ? 'con ' + r0(x.prior) + ' kcal por comer' : r0(-x.prior) + ' kcal pasada'}.</div><div class="sub dt-live" style="margin-top:4px;color:var(--acc);display:none"></div></div>`;
}

function yesterdayItems(d, mid, T) {
  const y = E.addDays(d, -1); let v; try { v = E.dayView(S, y, T); } catch { return null; }
  const m = v.meals.find(x => x.id === mid); if (!m || !m.touched || ['skipped', 'unknown'].includes(m.status)) return null;
  const it = m.actualItems.filter(i => i.qty > 0); return it.length ? it : null;
}
// ---------- "+ Añadir": frecuentes primero + buscador (1.5.51) ----------
let FREQ = { key: '', list: [] };
function foodFreq(T) {
  const key = T + ':' + EVENTS.length; if (FREQ.key === key) return FREQ.list;
  const c = {};
  for (const d of E.range(E.addDays(T, -21), 22)) { let v; try { v = E.dayView(S, d, T); } catch { continue; }
    for (const m of v.meals) if (m.touched && !['skipped', 'unknown'].includes(m.status)) { const pl = new Set(m.planned.filter(i => i.qty > 0).map(i => i.foodId)); for (const i of m.actualItems) if (i.qty > 0 && !pl.has(i.foodId)) c[i.foodId] = (c[i.foodId] || 0) + 1; } }
  FREQ = { key, list: Object.entries(c).filter(([id]) => S.foods[id]).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([id]) => id) }; return FREQ.list;
}
const nrm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function addOptions(T, q) {
  const fav = foodFreq(T), all = Object.entries(S.foods).sort((a, b) => a[1].name.localeCompare(b[1].name));
  const opt = id => `<option value="${id}">${esc(S.foods[id].name)}</option>`;
  // 1.6.43: con texto, se reconstruye la lista (iOS ignora option.hidden); cada palabra debe aparecer en el nombre, en cualquier orden
  if (q && q.trim()) { const ws = nrm(q).split(/\s+/).filter(Boolean).map(w => w.length >= 5 ? w.slice(0, -1) : w), hit = all.filter(([id, f]) => ws.every(w => nrm(f.name).includes(w)));
    return hit.length ? hit.map(([id]) => opt(id)).join('') : '<option value="">Sin resultados</option>'; }
  return (fav.length ? `<optgroup label="Frecuentes">${fav.map(opt).join('')}</optgroup><optgroup label="Todos">` : '') + all.map(([id]) => opt(id)).join('') + (fav.length ? '</optgroup>' : '');
}
document.addEventListener('change', e => { const t = e.target;
  if (t.matches('#restcard .rsin')) { REST.v[t.id] = t.value; if (t.id === 'rs-m') { for (const k of ['rs-p', 'rs-pq', 'rs-c', 'rs-cmin', 'rs-cmax']) delete REST.v[k]; REST.out = null; render(); } else if (t.id === 'rs-p' || t.id === 'rs-c' || t.id === 'rs-f') render(); }
  else if (t.matches('#restcard .rsk')) REST.v['k-' + t.dataset.id] = t.checked;
});
document.addEventListener('input', e => { if (e.target.matches('#restcard input.rsin')) REST.v[e.target.id] = e.target.value; });
document.addEventListener('input', e => {
  if (!e.target.matches('.addsearch')) return;
  const sel = document.getElementById('addf-' + e.target.dataset.m); if (!sel) return;
  sel.innerHTML = addOptions(UI.day || todayStr(), e.target.value);
  if (sel.options.length) { sel.selectedIndex = 0; sel.dispatchEvent(new Event('change', { bubbles: true })); }
});

// ---------- escáner de código de barras + Open Food Facts (1.5.51) ----------
const SCAN = { stream: null, raf: 0, ctrl: null };
async function offLookup(code) {
  const msg = $('#nf-offmsg'); if (!code || code.length < 8) { toast('Código no válido'); return; }
  if ($('#nf-code')) $('#nf-code').value = code; msg.textContent = 'Buscando ' + code + '…';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_es,brands,nutriments,serving_quantity,quantity`);
    const j = await r.json(); if (j.status !== 1 || !j.product) { msg.textContent = `No está en Open Food Facts (${code}). Cargalo a mano con la etiqueta.`; return; }
    const p = j.product, n = p.nutriments || {}, kcal = n['energy-kcal_100g'] ?? (n.energy_100g ? n.energy_100g / 4.184 : null);
    const name = [p.product_name_es || p.product_name, p.brands && p.brands.split(',')[0]].filter(Boolean).join(' ');
    $('#nf-name').value = name; $('#nf-name').dataset.src = 'Open Food Facts ' + code + ' (revisar con la etiqueta)';
    $('#nf-base').value = '100';
    const set = (k, v) => { $('#nf-' + k).value = v == null || isNaN(v) ? '' : E.round(+v, 1); };
    set('kcal', kcal); set('p', n.proteins_100g); set('c', n.carbohydrates_100g); set('f', n.fat_100g);
    if (p.serving_quantity > 0) $('#nf-pg').value = E.round(+p.serving_quantity, 1);
    const chk = kcal ? Math.abs((4 * (+n.proteins_100g || 0) + 4 * (+n.carbohydrates_100g || 0) + 9 * (+n.fat_100g || 0)) - kcal) / kcal : 1;
    msg.innerHTML = `<b>${esc(name || 'Producto')}</b>${p.quantity ? ' · ' + esc(p.quantity) : ''}. <span style="color:var(--warn)">Revisá que coincida con tu etiqueta antes de guardar${chk > 0.15 ? ': los macros no cuadran con las kcal' : ''}.</span>`;
  } catch { msg.textContent = 'Sin conexión con Open Food Facts. Probá de nuevo o cargalo a mano.'; }
}
function scanStop() { cancelAnimationFrame(SCAN.raf); try { SCAN.ctrl?.stop(); } catch {} SCAN.stream?.getTracks().forEach(t => t.stop()); SCAN.stream = null; SCAN.ctrl = null; document.getElementById('scanmodal')?.remove(); }
async function scanStart() {
  scanStop();
  const m = document.createElement('div'); m.id = 'scanmodal'; m.className = 'modal';
  m.innerHTML = '<div class="mbox"><h3>Apuntá al código de barras</h3><video id="scanv" playsinline muted style="width:100%;border-radius:2px;background:#000;margin-top:8px"></video><div class="sub" id="scanmsg" style="margin-top:6px">Abriendo cámara…</div><button class="s" data-a="scanStop" style="margin-top:10px;width:100%">Cancelar</button></div>';
  document.body.appendChild(m);
  const v = document.getElementById('scanv'), done = code => { scanStop(); offLookup(code); };
  try {
    if ('BarcodeDetector' in window) {
      SCAN.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); v.srcObject = SCAN.stream; await v.play();
      const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); document.getElementById('scanmsg').textContent = 'Buscando código…';
      const tick = async () => { if (!SCAN.stream) return; try { const r = await det.detect(v); if (r[0]) return done(r[0].rawValue); } catch {} SCAN.raf = requestAnimationFrame(tick); }; tick();
    } else {
      const { BrowserMultiFormatReader } = await import('./zxing.js');
      document.getElementById('scanmsg').textContent = 'Buscando código…';
      SCAN.ctrl = await new BrowserMultiFormatReader().decodeFromConstraints({ video: { facingMode: 'environment' } }, v, res => { if (res) done(res.getText()); });
    }
  } catch (err) { const s = document.getElementById('scanmsg'); if (s) s.textContent = 'No se pudo abrir la cámara (' + (err?.name || 'error') + '). Escribí el código a mano.'; }
}

// ---------- HOY ----------
function pendingCloses(T) {
  const out = []; for (let i = 1; i <= 7; i++) { const d = E.addDays(T, -i); if (d < S.settings.startDate) break; if (!S.closes[d]) out.push(d); }
  return out.reverse();
}
function vHoy(T) {
  const d = UI.day, dv = E.dayView(S, d, T);
  const phase = E.phaseAt(S.settings, d); const week = Math.floor(E.diffDays(E.weekStart(d), E.weekStart(S.settings.startDate)) / 7) + 1;
  const pend = d === T ? pendingCloses(T) : [];
  const todayW = S.weights.filter(w => w.date === d);
  let h = `<div class="row sp"><button class="s" data-a="day" data-d="-1">‹</button><div style="text-align:center"><h1>${d === T ? 'Hoy' : dLabel(d)}</h1><div class="sub">${dLabel(d)} · semana ${week} · ${E.PHASE_LABEL[phase]} · plan ${esc(dv.version.id)}</div></div><button class="s" data-a="day" data-d="1" ${d >= T ? 'disabled' : ''}>›</button></div>`;
  if (pend.length) {
    const p = pend[pend.length - 1];
    h += `<div class="card hi"><h3>¿${p === E.addDays(T, -1) ? 'Ayer' : dLabel(p)} comiste el plan?</h3><div class="sub">${pend.length > 1 ? `${pend.length} días sin cerrar. ` : ''}Solo los días cerrados cuentan para calibrar.</div>
    <div class="row wrap" style="margin-top:10px"><button class="p" data-a="gotoday" data-d="${p}">✎ Revisar y cerrar</button><button data-a="close" data-d="${p}" data-v="not_logged">✗ No registré</button></div></div>`;
  }
  if (d === T) h += goalBanner(T, dv.eatenConfirmed, dv.target);
  // peso
  h += `<div class="card"><div class="row sp"><div><h3>Peso en ayunas</h3><div class="sub">${todayW.length ? todayW.map(w => `${w.kg} kg${w.fatPct != null ? ' · ' + w.fatPct + ' %' : ''}`).join(' · ') : 'Opcional a diario; también se carga el lunes.'}</div></div>
    <div class="row" style="width:150px"><input id="wkg" type="text" inputmode="decimal" step="0.01" placeholder="kg"><button class="s p" data-a="addw" data-d="${d}">+</button></div></div><button class="s" data-a="pastew" data-d="${d}" style="margin-top:10px;width:100%">Pegar de Apple Salud (Atajo)</button></div>`;
  // totales
  const off_ = st => !['confirmed', 'edited', 'replaced'].includes(st);
    const E_ = dv.eatenConfirmed, TG = dv.target;
  const arc = (r, f, col) => { const C = 2 * Math.PI * r; return `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${col}" stroke-opacity=".18" stroke-width="9"/><circle cx="70" cy="70" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C} ${C}" class="tr" data-k="ring${r}" data-p="strokeDashoffset" data-from="${C}" data-to="${C * (1 - Math.min(1, f || 0))}" transform="rotate(-90 70 70)"/>`; };
  const ring = `<svg class="ring" width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Progreso de calorías y macros">${arc(62, E_.kcal / TG.kcal, 'var(--kc)')}${arc(50, E_.p / TG.p, 'var(--p)')}${arc(38, E_.c / TG.c, 'var(--c)')}${arc(26, E_.f / TG.f, 'var(--f)')}</svg>`;
  const tile = (lab, a, b, col) => `<div><div class="sub" style="font-size:12px">${lab}</div><div class="cond" style="font-size:22px;font-weight:700;color:${col}"><span data-count="${E.round(a)}" data-ck="${lab}">${r0(a)}</span><span class="sub" style="font-size:13px"> /${r0(b)}</span></div></div>`;
  h += `<div class="card"><div class="row" style="gap:14px;align-items:center">${ring}<div class="grow" style="display:grid;gap:6px">${tile('KCAL', E_.kcal, TG.kcal, 'var(--kc)')}${tile('PROT g', E_.p, TG.p, 'var(--p)')}${tile('CARB g', E_.c, TG.c, 'var(--c)')}${tile('GRASA g', E_.f, TG.f, 'var(--f)')}</div></div>
    <div class="sub" style="margin-top:8px">Proyectado si comés lo pendiente: ${r0(dv.actual.kcal)} kcal</div>`;
  // gráfico por comidas: barras apiladas por macro (kcal), pendientes atenuadas
  { const ms = dv.meals.map(m => { const t = ['skipped', 'unknown'].includes(m.status) ? m.plannedTot : m.actualTot; return { m, t, done: !off_(m.status), skip: ['skipped', 'unknown'].includes(m.status) }; });
    const mx = Math.max(...ms.map(x => x.t.kcal), 1), avg = TG.kcal / ms.length, W = 350, bw = W / ms.length - 10;
    const bars = ms.map((x, i) => { const X = 5 + i * (bw + 10); let y = 120; const seg = (k, col) => { const hgt = k / mx * 104; y -= hgt; return `<rect x="${X}" y="${y}" width="${bw}" height="${hgt}" fill="${col}" ${x.done ? '' : 'fill-opacity="' + (x.skip ? '.12' : '.35') + '"'}/>`; };
      return seg(x.t.p * 4, 'var(--p)') + seg(x.t.c * 4, 'var(--c)') + seg(x.t.f * 9, 'var(--f)') + `<text x="${X + bw / 2}" y="136" text-anchor="middle" font-size="10" fill="var(--mute)">${esc(x.m.name.split(' ')[0].slice(0, 9))}</text>`; }).join('');
    const ya = 120 - avg / mx * 104;
    h += `<svg viewBox="0 0 360 140" width="100%" style="margin-top:10px" role="img" aria-label="Calorías por comida, apiladas por macro">${bars}<line x1="0" x2="360" y1="${ya}" y2="${ya}" stroke="var(--ink)" stroke-opacity=".6" stroke-dasharray="3 4"/></svg>
    <div class="row" style="gap:12px;font-size:12px;color:var(--mute)"><span><i class="dot" style="background:var(--p)"></i>Prot</span><span><i class="dot" style="background:var(--c)"></i>Carb</span><span><i class="dot" style="background:var(--f)"></i>Grasa</span><span>· · · media por comida</span></div>`; }
  h += `${dv.close ? `<div class="sub" style="margin-top:6px">Día cerrado: ${{ all_plan: 'todo según plan', with_changes: 'con cambios', not_logged: 'no registrado' }[dv.close.answer]} <button class="s" data-a="reopen" data-d="${d}">reabrir</button></div>` : ''}</div>`;
  // sugerencias
  const sug = E.redistributionSuggestion(S, d, T);
  if (d === T && !dv.close) {
    if (sug.sameDay.length) h += `<div class="card hi"><div><b>${r0(sug.delta)} kcal por colocar</b> → ${sug.sameDay.map(c => `+${E.round(c.qty - c.from)} g ${esc(S.foods[c.foodId].name.split(',')[0].toLowerCase())} (${mealName(c.mealId)})`).join(', ')}${sug.unplaced > 50 ? `. Quedan ${r0(sug.unplaced)} kcal al saldo semanal.` : ''}</div>
      <div class="row" style="margin-top:8px"><button class="p s" data-a="acceptRedist">Aceptar</button><button class="s" data-a="ignore">Ignorar</button></div></div>`;
    if (sug.excess > 0) h += `<div class="card wn">+${r0(sug.excess)} kcal sobre la meta. Al cerrar el día se descuentan del saldo de la semana.${E.lastMealCarbHint(S, d, T)?.dir < 0 ? ' En la última comida pendiente ves cuánto podrías bajar el carbo.' : ''}</div>`;
  }
  // comidas
  h += `<h2>Comidas</h2>`;
  // Si la última comida marcada tiene el panel Modificar abierto, la pista la sigue tratando como pendiente
  // (así no desaparece al añadir un ingrediente).
  const lastMarked = dv.meals.filter(m => m.markedOrd != null && m.status !== 'skipped').sort((a, b) => b.markedOrd - a.markedOrd)[0];
  const hint = E.lastMealCarbHint(S, d, T, lastMarked && !dv.close && (UI.open[d + lastMarked.id] || (['edited', 'replaced'].includes(lastMarked.status) && !dv.meals.some(m => m.status === 'pending'))) && !dv.meals.some(m => m.status === 'pending' && m.planned.some(it => it.role === 'carb' && it.qty > 0)) ? { asPending: lastMarked.id } : {}) || null;
  const hintTxt = x => x.dq > 0 ? `↑ +${E.round(x.dq)}${x.unit === 'u' ? '' : ' g'} para llegar a la meta (+${r0(x.kcal)} kcal)` : x.dq < 0 ? `↓ −${E.round(-x.dq)}${x.unit === 'u' ? '' : ' g'} para no pasarte (−${r0(-x.kcal)} kcal)` : x.atLimit === 'max' ? 'ya al máximo' : x.atLimit === 'min' ? 'ya al mínimo' : '';
  const addLines = () => hint?.adds ? hint.items.map(x => `<div class="chint">＋ añadir ${E.round(x.dq, 2)}${addUnit(x)} ${esc(S.foods[x.foodId].name.split(',')[0].toLowerCase())} para llegar a la meta (+${r0(x.kcal)} kcal)</div>`).join('') : '';
  const hintFor = (m, foodId) => { if (!hint || hint.mealId !== m.id || hint.adds) return ''; const x = hint.items.find(y => y.foodId === foodId); const t = x && hintTxt(x); return t ? `<div class="chint">${t}</div>` : ''; };
  // 1.6.54: si aun sin carbos te pasás, consejo de proteína (la proteína no se recorta)
  const nm = id => esc((S.foods[id]?.name || id).split(/[,:(]/)[0].trim().toLowerCase());
  const overTxt = o => { const prot = o.protItems.map(i => `${E.round(i.qty)}${i.unit === 'u' ? '' : ' g'} de ${nm(i.foodId)}`).join(' + '), rest = o.restItems.length ? ` Sacá ${o.restItems.map(nm).join(', ')} (−${r0(o.restKcal)} kcal).` : '';
    if (!o.protItems.length) return `Aun sin carbos te pasás ${r0(-hint.remaining)} kcal: podés saltear esta comida.`;
    return o.eatProtein ? `Aun sin carbos te pasás. Te faltan ~${r0(o.proteinShort)} g de proteína: comé igual ${prot} (${r0(o.protG)} g de proteína; quedás ${o.overIfProtein > 0 ? '+' + r0(o.overIfProtein) + ' kcal sobre la meta, la semana lo absorbe' : 'dentro de la meta'}).${rest}`
      : `Aun sin carbos te pasás y la proteína del día ya está cubierta: podés saltear esta comida, o comer solo ${prot} (${o.overIfProtein > 0 ? '+' + r0(o.overIfProtein) : r0(o.overIfProtein)} kcal sobre la meta).`; };
  const hintRest = () => addLines() + (hint.over ? `<div class="chint">${overTxt(hint.over)}</div>` : Math.abs(hint.remaining) > 50 ? `<div class="chint">${hint.dir > 0 ? `Quedan ${r0(hint.remaining)} kcal que el carbo no cubre.` : `Quedan ${r0(-hint.remaining)} kcal sobre la meta que el carbo no compensa.`}</div>` : '');
  // Marcadas arriba, en el orden en que se marcaron; pendientes abajo, en el orden del plan.
  const ordered = [...dv.meals.filter(m => m.markedOrd != null).sort((a, b) => a.markedOrd - b.markedOrd), ...dv.meals.filter(m => m.markedOrd == null)];
  for (const m of ordered) {
    const off = !['confirmed', 'edited', 'replaced'].includes(m.status);
    const tag = { pending: '<span class="tag">por comer</span>', assumed: '<span class="tag w">asumida</span>', confirmed: '<span class="tag ok">confirmada</span>', edited: '<span class="tag ok">editada</span>', skipped: '<span class="tag">omitida</span>', unknown: '<span class="tag">sin dato</span>', replaced: '<span class="tag ok">cambiada</span>' }[m.status] || '';
    const open = UI.open[d + m.id];
    const mt = (E.versionAt(S, d).meals.find(x => x.id === m.id) || {}).time || MEAL_TIME[m.id];
    const cdn = d === T && m.status === 'pending' ? countdown(mt) : '';
    h += `<div class="card${m.status === 'skipped' ? ' skipd' : ''}" data-meal="${m.id}"><div class="meal"><div class="chk ${off ? 'off' : ''}" data-a="toggle" data-m="${m.id}">${off ? '' : '✓'}</div>
      <div class="grow"><div class="row sp"><h3>${esc(m.name)}</h3><span class="num sub">${r0(off ? m.plannedTot.kcal : m.actualTot.kcal)} kcal</span></div>
      ${hint && hint.mealId === m.id && !open
        ? `<div class="sub">${m.actualItems.filter(it => it.qty > 0).map(it => `<div>${qtyLabel(it)} ${esc(S.foods[it.foodId]?.name.split(',')[0].toLowerCase())}</div>${it.role === 'carb' || ['tomate', 'tomateart'].includes(it.foodId) ? hintFor(m, it.foodId) : ''}`).join('')}${hintRest()}</div>`
        : `<div class="sub">${m.actualItems.filter(it => it.qty > 0).map(it => `${qtyLabel(it)} ${esc(S.foods[it.foodId]?.name.split(',')[0].toLowerCase())}`).join(' · ')}</div>`}<div class="row sp" style="margin-top:6px"><span class="row" style="gap:6px">${tag}${cdn}</span><button class="mod" data-a="openm" data-m="${m.id}">${open ? 'Cerrar' : 'Modificar'}</button></div></div></div>`;
    if (open) {
      const dr = UI.draft[d + m.id], drok = dr && dr.n === m.actualItems.length;
      h += `<div class="items" data-k="${d + m.id}" style="margin-top:10px">`;
      m.actualItems.forEach((it, i) => {
        const x = drok && dr.rows[i] || {}; const fid = x.food || it.foodId, qv = x.qty !== undefined ? x.qty : it.qty, gone = !!x.gone;
        const pl = m.planned.find(p => p.choices ? protChoices(p).includes(it.foodId) : p.foodId === it.foodId);
        const sel = pl?.choices ? `<select data-f="food" data-i="${i}" data-o="${it.foodId}" data-r="${pl.role || ''}">${protChoices(pl).map(c => `<option value="${c}" ${c === fid ? 'selected' : ''}>${esc(S.foods[c].name)}</option>`).join('')}</select>` : `<span>${esc(S.foods[it.foodId].name)}</span>`;
        const stp = it.unit === 'u' ? (['scoop', 'rodaja'].includes(S.foods[it.foodId].unitName) ? 0.5 : 1) : (ML.includes(it.foodId) ? 50 : it.foodId === 'pb2' ? 6 : 5);
        h += `<div class="swipe${gone ? ' gone' : ''}" data-i="${i}"${gone ? ' style="display:none"' : ''}><div class="swbg" aria-hidden="true">${TRASH}${TRASH}</div><div class="it swc" style="grid-template-columns:1fr auto">${sel}<div class="step"><button type="button" data-a="stp" data-i="${i}" data-s="${-stp}" aria-label="Menos">−</button><input type="text" inputmode="decimal" data-f="qty" data-i="${i}" data-o="${it.qty}" value="${qv}" step="${stp}" aria-label="Cantidad"><button type="button" data-a="stp" data-i="${i}" data-s="${stp}" aria-label="Más">+</button></div></div></div>`;
      });
      { const lh = d <= T && !dv.close ? E.lastMealCarbHint(S, d, T, { asPending: m.id }) : null; h += `<div class="livehint" style="text-align:right;margin:4px 0 8px">${lh && lh.mealId === m.id ? hintBlock(lh) : ''}</div>`; }
      h += `<div class="sub">Deslizá un ingrediente hacia cualquier lado para quitarlo (o poné 0). Guardar la marca como comida; el plan original se conserva.</div>
        <input class="addsearch" data-m="${m.id}" placeholder="Buscar alimento…" style="margin-top:8px"><div class="row" style="margin-top:8px"><select id="addf-${m.id}" class="grow">${addOptions(T)}</select><input id="addq-${m.id}" type="text" inputmode="decimal" placeholder="${unitLbl(Object.entries(S.foods).sort((a, b) => a[1].name.localeCompare(b[1].name))[0][0])}" style="width:80px"><button class="s" data-a="addItem" data-m="${m.id}">+ Añadir</button></div>
        <div class="row" style="margin-top:8px"><button class="p s" data-a="saveMeal" data-m="${m.id}">Guardar</button><button class="s" data-a="skipMeal" data-m="${m.id}">No la comí</button><button class="s" data-a="resetMeal" data-m="${m.id}">Volver al plan</button>${m.id === 'pre' && m.planned.some(i => i.foodId === 'caseina') ? `<button class="s" data-a="pancake">🥞 Panqueques</button>` : ''}${yesterdayItems(d, m.id, T) ? `<button class="s" data-a="repeatMeal" data-m="${m.id}">Igual que ayer</button>` : ""}</div></div>`;
    }
    h += `</div>`;
  }
  // extras
  h += `<h2>Extras</h2><div class="card">${dv.extras.map(x => `<div class="row sp"><span>${esc(x.name)} ${x.estimated ? '<span class="tag">estimado</span>' : ''}${x.lo && x.hi ? ` <span class="sub">(${r0(x.lo)}–${r0(x.hi)})</span>` : ''}${x.alc ? ` <span class="sub">· ${r0(x.alc)} g alcohol</span>` : ''}</span><span class="num">${r0(x.kcal)} kcal <button class="s del" data-a="delx" data-x="${x.id}">✕</button></span></div>`).join('') || '<div class="sub">Comida fuera del plan.</div>'}
    <div class="row wrap" style="margin-top:8px"><button class="s" data-a="quick" data-k="200">+200</button><button class="s" data-a="quick" data-k="500">+500</button><button class="s" data-a="quick" data-k="1000">+1.000</button><button class="s" data-a="custom">Personalizado</button></div>
    <div id="customx" class="hidden">${savedExtrasHtml()}<label>Nombre</label><input id="xn" placeholder="Ej.: pizza"><div class="row"><div class="grow"><label>kcal</label><input id="xk" type="number"></div><div class="grow"><label>P</label><input id="xp" type="number"></div><div class="grow"><label>C</label><input id="xc" type="number"></div><div class="grow"><label>G</label><input id="xf" type="number"></div></div><div class="row" style="margin-top:6px"><div class="grow"><label>Alcohol (g, +7 kcal/g)</label><input id="xa" type="text" inputmode="decimal"></div><div class="grow"><label>Rango mín kcal</label><input id="xlo" type="text" inputmode="decimal"></div><div class="grow"><label>Rango máx kcal</label><input id="xhi" type="text" inputmode="decimal"></div></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input id="xe" type="checkbox" checked style="width:auto"> Estimado (comida fuera / sin etiqueta)</label>
    <label style="display:flex;gap:8px;align-items:center;margin-top:6px"><input id="xs" type="checkbox" style="width:auto"> Guardar para reusar</label>
    <button class="p s" style="margin-top:8px" data-a="addx">Añadir</button></div></div>`;
  if (d === T && !dv.close) h += restCard(dv);
  if (d === T) h += debtCard(T);
  // Día ya cerrado: el saldo que queda incluyendo el cierre de hoy (1.5.34)
  if (d === T && dv.close) { const nx = E.addDays(d, 1), same = E.weekStart(nx) === E.weekStart(d), rest = same ? E.weekBank(S, nx, T) : 0;
    h += `<div class="card" id="bankcard"><div class="sub">Saldo semanal con el cierre de hoy: ${same ? (rest > 50 ? `<b style="color:var(--ink)">${r0(rest)} kcal</b> por compensar (hasta +300 por día).` : 'al día.') : 'se reinicia el lunes.'}</div>${liveBlock(T, false)}</div>`; }
  // Saldo semanal: tarjeta persistente al final del día (1.5.25)
  if (d === T && !dv.close) { const remaining = E.weekBank(S, d, T), applied = (S.overrides[d] || []).filter(o => o.fromBank);
    const hasOpt = sug.bankAllowance > 0 && (sug.bankChanges?.length || sug.bankPb?.length || sug.bankEgg?.length);
    if (remaining > 50 || applied.length) { const lab = cs => cs.map(c => `+${E.round(c.qty - c.from)}${c.foodId === 'huevo' ? '' : ' g'} ${esc(S.foods[c.foodId].name.split(',')[0].toLowerCase())} (${mealName(c.mealId)})`).join(', ');
      h += `<div class="card hi" id="bankcard"><div>${remaining > 50 ? `Saldo semanal: te faltan <b>${r0(remaining)} kcal</b> de días anteriores.${sug.bankAllowance > 0 ? ` Hoy podés sumar hasta <b>${r0(sug.bankAllowance)} kcal</b>.` : ''}` : 'Saldo semanal al día.'}</div>${applied.length ? `<div class="sub" style="margin-top:6px">✓ Aplicado hoy: +${r0(applied.reduce((a, o) => a + (o.kcal || 0), 0))} kcal (${applied.map(o => `${fname(o.foodId)} ${mealName(o.mealId)}`).join(', ')})</div>` : ''}${hasOpt ? '<div class="sub" style="margin-top:6px">Elegí cómo:</div>' : sug.bankAllowance > 0 ? '<div class="sub" style="margin-top:6px">Ya no quedan comidas por comer: si querés compensar, sumalo con + Añadir.</div>' : ''}
      ${sug.bankChanges?.length ? `<div class="row sp" style="margin-top:8px;gap:8px"><span class="sub grow">Carbos: ${lab(sug.bankChanges)}</span><button class="p s" data-a="acceptBank" data-o="carb">Aceptar</button></div>` : ''}
      ${sug.bankEgg?.length ? `<div class="row sp" style="margin-top:8px;gap:8px"><span class="sub grow">Huevos: ${lab(sug.bankEgg)} · ${r0(sug.bankEgg.reduce((a, c) => a + c.kcal, 0))} kcal</span><button class="p s" data-a="acceptBank" data-o="egg">Aceptar</button></div>` : ''}
      ${sug.bankPb?.length ? `<div class="row sp" style="margin-top:8px;gap:8px"><span class="sub grow">Cacahuete en polvo: ${lab(sug.bankPb)} · ${r0(sug.bankPb.reduce((a, c) => a + c.kcal, 0))} kcal</span><button class="p s" data-a="acceptBank" data-o="pb">Aceptar</button></div>` : ''}
      <div class="sub" style="margin-top:6px">Caduca el domingo.</div></div>`; } }
  if (d <= T && !dv.close) h += `<button class="p" style="width:100%;margin-top:8px" data-a="close" data-manual="1" data-d="${d}" data-v="with_changes">Cerrar ${d === T ? 'hoy' : 'este día'}</button><div class="sub" style="text-align:center;margin-top:6px">Las comidas no marcadas cuentan como no comidas.</div>`;
  return h;
}
const mealName = id => (E.versionAt(S, UI.day).meals.find(m => m.id === id) || {}).name || id;

// ---------- SEMANA ----------
function reviewWeek(T) { // semana a revisar: la última completa
  return E.addDays(E.weekStart(T), -7);
}
// 1.6.25: ventana de 21 días; si no alcanza, 14
function recProp(T) { const p = E.rollingProposal(S, T, 21); if (p.hist.calibrable) return p; const q = E.rollingProposal(S, T, 14); return q.hist.calibrable ? q : p; }
// ---------- SEMANA (1.6.21: rediseño minimalista, un solo motor de 14 días) ----------
const fmtS = (v, d = 0) => (v >= 0 ? '+' : '−') + E.round(Math.abs(v), d).toLocaleString('es-ES');
function weekBars(T, ws) {
  const rows = E.range(ws, 7).map(d => { const v = E.dayView(S, d, T); return { d, v, tg: v.target.kcal, mac: d === T ? v.eatenConfirmed : (v.hasData ? v.actual : null) }; });
  const maxK = Math.max(...rows.map(r => Math.max(r.tg, r.mac?.kcal || 0))) * 1.05, H = 104;
  return `<svg viewBox="0 0 350 136" width="100%" role="img" aria-label="Calorías por día">` + rows.map((r, i) => { const x = 12 + i * 47; let y = 112;
    const seg = (k, col) => { const hh = k / maxK * H; y -= hh; return `<rect x="${x}" y="${y}" width="32" height="${hh}" fill="${col}"/>`; };
    return `<rect x="${x}" y="${112 - r.tg / maxK * H}" width="32" height="${r.tg / maxK * H}" fill="var(--line)" fill-opacity=".45"/>` + (r.mac ? seg(r.mac.p * 4, 'var(--p)') + seg(r.mac.c * 4, 'var(--c)') + seg(r.mac.f * 9, 'var(--f)') : '')
      + `<text x="${x + 16}" y="130" text-anchor="middle" font-size="11" fill="${r.d === T ? 'var(--ink)' : 'var(--mute)'}" font-weight="${r.d === T ? 700 : 400}">${DOW[i]}</text>`; }).join('') + `</svg>`;
}
function weekStats(T, ws) {
  const days = E.range(ws, 7).filter(d => d < T || ws < E.weekStart(T)).map(d => E.dayView(S, d, T)).filter(v => v.hasData);
  const n = days.length, avg = k => n ? days.reduce((s, v) => s + v.actual[k], 0) / n : null;
  const tgt = n ? days.reduce((s, v) => s + v.target.kcal, 0) / n : null;
  const ok = days.filter(v => v.actual.kcal >= 0.98 * v.target.kcal && v.actual.kcal <= 1.08 * v.target.kcal).length;
  const wi = new Set(S.weights.filter(w => w.date >= ws && w.date <= E.addDays(ws, 6)).map(w => w.date)).size;
  return { n, kcal: avg('kcal'), p: avg('p'), tgt, ok, wi };
}
function vSemana(T) {
  const P = S.settings.params, phase = E.phaseAt(S.settings, T), ws = E.weekStart(T), lws = E.addDays(ws, -7);
  const cur = weekStats(T, ws), last = weekStats(T, lws), debt = weekDebt(T), plan = E.mealsTotal(S.foods, E.versionAt(S, T).meals).kcal;
  let p = null; try { p = recProp(T); } catch {}
  const h14 = p?.hist || {};
  const band = { volumen: [0.1, 0.25], volumen_agresivo: [0.2, 0.4], mantenimiento: [-0.1, 0.1], deficit: [-0.7, -0.25] }[phase] || [-0.1, 0.1];
  const stat = (v, l, cls = '') => `<div><b class="${cls}">${v}</b><span>${l}</span></div>`;
  let h = `<h1>Semana</h1><div class="sub">${E.PHASE_LABEL[phase]} · ${dLabel(ws)} → ${dLabel(E.addDays(ws, 6))}</div>`;
  // 1. esta semana
  h += `<h2>Esta semana</h2><div class="card"><div class="csm">${stat(cur.kcal == null ? '—' : r0(cur.kcal), 'comido/día')}${stat(r0(plan), 'plan')}${stat(Math.abs(debt.prior) < 50 ? '0' : fmtS(-debt.prior), debt.prior < -50 ? 'te pasaste' : debt.prior > 50 ? 'por debajo' : 'saldo', debt.prior < -150 ? 'wk' : '')}</div>
    ${weekBars(T, ws)}<div class="sub">${cur.n}/7 días cerrados · ${cur.wi} pesajes</div></div>`;
  // 2. semana pasada
  if (last.n) {
    // 1.6.36: peso y grasa de la semana pasada = media de esa semana menos la media de la anterior (antes: pendiente de 21 días)
    const wMean = (a, b) => { const q = E.dailyWeights(S, a, b); return q.length >= 3 ? q.reduce((x, y) => x + y.kg, 0) / q.length : null; };
    const w1 = wMean(lws, E.addDays(lws, 6)), w0 = wMean(E.addDays(lws, -7), E.addDays(lws, -1));
    const f1 = E.fatMeanBlock(S, lws, E.addDays(lws, 6)), f0 = E.fatMeanBlock(S, E.addDays(lws, -7), E.addDays(lws, -1));
    const dif = last.kcal - last.tgt, sl = w1 != null && w0 != null ? w1 - w0 : null, fw = f1 != null && f0 != null ? f1 - f0 : null;
    const adh = Math.abs(dif) <= 50 ? 'En plan' : dif > 0 ? `${fmtS(dif)} kcal/día sobre el plan` : `${fmtS(dif)} kcal/día bajo el plan`;
    const wv = sl == null ? '' : sl < band[0] ? 'peso por debajo del ritmo buscado' : sl > band[1] ? 'peso por encima del ritmo buscado' : 'peso dentro del ritmo buscado';
    h += `<h2>Semana pasada · ${dLabel(lws)}</h2><div class="card"><div class="verdict">${adh}${wv ? ` · ${wv}` : ''}.</div>
      <div class="csm c2">${stat(r0(last.kcal), `kcal/día · plan ${r0(last.tgt)}`)}${stat(`${last.ok}/${last.n}`, 'días cumplidos')}
      ${stat(sl == null ? '—' : fmtS(sl, 2), `kg/sem peso · meta ${fmtS(band[0], 2)} a ${fmtS(band[1], 2)}`)}${stat(fw == null ? '—' : fmtS(fw, 2), `kg/sem grasa${fw != null && fw > (P.fatBrakeKgWk ?? 0.15) ? ' · alta' : ''}`, fw != null && fw > (P.fatBrakeKgWk ?? 0.15) ? 'wk' : '')}</div>
      <div class="sub">Peso y grasa: media de la semana contra la semana anterior. Proteína media ${r0(last.p)} g.</div></div>`;
  }
  // 3. ajuste
  if (p) {
    const dec = S.decisions[p.id], d = p.deltaKcal, why = p.why.slice(1);
    h += `<h2>Ajuste</h2><div class="card ${d && !dec ? 'hi' : ''}"><div class="row sp"><div><div class="big" style="font-size:34px;line-height:1">${!h14.calibrable ? 'Sin datos' : d > 0 ? 'Subir ' + fmtS(d) : d < 0 ? 'Bajar ' + fmtS(d) : 'Mantener'}</div>
      <div class="sub">${h14.calibrable ? `Recomendación de hoy · gasto estimado ${r0(h14.tdee)} kcal · últimos ${p.rolling} días` : `Faltan días cerrados o pesajes en los últimos ${p.rolling} días`}</div>
      <div class="sub">Último pesaje usado: ${S.weights.length ? dLabel(S.weights.map(w => w.date).sort().at(-1)) : '—'} · ${h14.weighins ?? 0} días con pesaje</div></div>
      <button class="s" data-a="refreshadj" aria-label="Recalcular con los datos nuevos">↻ Recalcular</button></div>`;
    if (d && p.changes.length) h += `<div class="chg">${p.changes.map(c => `<span>${esc(S.foods[c.foodId].name.split(/[,:(]/)[0].trim())} <b>${c.from}→${c.qty}${c.unit === 'u' ? '' : ' g'}</b></span>`).join('')}</div>`;
    h += `<details class="why"><summary>Por qué</summary>${why.map(w => `<div class="sub">${esc(w)}</div>`).join('')}${p.warnings.map(w => `<div class="sub" style="color:var(--warn)">${esc(w)}</div>`).join('')}</details>`;
    if (dec) h += `<div class="sub" style="margin-top:8px">Hoy: <b>${dec.decision === 'approved' ? 'aprobado' : 'rechazado'}</b>.</div>`;
    else if (d) h += `<div class="row" style="margin-top:10px"><button class="p grow" data-a="approve">Aplicar</button><button class="grow" data-a="reject">Mantener plan</button></div>`;
    h += `</div>`;
  }
  // 4. peso
  const wpts = E.dailyWeights(S, E.addDays(T, -27), T);
  if (wpts.length >= 2) { const ks = wpts.map(q => q.kg), lo = Math.min(...ks) - 0.3, hi = Math.max(...ks) + 0.3; const X = dd => 14 + (E.diffDays(dd, E.addDays(T, -27)) / 27) * 322, Y = k => 92 - (k - lo) / (hi - lo) * 80;
    h += `<h2>Peso · 28 días</h2><div class="card"><div class="row sp"><b class="big" style="font-size:28px">${E.round(wpts.at(-1).kg, 1)} kg</b><span class="sub">${dLabel(wpts.at(-1).date)}</span></div><svg viewBox="0 0 350 112" width="100%" role="img" aria-label="Peso de los últimos 28 días"><polyline fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round" points="${wpts.map(q => X(q.date) + ',' + Y(q.kg)).join(' ')}"/>${wpts.map(q => `<circle cx="${X(q.date)}" cy="${Y(q.kg)}" r="3" fill="var(--acc)"/>`).join('')}<text x="14" y="108" font-size="11" fill="var(--mute)">${dLabel(E.addDays(T, -27))}</text><text x="336" y="108" text-anchor="end" font-size="11" fill="var(--mute)">hoy</text></svg></div>`; }
  // historial plegado
  const hist = E.calibrationHistory(S, T);
  if (hist.length) h += `<details class="card why"><summary>Historial semanal</summary><table style="margin-top:8px"><tr><th>Semana</th><th class="r">Comiste</th><th class="r">Peso/sem</th><th class="r">Gasto</th></tr>${hist.slice().reverse().map(x => `<tr><td>${dLabel(x.weekStart)}</td><td class="r num">${x.intake == null ? '—' : r0(x.intake)}</td><td class="r num">${x.slopeWeek == null ? '—' : fmtS(x.slopeWeek, 2)}</td><td class="r num">${r0(x.tdee)}</td></tr>`).join('')}</table></details>`;
  return h;
}
function vProposal(p, T) {
  const dec = S.decisions[p.id];
  let h = `<h2>Propuesta</h2><div class="card ${p.deltaKcal ? 'hi' : ''}">`;
  h += p.why.map(w => `<div class="sub" style="margin:3px 0">${esc(w)}</div>`).join('');
  h += `<table style="margin-top:10px"><tr><th></th><th class="r">Antes</th><th class="r">Después</th></tr>
    <tr><td>Meta</td><td class="r num">${r0(p.before.kcal)}</td><td class="r num"><b>${r0(p.after.kcal)}</b> (${p.deltaKcal >= 0 ? '+' : ''}${r0(p.deltaKcal)})</td></tr>
    <tr><td>P / C / G</td><td class="r num">${r0(p.before.p)} / ${r0(p.before.c)} / ${r0(p.before.f)}</td><td class="r num">${r0(p.after.p)} / ${r0(p.after.c)} / ${r0(p.after.f)}</td></tr>
    ${[...new Set(p.changes.map(c => c.mealId))].map(mid => `<tr><td colspan="3" style="padding-top:8px"><b>${esc(mealName(mid))}</b></td></tr>` + p.changes.filter(c => c.mealId === mid).map(c => `<tr><td style="padding-left:12px">${esc(S.foods[c.foodId].name.split(/[,:]/)[0])}</td><td class="r num">${c.from}${c.unit === 'u' ? '' : ' g'}</td><td class="r num"><b>${c.qty}${c.unit === 'u' ? '' : ' g'}</b></td></tr>`).join('')).join('')}
    ${p.phaseChange ? `<tr><td>Fase</td><td class="r">${E.PHASE_LABEL[E.phaseAt(S.settings, T)]}</td><td class="r"><b>${E.PHASE_LABEL[p.phaseChange]}</b></td></tr>` : ''}</table>`;
  if (p.warnings.length) h += p.warnings.map(w => `<div class="sub" style="color:var(--warn);margin-top:6px">⚠︎ ${esc(w)}</div>`).join('');
  if (dec) h += `<div class="sub" style="margin-top:10px">Decisión: <b>${dec.decision === 'approved' ? 'aprobada' : 'rechazada'}</b>.</div>`;
  else if (p.deltaKcal || p.phaseChange) h += `<div class="row" style="margin-top:12px"><button class="p" data-a="approve">Aprobar</button><button data-a="reject">Rechazar (sigue el plan)</button></div><div class="sub" style="margin-top:6px">Al decidir se ofrece el respaldo semanal.</div>`;
  else h += `<div class="row" style="margin-top:12px"><button data-a="reject">OK, sin cambios</button></div>`;
  return h + `</div>`;
}
function vHistory(T) {
  const hist = E.calibrationHistory(S, T); if (!hist.length) return '';
  return `<h2>Historial</h2><div class="card"><table><tr><th>Semana</th><th class="r">Peso/sem</th><th class="r">Ingesta</th><th class="r">Gasto est.</th></tr>${hist.slice().reverse().map(x => `<tr><td>${dLabel(x.weekStart)}${x.calibrable ? '' : ' <span class="tag">no calib.</span>'}</td><td class="r num">${x.slopeWeek == null ? '—' : (x.slopeWeek >= 0 ? '+' : '') + E.round(x.slopeWeek, 2)}</td><td class="r num">${x.intake == null ? '—' : r0(x.intake)}</td><td class="r num">${r0(x.tdee)} ±${x.ci}</td></tr>`).join('')}</table></div>`;
}

// ---------- PLAN ----------
function vPlan(T) {
  const v = E.versionAt(S, T); const tot = E.mealsTotal(S.foods, v.meals); const fat = E.fatStatus(S);
  const kg = S.weights.at(-1)?.kg;
  let h = `<h1>Plan vigente</h1><div class="sub">${esc(v.id)} · desde ${dLabel(v.effectiveFrom)} · ${esc(v.reason || '')}</div>
  <div class="card"><div class="big">${r0(tot.kcal)} kcal</div><div class="sub num">P ${r0(tot.p)} g${kg ? ` (${E.round(tot.p / kg, 1)} g/kg)` : ''} · C ${r0(tot.c)} g · G ${r0(tot.f)} g</div></div>`;
  const ed = UI.editPlan;
  for (const m of (ed || v.meals)) {
    const mt = E.sumItems(S.foods, m.items);
    h += `<div class="card"><div class="row sp"><h3>${esc(m.name)}</h3><span class="sub num">${r0(mt.kcal)} kcal</span></div>`;
    if (ed) h += `<div class="items">${m.items.map((it, i) => `<div class="it"><span>${esc(S.foods[it.foodId].name)} <small class="m">(${it.unit === 'u' ? S.foods[it.foodId].unitName : 'g'}${it.role === 'carb' ? ', palanca' : it.role === 'nego' ? ', 2ª palanca' : ''})</small></span><input type="text" inputmode="decimal" data-pm="${m.id}" data-pi="${i}" value="${it.qty}"></div>`).join('')}</div>`;
    else h += `<div class="sub">${m.items.filter(it => it.qty > 0).map(it => `${qtyLabel(it)} ${esc(S.foods[it.foodId].name.split(',')[0].toLowerCase())}${it.role === 'carb' ? '*' : ''}`).join(' · ')}</div>`;
    h += `</div>`;
  }
  h += ed ? `<div class="row"><button class="p" data-a="savePlan">Guardar nueva versión</button><button data-a="cancelPlan">Cancelar</button></div>` : `<div class="sub">* palanca de ajuste (carbohidratos).</div><button style="margin-top:8px" data-a="editPlan">Editar plan</button>`;
  // fases
  const ph = S.settings.phases, endD = S.settings.endDate || '2026-12-20', curPh = E.phaseAt(S.settings, T);
  h += `<h2>Fases</h2><div class="card">` + ph.map((p, i) => { const to = i < ph.length - 1 ? E.addDays(ph[i + 1].from, -1) : endD; const now = p.from <= T && T <= to; const wk = Math.max(1, Math.round((E.diffDays(to, p.from) + 1) / 7));
    return `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="row sp"><select data-phk="${i}" style="width:auto">${Object.entries(E.PHASE_LABEL).map(([k, l]) => `<option value="${k}" ${k === p.phase ? 'selected' : ''}>${l}</option>`).join('')}</select>${now ? '<span class="tag ok">actual</span>' : ''}${ph.length > 1 && i > 0 ? `<button class="s del" data-a="delPhase" data-i="${i}" aria-label="Quitar fase">✕</button>` : ''}</div>
      <div class="row" style="margin-top:6px"><div class="grow"><label>Desde</label><input type="date" data-phf="${i}" value="${p.from}" ${i === 0 ? 'disabled' : ''}></div><div class="grow"><label>Hasta</label><input type="date" data-pht="${i}" value="${to}"></div></div><div class="sub" style="margin-top:4px">≈ ${wk} semanas</div></div>`; }).join('') +
  `<div class="row wrap" style="margin-top:10px"><button class="p s" data-a="savePhases">Guardar fases</button><button class="s" data-a="addPhase">+ Añadir fase</button></div><div class="sub" style="margin-top:6px">El "hasta" de una fase mueve el "desde" de la siguiente. El último "hasta" es el fin del plan (viaje).</div></div>`;
  h += `<h2>Límite de salida</h2><div class="card"><div class="sub" style="margin-bottom:6px">Si durante el volumen tu % de grasa Withings sube ${S.settings.exitFatPoints} puntos sobre tu punto de partida, la app te propone pasar a mantenimiento (vos aprobás). Usa la mediana de las últimas 8 mediciones para no reaccionar a un día suelto.</div><div class="sub">Grasa Withings base ${fat.baseline == null ? '—' : E.round(fat.baseline, 1) + ' %'} · actual ${fat.current == null ? `— (faltan ${8 - fat.n} lecturas)` : E.round(fat.current, 1) + ' %'} · límite +${S.settings.exitFatPoints} puntos ${fat.exitTriggered ? '<b style="color:var(--warn)">ALCANZADO</b>' : ''}</div></div>`;
  // 1.6.46: cada versión muestra cuánto cambió (kcal y proteína) contra la anterior; con los alimentos actuales
  const vl = S.versions.map((x, i) => { const t = E.mealsTotal(S.foods, x.meals), pt = i ? E.mealsTotal(S.foods, S.versions[i - 1].meals) : null; return { x, t, d: pt ? { k: t.kcal - pt.kcal, p: t.p - pt.p } : null }; }).reverse();
  const dTag = d => !d ? '' : (Math.abs(d.k) < 1 && Math.abs(d.p) < 0.5) ? ' · <span class="sub">sin cambio</span>' : ` · <b style="color:${d.k > 0 ? 'var(--warn)' : 'var(--acc)'}">${d.k > 0 ? '+' : ''}${r0(d.k)} kcal</b> <span class="sub">P ${d.p > 0 ? '+' : ''}${r0(d.p)}</span>`;
  h += `<h2>Versiones</h2><div class="card">${vl.map(({ x, t, d }) => `<div class="row sp" style="margin:6px 0"><div><b>${esc(x.id)}</b> <small class="m">${dLabel(x.effectiveFrom)} · ${r0(t.kcal)} kcal${dTag(d)}</small><div class="sub">${esc(x.reason || '')}</div></div>${x.id !== v.id ? `<button class="s" data-a="rollback" data-v="${x.id}">Volver</button>` : '<span class="tag ok">vigente</span>'}</div>`).join('')}</div>`;
  return h;
}

// ---------- DATOS ----------
function vDatos(T) {
  const ws = S.weights.slice(-40).reverse();
  return `<h1>Datos</h1>
  <div class="card hi"><h3>Exportar para IA</h3><div class="sub">Prompt + CSV de días, pesos y semanas, listo para pegar en Claude o ChatGPT.</div><div class="row" style="margin-top:8px"><button class="p s" data-a="ai">Compartir archivo</button><button class="s" data-a="aicopy">Copiar texto</button></div></div>
  <div class="card hi"><h3>Importar plan nutricional</h3><div class="sub">1) Copiá el prompt y pegalo en ChatGPT junto con tu plan (PDF, foto o texto). 2) Pegá acá el JSON que te devuelva. 3) Revisá el antes/después y aplicalo como nueva versión del plan.</div>
    <div class="row wrap" style="margin-top:8px"><button class="p s" data-a="planPrompt">Copiar prompt para ChatGPT</button></div>
    <label>JSON de ChatGPT</label><textarea id="planjson" rows="5" placeholder='{"foods":[…],"meals":[…]}'>${esc(UI.planJson || '')}</textarea>
    <button class="s" style="margin-top:8px" data-a="planPreview">Previsualizar</button>${UI.planImport ? planPreviewHtml(T) : ''}</div>
  <div class="card"><h3>Respaldo</h3><div class="sub">El respaldo es la copia completa de tus datos. Hacelo cada lunes (iCloud/Archivos).</div><div class="row wrap" style="margin-top:8px"><button class="s" data-a="backup">Exportar respaldo</button><label class="s" style="margin:0"><input id="imp" type="file" accept=".json,application/json" class="hidden"><span class="tag" style="padding:9px 12px;font-size:14px">Importar respaldo</span></label></div></div>
  <div class="card"><h3>Importar Withings</h3><div class="sub">Archivo <code>weight.csv</code> del export de Withings (Health Mate → Descargar mis datos). Ignora duplicados.</div><label style="margin-top:8px"><input id="wcsv" type="file" accept=".csv,text/csv" class="hidden"><span class="tag" style="padding:9px 12px;font-size:14px">Elegir weight.csv</span></label></div>
  <h2>Pesos (${S.weights.length})</h2><div class="card"><table><tr><th>Fecha</th><th class="r">kg</th><th class="r">% grasa</th><th></th></tr>${ws.map(w => `<tr><td>${dLabel(w.date)} <small class="m">${w.date.slice(0, 4)}</small></td><td class="r num">${w.kg}</td><td class="r num">${w.fatPct ?? ''}</td><td class="r"><button class="s del" data-a="delw" data-w="${w.id}">✕</button></td></tr>`).join('')}</table></div>`;
}

// ---------- importar plan ----------
function planPrompt() {
  const foods = Object.entries(S.foods).map(([id, f]) => `${id}: ${f.name} (${f.per100.kcal} kcal/100 g${f.unitG ? `, 1 ${f.unitName} = ${f.unitG} g` : ''})`).join('\n');
  return `Sos un asistente que convierte planes nutricionales al formato de mi app NutriciOS.
Te paso mi plan (adjunto o pegado abajo). Devolveme SOLO un bloque JSON válido, sin texto antes ni después, con este esquema:

{
  "foods": [ { "id": "snake_case_unico", "name": "Nombre", "per100": { "kcal": 0, "p": 0, "c": 0, "f": 0 }, "unitG": 50, "unitName": "u" } ],
  "meals": [ { "name": "Desayuno", "time": "08:00", "items": [ { "food": "id", "qty": 2, "unit": "u", "role": "fixed" } ] } ]
}

Reglas:
- Usá estos alimentos existentes por su id cuando coincidan:
${foods}
- Solo agregá a "foods" los alimentos que NO estén en esa lista. Valores por 100 g (crudo o cocido según cómo se pese en el plan; aclaralo en el nombre). "unitG"/"unitName" solo si se cuenta por unidades (huevo, rebanada, scoop).
- "unit": "g" para gramos, "u" para unidades (requiere unitG en el alimento).
- "role": "carb" para la fuente principal de carbohidratos ajustable de la comida (arroz, avena, pasta, papa), "nego" para huevos o whey, "fixed" para el resto (proteína animal siempre "fixed").
- "time" en formato HH:MM, si el plan lo indica; si no, estimalo.
- Respetá las cantidades del plan; si da rangos, usá el punto medio.
- Al final del JSON no agregues comentarios.

Mi plan:
`;
}
function parsePlan(txt) {
  const m = txt.match(/\{[\s\S]*\}/); if (!m) throw new Error('No encontré JSON');
  const j = JSON.parse(m[0]); if (!Array.isArray(j.meals) || !j.meals.length) throw new Error('Falta "meals"');
  const foods = { ...S.foods }, newFoods = [];
  for (const f of j.foods || []) { if (!f.id || !f.per100 || foods[f.id]) continue; const food = { name: String(f.name || f.id), per100: { kcal: +f.per100.kcal || 0, p: +f.per100.p || 0, c: +f.per100.c || 0, f: +f.per100.f || 0 }, src: 'plan importado' }; if (f.unitG > 0) { food.unitG = +f.unitG; food.unitName = f.unitName || 'u'; } foods[f.id] = food; newFoods.push([f.id, food]); }
  const used = {};
  const meals = j.meals.map((m, i) => { let id = String(m.name || 'comida').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'comida' + i; if (/post/.test(id)) id = 'post'; while (used[id]) id += '_'; used[id] = 1;
    const items = (m.items || []).map(it => { const fid = it.food || it.foodId; if (!foods[fid]) throw new Error(`Alimento desconocido: ${fid}`); const unit = it.unit === 'u' && foods[fid].unitG ? 'u' : 'g'; const qty = +it.qty || 0; const role = ['carb', 'nego'].includes(it.role) ? it.role : 'fixed';
      const o = { foodId: fid, qty, unit, role }; if (role === 'carb') Object.assign(o, { min: E.round(qty * 0.5 / 5) * 5, max: E.round(qty * 2 / 5) * 5, step: 5 }); if (role === 'nego') Object.assign(o, unit === 'u' ? { min: Math.max(0, qty - 2), max: qty + 2, step: 1 } : { min: E.round(qty * 0.5), max: E.round(qty * 1.5), step: 5 }); return o; });
    const out = { id, name: String(m.name || 'Comida ' + (i + 1)), items }; if (/^\d{1,2}:\d{2}$/.test(m.time || '')) out.time = m.time.padStart(5, '0'); return out; });
  return { foods, newFoods, meals };
}
function planPreviewHtml(T) {
  const P = UI.planImport, cur = E.versionAt(S, T).meals;
  const a = E.mealsTotal(S.foods, cur), b = E.mealsTotal(P.foods, P.meals);
  const line = (l, x, y) => `<tr><td>${l}</td><td class="r num">${r0(x)}</td><td class="r num">${r0(y)}</td><td class="r num" style="color:${y - x >= 0 ? 'var(--acc)' : 'var(--warn)'}">${y - x >= 0 ? '+' : ''}${r0(y - x)}</td></tr>`;
  return `<h2>Antes → después</h2><table><tr><th></th><th class="r">Actual</th><th class="r">Importado</th><th class="r">Δ</th></tr>${line('kcal', a.kcal, b.kcal)}${line('Prot g', a.p, b.p)}${line('Carb g', a.c, b.c)}${line('Grasa g', a.f, b.f)}</table>
    ${P.meals.map(m => `<div style="margin-top:8px"><b>${esc(m.name)}</b> <small class="m">${m.time || ''} · ${r0(E.sumItems(P.foods, m.items).kcal)} kcal</small><div class="sub">${m.items.map(it => `${qtyLabel(it)} ${esc(P.foods[it.foodId].name.split(',')[0].toLowerCase())}${it.role !== 'fixed' ? ` <small>(${it.role})</small>` : ''}`).join(' · ')}</div></div>`).join('')}
    ${P.newFoods.length ? `<div class="sub" style="margin-top:8px">Alimentos nuevos: ${P.newFoods.map(([, f]) => esc(f.name)).join(', ')}</div>` : ''}
    <div class="row" style="margin-top:10px"><button class="p s" data-a="planApply">Aplicar como nueva versión</button><button class="s" data-a="planCancel">Descartar</button></div>
    <div class="sub" style="margin-top:6px">Empieza hoy si no marcaste nada; si no, mañana. Podés volver atrás desde Plan → versiones.</div>`;
}

// ---------- AJUSTES ----------
// ---------- tema claro / oscuro (1.6.1) ----------
function applyTheme() {
  const m = S?.settings?.theme || 'auto', h = new Date().getHours();
  const t = m === 'horario' ? (h >= 8 && h < 20 ? 'light' : 'dark') : m;
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#1A1A1A' : '#F5F3EE');
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S) applyTheme(); }); } catch {}
setInterval(() => { if (S && S.settings.theme === 'horario') applyTheme(); }, 60000);
function vAjustes(T) {
  const P = S.settings.params;
  const f = (k, l, step = 1) => `<div class="it row sp" style="margin:6px 0"><span>${l}</span><input style="width:110px" type="number" step="${step}" data-par="${k}" value="${P[k]}"></div>`;
  return `<h1>Ajustes</h1>
  <div class="card"><div class="row sp"><div><h3>Versión ${APP_VERSION}</h3><div class="sub">${UPD.latest ? (UPD.latest === APP_VERSION ? 'Al día' : 'Disponible: ' + esc(UPD.latest)) : 'Sin comprobar'}</div></div><div class="row"><button class="s" data-a="checkupd">${UPD.checking ? 'Comprobando…' : 'Buscar'}</button><button class="p s" data-a="update">Actualizar</button></div></div><div class="sub" style="margin-top:6px">Actualizar recarga la app desde GitHub. Tus datos no se tocan.</div></div>
  <div class="card"><h3>Apariencia</h3><div class="sub">Automático sigue al iPhone (si en Ajustes del iPhone → Pantalla elegís "Automático", es claro de día y oscuro de noche).</div>
    <div class="chips" style="margin-top:8px">${[['auto', 'Automático (iPhone)'], ['horario', 'Por horario (8–20 h claro)'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => `<button data-a="theme" data-v="${k}" class="${(S.settings.theme || 'auto') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <div class="card hi"><h3>Objetivo</h3><div class="sub">Lo que se muestra arriba en Hoy, con la cuenta regresiva.</div>
    <label>Nombre del objetivo</label><input id="gname" value="${esc(S.settings.goalName || 'Verano en Paraguay')}">
    <div class="row"><div class="grow"><label>Fecha objetivo</label><input id="gdate" type="date" value="${S.settings.goalDate || S.settings.endDate || ''}"></div><div class="grow"><label>o días desde hoy</label><input id="gdays" type="number" inputmode="numeric" placeholder="ej. 70"></div></div>
    <button class="p s" style="margin-top:8px" data-a="saveGoal">Guardar objetivo</button><div class="sub" style="margin-top:6px">Cambia solo la cuenta regresiva. Las fases del plan se ajustan en Plan.</div></div>
  <div class="card"><h3>Recordatorio diario (Atajos de iOS)</h3><div class="sub">Atajos → Automatización → Nueva → Hora del día: 22:00, diariamente, ejecutar inmediatamente → Acción "Abrir URL" → <code>${esc(location.href.split('#')[0])}</code>. Al abrir, la app te pregunta por el día.</div></div>
  <div class="card"><h3>Parámetros del motor</h3>
  ${f('stepCap', 'Paso semanal máx. (kcal)')}${f('stepCapHyst', 'Paso con histéresis (kcal)')}${f('deadband', 'Banda muerta (kcal)')}${f('carryCap', 'Tope arrastre/día (kcal)')}${f('kcalFloor', 'Piso calórico (kcal)')}${f('calibrationWeeksMin', 'Semanas de calibración')}${f('gBase', 'Velocidad de aprendizaje', 0.05)}
  <div class="it row sp" style="margin:6px 0"><span>Superávit volumen limpio</span><input style="width:110px" type="number" data-dev="volumen" value="${P.phaseDev.volumen}"></div>
  <div class="it row sp" style="margin:6px 0"><span>Superávit volumen agresivo</span><input style="width:110px" type="number" data-dev="volumen_agresivo" value="${P.phaseDev.volumen_agresivo}"></div>
  <div class="it row sp" style="margin:6px 0"><span>Límite de salida (puntos grasa)</span><input style="width:110px" type="number" step="0.5" id="exitp" value="${S.settings.exitFatPoints}"></div>
  <button class="p s" style="margin-top:8px" data-a="savePar">Guardar</button></div>
  <div class="card hi"><h3>+ Nuevo alimento</h3><div class="sub">Valores de la etiqueta. Elegí si son por 100 g o por porción.</div>
    <div class="row" style="margin-top:8px"><button class="s" data-a="scanStart">📷 Escanear código</button><input id="nf-code" type="text" inputmode="numeric" placeholder="o escribí el código" class="grow"><button class="s" data-a="scanLookup">Buscar</button></div>
    <div id="nf-offmsg" class="sub" style="margin-top:6px"></div>
    <label>Nombre</label><input id="nf-name" placeholder="Ej.: Crema de cacahuete en polvo">
    <div class="row"><div class="grow"><label>Los valores son</label><select id="nf-base"><option value="100">por 100 g</option><option value="portion">por porción</option></select></div><div class="grow"><label>Porción (g)</label><input id="nf-pg" type="text" inputmode="decimal" placeholder="ej. 12"></div></div>
    <div class="row">${['kcal', 'p', 'c', 'f'].map(k => `<div class="grow"><label>${{ kcal: 'kcal', p: 'Prot g', c: 'Carb g', f: 'Grasa g' }[k]}</label><input id="nf-${k}" type="text" inputmode="decimal" step="0.1"></div>`).join('')}</div>
    <label>Nombre de la porción (opcional)</label><input id="nf-un" placeholder="cda, scoop, rebanada…">
    <label>Tipo</label><select id="nf-type"><option value="auto">Automático (proteína si tiene ≥15 g de proteína/100 g y pocos carbos)</option><option value="prot">Proteína (carne, pescado…): aparece en las opciones de almuerzo y cena</option><option value="no">Otro</option></select>
    <button class="p s" style="margin-top:10px" data-a="newFood">Guardar alimento</button></div>
  <div class="card"><h3>Alimentos</h3><div class="sub">Valores por 100 g. Editá con los de tus etiquetas.</div>${Object.entries(S.foods).map(([id, fd]) => `<details style="margin:8px 0"><summary>${esc(fd.name)} <small class="m">${fd.per100.kcal} kcal${fd.unitG ? ` · ${fd.unitName} = ${fd.unitG} g` : ''}</small></summary>
    <div class="row">${['kcal', 'p', 'c', 'f'].map(k => `<div class="grow"><label>${k.toUpperCase()}</label><input type="text" inputmode="decimal" data-food="${id}" data-k="${k}" value="${fd.per100[k]}"></div>`).join('')}${fd.unitG ? `<div class="grow"><label>g/${esc(fd.unitName)}</label><input type="number" data-food="${id}" data-k="unitG" value="${fd.unitG}"></div>` : ''}</div>
    <button class="s" style="margin-top:6px" data-a="saveFood" data-food="${id}">Guardar</button></details>`).join('')}</div>
  <div class="card"><h3>Peligro</h3><button class="s del" data-a="wipe">Borrar todos los datos</button></div>
  <div class="sub" style="text-align:center;margin:16px 0">NutriciOS ${APP_VERSION} · motor ${E.CALC_VERSION} · ${EVENTS.length} eventos</div>`;
}

// ---------- acciones ----------
document.addEventListener('click', async e => {
  const nb = e.target.closest('nav button'); if (nb) { UI.tab = nb.dataset.tab; UI.proposal = null; render(); scrollTo(0, 0); return; }
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, T = todayStr(), d = UI.day;
  const dv = () => E.dayView(S, d, T);
  switch (a) {
    case 'day': { const n = E.addDays(d, +el.dataset.d); if (n <= T) { UI.day = n; UI.draft = {}; render(); } break; }
    case 'gotoday': UI.day = el.dataset.d; UI.draft = {}; render(); break;
    case 'close': {
      const cd = el.dataset.d, ans = el.dataset.v;
      if (el.dataset.manual) { const v = E.dayView(S, cd, T); const list = v.meals.filter(m => ['pending', 'assumed'].includes(m.status)).map(m => ['MEAL_SET', { date: cd, mealId: m.id, status: 'skipped' }]); list.push(['DAY_CLOSE', { date: cd, answer: 'with_changes' }]); await emitMany(list); }
      else await emit('DAY_CLOSE', { date: cd, answer: ans });
      if (el.dataset.manual) closeSummary(cd); else burst(); break; }
    case 'closesum': document.getElementById('closesum')?.remove(); break;
    case 'closebk': document.getElementById('closesum')?.remove(); backup(); break;
    case 'reopen': await emit('DAY_CLOSE', { date: d, answer: null }); break;
    case 'addw': { const kg = parseKg($('#wkg').value); if (kg > 30 && kg < 250) { await emit('WEIGHT', { id: uid(), date: el.dataset.d, kg }); toast(`Peso guardado: ${kg} kg`); } else toast('Peso no válido');  break; }
    case 'toggle': {
      const m = dv().meals.find(x => x.id === el.dataset.m);
      // Con Modificar abierto, el check guarda lo que está en el panel (antes desmarcaba y borraba los cambios).
      if (UI.open[d + m.id]) { el.closest('.card')?.querySelector(`[data-a="saveMeal"][data-m="${m.id}"]`)?.click(); break; }
      if (['confirmed', 'edited', 'replaced'].includes(m.status) && m.touched) { await emit('MEAL_RESET', { date: d, mealId: m.id }); if (m.status !== 'confirmed') toast('Desmarcada: se quitaron los cambios de esta comida'); }
      else await emit('MEAL_SET', { date: d, mealId: m.id, status: 'confirmed' });
      break; }
    case 'addItem': { const mid = el.dataset.m; const fid = $('#addf-' + mid).value, q = parseFloat(($('#addq-' + mid).value || '').replace(',', '.'));
      const fu = foodUnit(fid), isU = fu !== 'g';
      if (!(q > 0)) { toast(isU ? `Indicá cuántos (${fu})` : 'Indicá los gramos'); break; }
      const m = dv().meals.find(x => x.id === mid);
      // Se parte de lo que hay en el panel (cantidades, quitados y cambios sin guardar), no de lo último guardado:
      // antes, al añadir, reaparecía lo que habías quitado y se perdían las cantidades tocadas.
      const cur = panelItems(el.closest('.card'), m);
      const items = cur.filter((it, i) => it.qty > 0 || m.actualItems[i].qty === 0);   // quitados fuera; opciones en 0 del plan se conservan
      const zero = items.find(i => i.foodId === fid && i.qty === 0);   // opción en 0 del plan (p. ej. natilla): se completa en vez de duplicar
      if (zero) zero.qty = q; else items.push({ foodId: fid, qty: q, unit: isU ? 'u' : 'g', role: 'extra' });
      const changedFood = m.status === 'replaced' || cur.some((it, i) => it.foodId !== m.actualItems[i].foodId);
      const k = d + mid; dropDraft(k);
      await emit('MEAL_SET', { date: d, mealId: mid, status: changedFood ? 'replaced' : 'edited', items }); UI.open[k] = true; render(); UI.skipCap = null; toast('Añadido'); break; }
    case 'applyhint': { const card = el.closest('[data-meal]'), m = card && dv().meals.find(x => x.id === card.dataset.meal); if (!m) break;
      const items = panelItems(card, m), h = E.lastMealCarbHint(S, d, T, { asPending: m.id, items: items.filter(it => it.qty > 0) }); if (!h || !h.adds) break;
      h.items.forEach(x => { const i = items.findIndex(it => it.foodId === x.foodId), inp = i >= 0 && card.querySelector(`[data-f="qty"][data-i="${i}"]`); if (inp) inp.value = E.round((items[i].qty || 0) + x.dq, 2); });
      liveHint(card); break; }
    case 'stp': { const inp = el.closest('.it').querySelector('input'); inp.value = Math.max(0, E.round((parseFloat(String(inp.value).replace(',', '.')) || 0) + parseFloat(el.dataset.s), 2)); syncSauceRow(el.closest('[data-meal]'), inp); { const card = el.closest('[data-meal]'); if (card?.dataset.meal === 'pre') { const m = dv().meals.find(x => x.id === 'pre');
        const fidAt = k => { const r = card.querySelector(`.swipe[data-i="${k}"]`); const s2 = r?.querySelector('[data-f="food"]'); return s2 ? s2.value : m.actualItems[k]?.foodId; };
        const live = k => { const r = card.querySelector(`.swipe[data-i="${k}"]`); return r && !r.classList.contains('gone'); };
        const idx = m.actualItems.map((_, k) => k);
        if (fidAt(+el.dataset.i) === 'huevo' && !idx.some(k => fidAt(k) === 'caseina' && live(k))) {
          const n = parseFloat(String(inp.value).replace(',', '.')) || 0; const plOat = (m.planned.find(x => x.foodId === 'avena') || { qty: 80 }).qty;
          const k = idx.find(k => fidAt(k) === 'avena' && live(k)); const q = k != null && card.querySelector(`.swipe[data-i="${k}"] [data-f="qty"]`); if (q) q.value = Math.min(plOat, E.PANCAKE.oatPerEgg * n); } } }
      liveHint(el.closest('[data-meal]')); break; }
    case 'openm': { const k = d + el.dataset.m; UI.open[k] = !UI.open[k]; if (!UI.open[k]) dropDraft(k); render(); UI.skipCap = null; break; }
    case 'saveMeal': {
      const m = dv().meals.find(x => x.id === el.dataset.m); const card = el.closest('.card');
      const items = m.actualItems.map((it, i) => ({ ...it }));
      card.querySelectorAll('[data-f]').forEach(inp => { const i = +inp.dataset.i; if (inp.dataset.f === 'qty') items[i].qty = parseFloat(inp.value.replace(',', '.')) || 0; else items[i].foodId = inp.value; });
      card.querySelectorAll('.swipe.gone').forEach(r => { items[+r.dataset.i].qty = 0; });
      const changedFood = m.status === 'replaced' || items.some((it, i) => it.foodId !== m.actualItems[i].foodId);
      const kept = items.filter(it => it.qty > 0);
      dropDraft(d + m.id);
      if (!kept.length) { UI.open[d + m.id] = false; await emit('MEAL_SET', { date: d, mealId: m.id, status: 'skipped' }); toast('Sin ingredientes: marcada como no comida'); break; }
      items.length = 0; items.push(...kept);
      UI.open[d + m.id] = false;
      if (m.id === 'pre' && m.planned.some(i => i.foodId === 'caseina' && i.qty > 0) && !items.some(i => i.foodId === 'caseina')) {
        const eggs = items.find(i => i.foodId === 'huevo')?.qty || null;
        const pi = E.pancakeItems(S.foods, m.planned, items, eggs); UI.skipCap = null; toast(await savePancake(d, todayStr(), pi)); break; }
      await emit('MEAL_SET', { date: d, mealId: m.id, status: changedFood ? 'replaced' : 'edited', items }); UI.skipCap = null; toast('Guardado'); break; }
    case 'pancake': { const m = dv().meals.find(x => x.id === 'pre'); const pi = E.pancakeItems(S.foods, m.planned, m.planned); dropDraft(d + 'pre'); UI.open[d + 'pre'] = true; toast(await savePancake(d, T, pi)); break; }
    case 'skipMeal': UI.open[d + el.dataset.m] = false; dropDraft(d + el.dataset.m); await emit('MEAL_SET', { date: d, mealId: el.dataset.m, status: 'skipped' }); UI.skipCap = null; break;
    case 'repeatMeal': { const its = yesterdayItems(d, el.dataset.m, T); if (!its) break; UI.open[d + el.dataset.m] = false; dropDraft(d + el.dataset.m);
      await emit('MEAL_SET', { date: d, mealId: el.dataset.m, status: 'edited', items: JSON.parse(JSON.stringify(its)) }); UI.skipCap = null; toast('Copiada de ayer'); break; }
    case 'resetMeal': UI.open[d + el.dataset.m] = false; dropDraft(d + el.dataset.m); await emit('MEAL_RESET', { date: d, mealId: el.dataset.m }); UI.skipCap = null; break;
    case 'acceptRedist': { const s = E.redistributionSuggestion(S, d, T); await emitMany(s.sameDay.map(c => ['OVERRIDE', { date: d, mealId: c.mealId, foodId: c.foodId, qty: c.qty, kcal: c.kcal, fromBank: false }])); toast('Redistribución aplicada'); break; }
    case 'acceptBank': { const s = E.redistributionSuggestion(S, d, T); await emitMany(({ pb: s.bankPb, egg: s.bankEgg }[el.dataset.o] || s.bankChanges).map(c => ['OVERRIDE', { date: d, mealId: c.mealId, foodId: c.foodId, qty: c.qty, kcal: c.kcal, fromBank: true }])); toast('Saldo aplicado'); break; }
    case 'ignore': el.closest('.card').remove(); break;
    case 'quick': await emit('EXTRA', { date: d, id: uid(), name: `Extra rápido +${el.dataset.k}`, kcal: +el.dataset.k, p: +el.dataset.k * 0.15 / 4, c: +el.dataset.k * 0.45 / 4, f: +el.dataset.k * 0.4 / 9, estimated: true }); break;
    case 'restopen': REST.open = !REST.open; render(); break;
    case 'restcalc': restCompute(dv()); render(); break;
    case 'restapply': { const o = REST.out; const op = o?.opts[+el.dataset.i]; if (!op) break; const items = [...o.keepers];
      if (o.pId && o.pq > 0) items.unshift({ foodId: o.pId, qty: o.pq, unit: 'g', role: 'fixed' });
      if (o.cId && op.carbG > 0) items.splice(1, 0, { foodId: o.cId, qty: op.carbG, unit: 'g', role: 'fixed' });
      if (o.fId && op.fillerG > 0) items.splice(2, 0, { foodId: o.fId, qty: op.fillerG, unit: 'g', role: 'fixed' });
      dropDraft(d + o.mealId); UI.open[d + o.mealId] = false; await emit('MEAL_SET', { date: d, mealId: o.mealId, status: 'replaced', items }); REST.out = null; REST.open = false; render(); toast('Comida guardada con esos gramos'); break; }
    case 'custom': $('#customx').classList.toggle('hidden'); break;
    case 'addx': { const k0 = +($('#xk').value || '').replace(',', '.'); if (!(k0 > 0)) { toast('Indicá las kcal'); break; }
      const num = id => +(($('#' + id)?.value || '').replace(',', '.')) || 0, al = num('xa'), k = k0 + 7 * al, lo = num('xlo'), hi = num('xhi'), est = !!$('#xe')?.checked;
      const pl = { date: d, id: uid(), name: $('#xn').value || 'Comida', kcal: k, p: num('xp'), c: num('xc'), f: num('xf') };
      if (est) pl.estimated = true; if (al > 0) pl.alc = al; if (lo > 0 && hi >= lo) { pl.lo = lo + 7 * al; pl.hi = hi + 7 * al; }
      if ($('#xs')?.checked) { const nm = pl.name, list = (S.settings.savedExtras || []).filter(x => x.n !== nm); list.unshift({ n: nm, k: k0, p: pl.p, c: pl.c, f: pl.f, a: al, lo, hi }); await emit('SETTINGS', { savedExtras: list.slice(0, 20) }); }
      $('#customx')?.classList.add('hidden'); await emit('EXTRA', pl); break; }
    case 'xuse': { const x = (S.settings.savedExtras || [])[+el.dataset.i]; if (!x) break; const set = (id, v) => { const n = $('#' + id); if (n) n.value = v || ''; };
      set('xn', x.n); set('xk', x.k); set('xp', x.p); set('xc', x.c); set('xf', x.f); set('xa', x.a); set('xlo', x.lo); set('xhi', x.hi); break; }
    case 'xdel': { const i = +el.dataset.i; await emit('SETTINGS', { savedExtras: (S.settings.savedExtras || []).filter((_, j) => j !== i) }); break; }
    case 'delx': await emit('EXTRA_DEL', { date: d, id: el.dataset.x }); break;
    case 'ctx': el.classList.toggle('on'); break;
    // 1.6.50: recalcular la recomendación después de importar pesos (Withings / Apple Salud)
    case 'refreshadj': { const before = recProp(T).deltaKcal; await reloadFromDB(); UI.proposal = null; render(); const after = recProp(T);
      toast(`Recalculado · último pesaje ${S.weights.length ? dLabel(S.weights.map(w => w.date).sort().at(-1)) : '—'} · ${after.deltaKcal === before ? 'sin cambios' : (after.deltaKcal > 0 ? '+' : '') + after.deltaKcal + ' kcal'}`); break; }
    case 'recalc': { let p = recProp(T); if (!p.hist.calibrable) { const p7 = E.rollingProposal(S, T, 7); if (p7.hist.calibrable) { p7.why.unshift('Todavía no hay 14 días completos: se usaron los últimos 7.'); p = p7; } } UI.proposal = p; render(); break; }
    case 'calc': {
      const ws = el.dataset.w; const list = [];
      document.querySelectorAll('[data-wd]').forEach(inp => { const kg = parseKg(inp.value); const day = inp.dataset.wd; const ex = S.weights.find(w => w.date === day);
        if (kg > 30 && kg < 250 && (!ex || ex.kg !== kg)) list.push(['WEIGHT', { id: ex ? ex.id : uid(), date: day, kg, fatPct: ex?.fatPct ?? null }]); });
      const fatp = parseFloat(($('#fatp').value || '').replace(',', '.')); if (fatp > 3 && fatp < 60) { const last = E.addDays(ws, 6); const ex = S.weights.filter(w => w.date <= last).at(-1); if (ex) list.push(['WEIGHT', { ...ex, fatPct: fatp }]); }
      list.push(['REVIEW', { weekStart: ws, strength: +$('#sf').value || 0, swim: +$('#sn').value || 0, context: [...document.querySelectorAll('#ctx .on')].map(b => b.dataset.c), note: $('#note').value, fatPct: fatp || null }]);
      await emitMany(list); UI.proposal = E.weeklyProposal(S, ws, T); render(); break; }
    case 'approve': {
      const p = UI.proposal || recProp(T);
      const today = E.dayView(S, T, T); const eff = today.meals.some(m => m.touched) || today.close ? E.addDays(T, 1) : T;
      const list = [['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: eff, meals: p.meals, reason: `${p.rolling ? `Recálculo ${p.rolling} días` : `Revisión semana ${dLabel(p.weekStart)}`}: ${p.deltaKcal >= 0 ? '+' : ''}${p.deltaKcal} kcal`, proposalId: p.id, deltaKcal: p.deltaKcal, calcVersion: p.calcVersion }], ['DECISION', { proposalId: p.id, decision: 'approved' }]];
      if (p.phaseChange) list.push(['SETTINGS', { phases: [...S.settings.phases, { from: eff, phase: p.phaseChange }] }]);
      await emitMany(list); toast('Aprobada · vigente desde ' + dLabel(eff)); backup(); break; }
    case 'reject': { const p = UI.proposal || recProp(T); await emit('DECISION', { proposalId: p.id, decision: 'rejected' }); UI.proposal = null; toast('Se mantiene el plan'); break; }
    case 'editPlan': UI.editPlan = JSON.parse(JSON.stringify(E.versionAt(S, T).meals)); render(); break;
    case 'cancelPlan': UI.editPlan = null; render(); break;
    case 'savePlan': {
      document.querySelectorAll('[data-pm]').forEach(inp => { const m = UI.editPlan.find(x => x.id === inp.dataset.pm); m.items[+inp.dataset.pi].qty = parseFloat(inp.value.replace(',', '.')) || 0; });
      const today = E.dayView(S, T, T); const eff = today.meals.some(m => m.touched) || today.close ? E.addDays(T, 1) : T;
      const meals = UI.editPlan; UI.editPlan = null;
      await emit('VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: eff, meals, reason: 'Edición manual' }); toast('Nueva versión desde ' + dLabel(eff)); break; }
    case 'rollback': { const old = S.versions.find(x => x.id === el.dataset.v); const today = E.dayView(S, T, T); const eff = today.meals.some(m => m.touched) || today.close ? E.addDays(T, 1) : T;
      await emit('VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: eff, meals: old.meals, reason: `Vuelta a ${old.id}`, restores: old.id }); break; }
    case 'savePhases': case 'addPhase': {
      const n = S.settings.phases.length; const rows = [];
      for (let i = 0; i < n; i++) rows.push({ phase: document.querySelector(`[data-phk="${i}"]`).value, from: document.querySelector(`[data-phf="${i}"]`).value, to: document.querySelector(`[data-pht="${i}"]`).value });
      for (let i = 1; i < n; i++) if (rows[i - 1].to) rows[i].from = E.addDays(rows[i - 1].to, 1);
      let endDate = rows[n - 1].to;
      if (a === 'addPhase') { const from = E.addDays(endDate, 1); rows.push({ phase: 'mantenimiento', from }); endDate = E.addDays(from, 13); }
      const phases = rows.map(r => ({ from: r.from, phase: r.phase })).filter((r, i, arr) => i === 0 || r.from > arr[i - 1].from);
      await emit('SETTINGS', { phases, endDate }); toast('Fases guardadas'); break; }
    case 'delPhase': { const i = +el.dataset.i; const phases = S.settings.phases.filter((_, j) => j !== i); await emit('SETTINGS', { phases }); break; }
    case 'setPhase': { const from = $('#phd').value, ph = $('#php').value; if (from) { const phases = S.settings.phases.filter(p => p.from < from).concat([{ from, phase: ph }]); await emit('SETTINGS', { phases }); } break; }
    case 'savePar': { const params = JSON.parse(JSON.stringify(S.settings.params));
      document.querySelectorAll('[data-par]').forEach(i => params[i.dataset.par] = parseFloat(i.value));
      document.querySelectorAll('[data-dev]').forEach(i => params.phaseDev[i.dataset.dev] = parseFloat(i.value));
      await emit('SETTINGS', { params, exitFatPoints: parseFloat($('#exitp').value) }); toast('Guardado'); break; }
    case 'newFood': {
      const name = $('#nf-name').value.trim(); const v = k => parseFloat(($('#nf-' + k).value || '').replace(',', '.'));
      const pg = v('pg'), byPortion = $('#nf-base').value === 'portion';
      if (!name || !(v('kcal') >= 0) || (byPortion && !(pg > 0))) { toast('Completá nombre, kcal y la porción'); break; }
      const k = byPortion ? 100 / pg : 1; const per100 = { kcal: E.round(v('kcal') * k, 1), p: E.round((v('p') || 0) * k, 1), c: E.round((v('c') || 0) * k, 1), f: E.round((v('f') || 0) * k, 1) };
      const id = 'u_' + name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').slice(0, 30) + '_' + Date.now().toString(36).slice(-4);
      const food = { name, per100, src: ($('#nf-name').dataset.src || 'usuario') + ' ' + T }; if (pg > 0) { food.unitG = pg; food.unitName = $('#nf-un').value.trim() || 'porción'; }
      const ty = ($('#nf-type') || {}).value || 'auto';
      if (ty === 'prot' || (ty === 'auto' && per100.p >= 15 && per100.c <= 5 && per100.kcal <= 300)) food.prot = true;
      await emit('FOOD', { id, food }); $('#nf-name').dataset.src = ''; toast('Alimento guardado'); break; }
    case 'scanStart': scanStart(); break;
    case 'scanStop': scanStop(); break;
    case 'scanLookup': offLookup(($('#nf-code').value || '').replace(/\D/g, '')); break;
    case 'saveFood': { const id = el.dataset.food; const fd = JSON.parse(JSON.stringify(S.foods[id]));
      document.querySelectorAll(`[data-food="${id}"][data-k]`).forEach(i => { const v = parseFloat(String(i.value).replace(',', '.')); if (i.dataset.k === 'unitG') fd.unitG = v; else fd.per100[i.dataset.k] = v; });
      fd.src = 'editado ' + T; await emit('FOOD', { id, food: fd }); toast('Alimento actualizado'); break; }
    case 'delw': await emit('WEIGHT', { id: el.dataset.w, deleted: true }); break;
    case 'ai': { const x = E.exportForAI(S, T); download(`nutricios-ia-${T}.txt`, x.text); break; }
    case 'aicopy': { const x = E.exportForAI(S, T); try { await navigator.clipboard.writeText(x.text); toast('Copiado: pegalo en Claude'); } catch { download(`nutricios-ia-${T}.txt`, x.text); } break; }
    case 'planPrompt': { const t = planPrompt(); try { await navigator.clipboard.writeText(t); toast('Prompt copiado: pegalo en ChatGPT'); } catch { download('nutricios-prompt-plan.txt', t); } break; }
    case 'planPreview': { UI.planJson = $('#planjson').value; try { UI.planImport = parsePlan(UI.planJson); } catch (err) { UI.planImport = null; toast('JSON no válido: ' + err.message); } render(); break; }
    case 'planCancel': UI.planImport = null; UI.planJson = ''; render(); break;
    case 'planApply': { const P = UI.planImport; if (!P) break; const today = E.dayView(S, T, T); const eff = today.meals.some(m => m.touched) || today.close ? E.addDays(T, 1) : T;
      const list = P.newFoods.map(([id, food]) => ['FOOD', { id, food }]); list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: eff, meals: P.meals, reason: 'Plan importado' }]);
      UI.planImport = null; UI.planJson = ''; await emitMany(list); toast('Plan importado · desde ' + dLabel(eff)); backup(); break; }
    case 'pastew': { // 1.6.11: pesajes copiados por el Atajo (Apple Salud → portapapeles); una o varias líneas
      let txt = ''; try { txt = await navigator.clipboard.readText(); } catch { toast('iOS no dejó leer el portapapeles. Tocá "Pegar" cuando lo pida.'); break; }
      const num = (s, re) => { const m = s.match(re); return m ? parseFloat(m[1].replace(',', '.')) : NaN; };
      const W = {}, F = {};
      for (const ln of txt.split(/[\n;]+/)) {
        const dm = ln.match(/d\s*=\s*(\d{4}-\d{2}-\d{2})/i), date = dm ? dm[1] : (el.dataset.d || T);
        const kg = num(ln, /w\s*=\s*([\d.,]+)/i); let fat = num(ln, /f\s*=\s*([\d.,]+)/i);
        if (kg > 30 && kg < 300 && !(date in W)) W[date] = kg;
        if (fat > 0 && fat <= 1) fat *= 100; if (fat > 2 && fat < 60 && !(date in F)) F[date] = fat;
      }
      const list = [];
      for (const [date, kg] of Object.entries(W).sort()) {
        if (S.weights.some(w => !w.deleted && w.date === date && Math.abs(w.kg - kg) < 0.05)) continue;
        list.push(['WEIGHT', { id: uid(), date, kg: E.round(kg, 2), fatPct: F[date] == null ? null : E.round(F[date], 1), source: 'apple_health_atajo' }]);
      }
      if (!Object.keys(W).length) { toast('No encontré pesos en el portapapeles. Corré primero el Atajo.'); break; }
      if (!list.length) { toast('Todos esos pesajes ya estaban cargados'); break; }
      await emitMany(list); toast(`Cargados ${list.length} pesaje${list.length > 1 ? 's' : ''} de Apple Salud`); break; }
    case 'theme': await emit('SETTINGS', { theme: el.dataset.v }); toast('Apariencia guardada'); break;
    case 'saveGoal': { const n = +$('#gdays').value; const goalDate = n > 0 ? E.addDays(T, n) : $('#gdate').value; const goalName = $('#gname').value.trim() || 'Verano en Paraguay';
      if (!goalDate) { toast('Indicá fecha o días'); break; } await emit('SETTINGS', { goalName, goalDate }); toast(`Objetivo: ${E.diffDays(goalDate, T)} días`); break; }
    case 'backup': backup(); break;
    case 'update': applyUpdate(); break;
    case 'updclose': document.getElementById('updscreen')?.remove(); break;
    case 'updretry': document.getElementById('updscreen')?.remove(); applyUpdate(); break;
    case 'updlater': UPD.dismissed = UPD.latest; document.getElementById('updmodal')?.remove(); break;
    case 'checkupd': checkUpdate(true); break;
    case 'wipe': if (confirmWipe()) { await clearAll(); EVENTS = []; S = E.emptyState(); await boot(); } break;
  }
});
let wipeArmed = 0;
function confirmWipe() { if (Date.now() - wipeArmed < 4000) return true; wipeArmed = Date.now(); toast('Tocá otra vez para borrar todo (tenés respaldo?)'); return false; }
function backup() { download(`nutricios-respaldo-${todayStr()}.json`, JSON.stringify({ app: 'nutricios', schema: 1, calc: E.CALC_VERSION, exported: new Date().toISOString(), events: EVENTS }), 'application/json'); }

document.addEventListener('change', async e => {
  // 1.5.49: al cambiar alimento en Modificar, ajustar gramos para mantener carbos (carbos) o proteína (proteínas)
  if (e.target.matches('select[data-f="food"]')) {
    const row = e.target.closest('.swipe') || e.target.closest('.it'), q = row && row.querySelector('[data-f="qty"]');
    const from = S.foods[e.target.dataset.prev || e.target.dataset.o], to = S.foods[e.target.value];
    if (q && from && to) { const k = e.target.dataset.r === 'carb' ? 'c' : 'p', a0 = from.per100[k], a1 = to.per100[k], v = parseFloat(String(q.value).replace(',', '.'));
      if (a0 > 0 && a1 > 0 && v > 0) q.value = Math.max(10, Math.round(v * a0 / a1 / 10) * 10); }
    e.target.dataset.prev = e.target.value; liveHint(e.target.closest('[data-meal]')); return;
  }
  if (e.target.id?.startsWith('addf-')) { const q = $('#addq-' + e.target.id.slice(5)); if (q) q.placeholder = unitLbl(e.target.value); return; }
  if (e.target.id === 'imp') {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (j.app !== 'nutricios' || !Array.isArray(j.events)) throw 0;
      await clearAll(); EVENTS = []; S = E.emptyState();
      for (const ev of j.events) { const x = { ...ev, seq: EVENTS.length + 1 }; EVENTS.push(x); E.reduce(S, x); await saveEvent(x); }
      if (!idb) try { localStorage.setItem('nutricios_events', JSON.stringify(EVENTS)); } catch {}
      toast(`Importado: ${EVENTS.length} eventos`); render();
    } catch { toast('Archivo no válido'); }
  }
  if (e.target.id === 'wcsv') {
    const f = e.target.files[0]; if (!f) return;
    const lines = (await f.text()).trim().split(/\r?\n/); const head = lines.shift().toLowerCase();
    if (!head.includes('weight')) { toast('No parece weight.csv de Withings'); return; }
    const list = []; let dup = 0, bad = 0, last = '';
    const sep = (lines[0] || '').includes(';') && !(lines[0] || '').includes('",') ? ';' : ',';
    const num = x => parseFloat(String(x || '').replace(/"/g, '').replace(',', '.'));
    for (const ln of lines) { const c = (sep === ';' ? ln.split(';') : ln.match(/("[^"]*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, ''))).map(x => x.replace(/"/g, '').trim());
      const date = c[0].slice(0, 10), kg = num(c[1]), fm = num(c[2]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(kg > 30)) { bad++; continue; } if (date > last) last = date;
      if (S.weights.some(w => w.date === date && Math.abs(w.kg - kg) < 0.005)) { dup++; continue; }
      list.push(['WEIGHT', { id: uid(), date, kg, fatPct: fm > 0 ? E.round(fm / kg * 100, 1) : null, source: 'withings_body_smart', raw: ln }]); }
    await emitMany(list);
    UI.proposal = null; toast(list.length ? `${list.length} mediciones importadas` : bad && !dup ? 'No pude leer ninguna fila: mandá el archivo para revisarlo' : `0 nuevas: las ${dup} ya estaban. Último pesaje del archivo: ${last || '—'}${last && last < todayStr() ? ' (todavía no trae el de hoy)' : ''}`);
  }
});

// ---------- deslizar (a cualquier lado) para quitar ingrediente ----------
let SW = null;
document.addEventListener('touchstart', e => { const r = e.target.closest('.swipe'); if (!r || e.target.closest('input,button')) return; SW = { r, c: r.querySelector('.swc'), bg: r.querySelector('.swbg'), x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, lock: null }; }, { passive: true });
document.addEventListener('touchmove', e => { if (!SW) return; const t = e.touches[0]; const dx = t.clientX - SW.x, dy = t.clientY - SW.y;
  if (SW.lock === null && Math.abs(dx) + Math.abs(dy) > 8) SW.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  if (SW.lock !== 'x') return; SW.dx = dx; SW.c.style.transition = 'none'; SW.c.style.transform = `translateX(${dx}px)`;
  SW.bg.style.transition = 'none'; SW.bg.style.opacity = String(Math.min(1, Math.abs(dx) / 50)); SW.bg.classList.toggle('ready', Math.abs(dx) > 90); }, { passive: true });
document.addEventListener('touchend', () => { if (!SW) return; const { r, c, bg, dx } = SW; SW = null; c.style.transition = 'transform .2s'; bg.style.transition = 'opacity .2s';
  if (Math.abs(dx) > 90) {
    c.style.transform = `translateX(${dx < 0 ? -110 : 110}%)`;
    setTimeout(() => { r.style.height = r.offsetHeight + 'px'; r.style.transition = 'height .18s, margin .18s'; requestAnimationFrame(() => { r.style.height = '0'; r.style.margin = '0'; }); }, 180);
    setTimeout(() => { r.classList.add('gone'); r.style.display = 'none'; liveHint(r.closest('[data-meal]')); }, 380);
    toast('Ingrediente quitado · tocá Guardar'); }
  else { c.style.transform = ''; bg.style.opacity = '0'; bg.classList.remove('ready'); } });

// ---------- arranque ----------
async function migrate() {
  // 1.5.36: calibrar desde la 1ª semana (pedido del usuario) con primer paso máx. ±100
  if (!S.settings.mig1536) { const params = { ...JSON.parse(JSON.stringify(S.settings.params)), firstStepCap: 100 }; if (params.calibrationWeeksMin === 2) params.calibrationWeeksMin = 1;
    await emitMany([['SETTINGS', { params }], ['SETTINGS', { mig1536: true }]]); }
  // etiquetas reales: actualiza alimentos que cambiaron en DEFAULT_FOODS
  const upd = ['guacamole', 'pb2', 'lentejas', 'natilla', 'pan', 'pina', 'salmon'].filter(id => S.foods[id] && (S.foods[id].name !== E.DEFAULT_FOODS[id].name || S.foods[id].per100.kcal !== E.DEFAULT_FOODS[id].per100.kcal || S.foods[id].unitName !== E.DEFAULT_FOODS[id].unitName) && !String(S.foods[id].src || '').startsWith('editado'));
  if (upd.length) await emitMany(upd.map(id => ['FOOD', { id, food: E.DEFAULT_FOODS[id] }]));
  // 1.5.4: guacamole diario en el desayuno (200 g/semana = 29 g/día), reemplaza el aguacate de la cena
  const T = todayStr();
  if (!S.settings.mig154 && !E.versionAt(S, T).meals.some(m => m.items.some(it => it.foodId === 'guacamole'))) {
    const cur = JSON.parse(JSON.stringify(E.versionAt(S, T).meals));
    for (const m of cur) m.items = m.items.filter(it => it.foodId !== 'aguacate');
    const des = cur.find(m => m.id === 'desayuno'); if (des && !des.items.some(it => it.foodId === 'guacamole')) des.items.push({ foodId: 'guacamole', qty: 29, unit: 'g', role: 'fixed' });
    await emitMany([['FOOD', { id: 'guacamole', food: E.DEFAULT_FOODS.guacamole }], ['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: T, meals: cur, reason: 'Guacamole 29 g/día en el desayuno (reemplaza aguacate de la cena)' }], ['SETTINGS', { mig154: true }]]);
  }
  // 1.5.10: natilla proteica Hacendado como opción en 0 en almuerzo y cena (se parte del plan vigente del usuario, sin tocar nada más)
  if (!S.settings.mig1510 && !E.versionAt(S, T).meals.some(m => m.items.some(it => it.foodId === 'natilla'))) {
    const cur = JSON.parse(JSON.stringify(E.versionAt(S, T).meals));
    const tg = cur.filter(m => ['almuerzo', 'cena'].includes(m.id));
    for (const m of tg) m.items.push({ foodId: 'natilla', qty: 0, unit: 'u', role: 'fixed' });
    const list = [['FOOD', { id: 'natilla', food: E.DEFAULT_FOODS.natilla }]];
    if (tg.length) list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: T, meals: cur, reason: 'Natilla +Proteínas Hacendado como opción (0) en almuerzo y cena' }]);
    list.push(['SETTINGS', { mig1510: true }]);
    await emitMany(list);
  }
  // 1.5.18: psyllium (fibra) 1 cda de 2 g en desayuno y cena, sobre el plan vigente del usuario
  if (!S.settings.mig1518 && !E.versionAt(S, T).meals.some(m => m.items.some(it => it.foodId === 'psyllium'))) {
    const cur = JSON.parse(JSON.stringify(E.versionAt(S, T).meals));
    const tg = cur.filter(m => ['desayuno', 'cena'].includes(m.id));
    for (const m of tg) m.items.push({ foodId: 'psyllium', qty: 1, unit: 'u', role: 'fixed' });
    const list = [['FOOD', { id: 'psyllium', food: E.DEFAULT_FOODS.psyllium }]];
    if (tg.length) list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: T, meals: cur, reason: 'Psyllium (fibra) 1 cda de 2 g en desayuno y cena' }]);
    list.push(['SETTINGS', { mig1518: true }]);
    await emitMany(list);
  }
  // 1.5.19: 2 kiwis en la cena (a veces 1: se ajusta en Modificar)
  if (!S.settings.mig1519 && !E.versionAt(S, T).meals.some(m => m.items.some(it => it.foodId === 'kiwi'))) {
    const cur = JSON.parse(JSON.stringify(E.versionAt(S, T).meals));
    const tg = cur.filter(m => m.id === 'cena');
    for (const m of tg) m.items.push({ foodId: 'kiwi', qty: 2, unit: 'u', role: 'fixed' });
    const list = [];
    if (tg.length) list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: T, meals: cur, reason: '2 kiwis en la cena' }]);
    list.push(['SETTINGS', { mig1519: true }]);
    await emitMany(list);
  }
  // 1.5.28: mozzarella rallada en el desayuno (paquete de 200 g ÷ 7 días = 28,6 g; se ajusta por gramo en Modificar)
  if (!S.settings.mig1528 && !E.versionAt(S, T).meals.some(m => m.items.some(it => it.foodId === 'mozza'))) {
    const cur = JSON.parse(JSON.stringify(E.versionAt(S, T).meals));
    const tg = cur.filter(m => m.id === 'desayuno');
    for (const m of tg) m.items.push({ foodId: 'mozza', qty: 28.6, unit: 'g', role: 'fixed' });
    const list = [];
    if (tg.length) list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: T, meals: cur, reason: 'Mozzarella rallada en el desayuno (28,6 g)' }]);
    list.push(['SETTINGS', { mig1528: true }]);
    await emitMany(list);
  }
  // 1.5.37: comida Intra-entreno (50 g dextrosa + 100 ml bebida de naranja) desde MAÑANA; días anteriores sin cambios
  if (!S.settings.mig1537) {
    const from = E.addDays(T, 1), base = E.versionAt(S, from);
    const list = [];
    if (!base.meals.some(m => m.id === 'intra')) {
      const cur = JSON.parse(JSON.stringify(base.meals));
      const i = cur.findIndex(m => m.id === 'post'); const at = i < 0 ? cur.length : i;
      cur.splice(at, 0, { id: 'intra', name: 'Intra-entreno', items: [
        { foodId: 'dextrosa', qty: 50, unit: 'g', role: 'fixed' }, { foodId: 'naranjab', qty: 100, unit: 'g', role: 'fixed' } ] });
      list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: from, meals: cur, reason: 'Intra-entreno: 50 g dextrosa + 100 ml bebida de naranja' }]);
    }
    list.push(['SETTINGS', { mig1537: true }]);
    await emitMany(list);
  }
  // 1.5.40: el Intra-entreno rige desde HOY (la 1.5.37 lo dejó desde mañana); días anteriores sin cambios
  if (!S.settings.mig1540) {
    const base = E.versionAt(S, T);
    const list = [];
    if (S.settings.mig1537 && !base.meals.some(m => m.id === 'intra')) {
      const cur = JSON.parse(JSON.stringify(base.meals));
      const i = cur.findIndex(m => m.id === 'post'); const at = i < 0 ? cur.length : i;
      cur.splice(at, 0, { id: 'intra', name: 'Intra-entreno', items: [
        { foodId: 'dextrosa', qty: 50, unit: 'g', role: 'fixed' }, { foodId: 'naranjab', qty: 100, unit: 'g', role: 'fixed' } ] });
      list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: T, meals: cur, reason: 'Intra-entreno desde hoy: 50 g dextrosa + 100 ml jugo de naranja' }]);
    }
    list.push(['SETTINGS', { mig1540: true }]);
    await emitMany(list);
  }
  // 1.5.44: pan 5 semillas Hacendado (2 rebanadas de 50 g) por defecto en el desayuno DESDE MAÑANA; días anteriores sin cambios
  if (!S.settings.mig1544) {
    const from = E.addDays(T, 1), base = E.versionAt(S, from);
    const cur = JSON.parse(JSON.stringify(base.meals));
    const des = cur.find(m => m.id === 'desayuno');
    const list = [];
    if (des && des.items.some(it => it.foodId === 'pan')) {
      des.items = des.items.map(it => it.foodId === 'pan' ? { foodId: 'pan5s', qty: 2, unit: 'u', role: 'fixed' } : it);
      list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: from, meals: cur, reason: 'Desayuno: pan 5 semillas Hacendado (2 rebanadas de 50 g) en lugar del pan integral chico' }]);
    }
    list.push(['SETTINGS', { mig1544: true }]);
    await emitMany(list);
  }
  // 1.5.46: plan nuevo desde MAÑANA con horarios reales (pedido del usuario el 19-10): meta ≈ 3.250; primer paso del motor ±200
  if (!S.settings.mig1546) {
    const from = E.addDays(T, 1), list = [];
    const I = (foodId, qty, unit = 'g', x = {}) => ({ foodId, qty, unit, role: 'fixed', ...x });
    const C = (foodId, qty, min, max) => ({ foodId, qty, unit: 'g', role: 'carb', min, max, step: 5 });
    const ok = ['pan5s', 'huevo', 'guacamole', 'mozza', 'psyllium', 'naranjab', 'pollo', 'arroz', 'lentejas', 'aceite', 'natilla', 'caseina', 'avena', 'banana', 'pb2', 'dextrosa', 'carne', 'pasta', 'tomate', 'kiwi'].every(f => S.foods[f]);
    if (ok) {
      const meals = [
        { id: 'desayuno', name: 'Desayuno', items: [I('pan5s', 2, 'u'), { foodId: 'huevo', qty: 3, unit: 'u', role: 'nego', min: 2, max: 5, step: 1 }, I('guacamole', 29), I('mozza', 28.6), I('psyllium', 1, 'u'), I('naranjab', 100)] },
        { id: 'almuerzo', name: 'Almuerzo', items: [I('pollo', 300), C('arroz', 100, 40, 160), I('lentejas', 100), I('aceite', 5), I('natilla', 1, 'u')] },
        { id: 'pre', name: 'Pre-entreno', items: [I('caseina', 1, 'u'), C('avena', 75, 30, 120), I('banana', 1, 'u'), I('pb2', 12)] },
        { id: 'intra', name: 'Intra-entreno', items: [I('dextrosa', 40), I('naranjab', 100)] },
        { id: 'cena', name: 'Cena (post-entreno)', items: [I('carne', 250, 'g', { choices: ['carne', 'salmon', 'merluza', 'pollo'] }), C('pasta', 105, 40, 160), I('tomate', 90), I('natilla', 0, 'u')] },
        { id: 'recena', name: 'Recena (opcional)', items: [I('pb2', 0), I('avena', 0), I('caseina', 0, 'u'), I('kiwi', 0, 'u'), I('psyllium', 0, 'u'), I('natilla', 0, 'u')] } ];
      list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: from, meals, reason: 'Plan 1.6: horarios reales, pre-entreno + intra, recena opcional; meta ≈ 3.250' }]);
    }
    const params = { ...JSON.parse(JSON.stringify(S.settings.params)), firstStepCap: 200 };
    list.push(['SETTINGS', { params }], ['SETTINGS', { mig1546: true }]);
    await emitMany(list);
  }
  // 1.5.50: redondeo a 10 g y palancas acordadas con el usuario (hoy y versiones futuras); escalón máx. 300
  if (!S.settings.mig1550) {
    const set = { mozza: { qty: 30, role: 'nego', min: 20, max: 40, step: 10 }, arroz: { step: 10 }, pasta: { qty: 110, step: 10 }, avena: { qty: 80, step: 10 },
      tomate: { qty: 100 }, dextrosa: { role: 'carb', min: 30, max: 50, step: 10 } };
    const list = [], dates = [T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); let ch = false;
      for (const m of meals) for (const it of m.items) { const s = set[it.foodId];
        if (s && it.qty > 0 && (it.foodId !== 'mozza' || m.id === 'desayuno') && Object.keys(s).some(k => it[k] !== s[k])) { Object.assign(it, s); ch = true; } }
      if (ch) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Redondeo a 10 g: pasta 110, avena 80, tomate 100, mozzarella 30 (palanca 20–40)' }]); }
    const params = { ...JSON.parse(JSON.stringify(S.settings.params)), stepCapHyst: 300 };
    list.push(['SETTINGS', { params }], ['SETTINGS', { mig1550: true }]);
    await emitMany(list);
  }
  // 1.6.12: arroz del almuerzo 100 -> 70 g (pedido del usuario el 25-10: -100 kcal desde hoy, hoy y versiones futuras)
  if (!S.settings.mig1612) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); let ch = false;
      for (const m of meals) if (m.id === 'almuerzo') for (const it of m.items) if (it.role === 'carb' && it.qty > 70) { it.qty = 70; ch = true; }
      if (ch) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Ajuste -100 kcal: arroz del almuerzo 70 g' }]); }
    list.push(['SETTINGS', { mig1612: true }]);
    await emitMany(list);
  }
  // 1.6.14: misma cantidad de carbo en almuerzo y cena (arroz = pasta) conservando kcal (pedido 25-10), hoy y futuras
  if (!S.settings.mig1614) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); const before = JSON.stringify(meals);
      E.equalizeCarbs(S.foods, meals);
      if (JSON.stringify(meals) !== before) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Misma cantidad de carbo en almuerzo y cena' }]); }
    list.push(['SETTINGS', { mig1614: true }]);
    await emitMany(list);
  }
  // 1.6.15: revertir el recálculo aprobado el 25-10 con 1.6.13 (recortó avena del pre y dextrosa): se restauran
  // los carbos fuera de almuerzo/cena a los valores previos a esa versión, hoy y en versiones futuras
  if (!S.settings.mig1615) {
    const rec = S.versions.filter(v => v.effectiveFrom === '2026-10-25' && /^Recálculo/.test(v.reason || '')).at(-1);
    const list = [];
    if (rec) { const prev = S.versions.filter(v => v !== rec && v.effectiveFrom <= rec.effectiveFrom && S.versions.indexOf(v) < S.versions.indexOf(rec)).at(-1);
      const q = {}; if (prev) for (const m of prev.meals) if (m.id !== 'almuerzo' && m.id !== 'cena') for (const it of m.items) if (it.role === 'carb') q[m.id + '|' + it.foodId] = it.qty;
      const dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
      for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); let ch = false;
        for (const m of meals) for (const it of m.items) { const k = m.id + '|' + it.foodId; if (k in q && it.qty !== q[k]) { it.qty = q[k]; ch = true; } }
        if (ch) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Revertido el recálculo: avena y dextrosa como antes' }]); } }
    list.push(['SETTINGS', { mig1615: true }]);
    await emitMany(list);
  }
  // 1.6.21: Grana Padano opcional (0 g) en la cena, hoy y versiones futuras
  if (!S.settings.mig1621) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); const c = meals.find(m => m.id === 'cena');
      if (c && !c.items.some(i => i.foodId === 'grana')) { c.items.push({ foodId: 'grana', qty: 0, unit: 'g', role: 'fixed' });
        list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Grana Padano opcional en la cena' }]); } }
    list.push(['SETTINGS', { mig1621: true }]);
    await emitMany(list);
  }
  // 1.6.24: el +146 aplicado el 9-11 con 1.6.22 (arroz/pasta 110) se reparte como pidió el usuario: avena 90, dextrosa 50, arroz/pasta 100
  if (!S.settings.mig1624) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); const g = (mid, f) => meals.find(m => m.id === mid)?.items.find(i => i.foodId === f);
      const ar = meals.find(m => m.id === 'almuerzo')?.items.find(i => i.role === 'carb'), pa = meals.find(m => m.id === 'cena')?.items.find(i => i.role === 'carb'), av = g('pre', 'avena'), dx = g('intra', 'dextrosa');
      if (ar?.qty === 110 && pa?.qty === 110 && av?.qty === 80 && dx?.qty === 40) { ar.qty = 100; pa.qty = 100; av.qty = 90; dx.qty = 50;
        list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Reparto del +146: avena 90, dextrosa 50, arroz y pasta 100' }]); } }
    list.push(['SETTINGS', { mig1624: true }]);
    await emitMany(list);
  }
  // 1.6.29: la suba del 16-11 se hace con 1 banana en el desayuno + avena 100; dextrosa 50 y arroz/pasta 100 (sirve haya aplicado o no la propuesta)
  if (!S.settings.mig1629) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); const g = (mid, f) => meals.find(m => m.id === mid)?.items.find(i => i.foodId === f);
      const de = meals.find(m => m.id === 'desayuno'), ar = meals.find(m => m.id === 'almuerzo')?.items.find(i => i.role === 'carb'), pa = meals.find(m => m.id === 'cena')?.items.find(i => i.role === 'carb'), av = g('pre', 'avena'), dx = g('intra', 'dextrosa');
      const applied = ar?.qty === 110 && pa?.qty === 110 && av?.qty === 100 && dx?.qty === 60, before = ar?.qty === 100 && pa?.qty === 100 && av?.qty === 90 && dx?.qty === 50;
      if (de && (applied || before) && !de.items.some(i => i.foodId === 'banana')) { ar.qty = 100; pa.qty = 100; av.qty = 100; dx.qty = 50; de.items.push({ foodId: 'banana', qty: 1, unit: 'u', role: 'fixed' });
        list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Suba +145: banana en el desayuno y avena 100' }]); } }
    list.push(['SETTINGS', { mig1629: true }]);
    await emitMany(list);
  }
  // 1.6.34 (pedido del usuario el 25-11, "carga en la app"): el pan del desayuno pasa de 2 rebanadas de pan 5 semillas (80 g) a 3 rebanadas
  // del pan alemán Ketterer (25 g c/u), hoy y versiones futuras (patrón de mig1551). Solo si el desayuno todavía lleva pan5s.
  // (1.6.48: ya no cambia el plan; el desayuno vuelve al pan 5 semillas por mig1648. Solo deja el flag para no repetirse.)
  if (!S.settings.mig1634) await emit('SETTINGS', { mig1634: true });
  // 1.6.40 (pedido del usuario el 2-12): "Jugo Mercadona (promedio)" precargado en 100 ml en desayuno, almuerzo, intra y cena, hoy y versiones futuras
  // (patrón de mig1634). Reemplaza el naranjab de 100 ml que ya llevan desayuno e intra y se agrega al final de almuerzo y cena. Solo cambia lo que falte.
  if (!S.settings.mig1640) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); let ch = false;
      for (const id of ['desayuno', 'almuerzo', 'intra', 'cena']) { const m = meals.find(x => x.id === id); if (!m || m.items.some(i => i.foodId === 'jugomerc')) continue;
        const j = { foodId: 'jugomerc', qty: 100, unit: 'g', role: 'fixed' }, k = m.items.findIndex(i => i.foodId === 'naranjab');
        if (k >= 0) m.items[k] = j; else m.items.push(j); ch = true; }
      if (ch) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Jugo Mercadona (promedio) 100 ml en desayuno, almuerzo, intra y cena' }]); }
    list.push(['SETTINGS', { mig1640: true }]);
    await emitMany(list);
  }
  // 1.6.48 (pedido del usuario el 5-12): vuelve el pan 5 semillas Hacendado como pan por defecto del desayuno, 2 rebanadas de 40 g (80 g),
  // en lugar de las 3 rebanadas del pan alemán Ketterer. Hoy y versiones futuras (patrón de mig1640). Solo si el desayuno lleva vollkorn y no pan5s.
  if (!S.settings.mig1648) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); const de = meals.find(m => m.id === 'desayuno');
      if (de && de.items.some(i => i.foodId === 'vollkorn') && !de.items.some(i => i.foodId === 'pan5s')) {
        de.items = de.items.map(i => i.foodId === 'vollkorn' ? { foodId: 'pan5s', qty: 2, unit: 'u', role: 'fixed' } : i);
        list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Desayuno: pan 5 semillas Hacendado otra vez por defecto, 2 rebanadas de 40 g (80 g)' }]); } }
    list.push(['SETTINGS', { mig1648: true }]);
    await emitMany(list);
  }
  // 1.6.49 (pedido del 13-dic): salsa de tomate de la cena = mismos gramos que la pasta, hoy y versiones futuras
  if (!S.settings.mig1649) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); const c = meals.find(m => m.id === 'cena');
      if (c && E.syncSauce(c.items)) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Salsa de tomate de la cena en los mismos gramos que la pasta' }]); }
    list.push(['SETTINGS', { mig1649: true }]);
    await emitMany(list);
  }
  // 1.6.4: aceite de oliva por defecto 3 g en toda comida que lo lleve (pedido del usuario el 20-10, "de ahora en más": hoy y versiones futuras)
  if (!S.settings.mig1551) {
    const list = [], dates = [...new Set([T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)])];
    for (const d of dates) { const meals = JSON.parse(JSON.stringify(E.versionAt(S, d).meals)); let ch = false;
      for (const m of meals) for (const it of m.items) if (it.foodId === 'aceite' && it.qty > 0 && it.qty !== 3) { it.qty = 3; ch = true; }
      if (ch) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals, reason: 'Aceite de oliva por defecto: 3 g por comida' }]); }
    list.push(['SETTINGS', { mig1551: true }]);
    await emitMany(list);
  }
  // 1.5.49: opciones de proteína y carbo en almuerzo y cena (hoy y versiones futuras)
  if (!S.settings.mig1549) {
    const P = ['pollo', 'carne', 'salmon', 'salmonrosado', 'merluza', 'atun', 'atunlata', 'burger', 'polloasado'].filter(f => S.foods[f]);
    const Cc = ['arroz', 'pasta', 'fusilli', 'papaasada'].filter(f => S.foods[f]);
    const patch = v => { const meals = JSON.parse(JSON.stringify(v.meals)); let ch = false;
      for (const m of meals) if (m.id === 'almuerzo' || m.id === 'cena') for (const it of m.items) {
        if (P.includes(it.foodId) && it.unit === 'g' && it.qty > 0) { it.choices = [it.foodId, ...P.filter(f => f !== it.foodId)]; ch = true; }
        if (Cc.includes(it.foodId) && it.role === 'carb') { it.choices = [it.foodId, ...Cc.filter(f => f !== it.foodId)]; ch = true; } }
      return ch ? meals : null; };
    const list = [], dates = [T, ...S.versions.filter(v => v.effectiveFrom > T).map(v => v.effectiveFrom)];
    for (const d of dates) { const m = patch(E.versionAt(S, d)); if (m) list.push(['VERSION', { id: 'v' + (S.versions.length + list.length + 1), effectiveFrom: d, meals: m, reason: 'Opciones de proteína y carbo en almuerzo y cena' }]); }
    list.push(['SETTINGS', { mig1549: true }]);
    await emitMany(list);
  }
  // 1.5.47: el usuario pidió que el plan 1.6 rija desde HOY (19-10)
  if (!S.settings.mig1547) {
    const list = [], nx = E.versionAt(S, E.addDays(T, 1));
    if (!E.versionAt(S, T).meals.some(m => m.id === 'pre') && nx.meals.some(m => m.id === 'pre'))
      list.push(['VERSION', { id: 'v' + (S.versions.length + 1), effectiveFrom: T, meals: JSON.parse(JSON.stringify(nx.meals)), reason: 'Plan 1.6 desde hoy' }]);
    list.push(['SETTINGS', { mig1547: true }]);
    await emitMany(list);
  }

}
async function boot() {
  idb = await openDB();
  EVENTS = (await loadEvents()).sort((a, b) => a.seq - b.seq);
  S = E.replay(EVENTS);
  if (!S.settings) await emit('INIT', { settings: E.DEFAULT_SETTINGS, foods: E.DEFAULT_FOODS, meals: E.DEFAULT_MEALS });
  await migrate();
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch {}
  render();
  checkUpdate();
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S) { checkUpdate(); if (UI.day > todayStr()) UI.day = todayStr(); render(); } });
showUpdateResult();
boot();

// 1.6.35: sin pinch-to-zoom ni doble toque para zoom (iOS ignora user-scalable en algunos casos)
['gesturestart', 'gesturechange'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
