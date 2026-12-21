// « Ma saison » : étapes B / C intégrées au plan (et retirées), alertes de la saison, étape jamais prise pour l'objectif
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');

const NOW = '2026-11-08T09:00:00+01:00';
const J = (o) => JSON.parse(JSON.stringify(o));
const plan = () => synthPlan({ start: '2026-10-26', km: [24, 28, 30, 32, 34, 20] });   // lun EF · mer tempo · dim longue

test('étape B « à fond » : course insérée, 2 jours avant allégés, pas d\'intensité pendant la récupération ; retrait = plan d\'avant', () => {
  const st = plan(); st.extra_w3_s0 = JSON.stringify({ type: 'ef', km: 8, d: 'Footing EF|8 km EF', sched_date: '2026-11-12', sched_day: 4 });   // jeudi
  const app = loadApp({ now: NOW, state: st });
  const before = J(st);
  const C = J(app.seasonRaceChanges(st, { id: 'r1', name: 'Corrida', date: '2026-11-14', km: 10, prio: 'B' }));
  assert.equal(C.w, 3); assert.equal(C.key, 'extra_w3_s3');
  const race = JSON.parse(C.sets.extra_w3_s3);
  assert.deepEqual([race.type, race.km, race.sched_date, race._season], ['race', 10, '2026-11-14', 'r1']);
  const thu = JSON.parse(C.sets.extra_w3_s0); assert.equal(thu.km, 6, 'veille - 2 : footing raccourci');
  const sun = JSON.parse(C.sets.extra_w3_s2); assert.equal(sun.type, 'long'); assert.ok(sun.km < JSON.parse(st.extra_w3_s2).km, 'sortie longue du lendemain réduite');
  const wed = JSON.parse(C.sets.extra_w4_s1); assert.equal(wed.type, 'ef', 'tempo à J+4 → footing (récupération)');
  assert.ok(!C.sets.extra_w4_s0, 'footing EF de récupération inchangé');
  assert.ok(C.notes.length >= 3);
  // appliqué puis retiré : retour exact
  Object.keys(C.sets).forEach((k) => { st[k] = C.sets[k]; });
  const U = J(app.seasonRaceUndo(st, C));
  Object.keys(U.up).forEach((k) => { if (U.up[k] === null) delete st[k]; else st[k] = U.up[k]; });
  assert.deepEqual(J(st), before);
});

test('étape C « à l\'entraînement » : remplace la sortie longue de la semaine ; séance faite depuis = gardée au retrait', () => {
  const st = plan();
  const app = loadApp({ now: NOW, state: st });
  const C = J(app.seasonRaceChanges(st, { id: 'r2', name: 'Cross', date: '2026-11-14', km: 10, prio: 'C' }));
  assert.equal(C.sets.extra_w3_s2_skip, true); assert.match(C.sets.extra_w3_s2_skip_reason, /remplacée par Cross/);
  Object.keys(C.sets).forEach((k) => { st[k] = C.sets[k]; });
  st.extra_w3_s3_done = true; st.extra_w3_s3_km = 10;   // course faite entre-temps
  const U = J(app.seasonRaceUndo(st, C));
  assert.ok(U.kept.includes('extra_w3_s3'), 'course faite : gardée');
  assert.equal(U.up.extra_w3_s2_skip, null, 'sortie longue rétablie');
  assert.equal(J(app.seasonRaceChanges(st, { id: 'x', name: 'X', date: '2027-06-01', km: 10, prio: 'B' })).error, 'après la prépa');
});

