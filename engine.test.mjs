import assert from 'node:assert/strict';
import * as E from './engine.js';

let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const init = () => ({ type: 'INIT', ts: 0, payload: { settings: E.DEFAULT_SETTINGS, foods: E.DEFAULT_FOODS, meals: E.DEFAULT_MEALS } });
let id = 0; const W = (date, kg, fatPct = null) => ({ type: 'WEIGHT', payload: { id: 'w' + (id++), date, kg, fatPct } });

t('plan base ≈ 3.000 kcal y ~240 g proteína', () => {
  const tot = E.mealsTotal(E.DEFAULT_FOODS, E.DEFAULT_MEALS);
  console.log('   plan', E.round(tot.kcal), 'P', E.round(tot.p), 'C', E.round(tot.c), 'G', E.round(tot.f));
  assert.ok(tot.kcal > 2850 && tot.kcal < 3400); assert.ok(tot.p > 220 && tot.p < 270);
});

t('días pasados sin cerrar quedan assumed y no calibran', () => {
  const s = E.replay([init()]);
  const dv = E.dayView(s, '2026-10-13', '2026-10-15');
  assert.ok(dv.meals.every(m => m.status === 'assumed')); assert.equal(dv.hasData, false);
});

t('cierre "todo según plan" confirma; "no registré" → unknown sin kcal', () => {
  const s = E.replay([init(), { type: 'DAY_CLOSE', payload: { date: '2026-10-13', answer: 'all_plan' } }, { type: 'DAY_CLOSE', payload: { date: '2026-10-14', answer: 'not_logged' } }]);
  const a = E.dayView(s, '2026-10-13', '2026-10-15'), b = E.dayView(s, '2026-10-14', '2026-10-15');
  assert.ok(a.hasData && a.meals.every(m => m.status === 'confirmed'));
  assert.ok(!b.hasData && b.actual.kcal === 0);
});

t('omitir merienda hoy propone +carbohidratos en comidas futuras', () => {
  const s = E.replay([init(), { type: 'MEAL_SET', payload: { date: '2026-10-15', mealId: 'merienda', status: 'skipped' } }]);
  const r = E.redistributionSuggestion(s, '2026-10-15', '2026-10-15');
  assert.ok(r.delta > 600); assert.ok(r.sameDay.length > 0);
  assert.ok(r.sameDay.every(c => ['arroz', 'pasta', 'pb2'].includes(c.foodId)));
  for (const c of r.sameDay) assert.ok(c.qty <= 160);
});

t('saldo semanal: tope +300 y caduca el domingo', () => {
  const ev = [init(), { type: 'MEAL_SET', payload: { date: '2026-10-16', mealId: 'merienda', status: 'skipped' } }, { type: 'MEAL_SET', payload: { date: '2026-10-16', mealId: 'post', status: 'skipped' } }, { type: 'DAY_CLOSE', payload: { date: '2026-10-16', answer: 'with_changes' } }];
  const s = E.replay(ev);
  const sat = E.redistributionSuggestion(s, '2026-10-17', '2026-10-17');
  assert.equal(sat.bankAllowance, 300);
  assert.equal(E.weekBank(s, '2026-10-19', '2026-10-19'), 0); // lunes siguiente: caducó
});

t('excesos solo informativos', () => {
  const s = E.replay([init(), { type: 'EXTRA', payload: { date: '2026-10-15', id: 'x', name: 'cena afuera', kcal: 800 } }]);
  const r = E.redistributionSuggestion(s, '2026-10-15', '2026-10-15');
  assert.ok(r.excess >= 750); assert.equal(r.sameDay.length, 0);
});

// Simulación: 3 semanas comiendo el plan (≈3.000) con ganancia +0,25 kg/sem → gasto implícito ≈ 3.000 − 0,25×5000/7 ≈ 2.820
function simulate(weeks, slope, closeAll = true, startKg = 77.7) {
  const ev = [init()]; let d = '2026-10-12', kg = startKg;
  for (let i = 0; i < weeks * 7; i++) {
    ev.push(W(d, E.round(kg + (i % 3 === 0 ? 0.3 : -0.15), 2), 19));
    if (closeAll) ev.push({ type: 'DAY_CLOSE', payload: { date: d, answer: 'all_plan' } });
    kg += slope / 7; d = E.addDays(d, 1);
  }
  for (let w = 0; w < weeks; w++) ev.push({ type: 'REVIEW', payload: { weekStart: E.addDays('2026-10-12', 7 * w), whoop30: 2180, whoop7: 2200 } });
  return ev;
}

