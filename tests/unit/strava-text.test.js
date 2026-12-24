// Titre et description Strava livrés avec l'image de la séance (week-share-ui.js stravaName / stravaDesc)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');
const app = loadApp({ now: '2026-12-22T10:00:00+01:00', state: {} });
const D = (o) => Object.assign({ km: 10, kmPlan: 10, blocs: [], pos: { n: 2, m: 4 }, race: { name: 'Marathon de Paris', days: 103 } }, o);

test('titre Strava : nom court sans allure ni km, place dans la semaine', () => {
  const N = (o) => app.stravaName(D(o));
  assert.equal(N({ type: 'ef', raw: 'Footing facile', detail: "5'20 — 5'45 /km · aisance respiratoire", km: 8.2, pos: { n: 1, m: 4 } }), 'Footing · 1/4');
  assert.equal(N({ type: 'ef', raw: 'Footing + lignes droites', detail: "5'20 — 5'45 /km · aisance respiratoire · 5 lignes droites à la fin" }), 'Footing + vitesse · 2/4');
  assert.equal(N({ type: 'ef', raw: 'Footing facile', detail: "5'20 — 5'45 /km · 6 accélérations progressives sur 80 m" }), 'Footing + vitesse · 2/4');
  assert.equal(N({ type: 'ef', raw: 'Footing + lignes droites', detail: "5'20 — 5'45 /km · pas encore d'intensité · sans lignes droites" }), 'Footing · 2/4');
  assert.equal(N({ type: 'ef', raw: 'Footing récupération', detail: "Très facile · 6'00 /km ou plus lent · lendemain du 10 km", pos: { n: 1, m: 4 } }), 'Footing récup · 1/4');
  assert.equal(N({ type: 'long', raw: 'Sortie longue 30 km', detail: "22 km EF à 5'20 — 5'45 /km puis 8 km à 4'30 /km (allure marathon) · ravito comme le jour J", km: 30.2, pos: { n: 4, m: 4 } }), 'Sortie longue + allure marathon · 4/4');
  assert.equal(N({ type: 'long', raw: 'Sortie longue', detail: "5'20 — 5'45 /km · régulier, FC basse", km: 23.4, pos: { n: 4, m: 4 } }), 'Sortie longue · 4/4');
  assert.equal(N({ type: 'tempo', raw: 'Seuil 2 × 8 min', detail: "3 km EF · 2 × 8 min à 4'08 — 4'13 /km · récup 2 min · 2 km EF", pos: { n: 3, m: 4 } }), 'Seuil 2 × 8 min · 3/4');
  assert.equal(N({ type: 'tempo', raw: 'Allure marathon 2 × 4 km', detail: "3 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF", pos: { n: 3, m: 5 } }), 'Allure marathon 2 × 4 km · 3/5');
  assert.equal(N({ type: 'frac', raw: 'VMA 5 × 1 000 m', detail: "3 km EF · 5 × 1000 m à 3'45 — 3'50 /km · récup 2 min trot · 2 km EF" }), 'VMA 5 × 1 000 m · 2/4');
  assert.equal(N({ type: 'tempo', raw: 'Tempo', detail: "3 km EF · 20 min à 4'15 /km · 2 km EF" }), 'Tempo 20 min · 2/4');
  assert.equal(N({ type: 'frac', raw: 'Fractionné', detail: "3 km EF · 6 x 800 m à 3'40 /km · récup 1'30 · 2 km EF" }), 'VMA 6 × 800 m · 2/4');
  assert.equal(N({ type: 'race', raw: '🏁 10 km des Champs-Élysées', detail: 'course à fond', pos: { n: 5, m: 5 } }), '10 km des Champs-Élysées', 'course : pas de numéro');
  assert.equal(N({ type: 'frac', raw: 'VMA · test demi-Cooper', detail: '6 min à fond' }), 'Test VMA · demi-Cooper · 2/4');
  assert.equal(N({ type: 'ef', raw: 'Footing', detail: '', pos: null }), 'Footing', 'sans place connue');
  ['Seuil 2 × 8 min à 4\'08 — 4\'13 /km'].forEach((t) => assert.ok(!/\d'\d\d/.test(N({ type: 'tempo', raw: t, detail: '' }))));
});
test('description Strava : ce que tu as fait (sans allure de consigne) puis « J-45 Marathon de Paris »', () => {
  const S = (o) => app.stravaDesc(D(o));
  assert.equal(S({ type: 'tempo', raw: 'Seuil 2 × 8 min', detail: "3 km EF · 2 × 8 min à 4'08 — 4'13 /km · récup 2 min · 2 km EF", blocs: ["4'09", "4'08"], chk: 'ok', race: { name: 'Marathon de Paris', days: 45 } }),
    "2 × 8 min à 4'11 • récup 2 min 🔥⚡\n\nBlocs 🔥⚡ :\n4'09\n4'08\n\nJ-45 Marathon de Paris");
  assert.equal(S({ type: 'ef', raw: 'Footing facile', detail: "5'20 — 5'45 /km · aisance respiratoire" }), 'Endurance fondamentale 💚\nJ-103 Marathon de Paris');
  assert.equal(S({ type: 'ef', raw: 'Footing + lignes droites', detail: "5'20 — 5'45 /km · aisance respiratoire · 5 lignes droites à la fin" }), 'Endurance fondamentale + 5 lignes droites ⚡\nJ-103 Marathon de Paris');
  assert.equal(S({ type: 'long', raw: 'Sortie longue 30 km', detail: "22 km EF à 5'20 — 5'45 /km puis 8 km à 4'30 /km (allure marathon) · ravito comme le jour J : un gel toutes les 40-45 min", race: { name: 'Marathon de Paris', days: 15 } }),
    '22 km en endurance puis 8 km à allure marathon 🏃🎯\nJ-15 Marathon de Paris');
  assert.equal(S({ type: 'tempo', raw: 'Allure marathon 2 × 4 km', detail: "3 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF" }), "2 × 4 km à 4'30 (allure marathon) • récup 1 km EF 🎯⚡\n\nJ-103 Marathon de Paris");
  assert.equal(S({ type: 'race', raw: '🏁 10 km des Champs-Élysées', official: '39:48', race: { name: 'Marathon de Paris', days: 56 } }), 'Temps officiel 39:48 🏁🔥\nJ-56 Marathon de Paris');
  assert.equal(S({ type: 'race', raw: '🏆 Marathon de Paris', official: '3:08:40', race: { name: 'Marathon de Paris', days: 0 } }), 'Temps officiel 3:08:40 🏁🔥', 'le jour J : pas de compte à rebours');
  assert.ok(S({ type: 'ef', raw: 'Footing', detail: '' }).split('\n').length <= 2, '2 lignes au plus');
  // fractionné : le format choisi (allure visée au milieu de la fourchette, « • » avant la récup, un bloc par ligne)
  assert.equal(S({ type: 'frac', raw: 'Fartlek 8 × 1 min', detail: "3 km EF · 8 × 1 min à 3'28 — 3'36 /km · récup 1 min trot · 2 km EF", blocs: ["3'28", "3'27", '3:23', "3'28", "3'31", "3'27", "3'26", "3'23"], race: { name: 'Marathon de Paris', days: 101 } }),
    "8 × 1 min à 3'32 • récup 1 min trot ⚡🚀\n\nBlocs ⚡🚀 :\n3'28\n3'27\n3'23\n3'28\n3'31\n3'27\n3'26\n3'23\n\nJ-101 Marathon de Paris");
  assert.equal(S({ type: 'frac', raw: 'VMA 5 × 1 000 m', detail: "3 km EF · 5 × 1000 m à 3'45 — 3'50 /km · récup 2 min trot · 2 km EF", cmp: { v: 'up', strava: '↗ Blocs 4 s/km plus rapides qu\'il y a 3 semaines' } }),
    "5 × 1000 m à 3'48 • récup 2 min trot ⚡🚀\n\n↗ Blocs 4 s/km plus rapides qu'il y a 3 semaines\nJ-103 Marathon de Paris");
  // smileys : 1 pour une séance facile, 2 pour une séance intense, jamais sur la ligne du compte à rebours ni dans le titre
  const emo = (t) => (t.match(/\p{Extended_Pictographic}/gu) || []).length;
  const ef = S({ type: 'ef', raw: 'Footing facile', detail: '' }).split('\n'), q = S({ type: 'frac', raw: 'VMA 5 × 1 000 m', detail: "3 km EF · 5 × 1000 m à 3'45 /km · récup 2 min · 2 km EF" }).split('\n');
  assert.equal(emo(ef[0]), 1); assert.equal(emo(q[0]), 2); assert.equal(emo(ef[1]) + emo(q[1]), 0);
  assert.equal(emo(app.stravaName(D({ type: 'frac', raw: 'VMA 5 × 1 000 m', detail: '' }))), 0, 'pas de smiley dans le titre');
});
test('place de la séance dans sa semaine (sessionShareData) : par date, séances retirées non comptées', () => {
  const st = synthPlan({ start: '2026-11-30', km: [30, 32, 34] });
  const ws = Object.keys(st).filter((k) => /^extra_w2_s\d+$/.test(k)).sort();
  ws.forEach((k) => { st[k + '_done'] = true; st[k + '_km'] = '8'; st[k + '_perf'] = JSON.stringify({ date: JSON.parse(st[k]).sched_date, dur: '45:00', pace: '5:37' }); });
  const a = loadApp({ now: '2026-12-22T10:00:00+01:00', state: st });
  const P = ws.map((k) => JSON.parse(JSON.stringify(a.sessionShareData(k, '2026-12-22').pos)));
  assert.deepEqual(P.map((p) => p.n).sort(), ws.map((_, i) => i + 1)); assert.ok(P.every((p) => p.m === ws.length));
  st[ws[0] + '_skip'] = true; ['_done', '_km', '_perf'].forEach((x) => delete st[ws[0] + x]);
  const b = loadApp({ now: '2026-12-22T10:00:00+01:00', state: st });
  assert.equal(b.sessionShareData(ws[1], '2026-12-22').pos.m, ws.length - 1, 'retirée : non comptée');
});
