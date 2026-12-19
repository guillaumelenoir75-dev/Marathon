// Plan › « Mettre à jour le plan » — optimisation (utilisé par plan-review.js) :
// charge réelle (7 j / 28 j), volume conseillé semaine par semaine, sortie longue pilotée, dérive cardiaque (splits Strava),
// séance test, récupération WHOOP, trajectoire vers l'objectif, bilan des allures proposées, annulation d'une mise à jour.

// ─── Historique complet : toutes les prépas enregistrées (copies figées) + la prépa en cours ───
// Toutes les analyses (charge, dérive, foulée, zones FC, niveau, allure EF, prédiction, Coach…) portent sur TOUT ce qui a été
// couru depuis la 1re séance enregistrée, pas seulement sur la prépa en cours : prAllDone(today) / prDoneLog(today).
// prPrefetch() charge les copies (une fois par prépa, en parallèle) ; _prPrevSnap = dernière prépa terminée (≤ 120 j).
let _prAllSnaps = {}, _prPrevSnap = null, _prPrevSnapId = null, _prPrefetching = null;
let _prHistGen = 0;   // + 1 quand des prépas ou l'historique Strava arrivent : les calculs gardés (carte « Ton plan », temps prévu) sont refaits
// Ancienne prépa Seine-Eure (plan écrit en dur, avant « Nouvelle prépa ») : ses séances sont déjà au format du programme (extra_w*,
// migration _plan_migrated) — il ne lui manque que le moteur, la date de début, la course et les semaines de décharge / d'affûtage.
// Appliqué aux copies lues (Mes prépas, historique) et, une fois, à l'état d'un admin resté sur ce plan (firebase.js).
const PR_LEGACY = { start: '2026-03-09', race: { race_name: 'Marathon Seine-Eure', course: 'Marathon', date: '2026-10-18', race_distance_km: 42.195, target_time: '4:00:00' }, recov: [8, 12, 16, 20], taper: [30, 31, 32] };
function prepLegacyConvert(st){
  if(!st || typeof st !== 'object' || st._plan_engine || !(st._plan_migrated || st.extra_w1_s0 != null)) return st;
  const o = Object.assign({}, st, { _plan_engine: 'generated', _plan_legacy: 'seine-eure' });
  if(!o.plan_start_date) o.plan_start_date = PR_LEGACY.start;
  if(!(o.onboarding && o.onboarding.date)) o.onboarding = Object.assign({}, o.onboarding || {}, PR_LEGACY.race);
  for(let w = 1; w <= 32; w++) if(o['meta_w' + w] == null && o['extra_w' + w + '_s0'] != null)
    o['meta_w' + w] = JSON.stringify({ phase: w >= 30 ? 'Affûtage' : '', isRecov: PR_LEGACY.recov.indexOf(w) >= 0, isTaper: PR_LEGACY.taper.indexOf(w) >= 0 });
  return o;
}
// clés ajoutées par la conversion (écrites une fois dans la base)
function prepLegacyKeys(st){ const o = prepLegacyConvert(st), up = {}; if(o === st) return null; Object.keys(o).forEach(function(k){ if(st[k] !== o[k]) up[k] = o[k]; }); return up; }
// état réel de la prépa en cours (« Voir et modifier » la prépa à venir remplace state)
function prRealState(){ const V = typeof _prepView !== 'undefined' && _prepView; return V && V.next && V.state ? V.state : state; }
function prPrefetch(){
  if(_prPrefetching) return _prPrefetching;
  let added = 0;
  _prPrefetching = (async function(){
    try {
      const today = prTodayIso();
      if(typeof _prepIndex !== 'undefined' && !_prepIndex && typeof _prepRef === 'function') _prepIndex = (await _prepRef('prep_index').once('value')).val() || {};
      const idx = (typeof _prepIndex !== 'undefined' && _prepIndex) || {}, real = prRealState();
      Object.keys(_prAllSnaps).forEach(function(k){ if(!idx[k]){ delete _prAllSnaps[k]; added++; } });   // prépa supprimée
      if(typeof _prepGetSnap === 'function'){
        await Promise.all(Object.keys(idx).filter(function(k){ return k !== real._prep_id && !_prAllSnaps[k]; }).map(function(id){
          return Promise.race([_prepGetSnap(id), new Promise(function(r){ setTimeout(function(){ r(null); }, 4000); })])
            .then(function(st){ if(st){ _prAllSnaps[id] = prepLegacyConvert(st); added++; } }).catch(function(){});
        }));
      }
      if(!_prStravaHist && await prStravaHistLoad()) added++;                   // courses Strava des années passées
      const id = Object.keys(idx).filter(function(k){ const p = idx[k]; return p && p.date && p.date <= today && k !== real._prep_id && prDays(p.date, today) <= 120 && _prAllSnaps[k]; })
        .sort(function(a, b){ return idx[b].date.localeCompare(idx[a].date); })[0];
      _prPrevSnap = id ? _prAllSnaps[id] : null; _prPrevSnapId = id || null;
    } catch(e) {}
  })().finally(function(){
    window._prPrefetchDone = true; setTimeout(function(){ _prPrefetching = null; }, 0);
    if(added){ _prAllCache = null; _prHistGen++; if(typeof prHistoryRefresh === 'function') prHistoryRefresh(); }
  });
  return _prPrefetching;
}
// ─── Historique Strava importé (toutes les années) : users/{uid}/strava_history, hors state ───
// chargé une fois par session (prPrefetch) ; synchronisé chaque jour par stravaHistSync (fonction stravaHistory)
let _prStravaHist = null;
async function prStravaHistLoad(force){
  if(_prStravaHist && !force) return _prStravaHist;
  if(typeof _prepRef !== 'function' || !(state && (state._strava_hist || state.strava_token))) return _prStravaHist;
  try { _prStravaHist = (await _prepRef('strava_history').once('value')).val() || {}; _prHistGen++; } catch(e) {}
  return _prStravaHist;
}
// course Strava → séance réalisée (même forme que prSessions) : type déduit (course, sortie longue, séance, footing)
function prStravaSessions(H){
  const ids = Object.keys(H || {}); if(!ids.length) return [];
  const kms = ids.map(function(k){ return H[k].km; }).sort(function(a, b){ return a - b; }), med = kms[Math.floor(kms.length / 2)] || 8;
  const fmt = function(s){ s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  return ids.map(function(id){
    const a = H[id]; if(!a || !a.d || !(a.km > 0)) return null;
    const type = a.w === 1 ? 'race' : (a.w === 2 || a.km >= Math.max(16, med * 1.6)) ? 'long' : a.w === 3 ? 'tempo' : 'ef';
    const mv = a.mv || a.el, perf = { date: a.d, dur: mv ? fmt(mv) : undefined, pace: mv ? prPace(mv / a.km) : undefined, hr: a.hr || undefined,
      strava: { fcMax: a.mx || undefined, cadence: a.cad || undefined, denivele_pos: a.up != null ? a.up : undefined }, imported: true };
    return { key: 'strava_' + id, w: null, ei: null, x: { type: type, km: a.km, d: a.n + '|', sched_date: a.d, sched_time: a.t }, perf: perf, date: a.d, title: a.n, detail: '', pace: null,
      done: true, skip: false, km: a.km, kmPlan: a.km, type: type, ext: true, elapsed: a.el, stravaId: id };
  }).filter(Boolean);
}
// courses Strava (marquées « course ») de distance officielle : 5 km, 10 km, semi, marathon (temps écoulé = temps de course)
function prStravaRaces(){
  const cat = function(km){ return km >= 4.9 && km <= 5.25 ? '5 km' : km >= 9.85 && km <= 10.45 ? '10 km' : km >= 20.9 && km <= 21.6 ? 'Semi-marathon' : km >= 41.9 && km <= 42.9 ? 'Marathon' : null; };
  return prStravaSessions(_prStravaHist).filter(function(s){ return s.type === 'race' && cat(s.km) && s.elapsed; })
    .map(function(s){ return { cat: cat(s.km), time: prTime(s.elapsed), date: s.date, label: s.title + ' (Strava)', strava: true }; });
}
// synchro quotidienne (tâches du jour) : 1re fois = tout l'historique, ensuite les nouvelles courses
async function stravaHistSync(force){
  if(typeof _prepView !== 'undefined' && _prepView) return null;
  if(!state.strava_token || typeof getAuthToken !== 'function') return null;
  const m = state._strava_hist || {};
  if(!force && m.at === prTodayIso()) return null;
  try {
    const token = await getAuthToken();
    const r = await fetch(FUNCTIONS_BASE + '/stravaHistory', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, body: JSON.stringify({ full: !!force }) });
    const j = await r.json(); if(!j.success) return j;
    state._strava_hist = { count: j.count, first: j.first, last: j.last, lastEpoch: j.lastEpoch, at: j.at };   // écrit aussi par le serveur : gardé à jour ici avant tout save()
    await prStravaHistLoad(true); _prAllCache = null; if(typeof prHistoryRefresh === 'function') prHistoryRefresh();
    return j;
  } catch(e) { return null; }
}