t('semana 1 (1.5.36): ya ajusta, con primer paso máx. ±100', () => {
  const s = E.replay(simulate(1, 0.6));
  const p = E.weeklyProposal(s, '2026-10-12', '2026-10-19');
  assert.ok(p.deltaKcal < 0 && p.deltaKcal >= -115, `delta ${p.deltaKcal}`); assert.ok(p.why.join(' ').includes('tope 100'));
});
t('con calibrationWeeksMin = 2 sigue calibrando la semana 1', () => {
  const ev = simulate(1, 0.25); ev[0] = JSON.parse(JSON.stringify(ev[0])); ev[0].payload.settings.params.calibrationWeeksMin = 2;
  const p = E.weeklyProposal(E.replay(ev), '2026-10-12', '2026-10-19');
  assert.equal(p.deltaKcal, 0); assert.ok(p.why.join(' ').includes('Calibrando'));
});
t('estimado en vivo: no modifica el estado y coincide con la revisión del lunes', () => {
  const ev = simulate(1, 0.6).filter(e => e.type !== 'REVIEW'); const s = E.replay(ev); const before = JSON.stringify(s);
  const live = E.liveProposal(s, '2026-10-18'); assert.equal(JSON.stringify(s), before);
  const real = E.weeklyProposal(E.replay([...ev, { type: 'REVIEW', payload: { weekStart: '2026-10-12' } }]), '2026-10-12', '2026-10-19');
  assert.equal(live.deltaKcal, real.deltaKcal);
});

t('gasto converge hacia el implícito y la propuesta respeta tope ±200', () => {
  const s = E.replay(simulate(4, 0.6));  // ganando demasiado rápido → debería bajar
  const h = E.calibrationHistory(s, '2026-11-09');
  console.log('   tdee', h.map(x => x.tdee).join(' → '), 'slope', h.map(x => E.round(x.slopeWeek, 2)).join(','));
  const p = E.weeklyProposal(s, '2026-11-02', '2026-11-09');
  console.log('   propuesta', p.deltaKcal, p.changes.map(c => c.foodId + ' ' + c.from + '→' + c.qty).join(', '));
  assert.ok(p.deltaKcal < 0 && p.deltaKcal >= -230);
  assert.ok(p.changes.every(c => ['arroz', 'pasta', 'avena'].includes(c.foodId)));
});

t('sin cierres diarios: semana no calibrable', () => {
  const s = E.replay(simulate(3, 0.25, false));
  const h = E.calibrationHistory(s, '2026-11-02');
  assert.ok(h.every(x => !x.calibrable)); assert.equal(h.at(-1).tdee, 2600);
});

t('límite de salida: +2 puntos de grasa propone mantenimiento', () => {
  const ev = simulate(3, 0.25);
  for (let i = 0; i < 8; i++) ev.push(W(E.addDays('2026-08-10', i), 79, 19));     // base pre-inicio
  for (let i = 0; i < 8; i++) ev.push(W(E.addDays('2026-10-26', i), 78.5, 21.3)); // actual
  const s = E.replay(ev);
  const p = E.weeklyProposal(s, '2026-10-26', '2026-11-02');
  assert.equal(p.phaseChange, 'mantenimiento');
});

t('determinismo: misma entrada, misma propuesta', () => {
  const a = E.weeklyProposal(E.replay(simulate(3, 0.5)), '2026-10-26', '2026-11-02');
  const b = E.weeklyProposal(E.replay(simulate(3, 0.5)), '2026-10-26', '2026-11-02');
  assert.deepEqual(a, b);
});

t('Theil-Sen ignora un outlier', () => {
  const pts = [0, 1, 2, 3, 4, 5, 6].map(x => ({ x, y: 78 + x * 0.05 })); pts[3].y = 80;
  assert.ok(Math.abs(E.theilSen(pts) - 0.05) < 0.01);
});

t('export para IA incluye prompt y CSV', () => {
  const s = E.replay(simulate(2, 0.25));
  const x = E.exportForAI(s, '2026-10-26');
  assert.ok(x.text.includes('fecha,estado_dia') && x.prompt.includes('Plan vigente'));
});
t('hoy: comidas pendientes (desmarcadas) cuentan en proyección, no como comidas', () => {
  const s = E.replay([init(), { type: 'MEAL_SET', payload: { date: '2026-10-15', mealId: 'desayuno', status: 'confirmed' } }]);
  const dv = E.dayView(s, '2026-10-15', '2026-10-15');
  assert.equal(dv.meals.filter(m => m.status === 'pending').length, 4);
  assert.ok(dv.eatenConfirmed.kcal > 500 && dv.eatenConfirmed.kcal < 850);
});
t('omitir post-gym con carbos al tope usa maní en polvo antes del saldo', () => {
  const ev = [init(), { type: 'MEAL_SET', payload: { date: '2026-10-15', mealId: 'desayuno', status: 'skipped' } }, { type: 'MEAL_SET', payload: { date: '2026-10-15', mealId: 'merienda', status: 'skipped' } }];
  const r = E.redistributionSuggestion(E.replay(ev), '2026-10-15', '2026-10-15');
  assert.ok(r.sameDay.some(c => c.foodId === 'pb2')); assert.ok(r.unplaced > 0);
});

