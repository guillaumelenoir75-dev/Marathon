// Plan plus simple : petits recalages faits pour toi (3), valider depuis l'accueil (2), pastille sur la séance (4),
// un rendez-vous par semaine (5), relevé des écrans du plan (6)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');

const TODAY = '2026-11-09';   // lundi
const TEMPO = "3 km EF · 3 × 8 min à 4'35 — 4'40 /km · récup 2 min";
const pace = (k, after, date) => ({ key: k, w: 3, date: date || '2026-11-11', field: 'detail', title: 'Tempo 3×8 min', type: 'tempo', before: TEMPO, after: after });

test('pastille de la séance : courte, avec le sens', () => {
  const app = loadApp({ now: TODAY + 'T09:00:00+01:00' });
  const c = (p) => { const x = app.paChip(p); return x.dir + ' | ' + x.t; };
  assert.equal(c(pace('a', "3 km EF · 3 × 8 min à 4'31 — 4'36 /km · récup 2 min")), "up | 4'31 — 4'36/km (−4 s)");
  assert.equal(c({ field: 'km', before: 14, after: 16 }), 'up | 16 km (+2)');
  assert.equal(c({ field: 'km', before: 8, after: 7.5 }), 'down | 7,5 km (−0,5)');
  assert.equal(c({ field: 'date', before: '2026-11-11', after: '2026-11-13' }), 'move | Déplacée au vendredi');
  assert.equal(c({ field: 'session', kind: 'pick', sub: 'pro', advice: true, after: { t: 'x' } }), 'lib | Pro conseillée');
  assert.equal(c({ field: 'session', kind: 'ladder', delta: 1, after: { t: 'x' } }), 'up | Un cran plus dur');
  const M = app.paChgMap([{ key: 'k1', field: 'km', before: 8, after: 9 }, { key: 'k1', field: 'detail', before: TEMPO, after: TEMPO }]);
  assert.equal(M.k1.t, '9 km (+1)', 'une pastille par séance : le 1er changement');
});

test('petits recalages : allure ±5 s/km, ±1 km seulement ; jamais ce qui a été annulé', () => {
  const app = loadApp({ now: TODAY + 'T09:00:00+01:00' });
  assert.equal(app.paIsSmall(pace('a', "3 km EF · 3 × 8 min à 4'31 — 4'36 /km · récup 2 min")), true);
  assert.equal(app.paIsSmall(pace('a', "3 km EF · 3 × 8 min à 4'25 — 4'30 /km · récup 2 min")), false, '10 s/km : à décider');
  assert.equal(app.paIsSmall({ key: 'b', date: '2026-11-12', field: 'km', before: 8, after: 9 }), true);
  assert.equal(app.paIsSmall({ key: 'b', date: '2026-11-12', field: 'km', before: 8, after: 10 }), false);
  assert.equal(app.paIsSmall({ key: 'b', date: '2026-11-12', field: 'km', before: 8, after: 9, kind: 'whoop' }), false, 'fatigue : expliquée');
  assert.equal(app.paIsSmall({ key: 'b', date: '2026-11-12', field: 'date', before: '2026-11-12', after: '2026-11-13' }), false, 'un déplacement se décide');
  assert.equal(app.paIsSmall({ key: 'b', date: '2026-11-12', field: 'km', before: 8, after: 9, src: 'coach' }), false);
  const P = [pace('extra_w3_s1', "3 km EF · 3 × 8 min à 4'31 — 4'36 /km · récup 2 min"), { key: 'extra_w3_s0', date: '2026-11-09', field: 'km', before: 8, after: 9 },
    { key: 'extra_w9_s0', date: '2026-12-30', field: 'km', before: 8, after: 9 }];
  const st = { _plan_reviews: [{ date: '2026-10-01', undone: '2026-10-02', changes: [{ ref: 'extra_w3_s0', field: 'km' }] }] };
  assert.deepEqual(app.paSmallSel({ proposals: P }, TODAY, st).map((p) => p.key), ['extra_w3_s1'], 'annulé une fois = plus refait ; au-delà de 4 semaines = plus tard');
  const st2 = { _plan_reviews: [{ date: '2026-11-06', changes: [{ ref: 'extra_w3_s1', field: 'detail' }] }] };
  assert.equal(app.paSmallSel({ proposals: P.slice(0, 1) }, TODAY, st2).length, 0, 'ajustée il y a moins de 7 jours');
});