test('alertes : étape à fond trop près de l\'objectif, deux objectifs rapprochés, prépa à venir trop courte ou sans récupération', () => {
  const st = plan(); st.onboarding = { course: '10 km', date: '2026-12-06', race_name: '10 km Novemb\'Run' };
  st._season = { races: [{ id: 'b', name: 'Corrida', date: '2026-11-28', km: 10, prio: 'B' }, { id: 'c', name: 'Cross', date: '2026-11-15', km: 8, prio: 'C' }] };
  const app = loadApp({ now: NOW, state: st });
  const cur = app.seasonPrep(st, 'cur');
  assert.equal(cur.weeks.length, 6); assert.equal(cur.race.date, '2026-12-06');
  const nx = Object.assign(synthPlan({ start: '2026-12-08', km: [20, 24, 26] }), { onboarding: { course: 'Semi-marathon', date: '2026-12-27', race_name: 'Semi' } });
  const next = app.seasonPrep(nx, 'next');
  const R = app.seasonRaces(st, cur, next, {});
  assert.deepEqual(J(R).map((r) => r.prio + ':' + r.name), ['C:Cross', 'B:Corrida', "A:10 km Novemb'Run", 'A:Semi']);
  const al = J(app.seasonChecks(R, cur, next, '2026-11-08')).map((a) => a.lvl + ' ' + a.t);
  assert.ok(al.some((t) => /^bad Corrida .* à 8 j de 10 km/.test(t)), al.join(' | '));
  assert.ok(al.some((t) => /^bad Semi : 3 sem\. de prépa, 10 conseillées/.test(t)), al.join(' | '));
  assert.ok(al.some((t) => /^warn Prépa Semi : 1 j après 10 km Novemb'Run, 3 j de repos conseillés/.test(t)), al.join(' | '));
  assert.ok(al.some((t) => /^bad Deux objectifs à 21 j/.test(t)), al.join(' | '));
  assert.ok(!al.some((t) => /Cross/.test(t)), 'étape C loin de l\'objectif : rien');
});

test('étape de saison jamais prise pour la course objectif (analyse de course)', () => {
  const st = plan();
  st.extra_w3_s3 = JSON.stringify({ type: 'race', km: 10, d: '🏁 Corrida|à fond', sched_date: '2026-11-14', _season: 'r1' });
  st.extra_w3_s3_done = true; st.extra_w3_s3_km = 10; st.extra_w3_s3_perf = JSON.stringify({ date: '2026-11-14', dur: '42:00', pace: "4'12" });
  const app = loadApp({ now: NOW, state: st });
  assert.equal(app.raFromSnap(st, { dist: '10 km', date: '2026-12-06', result: '41:00' }), null);
});

test('prépa du semi de Paris → prépa du marathon de Paris : semaines à venir recalculées, passé gardé, semi en étape B, une fois', () => {
  const st = synthPlan({ start: '2026-11-23', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 40, 32, 25] });
  st.onboarding = { course: 'Semi-marathon', date: '2027-03-07', race_name: 'Semi Paris 2027', sessions: '4', niveau: 'Intermédiaire', km_semaine: '35', target_time: '01:28:30' };
  st.extra_w3_s0_done = true; st.extra_w3_s0_km = '9';
  st.extra_w6_s0_done = true; st.extra_w6_s0_km = '8';                       // séance faite en avance : semaine 6 gardée
  const w4 = st.extra_w4_s1, w6 = st.extra_w6_s1;
  const app = loadApp({ now: '2026-12-18T10:00:00+01:00', state: st });
  const r = app.seasonToMarathon(st, '2026-12-18');
  assert.ok(r && r.weeks >= 10, J(r)); assert.equal(r.from, 5); assert.equal(r.semi, true);
  assert.equal(st.onboarding.course, 'Marathon'); assert.equal(st.onboarding.date, '2027-04-04'); assert.equal(st.target_time, '03:10:00');
  assert.equal(st.extra_w4_s1, w4, 'semaine en cours gardée'); assert.equal(st.extra_w6_s1, w6, 'semaine avec une séance faite gardée');
  assert.ok(st.extra_w3_s0_done, 'séance faite gardée');
  const S = app.prSessions(st);
  const mara = S.filter((s) => s.type === 'race' && s.date === '2027-04-04');
  assert.equal(mara.length, 1, 'le marathon le 4 avril');
  const semi = S.filter((s) => s.type === 'race' && s.date === '2027-03-07');
  assert.equal(semi.length, 1, 'le semi une seule fois'); assert.equal(semi[0].x._season, 'se-semi-paris-2027');
  assert.ok(S.some((s) => s.type === 'long' && s.kmPlan >= 26 && s.date > '2027-01-15'), 'sorties longues de marathon');
  assert.ok(!S.some((s) => s.type === 'long' && !s.skip && s.date >= '2027-03-01' && s.date < '2027-03-07'), 'pas de sortie longue juste avant le semi');
  assert.equal(st._season.races[0].prio, 'B'); assert.ok(st._season.races[0].applied);
  assert.equal(st.onboarding.race_name, 'Marathon de Paris');
  assert.equal(app.seasonToMarathon(st, '2026-12-19'), null, 'une fois');
});

test('marathon de Paris : deux sorties longues de 30 km (mi-février) et 32 km avec 10 km à allure marathon (~21 mars), une fois, annulables', () => {
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 25] });
  st.onboarding = { course: 'Semi-marathon', date: '2027-03-07', race_name: 'Semi Paris 2027', sessions: '4', niveau: 'Intermédiaire', km_semaine: '35', target_time: '01:28:30' };
  const app = loadApp({ now: '2026-12-19T10:00:00+01:00', state: st });
  assert.ok(app.seasonToMarathon(st, '2026-12-19'));
  const r = app.seasonLongPeaks(st, '2026-12-19');
  assert.equal(r.n, 2, J(r));
  const L = app.prSessions(st).filter((s) => s.type === 'long' && !s.skip);
  const a = L.find((s) => s.kmPlan === 30), b = L.find((s) => s.kmPlan === 32);
  assert.ok(a && a.date >= '2027-02-01' && a.date <= '2027-02-21', 'les 30 km mi-février');
  assert.ok(b && b.date >= '2027-03-14' && b.date <= '2027-03-24', 'les 32 km 2 semaines avant');
  assert.match(b.detail, /22 km EF puis 10 km à 4'30\/km \(allure marathon\)/);
  assert.equal(st._plan_reviews.slice(-1)[0].kind, 'long30');
  assert.equal(app.seasonLongPeaks(st, '2026-12-20'), null, 'une fois');
});

