// Mode course : de J-3 au jour J, tout ce qui sert pour la course au même endroit
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');
const J = (x) => JSON.parse(JSON.stringify(x));

test('mode course : prochaine course à 3 jours au plus, jour J heure par heure, ravito, passages, liste gardée par course', () => {
  const st = synthPlan({ start: '2027-01-04', km: [40, 44, 48, 50, 40, 30] });
  // dernière semaine : la course (dimanche 14 févr.) devient un marathon objectif à 9h30
  const k = 'extra_w6_s2', x = JSON.parse(st[k]); x.km = 42.195; x.d = 'Marathon de Paris|course'; x.sched_time = '09:30'; st[k] = JSON.stringify(x);
  st.onboarding = { course: 'Marathon', date: x.sched_date, race_name: 'Marathon de Paris', target_time: '03:10:00', race_distance_km: 42.195 };
  st.target_time = '03:10:00';
  let app = loadApp({ now: '2027-02-09T10:00:00+01:00', state: st });
  assert.equal(app.rmNext(st, '2027-02-09'), null, 'J-5 : pas encore');
  app = loadApp({ now: '2027-02-12T10:00:00+01:00', state: st });
  const N = J(app.rmNext(st, '2027-02-12'));
  assert.equal(N.d, 2); assert.equal(N.title, 'Marathon de Paris');
  const D = J(app.rmData(st, '2027-02-12', { time: ['2027-02-14T09:00'], t: [7], h: [80], w: [25] }));
  assert.equal(D.cat, 'Marathon'); assert.equal(D.obj, true); assert.equal(D.target, 11400); assert.equal(D.src, 'ton objectif');
  assert.equal(D.wake, '6h00', 'réveil 3h30 avant'); assert.equal(D.plan[0].h, '6h30', 'petit-déjeuner 3 h avant');
  assert.equal(D.plan.find((p) => p.ic === '🏁').h, '9h30'); assert.equal(D.plan.find((p) => p.ic === '🎉').h, '12h40');
  assert.equal(D.gels.length, 4, J(D.gels)); assert.equal(D.gels[0].min, 40);
  assert.equal(D.pass.length, 9); assert.equal(D.pass[D.pass.length - 1].fin, true);
  assert.equal(D.wx.t, 7); assert.match(D.wear, /pull à jeter/);
  assert.ok(D.check.some((c) => c.id === 'gels' && /4 gels/.test(c.t))); assert.ok(D.check.some((c) => c.id === 'reveil' && /6h00/.test(c.t)));
  // liste cochée gardée pour cette course seulement
  st._race_check = { key: k, done: { dossard: 1 } };
  assert.equal(app.rmData(st, '2027-02-12').done, 1);
  st._race_check = { key: 'autre', done: { dossard: 1 } };
  assert.equal(app.rmData(st, '2027-02-12').done, 0);
});

test('mode course : une course de préparation (10 km) prend le temps prévu par ton niveau, sans gel', () => {
  const st = synthPlan({ start: '2027-01-04', km: [40, 44, 48, 50, 40, 30] });
  st.record_10km = '41:00'; st._records = { '10 km': { date: '2027-01-20' } };
  const app = loadApp({ now: '2027-02-14T07:00:00+01:00', state: st });
  const D = J(app.rmData(st, '2027-02-14'));
  assert.equal(D.d, 0); assert.equal(D.cat, '10 km'); assert.equal(D.obj, false); assert.equal(D.src, 'ton niveau du moment');
  assert.ok(D.target > 2200 && D.target < 2700, D.target); assert.equal(D.gels.length, 0); assert.equal(D.pass[0].km, 2);
});
