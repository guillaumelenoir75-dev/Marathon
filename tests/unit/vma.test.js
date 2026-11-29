// Test VMA « demi-Cooper » : calculs, placement dans le plan (MAJ le plan), résultat → niveau et allures
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');

const RACE = { name: 'Semi test', course: 'Semi-marathon', date: '2027-03-07', km: 21.1, objectif: '1:30:00' };
const plain = (x) => JSON.parse(JSON.stringify(x));

test('VMA = distance / 100, niveau, cible, allures en % de VMA, tour Strava de 6 min', () => {
  const app = loadApp({ now: '2026-11-29T09:00:00+01:00', race: RACE });
  assert.equal(app.vmaOf(1650), 16.5); assert.equal(app.vmaOf(1700), 17);
  assert.ok(Math.abs(app.vmaVdot(1700) - 51.8) < 0.3, 'Daniels sur 6 min : ' + app.vmaVdot(1700));
  const t48 = app.vmaTarget(48), t50 = app.vmaTarget(50);
  assert.ok(t48 >= 1610 && t48 <= 1660, 'niveau 48 → ' + t48); assert.ok(t50 > t48 && t50 <= 1720, 'niveau 50 → ' + t50);
  assert.equal(app.vmaTarget(null), null);
  const Z = plain(app.vmaZones(17)), semi = Z.find((z) => z.k === 'semi'), ef = Z.find((z) => z.k === 'ef');
  assert.equal(semi.fast, "4'01"); assert.equal(semi.slow, "4'09"); assert.equal(ef.slow, "5'26");
  assert.equal(app.vmaFromLaps([{ duree_sec: 600, distanceKm: 2.2 }, { duree_sec: 360, distanceKm: 1.66 }, { duree_sec: 180, distanceKm: 0.4 }]), 1660);
  assert.equal(app.vmaFromLaps([{ duree_sec: 355, distanceKm: 1.6 }]), 1620, 'ramené à 6 min pile');
  assert.equal(app.vmaFromLaps([{ duree_sec: 600, distanceKm: 2.2 }]), null);
  assert.match(app.vmaFormLine(1650), /^→ VMA 16,5 km\/h · 3'38\/km · semi ~4'12\/km$/);
});

test('MAJ le plan place le test sur la séance de VMA la mieux placée, pas la veille d\'une sortie longue', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 46, 48, 50, 40, 44, 46, 48, 50, 40, 36, 30, 20], start: '2026-11-23' });
  const app = loadApp({ now: '2026-11-29T09:00:00+01:00', state: st, race: RACE });
  const a = app.prAnalyze(), p = a.proposals.find((x) => x.kind === 'vmatest');
  assert.ok(p, 'proposé : ' + a.proposals.map((x) => x.kind).join(','));
  assert.equal(p.key, 'extra_w2_s1', 'mercredi de la semaine prochaine (séance de qualité)');
  assert.equal(p.after.t, 'VMA · test demi-Cooper'); assert.match(p.after.d, /6 min à fond/); assert.match(app.vmaSession(48).d, /vise ~1 6\d0 m, 3'\d\d\/km/);
  assert.equal(app.paLine(p).t, 'Test VMA : demi-Cooper (6 min à fond)'); assert.equal(app.paChip(p).t, 'Test VMA');
  assert.equal(a.proposals.filter((x) => x.kind === 'test').length, 0, 'pas de test 5 km en même temps');
  // appliqué : plus reproposé, la séance n'a pas de version pro, pas de test 5 km
  app.prApplyChanges([p], { kind: 'vmatest', at: 'x' });
  const a2 = app.prAnalyze();
  assert.deepEqual(plain(a2.proposals).filter((x) => x.kind === 'vmatest' || x.kind === 'test' || x.key === 'extra_w2_s1').map((x) => x.kind + ':' + x.field + ':' + x.key), []);
  const s = app.prSessions(app.ctx.state).find((x) => x.key === 'extra_w2_s1');
  assert.equal(app.vmaIsTest(s), true); assert.equal(app.slChoosable(s, '2026-11-29'), false);
  // trop près de la course (6 semaines) : rien
  const app3 = loadApp({ now: '2026-11-29T09:00:00+01:00', state: synthPlan({ km: [30, 34, 38, 30], start: '2026-11-23' }), race: Object.assign({}, RACE, { date: '2027-01-03' }) });
  assert.equal(app3.prAnalyze().proposals.filter((x) => x.kind === 'vmatest').length, 0);
});

test('résultat saisi : repère du niveau (ramené à l\'endurance), envoyé au Coach, test suivant dans ~7 semaines', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 46, 48, 50, 40, 44, 46, 48, 50, 40, 36, 30, 20], start: '2026-11-23' });
  const k = 'extra_w2_s1', x = JSON.parse(st[k]);
  x.d = 'VMA · test demi-Cooper|20 min EF · 6 min à fond · 15 min EF'; x.type = 'frac'; st[k] = JSON.stringify(x);
  st[k + '_done'] = true; st[k + '_km'] = 8; st[k + '_perf'] = JSON.stringify({ date: x.sched_date, pace: "4'40", vma: { m: 1650, vma: 16.5, hr: 186 }, rpe: 10 });
  const app = loadApp({ now: '2026-12-04T09:00:00+01:00', state: st, race: RACE });
  const T = plain(app.vmaTests(app.ctx.state, '2026-12-04'));
  assert.equal(T.length, 1); assert.equal(T[0].vma, 16.5); assert.equal(T[0].hr, 186);
  const f = app.prFitness(app.ctx.state), src = f.sources.find((s) => s.cat === 'VMA');
  assert.ok(src && Math.abs(src.vdot - (app.vmaVdot(1650) - app.VMA_ENDUR)) < 0.01, 'repère ramené à l\'endurance');
  assert.ok(Math.abs(f.vdot - src.vdot) < 2.1, 'niveau ' + f.vdot);
  const C = plain(app.vmaCoach(app.ctx.state, '2026-12-04'));
  assert.equal(C.vma_kmh, 16.5); assert.equal(C.allure_vma, "3'38"); assert.match(C.allures.semi, /^4'\d\d – 4'\d\d$/);
  assert.equal(app.paAbsorb(app.prSessions(app.ctx.state).find((s) => s.key === k), app.ctx.state), null, 'à fond par définition : pas « dure »');
  assert.equal(app.prAnalyze().proposals.filter((p) => p.kind === 'vmatest').length, 0, 'pas avant ~7 semaines');
  // test fait ailleurs
  app.ctx.state._vma_manual = [{ date: '2026-12-01', m: 1600 }];
  assert.equal(app.vmaTests(app.ctx.state, '2026-12-04').length, 2);
});
