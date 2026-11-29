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
const VMA_ZONES = [['ef', 'Endurance (EF)', 0.65, 0.75], ['marathon', 'Allure marathon', 0.80, 0.84], ['semi', 'Allure semi', 0.85, 0.88], ['seuil', 'Seuil (tempo)', 0.86, 0.90],
  ['10k', 'Allure 10 km', 0.90, 0.92], ['vmal', 'VMA longue (800 – 1 000 m)', 0.95, 1.0], ['vmac', 'VMA courte (30/30, 200 – 400 m)', 1.0, 1.08]];
function vmaZones(kmh){ return VMA_ZONES.map(function(z){ return { k: z[0], t: z[1], lo: z[2], hi: z[3], fast: prPace(3600 / (kmh * z[3])), slow: prPace(3600 / (kmh * z[2])) }; }); }
// tour Strava de ~6 min le plus rapide → distance ramenée à 6 min pile
function vmaFromLaps(laps){
  const L = (laps || []).filter(function(l){ return l && l.duree_sec >= 330 && l.duree_sec <= 390 && l.distanceKm >= 0.9 && l.distanceKm <= 2.6; })
    .map(function(l){ return l.distanceKm * 1000 * 360 / l.duree_sec; }).sort(function(a, b){ return b - a; });
  return L.length ? Math.round(L[0] / 10) * 10 : null;
}
// tests réalisés (séances du plan + saisis à la main), du plus récent au plus ancien
function vmaTests(st, today, done){
  st = st || state; today = today || prTodayIso();
  const out = [], seen = {};
  const add = function(date, m, hr, src, key){ m = +m; if(!date || !(m >= 800 && m <= 2600) || date > today) return; const k = date + '|' + Math.round(m); if(seen[k]) return; seen[k] = 1;
    out.push({ date: date, m: m, vma: vmaOf(m), vdot: vmaVdot(m), hr: hr ? +hr : null, src: src, key: key || null }); };
  (done || (st === state && typeof prAllDone === 'function' ? prAllDone(today) : prSessions(st).filter(function(s){ return s.done; }))).forEach(function(s){
    if(s.done && s.perf && s.perf.vma && vmaIsTest(s)) add(s.date, s.perf.vma.m, s.perf.vma.hr, 'plan', s.key); });
  (st._vma_manual || []).forEach(function(x){ add(x.date, x.m, x.hr, 'manual'); });
  return out.sort(function(a, b){ return b.date.localeCompare(a.date); });
}
// repère du niveau (prFitness) : 6 min à fond transposées à l'endurance (−1,5), vieillit comme une course
function vmaFitSources(st, today, done){
  return vmaTests(st, today, done).map(function(t){
    const age = prDays(t.date, today); if(age > 540) return null;
    let v = t.vdot - VMA_ENDUR, note = 'test VMA ' + vmaKmh(t.vma) + ' ramené à l\'endurance';
    if(age > 56){ v -= (age - 56) / 112; note += ' · compte moins'; }
    return { kind: 'course', cat: 'VMA', label: 'Demi-Cooper ' + vmaM(t.m), time: '6:00', date: t.date, vdot: v, note: note };
  }).filter(Boolean);
}
// ce que le Coach et MAJ le plan reçoivent
function vmaCoach(st, today){
  const T = vmaTests(st, today); if(!T.length) return null;
  const t = T[0];
  return { date: t.date, distance_6min_m: t.m, vma_kmh: t.vma, allure_vma: prPace(3600 / t.vma), niveau_equivalent: Math.round((t.vdot - VMA_ENDUR) * 10) / 10,
    allures: vmaZones(t.vma).reduce(function(o, z){ o[z.k] = z.slow + ' – ' + z.fast; return o; }, {}), precedent: T[1] ? { date: T[1].date, distance_6min_m: T[1].m, vma_kmh: T[1].vma } : null };
}
// séance du test : échauffement complet, 6 min à fond, retour au calme (cible d'après ton niveau)
function vmaSession(vdot){
  const tg = vmaTarget(vdot);
  return { t: VMA_TITLE, type: 'frac', km: 8,
    d: '20 min EF · gammes · 3 lignes droites · 3 min trot · 6 min à fond, le plus loin possible, allure régulière' + (tg ? ' (vise ~' + vmaM(tg) + ', ' + prPace(360000 / tg) + '/km)' : '') + ' · 15 min EF' };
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
// ─── saisie du résultat (fenêtre « Valider la séance » et « Mon ressenti ») ───
function vmaFormHtml(prev, s){
  prev = prev || {};
  const v = prev.vma || {}, lap = !v.m ? vmaFromLaps(((prev.strava || {}).laps) || []) : null, m = v.m || lap || '';
  const tg = typeof prFitness === 'function' && typeof state !== 'undefined' && state ? vmaTarget((prFitness(state) || {}).vdot) : null;
  const inp = 'background:var(--bg);border:2px solid var(--border);border-radius:12px;padding:10px;font-size:20px;font-weight:800;color:var(--text);width:100%;box-sizing:border-box;outline:none;text-align:center;font-family:inherit;';
  return '<div id="val-vma-box" style="background:var(--bg2);border:1.5px solid #C4141B33;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px;">'
    + '<p style="margin:0;font-size:13px;font-weight:800;color:#C4141B;">📏 Demi-Cooper · distance en 6 min</p>'
    + '<div style="display:grid;grid-template-columns:3fr 2fr;gap:8px;"><label style="font-size:11.5px;font-weight:700;color:var(--muted);display:flex;flex-direction:column;gap:3px;">Distance (m)'
    + '<input id="val-vma-m" type="number" inputmode="numeric" min="800" max="2600" step="10" placeholder="' + (tg || 1600) + '" value="' + m + '" oninput="vmaFormInput()" style="' + inp + '"></label>'
    + '<label style="font-size:11.5px;font-weight:700;color:var(--muted);display:flex;flex-direction:column;gap:3px;">FC à la fin<input id="val-vma-hr" type="number" inputmode="numeric" min="120" max="225" placeholder="—" value="' + (v.hr || '') + '" style="' + inp + '"></label></div>'
    + '<p id="val-vma-out" style="margin:0;font-size:13px;font-weight:800;color:var(--text);">' + (m ? vmaFormLine(+m) : (tg ? 'Ton niveau vise ~' + vmaM(tg) : '')) + '</p>'
    + '<p id="val-vma-src" style="margin:0;font-size:11px;color:var(--muted);">' + (lap && !v.m ? 'Lu dans ton tour Strava de 6 min : vérifie.' : 'Distance de ta montre à 6 min pile (tour manuel), ou tour Strava.') + '</p>'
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
  const m = vmaFromLaps(activity && activity.laps);
  if(m && !i.value){ i.value = m; vmaFormInput(); const s = document.getElementById('val-vma-src'); if(s) s.textContent = 'Lu dans ton tour Strava de 6 min : vérifie.'; }
  return true;
}
