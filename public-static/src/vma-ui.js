// ─── « Ma VMA » (à la demande, groupe vma) : dernier test demi-Cooper, allures en % de VMA, conseils, saisie d'un test fait ailleurs ───
function openVma(){
  const old = document.getElementById('vma-ov'); if(old) old.remove();
  const today = prTodayIso(), T = vmaTests(state, today), t = T[0], esc = function(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const fit = typeof prFitness === 'function' ? prFitness(state) : {}, tg = vmaTarget(fit && fit.vdot);
  const next = prSessions(state).filter(function(s){ return !s.done && !s.skip && vmaIsTest(s) && s.date >= today; }).sort(function(a, b){ return a.date.localeCompare(b.date); })[0];
  const D = function(d){ return prFmtDate(d, { weekday: 'long', day: 'numeric', month: 'short' }); };
  let h = '';
  if(next) h += '<div class="vm-card vm-next"><p class="vm-eb">Ton prochain test</p><b>' + esc(D(next.date)) + (next.x && next.x.sched_time ? ' · ' + esc(next.x.sched_time) : '') + '</b>'
    + (tg ? '<p class="vm-big">~' + vmaM(tg) + '<small> à viser · ' + prPace(360000 / tg) + '/km</small></p><p class="vm-s">D\'après ton niveau actuel. Fais mieux si tu te sens bien.</p>' : '') + '</div>';
  if(t){
    const prev = T[1], d = prev ? t.m - prev.m : null, V = t.vdot - VMA_ENDUR;
    h += '<div class="vm-card"><p class="vm-eb">Dernier test · ' + esc(D(t.date)) + '</p><p class="vm-big">' + vmaKmh(t.vma) + '<small> · ' + vmaM(t.m) + ' en 6 min</small></p>'
      + '<p class="vm-s">VMA à ' + prPace(3600 / t.vma) + '/km' + (prev ? ' · ' + (d >= 0 ? '+' : '−') + Math.abs(d) + ' m vs ' + esc(prFmtDate(prev.date, { day: 'numeric', month: 'short' })) : '') + (t.hr ? ' · FC fin ' + t.hr : '') + '</p>'
      + '<div class="vm-eq"><span>10 km<b>' + prTime(raceTimeFromVdot(V, 10000)) + '</b></span><span>Semi<b>' + prTime(raceTimeFromVdot(V, 21097.5)) + '</b></span><span>Niveau<b>' + String(Math.round(V * 10) / 10).replace('.', ',') + '</b></span></div>'
      + '<p class="vm-s">Temps possibles si l\'endurance suit (6 min ramenées à l\'endurance, −1,5 point).</p></div>'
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
    + '.vm-tips summary{font-size:14px;font-weight:800;cursor:pointer;}.vm-tips ul{margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.5;color:#334155;}'
    + '.vm-in{display:grid;grid-template-columns:1.3fr 1fr .8fr;gap:6px;}.vm-in input{min-width:0;box-sizing:border-box;border:1px solid #D6DFEC;border-radius:10px;padding:9px;font:inherit;font-size:14px;background:#fff;}'
    + '.vm-b{border:1px solid #D3DFF5;background:#EEF3FC;color:#1B4FD8;border-radius:12px;padding:10px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;}.vm-b.pri{background:#1B4FD8;color:#fff;border-color:#1B4FD8;}'
    + '.vm-l{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:4px;}.vm-l li{display:flex;justify-content:space-between;align-items:center;font-size:13px;}.vm-l small{font-size:10.5px;color:#64748B;background:#F1F5F9;border-radius:6px;padding:1px 5px;}.vm-l button{border:0;background:none;font-size:18px;color:#94A3B8;cursor:pointer;}';
  document.head.appendChild(s);
}
