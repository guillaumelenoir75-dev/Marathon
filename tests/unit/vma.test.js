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

test('fiabilité du test : pas à fond (FC), FC max dépassée, départ trop rapide (tours), GPS improbable, chaleur', () => {
  const app = loadApp({ now: '2026-12-04T09:00:00+01:00', race: RACE });
  const st = { fc_max: 190 };
  const C1 = plain(app.vmaCheck({ m: 1650, meq: 1650, vdot: app.vmaVdot(1650), hr: 168 }, st));
  assert.deepEqual(C1.flags.map((f) => f.k), ['sub']); assert.equal(C1.pen, 1); assert.equal(C1.doubt, true);
  assert.deepEqual(plain(app.vmaCheck({ m: 1650, meq: 1650, vdot: app.vmaVdot(1650), hr: 195 }, st)).flags.map((f) => f.k), ['fcmax']);
  const laps = [{ duree_sec: 600, distanceKm: 2 }, { duree_sec: 80, distanceKm: 0.4 }, { duree_sec: 86, distanceKm: 0.4 }, { duree_sec: 88, distanceKm: 0.4 }, { duree_sec: 92, distanceKm: 0.4 }, { duree_sec: 30, distanceKm: 0.12 }, { duree_sec: 900, distanceKm: 2.5 }];
  const C2 = plain(app.vmaCheck({ m: 1650, meq: 1650, vdot: app.vmaVdot(1650), hr: 186, laps: laps }, st));
  assert.ok(C2.flags.some((f) => f.k === 'fade'), JSON.stringify(C2)); assert.equal(C2.doubt, false, 'départ rapide : un conseil, pas un test faux');
  const C3 = plain(app.vmaCheck({ m: 1900, meq: 1900, vdot: app.vmaVdot(1900), hr: 186 }, st, 46));
  assert.ok(C3.flags.some((f) => f.k === 'gps')); assert.equal(C3.pen, 1.5);
  assert.equal(plain(app.vmaCheck({ m: 1900, meq: 1900, vdot: app.vmaVdot(1900), hr: 186, ok: true }, st, 46)).pen, 0, 'distance confirmée');
  // chaleur : distance ramenée au frais
  const s2 = synthPlan({ km: [30, 34, 38, 40, 42, 44, 46, 48, 50, 40, 44, 46, 48, 50, 40, 36, 30, 20], start: '2026-11-23' });
  const k = 'extra_w2_s1', x = JSON.parse(s2[k]); x.d = 'VMA · test demi-Cooper|6 min à fond'; x.type = 'frac'; s2[k] = JSON.stringify(x);
  s2[k + '_done'] = true; s2[k + '_perf'] = JSON.stringify({ date: x.sched_date, vma: { m: 1600 }, meteo: { temperature: 28, humidite: 70, vent_kmh: 5 } });
  const app2 = loadApp({ now: '2026-12-04T09:00:00+01:00', state: s2, race: RACE });
  const T = plain(app2.vmaTests(app2.ctx.state, '2026-12-04'))[0];
  assert.ok(T.wx > 0 && T.meq > 1600, JSON.stringify(T)); assert.equal(T.vma, app2.vmaOf(T.meq));
});

test('VMA récente et fiable : fractionnés en % de VMA ; VMA comparée à tes courses (endurance ou vitesse) ; temps de passage', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 46, 48, 50, 40, 44, 46, 48, 50, 40, 36, 30, 20], start: '2026-11-23' });
  st.record_10km = '45:00'; st._records = { '10 km': { date: '2026-11-22' } }; st.fc_max = 190;
  const k = 'extra_w2_s1', x = JSON.parse(st[k]); x.d = 'VMA · test demi-Cooper|6 min à fond'; x.type = 'frac'; st[k] = JSON.stringify(x);
  st[k + '_done'] = true; st[k + '_perf'] = JSON.stringify({ date: x.sched_date, vma: { m: 1750, hr: 186 } });
  const app = loadApp({ now: '2026-12-04T09:00:00+01:00', state: st, race: RACE });
  const F = plain(app.vmaFresh(app.ctx.state, '2026-12-04')); assert.equal(F.vma, 17.5);
  const E = plain(app.vmaEndurance(app.ctx.state, '2026-12-04'));
  assert.equal(E.kind, 'endurance', JSON.stringify(E)); assert.ok(E.idx >= 3.5);
  const ctx = app.slCtx(app.ctx.state, { today: '2026-12-04' });
  assert.equal(Math.round((ctx.P.V[0] + ctx.P.V[1]) / 2), Math.round(3600 / 17.5), 'allure VMA de la bibliothèque = VMA mesurée');
  assert.ok(plain(app.slProfile(app.ctx.state, app.prAnalyze())).focus.includes('specifique'), 'priorité endurance spécifique');
  assert.deepEqual(plain(app.vmaSplits(1650)), { p200: 44, p400: 87, km: "3'38" });
  // test douteux (FC basse) : pas de réglage des fractionnés sur cette VMA
  st[k + '_perf'] = JSON.stringify({ date: x.sched_date, vma: { m: 1750, hr: 150 } }); app.setState(st); app.ctx.prHistoryChanged(); app.ctx.prHistoryChanged();
  assert.equal(app.vmaFresh(app.ctx.state, '2026-12-04'), null);
  const C = plain(app.vmaCoach(app.ctx.state, '2026-12-04')); assert.equal(C.douteux, true); assert.ok(C.fiabilite.length >= 1); assert.ok(C.cible_m > 1400);
});

