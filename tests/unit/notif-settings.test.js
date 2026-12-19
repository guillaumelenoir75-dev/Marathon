// Réglage des notifications : un seul écran, mode calme
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('../helpers/frontend');
const J = (x) => JSON.parse(JSON.stringify(x));

test('notifications : liste par compte, mode calme = seulement les essentielles, réglages d\'avant remis en l\'enlevant', () => {
  const app = loadApp({ now: '2026-12-19T10:00:00+01:00', state: {} });
  assert.equal(app.nsItems(true).length, 11); assert.equal(app.nsItems(false).length, 4, 'athlète : pas de notifications du Coach');
  assert.ok(app.NS_LIST.every((n) => n[3] && n[6]), 'heure et exemple pour chacune');
  const before = { notif_shaker: false, notif_planif: true };
  const on = J(app.nsCalmPrefs(before, true, true));
  assert.equal(on._calm, true);
  assert.equal(on.notif_brief_matin, undefined, 'essentielle : inchangée'); assert.equal(on.notif_bedtime, undefined);
  assert.equal(on.notif_planif, false); assert.equal(on.notif_missed, false); assert.equal(on.notif_bilan_semaine, false);
  const off = J(app.nsCalmPrefs(on, false, true));
  assert.equal(off._calm, undefined); assert.equal(off.notif_shaker, false, 'désactivée avant : le reste'); assert.equal(off.notif_planif, true); assert.equal(off.notif_missed, true);
});
