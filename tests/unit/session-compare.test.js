// « Face à tes séances » (week-share-ui.js cmpSession) : la séance validée comparée aux précédentes
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');
const NOW = '2026-12-22T20:00:00+01:00', TODAY = '2026-12-22';

// 11 semaines faites (footing le lundi, tempo le mercredi, longue le dimanche) jusqu'au lundi 21 déc.
function plan(ef, q){
  const st = synthPlan({ start: '2026-10-05', km: [30, 32, 34, 36, 36, 38, 40, 40, 42, 44, 44, 30] });
  Object.keys(st).filter((k) => /^extra_w\d+_s\d$/.test(k)).forEach((k) => {
    const s = JSON.parse(st[k]); if (s.sched_date > TODAY) return;
    const w = +k.match(/_w(\d+)/)[1];
    if (s.type === 'ef' && ef) { const p = ef(w); if (!p) return; st[k + '_done'] = true; st[k + '_km'] = '8'; st[k + '_perf'] = JSON.stringify(Object.assign({ date: s.sched_date, dur: '45:20' }, p)); }
    if (s.type === 'tempo' && q) { const p = q(w); if (!p) return; st[k + '_done'] = true; st[k + '_km'] = '10'; st[k + '_perf'] = JSON.stringify(Object.assign({ date: s.sched_date, dur: '50:00', pace: "4'50", hr: 160 }, p)); }
  });
  return st;
}
const keyOf = (st, w, s) => 'extra_w' + w + '_s' + s;
const C = (st, k) => { const a = loadApp({ now: NOW, state: st }); return { a, c: JSON.parse(JSON.stringify(a.cmpSession(a.state || st, k, TODAY))) }; };

