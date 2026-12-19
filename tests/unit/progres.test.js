// Progrès en 3 cartes : niveau, volume, allure EF — un chiffre, une flèche, une phrase
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');
const J = (x) => JSON.parse(JSON.stringify(x));

test('Progrès : volume des 4 dernières semaines vs les 4 d\'avant, allure EF vs il y a 6 semaines', () => {
  const st = synthPlan({ start: '2026-10-05', km: [30, 30, 30, 30, 40, 40, 40, 40, 40, 30] });
  st.record_10km = '41:00'; st._records = { '10 km': { date: '2026-10-04' } };
  // séances faites jusqu'au 29 nov. : footings de plus en plus rapides à FC égale
  let i = 0;
  Object.keys(st).filter((k) => /^extra_w\d+_s\d+$/.test(k)).sort((a, b) => JSON.parse(st[a]).sched_date.localeCompare(JSON.parse(st[b]).sched_date)).forEach((k) => {
    const x = JSON.parse(st[k]); if (x.sched_date > '2026-11-29' || x.type === 'race') return;
    const pace = x.type === 'ef' || x.type === 'long' ? 345 - Math.floor(i++ / 2) : 270;
    st[k + '_done'] = true; st[k + '_km'] = String(x.km);
    const dur = Math.round(pace * x.km); st[k + '_perf'] = JSON.stringify({ date: x.sched_date, dur: Math.floor(dur / 60) + ':' + String(dur % 60).padStart(2, '0'), pace: Math.floor(pace / 60) + ':' + String(pace % 60).padStart(2, '0'), hr: x.type === 'ef' || x.type === 'long' ? 140 : 165 });
  });
  const app = loadApp({ now: '2026-12-02T10:00:00+01:00', state: st });
  const D = J(app.stProgData(st, '2026-12-02'));
  assert.equal(D.volume.v, 40, '4 dernières semaines à 40 km'); assert.equal(D.volume.pc, 33); assert.equal(D.volume.dir, 'up');
  assert.match(D.volume.t, /\+33 %/);
  assert.ok(D.ef && D.ef.d < 0, 'allure EF plus rapide : ' + J(D.ef)); assert.equal(D.ef.dir, 'up'); assert.match(D.ef.t, /plus vite qu'il y a 6 semaines/);
  assert.ok(D.level && D.level.v > 40, J(D.level));
});
