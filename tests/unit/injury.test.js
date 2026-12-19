// Prévoir les blessures : risque à 2 semaines appris sur l'historique
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('../helpers/frontend');
const J = (x) => JSON.parse(JSON.stringify(x));
const add = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

// 20 semaines de 4 séances (lun EF, mer EF, jeu tempo, sam longue) ; une semaine de surcharge (×1,6) en semaine 9, suivie d'une douleur gênante
function build(nowWeekKm){
  const st = { plan_start_date: '2026-07-06', _plan_engine: 'generated' };
  for (let w = 1; w <= 24; w++) {
    const mon = add('2026-07-06', (w - 1) * 7), f = w === 9 ? 1.6 : w >= 23 ? (nowWeekKm || 1) : 1;
    [[0, 'ef', 8], [2, 'ef', 8], [3, 'tempo', 10], [5, 'long', 14]].forEach(([d, type, km], i) => {
      const k = 'extra_w' + w + '_s' + i, date = add(mon, d), kk = Math.round(km * f);
      st[k] = JSON.stringify({ type, km: kk, d: (type === 'long' ? 'Sortie longue' : type === 'tempo' ? 'Tempo' : 'Footing EF') + '|x', sched_date: date, sched_day: d + 1 });
      if (date <= '2026-12-12') { st[k + '_done'] = true; st[k + '_km'] = String(kk); st[k + '_perf'] = JSON.stringify(Object.assign({ date, dur: '50:00', pace: '5:30', hr: 140 }, w === 10 && i === 0 ? { pain: { level: 2, zone: 'Mollet' } } : {})); }
    });
  }
  return st;
}
test('risque de blessure : semaine normale = faible ; même surcharge qu\'avant la douleur d\'octobre = élevé, épisode semblable, ajustement qui le fait baisser', () => {
  const calm = build(1), app0 = loadApp({ now: '2026-12-13T10:00:00+01:00', state: calm });
  const R0 = J(app0.injRisk(calm, '2026-12-13'));
  assert.equal(R0.level, 'low', J(R0.factors)); assert.ok(R0.events >= 1, 'la douleur de septembre est un épisode');
  // la semaine qui se termine (S23) et la suivante prévue chargées comme celle d'avant la douleur de septembre
  const hot = build(1.7), app = loadApp({ now: '2026-12-13T10:00:00+01:00', state: hot });
  const R = J(app.injRisk(hot, '2026-12-13'));
  assert.ok(R.score > R0.score, R0.score + ' → ' + R.score);
  assert.ok(R.factors.some((f) => f.k === 'load'), J(R.factors));
  const L = R.factors.find((f) => f.k === 'load'); assert.ok(L.w > 16, 'appris : la surcharge a précédé ta douleur (' + L.w + ')');
  assert.ok(R.like && R.like.k === 'pain' && R.like.common.includes('load'), J(R.like));
  assert.ok(R.adv && R.adv.score < R.score, 'un ajustement baisse le risque : ' + J(R.adv));
});
