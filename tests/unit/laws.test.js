// « Ce qui te fait courir vite » : lois personnelles tirées de tout l'historique (laws-ui.js)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('../helpers/frontend');
const J = (x) => JSON.parse(JSON.stringify(x));
const add = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const pace = (s) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');

// 16 semaines de 3 footings ; nuits WHOOP alternées longues (8h) et courtes (6h20) ; après une nuit longue, 8 s/km plus vite à
// FC égale ; au-dessus de 18°, 10 s/km plus lent ; la FC varie un peu (allure liée à la FC : 1,5 s/km par battement)
function build(opt){
  opt = opt || {};
  const st = { plan_start_date: '2026-08-31', _plan_engine: 'generated', whoop_data: { sleeps: [], recoveries: [] } };
  let i = 0;
  for (let w = 1; w <= 16; w++) {
    const mon = add('2026-08-31', (w - 1) * 7);
    [0, 2, 4].forEach((d, ei) => {
      const date = add(mon, d), long = i % 2 === 0, hot = i % 3 === 0, hr = 136 + (i * 7) % 9;
      let p = 330 - 1.5 * (hr - 140) + (opt.sleep === false ? 0 : long ? -4 : 4) + (hot ? 10 : 0) - w * 0.5 + ((i * 13) % 5 - 2);
      const k = 'extra_w' + w + '_s' + ei;
      st[k] = JSON.stringify({ type: 'ef', km: 10, d: 'Footing EF|x', sched_date: date, sched_day: d + 1, sched_time: i % 2 ? '07:30' : '12:30' });
      st[k + '_done'] = true; st[k + '_km'] = '10';
      st[k + '_perf'] = JSON.stringify({ date, dur: '55:00', pace: pace(p), hr, meteo: { temperature: hot ? 22 : 10, heure_cible: (i % 2 ? '7' : '12') + 'h00' } });
      st.whoop_data.sleeps.push({ date, duration_hours: long ? '8h00' : '6h20' });
      st.whoop_data.recoveries.push({ date, score: long ? 72 : 45 });
      i++;
    });
  }
  return st;
}
test('lois perso : nuit longue = plus vite à cœur égal, chaleur = plus lent ; confiance, effectifs, aujourd\'hui, rien sans données', () => {
  const st = build(), app = loadApp({ now: '2026-12-20T10:00:00+01:00', state: st });
  const R = J(app.lwLaws(st, '2026-12-20'));
  assert.ok(R.n >= 40, 'sorties analysées ' + R.n);
  const sleep = R.laws.find((L) => L.id === 'sleep:easy');
  assert.ok(sleep, J(R.laws.map((L) => L.id)));
  assert.ok(sleep.e <= -5 && sleep.e >= -11, 'environ 8 s/km plus vite : ' + sleep.e);
  assert.match(sleep.t, /^Après une nuit de 7h30 ou plus : \d+ s\/km plus vite à cœur égal qu'après moins de 7h$/);
  assert.ok(['solid', 'likely'].includes(sleep.conf)); assert.ok(sleep.nA >= 6 && sleep.nB >= 6);
  const heat = R.laws.find((L) => L.id === 'heat:easy');
  assert.ok(heat && heat.e >= 6, 'chaleur : plus lent ' + J(heat));
  // la récupération suit le sommeil dans ces données : loi aussi, phrase avec « que »
  const rec = R.laws.find((L) => L.id === 'rec:easy'); assert.ok(rec); assert.match(rec.t, /à cœur égal que sous 50 %$/);
  // aujourd'hui : une nuit courte → la loi du sommeil s'applique
  st.whoop_data.sleeps.push({ date: '2026-12-20', duration_hours: '6h12' });
  const app2 = loadApp({ now: '2026-12-20T10:00:00+01:00', state: st });
  const R2 = J(app2.lwLaws(st, '2026-12-20'));
  const T = R2.today.find((x) => x.id === 'sleep:easy'); assert.ok(T, J(R2.today));
  assert.equal(T.g, 'B'); assert.match(app2.lwTodayLine(T), /^nuit de 6h1\d : d'habitude, \d+ s\/km plus lent à cœur égal\.$/);
  // sans effet du sommeil : pas de loi du sommeil
  const st0 = build({ sleep: false }), app0 = loadApp({ now: '2026-12-20T10:00:00+01:00', state: st0 });
  assert.ok(!J(app0.lwLaws(st0, '2026-12-20')).laws.some((L) => L.f === 'sleep'), 'pas de loi inventée');
  // presque rien : aucune loi, tout en apprentissage
  const few = { plan_start_date: '2026-12-01', _plan_engine: 'generated' };
  const appF = loadApp({ now: '2026-12-20T10:00:00+01:00', state: few });
  const F = J(appF.lwLaws(few, '2026-12-20')); assert.equal(F.laws.length, 0); assert.equal(F.n, 0);
});
test('lois perso : heure de la sortie lue dans la météo, sinon l\'heure prévue', () => {
  const app = loadApp({ now: '2026-12-20T10:00:00+01:00', state: {} });
  assert.equal(app.lwHour({ perf: { meteo: { heure_cible: '7h00' } }, x: { sched_time: '12:00' } }), 7);
  assert.equal(app.lwHour({ perf: {}, x: { sched_time: '18:30' } }), 18.5);
  assert.equal(app.lwHour({ perf: {}, x: {} }), null);
});
