// ─── « Ma VMA » (à la demande, groupe vma) : dernier test demi-Cooper, allures en % de VMA, conseils, saisie d'un test fait ailleurs ───
function openVma(){
  const old = document.getElementById('vma-ov'); if(old) old.remove();
  const today = prTodayIso(), T = vmaTests(state, today), t = T[0], esc = function(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const fit = typeof prFitness === 'function' ? prFitness(state) : {}, tg = vmaTarget(fit && fit.vdot);
  const next = prSessions(state).filter(function(s){ return !s.done && !s.skip && vmaIsTest(s) && s.date >= today; }).sort(function(a, b){ return a.date.localeCompare(b.date); })[0];
  const D = function(d){ return prFmtDate(d, { weekday: 'long', day: 'numeric', month: 'short' }); };
  let h = '';
  if(next) h += '<div class="vm-card vm-next"><p class="vm-eb">Ton prochain test</p><b>' + esc(D(next.date)) + (next.x && next.x.sched_time ? ' · ' + esc(next.x.sched_time) : '') + '</b>'
    + (tg ? '<p class="vm-big">~' + vmaM(tg) + '<small> à viser · ' + prPace(360000 / tg) + '/km</small></p><p class="vm-s">D\'après ton niveau actuel. Tes temps de passage :</p>' + _vmaSplitsHtml(tg) : '') + '</div>';
  if(t){
    const prev = T[1], d = prev ? t.m - prev.m : null, V = t.vdot - VMA_ENDUR;
    h += '<div class="vm-card"><p class="vm-eb">Dernier test · ' + esc(D(t.date)) + '</p><p class="vm-big">' + vmaKmh(t.vma) + '<small> · ' + vmaM(t.m) + ' en 6 min</small></p>'
      + '<p class="vm-s">VMA à ' + prPace(3600 / t.vma) + '/km' + (prev ? ' · ' + (d >= 0 ? '+' : '−') + Math.abs(d) + ' m vs ' + esc(prFmtDate(prev.date, { day: 'numeric', month: 'short' })) : '') + (t.hr ? ' · FC fin ' + t.hr : '') + '</p>'
      + _vmaEqHtml(t, V, fit)
      + (function(){ const E = vmaEndurance(state, today), C = vmaCheck(t, state); return (C.doubt ? '<p class="vm-s">⚠️ ' + esc(C.flags.filter(function(f){ return f.k === 'sub' || f.k === 'gps'; }).map(function(f){ return f.t; }).join(' · ')) + '</p>' : '') + (E ? '<p class="vm-s"><b>' + (E.kind === 'endurance' ? 'À travailler : l\'endurance' : E.kind === 'vitesse' ? 'À travailler : la VMA' : 'Équilibré') + '</b> · ' + esc(E.t) + '</p>' : ''); })()
      + (T.length >= 2 ? _vmaChart(T) : '') + (t.key ? '<button type="button" class="vm-b" onclick="openVmaResult(\'' + t.key + '\')">Voir le résultat et mettre à jour mes allures</button>' : '') + '</div>'
      + '<div class="vm-card"><p class="vm-eb">Tes allures d\'après ta VMA</p><table class="vm-t">' + vmaZones(t.vma).map(function(z){ return '<tr><td>' + esc(z.t) + '<small>' + Math.round(z.lo * 100) + '–' + Math.round(z.hi * 100) + ' %</small></td><td>' + z.slow + ' – ' + z.fast + '</td></tr>'; }).join('') + '</table>'
      + '<p class="vm-s">Ton plan prend le test dans ton niveau : « MAJ le plan » recale tes allures (10 s/km au plus par mise à jour).</p>'
      + '<button type="button" class="vm-b pri" onclick="document.getElementById(\'vma-ov\').remove();openPlanReview()">Voir mes allures dans MAJ le plan</button></div>';
  } else if(!next) h += '<div class="vm-card"><p class="vm-s">Aucun test encore. « MAJ le plan » en place un toutes les ~7 semaines, sur ta séance de VMA la mieux placée.</p></div>';
  h += '<details class="vm-card vm-tips"' + (next && !t ? ' open' : '') + '><summary>Réussir ton test</summary><ul>'
    + ['Piste ou parcours plat et mesuré, sans vent fort ni virage serré.', 'Repos ou footing la veille, pas de séance dure.', 'Échauffement 20 min, gammes, 3 lignes droites, 3 min de trot.',
      'Départ maîtrisé : les 2 premières minutes un peu sous ton allure cible.', 'Allure régulière, puis tout ce qui reste sur la dernière minute.', 'Tour manuel à 6 min pile sur ta montre (ou lis le tour Strava).',
      'Saisis la distance à la validation : la VMA et tes allures se calculent seules.'].map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul></details>';
  // test fait ailleurs
  h += '<div class="vm-card"><p class="vm-eb">Saisir un test fait ailleurs</p><div class="vm-in"><input id="vm-d" type="date" max="' + today + '" value="' + today + '"><input id="vm-m" type="number" inputmode="numeric" min="800" max="2600" step="10" placeholder="Distance (m)"><input id="vm-h" type="number" inputmode="numeric" min="120" max="225" placeholder="FC fin"></div>'
    + '<button type="button" class="vm-b" onclick="vmaManualAdd()">Ajouter</button>'
    + (T.length ? '<ul class="vm-l">' + T.slice(0, 8).map(function(x){ const i = (state._vma_manual || []).findIndex(function(y){ return y.date === x.date && +y.m === +x.m; });
      return '<li><span>' + esc(prFmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' })) + ' · ' + vmaM(x.m) + ' · <b>' + vmaKmh(x.vma) + '</b>' + (x.src === 'plan' ? ' <small>plan</small>' : '') + '</span>'
        + (x.src === 'manual' && i >= 0 ? '<button type="button" aria-label="Retirer ce test" onclick="vmaManualDel(' + i + ')">×</button>' : '') + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  const ov = document.createElement('div'); ov.className = 'modal-overlay'; ov.id = 'vma-ov'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  ov.innerHTML = '<div class="modal-box" style="max-height:92vh;"><div class="vm-head"><div><p class="vm-eb">Plan</p><p class="vm-title">🎯 Ma VMA</p><p class="vm-s">Test demi-Cooper : 6 min à fond · VMA = distance / 100</p></div><button type="button" class="vm-x" aria-label="Fermer" onclick="document.getElementById(\'vma-ov\').remove()">×</button></div>'
    + '<div class="modal-scroll-body"><div class="vm-body">' + h + '</div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  _vmaCss();
  (document.getElementById('modal-container') || document.body).appendChild(ov);
}
function vmaManualAdd(){
  const d = (document.getElementById('vm-d') || {}).value, m = Math.round(+((document.getElementById('vm-m') || {}).value)), h = +((document.getElementById('vm-h') || {}).value) || null;
  if(!d || d > prTodayIso() || !(m >= 800 && m <= 2600)){ if(typeof showToast === 'function') showToast('Distance entre 800 et 2 600 m, date passée', '⚠️'); return; }
  state._vma_manual = (state._vma_manual || []).filter(function(x){ return !(x.date === d); }).concat([{ date: d, m: m, hr: h && h >= 120 && h <= 225 ? h : null, at: new Date().toISOString() }]).slice(-20);
  save(); if(typeof prHistoryChanged === 'function') prHistoryChanged();
  if(typeof showToast === 'function') showToast('VMA ' + vmaKmh(vmaOf(m)) + ' enregistrée', '🎯');
  openVma();
}
function vmaManualDel(i){ const L = (state._vma_manual || []).slice(); L.splice(i, 1); state._vma_manual = L; save(); if(typeof prHistoryChanged === 'function') prHistoryChanged(); openVma(); }
function _vmaCss(){
  if(document.getElementById('vma-css')) return;
  const s = document.createElement('style'); s.id = 'vma-css';
  s.textContent = '.vm-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:16px 16px 10px;}.vm-title{margin:2px 0;font-size:20px;font-weight:800;color:var(--ink,#0F172A);}'
    + '.vm-eb{margin:0;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted-2,#64748B);}.vm-s{margin:0;font-size:12.5px;color:var(--ink-2,#475569);line-height:1.4;}'
    + '.vm-x{width:40px;height:40px;border-radius:50%;border:1px solid var(--line,#E2E8F0);background:var(--card,#fff);font-size:20px;cursor:pointer;color:var(--ink,#0F172A);}'
    + '.vm-body{padding:4px 16px 22px;display:flex;flex-direction:column;gap:12px;}.vm-card{background:var(--card,#fff);border:1px solid var(--line,#E2E8F0);border-radius:16px;padding:13px;display:flex;flex-direction:column;gap:7px;}'
    + '.vm-next{background:#FFF4EF;border-color:#F6C9B5;}.vm-big{margin:0;font-size:28px;font-weight:800;color:var(--ink,#0F172A);font-variant-numeric:tabular-nums;}.vm-big small{font-size:13px;font-weight:700;color:var(--ink-2,#475569);}'
    + '.vm-eq{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}.vm-eq span{background:#F5F8FD;border-radius:10px;padding:7px;font-size:11px;font-weight:700;color:#64748B;display:flex;flex-direction:column;}.vm-eq b{font-size:15px;color:#0F172A;font-variant-numeric:tabular-nums;}'
    + '.vm-t{width:100%;border-collapse:collapse;font-size:13px;}.vm-t td{padding:6px 0;border-top:1px solid #EEF2F7;}.vm-t td:last-child{text-align:right;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;}.vm-t small{display:block;font-size:11px;color:#64748B;}'
    + '.vm-fl{margin:0;padding-left:18px;font-size:13px;line-height:1.5;color:#334155;}.vm-fl li.neg{color:#047857;}.vm-fl li.sub,.vm-fl li.gps,.vm-fl li.fade{color:#B45309;}'
    + '.vm-cmp td:nth-child(2){color:#94A3B8;text-decoration:line-through;text-align:right;}.vm-cmp td:nth-child(3){color:#94A3B8;width:18px;text-align:center;}.vm-sp td{text-align:center;}.vm-sp td:first-child{text-align:left;}.vm-sp tr.on td{font-weight:800;color:#C4141B;}'
    + '.vm-tips summary{font-size:14px;font-weight:800;cursor:pointer;}.vm-tips ul{margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.5;color:#334155;}'
    + '.vm-in{display:grid;grid-template-columns:1.3fr 1fr .8fr;gap:6px;}.vm-in input{min-width:0;box-sizing:border-box;border:1px solid #D6DFEC;border-radius:10px;padding:9px;font:inherit;font-size:14px;background:#fff;}'
    + '.vm-b{border:1px solid #D3DFF5;background:#EEF3FC;color:#1B4FD8;border-radius:12px;padding:10px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;}.vm-b.pri{background:#1B4FD8;color:#fff;border-color:#1B4FD8;}'
    + '.vm-l{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:4px;}.vm-l li{display:flex;justify-content:space-between;align-items:center;font-size:13px;}.vm-l small{font-size:10.5px;color:#64748B;background:#F1F5F9;border-radius:6px;padding:1px 5px;}.vm-l button{border:0;background:none;font-size:18px;color:#94A3B8;cursor:pointer;}';
  document.head.appendChild(s);
}
// ─── Résultat du test (ouvert juste après la validation) : VMA, fiabilité, ce que ça change, allures mises à jour en un geste ───
function _vmaLv(today){ const races = typeof prKnownRaces === 'function' ? prKnownRaces() : []; return { b: (prFitness(state, { today: today, noVma: true, races: races }) || {}).vdot, a: (prFitness(state, { today: today, races: races }) || {}).vdot }; }
// changements d'allure prêts (test récent : écart rattrapé en une fois, fractionnés en % de VMA) ; séances pro recalées
function vmaPaceChanges(){ const a = prAnalyze(); return (a.proposals || []).filter(function(p){ return !p.held && ((p.field === 'detail' && paPaceDelta(p)) || (p.kind === 'lib' && p.sub === 'refresh')); }); }
function openVmaResult(key){
  const old = document.getElementById('vma-res'); if(old) old.remove();
  const today = prTodayIso(), T = vmaTests(state, today), t = T.filter(function(x){ return !key || x.key === key; })[0] || T[0]; if(!t) return;
  const prev = T.filter(function(x){ return x.date < t.date; })[0], L = _vmaLv(today), C = vmaCheck(t, state, L.b), E = vmaEndurance(state, today), tg = vmaTarget(L.b);
  const esc = function(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const V = function(v){ return v ? String(Math.round(v * 10) / 10).replace('.', ',') : '—'; };
  const R = typeof prepRace === 'function' ? prepRace() || {} : {}, km = +R.km || 21.0975, rm = km * 1000;
  const vp = 3600 / t.vma, row = function(n, b, a){ return '<tr><td>' + n + '</td><td>' + (b || '—') + '</td><td>→</td><td><b>' + (a || '—') + '</b></td></tr>'; };
  const N = vmaPaceChanges().length;
  let h = '<div class="vm-card vm-next"><p class="vm-eb">Ton demi-Cooper · ' + esc(prFmtDate(t.date, { weekday: 'long', day: 'numeric', month: 'short' })) + '</p>'
    + '<p class="vm-big">' + vmaKmh(t.vma) + '<small> · ' + vmaM(t.m) + (t.wx ? ' (' + vmaM(t.meq) + ' au frais)' : '') + '</small></p>'
    + '<p class="vm-s">' + [tg ? (t.meq >= tg ? '+' : '−') + Math.abs(t.meq - tg) + ' m vs la cible (' + vmaM(tg) + ')' : '', prev ? (t.meq >= prev.meq ? '+' : '−') + Math.abs(t.meq - prev.meq) + ' m vs ' + esc(prFmtDate(prev.date, { day: 'numeric', month: 'short' })) : ''].filter(Boolean).join(' · ') + '</p></div>';
  // fiabilité
  h += '<div class="vm-card"><p class="vm-eb">' + (C.doubt ? '⚠️ Test à confirmer' : '✓ Test fiable') + '</p>'
    + (C.flags.length ? '<ul class="vm-fl">' + C.flags.map(function(f){ return '<li class="' + f.k + '">' + esc(f.t) + '</li>'; }).join('') + '</ul>' : '<p class="vm-s">À fond, régulier : il compte pleinement dans ton niveau.</p>')
    + C.flags.filter(function(f){ return f.k === 'fcmax'; }).map(function(f){ return '<button type="button" class="vm-b" onclick="vmaFcMaxTake(' + f.v + ')">Prendre ' + f.v + ' comme FC max</button>'; }).join('')
    + (C.flags.some(function(f){ return f.k === 'gps'; }) && t.key ? '<button type="button" class="vm-b" onclick="vmaDistanceOk(\'' + t.key + '\')">La distance est juste (piste mesurée)</button>' : '')
    + (C.flags.some(function(f){ return f.k === 'fade'; }) ? '<p class="vm-s">Au prochain test : les 2 premières minutes 2 à 3 s au 400 m plus lentes.</p>' : '') + '</div>';
  // ce que ça change
  h += '<div class="vm-card"><p class="vm-eb">Ce que ça change</p><table class="vm-t vm-cmp">'
    + row('Niveau', V(L.b), V(L.a))
    + (L.b && L.a ? row((R.name ? esc(R.name) : 'Ta course') + ' (aujourd\'hui)', prTime(raceTimeFromVdot(L.b, rm)), prTime(raceTimeFromVdot(L.a, rm))) : '')
    + (L.b && L.a ? row('Allure semi', prPace(raceTimeFromVdot(L.b, 21097.5) / 21.0975), prPace(raceTimeFromVdot(L.a, 21097.5) / 21.0975)) + row('Seuil', prPace(paceAtPct(L.b, 0.88)), prPace(paceAtPct(L.a, 0.88))) : '')
    + row('VMA longue (1 000 m)', L.b ? prPace(paceAtPct(L.b, 0.975)) : '', prPace(vp / 0.975)) + row('VMA courte (200 – 400 m)', L.b ? prPace(paceAtPct(L.b, 1.05)) : '', prPace(vp / 1.05))
    + '</table>' + (E ? '<p class="vm-s"><b>' + (E.kind === 'endurance' ? 'À travailler : l\'endurance' : E.kind === 'vitesse' ? 'À travailler : la VMA' : 'Équilibré') + '</b> · ' + esc(E.t) + '</p>' : '')
    + (N ? '<button type="button" class="vm-b pri" onclick="vmaApplyPaces()">Mettre mes allures à jour · ' + N + ' séance' + (N > 1 ? 's' : '') + '</button>' : '<p class="vm-s">Tes allures sont déjà à jour.</p>') + '</div>';
  const ov = document.createElement('div'); ov.className = 'modal-overlay'; ov.id = 'vma-res'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  ov.innerHTML = '<div class="modal-box" style="max-height:92vh;"><div class="vm-head"><div><p class="vm-eb">Test VMA</p><p class="vm-title">🎯 Ton résultat</p></div><button type="button" class="vm-x" aria-label="Fermer" onclick="document.getElementById(\'vma-res\').remove()">×</button></div>'
    + '<div class="modal-scroll-body"><div class="vm-body">' + h + '<button type="button" class="vm-b" onclick="document.getElementById(\'vma-res\').remove();openVma()">Ma VMA · historique et conseils</button></div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  _vmaCss();
  (document.getElementById('modal-container') || document.body).appendChild(ov);
}
function vmaApplyPaces(){
  const sel = vmaPaceChanges(); if(!sel.length) return;
  const at = new Date().toISOString(), r = prApplyChanges(sel, { kind: 'vma', at: at }); save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; rendered.stats = false; }
  const ov = document.getElementById('vma-res'); if(ov) ov.remove();
  if(typeof renderHome === 'function') try { renderHome(); } catch(e) { diagSilent(e, 'vma-ui:vmaApplyPaces'); }
  if(typeof _hpSnack === 'function') _hpSnack(r.n + ' séance' + (r.n > 1 ? 's' : '') + ' recalée' + (r.n > 1 ? 's' : '') + ' sur ta VMA', at);
  return r.n;
}
function vmaFcMaxTake(v){ if(typeof hrFcMaxSet === 'function' && hrFcMaxSet(v)){ save(); if(typeof showToast === 'function') showToast('FC max : ' + v, '❤️'); } openVmaResult(); }
function vmaDistanceOk(key){ let p = {}; try { p = JSON.parse(state[key + '_perf'] || '{}'); } catch(e) {} if(!p.vma) return; p.vma.ok = true; state[key + '_perf'] = JSON.stringify(p); save();
  if(typeof prHistoryChanged === 'function') prHistoryChanged(); openVmaResult(key); }
// évolution de la VMA (tests successifs)
function _vmaChart(T){
  const P = T.slice(0, 8).reverse(); if(P.length < 2) return '';
  const lo = Math.min.apply(null, P.map(function(t){ return t.vma; })) - 0.3, hi = Math.max.apply(null, P.map(function(t){ return t.vma; })) + 0.3, W = 300, H = 96;
  const x = function(i){ return 16 + i * (W - 32) / (P.length - 1); }, y = function(v){ return H - 20 - (v - lo) / (hi - lo) * (H - 36); };
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Évolution de ta VMA"><polyline fill="none" stroke="#C4141B" stroke-width="2.5" points="' + P.map(function(t, i){ return x(i) + ',' + y(t.vma); }).join(' ') + '"/>'
    + P.map(function(t, i){ return '<circle cx="' + x(i) + '" cy="' + y(t.vma) + '" r="4" fill="#C4141B"/><text x="' + x(i) + '" y="' + (y(t.vma) - 8) + '" font-size="11" font-weight="700" text-anchor="middle" fill="#0F172A">' + String(t.vma).replace('.', ',') + '</text><text x="' + x(i) + '" y="' + (H - 4) + '" font-size="10" text-anchor="middle" fill="#64748B">' + prFmtDate(t.date, { day: 'numeric', month: 'short' }) + '</text>'; }).join('') + '</svg>';
}
// temps de passage autour de la cible
function _vmaSplitsHtml(tg){
  if(!tg) return '';
  return '<table class="vm-t vm-sp"><tr><td>Distance</td><td>200 m</td><td>400 m</td><td>1 km</td></tr>' + [tg - 50, tg, tg + 50].map(function(m){ const S = vmaSplits(m); return '<tr' + (m === tg ? ' class="on"' : '') + '><td>' + vmaM(m) + '</td><td>' + S.p200 + ' s</td><td>' + S.p400 + ' s</td><td>' + S.km + '</td></tr>'; }).join('') + '</table>';
}
// tuiles du dernier test : ce qui compte vraiment (record 10 km, semi prévu, niveau de tes courses) ; le test seul en une ligne
// (6 min ramenées à l'endurance, −1,5 point) — un coureur endurant court plus vite que son test ne le laisse prévoir
function _vmaEqHtml(t, V, fit){
  const lv = fit && fit.vdot, f = function(v){ return String(Math.round(v * 10) / 10).replace('.', ','); };
  const b10 = typeof prepBestTime === 'function' ? prepBestTime('10 km') : null, ps = typeof predRace === 'function' ? predRace('Semi-marathon') : null;
  const tiles = '<div class="vm-eq"><span>' + (b10 ? 'Record 10 km' : '10 km') + '<b>' + prTime(b10 ? b10.sec : raceTimeFromVdot(lv || V, 10000)) + '</b></span>'
    + '<span>' + (ps && ps.race ? 'Semi prévu' : 'Semi') + '<b>' + prTime(ps ? ps.sec : raceTimeFromVdot(lv || V, 21097.5)) + '</b></span>'
    + '<span>Ton niveau<b>' + f(lv || V) + '</b></span></div>';
  const gap = lv ? V - lv : 0;
  return tiles + '<p class="vm-s">Le test seul donnerait ' + prTime(raceTimeFromVdot(V, 10000)) + ' au 10 km et ' + prTime(raceTimeFromVdot(V, 21097.5)) + ' au semi (niveau ' + f(V) + ')'
    + (!lv ? '.' : gap < -0.5 ? ' : tu cours plus vite que ta VMA ne le laisse prévoir. Ton niveau reste celui de tes courses.' : gap > 0.5 ? ' : ta VMA promet mieux que tes courses, l\'endurance peut suivre.' : ' : cohérent avec tes courses.') + '</p>';
}