test('test VMA en 3 séances le jeudi : échauffement, demi-Cooper seul, retour au calme ; validation de chaque partie, analyses d\'endurance sans les parties', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 46, 48, 50, 40, 44, 46, 48, 50, 40, 36, 30, 20], start: '2026-11-23' });
  const app = loadApp({ now: '2026-11-30T09:00:00+01:00', state: st, race: RACE });
  app.ctx._prPrefetchDone = true; app.ctx.isAdmin = () => true;
  const p = app.prAnalyze().proposals.find((x) => x.kind === 'vmatest');
  app.prApplyChanges([p], { kind: 'vmatest', at: 'x' });
  app.ctx.state[p.key + '_sched'] = JSON.stringify({ time: '18:00' });
  const s0 = app.prSessions(app.ctx.state).find((x) => x.key === p.key);
  assert.ok(app.prApplyChanges(app.vmaSplitChanges(app.ctx.state, s0, '2026-12-03', 48), { kind: 'vmasplit', at: 'y' }).n, 'découpé');
  const day = app.prSessions(app.ctx.state).filter((s) => s.date === '2026-12-03' && !s.skip);
  assert.deepEqual(plain(day.map((s) => s.title + ' · ' + s.type + ' · ' + s.kmPlan)), ['Échauffement · test VMA · ef · 5', 'VMA · test demi-Cooper · frac · ' + day[1].kmPlan, 'Retour au calme · test VMA · ef · 2.5']);
  assert.ok(day[1].kmPlan >= 1.5 && day[1].kmPlan <= 1.8, 'km du test ≈ cible : ' + day[1].kmPlan);
  assert.equal(day[1].x.sched_time, '18:35'); assert.equal(day[2].x.sched_time, '18:45');
  assert.match(day[1].detail, /6 min à fond.*activité à part/);
  assert.equal(app.vmaIsTest(day[1]), true); assert.equal(app.vmaIsPart(day[0]), true); assert.equal(app.vmaIsPart(day[1]), false);
  assert.equal(app.prTitleFor(day[0].title, day[0].detail, 'ef'), 'Échauffement · test VMA', 'titre gardé');
  assert.equal(day.some((s) => app.slChoosable(s, '2026-11-30')), false, 'ni version pro');
  assert.equal(app.ctx.state._plan_reviews.slice(-1)[0].kind, 'vmasplit');
  // une activité Strava par partie : chacune rattachée à la bonne séance
  const m = (km, mv) => { const r = app.avMatch(app.ctx.state, { id: 'a' + km, sp: 'Run', km: km, mv: mv, date: '2026-12-03' }, '2026-12-03'); return r.s ? r.s.title : r.reason; };
  assert.equal(m(1.68, 360), 'VMA · test demi-Cooper');
  assert.equal(m(5.1, 1750), 'Échauffement · test VMA');
  assert.equal(m(2.6, 900), 'Retour au calme · test VMA');
  assert.equal(app.avFillPick(app.ctx.state, day[1].key, [{ id: '1', sp: 'Run', km: 5.1, mv: 1750, date: '2026-12-03' }, { id: '2', sp: 'Run', km: 1.68, mv: 358, date: '2026-12-03' }], '2026-12-03').act.id, '2');
  assert.equal(app.avFillPick(app.ctx.state, day[0].key, [{ id: '2', sp: 'Run', km: 1.68, mv: 358, date: '2026-12-03' }], '2026-12-03').act, undefined, 'la sortie de 6 min ne va pas à l\'échauffement');
  assert.equal(app.vmaFromWhole(1.65, 357), 1660, 'sortie entière de ~6 min ramenée à 6 min pile');
  assert.equal(app.vmaFromWhole(5, 1700), null);
  // parties faites : écartées des analyses d'endurance
  app.ctx.state[day[0].key + '_done'] = true; app.ctx.state[day[0].key + '_km'] = '5.1';
  app.ctx.state[day[0].key + '_perf'] = JSON.stringify({ date: '2026-12-03', pace: '5:20', hr: '140', dur: '27:12', rpe: 3 });
  const S0 = app.prSessions(app.ctx.state).find((s) => s.key === day[0].key);
  assert.equal(app.paAbsorb(S0, app.ctx.state), null); assert.equal(app.slCheck(S0, app.ctx.state), null);
  assert.equal(app.prRunVdot(S0, { max: 190, rest: 50 }), null);
  // annulable d'un coup
  app.ctx.state[day[0].key + '_done'] = undefined; delete app.ctx.state[day[0].key + '_done']; delete app.ctx.state[day[0].key + '_km']; delete app.ctx.state[day[0].key + '_perf'];
  app.prUndoReview(app.ctx.state._plan_reviews.length - 1);
  const after = app.prSessions(app.ctx.state).filter((s) => s.title.includes('VMA') && !s.skip);
  assert.deepEqual(plain(after.map((s) => s.title + ' ' + s.date)), ['VMA · test demi-Cooper ' + p.date]);
});

