// year-ui.js — « Ton année en story » (chargé à la demande, groupe `year`) : récapitulatif animé d'une année de course,
// à faire défiler comme une story (toucher à droite = suivant, à gauche = précédent), chaque écran à partager en image
// (1080 × 1920). Toutes les sorties de l'année, prépas et historique Strava compris (prAllDone).
// yrData(st, year, today) → chiffres ; yrSlides(D) → écrans ; openYearStory(year) ; proposé sur l'accueil du 15 déc. au 31 janv.
// (yrShow, plan-daily.js) et dans Ta carrière (une story par année).

const YR_TRIPS = [['Paris → Rouen', 135], ['Paris → Lille', 225], ['Paris → Lyon', 465], ['Paris → Bordeaux', 585], ['Paris → Marseille', 775], ['Paris → Nice', 930],
  ['Paris → Berlin', 1050], ['Paris → Madrid', 1270], ['Paris → Rome', 1420], ['Paris → Lisbonne', 1740], ['Paris → Athènes', 2950], ['Paris → Moscou', 2840], ['Paris → New York', 5840]];
const YR_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const YR_BG = [['#1E1B4B', '#0F766E'], ['#7C2D12', '#1E1B4B'], ['#0C4A6E', '#312E81'], ['#14532D', '#0C4A6E'], ['#831843', '#1E1B4B'], ['#3F1D38', '#7C2D12'], ['#1E3A8A', '#0F172A'], ['#134E4A', '#3B0764']];
const _yrSec = function(t){ if(t == null) return null; if(typeof t === 'number') return t; const p = String(t).split(':').map(Number); return p.some(isNaN) ? null : p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : null; };
const _yrHour = function(s){
  const me = s.perf && s.perf.meteo, h1 = me && /^(\d{1,2})h(\d{2})?/.exec(String(me.heure_cible || ''));
  if(h1) return +h1[1] * 60 + (+h1[2] || 0);
  const t = /^(\d{1,2}):(\d{2})/.exec(String((s.x && s.x.sched_time) || '')); return t ? +t[1] * 60 + +t[2] : null;
};
const _yrNum = function(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
function yrData(st, year, today){
  st = st || state; today = today || prTodayIso();
  year = +year || (today.slice(5, 7) === '12' ? +today.slice(0, 4) : +today.slice(0, 4) - 1);
  const y0 = year + '-01-01', y1 = year + '-12-31', end = today < y1 ? today : y1;
  const all = typeof prAllDone === 'function' ? prAllDone(end) : [];
  const S = all.filter(function(s){ return s.date >= y0 && s.date <= y1 && s.type !== 'rest'; });
  const D = { year: year, n: S.length, km: 0, sec: 0, days: 0, dplus: 0, months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], longest: null, races: [], level: null, streak: 0, shoe: null, early: null, trip: null, top: null };
  if(!S.length) return D;
  const dates = {}, shoes = {};
  S.forEach(function(s){
    const km = +s.km || +s.kmPlan || 0; D.km += km; D.months[+s.date.slice(5, 7) - 1] += km; dates[s.date] = 1;
    const sec = _yrSec(s.perf && s.perf.dur); if(sec) D.sec += sec;
    const up = s.perf && s.perf.strava && +s.perf.strava.denivele_pos; if(up > 0) D.dplus += up;
    if(!D.longest || km > D.longest.km) D.longest = { km: km, date: s.date, title: s.title || '' };
    const sh = s.x && s.x.shoe; if(sh) shoes[sh] = (shoes[sh] || 0) + km;
    const h = _yrHour(s); if(h != null && h >= 240 && (!D.early || h < D.early.m)) D.early = { m: h, date: s.date };
  });
  D.km = Math.round(D.km * 10) / 10; D.days = Object.keys(dates).length;
  const mi = D.months.indexOf(Math.max.apply(null, D.months)); D.top = { m: mi, km: Math.round(D.months[mi]) };
  const sn = Object.keys(shoes).sort(function(a, b){ return shoes[b] - shoes[a]; })[0];
  if(sn){ let short = sn; try { (JSON.parse(st._shoes || '[]') || []).forEach(function(x){ if(x && x.name === sn && x.short) short = x.short; }); } catch(e) {} D.shoe = { name: short, km: Math.round(shoes[sn]) }; }
  // voyage équivalent : le plus long trajet couvert
  YR_TRIPS.slice().sort(function(a, b){ return a[1] - b[1]; }).forEach(function(T){ if(D.km >= T[1]) D.trip = { t: T[0], km: T[1] }; });
  // série : semaines d'affilée avec au moins 3 sorties
  const wk = {}; S.forEach(function(s){ const m = prIso(prMonday(s.date)); wk[m] = (wk[m] || 0) + 1; });
  let run = 0, best = 0, m = prIso(prMonday(y0));
  while(m <= end){ if((wk[m] || 0) >= 3){ run++; best = Math.max(best, run); } else run = 0; m = prAddDays(m, 7); }
  D.streak = best;
  // courses de l'année (et records : plus rapide que toute course d'avant de cette distance)
  const known = (typeof prKnownRaces === 'function' ? prKnownRaces() : []).map(function(r){ return { cat: r.cat, sec: _yrSec(r.time), date: r.date, label: String(r.label || r.cat).replace(/ \(Strava\)$/, '') }; }).filter(function(r){ return r.sec && r.date; })
    .sort(function(a, b){ return a.date.localeCompare(b.date); });
  known.forEach(function(r, i){
    if(r.date < y0 || r.date > y1) return;
    const before = known.slice(0, i).filter(function(o){ return o.cat === r.cat && o.date < r.date; });
    r.pr = !before.length || r.sec < Math.min.apply(null, before.map(function(o){ return o.sec; }));
    D.races.push(r);
  });
  // niveau : début → fin de l'année
  try {
    if(typeof prFitness === 'function'){
      const races = typeof prKnownRaces === 'function' ? prKnownRaces() : [], A = prFitness(st, { today: S[0].date, races: races, done: all }), B = prFitness(st, { today: end, races: races, done: all });
      if(A && A.vdot && B && B.vdot) D.level = { v0: Math.round(A.vdot * 10) / 10, v1: Math.round(B.vdot * 10) / 10, k10: typeof raceTimeFromVdot === 'function' ? raceTimeFromVdot(B.vdot, 10000) : null };
    }
  } catch(e) { diagSilent(e, 'year-ui:yrData'); }
  return D;
}
// les écrans de la story (ceux sans donnée sont retirés)
function yrSlides(D, name){
  const T = typeof prTime === 'function' ? prTime : function(s){ return s; }, out = [];
  const date = function(d){ return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); };
  const hours = Math.round(D.sec / 3600);
  out.push({ k: 'intro', eb: 'Ton année de course', big: String(D.year), sub: (name ? name + ', voici' : 'Voici') + ' ton année en ' + D.n + ' sorties.', hint: 'Touche à droite pour avancer' });
  out.push({ k: 'km', eb: 'Tu as couru', big: _yrNum(D.km), unit: 'km', count: D.km, sub: D.trip ? 'Plus que ' + D.trip.t + ' (' + _yrNum(D.trip.km) + ' km).' : 'Chaque kilomètre compte.' });
  out.push({ k: 'time', eb: 'En tout', big: String(hours), unit: hours > 1 ? 'heures' : 'heure', count: hours, lines: [D.n + ' sorties', D.days + ' jours à courir', D.dplus >= 100 ? _yrNum(D.dplus) + ' m de dénivelé (' + Math.round(D.dplus / 330 * 10) / 10 + ' tours Eiffel)' : null].filter(Boolean) });
  if(D.top && D.top.km > 0) out.push({ k: 'month', eb: 'Ton plus gros mois', big: YR_MONTHS[D.top.m], sub: _yrNum(D.top.km) + ' km en ' + YR_MONTHS[D.top.m] + '.', chart: D.months.map(function(x){ return Math.round(x); }) });
  if(D.longest) out.push({ k: 'long', eb: 'Ta plus longue sortie', big: String(Math.round(D.longest.km * 10) / 10).replace('.', ','), unit: 'km', count: D.longest.km, sub: date(D.longest.date) + (D.longest.title ? ' · ' + D.longest.title : '') });
  if(D.races.length){
    const pr = D.races.filter(function(r){ return r.pr; }).length;
    out.push({ k: 'races', eb: D.races.length > 1 ? 'Tes ' + D.races.length + ' courses' : 'Ta course', big: pr ? String(pr) : String(D.races.length), unit: pr ? (pr > 1 ? 'records' : 'record') : (D.races.length > 1 ? 'courses' : 'course'),
      lines: D.races.slice(-5).map(function(r){ return (r.pr ? '🏆 ' : '') + r.label + ' · ' + T(r.sec) + ' · ' + date(r.date); }) });
  }
  if(D.level && D.level.v1) out.push({ k: 'level', eb: 'Ton niveau', big: String(D.level.v1).replace('.', ','), unit: 'VDOT', sub: D.level.v1 >= D.level.v0 ? '+' + String(Math.round((D.level.v1 - D.level.v0) * 10) / 10).replace('.', ',') + ' depuis ta 1re sortie de l\'année' : 'Un peu en dessous de ton début d\'année',
    lines: D.level.k10 ? ['Soit ' + T(D.level.k10) + ' au 10 km aujourd\'hui'] : [] });
  if(D.streak >= 2) out.push({ k: 'streak', eb: 'Ta régularité', big: String(D.streak), unit: 'semaines', count: D.streak, sub: 'd\'affilée avec au moins 3 sorties.' });
  if(D.shoe && D.shoe.km >= 30) out.push({ k: 'shoe', eb: 'Tes chaussures de l\'année', big: D.shoe.name, sub: _yrNum(D.shoe.km) + ' km ensemble.' });
  if(D.early && D.early.m < 9 * 60) out.push({ k: 'early', eb: 'Ta sortie la plus matinale', big: Math.floor(D.early.m / 60) + 'h' + String(D.early.m % 60).padStart(2, '0'), sub: 'le ' + date(D.early.date) + '. Respect.' });
  out.push({ k: 'end', eb: D.year + ' en bref', big: _yrNum(D.km) + ' km', grid: [[String(hours), 'heures'], [String(D.n), 'sorties'], [String(D.races.length), D.races.length > 1 ? 'courses' : 'course'], [String(D.races.filter(function(r){ return r.pr; }).length), 'records']], sub: 'Merci pour cette année. À la suivante !' });
  return out;
}

