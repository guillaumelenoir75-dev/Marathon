// career-ui.js — « Ta carrière de coureur » (chargé à la demande, groupe `career`, Compte › Mes courses) : toute ta vie de
// coureur depuis ta 1re sortie enregistrée (prépas + historique Strava, prAllDone) — totaux, courbe de ton niveau, records et
// leur progression, jalons (km cumulés, nombre de sorties, 1re fois sous une barre), prépas, pauses, douleurs, une ligne par
// année avec sa story (openYearStory, year-ui.js). crData(st, today) → données ; openCareer (écran).

const CR_KM = [100, 500, 1000, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 40000];
const CR_RUNS = [100, 250, 500, 1000, 1500, 2000, 3000];
// barres symboliques : « 1re fois sous … »
const CR_BARS = { '5 km': [1800, 1500, 1320, 1200, 1140, 1080, 1020], '10 km': [3600, 3300, 3000, 2700, 2520, 2400, 2280, 2160],
  'Semi-marathon': [8100, 7200, 6600, 6300, 6000, 5700, 5400, 5100], 'Marathon': [16200, 14400, 13500, 12600, 11700, 11400, 10800, 10200] };
const CR_SHORT = { '5 km': '5 km', '10 km': '10 km', 'Semi-marathon': 'semi', 'Marathon': 'marathon' };
const _crSec = function(t){ if(t == null) return null; if(typeof t === 'number') return t; const p = String(t).split(':').map(Number); return p.some(isNaN) ? null : p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : null; };
const _crBar = function(s){ return s >= 3600 ? Math.floor(s / 3600) + 'h' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') : Math.floor(s / 60) + ' min'; };
function crData(st, today){
  st = st || state; today = today || prTodayIso();
  const all = (typeof prAllDone === 'function' ? prAllDone(today) : []).filter(function(s){ return s.type !== 'rest' && s.date; });
  const D = { first: null, km: 0, n: all.length, sec: 0, years: [], ev: [], records: {}, level: [] };
  if(!all.length) return D;
  D.first = all[0].date;
  const Y = {};
  let cum = 0, ki = 0, ri = 0;
  all.forEach(function(s, i){
    const km = +s.km || +s.kmPlan || 0, y = s.date.slice(0, 4), sec = _crSec(s.perf && s.perf.dur);
    cum += km; if(sec) D.sec += sec;
    const Yy = Y[y] = Y[y] || { y: +y, km: 0, n: 0, sec: 0, longest: 0, races: 0 };
    Yy.km += km; Yy.n++; if(sec) Yy.sec += sec; if(km > Yy.longest) Yy.longest = km;
    while(ki < CR_KM.length && cum >= CR_KM[ki]){ D.ev.push({ date: s.date, k: 'km', ic: '🛣️', t: CR_KM[ki].toLocaleString('fr-FR') + 'e km' }); ki++; }
    while(ri < CR_RUNS.length && i + 1 >= CR_RUNS[ri]){ D.ev.push({ date: s.date, k: 'runs', ic: '👟', t: CR_RUNS[ri] + 'e sortie' }); ri++; }
  });
  D.km = Math.round(cum);
  // courses : records et leur progression, 1re fois sous une barre
  const races = (typeof prKnownRaces === 'function' ? prKnownRaces() : []).map(function(r){ return { cat: r.cat, sec: _crSec(r.time), date: r.date, label: String(r.label || r.cat).replace(/ \(Strava\)$/, '') }; })
    .filter(function(r){ return r.sec && r.date && r.date <= today; }).sort(function(a, b){ return a.date.localeCompare(b.date); });
  races.forEach(function(r){
    const y = r.date.slice(0, 4); if(Y[y]) Y[y].races++;
    const R = D.records[r.cat];
    if(!R || r.sec < R.sec){
      const prev = R ? R.sec : null;
      D.records[r.cat] = { sec: r.sec, date: r.date, label: r.label, n: (R ? R.n : 0) + 1, from: R ? R.from : r.sec };
      D.ev.push({ date: r.date, k: 'pr', ic: '🏆', t: (prev ? 'Record ' : '1er ') + CR_SHORT[r.cat] + ' : ' + prTime(r.sec), s: r.label + (prev ? ' · −' + prTime(prev - r.sec) : '') });
      // la barre la plus exigeante franchie seulement (un 1er marathon en 3h37 = « sous 3h45 », pas aussi 4h00 et 4h30)
      const bars = (CR_BARS[r.cat] || []).filter(function(b){ return r.sec < b && (!prev || prev >= b); });
      if(bars.length){ const b = Math.min.apply(null, bars); D.ev.push({ date: r.date, k: 'bar', ic: '⭐', t: '1re fois sous ' + _crBar(b) + ' au ' + CR_SHORT[r.cat] }); }
    } else D.ev.push({ date: r.date, k: 'race', ic: '🏁', t: r.label + ' : ' + prTime(r.sec) });
  });
  // prépas enregistrées (fiches) : leur course
  const idx = (typeof _prepIndex !== 'undefined' && _prepIndex) || {};
  Object.keys(idx).forEach(function(id){ const p = idx[id]; if(p && p.date && p.date <= today) D.ev.push({ date: p.date, k: 'prep', ic: '📘', t: 'Prépa ' + (p.race || p.title || p.dist || ''), s: p.result ? 'Temps : ' + p.result : '' }); });
  // pauses de 3 semaines et plus ; douleurs gênantes (épisodes à 3 semaines près)
  let lastPain = null;
  all.forEach(function(s, i){
    if(i){ const gap = prDays(all[i - 1].date, s.date); if(gap >= 21) D.ev.push({ date: all[i - 1].date, k: 'pause', ic: '⏸️', t: 'Pause de ' + Math.round(gap / 7) + ' semaines', s: 'reprise le ' + new Date(s.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) }); }
    const p = s.perf && s.perf.pain, lv = p ? (p.level != null ? +p.level : +p) : 0;
    if(lv >= 2 && (!lastPain || prDays(lastPain, s.date) > 21)){ D.ev.push({ date: s.date, k: 'pain', ic: '🩹', t: 'Douleur' + (p.zone && p.zone !== 'Non précisée' ? ' (' + String(p.zone).toLowerCase() + ')' : ''), s: lv >= 3 ? 'forte' : 'gênante' }); }
    if(lv >= 2) lastPain = s.date;
  });
  D.ev.unshift({ date: D.first, k: 'first', ic: '🌱', t: '1re sortie enregistrée', s: (Math.round((+all[0].km || 0) * 10) / 10 + ' km').replace('.', ',') });
  D.ev.sort(function(a, b){ return a.date.localeCompare(b.date); });
  D.years = Object.keys(Y).sort().reverse().map(function(y){ const o = Y[y]; o.km = Math.round(o.km); o.longest = Math.round(o.longest * 10) / 10; return o; });
  // ton niveau : un point par mois (tous les 2 mois au-delà de 3 ans), 48 au plus
  try {
    if(typeof prFitness === 'function'){
      const span = prDays(D.first, today), step = span > 1100 ? 61 : 30, rr = typeof prKnownRaces === 'function' ? prKnownRaces() : [];
      for(let d = prAddDays(D.first, 30); d <= today && D.level.length < 48; d = prAddDays(d, step)){ const f = prFitness(st, { today: d, races: rr, done: all }); if(f && f.vdot) D.level.push({ date: d, v: Math.round(f.vdot * 10) / 10 }); }
      const f = prFitness(st, { today: today, races: rr, done: all }); if(f && f.vdot && (!D.level.length || D.level[D.level.length - 1].date !== today)) D.level.push({ date: today, v: Math.round(f.vdot * 10) / 10 });
    }
  } catch(e) { diagSilent(e, 'career-ui:crData'); }
  return D;
}

// ─── Écran ───────────────────────────────────────────────────────────────────
function _crCss(){
  if(document.getElementById('cr-css')) return;
  const s = document.createElement('style'); s.id = 'cr-css';
  s.textContent = '.cr .ros-head{background:linear-gradient(135deg,#1E3A8A,#0F766E);}'
    + '.cr-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}.cr-tiles div{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:10px 12px;}.cr-tiles b{display:block;font-size:24px;font-weight:900;color:#0F172A;font-variant-numeric:tabular-nums;}.cr-tiles small{font-size:12px;color:#64748B;}'
    + '.cr-sec{margin:18px 2px 8px;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#64748B;}'
    + '.cr-card{background:#fff;border:1px solid #DCE5F3;border-radius:16px;padding:12px 14px;}.cr-lv{display:block;width:100%;height:auto;}.cr-lv polyline{fill:none;stroke:#1D4ED8;stroke-width:2.5;}.cr-lv line{stroke:#E2E8F0;}.cr-lv text{font-size:10px;fill:#64748B;}.cr-lv circle{fill:#F97316;}'
    + '.cr-lvh{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;color:#475569;margin-bottom:4px;}.cr-lvh b{font-size:20px;color:#0F172A;}'
    + '.cr-rec{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}.cr-rec div{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:10px 12px;}.cr-rec small{display:block;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#64748B;}.cr-rec b{display:block;font-size:22px;font-weight:900;color:#0F172A;font-variant-numeric:tabular-nums;}.cr-rec span{font-size:12px;color:#475569;}'
    + '.cr-year{background:#fff;border:1px solid #DCE5F3;border-radius:16px;padding:12px 14px;margin-bottom:10px;}.cr-yh{display:flex;align-items:center;justify-content:space-between;gap:10px;}.cr-yh b{font-size:22px;font-weight:900;color:#0F172A;}.cr-yh span{font-size:13px;color:#475569;}'
    + '.cr-st{border:none;background:#FFF7ED;color:#C2410C;border-radius:999px;padding:6px 12px;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;white-space:nowrap;}'
    + '.cr-ev{list-style:none;margin:8px 0 0;padding:0 0 0 4px;border-left:2px solid #E2E8F0;display:flex;flex-direction:column;gap:7px;}.cr-ev li{position:relative;padding-left:12px;font-size:13.5px;color:#0F172A;line-height:1.35;}.cr-ev li small{display:block;font-size:12px;color:#64748B;}.cr-ev li em{font-style:normal;color:#64748B;font-size:12px;margin-right:4px;}'
    + '.cr-more{border:none;background:none;color:#1D4ED8;font:inherit;font-size:13px;font-weight:800;padding:6px 0 0;cursor:pointer;}'
    + '.cr-empty{background:#fff;border:1px dashed #CBD5E1;border-radius:16px;padding:18px;text-align:center;font-size:14px;color:#475569;}';
  document.head.appendChild(s);
}
// courbe du niveau, courses en points orange
function _crLevelSvg(L, races){
  if(L.length < 2) return '';
  const W = 320, H = 120, P = 18, vs = L.map(function(p){ return p.v; }), lo = Math.floor(Math.min.apply(null, vs) - 0.5), hi = Math.ceil(Math.max.apply(null, vs) + 0.5);
  const t0 = Date.parse(L[0].date), t1 = Date.parse(L[L.length - 1].date), X = function(d){ return P + (Date.parse(d) - t0) / Math.max(1, t1 - t0) * (W - 2 * P); }, Yv = function(v){ return H - P - (v - lo) / Math.max(0.1, hi - lo) * (H - 2 * P); };
  let h = '<svg class="cr-lv" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Ton niveau au fil du temps">';
  h += '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + Yv(lo) + '" y2="' + Yv(lo) + '"/><line x1="' + P + '" x2="' + (W - P) + '" y1="' + Yv(hi) + '" y2="' + Yv(hi) + '"/>';
  h += '<text x="2" y="' + (Yv(hi) + 3) + '">' + hi + '</text><text x="2" y="' + (Yv(lo) + 3) + '">' + lo + '</text>';
  h += '<polyline points="' + L.map(function(p){ return X(p.date).toFixed(1) + ',' + Yv(p.v).toFixed(1); }).join(' ') + '"/>';
  races.forEach(function(r){ if(r.date < L[0].date || r.date > L[L.length - 1].date) return; let near = L[0]; L.forEach(function(p){ if(Math.abs(Date.parse(p.date) - Date.parse(r.date)) < Math.abs(Date.parse(near.date) - Date.parse(r.date))) near = p; }); h += '<circle cx="' + X(r.date).toFixed(1) + '" cy="' + Yv(near.v).toFixed(1) + '" r="3.5"/>'; });
  h += '<text x="' + P + '" y="' + (H - 2) + '">' + L[0].date.slice(0, 4) + '</text><text x="' + (W - P - 24) + '" y="' + (H - 2) + '">' + L[L.length - 1].date.slice(0, 4) + '</text></svg>';
  return h;
}
function openCareer(){
  _crCss();
  let D = null; try { D = crData(state); } catch(e) { diagSilent(e, 'career-ui:openCareer'); }
  const E = prEsc, old = document.getElementById('cr-ov'); if(old) old.remove();
  const fd = function(d, o){ return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', o || { day: 'numeric', month: 'short', year: 'numeric' }); };
  let h = '';
  if(!D || !D.n) h = '<div class="cr-empty">Ta carrière commence à ta première sortie validée ou importée de Strava.</div>';
  else {
    const yrs = Math.max(1, Math.round(prDays(D.first, prTodayIso()) / 365.25 * 10) / 10);
    h += '<div class="cr-tiles"><div><b>' + E(D.km.toLocaleString('fr-FR')) + '</b><small>km courus</small></div><div><b>' + D.n + '</b><small>sorties</small></div>'
      + '<div><b>' + Math.round(D.sec / 3600) + '</b><small>heures</small></div><div><b>' + String(yrs).replace('.', ',') + '</b><small>an' + (yrs >= 2 ? 's' : '') + ' depuis le ' + E(fd(D.first)) + '</small></div></div>';
    if(D.level.length >= 2){
      const a = D.level[0], b = D.level[D.level.length - 1], races = Object.keys(D.records).length ? D.ev.filter(function(e){ return e.k === 'pr' || e.k === 'race'; }) : [];
      h += '<p class="cr-sec">Ton niveau</p><div class="cr-card"><div class="cr-lvh"><span>Équivalent VDOT</span><span><b>' + String(b.v).replace('.', ',') + '</b> ' + (b.v >= a.v ? '+' : '−') + String(Math.abs(Math.round((b.v - a.v) * 10) / 10)).replace('.', ',') + ' depuis le début</span></div>' + _crLevelSvg(D.level, races) + '</div>';
    }
    const cats = ['5 km', '10 km', 'Semi-marathon', 'Marathon'].filter(function(c){ return D.records[c]; });
    if(cats.length) h += '<p class="cr-sec">Tes records</p><div class="cr-rec">' + cats.map(function(c){ const R = D.records[c];
      return '<div><small>' + E(c) + '</small><b>' + prTime(R.sec) + '</b><span>' + E(fd(R.date)) + (R.n > 1 ? ' · battu ' + (R.n - 1) + ' fois, −' + prTime(R.from - R.sec) + ' en tout' : '') + '</span></div>'; }).join('') + '</div>';
    h += '<p class="cr-sec">Année par année</p>';
    D.years.forEach(function(Y, i){
      const ev = D.ev.filter(function(e){ return e.date.slice(0, 4) === String(Y.y); }).reverse();
      h += '<div class="cr-year"><div class="cr-yh"><div><b>' + Y.y + '</b><br><span>' + Y.km.toLocaleString('fr-FR') + ' km · ' + Y.n + ' sorties' + (Y.races ? ' · ' + Y.races + ' course' + (Y.races > 1 ? 's' : '') : '') + '</span></div>'
        + (Y.n >= 5 ? '<button type="button" class="cr-st" onclick="openYearStory(' + Y.y + ')">▶ En story</button>' : '') + '</div>';
      if(ev.length){
        const li = function(e){ return '<li>' + e.ic + ' <em>' + E(fd(e.date, { day: 'numeric', month: 'short' })) + '</em>' + E(e.t) + (e.s ? '<small>' + E(e.s) + '</small>' : '') + '</li>'; };
        h += '<ul class="cr-ev">' + ev.slice(0, i ? 4 : 6).map(li).join('') + '</ul>';
        if(ev.length > (i ? 4 : 6)) h += '<ul class="cr-ev" hidden>' + ev.slice(i ? 4 : 6).map(li).join('') + '</ul><button type="button" class="cr-more" onclick="this.previousElementSibling.hidden=false;this.remove()">+ ' + (ev.length - (i ? 4 : 6)) + ' autres moments</button>';
      }
      h += '</div>';
    });
  }
  const ov = document.createElement('div'); ov.id = 'cr-ov'; ov.className = 'ros pe cr';
  ov.innerHTML = '<div class="ros-box" role="dialog" aria-modal="true" aria-labelledby="cr-t"><div class="ros-head"><div class="ros-top"><button type="button" class="ros-x" onclick="document.getElementById(\'cr-ov\').remove()" aria-label="Fermer">×</button><div><p class="ros-eb">Depuis ta 1re sortie</p><p class="ros-title" id="cr-t">Ta carrière de coureur</p></div></div></div><div class="ros-body">' + h + '</div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}