test('marathon de Paris : prépa revue (audit) — progression ≤ +12 %/sem., longues régulières, semaine du marathon complète, allures gardées par le recalage VMA, annulable', () => {
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 25] });
  st.onboarding = { course: 'Semi-marathon', date: '2027-03-07', race_name: 'Semi Paris 2027', sessions: '4', niveau: 'Intermédiaire', km_semaine: '35', target_time: '01:28:30' };
  let app = loadApp({ now: '2026-12-18T10:00:00+01:00', state: st });
  app.seasonToMarathon(st, '2026-12-18'); app.seasonLongPeaks(st, '2026-12-18');
  const r = app.seasonMaraFix(st, '2026-12-18');
  assert.ok(r && r.n >= 50, J(r));
  assert.equal(app.seasonMaraFix(st, '2026-12-19'), null, 'une fois');
  st._vma_manual = [{ date: '2026-12-17', m: 1640, hr: 188 }];
  app = loadApp({ now: '2026-12-18T10:00:00+01:00', state: st });                    // course objectif relue : le marathon
  const S = app.prSessions(st).filter((s) => !s.skip && s.date >= '2026-12-21');
  const wk = {}; S.forEach((s) => { const m = app.prMonday(s.date).toISOString().slice(0, 10); (wk[m] = wk[m] || []).push(s); });
  const W = Object.keys(wk).sort().map((m) => ({ m, km: wk[m].filter((s) => s.type !== 'race').reduce((a, s) => a + s.kmPlan, 0), n: wk[m].length, long: Math.max(0, ...wk[m].filter((s) => s.type === 'long').map((s) => s.kmPlan)) }));
  let best = 44, bestL = 14;
  W.forEach((w) => { assert.ok(w.km <= best * 1.12 + 0.5, w.m + ' : ' + w.km + ' km après ' + best); best = Math.max(best, w.km);
    assert.ok(w.long <= bestL + 4, w.m + ' : longue ' + w.long + ' après ' + bestL); bestL = Math.max(bestL, w.long); });
  const last = W[W.length - 1]; assert.equal(last.m, '2027-03-29'); assert.ok(last.n >= 5, 'semaine du marathon : 4 séances + la course');
  assert.equal(Math.max(...W.map((w) => w.long)), 30);
  // recalage des allures sur la VMA : rien ne bouge (allures déjà à ta VMA), allure marathon des longues jamais prise pour de l'EF
  // (allure marathon des séances à allure course : allure réaliste du moment tant que le niveau n'atteint pas l'objectif)
  const P = J(app.prAnalyze().proposals.filter((p) => p.field === 'detail' && !/allure marathon\)/.test(p.after) || (p.field === 'detail' && p.type === 'long')));
  assert.deepEqual(P.map((p) => p.title + ' : ' + p.after), []);
  const s30 = S.filter((s) => s.kmPlan === 30 && s.type === 'long').pop(); assert.match(s30.detail, /8 km à 4'30 \/km \(allure marathon\)/);
  assert.equal(app.prIntent ? app.prIntent(S.find((s) => /Rythme semi 3/.test(s.title))) : 'H', 'H');
  // annulable d'un coup
  const before = st.extra_w7_s1;
  assert.ok(app.prUndoReview(st._plan_reviews.length - 1) !== false);
  assert.notEqual(st.extra_w7_s1, before);
});

