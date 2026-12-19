// Pilote automatique de nuit : charge l'état de l'admin, son historique (copies des prépas, courses Strava) et exécute le
// moteur de l'app (functions/engine.js) pour appliquer les ajustements des 7 prochains jours (apRun d'autopilot.js).
// Écrit seulement les séances modifiées, l'historique _plan_reviews, le résumé _autopilot_last (lu par le brief du matin et
// l'app) et _server_rev (l'app recharge son état au retour, avant toute écriture).
'use strict';
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();
const { ADMIN_UID, parisToday, healthMark } = require('./helpers');
const { loadEngine } = require('./engine');

async function runAutopilot(db, uid, today) {
  const base = `users/${uid}`;
  const state = (await db.ref(base + '/state').once('value')).val() || {};
  if (!state.plan_start_date) return { skip: 'pas de programme' };
  if ((state._autopilot || 'auto') === 'off') return { skip: 'désactivé' };
  const idx = (await db.ref(base + '/prep_index').once('value')).val() || {};
  const snaps = {};
  for (const id of Object.keys(idx)) {
    if (id === state._prep_id) continue;
    const s = (await db.ref(base + '/preps/' + id).once('value')).val();
    if (s) snaps[id] = (!s._plan_engine && !s.plan_start_date) ? Object.assign({}, s, { plan_start_date: '2026-03-09' }) : s;
  }
  const strava = (await db.ref(base + '/strava_history').once('value')).val() || null;
  const before = JSON.parse(JSON.stringify(state));
  const E = loadEngine({ state, now: today + 'T03:00:00Z', prepIndex: idx, snaps, strava, admin: uid === ADMIN_UID });
  const r = E.apRun(today);
  // risque de blessure à 2 semaines (progres-ui.js du moteur) : gardé pour l'accueil et le Coach
  let ir = null;
  try { const R = E.injRisk ? E.injRisk(state, today) : null; if (R) ir = { date: R.date, score: R.score, level: R.level, top: R.factors[0] ? R.factors[0].t : '', adv: R.adv ? R.adv.t : '' }; } catch (e) { ir = null; }
  if (!r) { if (ir) await db.ref(base + '/state/_inj_risk').set(ir); return { skip: 'rien à faire' }; }
  const up = {};
  Object.keys(state).forEach((k) => { if (JSON.stringify(state[k]) !== JSON.stringify(before[k])) up[k] = state[k]; });
  up._autopilot_last = JSON.parse(JSON.stringify(r));
  if (ir) up._inj_risk = ir;
  up._server_rev = Date.now();
  await db.ref(base + '/state').update(up);
  return { applied: r.applied, n: r.changes.length, mode: r.mode, keys: Object.keys(up).length };
}
exports.runAutopilot = runAutopilot;

exports.autopilotNightly = onSchedule(
  { schedule: '15 4 * * *', timeZone: 'Europe/Paris', timeoutSeconds: 120, memory: '512MiB' },
  async () => {
    try { const r = await runAutopilot(admin.database(), ADMIN_UID, parisToday()); console.log('[pilote] ', JSON.stringify(r));
      await healthMark('autopilot', true, r.skip || (r.applied ? r.n + ' ajustement(s)' : 'rien à ajuster')); }
    catch (e) { console.error('autopilotNightly:', e.message); await healthMark('autopilot', false, e.message); }
  }
);