// ─── Story ───────────────────────────────────────────────────────────────────
let _yr = null;
function _yrCss(){
  if(document.getElementById('yr-css')) return;
  const s = document.createElement('style'); s.id = 'yr-css'; s.dataset.th = '1';
  const BS = "'Big Shoulders Display',Manrope,system-ui,sans-serif";
  s.textContent = '#yr-ov{position:fixed;inset:0;z-index:800;color:#F8FAFC;font-family:Manrope,system-ui,sans-serif;display:flex;flex-direction:column;overflow:hidden;touch-action:manipulation;user-select:none;-webkit-user-select:none;}'
    + '#yr-ov .yr-bg{position:absolute;inset:0;transition:background .4s;}'
    + '#yr-ov .yr-top{position:relative;display:flex;gap:4px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 0;}#yr-ov .yr-seg{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.28);overflow:hidden;}#yr-ov .yr-seg i{display:block;height:100%;width:0;background:#fff;}#yr-ov .yr-seg.done i{width:100%;}#yr-ov .yr-seg.on i{width:100%;}'
    + '#yr-ov .yr-bar{position:relative;display:flex;align-items:center;justify-content:space-between;padding:10px 14px 0;font-size:13px;font-weight:700;color:rgba(255,255,255,.8);}#yr-ov .yr-x{border:none;background:rgba(255,255,255,.14);color:#fff;width:40px;height:40px;border-radius:20px;font-size:22px;cursor:pointer;}'
    + '#yr-ov .yr-main{position:relative;flex:1;display:flex;flex-direction:column;justify-content:center;padding:0 28px;gap:10px;}'
    + '#yr-ov .yr-eb{margin:0;font-size:15px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.75);}'
    + '#yr-ov .yr-big{margin:0;font-family:' + BS + ';font-weight:900;font-size:min(30vw,150px);line-height:.88;letter-spacing:-.02em;word-break:break-word;}#yr-ov .yr-big.w{font-size:min(17vw,84px);}#yr-ov .yr-unit{font-size:22px;font-weight:800;color:#FDBA74;margin:0;}'
    + '#yr-ov .yr-sub{margin:6px 0 0;font-size:19px;line-height:1.35;font-weight:600;color:#E2E8F0;}#yr-ov .yr-lines{margin:8px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:16px;color:#E2E8F0;}#yr-ov .yr-hint{margin-top:18px;font-size:13px;color:rgba(255,255,255,.6);}'
    + '#yr-ov .yr-chart{display:flex;align-items:flex-end;gap:5px;height:120px;margin-top:14px;}#yr-ov .yr-chart span{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:10px;color:rgba(255,255,255,.7);}#yr-ov .yr-chart i{display:block;width:100%;border-radius:4px 4px 0 0;background:rgba(255,255,255,.35);}#yr-ov .yr-chart i.top{background:#FDBA74;}'
    + '#yr-ov .yr-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;}#yr-ov .yr-grid div{background:rgba(255,255,255,.1);border-radius:16px;padding:12px;}#yr-ov .yr-grid b{display:block;font-family:' + BS + ';font-size:40px;font-weight:900;line-height:1;}#yr-ov .yr-grid small{font-size:13px;color:#CBD5E1;}'
    + '#yr-ov .yr-foot{position:relative;display:flex;justify-content:center;padding:0 16px calc(env(safe-area-inset-bottom,0px) + 18px);}#yr-ov .yr-share{border:none;background:#fff;color:#0F172A;border-radius:999px;padding:12px 22px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;}'
    + '#yr-ov .yr-in{animation:yrIn .35s ease-out;}@keyframes yrIn{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}'
    + '@media (prefers-reduced-motion:reduce){#yr-ov .yr-in{animation:none;}#yr-ov .yr-bg{transition:none;}}';
  document.head.appendChild(s);
}
function openYearStory(year){
  _yrCss();
  let D = null; try { D = yrData(state, year); } catch(e) { diagSilent(e, 'year-ui:openYearStory'); }
  if(!D || D.n < 5){ if(typeof showToast === 'function') showToast('Pas encore assez de sorties sur ' + (D ? D.year : 'cette année') + ' pour ta story', 'ℹ️'); return; }
  try { const seen = Object.assign({}, state._yr_seen || {}); if(!seen[D.year]){ seen[D.year] = prTodayIso(); state._yr_seen = seen; if(typeof save === 'function') save(); } } catch(e) { diagSilent(e, 'year-ui:seen'); }
  const name = typeof athleteFirstName === 'function' ? athleteFirstName() : '';
  _yr = { D: D, S: yrSlides(D, name), i: 0, file: null };
  const old = document.getElementById('yr-ov'); if(old) old.remove();
  const ov = document.createElement('div'); ov.id = 'yr-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Ton année ' + D.year);
  ov.innerHTML = '<div class="yr-bg"></div><div class="yr-top">' + _yr.S.map(function(){ return '<span class="yr-seg"><i></i></span>'; }).join('') + '</div>'
    + '<div class="yr-bar"><span>Ton année ' + D.year + '</span><button type="button" class="yr-x" aria-label="Fermer" onclick="yrClose()">×</button></div>'
    + '<div class="yr-main" aria-live="polite"></div><div class="yr-foot"><button type="button" class="yr-share" onclick="yrShare()">📸 Partager cet écran</button></div>';
  ov.addEventListener('click', function(e){
    if(e.target.closest('.yr-x') || e.target.closest('.yr-share')) return;
    const x = e.clientX, w = window.innerWidth || 400; yrGo(x < w * 0.3 ? -1 : 1);
  });
  document.body.appendChild(ov);
  if(!_yr.key){ _yr.key = function(e){ if(!document.getElementById('yr-ov')) return; if(e.key === 'ArrowRight') yrGo(1); else if(e.key === 'ArrowLeft') yrGo(-1); else if(e.key === 'Escape') yrClose(); }; document.addEventListener('keydown', _yr.key); }
  _yrRender();
}
function yrClose(){ const ov = document.getElementById('yr-ov'); if(ov) ov.remove(); if(_yr && _yr.key) document.removeEventListener('keydown', _yr.key); _yr = null; }
function yrGo(k){ if(!_yr) return; const n = _yr.i + k; if(n < 0) return; if(n >= _yr.S.length){ yrClose(); return; } _yr.i = n; _yrRender(); }
function _yrRender(){
  const ov = document.getElementById('yr-ov'); if(!ov || !_yr) return;
  const S = _yr.S[_yr.i], bg = YR_BG[_yr.i % YR_BG.length], E = prEsc;
  ov.querySelector('.yr-bg').style.background = 'radial-gradient(120% 70% at 100% 0%,rgba(253,186,116,.25),rgba(253,186,116,0) 60%),linear-gradient(160deg,' + bg[0] + ',' + bg[1] + ')';
  ov.querySelectorAll('.yr-seg').forEach(function(x, i){ x.classList.toggle('done', i < _yr.i); x.classList.toggle('on', i === _yr.i); });
  let h = '<div class="yr-in"><p class="yr-eb">' + E(S.eb) + '</p><p class="yr-big' + (String(S.big).length > 6 ? ' w' : '') + '" data-count="' + (S.count != null ? S.count : '') + '">' + E(S.big) + '</p>' + (S.unit ? '<p class="yr-unit">' + E(S.unit) + '</p>' : '');
  if(S.sub) h += '<p class="yr-sub">' + E(S.sub) + '</p>';
  if(S.lines && S.lines.length) h += '<ul class="yr-lines">' + S.lines.map(function(l){ return '<li>' + E(l) + '</li>'; }).join('') + '</ul>';
  if(S.chart){ const mx = Math.max.apply(null, S.chart) || 1, top = S.chart.indexOf(mx); h += '<div class="yr-chart">' + S.chart.map(function(v, i){ return '<span><i' + (i === top ? ' class="top"' : '') + ' style="height:' + Math.max(3, Math.round(v / mx * 100)) + 'px"></i>' + YR_MONTHS[i].slice(0, 1).toUpperCase() + '</span>'; }).join('') + '</div>'; }
  if(S.grid) h += '<div class="yr-grid">' + S.grid.map(function(g){ return '<div><b>' + E(g[0]) + '</b><small>' + E(g[1]) + '</small></div>'; }).join('') + '</div>';
  if(S.hint) h += '<p class="yr-hint">' + E(S.hint) + '</p>';
  ov.querySelector('.yr-main').innerHTML = h + '</div>';
  // le grand chiffre compte jusqu'à sa valeur
  const big = ov.querySelector('.yr-big'), to = S.count;
  let reduce = false; try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e) {}
  if(big && to > 1 && !reduce && typeof requestAnimationFrame === 'function'){
    const t0 = Date.now(), dec = to < 100 && to !== Math.round(to);
    const step = function(){ if(!document.body.contains(big)) return; const p = Math.min(1, (Date.now() - t0) / 700), v = to * (1 - Math.pow(1 - p, 3));
      big.textContent = p < 1 ? (dec ? String(Math.round(v * 10) / 10).replace('.', ',') : _yrNum(v)) : S.big; if(p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // image prête tout de suite : le partage part directement du toucher (iOS refuse un partage après une attente)
  try { const url = yrDraw(S, _yr.i, _yr.D).toDataURL('image/png'), bin = atob(url.split(',')[1]), u = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); _yr.url = url; _yr.file = new File([u], 'annee-' + _yr.D.year + '-' + S.k + '.png', { type: 'image/png' }); } catch(e) { _yr.file = null; }
}
function yrShare(){
  if(!_yr) return;
  const f = _yr.file;
  try { if(f && navigator.share && navigator.canShare && navigator.canShare({ files: [f] })){ navigator.share({ files: [f], title: 'Mon année ' + _yr.D.year, text: 'Mon année de course ' + _yr.D.year + ' 🏃' }).catch(function(){}); return; } } catch(e) {}
  if(_yr.url){ const a = document.createElement('a'); a.href = _yr.url; a.download = 'annee-' + _yr.D.year + '.png'; document.body.appendChild(a); a.click(); a.remove(); }
}
// image d'un écran (1080 × 1920), mêmes textes que la story
function yrDraw(S, i, D){
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'); if(!x) return c;
  const bg = YR_BG[i % YR_BG.length], g = x.createLinearGradient(0, 0, 1080, 1920); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  const r = x.createRadialGradient(1080, 0, 0, 1080, 0, 900); r.addColorStop(0, 'rgba(253,186,116,.28)'); r.addColorStop(1, 'rgba(253,186,116,0)'); x.fillStyle = r; x.fillRect(0, 0, 1080, 1920);
  const BS = "'Big Shoulders Display', Manrope, system-ui, sans-serif", fit = function(t, max){ t = String(t); while(t.length > 4 && x.measureText(t).width > max) t = t.slice(0, -2) + '…'; return t; };
  let y = 560;
  x.fillStyle = 'rgba(255,255,255,.78)'; x.font = '800 44px Manrope, system-ui, sans-serif'; x.fillText(fit(String(S.eb).toUpperCase(), 940), 80, y); y += 40;
  const bs = String(S.big).length > 6 ? 170 : 300; x.fillStyle = '#F8FAFC'; x.font = '900 ' + bs + 'px ' + BS; y += bs * 0.9; x.fillText(fit(S.big, 940), 80, y);
  if(S.unit){ y += 80; x.fillStyle = '#FDBA74'; x.font = '800 64px Manrope, system-ui, sans-serif'; x.fillText(S.unit, 80, y); }
  if(S.sub){ y += 100; x.fillStyle = '#E2E8F0'; x.font = '600 50px Manrope, system-ui, sans-serif'; String(S.sub).match(/.{1,34}(\s|$)/g).slice(0, 3).forEach(function(l){ x.fillText(l.trim(), 80, y); y += 66; }); }
  (S.lines || []).slice(0, 5).forEach(function(l){ y += 72; x.fillStyle = '#E2E8F0'; x.font = '600 44px Manrope, system-ui, sans-serif'; x.fillText(fit(l, 920), 80, y); });
  if(S.chart){ const mx = Math.max.apply(null, S.chart) || 1, top = S.chart.indexOf(mx); y += 80; S.chart.forEach(function(v, k){ const hh = Math.max(8, v / mx * 320); x.fillStyle = k === top ? '#FDBA74' : 'rgba(255,255,255,.38)'; x.fillRect(80 + k * 78, y + 320 - hh, 60, hh); }); y += 360; }
  if(S.grid){ y += 60; S.grid.forEach(function(gg, k){ const gx = 80 + (k % 2) * 470, gy = y + Math.floor(k / 2) * 220; x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(gx, gy, 440, 190); x.fillStyle = '#F8FAFC'; x.font = '900 100px ' + BS; x.fillText(gg[0], gx + 30, gy + 110); x.fillStyle = '#CBD5E1'; x.font = '600 40px Manrope, system-ui, sans-serif'; x.fillText(gg[1], gx + 30, gy + 165); }); }
  x.fillStyle = 'rgba(255,255,255,.6)'; x.font = '700 38px Manrope, system-ui, sans-serif'; x.fillText('Mon année de course ' + D.year, 80, 1820);
  return c;
}