test('audit des sorties longues : 27 févr. 22 → 20 km (6 à allure marathon), 20 mars 32 → 30 km (8), une fois, annulable ; pas de test à 10 semaines du marathon ni sur une séance à allure marathon', () => {
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 25] });
  st.onboarding = { course: 'Semi-marathon', date: '2027-03-07', race_name: 'Semi Paris 2027', sessions: '4', niveau: 'Intermédiaire', km_semaine: '35', target_time: '01:28:30' };
  let app = loadApp({ now: '2026-12-18T10:00:00+01:00', state: st });
  app.seasonToMarathon(st, '2026-12-18'); app.seasonLongPeaks(st, '2026-12-18'); app.seasonMaraFix(st, '2026-12-18');
  // le plan déjà installé chez l'athlète : les anciennes longues (22 km dont 8, 32 km dont 10)
  const L = (d) => app.prSessions(st).find((s) => s.type === 'long' && app.prMonday(s.date).getTime() === app.prMonday(d).getTime());
  const put = (d, km, det) => { const s = L(d), x = JSON.parse(st[s.key]); x.km = km; x.d = 'Sortie longue ' + km + ' km|' + det; st[s.key] = JSON.stringify(x); };
  put('2027-02-27', 22, "14 km EF à 5'20 — 5'45 /km puis 8 km à 4'30 /km (allure marathon)");
  put('2027-03-20', 32, "22 km EF à 5'20 — 5'45 /km puis 10 km à 4'30 /km (allure marathon)");
  const w17 = app.prWeekOfDate(st, '2027-03-15'); st['meta_w' + w17] = JSON.stringify({ phase: 'Pic : 32 km', isPeak: true });
  app = loadApp({ now: '2026-12-19T10:00:00+01:00', state: st });
  const r = app.seasonLongFix(st, '2026-12-19');
  assert.equal(r.n, 2, J(r));
  assert.equal(L('2027-02-27').kmPlan, 20); assert.match(L('2027-02-27').detail, /14 km EF .* puis 6 km à 4'30 \/km \(allure marathon\)/);
  assert.equal(L('2027-03-20').kmPlan, 30); assert.match(L('2027-03-20').detail, /22 km EF .* puis 8 km à 4'30 \/km \(allure marathon\)/);
  assert.equal(JSON.parse(st['meta_w' + w17]).phase, 'Pic : 30 km');
  assert.equal(st._plan_reviews.slice(-1)[0].kind, 'ask');
  assert.equal(app.seasonLongFix(st, '2026-12-20'), null, 'une fois');
  // pas de test (5 km ou VMA) à moins de 10 semaines du marathon, ni à la place d'une séance à allure marathon
  const R = { date: '2027-04-04', course: 'Marathon', km: 42.195 };
  assert.equal(app.prTestLatest(R, 21), '2027-01-24'); assert.equal(app.prTestLatest({ date: '2027-03-07', course: 'Semi-marathon', km: 21.1 }, 21), '2027-02-14');
  assert.equal(app.prTestKeep(app.prSessions(st).find((s) => /^Allure marathon 2 × 5/.test(s.title))), true);
  assert.equal(app.prTestKeep(app.prSessions(st).find((s) => /^Seuil 3 × 10/.test(s.title))), false);
  const A = app.prAnalyze(), T = A.proposals.filter((p) => p.kind === 'test' || p.kind === 'vmatest');
  const keys = [L('2027-02-27').key, L('2027-03-20').key];
  const up = A.proposals.filter((p) => keys.includes(p.key) && app.paDir(p) === 'up');
  assert.equal(up.length, 0, 'le moteur ne les rallonge plus : ' + J(up.map((p) => p.field)));
  assert.ok(T.every((p) => p.date <= '2027-01-24' && !/Allure marathon/.test(p.title)), J(T.map((p) => p.date + ' ' + p.title)));
  // annulable
  app.prUndoReview(st._plan_reviews.length - 1);
  assert.equal(L('2027-03-20').kmPlan, 32);
});