test('petits recalages appliqués une fois par jour, annulables ; pilote en « suggest » = rien', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 30, 20] });
  const app = loadApp({ now: '2026-11-28T09:00:00+01:00', state: st });
  const k = 'extra_w6_s1', date = JSON.parse(st[k]).sched_date;
  app.ctx._prPrefetchDone = true;
  app.ctx.prAnalyze = () => ({ fit: { vdot: 50 }, opt: { today: '2026-11-28' }, proposals: [pace(k, "3 km EF · 3 × 8 min à 4'31 — 4'36 /km · récup 2 min", date), pace('extra_w7_s1', "3 km EF · 3 × 8 min à 4'20 — 4'25 /km", JSON.parse(st.extra_w7_s1).sched_date)] });
  const S = app.paSmallAuto();
  assert.equal(S.n, 1); assert.match(JSON.parse(app.ctx.state[k]).d, /4'31 — 4'36/);
  assert.match(JSON.parse(app.ctx.state.extra_w7_s1).d, /4'35 — 4'40/, '10 s/km : pas touché');
  assert.equal(app.ctx.state._plan_reviews.slice(-1)[0].kind, 'small');
  assert.equal(app.paSmallAuto(), null, 'une fois par jour');
  assert.ok(app.paSmallNow(app.ctx.state, '2026-11-30'), 'affiché sur la carte 7 jours');
  assert.equal(app.paSmallNow(app.ctx.state, '2026-12-06'), null);
  app.paSmallUndo();
  assert.match(JSON.parse(app.ctx.state[k]).d, /4'35 — 4'40/, 'annulé');
  assert.equal(app.paSmallNow(app.ctx.state, '2026-11-28'), null);
  const st3 = Object.assign(synthPlan({ km: [30, 34, 38, 40, 42, 44, 30, 20] }), { _autopilot: 'suggest' });
  const app3 = loadApp({ now: '2026-11-28T09:00:00+01:00', state: st3 }); app3.ctx._prPrefetchDone = true; app3.ctx.prAnalyze = app.ctx.prAnalyze;
  assert.equal(app3.paSmallAuto(), null);
});

test('valider depuis l\'accueil : tout ce que MAJ le plan coche, semaine prochaine validée, annulable', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 30, 20] });
  const app = loadApp({ now: '2026-11-28T09:00:00+01:00', state: st });
  const k = 'extra_w6_s0', date = JSON.parse(st[k]).sched_date;
  app.ctx.prAnalyze = () => ({ fit: { vdot: 50 }, opt: { today: '2026-11-28' }, nextWeek: { from: '2026-11-30', to: '2026-12-06', km: 40, props: [] },
    proposals: [{ key: k, w: 5, date: date, field: 'km', title: 'Footing EF', type: 'ef', before: JSON.parse(st[k]).km, after: JSON.parse(st[k]).km + 2 }] });
  const km0 = JSON.parse(st[k]).km;
  assert.equal(app.planCardApply(), 1);
  assert.equal(JSON.parse(app.ctx.state[k]).km, km0 + 2);
  assert.equal(app.ctx.state._week_ok, '2026-11-30');
  const at = app.ctx.state._plan_reviews.slice(-1)[0].at;
  app.ctx.planCardUndo(at);
  assert.equal(JSON.parse(app.ctx.state[k]).km, km0, 'annulé');
});