test('footing à la même allure, FC qui baisse : progrès (jamais « stable »)', () => {
  const st = plan((w) => ({ pace: "5'40", hr: w === 12 ? 139 : 147 }));
  const { a, c } = C(st, keyOf(st, 12, 0));
  assert.equal(c.v, 'up', JSON.stringify(c)); assert.equal(c.head, 'Tu progresses');
  assert.match(c.lines[0], /^Même allure \(5'40\/km\) · FC 147 → 139 bpm \(−8\)/);
  assert.match(c.strava, /^↗ FC −8 bpm à allure égale en \d+ semaines?$/);
  assert.match(a.cmpHtml(c), /cmp-box/); assert.equal(a.cmpCoach(c).verdict, 'progrès');
});
test('footing identique : stable ; FC plus haute à même allure : en dessous', () => {
  let st = plan(() => ({ pace: "5'40", hr: 145 }));
  assert.equal(C(st, keyOf(st, 12, 0)).c.v, 'flat');
  st = plan((w) => ({ pace: "5'40", hr: w === 12 ? 151 : 145 }));
  const c = C(st, keyOf(st, 12, 0)).c; assert.equal(c.v, 'down'); assert.equal(c.strava, null, 'rien sur Strava sans progrès');
});
test('footing plus rapide au même cœur : la FC ramenée à l\'allure du jour baisse → progrès', () => {
  const st = plan((w) => (w === 12 ? { pace: "5'25", hr: 146 } : { pace: "5'40", hr: 146 }));
  const c = C(st, keyOf(st, 12, 0)).c;
  assert.equal(c.v, 'up', JSON.stringify(c)); assert.match(c.lines[0], /^À allure égale, FC/); assert.match(c.lines[1], /5'40 → 5'25/);
});
test('moins de 2 sorties comparables : pas de verdict', () => {
  const st = plan((w) => (w >= 11 ? { pace: "5'40", hr: 145 } : null));
  const c = C(st, keyOf(st, 12, 0)).c; assert.equal(c.v, null); assert.ok(c.first);
});
test('séance de qualité : même format, blocs plus rapides → progrès ; même allure et cœur plus bas → progrès', () => {
  let st = plan(null, (w) => (w >= 9 ? { blocsAllure: w === 11 ? ["4'31", "4'30", "4'31"] : ["4'36", "4'37", "4'36"], rpe: w === 11 ? 7 : 8 } : null));
  let c = C(st, keyOf(st, 11, 1)).c;
  assert.equal(c.v, 'up', JSON.stringify(c)); assert.match(c.lines[0], /^Blocs 4'36 → 4'31\/km \(−5 s\)/); assert.match(c.lines[1], /Effort ressenti 8 → 7 : plus vite, pour moins cher/);
  assert.match(c.sub, /3e fois/); assert.match(c.strava, /^↗ Blocs 5 s\/km plus rapides/);
  const lap = (fc) => ({ strava: { laps: [1, 2, 3].map((i) => ({ index: i, allure: "4'35", fc, duree_sec: 480, distanceKm: 1.74 })) } });
  st = plan(null, (w) => (w >= 10 ? Object.assign({ blocsAllure: ["4'35", "4'35", "4'35"] }, lap(w === 11 ? 166 : 171)) : null));
  c = C(st, keyOf(st, 11, 1)).c;
  assert.equal(c.v, 'up', JSON.stringify(c)); assert.match(c.lines[0], /FC des blocs 171 → 166/); assert.match(c.lines[1], /cœur plus bas/);
});
test('Strava : 3e ligne seulement quand ça progresse', () => {
  const app = loadApp({ now: NOW, state: {} });
  const D = { type: 'ef', raw: 'Footing', detail: '', km: 8, race: { name: 'Marathon de Paris', days: 103 } };
  assert.equal(app.stravaDesc(Object.assign({ cmp: { v: 'up', strava: '↗ FC −8 bpm à allure égale en 6 semaines' } }, D)), 'Endurance fondamentale 💚\n↗ FC −8 bpm à allure égale en 6 semaines\nJ-103 Marathon de Paris');
  assert.equal(app.stravaDesc(Object.assign({ cmp: { v: 'flat', strava: null } }, D)), 'Endurance fondamentale 💚\nJ-103 Marathon de Paris');
});
test('même clé dans une prépa archivée : la séance de la prépa en cours est comparée', () => {
  const st = plan((w) => ({ pace: "5'40", hr: w === 12 ? 139 : 147 }));
  const a = loadApp({ now: NOW, state: st }), k = keyOf(st, 12, 0);
  const old = synthPlan({ start: '2025-10-06', km: [30, 32, 34, 36, 36, 38, 40, 40, 42, 44, 44, 30] }); old[k + '_done'] = true; old[k + '_km'] = '8';
  old[k + '_perf'] = JSON.stringify({ date: '2025-12-22', dur: '50:00', pace: "6'15", hr: 160 });
  a.setSnaps({ old: old }); if (a.prHistoryChanged) a.prHistoryChanged();
  const c = JSON.parse(JSON.stringify(a.cmpSession(st, k, TODAY)));
  assert.match(c.lines[0], /→ 139 bpm/);
});
test('graphique lisible : titre, sens de lecture, une valeur et une date par sortie, la séance du jour en orange', () => {
  const st = plan((w) => ({ pace: "5'40", hr: w === 12 ? 139 : 147 }));
  const { a, c } = C(st, keyOf(st, 12, 0));
  const h = a.cmpHtml(c);
  assert.match(h, /Ta FC à 5'40\/km/); assert.match(h, /plus bas = mieux/);
  assert.equal((h.match(/class="cmp-cv/g) || []).length, c.spark.length); assert.equal((h.match(/class="cmp-cd/g) || []).length, c.spark.length);
  assert.match(h, /class="cmp-cv on">139</); assert.match(h, /class="cmp-cd on">21 déc\.</);
  assert.ok(c.spark.every((p) => p.d && typeof p.v === 'number'));
  const q = loadApp({ now: NOW, state: plan(null, (w) => (w >= 8 ? { blocsAllure: w === 11 ? ["4'31", "4'30", "4'31"] : ["4'36", "4'37", "4'36"] } : null)) });
  const cq = q.cmpSession(null, keyOf(st, 11, 1), TODAY), hq = q.cmpHtml(cq);
  assert.match(hq, /Allure des blocs/); assert.match(hq, /plus haut = plus rapide/); assert.match(hq, /class="cmp-cv on">4'31</);
});
