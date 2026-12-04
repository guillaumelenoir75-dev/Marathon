// ─── Test VMA « demi-Cooper » : 6 min à fond, VMA (km/h) = distance (m) / 100 ───────────────────────────
// Moteur partagé app + serveur (ENGINE_FILES) : séance du plan placée par MAJ le plan (vmaTestProposal), résultat saisi à la
// validation (vmaFormHtml / vmaFormRead, lu aussi dans les tours Strava vmaFromLaps), repère du niveau (vmaFitSources dans
// prFitness : 6 min transposées à l'endurance, −1,5 point), allures d'entraînement en % de VMA (vmaZones). Écran « Ma VMA » :
// vma-ui.js (à la demande).
const VMA_RE = /demi[- ]?cooper/i, VMA_ENDUR = 1.5, VMA_EVERY = 49;
const VMA_TITLE = 'VMA · test demi-Cooper';
function vmaIsTitle(t){ return VMA_RE.test(String(t || '')); }
function vmaIsTest(s){ return !!s && vmaIsTitle(s.title || String((s.x && s.x.d) || s.d || '').split('|')[0]); }
function vmaOf(m){ return Math.round(m / 10) / 10; }                                   // km/h
function vmaVdot(m){ return vdotFromRace(m, 360); }
// distance attendue en 6 min pour un niveau d'endurance donné (le test vaut ~1,5 point de plus que l'endurance)
function vmaTarget(vdot){ if(!vdot) return null; let lo = 900, hi = 2600; for(let i = 0; i < 40; i++){ const x = (lo + hi) / 2; if(vdotFromRace(x, 360) < vdot + VMA_ENDUR) lo = x; else hi = x; } return Math.round((lo + hi) / 20) * 10; }
function vmaM(m){ return String(Math.round(m)).replace(/\B(?=(\d{3})+$)/, ' ') + ' m'; }
function vmaKmh(v){ return String(Math.round(v * 10) / 10).replace('.', ',') + ' km/h'; }
// allures d'entraînement en % de VMA (repères classiques ; la VMA longue et courte autour de 100 %)
const VMA_ZONES = [['ef', 'Endurance (EF)', 0.65, 0.70], ['marathon', 'Allure marathon', 0.80, 0.84], ['semi', 'Allure semi', 0.85, 0.88], ['seuil', 'Seuil (tempo)', 0.86, 0.90],
  ['10k', 'Allure 10 km', 0.90, 0.92], ['vmal', 'VMA longue (800 – 1 000 m)', 0.95, 1.0], ['vmac', 'VMA courte (30/30, 200 – 400 m)', 1.0, 1.08]];