test('un rendez-vous par semaine : en semaine la carte se tait, sauf urgence', () => {
  const app = loadApp({ now: TODAY + 'T09:00:00+01:00' });
  const later = [{ key: 'c', date: '2026-11-13', field: 'km', before: 8, after: 9 }];
  assert.equal(app.paCalm({ fit: {}, opt: {} }, later, null, '2026-11-09'), true, 'lundi, changement vendredi');
  assert.equal(app.paCalm({ fit: {}, opt: {} }, later, null, '2026-11-12'), false, 'jeudi : le changement est demain');
  assert.equal(app.paCalm({ fit: {}, opt: {} }, later, null, '2026-11-14'), false, 'samedi : la carte complète');
  assert.equal(app.paCalm({ fit: {}, opt: {}, whoop: { tired: true } }, later, null, '2026-11-09'), false, 'récup basse');
  assert.equal(app.paCalm({ fit: {}, opt: {} }, later, { n: 2 }, '2026-11-09'), false, 'le Coach propose autre chose');
  assert.equal(app.paCalm({ fit: {}, opt: {}, goalCheck: { dir: 'up' } }, later, null, '2026-11-09'), false);
});

test('relevé des écrans du plan dans le diagnostic', () => {
  const app = loadApp({ now: TODAY + 'T09:00:00+01:00' });
  const d = { since: '2026-11-01', c: { openPlanReview: [5, '2026-11-08'], openPlanEvolution: [1, '2026-11-03'] } };
  const P = JSON.parse(JSON.stringify(app.usagePlan(d)));
  assert.equal(P[0].t, 'MAJ le plan'); assert.equal(P[0].n, 5);
  assert.match(app.usagePlanText(d), /^Écrans du plan : MAJ le plan ×5, Comprendre ton plan ×1, .*Ma saison jamais/);
  assert.match(app.stReportText({ plan: app.usagePlanText(d) }), /Écrans du plan/);
});

test('séances inversées à la demande : 5 km rapide du 10 déc. ↔ 5 × 800 m de la semaine suivante, une fois, même si la séance du jour est validée', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 30, 20], start: '2026-12-07' });
  const ka = 'extra_w1_s1', kb = 'extra_w2_s1';
  st[ka] = JSON.stringify(Object.assign(JSON.parse(st[ka]), { sched_date: '2026-12-10', sched_day: 4 }));
  st[ka] = JSON.stringify(Object.assign(JSON.parse(st[ka]), { d: '10 km dont 5 km rapide|2 km EF · 5 km à 4\'00/km · 3 km EF', km: 10, type: 'tempo' }));
  st[kb] = JSON.stringify(Object.assign(JSON.parse(st[kb]), { d: 'Fractionné 5 × 800 m|3 km EF · 5 × 800 m à 3\'45/km · 2 km EF', km: 9, type: 'frac' }));
  st[ka + '_done'] = true; st[ka + '_km'] = '9.1';
  const app = loadApp({ now: '2026-12-10T19:00:00+01:00', state: st });
  assert.equal(app.paSwapOnce(app.ctx.state, '2026-12-09'), null, 'pas avant le jour');
  const r = app.paSwapOnce(app.ctx.state, '2026-12-10');
  assert.ok(r, 'inversées');
  const A = JSON.parse(app.ctx.state[ka]), B = JSON.parse(app.ctx.state[kb]);
  assert.match(A.d, /^Fractionné 5 × 800 m\|/); assert.equal(A.type, 'frac'); assert.equal(A.km, 9); assert.equal(A.sched_date, '2026-12-10');
  assert.match(B.d, /^10 km dont 5 km rapide\|/); assert.equal(B.type, 'tempo'); assert.equal(B.km, 10);
  assert.equal(app.ctx.state._plan_reviews.slice(-1)[0].kind, 'swap');
  assert.equal(app.paSwapOnce(app.ctx.state, '2026-12-11'), null, 'une fois');
});