// ---------- pista de carbos en la última comida ----------
const D = '2026-10-15';
const conf = (ids, extra = []) => [init(), ...ids.map(mealId => ({ type: 'MEAL_SET', payload: { date: D, mealId, status: 'confirmed' } })), ...extra];
const prev4 = ['desayuno', 'almuerzo', 'merienda', 'post'];
const stepK = E.itemMacros(E.DEFAULT_FOODS, { foodId: 'pasta', qty: 5, unit: 'g' }).kcal;

t('pista carbos: todo según plan → sin pista (|Δ| ≤ 50)', () => {
  assert.equal(E.lastMealCarbHint(E.replay(conf(prev4)), D, D), null);
});
t('pista carbos: me falta → ↑ pasta y la suma coincide con el faltante', () => {
  const almu = E.DEFAULT_MEALS.find(m => m.id === 'almuerzo').items.map(i => ({ ...i, qty: i.foodId === 'arroz' ? 50 : i.qty }));
  const ev = conf(['desayuno', 'merienda', 'post'], [{ type: 'MEAL_SET', payload: { date: D, mealId: 'almuerzo', status: 'edited', items: almu } }]);
  const h = E.lastMealCarbHint(E.replay(ev), D, D);
  assert.ok(h && h.dir === 1 && h.delta > 50); assert.equal(h.mealId, 'cena');
  assert.deepEqual(h.items.map(x => x.foodId), ['pasta']);
  assert.ok(h.items[0].dq > 0 && h.items[0].dq % 5 === 0);
  assert.ok(Math.abs(h.covered - h.delta) <= stepK / 2 + 1, `cubre ${h.covered} de ${h.delta}`);
});
t('pista carbos: me pasé → ↓ pasta, sin bajar del mínimo', () => {
  const h = E.lastMealCarbHint(E.replay(conf(prev4, [{ type: 'EXTRA', payload: { date: D, id: 'x1', name: 'x', kcal: 150, p: 0, c: 0, f: 0 } }])), D, D);
  assert.ok(h && h.dir === -1 && h.items[0].dq < 0); assert.ok(h.items[0].qty >= 40);
  assert.ok(Math.abs(h.covered - h.delta) <= stepK / 2 + 1);
});
const withPasta = q => ({ type: 'VERSION', payload: { id: 'v2', effectiveFrom: '2026-10-12', meals: E.DEFAULT_MEALS.map(m => m.id !== 'cena' ? m : { ...m, items: m.items.map(i => i.foodId === 'pasta' ? { ...i, qty: q } : i) }) } });
t('pista carbos (1.6.54): me pasé → la pasta puede bajar hasta 0; ya en 0 → "min", sin cambio', () => {
  const ev = [init(), withPasta(40), ...prev4.map(mealId => ({ type: 'MEAL_SET', payload: { date: D, mealId, status: 'confirmed' } })), { type: 'EXTRA', payload: { date: D, id: 'x1', name: 'x', kcal: 300, p: 0, c: 0, f: 0 } }];
  const h = E.lastMealCarbHint(E.replay(ev), D, D);
  assert.equal(h.items[0].dq, -40); assert.equal(h.items[0].qty, 0); assert.ok(h.covered < 0);
  const ev0 = [init(), withPasta(0), ...prev4.map(mealId => ({ type: 'MEAL_SET', payload: { date: D, mealId, status: 'confirmed' } })), { type: 'EXTRA', payload: { date: D, id: 'x1', name: 'x', kcal: 300, p: 0, c: 0, f: 0 } }];
  const h0 = E.lastMealCarbHint(E.replay(ev0), D, D);
  assert.ok(!h0 || h0.items.every(x => x.dq === 0));
});
t('pista carbos: pasta en el máximo y me falta → "max"', () => {
  const ev = [init(), withPasta(160), ...['desayuno', 'post'].map(mealId => ({ type: 'MEAL_SET', payload: { date: D, mealId, status: 'confirmed' } })), ...['almuerzo', 'merienda'].map(mealId => ({ type: 'MEAL_SET', payload: { date: D, mealId, status: 'skipped' } }))];
  const h = E.lastMealCarbHint(E.replay(ev), D, D);
  assert.equal(h.dir, 1); assert.equal(h.items[0].atLimit, 'max');
});
t('pista carbos: cena ya marcada → sin pista; no modifica el estado', () => {
  const s = E.replay(conf([...prev4, 'cena'], [{ type: 'EXTRA', payload: { date: D, id: 'x1', name: 'x', kcal: 400, p: 0, c: 0, f: 0 } }]));
  assert.equal(E.lastMealCarbHint(s, D, D), null);
  const s2 = E.replay(conf(prev4)); const before = JSON.stringify(s2); E.lastMealCarbHint(s2, D, D); assert.equal(JSON.stringify(s2), before);
});
t('pista carbos: cena comida antes → la pista va a la merienda (última pendiente con carbos) y cuenta lo pendiente', () => {
  const ev = conf(['desayuno', 'almuerzo', 'cena'], [{ type: 'EXTRA', payload: { date: D, id: 'x1', name: 'x', kcal: 200, p: 0, c: 0, f: 0 } }]);
  const h = E.lastMealCarbHint(E.replay(ev), D, D);
  assert.equal(h.mealId, 'merienda'); assert.equal(h.dir, -1); assert.deepEqual(h.items.map(x => x.foodId), ['avena']);
  assert.ok(Math.abs(h.delta + 200) <= 5, `delta ${h.delta}`); // lo planificado de merienda y post-gym cuenta
});
t('pista: solo queda post-gym y me pasé → sin pista (no se toca el whey)', () => {
  assert.equal(E.lastMealCarbHint(E.replay(conf(['desayuno', 'almuerzo', 'merienda', 'cena'], [{ type: 'EXTRA', payload: { date: D, id: 'x1', name: 'x', kcal: 300, p: 0, c: 0, f: 0 } }])), D, D), null);
});
t('pista: merienda omitida y solo queda post-gym → añadir cacahuete en polvo y avena al post-gym', () => {
  const ev = conf(['desayuno', 'almuerzo', 'cena'], [{ type: 'MEAL_SET', payload: { date: D, mealId: 'merienda', status: 'skipped' } }]);
  const h = E.lastMealCarbHint(E.replay(ev), D, D);
  assert.equal(h.mealId, 'post'); assert.ok(h.adds); assert.equal(h.dir, 1);
  assert.deepEqual(h.items.map(x => x.foodId), ['pb2', 'caseina', 'avena']); assert.equal(h.items[0].qty, 36);
  assert.ok(h.items[1].foodId === 'caseina' && h.items[2].qty % 10 === 0 && h.items[2].qty <= 120);
  assert.ok(h.covered <= h.delta + 20, `cubre ${h.covered} de ${h.delta}`);
});
t('pista: falta poco y solo queda post-gym → solo cacahuete en polvo', () => {
  const ev = conf(['desayuno', 'almuerzo', 'merienda', 'cena'], [{ type: 'MEAL_SET', payload: { date: D, mealId: 'cena', status: 'edited', items: [{ foodId: 'carne', qty: 250, unit: 'g', role: 'fixed' }, { foodId: 'pasta', qty: 55, unit: 'g', role: 'carb' }, { foodId: 'jugomerc', qty: 100, unit: 'g', role: 'fixed' }] } }]);
  const h = E.lastMealCarbHint(E.replay(ev), D, D);
  assert.equal(h.mealId, 'post'); assert.deepEqual(h.items.map(x => x.foodId), ['pb2']);
});
t('orden de marcado: markedOrd sigue el orden en que se marcan y no cambia al editar', () => {
  const s = E.replay(conf(['cena', 'desayuno'], [{ type: 'MEAL_SET', payload: { date: D, mealId: 'cena', status: 'skipped' } }]));
  const dv = E.dayView(s, D, D); const o = id => dv.meals.find(m => m.id === id).markedOrd;
  assert.ok(o('cena') < o('desayuno')); assert.equal(o('almuerzo'), null);
});
t('pista asPending: post-gym ya editado con 40 g de avena → sigue sugiriendo el resto (cacahuete)', () => {
  const post = [{ foodId: 'whey', qty: 1, unit: 'u', role: 'nego' }, { foodId: 'banana', qty: 1, unit: 'u', role: 'fixed' }, { foodId: 'avena', qty: 40, unit: 'g', role: 'extra' }];
  const ev = conf(['desayuno', 'almuerzo', 'cena'], [{ type: 'MEAL_SET', payload: { date: D, mealId: 'merienda', status: 'skipped' } }, { type: 'MEAL_SET', payload: { date: D, mealId: 'post', status: 'edited', items: post } }]);
  const s = E.replay(ev);
  assert.equal(E.lastMealCarbHint(s, D, D), null); // sin opción: no hay pendientes
  const h = E.lastMealCarbHint(s, D, D, { asPending: 'post' });
  assert.equal(h.mealId, 'post'); assert.ok(h.adds); assert.equal(h.items[0].foodId, 'pb2');
  const plain = E.lastMealCarbHint(E.replay(conf(['desayuno', 'almuerzo', 'cena'], [{ type: 'MEAL_SET', payload: { date: D, mealId: 'merienda', status: 'skipped' } }])), D, D);
  const post2 = [...post, { foodId: 'pb2', qty: 30, unit: 'g', role: 'extra' }];
  const h2 = E.lastMealCarbHint(E.replay([...ev, { type: 'MEAL_SET', payload: { date: D, mealId: 'post', status: 'edited', items: post2 } }]), D, D, { asPending: 'post' });
  assert.ok(!h2 || !h2.items.some(x => x.foodId === 'pb2'), 'no vuelve a sugerir cacahuete si ya hay 30 g (tope 36)');
  assert.ok(Math.abs((plain.delta - h.delta) - E.itemMacros(E.DEFAULT_FOODS, { foodId: 'avena', qty: 40, unit: 'g' }).kcal) < 2);
});
t('pista en vivo: post-gym pendiente con 2 scoops y sin banana (opts.items) recalcula sin grabar', () => {
  const ev = conf(['desayuno', 'almuerzo', 'cena'], [{ type: 'MEAL_SET', payload: { date: D, mealId: 'merienda', status: 'skipped' } }]);
  const s = E.replay(ev); const base = E.lastMealCarbHint(s, D, D);
  const live = E.lastMealCarbHint(s, D, D, { asPending: 'post', items: [{ foodId: 'whey', qty: 2, unit: 'u', role: 'nego' }, { foodId: 'banana', qty: 0, unit: 'u', role: 'fixed' }] });
  const dWhey = E.itemMacros(E.DEFAULT_FOODS, { foodId: 'whey', qty: 1, unit: 'u' }).kcal, dBan = E.itemMacros(E.DEFAULT_FOODS, { foodId: 'banana', qty: 1, unit: 'u' }).kcal;
  assert.ok(Math.abs((base.delta - live.delta) - (dWhey - dBan)) < 2, `${base.delta} → ${live.delta}`);
  assert.equal(E.dayView(s, D, D).meals.find(m => m.id === 'post').status, 'pending');
});
t('saldo: tras aceptar +300 hoy no ofrece más ese día aunque quede saldo', () => {
  const ev = [init(), ...['merienda', 'post', 'cena'].map(mealId => ({ type: 'MEAL_SET', payload: { date: '2026-10-13', mealId, status: 'skipped' } })), { type: 'DAY_CLOSE', payload: { date: '2026-10-13', answer: 'with_changes' } }];
  const s = E.replay(ev); const r = E.redistributionSuggestion(s, '2026-10-14', '2026-10-14');
  assert.equal(r.bankAllowance, 300);
  const s2 = E.replay([...ev, ...r.bankChanges.map(c => ({ type: 'OVERRIDE', payload: { date: '2026-10-14', mealId: c.mealId, foodId: c.foodId, qty: c.qty, kcal: c.kcal, fromBank: true } }))]);
  const r2 = E.redistributionSuggestion(s2, '2026-10-14', '2026-10-14');
  assert.ok(!r2.bankAllowance, `ofrece ${r2.bankAllowance}`); assert.ok(E.weekBank(s2, '2026-10-14', '2026-10-14') > 1000);
});
t('saldo con signo: un día pasado de calorías resta del saldo', () => {
  const ev = [init(), ...['merienda', 'post'].map(mealId => ({ type: 'MEAL_SET', payload: { date: '2026-10-13', mealId, status: 'skipped' } })), { type: 'DAY_CLOSE', payload: { date: '2026-10-13', answer: 'with_changes' } }];
  const s1 = E.replay(ev); const b1 = E.weekBank(s1, '2026-10-15', '2026-10-15');
  const s2 = E.replay([...ev, { type: 'EXTRA', payload: { date: '2026-10-14', id: 'x', name: 'x', kcal: 400, p: 0, c: 0, f: 0 } }, { type: 'DAY_CLOSE', payload: { date: '2026-10-14', answer: 'all_plan' } }]);
  assert.ok(Math.abs((b1 - E.weekBank(s2, '2026-10-15', '2026-10-15')) - 400) <= 1, `${b1} → ${E.weekBank(s2, '2026-10-15', '2026-10-15')}`);
  const s3 = E.replay([...ev, { type: 'EXTRA', payload: { date: '2026-10-14', id: 'x', name: 'x', kcal: 3000, p: 0, c: 0, f: 0 } }, { type: 'DAY_CLOSE', payload: { date: '2026-10-14', answer: 'all_plan' } }]);
  assert.equal(E.weekBank(s3, '2026-10-15', '2026-10-15'), 0); // nunca negativo
});
t('saldo: lo aplicado y comido un día anterior no se descuenta dos veces', () => {
  const ev = [init(), ...['merienda', 'post'].map(mealId => ({ type: 'MEAL_SET', payload: { date: '2026-10-13', mealId, status: 'skipped' } })), { type: 'DAY_CLOSE', payload: { date: '2026-10-13', answer: 'with_changes' } }];
  const b0 = E.weekBank(E.replay(ev), '2026-10-14', '2026-10-14');
  const r = E.redistributionSuggestion(E.replay(ev), '2026-10-14', '2026-10-14');
  const ov = r.bankChanges.map(c => ({ type: 'OVERRIDE', payload: { date: '2026-10-14', mealId: c.mealId, foodId: c.foodId, qty: c.qty, kcal: c.kcal, fromBank: true } }));
  const applied = r.bankChanges.reduce((a, c) => a + c.kcal, 0);
  const s = E.replay([...ev, ...ov, { type: 'DAY_CLOSE', payload: { date: '2026-10-14', answer: 'all_plan' } }]);
  const b1 = E.weekBank(s, '2026-10-15', '2026-10-15');
  assert.ok(Math.abs((b0 - b1) - applied) <= 15, `antes ${b0}, aplicado ${applied}, después ${b1}`);
});
// ---------- recena: sugerencia proporcional (1.6.23) ----------
const recMeals = () => { const it = (foodId, unit) => ({ foodId, qty: 0, unit, role: 'fixed' });
  return [...E.DEFAULT_MEALS, { id: 'recena', name: 'Recena (opcional)', items: [it('pb2', 'g'), it('avena', 'g'), it('caseina', 'u'), it('kiwi', 'u'), it('psyllium', 'u'), it('natilla', 'u')] }]; };