test('« Ma VMA » : les tuiles montrent le niveau de tes courses, le test seul en une ligne (coureur endurant)', () => {
  const app = loadApp({ now: '2026-12-04T18:00:00+01:00', race: RACE });
  const V = app.vmaVdot(1640) - 1.5, h = app._vmaEqHtml({ m: 1640 }, V, { vdot: 51.4 });
  assert.match(h, /Ton niveau<b>51,4/);
  assert.match(h, /Le test seul donnerait 42:\d\d au 10 km et 1:34:\d\d au semi \(niveau 48,1\) : tu cours plus vite que ta VMA ne le laisse prévoir/);
  assert.match(app._vmaEqHtml({ m: 1640 }, V, { vdot: 48.2 }), /cohérent avec tes courses/);
  assert.match(app._vmaEqHtml({ m: 1640 }, V, { vdot: 46 }), /ta VMA promet mieux que tes courses/);
});

test('VMA = référence unique des allures : zones de Statistiques, séances du plan (EF, seuil, fractionné), séances de pro, appliqué une fois', () => {
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 44, 46, 48, 50, 40, 44, 46, 48, 50, 40, 36, 30, 20], start: '2026-11-30' });
  st._vma_manual = [{ date: '2026-12-04', m: 1640, hr: 186 }];
  const app = loadApp({ now: '2026-12-04T19:00:00+01:00', state: st, race: RACE });
  app.ctx._prPrefetchDone = true; app.ctx.isAdmin = () => true;
  assert.deepEqual(plain(app.vmaRange(16.4, 'E')), [314, 338], 'EF 65-70 % : 5\'14 – 5\'38');
  assert.equal(app.vmaEfMid(16.4), 326);
  const Z = plain(app.bsZonePaces('2026-12-04'));
  assert.equal(Z.vma, 16.4);
  assert.deepEqual(Z.z.map((z) => [z.lo, z.hi]), [[339, null], [314, 338], [261, 313], [244, 260], [null, 243]]);
  const ctx = app.slCtx(app.ctx.state, { today: '2026-12-04' });
  assert.deepEqual(plain(ctx.P.T), [246, 252]); assert.deepEqual(plain(ctx.P.E), [314, 338]);
  const a = app.prAnalyze(), sel = app.vmaPaceSel(a);
  const T = sel.filter((p) => p.intent === 'T' || p.intent === 'I' || p.intent === 'R');
  assert.ok(sel.length > 0, 'des allures à recaler');
  assert.ok(T.every((p) => /VMA mesurée/.test(p.reason)), T.map((p) => p.reason).join(' | '));
  const r = app.vmaAutoApply();
  assert.ok(r && r.n > 0, 'appliqué'); assert.equal(app.ctx.state._plan_reviews.slice(-1)[0].kind, 'vma');
  assert.equal(app.vmaAutoApply(), null, 'une fois par test');
});