test('échauffement de 3 km au moins : consignes « 2 km EF · … » corrigées (retour au calme ≥ 1 km), bibliothèque à 3 km, prépa revue et séances à venir, une fois, annulable', () => {
  const app0 = loadApp({ now: '2026-12-19T10:00:00+01:00', state: {} });
  assert.deepEqual(J(app0.slWarm3("2 km EF · 8 × 1 min à 3'28 — 3'36 /km · récup 1 min trot · 2 km EF", 8)), { d: "3 km EF · 8 × 1 min à 3'28 — 3'36 /km · récup 1 min trot · 1 km EF", km: 8 });
  assert.deepEqual(J(app0.slWarm3("2 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF", 12)), { d: "3 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF", km: 13 });
  assert.equal(app0.slWarm3("3 km EF · 2 × 8 min · 2 km EF", 10), null);
  assert.equal(app0.slWarm3("5'20 — 5'45 /km", 8), null);
  // prépa revue : plus aucune séance de qualité à moins de 3 km d'échauffement
  assert.ok(app0.SE_FIX.filter((f) => f[1] === 'tempo' || f[1] === 'frac').every((f) => /^3 km EF/.test(f[4])), 'SE_FIX');
  // bibliothèque : échauffement 3 km
  const ctx = app0.slCtx({ record_10km: '40:21', _records: { '10 km': { date: '2026-12-01' } } }, { v: 50, ef: 330, cat: 'Marathon' });
  assert.equal(app0.slBuild('seuil-2k', 0, ctx, 10).steps[0].d, 3000);
  // séances déjà installées : corrigées une fois, annulable
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 25] });
  st.extra_w4_s2 = JSON.stringify({ type: 'frac', km: 8, d: "Fartlek 8 × 1 min|2 km EF · 8 × 1 min à 3'28 — 3'36 /km · récup 1 min trot · 2 km EF", sched_date: '2026-12-24', sched_day: 4 });
  const app = loadApp({ now: '2026-12-19T10:30:00+01:00', state: st });
  const r = app.seasonWarmFix(st, '2026-12-19'); assert.ok(r.n >= 1, J(r));
  const x = JSON.parse(st.extra_w4_s2);
  assert.equal(x.d, "Fartlek 8 × 1 min|3 km EF · 8 × 1 min à 3'28 — 3'36 /km · récup 1 min trot · 1 km EF"); assert.equal(x.km, 8);
  assert.ok(app.prSessions(st).filter((s) => !s.done && (s.type === 'tempo' || s.type === 'frac') && /^\d/.test(s.detail)).every((s) => !/^[12](,5)? km EF/.test(s.detail)));
  assert.equal(app.seasonWarmFix(st, '2026-12-20'), null, 'une fois');
  app.prUndoReview(st._plan_reviews.length - 1);
  assert.match(JSON.parse(st.extra_w4_s2).d, /\|2 km EF/);
});

