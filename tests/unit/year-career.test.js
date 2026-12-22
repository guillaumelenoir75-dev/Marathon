// « Ton année en story » (year-ui.js) et « Ta carrière de coureur » (career-ui.js)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('../helpers/frontend');
const J = (x) => JSON.parse(JSON.stringify(x));
const add = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

// historique Strava de 2025 et 2026 : 3 sorties par semaine (une longue), une pause de 4 semaines en 2025, deux 10 km
function hist(){
  const H = {}; let id = 1;
  for (let d = '2025-03-03'; d <= '2026-12-18'; d = add(d, 1)) {
    const wd = new Date(d + 'T12:00:00').getDay();
    if (d >= '2025-07-01' && d < '2025-07-29') continue;                       // pause d'été
    if (![1, 3, 6].includes(wd)) continue;
    const km = wd === 6 ? (d.startsWith('2026-10') ? 24 : 16) : 8, mv = Math.round(km * 330);
    H[id++] = { d, t: wd === 1 ? '06:40' : '18:30', km, mv, el: mv + 30, hr: 142, n: wd === 6 ? 'Sortie longue' : 'Footing', w: 0 };
  }
  H[id++] = { d: '2025-11-09', t: '10:00', km: 10, mv: 2520, el: 2530, hr: 172, n: '10 km de la Toussaint', w: 1 };
  H[id++] = { d: '2026-11-22', t: '10:00', km: 10, mv: 2420, el: 2421, hr: 174, n: 'Novemb\'Run', w: 1 };
  return H;
}
function app0(now){ const st = { plan_start_date: '2026-11-30', _plan_engine: 'generated' }, app = loadApp({ now: now || '2026-12-22T10:00:00+01:00', state: st }); app.setStrava(hist()); return { st, app }; }

test('ton année en story : km, heures, mois le plus chargé, plus longue sortie, course et record, série, écrans', () => {
  const { st, app } = app0();
  const D = J(app.yrData(st, 2026, '2026-12-22'));
  assert.equal(D.year, 2026); assert.ok(D.n > 140, 'sorties ' + D.n); assert.ok(D.km > 1500, 'km ' + D.km);
  assert.equal(D.months.length, 12); assert.equal(D.top.m, 9, 'octobre, le mois des longues de 24 km');
  assert.equal(D.longest.km, 24);
  assert.equal(D.races.length, 1); assert.equal(D.races[0].pr, true, 'Novemb\'Run plus rapide que le 10 km de 2025');
  assert.ok(D.streak >= 40, 'série de semaines ' + D.streak);
  assert.ok(D.early && D.early.m === 400, 'sortie la plus matinale à 6h40');
  assert.ok(D.trip && D.trip.km <= D.km);
  const S = J(app.yrSlides(D, 'Guillaume'));
  assert.deepEqual(S.map((x) => x.k), ['intro', 'km', 'time', 'month', 'long', 'races', 'level', 'streak', 'early', 'end'].filter((k) => S.some((x) => x.k === k)));
  assert.equal(S[0].big, '2026'); assert.match(S[0].sub, /^Guillaume, voici ton année en \d+ sorties\.$/);
  assert.match(S.find((x) => x.k === 'races').lines[0], /^🏆 Novemb'Run · 40:2\d · 22 novembre$/);
  // 2025 : pas de record « battu », la 1re course compte comme record
  const D5 = J(app.yrData(st, 2025, '2026-12-22')); assert.equal(D5.races.length, 1); assert.equal(D5.races[0].pr, true);
});
test('ton année en story : proposée sur l\'accueil du 15 déc. au 31 janv., tant qu\'elle n\'a pas été ouverte', () => {
  const { st, app } = app0();
  assert.equal(app.yrShow('2026-12-10', st), null);
  assert.equal(app.yrShow('2026-12-15', st), 2026);
  assert.equal(app.yrShow('2027-01-20', st), 2026);
  assert.equal(app.yrShow('2027-02-01', st), null);
  st._yr_seen = { 2026: '2026-12-22' }; assert.equal(app.yrShow('2026-12-23', st), null);
});
test('ta carrière : totaux, 1re sortie, jalons, pause, records et barres, niveau, années', () => {
  const { st, app } = app0();
  const D = J(app.crData(st, '2026-12-22'));
  assert.equal(D.first, '2025-03-03'); assert.ok(D.km > 2500);
  assert.deepEqual(D.years.map((y) => y.y), [2026, 2025]);
  const k = (x) => D.ev.filter((e) => e.k === x);
  assert.ok(k('km').some((e) => /^1\s?000e km$/.test(e.t)), J(k('km')));
  assert.ok(k('runs').some((e) => e.t === '100e sortie'));
  assert.ok(k('pause').some((e) => /^Pause de 4 semaines$/.test(e.t) && e.date === '2025-06-30'), J(k('pause')));
  const pr = k('pr'); assert.equal(pr.length, 2); assert.match(pr[1].t, /^Record 10 km : 40:2\d$/); assert.match(pr[1].s, /−1:4\d$/);
  assert.ok(k('bar').some((e) => e.t === '1re fois sous 42 min au 10 km'), J(k('bar')));
  assert.deepEqual(k('bar').map((e) => e.t), ['1re fois sous 45 min au 10 km', '1re fois sous 42 min au 10 km'], 'une seule barre par course');
  assert.ok(D.records['10 km'] && D.records['10 km'].n === 2);
  assert.equal(D.ev[0].k, 'first');
  assert.ok(D.level.length >= 10, 'niveau mois par mois ' + D.level.length);
  // aucune sortie : rien
  const st2 = {}, app2 = loadApp({ now: '2026-12-22T10:00:00+01:00', state: st2 });
  assert.equal(J(app2.crData(st2, '2026-12-22')).n, 0);
});
