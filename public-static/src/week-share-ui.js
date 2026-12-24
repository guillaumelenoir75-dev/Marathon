// Images à partager — dessin, fenêtres, partage (à la demande : groupe « share », points d'entrée dans config.js) — sortis de
// week-share.js ; les données (weekShareData, sessionShareData, wsPickWeek…) restent dans week-share.js.
function wsDraw(D){
  const c = document.createElement('canvas'); c.width = WS_W; c.height = WS_H;
  const g = c.getContext('2d'), F = 'system-ui, -apple-system, "SF Pro Display", "Segoe UI", Roboto, sans-serif';
  const P = D.mode === 'plan', A1 = P ? '#FBBF24' : '#34D399', A2 = P ? '#F472B6' : '#818CF8', M = 72;
  const sp = function(px){ try { g.letterSpacing = px + 'px'; } catch(e) {} };
  const txt = function(t, x, y, size, col, w, align, ls){ sp(ls || 0); g.font = (w || 600) + ' ' + size + 'px ' + F; g.fillStyle = col; g.textAlign = align || 'left'; g.fillText(t, x, y); sp(0); };
  const fit = function(t, size, w, max){ t = String(t || ''); g.font = w + ' ' + size + 'px ' + F; while(g.measureText(t).width > max && t.length > 4) t = t.slice(0, -2) + '…'; return t; };
  const width = function(t, size, w, ls){ sp(ls || 0); g.font = w + ' ' + size + 'px ' + F; const v = g.measureText(t).width; sp(0); return v; };
  const grad = function(x0, y0, x1, y1){ const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, A1); q.addColorStop(1, A2); return q; };
  const fmtD = function(d){ return d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''; };
  const col = function(t){ return WS_TYPE_COL[t] || '#CBD5E1'; };
  const alpha = function(hex, a){ const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
  // ── fond : dégradé nuit, halos du mode, lignes de niveau (comme une carte de parcours)
  const bg = g.createLinearGradient(0, 0, WS_W * 0.35, WS_H); bg.addColorStop(0, '#070D24'); bg.addColorStop(0.5, '#121A44'); bg.addColorStop(1, '#1D1240'); g.fillStyle = bg; g.fillRect(0, 0, WS_W, WS_H);
  const halo = function(x, y, r, hex, a){ const h = g.createRadialGradient(x, y, 10, x, y, r); h.addColorStop(0, alpha(hex, a)); h.addColorStop(1, alpha(hex, 0)); g.fillStyle = h; g.fillRect(0, 0, WS_W, WS_H); };
  halo(980, 260, 700, A2, 0.30); halo(60, 1500, 760, A1, 0.18); halo(1000, 1850, 520, A2, 0.12);
  const seed = (D.w || 1) * 1.7 + (P ? 3.1 : 0);
  g.lineWidth = 2;
  for(let i = 0; i < 22; i++){
    const y0 = -60 + i * 92, ph = seed + i * 0.83, amp = 26 + (i % 5) * 9;
    g.strokeStyle = 'rgba(255,255,255,' + (i % 4 === 0 ? 0.075 : 0.04) + ')'; g.beginPath();
    for(let x = -20; x <= WS_W + 20; x += 18){ const y = y0 + amp * Math.sin(x / 210 + ph) + 18 * Math.sin(x / 83 + ph * 1.9) + 10 * Math.sin(x / 41 + i); if(x === -20) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
  // ── en-tête : pastilles semaine + mode
  const pill = function(t, x, y, fill, stroke, color, align){ const w = width(t, 26, 800, 3) + 44; const x0 = align === 'right' ? x - w : x;
    g.fillStyle = fill; _wsRound(g, x0, y, w, 54, 27); g.fill(); if(stroke){ g.strokeStyle = stroke; g.lineWidth = 2; _wsRound(g, x0 + 1, y + 1, w - 2, 52, 26); g.stroke(); }
    txt(t, x0 + w / 2, y + 37, 26, color, 800, 'center', 3); return w; };
  pill(('Semaine ' + D.w + (D.total ? ' / ' + D.total : '')).toUpperCase(), M, 120, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.18)', '#E2E8F0');
  const full = D.nDone >= D.nPlan && D.nPlan;
  pill(P ? (D.now ? 'CETTE SEMAINE' : 'À VENIR') : full ? '✓ BOUCLÉE' : D.now ? 'EN COURS' : '✓ RÉALISÉE', WS_W - M, 120, grad(WS_W - 360, 0, WS_W - M, 0), null, '#0B1020', 'right');
  if(D.prep) txt(fit(D.prep.toUpperCase(), 26, 700, 936), M, 252, 26, 'rgba(255,255,255,0.55)', 700, 'left', 4);
  const title = P ? 'Au programme' : D.nDone >= D.nPlan && D.nPlan ? 'Semaine bouclée' : 'Ma semaine';
  txt(title, M, 330, 68, '#FFFFFF', 900);
  txt([D.who, fmtD(D.from) + ' – ' + fmtD(D.to), D.kind].filter(Boolean).join('  ·  '), M + 2, 386, 32, 'rgba(255,255,255,0.72)', 600);
  // ── héros : km en dégradé + anneau
  const big = _wsKm(P ? D.kmPlan : D.kmDone), bigW = Math.min(560, width(big, 220, 900));
  g.save(); g.font = '900 220px ' + F; g.textAlign = 'left'; g.fillStyle = grad(M, 450, M + bigW, 650); g.shadowColor = alpha(A2, 0.45); g.shadowBlur = 40; g.fillText(big, M - 4, 640); g.restore();
  txt('km', M + bigW + 14, 640, 64, 'rgba(255,255,255,0.9)', 800);
  txt(P ? 'prévus cette semaine' : 'sur ' + _wsKm(D.kmPlan) + ' km prévus', M + 2, 700, 34, 'rgba(255,255,255,0.75)', 600);
  const cx = 846, cy = 560, R = 122;
  g.lineCap = 'round'; g.lineWidth = 26; g.strokeStyle = 'rgba(255,255,255,0.09)'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  if(!P){
    const pct = Math.max(0, Math.min(1, D.pct || 0));
    if(pct > 0){ g.save(); g.strokeStyle = grad(cx - R, cy - R, cx + R, cy + R); g.shadowColor = alpha(A1, 0.6); g.shadowBlur = 24; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, pct)); g.stroke(); g.restore(); }
    txt(Math.round((D.pct || 0) * 100) + '%', cx, cy + 14, 60, '#FFFFFF', 900, 'center');
    txt(D.nDone + '/' + D.nPlan + ' séances', cx, cy + 56, 24, 'rgba(255,255,255,0.65)', 700, 'center');
  } else {
    const tot = D.sessions.reduce(function(a, s){ return a + (s.km || 0); }, 0) || 1; let a0 = -Math.PI / 2;
    D.sessions.forEach(function(s){ const da = Math.PI * 2 * (s.km || 0) / tot; g.strokeStyle = col(s.type); g.lineCap = 'butt'; g.beginPath(); g.arc(cx, cy, R, a0 + 0.05, a0 + da - 0.05); g.stroke(); a0 += da; });
    g.lineCap = 'round';
    txt(String(D.nPlan), cx, cy + 18, 72, '#FFFFFF', 900, 'center');
    txt(D.nPlan > 1 ? 'séances' : 'séance', cx, cy + 58, 24, 'rgba(255,255,255,0.65)', 700, 'center');
  }
  g.lineCap = 'butt';
  // ── jours : barres aux couleurs des séances (faite = pleine, prévue = pointillés)
  txt('PAR JOUR', M, 800, 24, 'rgba(255,255,255,0.5)', 800, 'left', 4);
  const base = 1080, maxH = 210, colW = (WS_W - 2 * M) / 7, mx = Math.max.apply(null, D.days.map(function(d){ return Math.max(d.km || 0, d.plan || 0); }).concat([1]));
  D.days.forEach(function(d, i){
    const w = 66, x = M + i * colW + (colW - w) / 2, tc = col(d.type);
    g.fillStyle = 'rgba(255,255,255,0.05)'; _wsRound(g, x, base - maxH, w, maxH, 33); g.fill();
    const showDone = !P && d.km > 0, showPlan = (P ? d.km > 0 : !d.km && d.plan > 0);
    if(showDone){ const h = Math.max(40, d.km / mx * maxH), q = g.createLinearGradient(0, base - h, 0, base); q.addColorStop(0, tc); q.addColorStop(1, alpha(tc, 0.55));
      g.save(); g.shadowColor = alpha(tc, 0.55); g.shadowBlur = 22; g.fillStyle = q; _wsRound(g, x, base - h, w, h, 33); g.fill(); g.restore();
      txt(_wsKm(d.km), x + w / 2, base - h - 16, 30, '#FFFFFF', 800, 'center'); }
    if(showPlan){ const v = P ? d.km : d.plan, h = Math.max(40, v / mx * maxH);
      g.fillStyle = alpha(tc, 0.16); _wsRound(g, x, base - h, w, h, 33); g.fill();
      g.strokeStyle = tc; g.lineWidth = 4; g.setLineDash([12, 9]); _wsRound(g, x + 2, base - h + 2, w - 4, h - 4, 31); g.stroke(); g.setLineDash([]);
      txt(_wsKm(v), x + w / 2, base - h - 16, 30, P ? '#FFFFFF' : 'rgba(255,255,255,0.5)', 800, 'center'); }
    txt(d.l, x + w / 2, base + 50, 30, d.today ? '#FFFFFF' : 'rgba(255,255,255,0.55)', 800, 'center');
    if(d.today){ g.fillStyle = A1; g.beginPath(); g.arc(x + w / 2, base + 70, 5, 0, Math.PI * 2); g.fill(); }
  });
  // ── séances en cartes (4 au plus), séance phare marquée
  const list = D.sessions.slice(0, 4); let y = 1196 + (4 - list.length) * 40;
  list.forEach(function(s){
    const h = 94, tc = col(s.type), on = P || s.done || !!(D.today && s.date && s.date >= D.today);
    g.fillStyle = s.star ? alpha(A2, 0.14) : 'rgba(255,255,255,0.06)'; _wsRound(g, M, y, WS_W - 2 * M, h, 26); g.fill();
    if(s.star){ g.strokeStyle = alpha(A2, 0.7); g.lineWidth = 2.5; _wsRound(g, M + 1, y + 1, WS_W - 2 * M - 2, h - 2, 25); g.stroke(); }
    g.fillStyle = on ? tc : alpha(tc, 0.35); _wsRound(g, M + 16, y + 20, 8, h - 40, 4); g.fill();
    const chip = WS_TYPE_NAME[s.type] || 'Run', cw = width(chip, 22, 800, 1) + 26;
    g.fillStyle = alpha(tc, on ? 0.22 : 0.1); _wsRound(g, M + 44, y + 16, cw, 34, 17); g.fill(); txt(chip, M + 44 + cw / 2, y + 40, 22, on ? tc : alpha(tc, 0.6), 800, 'center', 1);
    const kmT = _wsKm(s.km) + ' km', kmW = width(kmT, 40, 900);
    txt((s.star ? '★ ' : '') + fit(s.title, 34, 800, WS_W - 2 * M - 44 - cw - 30 - kmW - 40), M + 44 + cw + 16, y + 44, 34, on ? '#FFFFFF' : 'rgba(255,255,255,0.45)', 800);
    const meta = P ? [s.when, s.pace].filter(Boolean).join('  ·  ') : s.done ? ['✓ ' + (s.when || ''), s.sec ? _wsDur(s.sec, true) : '', s.pace ? s.pace + ' /km' : ''].filter(Boolean).join('  ·  ') : (s.when ? s.when + '  ·  ' : '') + (D.today && s.date && s.date >= D.today ? 'à venir' : 'non faite');
    txt(fit(meta, 26, 600, WS_W - 2 * M - 44 - kmW - 60), M + 44, y + 80, 26, on ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.38)', 600);
    txt(kmT, WS_W - M - 26, y + 60, 40, on ? '#FFFFFF' : 'rgba(255,255,255,0.4)', 900, 'right');
    y += h + 14;
  });
  if(D.sessions.length > 4) txt('+ ' + (D.sessions.length - 4) + ' autre' + (D.sessions.length > 5 ? 's' : ''), WS_W / 2, y + 24, 26, 'rgba(255,255,255,0.55)', 700, 'center');
  // ── pastilles
  const chips = [];
  if(P){ if(D.sec) chips.push('⏱ ~' + _wsDur(D.sec)); if(D.longest) chips.push('↗ ' + _wsKm(D.longest) + ' km max'); }
  else { if(D.streak) chips.push('🔥 ' + D.streak + ' d\'affilée'); if(D.form != null) chips.push('💪 forme ' + D.form); if(D.sec) chips.push('⏱ ' + _wsDur(D.sec)); }
  if(chips.length){
    const ws = chips.map(function(t){ return width(t, 26, 700) + 44; }), gap = 14, tot = ws.reduce(function(a, b){ return a + b; }, 0) + gap * (ws.length - 1);
    let x = Math.max(M, (WS_W - tot) / 2); const cy2 = 1648;
    chips.forEach(function(t, i){ g.fillStyle = 'rgba(255,255,255,0.08)'; _wsRound(g, x, cy2, ws[i], 58, 29); g.fill(); txt(t, x + ws[i] / 2, cy2 + 39, 26, 'rgba(255,255,255,0.9)', 700, 'center'); x += ws[i] + gap; });
  }
  // ── course : compte à rebours + avancement de la prépa
  if(D.race){
    const top = 1732, h = 128;
    g.fillStyle = 'rgba(255,255,255,0.07)'; _wsRound(g, M, top, WS_W - 2 * M, h, 32); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2; _wsRound(g, M + 1, top + 1, WS_W - 2 * M - 2, h - 2, 31); g.stroke();
    const jx = D.race.days === 0 ? 'Jour J' : 'J-' + D.race.days, jw = width(jx, 76, 900);
    g.save(); g.font = '900 76px ' + F; g.textAlign = 'left'; g.fillStyle = grad(M + 30, top, M + 30 + jw, top + h); g.fillText(jx, M + 32, top + 90); g.restore();
    const rx = M + 32 + jw + 34, rw = WS_W - M - 32 - rx;
    txt(fit(D.race.name, 32, 800, rw), rx, top + 52, 32, '#FFFFFF', 800);
    txt(fit([D.goal ? 'objectif ' + D.goal : '', D.total ? 'sem. ' + D.w + ' / ' + D.total : ''].filter(Boolean).join('  ·  '), 24, 600, rw), rx, top + 86, 24, 'rgba(255,255,255,0.65)', 600);
    if(D.total){ const n = D.total, gw = 6, sw = (rw - gw * (n - 1)) / n;
      for(let k = 1; k <= n; k++){ g.fillStyle = k < D.w ? alpha(A1, 0.85) : k === D.w ? A2 : 'rgba(255,255,255,0.14)'; _wsRound(g, rx + (k - 1) * (sw + gw), top + 100, sw, 8, 4); g.fill(); } }
  }
  txt((typeof planBrand === 'function' ? planBrand() : 'Plan course').toUpperCase(), WS_W / 2, 1896, 22, 'rgba(255,255,255,0.4)', 800, 'center', 5);
  return c;
}
function _wsRound(g, x, y, w, h, r){ r = Math.min(r, h / 2, w / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// fenêtre : la semaine EN COURS d'abord ; ‹ › pour les semaines précédentes et à venir (w = semaine voulue, sinon en cours)
function openWeekShare(w){
  _wsCss();
  const today = prTodayIso(), L = wsWeekList(today);
  const cur = wsCurrentWeek(today);
  let target = w != null && L.indexOf(+w) >= 0 ? +w : cur;
  if(target == null || !wsDataFor(target, today)){ if(typeof showToast === 'function') showToast('Aucune semaine à partager pour l\'instant', '📸'); return; }
  _wsNav = { list: L, i: L.indexOf(target), cur: cur, today: today };
  _wsSet(wsDataFor(target, today));
  const D = _wsData;
  const old = document.getElementById('ws-share'); if(old) old.remove();
  const mc = document.getElementById('modal-container'), ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'ws-share'; ov.style.zIndex = '740'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.6)');
  const can = _wsCanShare(), ios = _wsIos();
  const nav = '<div class="ws-nav"><button type="button" class="ws-arr" data-d="-1" onclick="wsGo(-1)" aria-label="Semaine précédente">‹</button>'
    + '<div class="ws-lbl" aria-live="polite"><b></b><span></span></div>'
    + '<button type="button" class="ws-arr" data-d="1" onclick="wsGo(1)" aria-label="Semaine suivante">›</button></div>';
  ov.innerHTML = '<div class="modal-box" style="max-height:94vh;"><div class="ws-head">' + nav + '<button class="ws-x" onclick="document.getElementById(\'ws-share\').remove()" aria-label="Fermer">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#0F172A;"><div style="padding:14px 16px 22px;display:flex;flex-direction:column;gap:12px;align-items:center;">'
    + '<img class="ws-img" alt="' + _wsAlt(D) + '" src="' + _wsUrl + '">'
    + '<button type="button" class="ws-today" onclick="wsGoCurrent()" hidden>↩ Semaine en cours</button>'
    + '<div class="ws-btns">' + (can ? '<button class="ws-b main" onclick="wsShare()">Partager</button>' : '') + '<button class="ws-b' + (can ? '' : ' main') + '" onclick="wsDownload()">' + (ios ? 'Enregistrer' : 'Télécharger') + '</button></div>'
    + (ios ? '<p class="ws-n">Ou appui long sur l\'image › « Enregistrer dans Photos »</p>' : '')
    + '<p class="ws-n">Pour ta famille, tes amis ou ton club : l\'image ne contient ni ta position ni tes données de santé détaillées.</p></div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
  _wsNavRender();
}
function _wsAlt(D){ return D.mode === 'plan' ? 'Semaine ' + D.w + (D.now ? ' en cours' : ' à venir') + ' : ' + D.kmPlan + ' km prévus' : 'Récapitulatif de la semaine ' + D.w + ' : ' + D.kmDone + ' km sur ' + D.kmPlan + ' prévus'; }
function _wsSet(D){ _wsData = D; _wsCanvas = wsDraw(D); _wsUrl = _wsCanvas.toDataURL('image/png'); _wsFile = _wsFileOf(_wsUrl); }
// libellé « Semaine 2 · en cours · 2 – 8 nov. », flèches grisées aux bouts, retour à la semaine en cours
function _wsNavRender(){
  const ov = document.getElementById('ws-share'); if(!ov || !_wsNav || !_wsData) return;
  const D = _wsData, w = _wsNav.list[_wsNav.i];
  const fmt = function(d){ return d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '') : ''; };
  const st = w === _wsNav.cur ? 'en cours' : w < _wsNav.cur ? (D.nDone >= D.nPlan && D.nPlan ? 'bouclée' : 'faite') : 'à venir';
  ov.querySelector('.ws-lbl b').textContent = 'Semaine ' + w;
  ov.querySelector('.ws-lbl span').textContent = st + (D.from ? ' · ' + fmt(D.from) + ' – ' + fmt(D.to) : '');
  ov.querySelector('.ws-lbl').className = 'ws-lbl' + (w === _wsNav.cur ? ' cur' : '');
  ov.querySelector('.ws-arr[data-d="-1"]').disabled = _wsNav.i <= 0;
  ov.querySelector('.ws-arr[data-d="1"]').disabled = _wsNav.i >= _wsNav.list.length - 1;
  const b = ov.querySelector('.ws-today'); if(b) b.hidden = w === _wsNav.cur;
  const im = ov.querySelector('.ws-img'); if(im){ im.src = _wsUrl; im.alt = _wsAlt(D); }
}
// semaine précédente (-1) / suivante (+1) : nouvelle image, mêmes boutons
function wsGo(d){
  if(!_wsNav) return;
  let i = _wsNav.i + d;
  while(i >= 0 && i < _wsNav.list.length && !wsDataFor(_wsNav.list[i], _wsNav.today)) i += d;
  if(i < 0 || i >= _wsNav.list.length) return;
  _wsNav.i = i; _wsSet(wsDataFor(_wsNav.list[i], _wsNav.today)); _wsNavRender();
}
function wsGoCurrent(){ if(!_wsNav) return; const i = _wsNav.list.indexOf(_wsNav.cur); if(i < 0) return; _wsNav.i = i; _wsSet(wsDataFor(_wsNav.cur, _wsNav.today)); _wsNavRender(); }
function _wsName(){ return 'semaine-' + (_wsData ? _wsData.w : '') + (_wsData && _wsData.mode === 'plan' && !_wsData.now ? '-a-venir' : '') + '.png'; }
// image → fichier, sans attente (data URL décodée sur place)
function _wsFileOf(url, name){
  try {
    const bin = atob(String(url).split(',')[1] || ''), u = new Uint8Array(bin.length);
    for(let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new File([u], name || _wsName(), { type: 'image/png' });
  } catch(e) { return null; }
}
function _wsIos(){ return typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)); }
function _wsCanShare(){ try { return !!(_wsFile && navigator.share && navigator.canShare && navigator.canShare({ files: [_wsFile] })); } catch(e) { return false; } }
// Partager : appelé directement dans le toucher (iOS refuse un partage lancé après une attente)
function wsShare(){
  if(!_wsFile) return wsDownload();
  if(!_wsCanShare()) return wsDownload();
  navigator.share({ files: [_wsFile], title: 'Ma semaine', text: _wsData.mode === 'plan' ? 'Semaine ' + _wsData.w + (_wsData.now ? '' : ' à venir') + ' : ' + _wsKm(_wsData.kmPlan) + ' km au programme 🏃' : 'Semaine ' + _wsData.w + ' : ' + _wsKm(_wsData.kmDone) + ' km 🏃' })
    .catch(function(e){ if(e && e.name !== 'AbortError' && typeof showToast === 'function') showToast('Partage impossible : appui long sur l\'image pour l\'enregistrer', '📸'); });
}
// Télécharger / Enregistrer : sur iPhone, la feuille de partage (« Enregistrer l'image » → Photos) ; ailleurs, fichier téléchargé
function wsDownload(){
  if(!_wsUrl) return;
  if(_wsIos()){
    if(_wsCanShare()) return wsShare();
    if(typeof showToast === 'function') showToast('Appui long sur l\'image › « Enregistrer dans Photos »', '📸');
    return;
  }
  let href = _wsUrl, rev = null;
  try { if(_wsFile && typeof URL !== 'undefined' && URL.createObjectURL){ href = rev = URL.createObjectURL(_wsFile); } } catch(e) {}
  const a = document.createElement('a'); a.download = _wsName(); a.href = href; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  if(rev) setTimeout(function(){ URL.revokeObjectURL(rev); }, 4000);
}
function ssDraw(D){
  const S = 1080, c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d'), F = 'system-ui, -apple-system, "SF Pro Display", "Segoe UI", Roboto, sans-serif', M = 64;
  const A1 = WS_TYPE_COL[D.type] || '#34D399', A2 = '#818CF8';
  const sp = function(px){ try { g.letterSpacing = px + 'px'; } catch(e) {} };
  const txt = function(t, x, y, size, col, w, align, ls){ sp(ls || 0); g.font = (w || 600) + ' ' + size + 'px ' + F; g.fillStyle = col; g.textAlign = align || 'left'; g.fillText(t, x, y); sp(0); };
  const fit = function(t, size, w, max){ t = String(t || ''); g.font = w + ' ' + size + 'px ' + F; while(g.measureText(t).width > max && t.length > 4) t = t.slice(0, -2) + '…'; return t; };
  const width = function(t, size, w, ls){ sp(ls || 0); g.font = w + ' ' + size + 'px ' + F; const v = g.measureText(t).width; sp(0); return v; };
  const alpha = function(hex, a){ const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
  const grad = function(x0, y0, x1, y1){ const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, A1); q.addColorStop(1, A2); return q; };
  const pace = function(sec){ return Math.floor(sec / 60) + "'" + String(Math.round(sec % 60)).padStart(2, '0'); };
  // fond : nuit, halos, lignes de niveau (comme la carte de la semaine)
  const bg = g.createLinearGradient(0, 0, S * 0.4, S); bg.addColorStop(0, '#070D24'); bg.addColorStop(0.55, '#121A44'); bg.addColorStop(1, '#1D1240'); g.fillStyle = bg; g.fillRect(0, 0, S, S);
  const halo = function(x, y, r, hex, a){ const h = g.createRadialGradient(x, y, 10, x, y, r); h.addColorStop(0, alpha(hex, a)); h.addColorStop(1, alpha(hex, 0)); g.fillStyle = h; g.fillRect(0, 0, S, S); };
  halo(960, 160, 560, A1, 0.26); halo(80, 980, 600, A2, 0.20);
  g.lineWidth = 2; const seed = (D.w || 1) * 2.3 + (D.km || 0);
  for(let i = 0; i < 13; i++){
    const y0 = -40 + i * 90, ph = seed + i * 0.77, amp = 22 + (i % 4) * 8;
    g.strokeStyle = 'rgba(255,255,255,' + (i % 4 === 0 ? 0.07 : 0.035) + ')'; g.beginPath();
    for(let x = -20; x <= S + 20; x += 18){ const y = y0 + amp * Math.sin(x / 200 + ph) + 14 * Math.sin(x / 79 + ph * 1.7); if(x === -20) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
  // en-tête : semaine + type de séance
  const pill = function(t, x, y, fill, stroke, color, align){ const w = width(t, 24, 800, 3) + 40, x0 = align === 'right' ? x - w : x;
    g.fillStyle = fill; _wsRound(g, x0, y, w, 50, 25); g.fill(); if(stroke){ g.strokeStyle = stroke; g.lineWidth = 2; _wsRound(g, x0 + 1, y + 1, w - 2, 48, 24); g.stroke(); }
    txt(t, x0 + w / 2, y + 34, 24, color, 800, 'center', 3); };
  pill(('Semaine ' + D.w + (D.total ? ' / ' + D.total : '')).toUpperCase(), M, 60, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.18)', '#E2E8F0');
  pill('✓ ' + (SS_TYPE_LBL[D.type] || 'SÉANCE'), S - M, 60, grad(S - 380, 0, S - M, 0), null, '#0B1020', 'right');
  if(D.prep) txt(fit(D.prep.toUpperCase(), 24, 700, S - 2 * M), M, 160, 24, 'rgba(255,255,255,0.55)', 700, 'left', 4);
  txt(fit(D.title, 62, 900, S - 2 * M), M, 230, 62, '#FFFFFF', 900);
  const dTxt = D.date ? new Date(D.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  txt(fit([D.who, dTxt].filter(Boolean).join('  ·  '), 30, 600, S - 2 * M), M + 2, 278, 30, 'rgba(255,255,255,0.72)', 600);
  if(D.detail) txt(fit('Consigne : ' + D.detail, 26, 600, S - 2 * M), M + 2, 320, 26, 'rgba(255,255,255,0.5)', 600);
  // héros : km en dégradé ; à droite durée, allure, FC (ou temps officiel d'une course)
  const big = _wsKm(D.km), bigW = Math.min(470, width(big, 190, 900));
  g.save(); g.font = '900 190px ' + F; g.textAlign = 'left'; g.fillStyle = grad(M, 360, M + bigW, 540); g.shadowColor = alpha(A1, 0.45); g.shadowBlur = 36; g.fillText(big, M - 4, 520); g.restore();
  txt('km', M + bigW + 12, 520, 56, 'rgba(255,255,255,0.9)', 800);
  const stats = [];
  if(D.official) stats.push(['TEMPS OFFICIEL', D.official]);
  if(D.dur) stats.push(['DURÉE', _wsDur(D.dur, true)]);
  if(D.pace) stats.push(['ALLURE', D.pace + ' /km']);
  if(D.hr) stats.push(['FC MOY.', D.hr + ' bpm']);
  stats.slice(0, 3).forEach(function(st, i){ const y = 400 + i * 62; txt(st[0], S - M, y - 30, 18, 'rgba(255,255,255,0.5)', 800, 'right', 3); txt(st[1], S - M, y + 4, 36, '#FFFFFF', 800, 'right'); });
  // détail : blocs (fractionné, tempo) ou allure kilomètre par kilomètre
  const top = 600, bot = 820;
  if(D.blocs.length){
    txt('BLOCS', M, top, 22, 'rgba(255,255,255,0.5)', 800, 'left', 4);
    const n = Math.min(D.blocs.length, 8), cols = n > 4 ? 4 : n, rows = Math.ceil(n / cols), gw = 14, bw = (S - 2 * M - gw * (cols - 1)) / cols, bh = rows > 1 ? 86 : 120;
    D.blocs.slice(0, 8).forEach(function(b, i){ const r = Math.floor(i / cols), k = i % cols, x = M + k * (bw + gw), y = top + 22 + r * (bh + 14);
      g.fillStyle = alpha(A1, 0.16); _wsRound(g, x, y, bw, bh, 22); g.fill(); g.strokeStyle = alpha(A1, 0.55); g.lineWidth = 2; _wsRound(g, x + 1, y + 1, bw - 2, bh - 2, 21); g.stroke();
      txt('Bloc ' + (i + 1), x + bw / 2, y + (rows > 1 ? 30 : 40), 20, 'rgba(255,255,255,0.6)', 700, 'center');
      txt(b + ' /km', x + bw / 2, y + (rows > 1 ? 68 : 88), rows > 1 ? 32 : 38, '#FFFFFF', 900, 'center'); });
  } else if(D.splits.length >= 2){
    txt('ALLURE PAR KM', M, top, 22, 'rgba(255,255,255,0.5)', 800, 'left', 4);
    const L = D.splits.slice(0, 30), n = L.length, gw = n > 20 ? 4 : 8, bw = (S - 2 * M - gw * (n - 1)) / n;
    const secs = L.map(function(x){ return x.sec; }), mn = Math.min.apply(null, secs), mx = Math.max.apply(null, secs), base = bot, hMax = n > 20 ? 140 : 170;   // > 20 km : place pour les allures écrites à la verticale
    const best = secs.indexOf(mn);
    L.forEach(function(x, i){ const h = 36 + (mx > mn ? (mx - x.sec) / (mx - mn) : 0.6) * (hMax - 36), xx = M + i * (bw + gw);
      const q = g.createLinearGradient(0, base - h, 0, base); q.addColorStop(0, i === best ? A1 : alpha(A1, 0.85)); q.addColorStop(1, alpha(A2, 0.55));
      g.fillStyle = x.part ? alpha(A1, 0.3) : q; _wsRound(g, xx, base - h, bw, h, Math.min(14, bw / 2)); g.fill();
      // allure de CHAQUE km au-dessus de sa barre : taille adaptée à la largeur, en quinconce si les barres sont très serrées
      const lay = ssSplitLabel(n, bw, gw, i), lab = pace(x.sec), col = i === best ? '#FFFFFF' : 'rgba(255,255,255,0.78)';
      let fs = lay.font; while(fs > 12 && width(lab, fs, 800) > lay.room) fs--;
      if(lay.rotate){ g.save(); g.translate(xx + bw / 2 + fs * 0.36, base - h - 10); g.rotate(-Math.PI / 2); txt(lab, 0, 0, fs, col, 800, 'left'); g.restore(); }   // à la verticale au-dessus de sa barre
      else txt(lab, xx + bw / 2, base - h - 12, fs, col, 800, 'center');
      if(n <= 22 || (i + 1) % 5 === 0) txt(String(x.km || i + 1), xx + bw / 2, base + 30, n <= 15 ? 20 : 17, 'rgba(255,255,255,0.5)', 700, 'center'); });
  } else {
    g.fillStyle = 'rgba(255,255,255,0.06)'; _wsRound(g, M, top - 20, S - 2 * M, 160, 28); g.fill();
    txt(fit(D.detail || D.title, 34, 800, S - 2 * M - 60), S / 2, top + 50, 34, '#FFFFFF', 800, 'center');
    txt(D.kmPlan ? 'prévu ' + _wsKm(D.kmPlan) + ' km · fait ' + _wsKm(D.km) + ' km' : '', S / 2, top + 100, 26, 'rgba(255,255,255,0.6)', 600, 'center');
  }
  // pastilles : météo, cadence, dénivelé (ni donnée WHOOP ni effort ressenti sur l'image)
  const chips = [];
  if(D.temp != null) chips.push('🌡 ' + D.temp + '°');
  if(D.cad) chips.push('👟 cadence ' + D.cad);
  if(D.up != null && D.up >= 20) chips.push('⛰ ' + D.up + ' m D+');
  if(chips.length){
    const L = chips.slice(0, 4), ws = L.map(function(t){ return width(t, 24, 700) + 40; }), gap = 12, tot = ws.reduce(function(a, b){ return a + b; }, 0) + gap * (L.length - 1);
    let x = Math.max(M, (S - tot) / 2); const y = 878;
    L.forEach(function(t, i){ g.fillStyle = 'rgba(255,255,255,0.08)'; _wsRound(g, x, y, ws[i], 54, 27); g.fill(); txt(t, x + ws[i] / 2, y + 36, 24, 'rgba(255,255,255,0.92)', 700, 'center'); x += ws[i] + gap; });
  }
  // pied : course visée (sans l'objectif de temps) + signature
  if(D.race) txt(fit((D.race.days === 0 ? 'Jour J' : 'J-' + D.race.days) + '  ·  ' + D.race.name, 26, 700, S - 2 * M - 260), M, 1010, 26, 'rgba(255,255,255,0.75)', 700);
  txt((typeof planBrand === 'function' ? planBrand() : 'Plan course').toUpperCase(), S - M, 1010, 22, 'rgba(255,255,255,0.42)', 800, 'right', 5);
  return c;
}
// étiquette d'allure d'une barre (image de séance) : chaque km garde son allure. Jusqu'à 20 km : à plat au-dessus de la
// barre (police selon la largeur) ; au-delà : à la verticale au-dessus de la barre (la hauteur de police tient dans la largeur)
function ssSplitLabel(n, bw, gw){
  if(n > 20) return { rotate: true, font: Math.max(14, Math.min(22, Math.floor(bw + gw - 6))), room: 58 };
  const room = bw + gw - 4;
  return { rotate: false, font: Math.max(14, Math.min(24, Math.floor(room / 2.3))), room: room };
}
function _ssName(){ return 'seance-' + (_ssData && _ssData.date ? _ssData.date : '') + '.png'; }
function openSessionShare(key){
  _wsCss();
  const D = sessionShareData(key);
  if(!D){ if(typeof showToast === 'function') showToast('Valide la séance pour créer son image', '📸'); return; }
  _ssData = D; _ssUrl = ssDraw(D).toDataURL('image/png'); _ssFile = _wsFileOf(_ssUrl, _ssName());
  const old = document.getElementById('ss-share'); if(old) old.remove();
  const off = document.getElementById('ss-offer'); if(off) off.remove();
  const can = (function(){ try { return !!(_ssFile && navigator.share && navigator.canShare && navigator.canShare({ files: [_ssFile] })); } catch(e) { return false; } })(), ios = _wsIos();
  const mc = document.getElementById('modal-container'), ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'ss-share'; ov.style.zIndex = '760'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.6)');
  const dTxt = D.date ? new Date(D.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  ov.innerHTML = '<div class="modal-box" style="max-height:94vh;"><div class="ws-head"><div class="ws-lbl" style="align-items:flex-start;"><b>📸 Ta séance en image</b><span>' + prEsc(D.title) + (dTxt ? ' · ' + prEsc(dTxt) : '') + '</span></div>'
    + '<button class="ws-x" onclick="document.getElementById(\'ss-share\').remove()" aria-label="Fermer">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#0F172A;"><div style="padding:14px 16px 22px;display:flex;flex-direction:column;gap:12px;align-items:center;">'
    + '<img class="ss-img" alt="' + prEsc(D.title + ' : ' + _wsKm(D.km) + ' km' + (D.pace ? ' à ' + D.pace + ' /km' : '')) + '" src="' + _ssUrl + '">'
    + '<div class="ws-btns">' + (can ? '<button class="ws-b main" onclick="ssShare()">Partager</button>' : '') + '<button class="ws-b' + (can ? '' : ' main') + '" onclick="ssDownload()">' + (ios ? 'Enregistrer' : 'Télécharger') + '</button></div>'
    + '<p class="ws-n">Format carré, prêt pour Strava' + (ios ? ' · ou appui long sur l\'image › « Enregistrer dans Photos »' : '') + '</p>' + stBoxHtml(D) + '</div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
}
function ssShare(){
  const ok = (function(){ try { return !!(_ssFile && navigator.share && navigator.canShare && navigator.canShare({ files: [_ssFile] })); } catch(e) { return false; } })();
  if(!ok) return ssDownload();
  navigator.share({ files: [_ssFile], title: stravaName(_ssData) || _ssData.title, text: (stravaName(_ssData) || _ssData.title) + ' : ' + _wsKm(_ssData.km) + ' km 🏃' })
    .catch(function(e){ if(e && e.name !== 'AbortError' && typeof showToast === 'function') showToast('Partage impossible : appui long sur l\'image pour l\'enregistrer', '📸'); });
}
function ssDownload(){
  if(!_ssUrl) return;
  if(_wsIos()){
    try { if(_ssFile && navigator.share && navigator.canShare && navigator.canShare({ files: [_ssFile] })) return ssShare(); } catch(e) {}
    if(typeof showToast === 'function') showToast('Appui long sur l\'image › « Enregistrer dans Photos »', '📸');
    return;
  }
  let href = _ssUrl, rev = null;
  try { if(_ssFile && URL.createObjectURL){ href = rev = URL.createObjectURL(_ssFile); } } catch(e) {}
  const a = document.createElement('a'); a.download = _ssName(); a.href = href; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  if(rev) setTimeout(function(){ URL.revokeObjectURL(rev); }, 4000);
}

// ─── Titre et description pour Strava (demandé) : livrés avec l'image de la séance (carte d'analyse du Coach, « Ta séance en image ») ──
// Titre court, sans allure ni km (l'image et Strava les donnent) + place dans la semaine : « Footing · 1/4 », « Footing + vitesse · 2/4 »,
// « Seuil 2 × 8 min · 3/4 », « Sortie longue + allure marathon · 4/4 », nom de la course ; description en 2 lignes : ce que tu as fait
// (blocs réalisés pour une séance de qualité, temps officiel pour une course) et « J-45 Marathon de Paris ».
const ST_PACE = /\d{1,2}['’]\d{2}(?:\s*[—–-]\s*\d{1,2}['’]\d{2})?\s*(?:\/\s*km)?/g;
const ST_SPEED = /lignes? droites?|accélérations?|strides?|sprints?|vitesse|éducatifs?|gammes|départs lancés|foulées bondissantes/i;
const _svTxt = function(t){ return String(t || '').replace(/^[^\p{L}\p{N}]+/u, '').replace(ST_PACE, '').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').replace(/\s*[·,:]\s*$/, '').trim(); };
// famille de la séance (pour l'objectif et un titre construit)
function stFamily(D){
  const all = (D.raw || '') + ' ' + (D.title || '') + ' ' + (D.detail || ''), t = (D.raw || D.title || '').toLowerCase();
  if(D.type === 'race') return 'race';
  if(/demi-cooper|test vma/i.test(all)) return 'test';
  if(D.type === 'ef'){ if(/récup/i.test(all)) return 'rec'; if(ST_SPEED.test(all) && !/sans (lignes|accél|intensité)/i.test(all)) return 'efv'; return /progressi/i.test(all) ? 'prog' : 'ef'; }
  if(D.type === 'long') return /allure marathon|\bAM\b/i.test(D.detail || '') ? 'longam' : 'long';
  if(/allure marathon|\bAM\b/i.test(t)) return 'am';
  if(/semi/i.test(t)) return 'semi';
  if(/10 ?km/i.test(t)) return 'k10';
  if(/fartlek/i.test(t)) return 'fartlek';
  if(/côte/i.test(t)) return 'cotes';
  if(/seuil/i.test(t)) return 'seuil';
  if(/tempo/i.test(t)) return 'tempo';
  if(/vitesse|200 ?m|300 ?m/i.test(t)) return 'vitesse';
  if(/vma|fraction|30\/30|45\/15|pyramide|michigan|1 ?000|400 ?m/i.test(t)) return 'vma';
  return D.type === 'tempo' ? 'tempo' : 'vma';
}
// titre : nom court de la séance (sans km : Strava les affiche) + sa place dans la semaine « · 2/4 » (pas pour une course)
function stravaName(D){
  if(!D) return '';
  const f = stFamily(D), raw = _svTxt(D.raw || D.title), pos = D.pos && D.pos.m > 1 && f !== 'race' ? ' · ' + D.pos.n + '/' + D.pos.m : '';
  return _stravaBase(D, f, raw) + pos;
}
function _stravaBase(D, f, raw){
  if(f === 'race') return raw || 'Course';
  if(f === 'test') return 'Test VMA · demi-Cooper';
  if(f === 'efv') return 'Footing + vitesse';
  if(f === 'ef') return 'Footing';
  if(f === 'rec') return 'Footing récup';
  if(f === 'prog') return 'Footing progressif';
  if(f === 'longam') return 'Sortie longue + allure marathon';
  if(f === 'long') return 'Sortie longue';
  // séances de qualité : le titre de la séance s'il dit déjà la structure (« Seuil 2 × 8 min »), sinon famille + structure de la consigne
  const rep = /(\d+)\s*[×x]\s*(\d[\d\s]*(?:[.,]\d+)?)\s*(min|km|m|s|”|")?/i, has = rep.exec(raw);
  if(has) return raw.replace(/(\d)\s*x\s*(\d)/gi, '$1 × $2');
  const name = { seuil: 'Seuil', tempo: 'Tempo', vma: 'VMA', fartlek: 'Fartlek', am: 'Allure marathon', semi: 'Allure semi', k10: 'Allure 10 km', cotes: 'Côtes', vitesse: 'Vitesse' }[f] || raw;
  const r = rep.exec(_svTxt(D.detail)), cont = /(\d+)\s*min\b/.exec(_svTxt(D.detail));
  return name + (r ? ' ' + r[1] + ' × ' + r[2].trim() + (r[3] ? ' ' + r[3] : '') : cont && (f === 'tempo' || f === 'seuil') ? ' ' + cont[1] + ' min' : '');
}
// consigne sans allure : « à 4'08 — 4'13 /km », « (3'28 — 3'36) » retirés, « (allure marathon) » → « à allure marathon »
function _svClean(det){
  return (' ' + String(det || '') + ' ').replace(/\(\s*\d{1,2}['’]\d{2}[^)]*\)/g, '').replace(/\s*(?:à|a)\s*\d{1,2}['’]\d{2}(?:\s*[—–-]\s*\d{1,2}['’]\d{2})?\s*\/?\s*km/gi, '').replace(ST_PACE, '')
    .replace(/\s*\((?:ton )?rythme du semi\)/gi, ' à allure semi').replace(/\s*\(allure ([^)]+)\)/gi, ' à allure $1').replace(/\s*\(VMA\)/gi, ' à VMA').replace(/\s*\(\s*\)/g, '').replace(/\s+/g, ' ').trim();
}
// ce que tu as fait, en une ligne et sans allure de consigne : « 2 × 8 min au seuil, récup 2 min », « 22 km en endurance puis 8 km à
// allure marathon », « Endurance fondamentale + 5 lignes droites »
function _svStructure(D, f){
  let parts = _svClean(D.detail).split('·').map(function(x){ return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  if(f === 'ef' || f === 'efv' || f === 'prog'){
    const extra = f === 'efv' ? parts.filter(function(x){ return ST_SPEED.test(x) && !/^sans\b/i.test(x); }).map(function(x){ return x.replace(/\s+à la fin\b.*$/i, '').replace(/\s+en fin de .*$/i, ''); }).slice(0, 1) : [];
    return 'Endurance fondamentale' + (f === 'prog' ? ', fin plus rapide' : '') + (extra.length ? ' + ' + extra[0] : '');
  }
  if(f === 'rec') return 'Récupération active, très facile';
  if(f === 'test') return '6 min à fond';
  if(f === 'long' || f === 'longam'){
    const main = parts.filter(function(x){ return /\d\s*km/i.test(x); })[0];
    return f === 'longam' && main ? main.replace(/(\d+(?:[.,]\d)?)\s*km EF\b/gi, '$1 km en endurance') : 'Endurance fondamentale';
  }
  // qualité : le cœur de la séance et sa récupération, sans l'échauffement ni le retour au calme
  const core = parts.filter(function(x){ return !/^\d+(?:[.,]\d)?\s*km\s*EF$/i.test(x); });
  const work = core.filter(function(x){ return /\d\s*[×x]\s*\d|\d\s*min|\d\s*km|\d\s*m\b/i.test(x) && !/^récup/i.test(x); })[0] || core[0] || '';
  const rec = core.filter(function(x){ return /^récup/i.test(x); })[0];
  let w = work.replace(/(\d)\s*x\s*(\d)/gi, '$1 × $2');
  if(f === 'seuil' && /^\d+\s*×/.test(w) && !/seuil/i.test(w)) w += ' au seuil';
  return w + (rec ? ', ' + rec : '');
}
// un smiley pour une séance facile, deux pour une séance intense (fractionné, seuil, allure course…), en fin de 1re ligne seulement
const ST_EMO = { ef: '💚', efv: '⚡', rec: '🧘', prog: '📈', long: '🏃', longam: '🏃🎯', seuil: '🔥⚡', tempo: '🔥⚡', vma: '⚡🚀', fartlek: '⚡🚀', vitesse: '⚡🚀',
  am: '🎯⚡', semi: '🎯⚡', k10: '🎯⚡', cotes: '⛰️💪', test: '⏱️🚀', race: '🏁🔥' };
// description : ce que tu as fait (+ blocs réalisés pour une séance de qualité, temps officiel pour une course), puis « J-45 Marathon de Paris »
// séance de qualité, 1re ligne : le cœur de la séance à l'allure visée (milieu de la fourchette de la consigne) et sa récup :
// « 8 × 1 min à 3'32 • récup 1 min trot », « 2 × 4 km à 4'30 (allure marathon) • récup 1 km EF »
const ST_QUAL = ['seuil', 'tempo', 'vma', 'fartlek', 'vitesse', 'am', 'semi', 'k10', 'cotes'];
function _svQualLine(D, f){
  const parts = String(D.detail || '').split('·').map(function(x){ return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean)
    .filter(function(x){ return !/^\d+(?:[.,]\d)?\s*km\s*EF$/i.test(x); });   // échauffement et retour au calme
  const work = parts.filter(function(x){ return /\d\s*[×x]\s*\d|\d\s*min|\d\s*km|\d\s*m\b/i.test(x) && !/^récup/i.test(x); })[0];
  const rec = parts.filter(function(x){ return /^récup/i.test(x); })[0];
  if(!work) return _svStructure(D, f);
  const m = /\s*(?:à|a)?\s*(\d{1,2})['’:](\d{2})(?:\s*[—–-]\s*(\d{1,2})['’:](\d{2}))?\s*(?:\/\s*km)?/.exec(work);
  let w;
  if(m){
    const a = +m[1] * 60 + +m[2], b = m[3] ? +m[3] * 60 + +m[4] : a, mid = Math.round((a + b) / 2);
    w = (work.slice(0, m.index) + ' à ' + Math.floor(mid / 60) + "'" + String(mid % 60).padStart(2, '0') + work.slice(m.index + m[0].length)).replace(/\s+/g, ' ');
  } else w = _svClean(work) + (f === 'seuil' && !/seuil/i.test(work) ? ' au seuil' : '');
  w = w.replace(/(\d)\s*x\s*(\d)/gi, '$1 × $2').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim();
  return w + (rec ? ' • ' + _svClean(rec) : '');
}
// description : ce que tu as fait, puis « J-45 Marathon de Paris » ; séance de qualité : allure visée, blocs réalisés un par ligne
function stravaDesc(D){
  if(!D) return '';
  const f = stFamily(D), emo = ST_EMO[f] ? ' ' + ST_EMO[f] : '';
  const tail = [D.cmp && D.cmp.v === 'up' && D.cmp.strava ? D.cmp.strava : '', D.race && D.race.days > 0 ? 'J-' + D.race.days + (D.race.name ? ' ' + D.race.name : '') : ''].filter(Boolean);
  if(ST_QUAL.indexOf(f) >= 0){
    const head = _svQualLine(D, f), out = [head.charAt(0).toUpperCase() + head.slice(1) + emo];
    const bl = (D.blocs || []).map(function(b){ return String(b).replace(/^(\d{1,2})[:’](\d{2})$/, "$1'$2"); }).filter(Boolean);
    if(bl.length) out.push('', 'Blocs' + emo + ' :', bl.join('\n'));
    if(tail.length) out.push('', tail.join('\n'));
    return out.join('\n');
  }
  const L = [];
  if(f === 'race'){ if(D.official) L.push('Temps officiel ' + D.official + ' ' + ST_EMO.race); }
  else { const l = _svStructure(D, f); if(l) L.push(l.charAt(0).toUpperCase() + l.slice(1) + emo); }
  return L.concat(tail).join('\n');
}
let _svLast = null;
function _svCss(){
  if(typeof document === 'undefined' || document.getElementById('sv-css')) return;
  const s = document.createElement('style'); s.id = 'sv-css';
  s.textContent = '.sv-box{width:100%;max-width:340px;margin:6px auto 2px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;text-align:left;}'
    + '.sv-h{display:flex;align-items:center;justify-content:space-between;gap:8px;}.sv-l{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#FC4C02;}'
    + '.sv-c{border:1px solid #FDBA74;background:#FFF7ED;color:#C2410C;border-radius:999px;padding:4px 10px;font:inherit;font-size:12px;font-weight:800;cursor:pointer;}'
    + '.sv-t{margin:0 0 4px;font-size:16px;font-weight:800;color:#0F172A;line-height:1.3;}.sv-d{margin:0;font-size:13px;color:#334155;line-height:1.45;white-space:pre-line;}';
  document.head.appendChild(s);
}
// le bloc « Pour Strava » : titre + description, chacun à copier d'un toucher
function stBoxHtml(D){
  try {
    if(D.cmp === undefined){ try { D.cmp = D.key && typeof cmpSession === 'function' ? cmpSession(state, D.key) : null; } catch(e) { D.cmp = null; diagSilent(e, 'week-share-ui:cmp'); } }
    const t = stravaName(D), d = stravaDesc(D); if(!t) return '';
    _svCss(); _svLast = { t: t, d: d };
    const E = function(x){ return String(x).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    return '<div class="sv-box" data-k="' + E(D.key || '') + '"><div class="sv-h"><span class="sv-l">Titre Strava</span><button type="button" class="sv-c" onclick="stCopy(\'t\', this)">Copier</button></div><p class="sv-t">' + E(t) + '</p>'
      + (d ? '<div class="sv-h"><span class="sv-l">Description</span><button type="button" class="sv-c" onclick="stCopy(\'d\', this)">Copier</button></div><p class="sv-d">' + E(d) + '</p>' : '') + '</div>';
  } catch(e) { diagSilent(e, 'week-share-ui:stBoxHtml'); return ''; }
}
function stCopy(k, btn){
  const box = btn && btn.closest ? btn.closest('.sv-box') : null;
  const txt = box ? (k === 't' ? box.querySelector('.sv-t') : box.querySelector('.sv-d')) : null, v = txt ? txt.textContent : (_svLast ? _svLast[k] : '');
  if(!v) return;
  const done = function(){ if(btn){ btn.textContent = '✓ Copié'; setTimeout(function(){ btn.textContent = 'Copier'; }, 1800); } if(typeof showToast === 'function') showToast((k === 't' ? 'Titre' : 'Description') + ' copié · colle-le dans Strava', '📋'); };
  try { if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(v).then(done, function(){ _svCopyOld(v) && done(); }); return; } } catch(e) {}
  if(_svCopyOld(v)) done();
}
function _svCopyOld(v){ try { const a = document.createElement('textarea'); a.value = v; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch(e) { return false; } }

// ─── « Face à tes séances » (demandé) : la séance validée comparée aux précédentes, au moment du débrief ──────────
// Footings et sorties longues : LE CŒUR D'ABORD — FC ramenée à l'allure du jour (ta propre pente allure / FC), comparée à tes
// sorties du même type d'il y a 3 à 12 semaines (sinon toutes celles des 3 derniers mois) : à allure égale, une FC qui baisse
// = progrès, jamais « stagne » ; allure sur plat et au frais (prEqPace) ; longue : dérive cardiaque. Qualité : même séance
// (« 2 × 8 min », slShape) — allure et FC des blocs, effort ressenti. Course : records de la distance.
// cmpSession(st, key, today) → {k, v up / flat / down / null, head, lines, spark, n, first, strava, why} ; cmpHtml (carte),
// cmpCoach (pour l'analyse du Coach). Rien sans 2 séances comparables ; écart trop faible = stable.
const _cmpMed = function(a){ if(!a.length) return null; const b = a.slice().sort(function(x, y){ return x - y; }), m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const _cmpP = function(v){ return typeof prPace === 'function' ? prPace(v) : String(v); };
const _cmpSg = function(v, u){ v = Math.round(v); return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v) + (u || ''); };
function _cmpDrift(perf){
  const sp = ((perf && perf.strava && perf.strava.splits) || []).filter(function(p){ return p.allure && p.fc && p.distanceKm >= 0.9; });
  if(sp.length < 6) return null;
  const body = sp.slice(1), h = Math.floor(body.length / 2);
  const eff = function(arr){ const v = arr.map(function(p){ const s = +p.gap >= 120 && +p.gap <= 900 ? +p.gap : prPaceSec(p.allure); return s ? (1000 / s) / p.fc : null; }).filter(Boolean); return v.length ? v.reduce(function(a, b){ return a + b; }, 0) / v.length : null; };
  const e1 = eff(body.slice(0, h)), e2 = eff(body.slice(h)); return e1 && e2 ? (e1 - e2) / e1 * 100 : null;
}
// ce qui peut expliquer une séance moins bonne : chaleur, nuit courte, alcool, séance dure la veille
function _cmpWhy(st, s, all){
  const w = [], t = s.perf && s.perf.meteo && s.perf.meteo.temperature;
  if(t != null && t >= 20) w.push(Math.round(t) + '°');
  try { const n = (typeof bsSleepNights === 'function' ? bsSleepNights(null) : []).filter(function(x){ return x.date === s.date; })[0]; if(n && n.d < 420) w.push('nuit de ' + Math.floor(n.d / 60) + 'h' + String(n.d % 60).padStart(2, '0')); } catch(e) {}
  try { const a = typeof alcDose === 'function' ? alcDose(s.date) : null; if(a >= 3) w.push('alcool la veille'); } catch(e) {}
  const prev = prAddDays(s.date, -1); if(all.some(function(x){ return x.date === prev && (x.type === 'tempo' || x.type === 'frac' || x.type === 'race' || (x.type === 'long' && +x.km >= 18)); })) w.push('séance dure la veille');
  return w;
}
function cmpSession(st, key, today){
  st = st || state; today = today || prTodayIso();
  const all = typeof prAllDone === 'function' ? prAllDone(today) : [];
  // la même clé (extra_w12_s0) existe aussi dans les prépas archivées : la séance de la prépa en cours d'abord
  const s = all.filter(function(x){ return x.key === key && x.cur; })[0] || all.filter(function(x){ return x.key === key; })[0];
  if(!s || !s.perf) return null;
  if(s.type === 'ef' || s.type === 'long') return _cmpEasy(st, s, all);
  if(s.type === 'tempo' || s.type === 'frac') return _cmpQual(st, s, all);
  if(s.type === 'race') return _cmpRace(s);
  return null;
}
function _cmpEasy(st, s, all){
  const pt = function(x){
    if(!x.perf || (typeof vmaIsPart === 'function' && vmaIsPart(x))) return null;
    const km = +x.km || +x.kmPlan || 0, hr = +x.perf.hr; if(!(km >= 4) || !(hr >= 100 && hr <= 185)) return null;
    const E = typeof prEqPace === 'function' ? prEqPace(x.perf, km) : null; if(!E || !(E.eq >= 200 && E.eq <= 480)) return null;
    return { s: x, date: x.date, hr: hr, p: E.eq, raw: E.raw };
  };
  const cur = pt(s), lbl = s.type === 'long' ? 'sorties longues' : 'footings';
  const P = all.filter(function(x){ return x !== s && x.type === s.type && x.date < s.date && prDays(x.date, s.date) <= 90; }).map(pt).filter(Boolean);
  if(!cur) return null;
  if(P.length < 2) return { k: 'easy', v: null, first: true, n: P.length, head: 'Face à tes ' + lbl, lines: ['La comparaison arrive dès ta prochaine sortie de ce type'], spark: [] };
  // ta pente allure / FC (s/km par battement), bornée
  const pts = P.concat([cur]), mh = pts.reduce(function(a, q){ return a + q.hr; }, 0) / pts.length, mp = pts.reduce(function(a, q){ return a + q.p; }, 0) / pts.length;
  let sxy = 0, sxx = 0; pts.forEach(function(q){ sxy += (q.hr - mh) * (q.p - mp); sxx += (q.hr - mh) * (q.hr - mh); });
  const b = pts.length >= 6 && sxx > 0 ? Math.max(-3, Math.min(-0.3, sxy / sxx)) : -1.2;
  const hrAt = function(q, pRef){ return q.hr + (pRef - q.p) / b; };          // FC qu'aurait eue cette sortie à l'allure pRef
  let base = P.filter(function(q){ const d = prDays(q.date, s.date); return d >= 21 && d <= 90; });
  if(base.length < 2) base = P;
  const bHr = _cmpMed(base.map(function(q){ return hrAt(q, cur.p); })), bP = _cmpMed(base.map(function(q){ return q.p; })), dHr = cur.hr - Math.round(bHr);   // verdict sur l'écart affiché (« −2 » = progrès, jamais « stable »)
  const weeks = Math.max(1, Math.round(_cmpMed(base.map(function(q){ return prDays(q.date, s.date); })) / 7));
  const v = dHr <= -2 ? 'up' : dHr >= 3 ? 'down' : 'flat', lines = [];
  if(Math.abs(cur.p - bP) <= 8) lines.push('Même allure (' + _cmpP(cur.p) + '/km) · FC ' + Math.round(bHr) + ' → ' + cur.hr + ' bpm (' + _cmpSg(dHr) + ')');
  else { lines.push('À allure égale, FC ' + Math.round(bHr) + ' → ' + cur.hr + ' bpm (' + _cmpSg(dHr) + ')'); lines.push('Allure sur plat ' + _cmpP(bP) + ' → ' + _cmpP(cur.p) + '/km'); }
  if(s.type === 'long'){
    const d0 = _cmpDrift(s.perf), dB = _cmpMed(P.map(function(q){ return _cmpDrift(q.s.perf); }).filter(function(x){ return x != null; }));
    if(d0 != null && dB != null) lines.push('Dérive cardiaque ' + Math.max(0, Math.round(d0)) + ' % (tes longues : ' + Math.max(0, Math.round(dB)) + ' %)' + (d0 <= dB - 2 ? ' : ton endurance tient mieux' : ''));
  }
  const why = v === 'down' ? _cmpWhy(st, s, all) : [];
  if(why.length) lines.push('Mais ' + why.join(', ') + ' : ça peut l\'expliquer');
  const last = P.slice(-5).concat([cur]);
  return { k: 'easy', v: v, n: P.length, weeks: weeks, dHr: Math.round(dHr), head: v === 'up' ? 'Tu progresses' : v === 'down' ? 'En dessous de d\'habitude' : 'Stable',
    lines: lines.slice(0, 3), spark: last.map(function(q){ return { v: Math.round(hrAt(q, cur.p)), d: q.date }; }), sparkT: 'Ta FC à ' + _cmpP(cur.p) + '/km', sparkF: 'bpm', why: why,
    strava: v === 'up' ? '↗ FC ' + _cmpSg(dHr, ' bpm') + ' à allure égale en ' + weeks + ' semaine' + (weeks > 1 ? 's' : '') : null };
}
// FC moyenne des tours de travail (tours dont l'allure est proche de celle des blocs)
function _cmpBlocHr(perf, pace){
  const L = ((perf && perf.strava && perf.strava.laps) || []).filter(function(l){ const p = prPaceSec(l.allure); return l.fc && p && Math.abs(p - pace) <= 8 && (l.duree_sec || 0) >= 45; });
  return L.length ? Math.round(L.reduce(function(a, l){ return a + l.fc; }, 0) / L.length) : null;
}
function _cmpQual(st, s, all){
  if(typeof vmaIsTest === 'function' && vmaIsTest(s)) return null;
  const shape = typeof slShape === 'function' ? slShape(s) : s.title;
  const bloc = function(x){ const b = ((x.perf && (x.perf.blocsAllure || x.perf._blocsAuto)) || []).map(function(v){ return prPaceSec(String(v)); }).filter(Boolean); return b.length ? Math.round(b.reduce(function(a, v){ return a + v; }, 0) / b.length) : null; };
  const P = all.filter(function(x){ return x !== s && (x.type === 'tempo' || x.type === 'frac') && x.date < s.date && prDays(x.date, s.date) <= 90 && (typeof slShape === 'function' ? slShape(x) : x.title) === shape && bloc(x); });
  const c = bloc(s), title = String(s.title || '').replace(/^[^\p{L}\p{N}]+/u, '');
  if(!c) return null;
  if(!P.length) return { k: 'qual', v: null, first: true, n: 0, head: 'Face à tes ' + title, lines: ['1re fois sur ce format : la comparaison arrive la prochaine fois'], spark: [] };
  const L = P[P.length - 1], l = bloc(L), dP = c - l, hC = _cmpBlocHr(s.perf, c), hL = _cmpBlocHr(L.perf, l), rC = +s.perf.rpe || null, rL = +(L.perf && L.perf.rpe) || null;
  const dH = hC && hL ? hC - hL : null, dR = rC && rL ? rC - rL : null;
  let v = 'flat';
  if(dP <= -3 && !(dH != null && dH >= 3)) v = 'up';
  else if(Math.abs(dP) < 3 && ((dH != null && dH <= -2) || (dR != null && dR <= -1))) v = 'up';
  else if(dP >= 4 || (Math.abs(dP) < 3 && dH != null && dH >= 4)) v = 'down';
  const weeks = Math.max(1, Math.round(prDays(L.date, s.date) / 7)), lines = [];
  lines.push('Blocs ' + _cmpP(l) + ' → ' + _cmpP(c) + '/km (' + _cmpSg(dP, ' s') + ')' + (dH != null ? ' · FC des blocs ' + hL + ' → ' + hC : ''));
  if(dR != null && dR !== 0) lines.push('Effort ressenti ' + rL + ' → ' + rC + (dP <= 0 && dR < 0 ? ' : plus vite, pour moins cher' : ''));
  else if(Math.abs(dP) < 3 && dH != null && dH <= -2) lines.push('Même allure, cœur plus bas : tu encaisses mieux');
  const why = v === 'down' ? _cmpWhy(st, s, all) : [];
  if(why.length) lines.push('Mais ' + why.join(', ') + ' : ça peut l\'expliquer');
  return { k: 'qual', v: v, n: P.length, nth: P.length + 1, weeks: weeks, head: v === 'up' ? 'Tu progresses' : v === 'down' ? 'En dessous de la dernière fois' : 'Stable',
    sub: title + ' · ' + (P.length + 1) + 'e fois', lines: lines.slice(0, 3), spark: P.slice(-5).map(function(x){ return { v: bloc(x), d: x.date }; }).concat([{ v: c, d: s.date }]), sparkT: 'Allure des blocs', sparkF: 'pace', why: why,
    strava: v === 'up' ? (dP <= -3 ? '↗ Blocs ' + Math.abs(Math.round(dP)) + ' s/km plus rapides qu\'il y a ' + weeks + ' semaine' + (weeks > 1 ? 's' : '') : '↗ Même allure qu\'il y a ' + weeks + ' semaine' + (weeks > 1 ? 's' : '') + ', ' + (dH != null && dH <= -2 ? 'cœur ' + _cmpSg(dH, ' bpm') : 'effort plus bas')) : null };
}
function _cmpRace(s){
  const cat = typeof predRaceCat === 'function' ? predRaceCat({ km: +s.km }) : null, sec = typeof prTimeSec === 'function' ? prTimeSec((s.perf || {}).official || (s.perf || {}).dur) : null;
  if(!cat || !sec) return null;
  const prev = (typeof prKnownRaces === 'function' ? prKnownRaces() : []).filter(function(r){ return r.cat === cat && r.date < s.date; }).map(function(r){ return typeof r.time === 'number' ? r.time : prTimeSec(r.time); }).filter(Boolean);
  if(!prev.length) return { k: 'race', v: null, first: true, n: 0, head: '1re course sur ' + cat, lines: ['Ton premier repère sur cette distance'], spark: [] };
  const best = Math.min.apply(null, prev), d = sec - best;
  return { k: 'race', v: d < 0 ? 'up' : d <= 30 ? 'flat' : 'down', n: prev.length, head: d < 0 ? 'Nouveau record' : d <= 30 ? 'Tout près de ton record' : 'Loin de ton record',
    lines: [(d < 0 ? 'Record ' + prTime(best) + ' → ' + prTime(sec) + ' (−' + prTime(-d) + ')' : 'À ' + prTime(d) + ' de ton record (' + prTime(best) + ')')], spark: [],
    strava: d < 0 ? '↗ Nouveau record (−' + prTime(-d) + ')' : null };
}
// pour l'analyse du Coach : mêmes chiffres que la carte
function cmpCoach(C){ return C ? { verdict: C.v === 'up' ? 'progrès' : C.v === 'down' ? 'en dessous' : C.v === 'flat' ? 'stable' : 'première séance de ce type', resume: C.head, details: C.lines, seances_comparees: C.n, regle: 'footings et longues : la FC à allure égale fait foi (une FC qui baisse à la même allure = progrès)' } : null; }
function _cmpCss(){
  if(typeof document === 'undefined' || document.getElementById('cmp-css')) return;
  const s = document.createElement('style'); s.id = 'cmp-css';
  s.textContent = '.cmp-box{width:100%;max-width:340px;margin:6px auto 2px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:3px;text-align:left;}'
    + '.cmp-h{display:flex;align-items:center;justify-content:space-between;gap:8px;}.cmp-l{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#64748B;}'
    + '.cmp-v{font-size:15px;font-weight:800;color:#0F172A;}.cmp-v.up{color:#047857;}.cmp-v.down{color:#B45309;}.cmp-s{font-size:12px;color:#64748B;}'
    + '.cmp-x{margin:0;font-size:13px;color:#334155;line-height:1.45;}.cmp-ch{margin-top:8px;padding-top:8px;border-top:1px solid #E2E8F0;}.cmp-ct{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;}.cmp-cl{font-weight:600;color:#64748B;}.cmp-cg{display:grid;text-align:center;font-variant-numeric:tabular-nums;}.cmp-cv{font-size:12px;font-weight:700;color:#475569;}.cmp-cv.on,.cmp-cd.on{color:#EA580C;}.cmp-cd{font-size:11px;color:#64748B;white-space:nowrap;}.cmp-tr{position:relative;height:46px;margin:2px 0;}.cmp-tr svg{position:absolute;inset:0;width:100%;height:100%;}.cmp-tr polyline{fill:none;stroke:#CBD5E1;stroke-width:2;}.cmp-tr i{position:absolute;width:8px;height:8px;border-radius:50%;background:#94A3B8;transform:translate(-50%,-50%);}.cmp-tr i.on{width:12px;height:12px;background:#F97316;box-shadow:0 0 0 3px #FFEDD5;}.sl-cmp-slot .cmp-box{max-width:none;margin:0 0 10px;}';
  document.head.appendChild(s);
}
// graphique lisible : une colonne par sortie (valeur au-dessus, date en dessous), la séance du jour en orange ; FC : plus bas = mieux
// (valeur haute en haut) ; allure : plus haut = plus rapide
const CMP_MO = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function _cmpDay(d, today){ if(!d) return ''; if(d === today) return 'Auj.'; const p = d.split('-'); return (+p[2]) + ' ' + CMP_MO[+p[1] - 1]; }
function _cmpSpark(C){
  const P = (C.spark || []).filter(function(x){ return x && x.v != null; }); if(P.length < 3) return '';
  const n = P.length, pace = C.sparkF === 'pace', today = typeof prTodayIso === 'function' ? prTodayIso() : '';
  const vs = P.map(function(x){ return x.v; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
  const X = function(i){ return (i + 0.5) / n * 100; };
  const Y = function(v){ const t = hi === lo ? 0.5 : (v - lo) / (hi - lo); return 12 + (pace ? t : 1 - t) * 76; };   // allure : plus rapide = plus haut
  const fmt = function(v){ return pace ? _cmpP(v) : String(v); }, cols = 'grid-template-columns:repeat(' + n + ',1fr)';
  return '<div class="cmp-ch"><div class="cmp-ct"><span>' + (C.sparkT || '') + '</span><span class="cmp-cl">' + (pace ? 'plus haut = plus rapide' : 'plus bas = mieux') + '</span></div>'
    + '<div class="cmp-cg" style="' + cols + '">' + P.map(function(x, i){ return '<span class="cmp-cv' + (i === n - 1 ? ' on' : '') + '">' + fmt(x.v) + '</span>'; }).join('') + '</div>'
    + '<div class="cmp-tr"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline vector-effect="non-scaling-stroke" points="'
    + P.map(function(x, i){ return X(i).toFixed(1) + ',' + Y(x.v).toFixed(1); }).join(' ') + '"/></svg>'
    + P.map(function(x, i){ return '<i class="' + (i === n - 1 ? 'on' : '') + '" style="left:' + X(i).toFixed(1) + '%;top:' + Y(x.v).toFixed(1) + '%"></i>'; }).join('') + '</div>'
    + '<div class="cmp-cg" style="' + cols + '">' + P.map(function(x, i){ return '<span class="cmp-cd' + (i === n - 1 ? ' on' : '') + '">' + _cmpDay(x.d, today) + '</span>'; }).join('') + '</div></div>';
}
function cmpHtml(C){
  if(!C) return '';
  _cmpCss();
  const E = function(x){ return String(x).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const arrow = C.v === 'up' ? '↗ ' : C.v === 'down' ? '↘ ' : C.v === 'flat' ? '→ ' : '';
  return '<div class="cmp-box" data-v="' + (C.v || '') + '"><div class="cmp-h"><span class="cmp-l">Face à tes séances</span>' + (C.sub ? '<span class="cmp-s">' + E(C.sub) + '</span>' : '') + '</div>'
    + '<span class="cmp-v ' + (C.v || '') + '">' + arrow + E(C.head) + '</span>' + C.lines.map(function(l){ return '<p class="cmp-x">' + E(l) + '</p>'; }).join('') + _cmpSpark(C) + '</div>';
}