const recState = (extraKcal, extraEv = []) => { const ids = E.DEFAULT_MEALS.map(m => m.id).filter(i => i !== 'cena');
  const ev = [{ type: 'INIT', ts: 0, payload: { settings: E.DEFAULT_SETTINGS, foods: E.DEFAULT_FOODS, meals: recMeals() } },
    ...ids.map(mealId => ({ type: 'MEAL_SET', payload: { date: D, mealId, status: 'confirmed' } })), { type: 'MEAL_SET', payload: { date: D, mealId: 'cena', status: 'skipped' } },
    ...(extraKcal ? [{ type: 'EXTRA', payload: { date: D, id: 'xr', name: 'fuera', kcal: extraKcal, p: 0, c: 0, f: 0 } }] : []), ...extraEv];
  return E.replay(ev); };
t('recena: con cena omitida sugiere una mezcla de TODOS sus elementos y respeta topes', () => {
  const h = E.lastMealCarbHint(recState(300), D, D);
  assert.ok(h && h.adds && h.mix && h.mealId === 'recena');
  const ids = h.items.map(x => x.foodId); assert.ok(ids.length >= 4, ids.join()); assert.ok(!ids.includes('psyllium'));
  const q = id => h.items.find(x => x.foodId === id)?.qty || 0;
  assert.ok(q('pb2') <= 36 && q('caseina') <= 1 && q('kiwi') <= 2 && q('natilla') <= 1 && q('avena') <= 120);
  assert.ok(Math.abs(h.delta - h.covered) <= 60 || h.remaining > 0, `delta ${h.delta} cubierto ${h.covered}`);
  assert.equal(h.remaining, E.round(h.delta - h.covered));
});
t('recena: reparto parejo en kcal (ningún elemento acapara)', () => {
  const h = E.lastMealCarbHint(recState(300), D, D); const ks = h.items.map(x => x.kcal);
  assert.ok(Math.max(...ks) <= 2.5 * Math.min(...ks) + 1, ks.join());
});
t('recena: si ya te pasaste no sugiere nada y es solo visual', () => {
  const s = recState(3000); const before = JSON.stringify(s);
  assert.equal(E.lastMealCarbHint(s, D, D), null); assert.equal(JSON.stringify(s), before);
});
t('recena: con asPending e ítems del panel descuenta lo ya armado', () => {
  const s = recState(300); const h0 = E.lastMealCarbHint(s, D, D);
  const items = h0.items.map(x => ({ foodId: x.foodId, qty: x.qty, unit: x.unit, role: 'fixed' }));
  const h1 = E.lastMealCarbHint(s, D, D, { asPending: 'recena', items });
  assert.ok(h1 === null || Math.abs(h1.delta) <= 90 || h1.items.every(x => x.dq <= h0.items.find(y => y.foodId === x.foodId).dq), 'tras aplicar no vuelve a sugerir lo mismo');
});