// historique chargé : les écrans d'analyse se recalculent
function prHistoryRefresh(){
  try {
    if(typeof rendered !== 'undefined'){ rendered.stats = false; rendered.plan = false; }
    // avant la fin du démarrage (historique chargé pendant l'écran de chargement) : rien à dessiner, l'accueil le fera (firebase.js)
    if(typeof firebaseReady !== 'undefined' && !firebaseReady) return;
    if(typeof prRenderHomeCard === 'function') prRenderHomeCard();
    if(typeof planCardRender === 'function') planCardRender();   // carte « Ton plan » et chances d'objectif : refaites avec tout l'historique
    const sc = document.getElementById('sc-stats'); if(sc && sc.style.display !== 'none' && typeof bsRenderStatsCard === 'function'){ bsRenderStatsCard(); if(typeof fmRenderStatsCard === 'function') fmRenderStatsCard(); }
  } catch(e) { diagSilent(e, 'plan-optim:prHistoryRefresh'); }
}
// états à analyser : prépa affichée, prépa en cours réelle, toutes les copies (sauf celle de la prépa en cours) ;
// copie figée consultée en lecture seule : ses seules données
function prHistoryStates(){
  const V = typeof _prepView !== 'undefined' && _prepView;
  if(V && !V.next) return [state];
  const real = prRealState(), out = [state];
  if(real !== state) out.push(real);
  Object.keys(_prAllSnaps).forEach(function(k){ if(k !== real._prep_id) out.push(_prAllSnaps[k]); });
  return out;
}
// toutes les séances réalisées (hors repos) jusqu'à today, dédoublonnées (date | type | km), triées par date ;
// s.date = date réelle, s.cur = prépa affichée, s.hard = plan Seine-Eure écrit en dur, s.gw = n° de semaine continu depuis la 1re séance
let _prAllCache = null;                                                         // { key, t, list } : 1 s au plus, vidé à chaque save()
function prHistoryChanged(){ _prAllCache = null; }
function prAllDone(today){
  today = today || prTodayIso();
  const states = prHistoryStates();
  const key = today + '|' + states.length + '|' + (_prStravaHist ? Object.keys(_prStravaHist).length : 0);
  if(_prAllCache && _prAllCache.key === key && _prAllCache.st0 === state && Date.now() - _prAllCache.t < 1000) return _prAllCache.list.slice();
  const out = [], seen = {}, dups = [];
  prHistoryStates().forEach(function(st){ prSessions(st).forEach(function(s){
    if(!s.done || s.type === 'rest') return;
    const d = s.perf && s.perf.date ? String(s.perf.date).slice(0, 10) : s.date;
    if(!d || d > today) return;
    const k = d + '|' + s.type + '|' + Math.round(s.km * 10);
    // même séance validée deux fois dans la même prépa (deux séances du plan pour une seule sortie) : comptée une fois, signalée
    if(seen[k]){ if(seen[k].st === st && seen[k].key !== s.key) dups.push({ s: s, first: seen[k].s, cur: st === state, date: d }); return; }
    seen[k] = { st: st, key: s.key, s: s };
    s.date = d; s.cur = st === state; s.hard = !st._plan_engine; out.push(s);
  }); });
  // courses Strava importées : ajoutées si aucune séance de l'app le même jour à ±8 % de km (la séance validée fait foi)
  const V = typeof _prepView !== 'undefined' && _prepView;
  if(_prStravaHist && !(V && !V.next)){
    const byDate = {}; out.forEach(function(s){ (byDate[s.date] = byDate[s.date] || []).push(s.km); });
    prStravaSessions(_prStravaHist).forEach(function(s){
      if(s.date > today) return;
      if((byDate[s.date] || []).some(function(km){ return Math.abs(km - s.km) <= Math.max(0.6, s.km * 0.08); })) return;
      s.cur = false; s.hard = false; out.push(s);
    });
  }
  out.sort(function(a, b){ return a.date.localeCompare(b.date); });
  const issues = typeof dqClean === 'function' ? dqClean(out, dups) : [];
  if(out.length){ const m0 = prMonday(out[0].date).getTime(); out.forEach(function(s){ s.gw = Math.round((prMonday(s.date).getTime() - m0) / 604800000) + 1; }); }
  _prAllCache = { key: key, st0: state, t: Date.now(), list: out, issues: issues };
  return out.slice();
}

