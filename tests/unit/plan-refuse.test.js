// Refuser un changement proposé : plus reproposé pour cette séance dans ce sens, nulle part (MAJ le plan, accueil, pilote de nuit)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, synthPlan } = require('../helpers/frontend');

function setup(){
  const st = synthPlan({ km: [30, 34, 38, 40, 42, 30], start: '2026-10-26' });
  st.record_10km = '40:00'; st._records = { '10 km': { date: '2026-10-10' } };
  st.onboarding = { course: '10 km', date: '2026-12-06', race_name: 'Course test' };
  return loadApp({ now: '2026-10-29T09:00:00+01:00', state: st });
}

test('changement refusé : plus proposé pour cette séance, ni dans ce sens ; les autres restent ; expire après la séance', () => {
  const app = setup();
  const a = app.prAnalyze(), p = a.proposals.find((x) => x.key === 'extra_w2_s1' && x.field === 'detail');
  assert.ok(p, 'allure proposée : ' + a.proposals.map((x) => x.key + ':' + x.field).join(','));
  const n0 = a.proposals.length;
  assert.equal(app.prRefuse([p]), 1);
  const a2 = app.prAnalyze();
  assert.equal(a2.proposals.filter((x) => x.key === 'extra_w2_s1' && x.field === 'detail').length, 0, 'plus reproposé');
  assert.equal(a2.proposals.length, n0 - 1, 'les autres restent');
  assert.equal(a2.refused.length, 1);
  // même séance, même sens, autre valeur : toujours refusé ; sens opposé : proposé
  const faster = Object.assign({}, p, { after: p.after.replace(/4'2\d/g, "4'20") });
  assert.equal(app.prRefSig(faster), app.prRefSig(p));
  const slower = Object.assign({}, p, { before: p.after, after: p.before, delta: -(p.delta || 0) });
  assert.notEqual(app.prRefSig(slower), app.prRefSig(p));
  // pilote de nuit : ne l'applique pas
  assert.equal(app.apSelect(a2, '2026-10-29').filter((x) => x.key === 'extra_w2_s1' && x.field === 'detail').length, 0);
  // passé la date de la séance, le refus s'efface ; « Les remettre » efface tout
  assert.equal(Object.keys(app.prRefusedMap(app.ctx.state, '2026-12-01')).length, 0);
  app.prUnrefuse();
  assert.ok(app.prAnalyze().proposals.some((x) => x.key === 'extra_w2_s1' && x.field === 'detail'), 'de nouveau proposé');
});

test('un changement du Coach n\'est jamais mémorisé comme refus du calcul', () => {
  const app = setup();
  assert.equal(app.prRefuse([{ key: 'extra_w2_s1', field: 'detail', src: 'coach', date: '2026-11-04', before: 'a', after: 'b' }]), 1);
  assert.equal(Object.keys(app.ctx.state._plan_refused || {}).length, 0);
});