// 1.6.36: motor — freno por grasa con medias semanales, días estimados, id ligado al cambio
const mk136 = (T, wfn, ffn, extra = () => []) => {
  const st = { ...E.DEFAULT_SETTINGS, tdee0: 3300, phases: [{ from: '2026-10-01', phase: 'volumen' }] };
  const ev = [{ type: 'INIT', ts: 0, payload: { settings: st, foods: E.DEFAULT_FOODS, meals: E.DEFAULT_MEALS } }]; const s0 = E.addDays(T, -34);
  for (const d of E.range(s0, 35)) { const x = E.diffDays(d, s0); ev.push({ type: 'DAY_CLOSE', payload: { date: d, answer: 'all_plan' } }, W(d, wfn(x), ffn(x)), ...extra(d, x)); }
  return E.replay(ev);
};
t('freno por grasa: un solo escalón de bioimpedancia no frena', () => {
  const T = '2026-12-28', s = mk136(T, () => 78, x => x < 21 ? 18 : 19);
  const r = E.rollingProposal(s, T, 21);
  assert.ok(r.hist.fatPrev[0] > 0.15 && r.hist.fatPrev[1] <= 0.15, 'una sola subida semanal'); assert.ok(r.deltaKcal >= 0, 'no frena');
  assert.ok(!r.why.at(-1).includes('Freno por grasa'));
});
t('freno por grasa: dos subidas semanales seguidas → −100', () => {
  const T = '2026-12-28', s = mk136(T, () => 78, x => 18 + Math.floor(x / 7) * 0.4);
  const r = E.rollingProposal(s, T, 21);
  assert.ok(r.hist.fatPrev[0] > 0.15 && r.hist.fatPrev[1] > 0.15); assert.ok(r.deltaKcal <= -60); assert.ok(r.why.at(-1).includes('Freno por grasa'));
});
t('días con comida estimada (extras ≥ 40 %) pesan la mitad en la ingesta', () => {
  const T = '2026-12-28', base = mk136(T, () => 78, () => 18.5);
  const ext = mk136(T, () => 78, () => 18.5, (d, x) => x === 30 ? [{ type: 'MEAL_SET', payload: { date: d, mealId: 'cena', status: 'skipped' } }, { type: 'EXTRA', payload: { date: d, id: 'x' + x, name: 'Fuera', kcal: 3000, p: 0, c: 0, f: 0 } }] : []);
  const a = E.rollingProposal(base, T, 21).hist, b = E.rollingProposal(ext, T, 21).hist;
  assert.equal(b.estDays, 1); assert.equal(a.estDays, 0);
  const dv = E.dayView(ext, E.addDays(T, -4), T), nW = 20.5;
  const exp = (a.intake * 20 + 0.5 * dv.actual.kcal) / nW;
  assert.ok(Math.abs(b.intake - exp) < 1, `ingesta ponderada ${b.intake} vs ${exp}`);
});
t('el id de la propuesta incluye el cambio (un rechazo no tapa una propuesta distinta)', () => {
  const T = '2026-12-28', s = mk136(T, () => 78, () => 18.5);
  const r = E.rollingProposal(s, T, 21);
  assert.equal(r.id, 'r' + T + '-21~' + r.deltaKcal);
});
t('armar el resto: filete 250 + pasta 100–130 + pesto, gasta todo el envase de 150 g', () => {
  const F = { ...E.DEFAULT_FOODS }, r = E.solveRest(F, { remaining: 1457, protein: { foodId: 'filetemarinado', qty: 250 }, carb: { foodId: 'pasta', min: 100, max: 130, step: 10 }, filler: { foodId: 'pestofresco', pack: 150 } });
  assert.equal(r.options.length, 4);
  const o = r.options[r.best]; assert.ok(Math.abs(o.diff) <= 80, 'diff ' + o.diff); assert.ok(o.fillerG <= 150);
  for (const x of r.options) assert.ok(Math.abs(x.diff) < 250, 'opción lejos: ' + JSON.stringify(x));
  assert.equal(r.options[0].carbG, 100); assert.equal(r.options[0].fillerG, 150); assert.ok(/envase/.test(r.options[0].note));
});
t('armar el resto: sin relleno devuelve solo el efecto de cada carbo; sin cupo no da gramos negativos', () => {
  const F = { ...E.DEFAULT_FOODS }, a = E.solveRest(F, { remaining: 700, protein: { foodId: 'filetemarinado', qty: 250 }, carb: { foodId: 'pasta', min: 100, max: 120, step: 10 } });
  assert.equal(a.options.length, 3); assert.ok(a.options.every(x => x.fillerG === 0));
  const b = E.solveRest(F, { remaining: 300, protein: { foodId: 'filetemarinado', qty: 250 }, carb: { foodId: 'pasta', min: 100, max: 100 }, filler: { foodId: 'pestofresco' } });
  assert.equal(b.options[0].fillerG, 0); assert.ok(b.options[0].diff > 0);
});
t('1.6.49: la salsa de tomate de la cena sigue a la pasta al ajustar el plan (subir y bajar)', () => {
  const F = E.DEFAULT_FOODS;
  const meals = [
    { id: 'almuerzo', name: 'Almuerzo', items: [{ foodId: 'pollo', qty: 300, unit: 'g', role: 'fixed' }, { foodId: 'arroz', qty: 90, unit: 'g', role: 'carb', min: 40, max: 160, step: 10 }] },
    { id: 'cena', name: 'Cena', items: [{ foodId: 'carne', qty: 250, unit: 'g', role: 'fixed' }, { foodId: 'pasta', qty: 90, unit: 'g', role: 'carb', min: 40, max: 160, step: 10 }, { foodId: 'tomate', qty: 100, unit: 'g', role: 'fixed' }] }];
  for (const d of [150, -150, 0]) {
    const r = E.adjustMeals(F, meals, d), c = r.meals.find(m => m.id === 'cena').items;
    assert.equal(c.find(i => i.foodId === 'tomate').qty, c.find(i => i.foodId === 'pasta').qty, 'delta ' + d);
    assert.ok(r.changes.some(x => x.foodId === 'tomate'), 'el cambio de salsa figura en la propuesta, delta ' + d);
    const before = E.mealsTotal(F, meals).kcal, after = E.mealsTotal(F, r.meals).kcal;
    assert.ok(Math.abs(after - before - d) <= 60, `kcal movidas ${E.round(after - before)} vs pedidas ${d}`);
  }
  assert.equal(meals[1].items[2].qty, 100, 'no muta el plan original');
});
t('1.6.49: syncSauce y compensación de panqueques bajan la salsa con la pasta; sin salsa no toca nada', () => {
  const it = [{ foodId: 'pasta', qty: 80, unit: 'g', role: 'carb' }, { foodId: 'tomate', qty: 100, unit: 'g', role: 'fixed' }];
  assert.equal(E.syncSauce(it), true); assert.equal(it[1].qty, 80); assert.equal(E.syncSauce(it), false);
  const r = E.compensateDinner(E.DEFAULT_FOODS, [{ foodId: 'carne', qty: 250, unit: 'g', role: 'fixed', choices: ['carne'] }, { foodId: 'pasta', qty: 100, unit: 'g', role: 'carb' }, { foodId: 'tomate', qty: 100, unit: 'g', role: 'fixed' }], 200);
  assert.equal(r.items[2].qty, r.items[1].qty); assert.ok(r.items[1].qty < 100);
  const sin = [{ foodId: 'arroz', qty: 90, unit: 'g', role: 'carb' }, { foodId: 'tomate', qty: 100, unit: 'g', role: 'fixed' }];
  assert.equal(E.syncSauce(sin), false); assert.equal(sin[1].qty, 100);
});