// ─── Nettoyage des données : valeurs suspectes écartées des analyses (sauf « garder », state._data_keep) ───
// fcmax : pic de FC max sur un footing (capteur) ou au-dessus de la FC max ; hr : FC moyenne improbable (cadence prise pour la FC) ;
// pace : allure impossible ou incohérente avec km + durée (GPS) ; splits : tours à moins de 2'45/km (saut GPS) ;
// dup : même sortie validée sur deux séances du plan (déjà comptée une fois). Seule la valeur fautive est retirée, pas la séance.
function dqClean(list, dups){
  const keep = (typeof state !== 'undefined' && state && state._data_keep) || {}, ack = (typeof state !== 'undefined' && state && state._data_ack) || {}, issues = [];
  const ref = parseInt(state && state.fc_max) || parseInt(((state && state.onboarding) || {}).fc_max) || 196;
  const efMax = typeof hrEfMax === 'function' ? hrEfMax() : 148, P = function(x){ return prPace(x); };
  const durSec = function(t){ const p = String(t || '').split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : null; };
  const add = function(s, kind, msg, fix){
    const id = (s.date + '|' + s.key + '|' + kind).replace(/[.#$\[\]\/]/g, '_'), kept = !!keep[id];
    issues.push({ id: id, kind: kind, date: s.date, key: s.key, w: s.w, ei: s.ei, title: s.title, msg: msg, cur: !!s.cur, kept: kept, ack: !kept && !!ack[id] });
    if(!kept && fix) fix();
  };
  list.forEach(function(s){
    const p = s.perf || {}, st = p.strava || {}, hr = parseInt(p.hr) || null, easy = s.type === 'ef' || s.type === 'long', ps = prPaceSec(p.pace);
    const fm = parseInt(st.fcMax) || null;
    // (au-dessus de la FC max saisie sur une séance dure : plausible, sert à la relever — seul > 215 est impossible)
    if(fm && ((easy && hr && fm - hr > 35 && fm >= 0.95 * ref) || fm > 215))
      add(s, 'fcmax', 'FC max ' + fm + (fm > 215 ? ' impossible' : ' sur une sortie à ' + hr + ' de moyenne : pic du capteur probable'), function(){ p.strava = Object.assign({}, st); delete p.strava.fcMax; });
    if(hr && (hr < 85 || hr > 210 || (easy && hr > 0.92 * ref)))
      add(s, 'hr', 'FC moyenne ' + hr + ' improbable' + (easy ? ' pour une sortie facile' : '') + ' : capteur (cadence prise pour la FC ?)', function(){ delete p.hr; });
    if(ps){
      const d = durSec(p.dur), comp = d && s.km > 0 ? d / s.km : null;
      if(ps < 150 || ps > 600) add(s, 'pace', 'Allure ' + P(ps) + '/km impossible', function(){ delete p.pace; });
      // durée trop courte pour les km (saisie ou GPS) ; plus longue = arrêts (feux, marche) : l'allure en mouvement reste juste
      else if(comp && comp < ps * 0.85) add(s, 'pace', 'Allure ' + P(ps) + '/km incohérente avec ' + String(s.km).replace('.', ',') + ' km en ' + p.dur + ' (' + P(comp) + '/km) : GPS ?', function(){ delete p.pace; });
    }
    const bad = (st.splits || []).filter(function(sp){ const x = prPaceSec(sp.allure); return x && x < 165 && (sp.distanceKm == null || sp.distanceKm >= 0.5); });
    if(bad.length) add(s, 'splits', bad.length + ' km à ' + bad.map(function(sp){ return sp.allure; }).slice(0, 2).join(', ') + '/km : saut GPS', function(){ p.strava = Object.assign({}, p.strava || st); p.strava.splits = (st.splits || []).filter(function(sp){ return bad.indexOf(sp) < 0; }); });
  });
  dups.forEach(function(d){ const id = (d.date + '|' + d.s.key + '|dup').replace(/[.#$\[\]\/]/g, '_');
    issues.push({ id: id, kind: 'dup', date: d.date, key: d.s.key, w: d.s.w, ei: d.s.ei, title: d.s.title,
    msg: 'Même sortie validée aussi pour « ' + d.first.title + ' » : comptée une fois', cur: d.cur, kept: false, ack: !!ack[id], info: true }); });
  return issues;
}
// valeurs suspectes de tout l'historique (après le calcul de prAllDone)
function dqIssues(today){ prAllDone(today); return (_prAllCache && _prAllCache.issues) || []; }
// « garder » : la valeur est juste, elle revient dans les analyses (et n'est plus « confirmée erreur »)
function dqKeep(id, on){
  _dqSet('_data_keep', id, on); if(on) _dqSet('_data_ack', id, false);
  prHistoryChanged();
}
// « confirmer » : c'est bien une erreur, elle reste écartée ; traitée = plus signalée (le bandeau disparaît)
function dqAck(id, on){
  _dqSet('_data_ack', id, on); if(on) _dqSet('_data_keep', id, false);
  prHistoryChanged();
}
// remettre « à vérifier »
function dqReset(id){ _dqSet('_data_keep', id, false); _dqSet('_data_ack', id, false); prHistoryChanged(); }
function _dqSet(k, id, on){
  const m = Object.assign({}, state[k] || {}); if(!!m[id] === !!on) return;
  if(on) m[id] = true; else delete m[id];
  state[k] = Object.keys(m).length ? m : undefined; if(!state[k]) delete state[k];
  if(typeof dbRef !== 'undefined' && dbRef) dbRef.child(k).set(state[k] || null).catch(function(){});
}
// valeurs encore à vérifier (ni gardées, ni confirmées)
function dqPending(today){ return dqIssues(today).filter(function(i){ return !i.kept && !i.ack; }); }
const prAddDays = function(iso, n){ const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return prIso(d); };
const prMean = function(a){ return a.length ? a.reduce(function(x, y){ return x + y; }, 0) / a.length : null; };
const prPaceSec = function(t){ const m = String(t || '').match(/(\d{1,2})['’:](\d{2})/); return m ? prParsePace(m[1], m[2]) : null; };

// ─── 2. Charge réelle ───────────────────────────────────────────────────────
// séances réalisées de tout l'historique : date, km, type
function prDoneLog(today){
  return prAllDone(today).map(function(s){ return { date: s.date, km: s.km, type: s.type, s: s, src: s.cur ? 'cur' : 'hist' }; });
}
function prLoad(today){
  const log = prDoneLog(today);
  const sum = function(n){ return log.filter(function(x){ const d = prDays(x.date, today); return d >= 0 && d < n; }).reduce(function(a, x){ return a + x.km; }, 0); };
  const k7 = sum(7), k28 = sum(28), chronic = k28 / 4;
  return { k7: Math.round(k7), k28: Math.round(k28), chronic: Math.round(chronic), acwr: chronic >= 5 ? k7 / chronic : null, log: log };
}

// ─── 1 + 3. Volume conseillé et sortie longue ───────────────────────────────
const PR_PEAK = { '5 km': 1.0, '10 km': 1.05, 'Semi-marathon': 1.15, 'Marathon': 1.25 };
const PR_LONG_CAP = { '5 km': 14, '10 km': 16, 'Semi-marathon': 22, 'Marathon': 32 };
const PR_REC_DAYS = { 'Marathon': 26, 'Semi-marathon': 13, '10 km': 6, '5 km': 3 };
// Courbe cible : reprise après marathon / semi (≈ 40 → 85 % de ta base), progression ≤ +12 %/semaine vers le pic de la course,
// semaines allégées à ~78 %, affûtage (2 dernières semaines), plafond si la semaine passée n'a pas été faite,
// garde-fou de charge (7 j ≤ 1,35 × moyenne 28 j). Retourne les cibles par semaine et les propositions de km.
function prVolumePlan(st, a){
  const today = a.opt.today, W = prWeeks(st, today), weeks = Object.keys(W).map(Number).sort(function(x, y){ return x - y; }).map(function(w){ return W[w]; });
  const base = a.opt.habitual || (a.load && a.load.chronic >= 12 ? a.load.chronic : null);
  if(!base || !weeks.length) return null;
  const cat = a.opt.raceCat, longRace = cat === 'Marathon' || cat === 'Semi-marathon';
  // pic visé : ton volume habituel × repère de la distance, relevé vers ce que demande ton objectif à ton niveau (plan-adapt.js),
  // sans dépasser +60 % de ton habitude dans une seule prépa
  const perWeek = (function(){ const c = Object.keys(W).map(function(w){ return W[w].sess.filter(function(s){ return s.type !== 'rest' && s.type !== 'race'; }).length; }).filter(function(n){ return n > 0; }).sort(); return c.length ? c[Math.floor(c.length / 2)] : null; })();
  const goalPeak = typeof paGoalPeak === 'function' ? paGoalPeak(cat, Math.max(a.opt.goalVdot || 0, (a.fit && a.fit.vdot) || 0), perWeek) : null;
  // … et jamais sous le pic écrit dans ton plan : ce qui le borne, c'est la progression semaine après semaine depuis ce que tu as
  // vraiment couru (+12 à 15 %), pas ton volume de la prépa précédente
  const planPeak = Math.max.apply(null, weeks.filter(function(o){ return !o.past && !o.race && o.kind !== 'taper'; }).map(function(o){ return o.km; }).concat([0]));
  // meilleur volume déjà tenu 4 semaines (2 dernières années, tout l'historique) : le pic peut y remonter, sans dépasser ce que demande l'objectif
  const best4 = a.opt.histBest4 || 0;
  const peak = Math.max(base * (PR_PEAK[cat] || 1.1), goalPeak ? Math.min(goalPeak, base * 1.6) : 0, planPeak, best4 ? Math.min(best4, goalPeak || best4, base * 1.6) : 0);
  const raceW = weeks.filter(function(o){ return o.race; }).map(function(o){ return o.w; }).pop();
  const lr = a.opt.lastRace, recD = lr && (lr.cat === 'Marathon' || lr.cat === 'Semi-marathon') ? PR_REC_DAYS[lr.cat] : null;
  const longCap = (PR_LONG_CAP[cat] || 20) + (peak >= ({ 'Semi-marathon': 50, 'Marathon': 70, '10 km': 45, '5 km': 40 }[cat] || 999) ? 2 : 0);   // objectif ambitieux : sortie longue un peu plus longue
  // plus longue sortie des 8 dernières semaines (prépa précédente comprise) : une sortie déjà encaissée n'est pas un risque
  const recentLong = Math.max.apply(null, (a.load ? a.load.log : []).filter(function(x){ return x.type === 'long' && prDays(x.date, today) <= 56; }).map(function(x){ return x.km; }).concat([0]));
  const out = { base: Math.round(base), peak: Math.round(peak), goalPeak: goalPeak, weeks: [], proposals: [], horizonWeeks: [] };
  const noUp = !!a.opt.noVolumeUp;                                                // fatigue WHOOP / douleur : pas de hausse cette semaine
  // hausse que tu encaisses : apprise sur tout ton historique (hausses suivies ou non d'une douleur / d'un arrêt), sinon ta recette, sinon +12 %
  const REC = a.opt.recette || null, HP = a.opt.histProg || null;
  const PROG0 = HP ? HP : REC && REC.progression >= 1.03 && REC.progression <= 1.2 ? REC.progression : 1.12;
  // ce que tu encaisses (3 semaines) : facile → un cran de plus, dur → pas de hausse (plan-adapt.js)
  const PROG = typeof paProg === 'function' ? paProg(PROG0, a.opt.absorb) : PROG0; out.prog = PROG;
  // progression mesurée depuis la dernière semaine de charge (pas depuis une semaine allégée) ; propositions de km sur 4 semaines
  let lastBuild = null, prevT = null, prevLong = null, buildLong = null, prevPast = null, firstFuture = true, nFuture = 0;
  weeks.forEach(function(o){
    const longS = o.sess.filter(function(s){ return s.type === 'long'; }).sort(function(x, y){ return y.kmPlan - x.kmPlan; })[0];
    if(o.past){
      const done = o.sess.filter(function(s){ return s.done && s.type !== 'race'; }).reduce(function(x, s){ return x + s.km; }, 0);
      // séances des 2 derniers jours pas encore validées (sortie longue du dimanche le lundi matin…) : comptées comme prévues
      const pending = o.sess.filter(function(s){ return !s.done && s.type !== 'race' && s.date && prDays(s.date, today) <= 2; }).reduce(function(x, s){ return x + s.kmPlan; }, 0);
      const real = done + pending, ok = o.km <= 0 || real >= o.km * 0.8;
      out.weeks.push({ w: o.w, from: o.from, plan: Math.round(o.km), done: Math.round(done), target: null, past: true, kind: o.kind });
      prevPast = { plan: o.km, done: real, kind: o.kind, race: o.race };
      prevT = ok ? o.km : Math.max(real, o.km * 0.6);                            // semaine faite (≥ 80 %) : le plan sert de référence
      prevLong = longS ? (longS.done ? longS.km : longS.kmPlan) : prevLong;
      if(o.kind !== 'recov' && !o.race){ lastBuild = prevT; buildLong = prevLong; }
      return;
    }
    const toRace = raceW != null ? raceW - o.w : null;
    // course de préparation (semi test d'un marathon…) : semaine laissée telle quelle, sans servir de référence
    if(o.race && toRace !== 0){ nFuture++; out.weeks.push({ w: o.w, from: o.from, plan: Math.round(o.km), target: Math.round(o.km), after: Math.round(o.km), why: 'course de préparation', kind: o.kind, now: o.now, changed: false }); firstFuture = false; return; }
    let t, why;
    // affûtage selon la distance : 10 km 90 % → 60 % ; semi 90 → 75 → 50 % ; marathon 80 → 60 → 40 % du pic
    let TAPER = cat === 'Marathon' ? [0.4, 0.6, 0.8] : cat === 'Semi-marathon' ? [0.5, 0.75, 0.9] : [0.6, 0.9];
    // recette : affûtage de ta dernière course réussie de la même famille (borné à ± 0,15 autour des repères)
    const RT = REC && REC.taper && REC.taper[longRace ? 'long' : 'short'];
    if(RT){ const own = [RT.w0, RT.w1, RT.w2]; TAPER = TAPER.map(function(f, i){ const x = own[i]; return x > 0 ? Math.max(f - 0.15, Math.min(f + 0.15, x)) : f; }); }
    if(toRace != null && toRace >= 0 && toRace < TAPER.length){ t = peak * TAPER[toRace]; why = toRace === 0 ? 'semaine de course' : toRace === TAPER.length - 1 ? 'début d\'affûtage' : 'affûtage'; }
    else if(o.kind === 'recov'){ t = lastBuild ? lastBuild * 0.78 : o.km; why = 'semaine allégée'; }   // sans semaine de charge avant : le plan fait foi
    else { t = Math.min(peak, (lastBuild || o.km) * PROG); why = t >= peak - 0.5 ? 'pic de la prépa (~' + Math.round(peak) + ' km)' : (PROG <= 1 ? 'séances récentes dures : volume stable' : 'progression ≤ +' + Math.round((PROG - 1) * 100) + ' %/semaine') + (PROG > PROG0 ? ' (séances récentes faciles)' : HP && PROG > 1 ? ' (ton historique)' : PROG0 !== 1.12 && PROG > 1 ? ' (ta recette)' : ''); }
    // reprise après un marathon / semi : pourcentage de ta base selon le nombre de jours depuis la course
    const ds = recD && o.from ? prDays(lr.date, o.from) : null;
    if(ds != null && ds >= 0 && ds < recD * 1.08){
      const f = ds < recD * 0.27 ? 0.4 : ds < recD * 0.54 ? 0.55 : ds < recD * 0.8 ? 0.7 : 0.85;
      const r = base * f;
      if(!(toRace != null && toRace <= 1 && r > t)){ t = r; why = 'reprise J+' + ds + ' après ta course : ~' + Math.round(f * 100) + ' % de ta base'; }
    }
    if(firstFuture){
      // semaine passée pas faite : on ne rattrape pas, on repart de ce qui a été fait
      if(prevPast && prevPast.kind !== 'recov' && !prevPast.race && prevPast.plan > 0 && prevPast.done < prevPast.plan * 0.8){
        const cap = Math.max(prevPast.done * 1.15, prevPast.plan * 0.6);
        if(cap < t){ t = cap; why = 'semaine passée faite à ' + Math.round(prevPast.done / prevPast.plan * 100) + ' % : on repart de là'; }
      }
      // garde-fou de charge réelle
      if(a.load && a.load.chronic >= 10){
        const cap = a.load.chronic * 1.35;
        if(cap < t && !(ds != null && ds < recD * 1.08)){ t = cap; why = 'charge réelle : ~' + a.load.chronic + ' km/sem sur 28 jours'; }
      }
      if(a.load && a.load.acwr && a.load.acwr > 1.5 && o.now){ t = Math.min(t, o.km * 0.8); why = 'charge des 7 derniers jours élevée (' + prV(a.load.acwr) + '× ta moyenne)'; }
    }
    firstFuture = false;
    t = Math.round(t);
    // km proposés jusqu'à la fin de la prépa ; au-delà des 4 prochaines semaines, la cible n'est qu'une projection
    // de ta charge actuelle : elle peut faire monter le plan, jamais le raboter (le plan écrit fait foi)
    const far = nFuture >= 4, horizon = nFuture++ < 26;
    if(horizon) out.horizonWeeks.push(o.w);
    const build = o.kind !== 'recov' && !(toRace != null && toRace < TAPER.length) && !(ds != null && ds < recD * 1.08);
    // sortie longue : progression depuis la précédente (+2 km), repère 32-40 % du volume, plafond selon la course
    let longTo = null, longWhy = '';
    if(longS && !longS.done && (!longS.date || longS.date >= today)){
      const share = t < 40 ? 0.4 : 0.32;
      const refLong = o.kind === 'recov' ? prevLong : (buildLong != null ? buildLong : prevLong);
      let up = Math.min(longCap, Math.max(share * t, refLong != null ? refLong : 0, recentLong * 0.6), refLong != null ? Math.max(refLong + 2, recentLong * 0.75) : Infinity);
      if(o.kind === 'recov' || (toRace != null && toRace < TAPER.length - 1)) up = Math.min(up, (refLong || longS.kmPlan) * 0.85);   // allégée / affûtage (10 km : semaine de course seulement)
      up = Math.max(up, 6);
      if(!horizon || (noUp && o.now && longS.kmPlan <= up + 1)){}
      else if(longS.kmPlan > up + 1 && !far){ longTo = Math.round(up); longWhy = 'sortie longue : ' + (refLong != null && Math.round(up) === Math.round(refLong + 2) && recentLong * 0.75 <= refLong + 2 ? '+2 km max après ' + refLong + ' km' : up === longCap ? 'plafond ' + longCap + ' km pour ta course' : 'pas plus de ~' + Math.round(up) + ' km cette semaine'); }
      else if(o.kind !== 'recov' && !(toRace != null && toRace <= 2) && longS.kmPlan < up * 0.75 - 1){ longTo = Math.round(Math.min(up, longS.kmPlan + 3)); longWhy = 'sortie longue un peu courte pour ta base'; }
    }
    // répartition : sortie longue d'abord, puis footings EF au prorata
    const adj = o.sess.filter(function(s){ return !s.done && (!s.date || s.date >= today) && s.type === 'ef'; });
    // zone conseillée = cible ± 15 % : seules les semaines qui en sortent sont corrigées (jusqu'au bord de la zone)
    // en construction, la hausse reste proche de +12 %/semaine (+4 % de tolérance, +10 % au pic) ; ailleurs ± 15 %
    const hiZ = t * (build ? (t >= peak - 0.5 ? 1.1 : 1.04) : 1.15), loZ = t * 0.85;
    let goal = o.km > hiZ ? (far ? null : hiZ) : o.km < loZ ? Math.min(loZ, o.km * 1.25) : null;
    if(goal != null && goal > o.km && ((noUp && o.now) || (toRace != null && toRace < TAPER.length))) goal = null;   // affûtage / fatigue : jamais de hausse
    const changes = {};
    let target = Math.round(o.km);
    if(longTo != null){ changes[longS.key] = { s: longS, to: longTo, why: longWhy }; target += longTo - longS.kmPlan; }
    if(horizon && goal != null && Math.abs(goal - o.km) >= 3 && adj.length){
      const want = Math.round(goal) - target;
      const sumEf = adj.reduce(function(x, s){ return x + s.kmPlan; }, 0) || 1;
      const lim = (longTo != null ? longTo : longS ? longS.kmPlan : 99) - 1;
      adj.forEach(function(s){
        let to = Math.round(s.kmPlan + want * s.kmPlan / sumEf);
        to = Math.max(3, Math.min(to, s.kmPlan + 5, lim));
        if(to !== s.kmPlan) changes[s.key] = { s: s, to: to, why: 'semaine ' + Math.round(o.km) + ' → ' + t + ' km conseillés (' + why + ')' };
      });
    }
    let after = o.km; Object.keys(changes).forEach(function(k){ after += changes[k].to - changes[k].s.kmPlan; });
    out.weeks.push({ w: o.w, from: o.from, plan: Math.round(o.km), target: t, after: Math.round(after), why: why, kind: o.kind, now: o.now, changed: Object.keys(changes).length > 0 });
    Object.keys(changes).forEach(function(k){
      const c = changes[k], s = c.s;
      out.proposals.push({ key: s.key, w: s.w, date: s.date, field: 'km', title: s.title, type: s.type, before: s.kmPlan, after: c.to, src: 'calcul', kind: 'volume',
        delta: c.to - s.kmPlan, reason: 'Volume : ' + c.why + '.', short: (c.to > s.kmPlan ? 'Plus de volume : ' : 'Moins de volume : ') + c.why + '.' });
    });
    prevT = after; prevLong = longTo != null ? longTo : longS ? longS.kmPlan : prevLong;
    if(o.kind !== 'recov' && !(toRace != null && toRace < 3)){ lastBuild = after; buildLong = prevLong; }
  });
  return out;
}

// ─── 5. Dérive cardiaque (splits Strava des footings et sorties longues) ────
// efficacité = vitesse / FC ; dérive = baisse d'efficacité entre la 1re et la 2e moitié (1er km écarté)
function prDrift(today){
  const runs = prDoneLog(today).filter(function(x){ return (x.type === 'ef' || x.type === 'long') && prDays(x.date, today) <= 42 && !(typeof vmaIsPart === 'function' && vmaIsPart(x.s)) && !(typeof alcRunAffected === 'function' && alcRunAffected(x.date)); }).map(function(x){
    const sp = (((x.s.perf || {}).strava || {}).splits || []).filter(function(p){ return p.allure && p.fc && p.distanceKm >= 0.9; });
    if(sp.length < 6) return null;
    const body = sp.slice(1), h = Math.floor(body.length / 2);
    // allure ajustée à la pente (Strava) si connue : une côte en 2e moitié n'est pas prise pour une dérive
    const eff = function(arr){ return prMean(arr.map(function(p){ const s = +p.gap >= 120 && +p.gap <= 900 ? +p.gap : prPaceSec(p.allure); return s ? (1000 / s) / p.fc : null; }).filter(Boolean)); };
    const e1 = eff(body.slice(0, h)), e2 = eff(body.slice(h));
    return e1 && e2 ? { date: x.date, km: x.km, type: x.type, drift: (e1 - e2) / e1 * 100 } : null;
  }).filter(Boolean).sort(function(a, b){ return b.date.localeCompare(a.date); }).slice(0, 5);
  if(!runs.length) return null;
  const avg = prMean(runs.map(function(r){ return r.drift; }));
  return { avg: avg, n: runs.length, runs: runs, label: avg < 3 ? 'excellente' : avg < 5 ? 'solide' : avg < 8 ? 'à consolider' : 'fragile' };
}

// ─── 6. Séance test (5 km) toutes les ~6 semaines sans repère ───────────────
const PR_TEST = { t: 'Test 5 km', d: '3 km EF · 5 km test : à fond, régulier · 2 km EF', km: 10, type: 'tempo' };
// pas de test à moins de 10 semaines d'un marathon (sinon 3 semaines), ni à la place d'une séance à allure marathon / course / semi (demandé)
function prTestLatest(R, d){ return prAddDays(R.date, predRaceCat(R) === 'Marathon' ? -70 : -d); }
function prTestKeep(s){ return /allure (marathon|course)|rythme (du )?semi|\bAM\b/i.test(s.title + ' ' + (s.detail || '')); }
function prTestProposal(st, a){
  const today = a.opt.today, raceDate = a.race && a.race.date; if(!raceDate) return null;
  const sess = prSessions(st);
  if(sess.some(function(s){ return !s.done && /^Test\b/i.test(s.title); })) return null;
  let lastB = null;
  (a.fit.sources || []).forEach(function(x){ if(x.kind === 'course' && x.date && x.date <= today && (!lastB || x.date > lastB)) lastB = x.date; });
  (st === state && typeof prAllDone === 'function' ? prAllDone(today) : sess).forEach(function(s){ if(s.done && /^Test\b/i.test(s.title) && s.date && (!lastB || s.date > lastB)) lastB = s.date; });
  if(typeof vmaIsTest === 'function' && sess.some(function(s){ return !s.done && !s.skip && vmaIsTest(s); })) return null;   // un test VMA est déjà prévu : un test à la fois
  if(typeof vmaTests === 'function') vmaTests(st, today).forEach(function(t){ if(!lastB || t.date > lastB) lastB = t.date; });
  if(raceDate <= today) return null;
  const W = prWeeks(st, today), due = lastB ? prAddDays(lastB, 35) : today, latest = prTestLatest(a.race, 21), soon = prAddDays(today, 5);
  const cand = sess.filter(function(s){ const o = W[s.w]; return !s.done && !s.skip && (s.type === 'tempo' || s.type === 'frac') && s.date && s.date >= soon && s.date >= due && s.date <= latest && !prTestKeep(s) && o && o.kind !== 'recov' && o.kind !== 'taper' && !o.race; })
    .sort(function(x, y){ return x.date.localeCompare(y.date); });
  if(!cand.length) return null;
  const s = cand.find(function(x){ return x.type === 'tempo' && prDays(cand[0].date, x.date) <= 7; }) || cand[0];
  const weeksAgo = lastB ? Math.round(prDays(lastB, s.date) / 7) : null;
  return { key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: Object.assign({}, PR_TEST),
    src: 'calcul', kind: 'test', reason: 'Séance test : ' + (weeksAgo ? 'dernier repère il y a ' + weeksAgo + ' semaines' : 'aucun repère récent') + ', un 5 km à fond recale ton niveau et toutes tes allures.',
    short: (weeksAgo ? 'Dernier repère il y a ' + weeksAgo + ' semaines' : 'Aucun repère récent') + ' : un 5 km test recale ton niveau et tes allures.' };
}
// temps d'un test 5 km réalisé : bloc saisi, tour Strava de ~5 km, sinon allure moyenne si la séance fait ~5 km
function prTestTime(s){
  const ok = function(t){ return t >= 750 && t <= 3000 ? t : null; };          // 5 km entre 12'30 et 50'
  const bl = (s.perf.blocsAllure || []).filter(Boolean).map(prPaceSec).filter(Boolean);
  if(bl.length === 1){ const v = bl[0]; return ok(v * 5) || ok(v); }          // allure « 4:10 » ou temps « 20:50 » saisi à la place
  return _prTestTimeLaps(s, ok);
}
function _prTestTimeLaps(s, ok){
  const laps = (((s.perf || {}).strava || {}).laps || []).filter(function(l){ return l.distanceKm >= 4.8 && l.distanceKm <= 5.3 && l.duree_sec; });
  if(laps.length) return ok(laps[0].duree_sec / laps[0].distanceKm * 5);
  const p = prPaceSec(s.perf.pace); if(p && s.km >= 4.8 && s.km <= 5.3) return ok(p * 5);
  return null;
}

// ─── 7. WHOOP : récupération et VFC des derniers jours ──────────────────────
function prWhoop(today){
  const wd = state.whoop_data;
  // récupération corrigée de l'alcool de la veille (alcohol.js) : une nuit arrosée n'est pas de la fatigue d'entraînement
  const M = typeof alcModel === 'function' && state._alcohol ? alcModel(today) : null;
  const raw = ((wd && wd.recoveries) || []).filter(function(r){ return r && r.date && r.score != null; }).sort(function(a, b){ return b.date.localeCompare(a.date); });
  const rec = M ? raw.map(function(r){ return alcCorrectRecovery(r, M); }) : raw;
  if(!rec.length || prDays(rec[0].date, today) > 2) return null;
  const last3 = rec.slice(0, 3), base = rec.slice(3, 14).filter(function(r){ return r.hrv; });
  const red = last3.filter(function(r){ return r.score < 34; }).length, avg3 = prMean(last3.map(function(r){ return r.score; }));
  const hrv3 = prMean(last3.filter(function(r){ return r.hrv; }).map(function(r){ return r.hrv; })), hrvB = base.length >= 5 ? prMean(base.map(function(r){ return r.hrv; })) : null;
  const hrvDrop = hrv3 && hrvB ? (hrv3 / hrvB - 1) * 100 : null;
  const tired = red >= 2 || avg3 < 40 || (hrvDrop != null && hrvDrop <= -15);
  // part due à l'alcool : la récupération brute aurait signalé une fatigue que la récupération corrigée n'explique pas
  const raw3 = raw.slice(0, 3), rawAvg = prMean(raw3.map(function(r){ return r.score; })), rawRed = raw3.filter(function(r){ return r.score < 34; }).length;
  const alc = last3.some(function(r){ return r._alc; }) ? { nights: last3.filter(function(r){ return r._alc; }).map(function(r){ return { date: r.date, l: r._alc }; }), rawAvg3: Math.round(rawAvg), explained: !tired && (rawRed >= 2 || rawAvg < 40) } : null;
  return { tired: tired, fresh: avg3 >= 67 && (hrvDrop == null || hrvDrop >= -5),
    avg3: Math.round(avg3), red: red, hrvDrop: hrvDrop != null ? Math.round(hrvDrop) : null, scores: last3.map(function(r){ return Math.round(r.score); }), alc: alc };
}
// séances déjà allégées par une mise à jour (WHOOP / douleur) depuis une date : pas de nouvel allègement par-dessus
function prEasedSince(st, since){
  const out = {};
  (st._plan_reviews || []).forEach(function(h){ if(h.undone || !h.date || h.date < since) return; (h.changes || []).forEach(function(c){ if(c.kind === 'whoop' || c.kind === 'pain') out[c.ref] = 1; }); });
  return out;
}
function prWhoopProposals(st, a, wh){
  if(!wh || !wh.tired) return [];
  const today = a.opt.today, end = prAddDays(today, 3), eased = prEasedSince(st, prAddDays(today, -4));
  const efTxt = (function(){ const c = {}; prSessions(st).forEach(function(s){ if(s.type === 'ef' && s.pace) c[s.pace.text] = (c[s.pace.text] || 0) + 1; }); const k = Object.keys(c).sort(function(x, y){ return c[y] - c[x]; })[0]; return k || (a.fit.paces ? prPace(a.fit.paces.E[0]) + ' — ' + prPace(a.fit.paces.E[1]) + ' /km' : 'allure très facile'); })();
  const why = 'WHOOP : récupération ' + wh.scores.map(function(x){ return x + ' %'; }).join(', ') + (wh.hrvDrop != null && wh.hrvDrop < 0 ? ', VFC ' + wh.hrvDrop + ' % vs ta moyenne' : '');
  const S = prSessions(st), open = S.filter(function(s){ return !s.done && !s.skip && s.date; }), swapped = {}, out = [];
  const hardT = function(x){ return ['tempo', 'frac', 'long', 'race'].indexOf(x.type) >= 0; };
  // plutôt que d'alléger : la séance de qualité passe à un jour facile plus loin dans la semaine (≥ 2 jours, 48 h avant et après une autre séance dure),
  // le footing de ce jour-là prend sa place
  const swapFor = function(s){
    if(prWeeks(st, today)[s.w] && prWeeks(st, today)[s.w].kind === 'taper') return null;
    return open.filter(function(x){ return x.w === s.w && x.type === 'ef' && !swapped[x.key] && !eased[x.key] && x.date > s.date && prDays(today, x.date) >= 2
      && !open.some(function(y){ return y.key !== s.key && y.key !== x.key && hardT(y) && Math.abs(prDays(y.date, x.date)) <= 1; })
      && !(typeof cpFixedOn === 'function' && cpFixedOn(st, prWeekday(x.date)).some(function(f){ return (f.gap || 0) >= 12; })); })
      .sort(function(x, y){ return x.date.localeCompare(y.date); })[0] || null;
  };
  open.filter(function(s){ return s.date >= today && s.date <= end && s.type !== 'race' && s.type !== 'rest' && !eased[s.key]; }).forEach(function(s){
    if(s.type !== 'tempo' && s.type !== 'frac') return;
    const x = swapFor(s); if(!x) return;
    swapped[s.key] = swapped[x.key] = 1;
    const day = function(d){ return prFmtDate(d, { weekday: 'long' }); }, pair = 'swap-' + s.key;
    out.push({ key: s.key, w: s.w, date: s.date, field: 'date', title: s.title, type: s.type, before: s.date, after: x.date, src: 'calcul', kind: 'whoop', pair: pair,
      reason: why + ' : ' + s.title + ' décalée au ' + day(x.date) + ', le temps de récupérer (rien n\'est retiré).', short: why + ' : décalée au ' + day(x.date) + ', rien n\'est retiré.' });
    out.push({ key: x.key, w: x.w, date: x.date, field: 'date', title: x.title, type: x.type, before: x.date, after: s.date, src: 'calcul', kind: 'whoop', pair: pair,
      reason: 'Échangée avec ' + s.title + ' (fatigue WHOOP).', short: 'Échangée avec ' + s.title + '.' });
  });
  return out.concat(S.filter(function(s){ return !s.done && s.date && s.date >= today && s.date <= end && s.type !== 'race' && s.type !== 'rest' && !s.skip && !eased[s.key] && !swapped[s.key]; }).map(function(s){
    if(s.type === 'tempo' || s.type === 'frac') return { key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type },
      after: { t: 'Footing EF', d: efTxt, km: Math.max(4, Math.round(s.kmPlan * 0.8)), type: 'ef' }, src: 'calcul', kind: 'whoop', reason: why + ' : séance de qualité remplacée par un footing.', short: why + ' : on remplace l\'intensité par un footing.' };
    const to = Math.min(s.kmPlan, Math.max(3, Math.round(s.kmPlan * 0.8)));
    return to === s.kmPlan ? null : { key: s.key, w: s.w, date: s.date, field: 'km', title: s.title, type: s.type, before: s.kmPlan, after: to, src: 'calcul', kind: 'whoop', delta: to - s.kmPlan, reason: why + ' : volume allégé de 20 %.', short: why + ' : −20 % de volume.' };
  }).filter(Boolean));
}
// feu vert : très bonne récup les 3 dernières nuits (WHOOP) avant une séance clé aujourd'hui ou demain → vise le haut de la fourchette
function prGreenLight(st, a, wh){
  if(!wh || !wh.fresh || wh.tired || (a.opt && a.opt.noVolumeUp)) return null;
  const today = a.opt.today, end = prAddDays(today, 1);
  const s = prSessions(st).filter(function(x){ return !x.done && !x.skip && x.date && x.date >= today && x.date <= end && ['tempo', 'frac', 'long'].indexOf(x.type) >= 0; })
    .sort(function(x, y){ return x.date.localeCompare(y.date); })[0];
  if(!s) return null;
  const fast = s.pace && s.pace.range ? prPace(Math.min(s.pace.lo, s.pace.hi)) : null;
  return { key: s.key, date: s.date, title: s.title, when: s.date === today ? 'aujourd\'hui' : 'demain', pace: fast,
    text: 'Feu vert pour ' + s.title + (s.date === today ? ' aujourd\'hui' : ' demain') + ' : récup ' + wh.avg3 + ' % sur 3 nuits' + (fast ? ', vise le haut de la fourchette (' + fast + '/km)' : ', tu peux viser le haut de la fourchette') + '.' };
}

// ─── 9. Trajectoire vers l'objectif ─────────────────────────────────────────
// points datés (courses, tests, séances de qualité sur 6 mois, prépa précédente incluse), tendance sur 4 mois, projection au jour J
function prSessionVdot(s, hrMax){
  const it = prIntent(s); if(it !== 'T' && it !== 'I' && it !== 'race') return null;
  const bl = (s.perf.blocsAllure || []).map(prPaceSec).filter(Boolean); if(bl.length < 2) return null;
  const wx = typeof prWxAdjFromMeteo === 'function' ? prWxAdjFromMeteo(s.perf.meteo).pct : 0;
  let v = vdotFromPaceAt(prMean(bl) / (1 + wx / 100), it === 'I' ? 0.975 : it === 'race' ? 0.9 : 0.88);
  const hr = parseInt(s.perf.hr); if(hr && hr > 0.93 * hrMax) v -= 0.8;
  return v;
}
// ─── Prédiction unique du temps de course (accueil, fenêtres de prédiction, Coach, Statistiques, MAJ le plan) ───
// niveau du moment (prFitness, mêmes entrées que prAnalyze) → temps équivalent aujourd'hui (raceTimeFromVdot) ;
// course objectif datée de cette distance : projection au jour J (prTrajectory, le « prévu » de MAJ le plan, ±0,6 de niveau)
let _predCache = null;
function predRaceCat(R){
  R = R || {};
  if(PR_RACE_M[R.course]) return R.course;
  const k = R.km; return k ? (Math.abs(k - 21.1) < 0.6 ? 'Semi-marathon' : Math.abs(k - 42.2) < 0.6 ? 'Marathon' : Math.abs(k - 10) < 0.6 ? '10 km' : Math.abs(k - 5) < 0.6 ? '5 km' : null) : null;
}
function predRace(cat, today){
  today = today || prTodayIso();
  const m = PR_RACE_M[cat]; if(!m || typeof prFitness !== 'function') return null;
  const key = cat + '|' + today + '|' + _prHistGen;
  if(_predCache && _predCache.key === key && Date.now() - _predCache.t < 3000) return _predCache.v;
  let out = null;
  try {
    const fit = prFitness(state, { today: today, races: typeof prKnownRaces === 'function' ? prKnownRaces() : [] });
    if(fit && fit.vdot){
      const R = typeof prepRace === 'function' ? (prepRace() || {}) : {}, now = raceTimeFromVdot(fit.vdot, m);
      let race = null;
      if(predRaceCat(R) === cat && R.date && R.date > today){ const T = prTrajectory({ fit: fit, opt: { today: today, raceCat: cat }, race: R }); if(T && T.race) race = T.race; }
      const sec = Math.round(race ? race.mid : now);
      out = { cat: cat, m: m, vdot: fit.vdot, now: Math.round(now), race: race, sec: sec, pace: sec / (m / 1000), lo: race ? Math.round(race.lo) : null, hi: race ? Math.round(race.hi) : null, date: race ? race.date : today };
    }
  } catch(e) { out = null; }
  _predCache = { key: key, t: Date.now(), v: out };
  return out;
}
function prTrajectory(a){
  const f = a.fit, today = a.opt.today, R = a.race || {}; if(!f || !f.vdot) return null;
  const pts = [];
  (f.sources || []).forEach(function(x){ if(x.kind === 'course' && x.date && prDays(x.date, today) <= 180 && prDays(x.date, today) >= 0) pts.push({ date: x.date, v: x.vdot, kind: 'course', label: x.label }); });
  prDoneLog(today).forEach(function(x){
    if(prDays(x.date, today) > 180 || x.date > today) return;                     // rien d'après la date (rejeu de l'historique)
    if(/^Test\b/i.test(x.s.title)) return;                                          // déjà compté via les sources du niveau
    const v = prSessionVdot(x.s, f.hrMax || 196); if(v) pts.push({ date: x.date, v: v, kind: 'séance', label: x.s.title });
  });
  pts.sort(function(p, q){ return p.date.localeCompare(q.date); });
  // tendance : séances de qualité et tests 5 km seulement (des courses de distances différentes faussent la pente)
  const rec = pts.filter(function(p){ return prDays(p.date, today) <= 120 && (p.kind === 'séance' || p.label === 'Test 5 km'); });
  let slope = 0.1 / 7, assumed = true;                                          // progression type : +0,1 / semaine
  if(rec.length >= 4 && prDays(rec[0].date, rec[rec.length - 1].date) >= 28){
    const xs = rec.map(function(p){ return prDays(rec[0].date, p.date); }), ys = rec.map(function(p){ return p.v; });
    const mx = prMean(xs), my = prMean(ys); let num = 0, den = 0;
    xs.forEach(function(x, i){ num += (x - mx) * (ys[i] - my); den += (x - mx) * (x - mx); });
    if(den > 0){ slope = Math.max(-0.05 / 7, Math.min(0.2 / 7, num / den)); assumed = false; }
  }
  const out = { pts: pts, slope: slope, assumed: assumed, now: f.vdot };
  const m = PR_RACE_M[a.opt.raceCat];
  if(R.date && R.date > today && m){
    const days = prDays(today, R.date), gain = Math.max(-1.5, Math.min(3, slope * days));
    // recalage appris en rejouant tes courses passées (plan-adapt.js : écart médian entre le temps prévu 6 semaines avant et le vrai temps)
    const hb = a.opt.noHist || typeof paHistBias !== 'function' ? 0 : paHistBias(today);
    const v = f.vdot + gain + hb; out.histBias = hb;
    out.race = { date: R.date, days: days, v: v, lo: raceTimeFromVdot(v + 0.6, m), hi: raceTimeFromVdot(v - 0.6, m), mid: raceTimeFromVdot(v, m) };
    if(a.opt.goalSec){
      out.need = vdotFromRace(m, a.opt.goalSec);
      out.verdict = v - 0.6 >= out.need ? 'atteignable' : v + 0.6 >= out.need ? 'à portée' : 'ambitieux';
    }
  }
  return out;
}
// ─── Probabilité de faire ton objectif : niveau prévu le jour J (trajectoire) ± incertitude, corrigé de ce que tu fais vraiment ───
// μ = niveau projeté (prTrajectory) + régularité des 4 dernières semaines + séances à allure course + ce que tu encaisses ;
// σ = 0,7 + 0,06 / semaine restante (≤ +1,2), resserré par un repère récent (course, test VMA), élargi si la tendance est supposée.
// P = Φ((μ − niveau nécessaire) / σ) ; leviers = la même probabilité si… (plan tenu, séances ratées, repère récent)
function gpPhi(z){ const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), q = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; }
function goalProb(a, st){
  st = st || state; const T = a && a.trajectory, R = T && T.race, m = a && a.opt && PR_RACE_M[a.opt.raceCat];
  if(!R || !T.need || !m || !(R.days > 0)) return null;
  const today = a.opt.today, F = [], add = function(k, t, d){ F.push({ k: k, t: t, d: Math.round(d * 100) / 100 }); };
  // régularité : km faits / km prévus des 4 dernières semaines (séances retirées comprises ; celle d'hier pas encore validée ne compte pas)
  let pl = 0, dn = 0; prSessions(st).forEach(function(s){ if(!s.date || s.date >= today || prDays(s.date, today) > 28 || s.type === 'race' || (!s.done && prDays(s.date, today) < 2)) return; pl += s.kmPlan || 0; if(s.done) dn += s.km || 0; });
  const reg = pl >= 15 ? Math.min(1, dn / pl) : null, regPen = reg != null && reg < 0.9 ? Math.min(1.2, (0.9 - reg) * 3) : 0;
  if(reg != null) add('reg', Math.round(reg * 100) + ' % du plan fait sur 4 semaines', -regPen);
  // spécifique : séances à allure course faites (6 semaines), qui comptent à 10 semaines de la course
  const nr = (typeof prAllDone === 'function' && st === state ? prAllDone(today) : prSessions(st)).filter(function(s){ return s.done && s.date && prDays(s.date, today) <= 42 && prDays(s.date, today) >= 0 && s.type !== 'race' && prIntent(s) === 'race'; }).length;
  let spec = 0; if(R.days <= 70){ spec = nr >= 3 ? 0.2 : nr ? 0 : -0.3; add('spec', nr ? nr + ' séance' + (nr > 1 ? 's' : '') + ' à allure course en 6 semaines' : 'Pas encore de séance à allure course', spec); }
  const ab = a.absorb && a.absorb.verdict, abd = ab === 'hard' ? -0.2 : ab === 'easy' ? 0.15 : 0; if(abd) add('abs', ab === 'hard' ? 'Séances récentes dures' : 'Séances récentes faciles', abd);
  if(T.histBias) add('hist', 'Recalé sur tes courses passées', T.histBias);
  const mu = R.v - regPen + spec + abd, w = R.days / 7;
  const fresh = (a.fit.sources || []).some(function(x){ return x.kind === 'course' && x.date && prDays(x.date, today) <= (x.cat === 'VMA' ? 42 : 56); });
  const sig = 0.7 + Math.min(1.2, 0.06 * w) - (fresh ? 0.15 : 0) + (T.assumed ? 0.2 : 0);
  const P = function(v, need, sg){ return Math.round(100 * gpPhi((v - need) / (sg || sig))); };
  const p = P(mu, T.need), goal = a.opt.goalSec, step = m <= 10000 ? 30 : 60;
  const tab = [-step, 0, step, 2 * step].map(function(d){ const g = goal + d; return { sec: g, p: P(mu, vdotFromRace(m, g)) }; });
  const lev = [];
  if(regPen) lev.push({ t: 'Tenir ton plan d\'ici le jour J', p: P(mu + regPen, T.need) - p });
  lev.push({ t: 'Rater une séance clé sur deux', p: P(mu - 0.5, T.need) - p });
  if(!fresh) lev.push({ t: 'Un test ou une course de préparation réussis', p: P(mu + 0.2, T.need, sig - 0.15) - p });
  if(R.days <= 70 && nr < 3) lev.push({ t: '3 séances à allure course bien tenues', p: P(mu - spec + 0.2, T.need) - p });
  return { p: p, goal: goal, need: Math.round(T.need * 10) / 10, mu: Math.round(mu * 10) / 10, sig: Math.round(sig * 100) / 100, days: R.days, time: raceTimeFromVdot(mu, m), base: R.mid,
    lo: raceTimeFromVdot(mu + 1.28 * sig, m), hi: raceTimeFromVdot(mu - 1.28 * sig, m), factors: F, levers: lev.filter(function(x){ return Math.abs(x.p) >= 1; }), table: tab, reg: reg };
}
// un relevé par jour (120 au plus) : tendance de la probabilité
function gpStore(G){
  if(!G || typeof state === 'undefined' || !state || (typeof _prepView !== 'undefined' && _prepView) || (typeof _adminPreviewUid !== 'undefined' && _adminPreviewUid)) return;
  const t = prTodayIso(), H = state._goal_prob || {}; if(H[t] === G.p) return;
  H[t] = G.p; const k = Object.keys(H).sort(); while(k.length > 120) delete H[k.shift()];
  state._goal_prob = H; save();
}
function gpTrend(today){ const H = (typeof state !== 'undefined' && state && state._goal_prob) || {}, k = Object.keys(H).filter(function(d){ return d <= prAddDays(today, -7); }).sort(); return k.length ? H[k[k.length - 1]] : null; }
// ─── 10. Bilan des allures proposées : tenues ou non, calibrage du calcul ───
function prCalib(st){
  const byKey = {}; prSessions(st).forEach(function(s){ byKey[s.key] = s; });
  const res = {};
  (st._plan_reviews || []).forEach(function(h){ if(h.undone) return; (h.changes || []).forEach(function(c){
    if(c.field !== 'detail') return;
    const m = String(c.after).match(PR_PACE_RE); if(!m) return;
    const s = byKey[c.ref]; if(!s || !s.done || s.detail !== c.after) return;
    const lo = prParsePace(m[1], m[2]), hi = m[3] ? prParsePace(m[3], m[4]) : lo;
    let real = prMean((s.perf.blocsAllure || []).map(prPaceSec).filter(Boolean));
    if(!real && (s.type === 'ef' || s.type === 'long')) real = prPaceSec(s.perf.pace);
    if(!real){ const laps = (((s.perf || {}).strava || {}).laps || []).map(function(l){ return prPaceSec(l.allure); }).filter(function(p){ return p && Math.abs(p - (lo + hi) / 2) <= 25; }); real = prMean(laps); }
    if(!real) return;
    const easy = s.type === 'ef' || s.type === 'long', wx = typeof prWxAdjFromMeteo === 'function' ? prWxAdjFromMeteo(s.perf.meteo).pct : 0, hiW = hi * (1 + wx / 100);   // allure cible corrigée de la météo du jour
    res[c.ref] = { key: c.ref, title: s.title, date: s.date, target: m[0].replace(/\s*\/\s*km$/, ''), real: real, ok: easy ? real <= hiW + 10 : real <= hiW + 3, hr: s.perf.hr || null, wx: wx };
  }); });
  const list = Object.keys(res).map(function(k){ return res[k]; }).sort(function(x, y){ return (x.date || '').localeCompare(y.date || ''); });
  const k = list.filter(function(r){ return r.ok; }).length, n = list.length;
  return { n: n, k: k, list: list, mode: n >= 2 && k / n < 0.5 ? 'prudent' : n >= 3 && k / n >= 0.8 ? 'confiant' : 'normal' };
}

// ─── 11. Annuler une mise à jour (séances non encore faites et non retouchées depuis) ───
function prUndoReview(i){
  const hist = state._plan_reviews || [], h = hist[i]; if(!h || h.undone) return;
  let ok = 0, skip = 0;
  (h.changes || []).slice().reverse().forEach(function(c){   // dernier appliqué, premier annulé (titre accordé après la consigne)
    let x; try { x = JSON.parse(state[c.ref]); } catch(e) { skip++; return; }
    if(!x || state[c.ref + '_done'] || state[c.ref + '_km'] != null){ skip++; return; }
    // séance créée : retirée (clé supprimée si c'est la dernière de sa semaine, sinon marquée « non prévue » pour ne pas trouer la semaine)
    if(c.field === 'add'){
      const m = String(c.ref).match(/^extra_w(\d+)_s(\d+)$/);
      if(!x._added || !m){ skip++; return; }
      if(state['extra_w' + m[1] + '_s' + (+m[2] + 1)] === undefined){ delete state[c.ref]; delete state[c.ref + '_skip']; delete state[c.ref + '_skip_reason']; }
      else { state[c.ref + '_skip'] = true; state[c.ref + '_skip_reason'] = 'annulée'; }
      ok++; return;
    }
    if(c.field === 'skip'){ if(state[c.ref + '_skip'] && state[c.ref + '_skip_reason'] === c.after){ delete state[c.ref + '_skip']; delete state[c.ref + '_skip_reason']; ok++; } else skip++; return; }
    if(c.field === 'date'){ if(x.sched_date === c.after){ x.sched_date = c.before; x.sched_day = prWeekday(c.before); x._seq = (x._seq || 0) + 1; state[c.ref] = JSON.stringify(x); ok++; } else skip++; return; }
    const parts = String(x.d || '').split('|'), title = parts[0], det = parts.slice(1).join('|');
    const same = c.field === 'detail' ? det === c.after : c.field === 'title' ? title === c.after : c.field === 'km' ? +x.km === +c.after : c.field === 'type' ? x.type === c.after
      : c.field === 'session' ? title === c.after.t && det === c.after.d : false;
    if(!same){ skip++; return; }
    if(c.field === 'detail') x.d = title + '|' + c.before;
    else if(c.field === 'title') x.d = c.before + (det ? '|' + det : '');
    else if(c.field === 'km'){ x.km = +c.before; if(c.detAfter != null && det === c.detAfter) x.d = title + '|' + c.detBefore; }
    else if(c.field === 'type') x.type = c.before;
    else if(c.field === 'session'){ x.d = c.before.t + (c.before.d ? '|' + c.before.d : ''); x.km = +c.before.km; if(c.before.type) x.type = c.before.type; }
    if(c.libBefore !== undefined){ if(c.libBefore) x.lib = c.libBefore; else delete x.lib; }   // séance de la bibliothèque d'avant rétablie
    x._seq = (x._seq || 0) + 1; state[c.ref] = JSON.stringify(x); ok++;
  });
  h.undone = prTodayIso(); state._plan_reviews = hist;
  save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; rendered.stats = false; }
  if(typeof showToast === 'function') showToast(ok + ' séance' + (ok > 1 ? 's' : '') + ' restaurée' + (ok > 1 ? 's' : '') + (skip ? ' · ' + skip + ' déjà faite' + (skip > 1 ? 's' : '') + ' ou retouchée' + (skip > 1 ? 's' : '') : ''), '↩');
  if(_prReview){ _prReview.a = prAnalyze(); _prReview.items = _prReview.a.proposals.map(function(p){ return Object.assign({ on: true }, p); }); _prReview.auto = _prReview.items.slice(); _prReview.held = _prReview.a.held.slice(); _prRender(); }
}

// ─── 8. Après la validation d'une séance : ajustements proposés ─────────────
function prAfterValidation(){
  try {
    prPrefetch().then(function(){
      // ce que la séance validée dit de toi (plan-adapt.js) + l'ajustement le plus utile des 10 prochains jours, appliqué en un geste
      let ab = null, top = null, n = 0, ck = null;
      try {
        const k = window._lastValidatedKey, s = k ? prSessions(state).filter(function(x){ return x.key === k; })[0] : null;
        ab = s && typeof paAbsorb === 'function' ? paAbsorb(s, state) : null;
        ck = s && typeof slCheck === 'function' ? slCheck(s, state) : null;           // séance réussie ? bloc par bloc
        const a = prAnalyze(), end = prAddDays(a.opt.today, 10), rank = { ladder: 0, volume: 2 };
        const P = a.proposals.filter(function(p){ return p.date && p.date >= a.opt.today && p.date <= end && !p.revert && p.kind !== 'test'; })
          .sort(function(x, y){ return ((rank[x.kind] != null ? rank[x.kind] : 1) - (rank[y.kind] != null ? rank[y.kind] : 1)) || x.date.localeCompare(y.date); });
        top = P[0] || null; n = planReviewPending();
      } catch(e) { diagSilent(e, 'plan-optim:prAfterValidation'); }
      if(!top && !n && !(ab && ab.verdict) && !ck) return;
      // attendre que le retour de séance (fenêtre) soit fermé
      let tries = 0;
      (function show(){
        if(document.querySelector('#modal-container .modal-overlay') && tries++ < 60) return setTimeout(show, 1500);
      if(typeof rendered !== 'undefined') rendered.plan = false;
      const old = document.getElementById('pr-snack'); if(old) old.remove();
      const el = document.createElement('div'); el.id = 'pr-snack'; el.className = 'pr-snack';
      const V = ab && ab.verdict && typeof PA_VERDICT !== 'undefined' ? PA_VERDICT[ab.verdict] : null;
      window._prSnackProp = top;
      const what = top ? prFmtDate(top.date, { weekday: 'long' }).replace(/^./, function(c){ return c.toUpperCase(); }) + ' : ' + (top.field === 'session' && top.after ? top.after.t : top.field === 'km' ? top.title + ' ' + top.before + ' → ' + top.after + ' km' : top.title + ' ' + (top.pa || '')) : n ? n + ' ajustement' + (n > 1 ? 's' : '') + ' proposé' + (n > 1 ? 's' : '') : '';
      el.innerHTML = '<span class="pr-snack-t">' + (ck ? '<b class="pr-ck ' + ck.verdict + '">' + (ck.verdict === 'ok' ? '✓ ' : ck.verdict === 'partial' ? '◐ ' : '✗ ') + ck.label + '</b><small>' + prEsc(ck.line) + '</small>' : '') + (V ? '<b>' + V[1] + ' ' + V[2] + '</b>' : '') + (what ? '<small>🔄 ' + prEsc(what) + '</small>' : '') + '</span>'
        + (top ? '<button type="button" onclick="prSnackApply()">Appliquer</button>' : '')
        + (n || top ? '<button type="button" class="sec" onclick="document.getElementById(\'pr-snack\').remove();showScreen(\'plan\');openPlanReview()">Voir</button>' : '');
      _prSnackCss(); document.body.appendChild(el);
      setTimeout(function(){ if(el.parentNode) el.remove(); }, top ? 15000 : 7000);
      })();
    });
  } catch(e) {}
}
// « Appliquer » du bandeau après validation : un seul ajustement, annulable comme les autres (Plan › MAJ le plan › dernières mises à jour)
function prSnackApply(){
  const p = window._prSnackProp, el = document.getElementById('pr-snack'); if(el) el.remove();
  if(!p) return;
  const r = prApplyChanges([p], { kind: 'after', at: new Date().toISOString() });
  window._prSnackProp = null;
  if(!r || !r.n){ if(typeof showToast === 'function') showToast('Séance déjà modifiée entre-temps', 'ℹ️'); return; }
  save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; rendered.stats = false; }
  try { renderHome(); } catch(e) { diagSilent(e, 'plan-optim:prSnackApply'); }
  if(typeof showToast === 'function') showToast('Plan ajusté · annulable dans MAJ le plan', '📅');
}
// Notification du dimanche (relecture de la semaine) : ouvre la mise à jour et demande l'avis du Coach s'il y a du nouveau
function prOpenFromNotif(){
  try { history.replaceState(null, '', location.pathname); } catch(e) {}
  showScreen('plan');
  openPlanReview({ autoCoach: true });
}