test('10 km des Champs-Élysées (7 févr.) : course étape à fond, semaine allégée avant, récupération après, longue de 24 km, une fois, annulable', () => {
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 25] });
  st.onboarding = { course: 'Semi-marathon', date: '2027-03-07', race_name: 'Semi Paris 2027', sessions: '4', niveau: 'Intermédiaire', km_semaine: '35', target_time: '01:28:30' };
  st._vma_manual = [{ date: '2026-12-17', m: 1640, hr: 188 }];
  let app = loadApp({ now: '2026-12-18T10:00:00+01:00', state: st });
  app.seasonToMarathon(st, '2026-12-18'); app.seasonMaraFix(st, '2026-12-18');
  app = loadApp({ now: '2026-12-19T10:00:00+01:00', state: st });
  const r = app.seasonTenK(st, '2026-12-19');
  assert.equal(r.race, 1, J(r)); assert.ok(r.n >= 4, J(r));
  const S = app.prSessions(st), wk = (d) => S.filter((s) => !s.skip && app.prMonday(s.date).getTime() === app.prMonday(d).getTime());
  const race = S.find((s) => s.type === 'race' && s.date === '2027-02-07');
  assert.ok(race && race.kmPlan === 10 && /Champs-Élysées/.test(race.title), 'la course');
  assert.match(race.detail, /échauffement 3 km/);
  const W1 = wk('2027-02-01');
  assert.ok(!W1.some((s) => s.type === 'long'), 'plus de sortie longue la veille'); assert.ok(W1.some((s) => /veille de course/.test(s.title)));
  assert.ok(W1.some((s) => /Rappel allure 10 km/.test(s.title) && /^3 km EF/.test(s.detail)));
  const W2 = wk('2027-02-08');
  assert.ok(W2.some((s) => /récupération/i.test(s.title))); assert.ok(!W2.some((s) => s.type === 'tempo' || s.type === 'frac'), 'pas d\'intensité la semaine d\'après');
  assert.equal(Math.max(...W2.filter((s) => s.type === 'long').map((s) => s.kmPlan)), 24);
  assert.ok(st._season.races.some((x) => x.id === 'se-10k-champs-elysees-2027' && x.prio === 'B'));
  assert.equal(app.seasonTenK(st, '2026-12-20'), null, 'une fois');
  // mode course de J-3 : c'est lui
  app = loadApp({ now: '2027-02-05T10:00:00+01:00', state: st });
  const D = J(app.rmData(st, '2027-02-05'));
  assert.equal(D.cat, '10 km'); assert.equal(D.d, 2); assert.equal(D.obj, false);
  // annulable
  app.prUndoReview(st._plan_reviews.length - 1);
  assert.ok(app.prSessions(st).some((s) => s.date >= '2027-02-01' && s.date <= '2027-02-07' && s.type === 'long'), 'la longue d\'avant revient');
});