t('glucógeno 1.6.51: un salto en los primeros días de la ventana se corrige y uno anterior a la ventana no lo tapa', () => {
  const T = '2026-12-28', start = E.addDays(T, -13); // ventana de 14 días: empieza en x = 21
  const ex = (d, x) => { const c = (x >= 10 ? 150 : 0) + (x >= 22 ? 100 : 0); return c ? [{ type: 'EXTRA', payload: { date: d, id: 'c' + x, name: 'carbos', kcal: c * 4, p: 0, c, f: 0 } }] : []; };
  const s = mk136(T, x => 78 + (x < 22 ? 0 : Math.min(4, x - 21) * 0.15), () => 18.5, ex);
  const h = E.rollingProposal(s, T, 14).hist;
  assert.equal(h.carbJump.date, E.addDays(start, 1)); assert.ok(Math.abs(h.carbJump.kg - 0.6) < 0.05);
  assert.ok(Math.abs(h.slopeWeek) < 0.05, `pendiente corregida ${h.slopeWeek}`);
  const h21 = E.rollingProposal(s, T, 21).hist;
  assert.equal(h21.carbJump.date, E.addDays(start, 1), 'la ventana de 21 días ve el mismo salto');
});
t('1.6.54: cena con pasta+salsa y me pasé mucho → pasta y salsa a 0 juntas; aviso de proteína según lo que falte', () => {
  const cena = { id: 'cena', name: 'Cena', items: [{ foodId: 'carne', qty: 250, unit: 'g', role: 'fixed', choices: ['carne', 'pollo'] }, { foodId: 'pasta', qty: 80, unit: 'g', role: 'carb', min: 40, max: 160, step: 10 }, { foodId: 'tomate', qty: 80, unit: 'g', role: 'fixed' }, { foodId: 'jugomerc', qty: 100, unit: 'g', role: 'fixed' }] };
  const meals = E.DEFAULT_MEALS.filter(m => m.id !== 'cena').concat([cena]);
  const others = meals.filter(m => m.id !== 'cena').map(m => m.id);
  const mk = extra => E.replay([init(), { type: 'VERSION', payload: { id: 'v9', effectiveFrom: '2026-10-12', meals } }, ...others.map(mealId => ({ type: 'MEAL_SET', payload: { date: D, mealId, status: 'confirmed' } })), { type: 'EXTRA', payload: { date: D, id: 'x1', name: 'dulces', kcal: extra, p: 0, c: 0, f: 0 } }]);
  const h = E.lastMealCarbHint(mk(900), D, D);
  const pa = h.items.find(x => x.foodId === 'pasta'), to = h.items.find(x => x.foodId === 'tomate');
  assert.equal(pa.qty, 0); assert.equal(to.qty, 0, 'la salsa baja con la pasta');
  assert.ok(h.over, 'aún te pasás sin carbos → hay consejo'); assert.ok(h.over.protG > 40); assert.ok(h.over.restItems.includes('jugomerc'));
  assert.equal(typeof h.over.eatProtein, 'boolean');
  const s2 = mk(150), h2 = E.lastMealCarbHint(s2, D, D);   // exceso chico: alcanza con bajar algo de pasta (y su salsa)
  const p2 = h2.items.find(x => x.foodId === 'pasta'), t2 = h2.items.find(x => x.foodId === 'tomate');
  assert.ok(p2.qty > 0 && p2.qty < 80); assert.equal(t2.qty, p2.qty); assert.ok(!h2.over);
});
console.log(`\n${n} pruebas OK`);
