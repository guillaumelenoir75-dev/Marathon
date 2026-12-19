// ─── « Piste de nuit » : le détail de la forme du jour, seulement au toucher (chargé à la demande, groupe pisteui) ──
// Feuille du bas : la note + une phrase, « ce qui fait ta note » (récupération, sommeil, pouls au repos, variabilité,
// chacun avec sa phrase comparée à tes 30 dernières nuits — phMeasures / phMeasureBase, piste-home.js), les ajustements
// de l'entraînement, l'alcool d'hier soir (« Modifier ») et « Voir l'évolution sur 7 jours ».

function phFormOpen(){
  try {
    phFormClose();
    const today = prTodayIso(), F = phFormNow(today);
    const N = typeof wellnessNight === 'function' ? wellnessNight() : {}, B = phMeasureBase(state, N.day || today), M = phMeasures(N, B);
    const E = _phEsc, cls = F ? (F.score >= 67 ? 'ok' : F.score >= 34 ? 'mid' : 'low') : '';
    const H = F ? phFormHead(F.score, _phSessToday) : { t: 'Forme du jour', s: 'Pas encore de note aujourd\'hui.' };
    _phUiCss();
    let h = '<div class="pfo-sh" role="dialog" aria-modal="true" aria-labelledby="pfo-t" tabindex="-1"><div class="pfo-grab" aria-hidden="true"></div>'
      + '<div class="pfo-hd">' + (F ? _phRing(F.score, cls, 72) : '') + '<div class="pfo-ht"><p id="pfo-t">' + E(H.t) + '</p><span>' + E(H.s) + '</span></div>'
      + '<button type="button" class="pfo-x" onclick="phFormClose()" aria-label="Fermer"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    if(M.length) h += '<p class="pfo-h">Ce qui fait ta note</p><div class="pfo-rows">' + M.map(function(m){
      return '<div class="pfo-r"><span class="pfo-rt"><b>' + E(m.t) + '</b><span>' + E(m.txt) + '</span></span><b class="pfo-v ' + m.c + '">' + E(m.v) + '</b></div>'; }).join('') + '</div>';
    // ajustements de l'entraînement (charge, effort ressenti, douleur) : tout ce qui n'est pas une mesure de la nuit
    const adj = F ? (F.why || []).filter(function(x){ return !/^(récup|sommeil|FC repos|VFC) /.test(x); }) : [];
    if(adj.length) h += '<div class="pfo-adj">' + adj.map(function(x){ return '<p>' + E(_phCap(x)) + '</p>'; }).join('') + '</div>';
    // alcool d'hier soir (compte admin : même question que le réveil)
    if(typeof isAdmin === 'function' && isAdmin() && typeof alcEntry === 'function' && typeof alcDay === 'function'){
      const e = alcEntry(alcDay());
      let lost = '';
      try { const S = F && typeof alcFormSplit === 'function' ? alcFormSplit({ score: F.score, why: F.why }) : null; if(S && S.lost >= 3) lost = ' · −' + S.lost + ' pts (~' + S.without + ' sans alcool)'; } catch(err) { diagSilent(err, 'piste-ui:alc'); }
      h += '<div class="pfo-alc"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5FB3F2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>'
        + '<span>' + E(e ? (+e.l > 0 ? 'Alcool hier soir : ' + e.l + '/10' + lost : 'Pas d\'alcool hier soir' + lost) : 'Alcool hier soir : pas encore dit') + '</span>'
        + '<button type="button" onclick="phFormClose();alcAsk()">' + (e ? 'Modifier' : 'Répondre') + '</button></div>';
    }
    const wh = state.whoop_data && typeof whoopChartOpen === 'function';
    h += '<button type="button" class="pfo-go" onclick="phFormClose();' + (wh ? 'whoopChartOpen()' : 'showScreen(\'stats\')') + '">' + (wh ? 'Voir l\'évolution sur 7 jours' : 'Voir mes statistiques') + '</button></div>';
    const ov = document.createElement('div'); ov.id = 'ph-fo'; ov.className = 'pfo';
    ov.innerHTML = h;
    ov.addEventListener('click', function(ev){ if(ev.target === ov) phFormClose(); });
    document.addEventListener('keydown', _phFormKey);
    document.body.appendChild(ov);
    const sh = ov.querySelector('.pfo-sh'); if(sh && sh.focus) sh.focus({ preventScroll: true });
  } catch(e) { diagSilent(e, 'piste-ui:phFormOpen'); }
}
function phFormClose(){ const o = document.getElementById('ph-fo'); if(o) o.remove(); document.removeEventListener('keydown', _phFormKey); }
function _phFormKey(ev){ if(ev.key === 'Escape') phFormClose(); }