test('audit du 21 déc. : 10 km à 10h30 et 39:50, semi 1:29:30 + règle de l\'objectif, 5 séances sur 4 semaines, Evo SL / Boston en alternance, Adios Pro en course', () => {
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 25] });
  st.onboarding = { course: 'Semi-marathon', date: '2027-03-07', race_name: 'Semi Paris 2027', sessions: '4', niveau: 'Intermédiaire', km_semaine: '35', target_time: '01:28:30' };
  st._vma_manual = [{ date: '2026-12-17', m: 1640, hr: 188 }];
  st._shoes = JSON.stringify([{ name: 'Evo SL', max: 600 }, { name: 'Adizero Boston', max: 700 }, { name: 'Adidas Adios Pro 4', max: 500 }, { name: 'Nike Pegasus 41', retired: true }]);
  let app = loadApp({ now: '2026-12-18T10:00:00+01:00', state: st });
  app.seasonToMarathon(st, '2026-12-18'); app.seasonMaraFix(st, '2026-12-18');
  app = loadApp({ now: '2026-12-21T10:00:00+01:00', state: st });
  app.seasonTenK(st, '2026-12-21');
  // 1. et 2. : départ, objectifs, règle
  assert.equal(app.seasonRaceGoals(st, '2026-12-21').n, 2);
  let S = app.prSessions(st);
  const tenk = S.find((s) => s.x._season === 'se-10k-champs-elysees-2027'), semi = S.find((s) => s.x._season === 'se-semi-paris-2027');
  assert.equal(tenk.x.sched_time, '10:30'); assert.match(tenk.detail, /objectif 39:50 \(3'59\/km\)/);
  assert.match(semi.detail, /objectif 1:29:30/); assert.match(semi.detail, /1:29 ou moins → 3h05/);
  assert.equal(st._season.races.find((r) => r.id === 'se-semi-paris-2027').target, 5370);
  assert.equal(app.seasonRaceGoals(st, '2026-12-22'), null, 'une fois');
  // 5. : un footing le mardi des 4 grosses semaines
  assert.equal(app.seasonFive(st, '2026-12-21').n, 4);
  S = app.prSessions(st);
  const tue = S.filter((s) => /5e séance/.test(s.detail));
  assert.equal(tue.length, 4); assert.ok(tue.every((s) => s.type === 'ef' && /5e séance/.test(s.detail)));
  assert.equal(tue.reduce((a, s) => a + s.kmPlan, 0), 27);
  assert.equal(S.filter((s) => !s.skip && app.prMonday(s.date).getTime() === app.prMonday('2027-02-16').getTime()).length, 5);
  // semaines à 5 séances au même volume : footing ajouté à 5 km, km pris aux autres footings, hausse refusée jusqu'à la date
  const wkKm = (m) => app.prSessions(st).filter((s) => !s.skip && app.prMonday(s.date).getTime() === app.prMonday(m).getTime()).reduce((a, s) => a + (+s.kmPlan || 0), 0);
  const k10 = wkKm('2027-01-25'), k13 = wkKm('2027-02-15');
  const f = app.seasonFiveFix(st, '2026-12-21'); assert.ok(f.n >= 4, J(f));
  assert.equal(app.prSessions(st).filter((s) => /5e séance/.test(s.detail)).sort((a, b) => (a.date < b.date ? -1 : 1)).map((s) => s.kmPlan).join(','), '5,5,6,5', 'S14 inchangée');
  const ef10 = app.prSessions(st).filter((s) => s.type === 'ef' && !/5e séance/.test(s.detail) && app.prMonday(s.date).getTime() === app.prMonday('2027-01-25').getTime()).sort((a, b) => (a.date < b.date ? -1 : 1)).map((s) => s.kmPlan);
  assert.ok(ef10[0] <= 8 && ef10[1] <= 6, J(ef10));
  assert.ok(wkKm('2027-01-25') < k10 && wkKm('2027-02-15') < k13);
  assert.ok(Object.keys(st._plan_refused).some((k) => /\|km\|up$/.test(k)), 'hausse refusée');
  assert.equal(app.seasonFiveFix(st, '2026-12-22'), null, 'une fois');
  app.prUndoReview(st._plan_reviews.length - 1); assert.equal(wkKm('2027-01-25'), k10, 'annulable');
  app.seasonFiveFix(Object.assign(st, { _five_fix_v1: null }), '2026-12-21');
  // jeudi 18 févr. : allure marathon à la place du seuil, lundi à 7 km, marathon renommé avec son objectif
  const am = app.seasonAmFix(st, '2026-12-21'); assert.ok(am.n >= 3, J(am));
  const W13 = app.prSessions(st).filter((s) => !s.skip && app.prMonday(s.date).getTime() === app.prMonday('2027-02-15').getTime());
  const q13 = W13.find((s) => s.type === 'tempo');
  assert.equal(q13.title, 'Allure marathon 2 × 4 km'); assert.equal(q13.kmPlan, 13); assert.match(q13.detail, /^3 km EF · 2 × 4 km à 4'30 \/km \(allure marathon\)/);
  assert.ok(Math.min(...W13.filter((s) => s.type === 'ef' && !/5e séance/.test(s.detail)).map((s) => s.kmPlan)) <= 7);
  const mara = () => app.prSessions(st).find((s) => s.type === 'race' && s.date === '2027-04-04');
  assert.equal(mara().title, '🏆 Marathon de Paris'); assert.equal(mara().detail, "objectif 3h10 (4'30/km) · échauffement léger 2 km");
  app.paRaceGoalSync(st, 11100); assert.equal(mara().detail, "objectif 3h05 (4'23/km) · échauffement léger 2 km", 'recalé avec l\'objectif');
  app.paRaceGoalSync(st, 11400);
  assert.equal(app.seasonAmFix(st, '2026-12-22'), null, 'une fois');
  // 4. : chaussures
  const r = app.seasonShoeAlt(st, '2026-12-21'); assert.ok(r.n > 20, J(r));
  S = app.prSessions(st).filter((s) => !s.done && !s.skip && s.date >= '2026-12-21').sort((a, b) => (a.date < b.date ? -1 : 1));
  assert.ok(S.filter((s) => s.type === 'race').every((s) => s.x.shoe === 'Adidas Adios Pro 4'), 'courses en Adios Pro');
  const L = S.filter((s) => s.type === 'long').map((s) => s.x.shoe);
  assert.ok(L.every((x, i) => !i || x !== L[i - 1]), 'sorties longues en alternance');
  const O = S.filter((s) => s.type !== 'long' && s.type !== 'race');
  assert.ok(O.every((s, i) => !i || (new Date(s.date) - new Date(O[i - 1].date)) / 864e5 > 1 || s.x.shoe !== O[i - 1].x.shoe), 'jamais la même paire deux jours de suite');
  assert.ok(['Evo SL', 'Adizero Boston'].every((n) => S.some((s) => s.x.shoe === n)));
  assert.equal(JSON.parse(st._shoe_rules).race, 'Adidas Adios Pro 4');
  // 3. : la règle de l'objectif, après le semi seulement
  assert.equal(app.paGoalRule(st, 'Marathon', 11400, '2027-02-20', null), null, 'rien avant le semi');
  assert.equal(app.paGoalRule(st, 'Marathon', 11400, '2027-03-08', null), null, 'semi pas encore validé');
  const done = (t) => { st[semi.key + '_done'] = true; st[semi.key + '_perf'] = JSON.stringify({ date: '2027-03-07', official: t, dur: t }); };
  done('1:28:40');
  const G = app.paGoalRule(st, 'Marathon', 11400, '2027-03-08', null);
  assert.deepEqual([G.dir, G.to, G.rule.t], ['up', 11100, 5320]);
  done('1:30:30'); assert.equal(app.paGoalRule(st, 'Marathon', 11400, '2027-03-08', null), null, '3h10 gardé');
  done('1:33:10'); assert.deepEqual([app.paGoalRule(st, 'Marathon', 11400, '2027-03-08', null).dir, app.paGoalRule(st, 'Marathon', 11400, '2027-03-08', null).to], ['down', 11700]);
  st._goal_check = { at: '2027-03-08', rule: 'se-semi-paris-2027', answer: 'kept' };
  assert.equal(app.paGoalRule(st, 'Marathon', 11400, '2027-03-09', null), null, 'déjà répondu');
  assert.equal(app.paGoalRule(st, '10 km', 2400, '2027-03-09', null), undefined, 'pas de règle hors marathon');
  // mode course : le temps visé du 10 km
  app = loadApp({ now: '2027-02-05T10:00:00+01:00', state: st });
  const D = app.rmData(st, '2027-02-05'); assert.equal(D.target, 2390); assert.equal(D.src, 'ton objectif'); assert.equal(D.time, '10:30');
  // annulable : les footings du mardi
  app.prUndoReview(st._plan_reviews.length - 1);
  app.prUndoReview(st._plan_reviews.findIndex((e) => !e.undone && (e.changes || []).length && e.changes.every((c) => c.field === 'add')));
  assert.equal(app.prSessions(st).filter((s) => !s.skip && /5e séance/.test(s.detail)).length, 0);
});

test('« Test 5 km » du 19 déc. → seuil 2 × 8 min (10 km), une fois, annulable', () => {
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34, 30, 36, 38, 40, 34, 40, 42, 44, 36, 25] });
  st.extra_w3_s2 = JSON.stringify({ type: 'tempo', km: 10, d: 'Test 5 km|3 km EF · 5 km test : à fond, régulier · 2 km EF', sched_date: '2026-12-19', sched_day: 6 });
  const app = loadApp({ now: '2026-12-19T10:30:00+01:00', state: st });
  assert.equal(app.seasonSeuilFix(st, '2026-12-19').n, 1);
  const x = JSON.parse(st.extra_w3_s2);
  assert.equal(x.d, "Seuil 2 × 8 min|3 km EF · 2 × 8 min à 4'08 — 4'13 /km · récup 2 min · 2 km EF"); assert.equal(x.km, 10); assert.equal(x.sched_date, '2026-12-19');
  assert.equal(app.seasonSeuilFix(st, '2026-12-19'), null, 'une fois');
  app.prUndoReview(st._plan_reviews.length - 1);
  assert.match(JSON.parse(st.extra_w3_s2).d, /^Test 5 km/);
});
