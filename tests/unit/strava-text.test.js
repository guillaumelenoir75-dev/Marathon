// Titre et description Strava livrés avec l'image de la séance (week-share-ui.js stravaName / stravaDesc)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('../helpers/frontend');
const app = loadApp({ now: '2026-12-22T10:00:00+01:00', state: {} });
const D = (o) => Object.assign({ km: 10, kmPlan: 10, blocs: [], w: 5, total: 19, prep: 'Marathon de Paris', race: { days: 103 } }, o);

test('titre Strava : sans allure, nom de séance de coureur', () => {
  const N = (o) => app.stravaName(D(o));
  assert.equal(N({ type: 'ef', raw: 'Footing facile', detail: "5'20 — 5'45 /km · aisance respiratoire", km: 8.2 }), 'Footing');
  assert.equal(N({ type: 'ef', raw: 'Footing + lignes droites', detail: "5'20 — 5'45 /km · aisance respiratoire · 5 lignes droites à la fin" }), 'Footing + vitesse');
  assert.equal(N({ type: 'ef', raw: 'Footing facile', detail: "5'20 — 5'45 /km · 6 accélérations progressives sur 80 m" }), 'Footing + vitesse');
  assert.equal(N({ type: 'ef', raw: 'Footing + lignes droites', detail: "5'20 — 5'45 /km · pas encore d'intensité · sans lignes droites" }), 'Footing');
  assert.equal(N({ type: 'ef', raw: 'Footing récupération', detail: "Très facile · 6'00 /km ou plus lent · lendemain du 10 km" }), 'Footing récupération');
  assert.equal(N({ type: 'long', raw: 'Sortie longue 30 km', detail: "22 km EF à 5'20 — 5'45 /km puis 8 km à 4'30 /km (allure marathon) · ravito comme le jour J", km: 30.2 }), 'Sortie longue 30 km dont 8 km allure marathon');
  assert.equal(N({ type: 'long', raw: 'Sortie longue', detail: "5'20 — 5'45 /km · régulier, FC basse", km: 23.4 }), 'Sortie longue 23 km');
  assert.equal(N({ type: 'tempo', raw: 'Seuil 2 × 8 min', detail: "3 km EF · 2 × 8 min à 4'08 — 4'13 /km · récup 2 min · 2 km EF" }), 'Seuil 2 × 8 min');
  assert.equal(N({ type: 'tempo', raw: 'Allure marathon 2 × 4 km', detail: "3 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF" }), 'Allure marathon 2 × 4 km');
  assert.equal(N({ type: 'frac', raw: 'VMA 5 × 1 000 m', detail: "3 km EF · 5 × 1000 m à 3'45 — 3'50 /km · récup 2 min trot · 2 km EF" }), 'VMA 5 × 1 000 m');
  assert.equal(N({ type: 'tempo', raw: 'Tempo', detail: "3 km EF · 20 min à 4'15 /km · 2 km EF" }), 'Tempo 20 min');
  assert.equal(N({ type: 'frac', raw: 'Fractionné', detail: "3 km EF · 6 x 800 m à 3'40 /km · récup 1'30 · 2 km EF" }), 'VMA 6 × 800 m');
  assert.equal(N({ type: 'race', raw: '🏁 10 km des Champs-Élysées', detail: 'course à fond' }), '10 km des Champs-Élysées');
  assert.equal(N({ type: 'frac', raw: 'VMA · test demi-Cooper', detail: '6 min à fond' }), 'Test VMA · demi-Cooper');
  // jamais d'allure dans un titre
  ['Seuil 2 × 8 min à 4\'08 — 4\'13 /km'].forEach((t) => assert.ok(!/\d'\d\d/.test(N({ type: 'tempo', raw: t, detail: '' }))));
});
test('description Strava : structure sans allure, blocs, objectif, prépa', () => {
  const d = app.stravaDesc(D({ type: 'tempo', raw: 'Seuil 2 × 8 min', detail: "3 km EF · 2 × 8 min à 4'08 — 4'13 /km · récup 2 min · 2 km EF", blocs: ["4'09", "4'08"], chk: 'ok' }));
  assert.equal(d, "Échauffement 3 km · 2 × 8 min au seuil · récup 2 min · retour au calme 2 km\nBlocs : 4'09 · 4'08 — séance réussie\nObjectif : élever le seuil lactique pour tenir une allure soutenue plus longtemps.\nPrépa Marathon de Paris · semaine 5 sur 19 · J-103");
  const am = app.stravaDesc(D({ type: 'tempo', raw: 'Allure marathon 2 × 4 km', detail: "3 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF" }));
  assert.match(am, /^Échauffement 3 km · 2 × 4 km à allure marathon · récup 1 km EF · retour au calme 1 km\n/);
  const ef = app.stravaDesc(D({ type: 'ef', raw: 'Footing + lignes droites', detail: "5'20 — 5'45 /km · aisance respiratoire · 5 lignes droites à la fin", km: 10.4 }));
  assert.match(ef, /^10,4 km en endurance fondamentale \+ 5 lignes droites en fin de sortie\nObjectif : endurance fondamentale, puis vitesse/);
  const lg = app.stravaDesc(D({ type: 'long', raw: 'Sortie longue 30 km', detail: "22 km EF à 5'20 — 5'45 /km puis 8 km à 4'30 /km (allure marathon) · ravito comme le jour J : un gel toutes les 40-45 min", km: 30 }));
  assert.match(lg, /^22 km en endurance puis 8 km à allure marathon · ravito comme le jour J : un gel toutes les 40-45 min\nObjectif : endurance spécifique marathon/);
  const race = app.stravaDesc(D({ type: 'race', raw: '🏁 10 km des Champs-Élysées', km: 10, official: '39:48', race: { days: 56 } }));
  assert.equal(race, 'Course · 10 km · temps officiel 39:48\nPrépa Marathon de Paris · semaine 5 sur 19 · J-56');
  const noBlocs = (d + '\n' + am + '\n' + ef + '\n' + lg).split('\n').filter((l) => !/^Blocs/.test(l)).join('\n');
  assert.ok(!/\d'\d\d/.test(noBlocs), 'aucune allure de consigne dans la description (les blocs réalisés seulement)');
});