function _phUiCss(){
  if(document.getElementById('pfo-css')) return;
  if(typeof _phCss === 'function') _phCss();                         // anneau de la note (piste-home.js)
  const st = document.createElement('style'); st.id = 'pfo-css'; st.dataset.th = '1';
  const BS = "'Big Shoulders Display',Manrope,sans-serif";
  st.textContent = '.pfo{position:fixed;inset:0;z-index:400;background:rgba(3,6,14,.62);display:flex;align-items:flex-end;justify-content:center;font-family:Manrope,system-ui,sans-serif;color:#EEF1F8;}'
    + '.pfo-sh{width:100%;max-width:520px;max-height:88vh;overflow-y:auto;box-sizing:border-box;border-radius:30px 30px 0 0;background:#111A2E;box-shadow:0 -18px 40px rgba(0,0,0,.5);padding:12px 20px calc(env(safe-area-inset-bottom,0px) + 24px);display:flex;flex-direction:column;gap:16px;animation:pfoUp .22s ease-out;}'
    + '@keyframes pfoUp{from{transform:translateY(30px);opacity:.4;}}@media (prefers-reduced-motion:reduce){.pfo-sh{animation:none;}}'
    + '.pfo-grab{align-self:center;width:40px;height:5px;border-radius:3px;background:#2A3A63;}'
    + '.pfo-hd{display:flex;align-items:center;gap:16px;}.pfo-hd .ph-fring b{font-size:32px;}.pfo-ht{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;}'
    + '.pfo-ht p{margin:0;font-size:20px;font-weight:800;}.pfo-ht span{font-size:14px;color:#9AA4BF;line-height:1.4;}'
    + '.pfo-x{width:44px;height:44px;border-radius:50%;border:1px solid #1E2944;background:transparent;color:#9AA4BF;display:flex;align-items:center;justify-content:center;cursor:pointer;align-self:flex-start;flex-shrink:0;padding:0;}'
    + '.pfo-h{margin:0;font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#C9D1E4;}'
    + '.pfo-rows{display:flex;flex-direction:column;gap:10px;}'
    + '.pfo-r{border-radius:18px;background:#0A1020;padding:14px 16px;display:flex;align-items:center;gap:14px;}'
    + '.pfo-rt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;}.pfo-rt b{font-size:15px;font-weight:700;}.pfo-rt span{font-size:13px;color:#9AA4BF;line-height:1.4;}'
    + '.pfo-v{font-family:' + BS + ';font-weight:800;font-size:26px;white-space:nowrap;color:#EEF1F8;}.pfo-v.ok{color:#6EE7A0;}.pfo-v.mid{color:#F2C14E;}.pfo-v.low{color:#F28B6E;}'
    + '.pfo-adj{display:flex;flex-direction:column;gap:4px;padding:0 4px;}.pfo-adj p{margin:0;font-size:13px;color:#9AA4BF;}'
    + '.pfo-alc{display:flex;align-items:center;gap:10px;padding:0 4px;}.pfo-alc span{flex:1;min-width:0;font-size:14px;color:#C9D1E4;}'
    + '.pfo-alc button{border:none;background:none;padding:8px 0;font:inherit;font-size:14px;font-weight:700;color:#E0603A;cursor:pointer;}'
    + '.pfo-go{min-height:50px;border-radius:25px;border:1px solid #2A3A63;background:transparent;color:#EEF1F8;font:inherit;font-size:15px;font-weight:700;cursor:pointer;}'
    + '.pfo-sh:focus{outline:none;}.pfo button:focus-visible{outline:2px solid #E0603A;outline-offset:2px;}';
  document.head.appendChild(st);
}

