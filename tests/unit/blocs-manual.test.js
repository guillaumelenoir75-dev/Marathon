// Blocs du fractionné : toujours saisis à la main d'après la montre — jamais lus dans les tours Strava (demandé)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');
const laps = [1, 2, 3, 4].map((i) => ({ index: i, distanceKm: 1, duree_sec: 256, allure: "4'16", fc: 165 }));

test('séance faite avec tours Strava : aucun bloc deviné ; blocs lus autrefois (blocsAuto) ignorés ; blocs saisis gardés', () => {
  const st = synthPlan({ start: '2026-11-02', km: [30, 32] });
  st.extra_w1_s1 = JSON.stringify({ type: 'frac', km: 10, d: "Fractionné 4×1000 m|3 km EF · 4 × 1000 m à 4'18 — 4'22 /km · récup 2 min", sched_date: '2026-11-04', sched_day: 3 });
  st.extra_w1_s1_done = true; st.extra_w1_s1_km = '10';
  const P = (o) => { st.extra_w1_s1_perf = JSON.stringify(Object.assign({ date: '2026-11-04', dur: '50:00', pace: "5'00", strava: { laps } }, o)); const a = loadApp({ now: '2026-11-05T10:00:00+01:00', state: st }); return a.prSessions(st).filter((x) => x.key === 'extra_w1_s1')[0].perf; };
  assert.equal(P({}).blocsAllure, undefined, 'rien lu dans les tours');
  assert.equal(P({ blocsAllure: ['4:16', '4:18'], blocsAuto: true }).blocsAllure, undefined, 'anciens blocs Strava ignorés');
  assert.deepEqual(JSON.parse(JSON.stringify(P({ blocsAllure: ['4:20', '4:19', '4:18', '4:17'] }).blocsAllure)), ['4:20', '4:19', '4:18', '4:17'], 'blocs saisis gardés');
});