function vmaZones(kmh){ return VMA_ZONES.map(function(z){ return { k: z[0], t: z[1], lo: z[2], hi: z[3], fast: prPace(3600 / (kmh * z[3])), slow: prPace(3600 / (kmh * z[2])) }; }); }
// ─── VMA = référence unique des allures (demandé) : tant qu'un test fiable a ≤ 70 jours (vmaFresh), toutes les allures de l'app
// viennent de la VMA mesurée — zones de Statistiques (bsZonePaces), allure EF (getBestEfPace), séances du plan (prPaceProposals :
// EF, seuil, fractionné, vitesse), séances de pro (slCtx) ; l'allure course reste celle de l'objectif (dans la plage semi de la VMA)
const VMA_REF_PCT = { E: [0.65, 0.70], M: [0.80, 0.84], H: [0.85, 0.88], T: [0.86, 0.90], K10: [0.90, 0.92], I: [0.95, 1.0], R: [1.0, 1.08] };
function vmaRef(st, today){ return typeof vmaFresh === 'function' ? vmaFresh(st || state, today) : null; }
// plage [rapide, lente] en s/km pour une zone (E, M, H, T, K10, I, R)
function vmaRange(vma, k){ const z = VMA_REF_PCT[k]; return z && vma ? [Math.round(3600 / (vma * z[1])), Math.round(3600 / (vma * z[0]))] : null; }
function vmaEfMid(vma){ const r = vmaRange(vma, 'E'); return r ? Math.round((r[0] + r[1]) / 2) : null; }
// tour Strava de ~6 min le plus rapide → distance ramenée à 6 min pile
function vmaFromLaps(laps){
  const L = (laps || []).filter(function(l){ return l && l.duree_sec >= 330 && l.duree_sec <= 390 && l.distanceKm >= 0.9 && l.distanceKm <= 2.6; })
    .map(function(l){ return l.distanceKm * 1000 * 360 / l.duree_sec; }).sort(function(a, b){ return b - a; });
  return L.length ? Math.round(L[0] / 10) * 10 : null;
}
// tests réalisés (séances du plan + saisis à la main), du plus récent au plus ancien ; distance ramenée « au frais » (meq)
function vmaTests(st, today, done){
  st = st || state; today = today || prTodayIso();
  const out = [], seen = {};
  const add = function(date, v, src, key, perf){ v = v || {}; const m = +v.m; if(!date || !(m >= 800 && m <= 2600) || date > today) return; const k = date + '|' + Math.round(m); if(seen[k]) return; seen[k] = 1;
    const wx = perf && perf.meteo && typeof prWxAdjFromMeteo === 'function' ? (prWxAdjFromMeteo(perf.meteo).pct || 0) : 0, meq = wx >= 1 ? Math.round(m * (1 + wx / 100)) : m;
    out.push({ date: date, m: m, meq: meq, wx: wx >= 1 ? Math.round(wx * 10) / 10 : 0, vma: vmaOf(meq), vdot: vmaVdot(meq), hr: v.hr ? +v.hr : null, ok: !!v.ok, src: src, key: key || null, laps: ((perf || {}).strava || {}).laps || null }); };
  (done || (st === state && typeof prAllDone === 'function' ? prAllDone(today) : prSessions(st).filter(function(s){ return s.done; }))).forEach(function(s){
    if(s.done && s.perf && s.perf.vma && vmaIsTest(s)) add(s.date, s.perf.vma, 'plan', s.key, s.perf); });
  (st._vma_manual || []).forEach(function(x){ add(x.date, x, 'manual'); });
  return out.sort(function(a, b){ return b.date.localeCompare(a.date); });
}
// le test est-il fiable ? FC de fin vs FC max (à fond ?), régularité (tours Strava), distance cohérente avec ton niveau (GPS)
// → {flags [{k, t, v}], pen (points retirés du repère), doubt}
function vmaCheck(t, st, ref){
  st = st || state; const F = [], add = function(k, x, v){ F.push({ k: k, t: x, v: v }); }; let pen = 0;
  const mx = (typeof hrManualMax === 'function' && hrManualMax(st) ? hrManualMax(st).v : 0) || parseInt(st.fc_max) || 0;
  if(t.hr && mx){ const pc = t.hr / mx;
    if(t.hr > mx + 2) add('fcmax', 'FC de fin ' + t.hr + ' : au-dessus de ta FC max (' + mx + ')', t.hr);
    else if(pc < 0.92){ add('sub', 'FC de fin à ' + Math.round(pc * 100) + ' % de ta FC max : pas tout à fait à fond', Math.round(pc * 100)); pen += 1; } }
  // tours du test (tours de 200 m / 400 m / 1 min…) : 2 tours ou plus qui font ~6 min
  const L = (t.laps || []).filter(function(l){ return l && l.duree_sec > 0 && l.distanceKm > 0; });
  for(let i = 0; i < L.length; i++){ let sec = 0; for(let j = i; j < L.length; j++){ sec += L[j].duree_sec; if(sec > 400) break;
    if(sec >= 330 && j > i){ const P = L.slice(i, j + 1).map(function(l){ return l.duree_sec / l.distanceKm; }), avg = P.reduce(function(x, y){ return x + y; }, 0) / P.length, f = P[0], z = P[P.length - 1];
      if(f < avg * 0.95 && z > avg * 1.05) add('fade', 'Départ trop rapide : dernier tour ' + Math.round((z / f - 1) * 100) + ' % plus lent que le 1er', Math.round((z / f - 1) * 100));
      else if(z < f * 0.98) add('neg', 'Finie plus vite que commencée : bien géré', null);
      i = L.length; break; } } }
  if(t.wx) add('wx', 'Chaleur ou vent : ' + vmaM(t.m) + ' comptés ' + vmaM(t.meq) + ' au frais', t.meq);
  if(ref && !t.ok){ const d = t.vdot - VMA_ENDUR - ref;
    if(d > 4){ add('gps', 'Bien au-dessus de tes courses : GPS ou distance à vérifier', Math.round(d * 10) / 10); pen += 1.5; }
    else if(d < -4) add('low', 'Bien en dessous de tes courses : fatigue, vent, départ raté ?', Math.round(d * 10) / 10); }
  return { flags: F, pen: pen, doubt: pen > 0 };
}
// repère du niveau (prFitness) : 6 min à fond transposées à l'endurance (−1,5), moins si le test est douteux, vieillit comme une course
// ref = meilleur niveau de tes courses (sans les tests), pour repérer une distance improbable
function vmaFitSources(st, today, done, ref){
  return vmaTests(st, today, done).map(function(t){
    const age = prDays(t.date, today); if(age > 540) return null;
    const C = vmaCheck(t, st, ref);
    let v = t.vdot - VMA_ENDUR - C.pen, note = 'test VMA ' + vmaKmh(t.vma) + ' ramené à l\'endurance' + (C.pen ? ' · test douteux (−' + String(C.pen).replace('.', ',') + ')' : '');
    if(age > 56){ v -= (age - 56) / 112; note += ' · compte moins'; }
    return { kind: 'course', cat: 'VMA', label: 'Demi-Cooper ' + vmaM(t.m), time: '6:00', date: t.date, vdot: v, note: note };
  }).filter(Boolean);
}
// dernier test fiable de moins de N jours (70 par défaut) : allures des fractionnés en % de cette VMA
function vmaFresh(st, today, days){
  st = st || state; today = today || prTodayIso();
  const t = vmaTests(st, today)[0]; if(!t || prDays(t.date, today) > (days || 70)) return null;
  return vmaCheck(t, st).doubt ? null : t;
}
// ta VMA comparée à ce que tu cours : niveau du test − niveau de tes courses (~1,5 d'habitude)
//  ≥ 3,5 → la vitesse est là, l'endurance spécifique manque ; ≤ 0 → la vitesse limite
function vmaEndurance(st, today){
  st = st || state; today = today || prTodayIso();
  const t = vmaTests(st, today)[0]; if(!t || prDays(t.date, today) > 120) return null;
  const f = typeof prFitness === 'function' ? prFitness(st, { today: today, noVma: true, races: typeof prKnownRaces === 'function' && st === state ? prKnownRaces() : [] }) : null;
  const R = ((f && f.sources) || []).filter(function(x){ return x.kind === 'course' && x.date && prDays(x.date, today) <= 270; }).sort(function(a, b){ return b.vdot - a.vdot; })[0];
  const ref = R ? R.vdot : f && f.vdot; if(!ref) return null;
  const idx = Math.round((t.vdot - ref) * 10) / 10, kind = idx >= 3.5 ? 'endurance' : idx <= 0 ? 'vitesse' : 'ok';
  return { idx: idx, kind: kind, ref: Math.round(ref * 10) / 10, from: R ? R.label : 'tes séances',
    t: kind === 'endurance' ? 'Ta VMA dépasse ce que tu cours : l\'endurance spécifique (seuil, allure semi, sorties longues) te fera gagner le plus.'
      : kind === 'vitesse' ? 'Tu cours déjà au plafond de ta VMA : du travail de VMA te donnera de la marge.' : 'VMA et endurance équilibrées.' };
}
// temps de passage pour une distance visée en 6 min
function vmaSplits(m){ const v = m / 360; return { p200: Math.round(200 / v), p400: Math.round(400 / v), km: prPace(1000 / v) }; }
// ce que le Coach et MAJ le plan reçoivent
function vmaCoach(st, today){
  const T = vmaTests(st, today); if(!T.length) return null;
  const t = T[0];
  const C = vmaCheck(t, st), E = vmaEndurance(st, today);
  return { date: t.date, distance_6min_m: t.m, distance_au_frais_m: t.wx ? t.meq : undefined, vma_kmh: t.vma, allure_vma: prPace(3600 / t.vma), niveau_equivalent: Math.round((t.vdot - VMA_ENDUR - C.pen) * 10) / 10,
    cible_m: vmaTarget((prFitness(st, { today: today, noVma: true }) || {}).vdot) || undefined, fiabilite: C.flags.map(function(x){ return x.t; }), douteux: C.doubt || undefined, vma_vs_courses: E ? { ecart: E.idx, lecture: E.t } : undefined,
    allures: vmaZones(t.vma).reduce(function(o, z){ o[z.k] = z.slow + ' – ' + z.fast; return o; }, {}), precedent: T[1] ? { date: T[1].date, distance_6min_m: T[1].m, vma_kmh: T[1].vma } : null };
}
// séance du test : échauffement complet, 6 min à fond, retour au calme (cible d'après ton niveau)
function vmaSession(vdot){
  const tg = vmaTarget(vdot);
  return { t: VMA_TITLE, type: 'frac', km: 8,
    d: '20 min EF · gammes · 3 lignes droites · 3 min trot · 6 min à fond, le plus loin possible, allure régulière' + (tg ? ' (vise ~' + vmaM(tg) + ', ' + prPace(360000 / tg) + '/km, ' + vmaSplits(tg).p400 + ' s au 400 m)' : '') + ' · 15 min EF' };
}
// MAJ le plan : place le test (toutes les ~7 semaines) sur la séance de VMA la mieux placée des 2 semaines à venir :
// pas le lendemain d'une séance dure, pas la veille d'une sortie longue, hors semaine allégée / affûtage, après la récup d'une course,
// au plus tard 6 semaines avant l'objectif (ensuite le test 5 km prend le relais) (loose : aussi un footing, semaine allégée comprise)
function vmaTestProposal(st, a, loose){
  const today = a.opt.today, R = a.race || {}; if(!R.date || R.date <= prAddDays(today, 42)) return null;
  const sess = prSessions(st);
  if(sess.some(function(s){ return !s.done && !s.skip && vmaIsTest(s); })) return null;
  const last = vmaTests(st, today)[0]; if(last && prDays(last.date, today) < VMA_EVERY) return null;
  const W = prWeeks(st, today), soon = prAddDays(today, 1), end = prAddDays(today, 13), latest = prAddDays(R.date, -42), rec = (a.opt || {}).noFasterUntil;
  const by = {}; sess.forEach(function(s){ if(s.date && !s.skip) (by[s.date] = by[s.date] || []).push(s); });
  const hard = function(s){ return ['frac', 'tempo', 'long', 'race'].indexOf(s.type) >= 0; };
  const ok = function(s, types){ const o = W[s.w];
    return !s.done && !s.skip && types.indexOf(s.type) >= 0 && s.date && s.date >= soon && s.date <= end && s.date <= latest && (!rec || s.date > rec) && o && !o.race && o.kind !== 'taper'
      && (loose || o.kind !== 'recov') && !(s.x && s.x._season) && !/^Test\b/i.test(s.title)
      && !(by[prAddDays(s.date, -1)] || []).some(hard) && !(by[prAddDays(s.date, 1)] || []).some(function(x){ return x.type === 'long' || x.type === 'race'; }); };
  const pick = function(types){ return sess.filter(function(s){ return ok(s, types); }).sort(function(x, y){ return x.date.localeCompare(y.date); })[0]; };
  const s = pick(['frac']) || pick(['tempo']) || (loose ? pick(['ef']) : null); if(!s) return null;
  const A = vmaSession(a.fit && a.fit.vdot), tg = vmaTarget(a.fit && a.fit.vdot);
  return { key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: A,
    src: 'calcul', kind: 'vmatest', reason: (last ? 'Dernier test VMA il y a ' + Math.round(prDays(last.date, today) / 7) + ' semaines' : 'Aucun test VMA') + ' : un demi-Cooper (6 min à fond) mesure ta VMA et recale toutes tes allures' + (tg ? ' ; vise ~' + vmaM(tg) : '') + '.',
    short: 'Demi-Cooper : 6 min à fond pour mesurer ta VMA' + (tg ? ' (vise ~' + vmaM(tg) + ')' : '') + '.' };
}
// une fois (compte admin, demandé) : le test de la semaine prochaine est posé tout de suite, annulable dans « Comprendre ton plan »
const VMA_INS_FROM = '2026-11-29', VMA_INS_UNTIL = '2026-12-06';
function vmaAutoInsert(){
  try {
    if(typeof state === 'undefined' || !state || state._vma_ins || !state._plan_engine || (typeof _prepView !== 'undefined' && _prepView) || (typeof _adminPreviewUid !== 'undefined' && _adminPreviewUid) || !window._prPrefetchDone) return null;
    const today = prTodayIso(); if(!(typeof isAdmin === 'function' && isAdmin()) || today < VMA_INS_FROM || today > VMA_INS_UNTIL) return null;
    const a = prAnalyze(), p = vmaTestProposal(state, a) || vmaTestProposal(state, a, true); if(!p) return null;   // rien de bien placé : nouvel essai demain
    const r = prApplyChanges([p], { kind: 'vmatest', vdot: a.fit && a.fit.vdot, at: new Date().toISOString() });
    state._vma_ins = today; save();
    if(r.n && typeof showToast === 'function') showToast('Test VMA ajouté ' + prFmtDate(p.date, { weekday: 'long', day: 'numeric' }), '🎯');
    return r.n ? p : null;
  } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'vma:vmaAutoInsert'); return null; }
}
// ─── Test en 3 séances (demandé) : échauffement · demi-Cooper seul · retour au calme, le même jour ───
// une activité Strava par partie : le test est validé et analysé seul (distance en 6 min, tours, FC de fin) ; l'échauffement
// (lignes droites) et le retour au calme (FC encore haute) sont écartés des analyses d'endurance (vmaIsPart : allure EF,
// niveau des sorties, foulée, dérive, absorption, contrôle de séance) mais comptent dans les km
const VMA_WARM = 'Échauffement · test VMA', VMA_COOL = 'Retour au calme · test VMA', VMA_PART_RE = /^(Échauffement|Retour au calme) · test VMA/i;
const VMA_SPLIT_FROM = '2026-11-30', VMA_SPLIT_DAY = '2026-12-03';
function vmaIsPart(s){ return !!s && VMA_PART_RE.test(String(s.title || '')); }
function vmaHm(t, add){ const m = /^(\d{1,2})[:h](\d{2})/.exec(String(t || '')); if(!m) return null; const x = Math.min(23 * 60 + 59, +m[1] * 60 + +m[2] + add); return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); }
// changements qui découpent la séance du test s (non faite) : la séance devient l'échauffement, le test et le retour au calme
// sont créés le même jour (heure + 35 min / + 45 min) ; tout est annulable d'un coup (« Qui a changé ton plan »)
function vmaSplitChanges(st, s, date, vdot){
  st = st || state; date = date || s.date;
  let time = ''; try { time = (JSON.parse(st[s.key + '_sched'] || '{}') || {}).time || ''; } catch(e) {} time = time || (s.x && s.x.sched_time) || '';
  const mt = /vise ~([\d  ]{3,6}) m/.exec(s.detail || ''), tg = mt ? +mt[1].replace(/\D/g, '') : vmaTarget(vdot) || null;
  const warm = { t: VMA_WARM, type: 'ef', km: 5, d: '20 min EF · gammes (montées de genoux, talons-fesses, pas chassés) · 3 lignes droites de 80 m · 3 min de trot · arrête ta montre : le test est une activité à part' };
  const test = { t: VMA_TITLE, type: 'frac', km: tg ? Math.round(tg / 100) / 10 : 1.6, date: date, time: vmaHm(time, 35),
    d: '6 min à fond, le plus loin possible, allure régulière' + (tg ? ' (vise ~' + vmaM(tg) + ', ' + prPace(360000 / tg) + '/km, ' + vmaSplits(tg).p400 + ' s au 400 m)' : '') + ' · activité à part : lance la montre au départ, arrête-la à 6 min pile' };
  const cool = { t: VMA_COOL, type: 'ef', km: 2.5, date: date, time: vmaHm(time, 45), d: '15 min EF très facile, nouvelle activité · ne compte pas dans tes allures' };
  const why = 'Test en 3 séances : le demi-Cooper validé et analysé seul.';
  const C = [{ key: s.key, w: s.w, date: date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: warm, kind: 'vmasplit', reason: why }];
  if(s.date !== date) C.push({ key: s.key, w: s.w, date: date, field: 'date', title: VMA_WARM, type: 'ef', before: s.date, after: date, kind: 'vmasplit', reason: why });
  [test, cool].forEach(function(a, i){ C.push({ key: 'new:' + date + ':' + i, date: date, field: 'add', title: a.t, type: a.type, before: null, after: a, kind: 'vmasplit', reason: why }); });
  return C;
}
// une fois (compte admin, demandé) : le test de cette semaine passe en 3 séances, le jeudi
function vmaSplitAuto(){
  try {
    if(typeof state === 'undefined' || !state || state._vma_split || !state._plan_engine || (typeof _prepView !== 'undefined' && _prepView) || (typeof _adminPreviewUid !== 'undefined' && _adminPreviewUid) || !window._prPrefetchDone) return null;
    const today = prTodayIso(); if(!(typeof isAdmin === 'function' && isAdmin()) || today < VMA_SPLIT_FROM || today > VMA_SPLIT_DAY) return null;
    const all = prSessions(state);
    if(all.some(function(x){ return vmaIsPart(x) && x.date === VMA_SPLIT_DAY; })){ state._vma_split = today; save(); return null; }   // déjà découpé
    const s = all.filter(function(x){ return !x.done && !x.skip && vmaIsTest(x) && x.date && x.date >= today && x.date <= prAddDays(VMA_SPLIT_DAY, 3); })[0];
    if(!s) return null;                                                          // pas encore posé : nouvel essai au prochain lancement
    const r = prApplyChanges(vmaSplitChanges(state, s, VMA_SPLIT_DAY, (prFitness(state) || {}).vdot), { kind: 'vmasplit', at: new Date().toISOString() });
    state._vma_split = today; save();
    if(r.n && typeof showToast === 'function') showToast('Test VMA de jeudi en 3 séances', '🎯');
    return r.n ? s : null;
  } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'vma:vmaSplitAuto'); return null; }
}
// une fois par test (compte admin, demandé : la VMA devient la référence unique) : toutes les allures des séances à venir recalées
// sur la VMA mesurée (EF, seuil, fractionné, vitesse, séances de pro), annulable (« Qui a changé ton plan » › « Allures recalées sur ta VMA »)
function vmaPaceSel(a){ return ((a && a.proposals) || []).filter(function(p){ return !p.held && ((p.field === 'detail' && typeof paPaceDelta === 'function' && paPaceDelta(p)) || (p.kind === 'lib' && p.sub === 'refresh')); }); }
function vmaAutoApply(){
  try {
    if(typeof state === 'undefined' || !state || !state._plan_engine || (typeof _prepView !== 'undefined' && _prepView) || (typeof _adminPreviewUid !== 'undefined' && _adminPreviewUid) || !window._prPrefetchDone) return null;
    if(!(typeof isAdmin === 'function' && isAdmin())) return null;
    const today = prTodayIso(), VT = vmaRef(state, today); if(!VT || state._vma_apply === VT.date) return null;
    const a = prAnalyze(), sel = vmaPaceSel(a);
    const r = sel.length ? prApplyChanges(sel, { kind: 'vma', vdot: a.fit && a.fit.vdot, at: new Date().toISOString() }) : { n: 0 };
    state._vma_apply = VT.date; save();
    if(r.n && typeof showToast === 'function') showToast('Allures recalées sur ta VMA · ' + r.n + ' séance' + (r.n > 1 ? 's' : ''), '🎯');
    return r;
  } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'vma:vmaAutoApply'); return null; }
}
// activité entière d'environ 6 min (le test en activité à part) → distance ramenée à 6 min pile
function vmaFromWhole(km, sec){ return km >= 0.9 && km <= 2.6 && sec >= 330 && sec <= 400 ? Math.round(km * 1000 * 360 / sec / 10) * 10 : null; }
function vmaDurSec(d){ const p = String(d || '').split(':').map(Number); if(p.some(isNaN) || p.length < 2) return null; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }
// ─── saisie du résultat (fenêtre « Valider la séance » et « Mon ressenti ») ───
function vmaFormHtml(prev, s){
  prev = prev || {};
  const v = prev.vma || {}, lap = !v.m ? vmaFromLaps(((prev.strava || {}).laps) || []) || vmaFromWhole(parseFloat(prev.km || (s && s.km)), vmaDurSec(prev.dur)) : null, m = v.m || lap || '';
  const tg = typeof prFitness === 'function' && typeof state !== 'undefined' && state ? vmaTarget((prFitness(state) || {}).vdot) : null;
  const inp = 'background:var(--bg);border:2px solid var(--border);border-radius:12px;padding:10px;font-size:20px;font-weight:800;color:var(--text);width:100%;box-sizing:border-box;outline:none;text-align:center;font-family:inherit;';
  return '<div id="val-vma-box" style="background:var(--bg2);border:1.5px solid #C4141B33;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px;">'
    + '<p style="margin:0;font-size:13px;font-weight:800;color:#C4141B;">📏 Demi-Cooper · distance en 6 min</p>'
    + '<div style="display:grid;grid-template-columns:3fr 2fr;gap:8px;"><label style="font-size:11.5px;font-weight:700;color:var(--muted);display:flex;flex-direction:column;gap:3px;">Distance (m)'
    + '<input id="val-vma-m" type="number" inputmode="numeric" min="800" max="2600" step="10" placeholder="' + (tg || 1600) + '" value="' + m + '" oninput="vmaFormInput()" style="' + inp + '"></label>'
    + '<label style="font-size:11.5px;font-weight:700;color:var(--muted);display:flex;flex-direction:column;gap:3px;">FC à la fin<input id="val-vma-hr" type="number" inputmode="numeric" min="120" max="225" placeholder="—" value="' + (v.hr || '') + '" style="' + inp + '"></label></div>'
    + '<p id="val-vma-out" style="margin:0;font-size:13px;font-weight:800;color:var(--text);">' + (m ? vmaFormLine(+m) : (tg ? 'Ton niveau vise ~' + vmaM(tg) : '')) + '</p>'
    + '<p id="val-vma-src" style="margin:0;font-size:11px;color:var(--muted);">' + (lap && !v.m ? 'Lu dans ta sortie Strava de 6 min : vérifie.' : 'Distance de ta montre à 6 min pile (tour manuel), ou tour Strava.') + '</p>'
    + '<button type="button" onclick="openVma()" style="align-self:flex-start;border:0;background:none;padding:0;font:inherit;font-size:12.5px;font-weight:800;color:#C4141B;cursor:pointer;">Conseils et allures ›</button></div>';
}
function vmaFormLine(m){ if(!(m >= 800 && m <= 2600)) return ''; const k = vmaOf(m); return '→ VMA ' + vmaKmh(k) + ' · ' + prPace(3600 / k) + '/km · semi ~' + prPace(3600 / (k * 0.865)) + '/km'; }
function vmaFormInput(){ const i = document.getElementById('val-vma-m'), o = document.getElementById('val-vma-out'); if(i && o) o.textContent = vmaFormLine(+i.value); }
function vmaFormRead(){
  if(typeof document === 'undefined') return null;
  const i = document.getElementById('val-vma-m'); if(!i) return null;
  const m = Math.round(+i.value); if(!(m >= 800 && m <= 2600)) return null;
  const h = +((document.getElementById('val-vma-hr') || {}).value) || null;
  return { m: m, vma: vmaOf(m), hr: h && h >= 120 && h <= 225 ? h : null };
}
// import Strava pendant la validation : distance du tour de 6 min posée si le champ est vide
function vmaFillFromLaps(activity){
  const i = typeof document !== 'undefined' ? document.getElementById('val-vma-m') : null; if(!i) return false;
  const m = vmaFromLaps(activity && activity.laps) || (activity ? vmaFromWhole(parseFloat(activity.distanceKm), vmaDurSec(activity.duree)) : null);
  if(m && !i.value){ i.value = m; vmaFormInput(); const s = document.getElementById('val-vma-src'); if(s) s.textContent = 'Lu dans ta sortie Strava de 6 min : vérifie.'; }
  return true;
}