// ─── Séance faite (Piste de nuit) : chargée à la demande, depuis « Ma journée », le Plan et l'accueil ───
// ─── Séance faite ────────────────────────────────────────────────────────────
// barres : plus rapide = plus haute ; ligne = haut de la consigne (paceLo, s/km) si elle tombe dans la plage
function psSplitBars(splits, paceLo){
  const S = (splits || []).filter(function(x){ return x && x.sec > 0; }); if(!S.length) return null;
  const secs = S.map(function(x){ return x.sec; }), mn = Math.min.apply(null, secs), mx = Math.max.apply(null, secs), span = Math.max(1, mx - mn), best = secs.indexOf(mn);
  const hOf = function(s){ return Math.round(22 + (mx - s) / span * 78); };
  const lab = S.length <= 16 ? 'all' : 'some';
  return { n: S.length, line: paceLo && paceLo >= mn && paceLo <= mx ? hOf(paceLo) : null,
    bars: S.map(function(x, i){ return { km: x.part ? String(Math.round((i + x.part) * 10) / 10).replace('.', ',') : String(x.km || i + 1), sec: x.sec, h: hOf(x.sec), best: i === best, lab: lab === 'all' || i === best || secs[i] === mx, fast: paceLo ? x.sec <= paceLo : false }; }) };
}
const PS_RPE = ['', 'Très facile', 'Très facile', 'Facile', 'Facile', 'Modéré', 'Modéré', 'Soutenu', 'Dur', 'Très dur', 'Maximal'];
function openSessionPiste(key){
  const D = typeof sessionShareData === 'function' ? sessionShareData(key) : null;
  if(!D){ const s = prSessions(state).find(function(x){ return x.key === key; }); if(s && typeof homeNextGo === 'function'){ showScreen('home'); homeNextGo(s.w, s.ei); } return; }
  _psCss();
  const old = document.getElementById('ps-sess'); if(old) old.remove();
  const ov = document.createElement('div'); ov.id = 'ps-sess'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Séance du ' + D.date);
  document.body.appendChild(ov);
  _psSessRender(key, D);
}
function _psSessRender(key, D){
  const ov = document.getElementById('ps-sess'); if(!ov) return;
  D = D || sessionShareData(key); if(!D){ ov.remove(); return; }
  const s = prSessions(state).find(function(x){ return x.key === key; }) || {}, p = s.perf || {};
  const dt = new Date(D.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
  const B = psSplitBars(D.splits, s.pace ? s.pace.lo : null), ro = typeof _prepView !== 'undefined' && _prepView && !_prepView.next;
  const auto = p.auto ? '✓ Validée automatiquement' : '✓ Faite';
  const fmtD = function(sec){ if(!sec) return '—'; const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60; return (h ? h + 'h' + String(m).padStart(2, '0') : m) + '\'' + String(x).padStart(2, '0'); };
  const tiles = [['Durée', fmtD(D.dur)], ['Allure', D.pace || '—'], ['FC moy.', D.hr || '—'], [D.cad ? 'Cadence' : D.up != null ? 'D+' : 'Météo', D.cad || (D.up != null ? D.up + ' m' : D.temp != null ? D.temp + '°' : '—')]];
  let h = '<div class="ps-top"><button type="button" class="ps-ic" onclick="psSessClose()" aria-label="Fermer">‹</button><span class="ps-eb">' + _psE(dt.charAt(0).toUpperCase() + dt.slice(1)) + ' · S' + D.w + '</span>'
    + (typeof openSessionShare === 'function' ? '<button type="button" class="ps-ic pri" onclick="openSessionShare(\'' + key + '\')" aria-label="Partager l\'image de la séance">📸</button>' : '<span></span>') + '</div>'
    + '<div class="ps-sh"><div><span class="ps-auto">' + auto + '</span><h2>' + _psE(D.title) + '</h2></div><p class="ps-bigkm"><b>' + _psKm(D.km) + '</b> km</p></div>'
    + '<div class="ps-t4">' + tiles.map(function(t){ return '<div><small>' + t[0] + '</small><b>' + _psE(t[1]) + '</b></div>'; }).join('') + '</div>';
  if(B){
    h += '<div class="ps-box"><div class="ps-bh"><h3>Allure par km</h3>' + (s.pace ? '<span>consigne ' + _psE(s.pace.text.replace(/\s*\/\s*km/, '')) + '</span>' : '') + '</div>'
      + '<div class="ps-chart" role="img" aria-label="Allure kilomètre par kilomètre, ' + B.n + ' km" style="--n:' + B.n + '">'
      + (B.line != null ? '<span class="ps-line" style="bottom:' + B.line + 'px"></span>' : '')
      + B.bars.map(function(b){ return '<div class="ps-col">' + (b.lab ? '<span class="ps-lab' + (b.best ? ' best' : '') + '">' + prPace(b.sec) + '</span>' : '') + '<i class="' + (b.best ? 'best' : '') + '" style="height:' + b.h + 'px"></i></div>'; }).join('') + '</div>'
      + '<div class="ps-kms" style="--n:' + B.n + '">' + B.bars.map(function(b, i){ return '<span>' + (B.n <= 16 || i % 2 === 0 ? b.km : '') + '</span>'; }).join('') + '</div>'
      + (B.line != null ? '<p class="ps-note">Pointillés : haut de la consigne. Au-dessus = plus rapide que prévu.</p>' : '') + '</div>';
  }
  // endurance : km dans l'allure et FC sous le plafond (slCheck)
  if(s.type === 'ef' || s.type === 'long'){ let ce = null; try { ce = typeof slCheck === 'function' ? slCheck(s, state) : null; } catch(e) { diagSilent(e, 'piste-screens:slCheck'); }
    if(ce && ce.kind === 'ef') h += '<div class="ps-box"><p class="ps-note" style="margin:0;"><b>' + (ce.verdict === 'ok' ? '✓ ' : ce.verdict === 'partial' ? '◐ ' : '✗ ') + ce.label + '</b> · ' + _psE(ce.line) + '</p></div>'; }
  // blocs du fractionné / tempo : temps et allure de chaque bloc (saisis à la validation ou lus dans les tours Strava)
  const BA = p.blocsAllure || [], BT = p.blocsTemps || [], nb = Math.max(BA.length, BT.length);
  if(nb && (BA.some(Boolean) || BT.some(Boolean))){
    let ck = null; try { ck = typeof slCheck === 'function' ? slCheck(s, state) : null; } catch(e) { diagSilent(e, 'piste-screens:slCheck'); }
    h += '<div class="ps-box"><div class="ps-bh"><h3>Tes blocs</h3><span>' + nb + ' bloc' + (nb > 1 ? 's' : '') + (p.blocsAuto || p._blocsAuto ? ' · tours Strava' : '') + '</span></div>'
      + (ck ? '<p class="ps-note" style="margin:0 0 8px;"><b>' + (ck.verdict === 'ok' ? '✓ ' : ck.verdict === 'partial' ? '◐ ' : '✗ ') + ck.label + '</b> · ' + _psE(ck.line) + '</p>' : '') + '<div class="ps-bl">';
    for(let i = 0; i < nb; i++) h += '<div><small>' + (i + 1) + '</small>' + (BT[i] ? '<b>' + _psE(String(BT[i])) + '</b>' : '') + (BA[i] ? '<span>' + _psE(String(BA[i]).replace(':', '\'')) + ' /km</span>' : '') + '</div>';
    h += '</div></div>';
  }
  const r = p.rpe || 0, col = function(n){ return n <= 4 ? 'g' : n <= 6 ? 'b' : n <= 8 ? 'a' : 'r'; };
  h += '<div class="ps-box"><div class="ps-bh"><h3>Ton ressenti</h3><span class="ps-rv ' + (r ? col(r) : '') + '">' + (r ? r + '/10 · ' + PS_RPE[r] : 'pas encore noté') + '</span></div>'
    + '<div class="ps-rpe" role="group" aria-label="Effort ressenti de 1 à 10">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function(n){
      return '<button type="button" class="' + (n === r ? 'on ' + col(n) : '') + '" aria-pressed="' + (n === r) + '"' + (ro ? ' disabled' : ' onclick="psSetRpe(\'' + key + '\',' + n + ')"') + '>' + n + '</button>'; }).join('') + '</div></div>';
  if(typeof coachAI === 'function' && coachAI()) h += '<button type="button" class="ps-coach" onclick="psSessClose();showScreen(\'coach\')"><span aria-hidden="true">💬</span><span><b>Analyse du Coach</b><small>Dans le fil du Coach, avec ton ressenti</small></span></button>';
  if(!ro && typeof openValidationModalExtra === 'function') h += '<button type="button" class="ps-b wide" onclick="psSessClose();openValidationModalExtra(' + s.w + ',' + s.ei + ')">Modifier la séance</button>';
  ov.innerHTML = '<div class="ps-in">' + h + '</div>';
}
function psSessClose(){ const o = document.getElementById('ps-sess'); if(o) o.remove(); }
function psSetRpe(key, n){
  if(typeof _prepView !== 'undefined' && _prepView && !_prepView.next) return;
  const perf = _psJ(state[key + '_perf']) || {};
  perf.rpe = perf.rpe === n ? null : n; if(perf.rpe == null) delete perf.rpe;
  state[key + '_perf'] = JSON.stringify(perf); save();
  if(typeof sessionChanged === 'function') sessionChanged();
  _psSessRender(key);
}
