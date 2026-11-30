// Probabilité de faire ton objectif : niveau prévu le jour J ± incertitude, corrigé de ce que tu fais vraiment
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');
const plain = (x) => JSON.parse(JSON.stringify(x));
const RACE = { name: 'Semi test', course: 'Semi-marathon', date: '2027-03-07', km: 21.1, objectif: '1:30:00' };

function setup(done){
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 46, 48, 50, 40, 44, 46, 48, 50, 40, 36, 30, 20], start: '2026-11-02' });
  st.record_10km = '41:30'; st._records = { '10 km': { date: '2026-10-25' } }; st.target_time = '1:30:00';
  // séances des 4 dernières semaines faites (ou non)
  Object.keys(st).filter((k) => /^extra_w\d+_s\d+$/.test(k)).forEach((k) => { const x = JSON.parse(st[k]); if(x.sched_date < '2026-12-04' && done(x)){ st[k + '_done'] = true; st[k + '_km'] = x.km; st[k + '_perf'] = JSON.stringify({ date: x.sched_date }); } });
  const app = loadApp({ now: '2026-12-04T09:00:00+01:00', state: st, race: RACE });
  return app;
}

test('loi normale', () => {
  const app = loadApp({ now: '2026-12-04T09:00:00+01:00', race: RACE });
  assert.ok(Math.abs(app.gpPhi(0) - 0.5) < 1e-6); assert.ok(Math.abs(app.gpPhi(1.28) - 0.9) < 0.002); assert.ok(Math.abs(app.gpPhi(-1.28) - 0.1) < 0.002);
});

test('chances : fourchette, temps voisins, régularité qui pèse, leviers', () => {
  const app = setup(() => true), G = plain(app.goalProb(app.prAnalyze(), app.ctx.state));
  assert.ok(G && G.p >= 0 && G.p <= 100, JSON.stringify(G));
  assert.ok(G.lo < G.time && G.time < G.hi, 'fourchette autour du temps prévu');
  assert.ok(G.table.every((r, i) => !i || r.p >= G.table[i - 1].p), 'plus de chances pour un temps plus lent');
  assert.equal(G.table[1].sec, 5400); assert.equal(G.table[1].p, G.p);
  assert.equal(G.reg, 1); assert.equal(G.factors.find((f) => f.k === 'reg').d, 0);
  // une séance sur deux sautée : la probabilité baisse, « tenir ton plan » devient un levier
  const app2 = setup((x) => x.type !== 'tempo' && x.type !== 'long'), G2 = plain(app2.goalProb(app2.prAnalyze(), app2.ctx.state));
  assert.ok(G2.reg < 0.9 && G2.p < G.p, G.p + ' → ' + G2.p);
  assert.ok(G2.levers.some((l) => /Tenir ton plan/.test(l.t) && l.p > 0));
  assert.ok(G2.levers.some((l) => /Rater une séance clé/.test(l.t) && l.p < 0));
});

test('relevé du jour et tendance sur 7 jours ; rien sans objectif', () => {
  const app = setup(() => true), G = app.goalProb(app.prAnalyze(), app.ctx.state);
  app.ctx.state._goal_prob = { '2026-11-26': 40 };
  app.ctx.gpStore(G);
  assert.equal(app.ctx.state._goal_prob['2026-12-04'], G.p);
  assert.equal(app.gpTrend('2026-12-04'), 40);
  app.ctx.state.target_time = ''; app.ctx.prHistoryChanged();
  assert.equal(app.goalProb(app.prAnalyze(), app.ctx.state), null);
});

test('historique arrivé après coup (prépas, Strava) : temps prévu refait tout de suite, pas gardé', () => {
  const vm = require('vm');
  const app = setup(() => true), P1 = app.predRace('Semi-marathon');
  app.ctx.state.record_10km = '39:30'; app.ctx.prHistoryChanged();
  assert.equal(app.predRace('Semi-marathon').sec, P1.sec, 'gardé quelques secondes tant que rien n\'est arrivé');
  vm.runInContext('_prHistGen++', app.ctx);
  assert.ok(app.predRace('Semi-marathon').sec < P1.sec, 'refait dès que l\'historique change');
});
