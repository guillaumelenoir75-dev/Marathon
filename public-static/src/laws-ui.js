// laws-ui.js — « Ce qui te fait courir vite » : tes lois personnelles (chargé à la demande, groupe `laws`).
// Tout l'historique (prAllDone) croisé avec ce qui entoure chaque sortie : sommeil et récupération WHOOP de la nuit, alcool
// de la veille, température, heure, séance dure la veille, FC au repos du matin, chaussures. Deux mesures :
//  • footings et sorties longues : allure à cœur égal (allure sur plat ramenée à 140 bpm par ta propre pente allure / FC,
//    comparée aux sorties des 4 semaines autour — la forme du moment est retirée), en s/km ;
//  • séances de qualité : part des séances « réussies » (slCheck).
// Une loi = deux groupes assez fournis, un écart assez grand et assez sûr (z) ; confiance solide / probable / à confirmer.
// lwLaws(st, today) → {n, nq, from, laws, pending, today} ; lwStore → state._laws (lu par le Coach) ; openLaws (écran).

const LW_CONF = { solid: 'Solide', likely: 'Probable', hint: 'À confirmer' };
const _lwMed = function(a){ if(!a.length) return null; const b = a.slice().sort(function(x, y){ return x - y; }), m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const _lwMean = function(a){ return a.reduce(function(s, x){ return s + x; }, 0) / a.length; };
const _lwVar = function(a, m){ return a.length > 1 ? a.reduce(function(s, x){ return s + (x - m) * (x - m); }, 0) / (a.length - 1) : 0; };
const _lwQue = function(b){ return /^[aeiouéèh]/i.test(b) ? 'qu\'' + b : 'que ' + b; };
const _lwHm = function(m){ return Math.floor(m / 60) + 'h' + String(Math.round(m % 60)).padStart(2, '0'); };
// heure de la sortie (h) : relevé météo de la séance, sinon heure prévue / heure Strava
function lwHour(s){
  const me = s.perf && s.perf.meteo, h1 = me && /^(\d{1,2})h/.exec(String(me.heure_cible || ''));
  if(h1) return +h1[1];
  const t = /^(\d{1,2}):(\d{2})/.exec(String((s.x && s.x.sched_time) || '')); return t ? +t[1] + +t[2] / 60 : null;
}
// le contexte de chaque jour : nuit, récupération, alcool, FC repos (et sa référence sur 30 jours), séances de la veille
function lwCtx(st, all){
  const sleep = {}, rec = {};
  try { (typeof bsSleepNights === 'function' ? bsSleepNights(null) : []).forEach(function(n){ sleep[n.date] = n.d; if(n.r != null) rec[n.date] = n.r; }); } catch(e) { diagSilent(e, 'laws-ui:lwCtx'); }
  ((st.whoop_data || {}).recoveries || []).forEach(function(r){ if(r && r.date && r.score != null) rec[r.date] = +r.score; });
  const byDate = {}; all.forEach(function(s){ (byDate[s.date] = byDate[s.date] || []).push(s); });
  const rhr = {}; Object.keys(st).forEach(function(k){ const m = /^fc_repos_(\d{4}-\d\d-\d\d)$/.exec(k), v = m && parseInt(st[k], 10); if(m && v >= 30 && v <= 95) rhr[m[1]] = v; });
  const rhrRef = function(d){ const a = []; for(let i = 1; i <= 30; i++){ const v = rhr[prAddDays(d, -i)]; if(v) a.push(v); } return a.length >= 7 ? _lwMed(a) : null; };
  const shoes = {}; try { (JSON.parse(st._shoes || '[]') || []).forEach(function(x){ if(x && x.name) shoes[x.name] = x.short || x.name; }); } catch(e) {}
  return { sleep: sleep, rec: rec, byDate: byDate, rhr: rhr, rhrRef: rhrRef, shoes: shoes,
    alc: function(d){ try { return typeof alcDose === 'function' ? alcDose(d) : null; } catch(e) { return null; } } };
}
const _lwHard = function(s){ return s.type === 'tempo' || s.type === 'frac' || s.type === 'race' || (s.type === 'long' && (+s.km || 0) >= 18); };
// les facteurs : g(s, C) → 'A' (la condition), 'B' (la référence) ou null ; libellés pour la phrase et pour aujourd'hui
const LW_FACTORS = [
  { id: 'sleep', ic: '😴', n: 'Sommeil', A: 'Après une nuit de 7h30 ou plus', B: 'après moins de 7h', g: function(s, C){ const d = C.sleep[s.date]; return d == null ? null : d >= 450 ? 'A' : d < 420 ? 'B' : null; },
    now: function(C, t){ const d = C.sleep[t]; return d == null ? null : { g: d >= 450 ? 'A' : d < 420 ? 'B' : null, v: 'nuit de ' + _lwHm(d) }; } },
  { id: 'rec', ic: '💚', n: 'Récupération', A: 'Avec une récupération WHOOP de 67 % ou plus', B: 'sous 50 %', g: function(s, C){ const r = C.rec[s.date]; return r == null ? null : r >= 67 ? 'A' : r < 50 ? 'B' : null; },
    now: function(C, t){ const r = C.rec[t]; return r == null ? null : { g: r >= 67 ? 'A' : r < 50 ? 'B' : null, v: 'récupération ' + Math.round(r) + ' %' }; } },
  { id: 'alc', ic: '🍷', n: 'Alcool', A: 'Le lendemain d\'une soirée arrosée (3/10 et plus)', B: 'après une soirée sans alcool', g: function(s, C){ const a = C.alc(s.date); return a == null ? null : a >= 3 ? 'A' : a === 0 ? 'B' : null; },
    now: function(C, t){ const a = C.alc(t); return a == null ? null : { g: a >= 3 ? 'A' : a === 0 ? 'B' : null, v: a === 0 ? 'pas d\'alcool hier soir' : 'alcool ' + Math.round(a) + '/10 hier soir' }; } },
  { id: 'heat', ic: '🌡️', n: 'Chaleur', A: 'Au-dessus de 18°', B: 'entre 5 et 14°', g: function(s){ const t = s.perf && s.perf.meteo && s.perf.meteo.temperature; return t == null ? null : t >= 18 ? 'A' : t >= 5 && t <= 14 ? 'B' : null; } },
  { id: 'cold', ic: '🥶', n: 'Froid', A: 'Sous 3°', B: 'entre 5 et 14°', g: function(s){ const t = s.perf && s.perf.meteo && s.perf.meteo.temperature; return t == null ? null : t < 3 ? 'A' : t >= 5 && t <= 14 ? 'B' : null; } },
  { id: 'morning', ic: '🌅', n: 'Le matin', A: 'Le matin (avant 10h)', B: 'le midi (11h-16h)', g: function(s){ const h = lwHour(s); return h == null ? null : h < 10 ? 'A' : h >= 11 && h < 16 ? 'B' : null; } },
  { id: 'evening', ic: '🌆', n: 'Le soir', A: 'Le soir (après 17h)', B: 'le midi (11h-16h)', g: function(s){ const h = lwHour(s); return h == null ? null : h >= 17 ? 'A' : h >= 11 && h < 16 ? 'B' : null; } },
  { id: 'prev', ic: '🔁', n: 'La veille', A: 'Le lendemain d\'une séance dure', B: 'après un jour de repos', easyOnly: true, g: function(s, C){ const p = C.byDate[prAddDays(s.date, -1)] || []; return p.some(_lwHard) ? 'A' : !p.length ? 'B' : null; },
    now: function(C, t){ const p = C.byDate[prAddDays(t, -1)] || []; return { g: p.some(_lwHard) ? 'A' : !p.length ? 'B' : null, v: p.some(_lwHard) ? 'séance dure hier' : !p.length ? 'repos hier' : '' }; } },
  { id: 'rhr', ic: '❤️', n: 'FC au repos', A: 'Quand ta FC au repos du matin est haute (+4 bpm)', B: 'quand elle est normale', g: function(s, C){ const v = C.rhr[s.date], ref = v && C.rhrRef(s.date); return !ref ? null : v >= ref + 4 ? 'A' : v <= ref + 1 ? 'B' : null; },
    now: function(C, t){ const v = C.rhr[t], ref = v && C.rhrRef(t); return !ref ? null : { g: v >= ref + 4 ? 'A' : v <= ref + 1 ? 'B' : null, v: 'FC repos ' + v + ' (habituelle ' + Math.round(ref) + ')' }; } }];
// footings et sorties longues : allure à cœur égal, forme du moment retirée → résidu r (s/km, négatif = plus vite)
function lwEasyPoints(all){
  const pts = [];
  all.forEach(function(s){
    if((s.type !== 'ef' && s.type !== 'long') || !s.perf) return;
    if(typeof vmaIsPart === 'function' && vmaIsPart(s)) return;
    const km = +s.km || +s.kmPlan || 0, hr = +s.perf.hr; if(!(km >= 4) || !(hr >= 100 && hr <= 185)) return;
    const E = typeof prEqPace === 'function' ? prEqPace(s.perf, km) : null; if(!E) return;
    const p = E.raw - E.terrain; if(!(p >= 200 && p <= 480)) return;   // terrain retiré, météo gardée (la chaleur est un facteur)
    pts.push({ s: s, date: s.date, hr: hr, p: p });
  });
  if(pts.length < 12) return [];
  // ta pente allure / FC (s/km par battement), bornée
  const mh = _lwMean(pts.map(function(q){ return q.hr; })), mp = _lwMean(pts.map(function(q){ return q.p; }));
  let sxy = 0, sxx = 0; pts.forEach(function(q){ sxy += (q.hr - mh) * (q.p - mp); sxx += (q.hr - mh) * (q.hr - mh); });
  const b = Math.max(-3, Math.min(-0.3, sxx > 0 ? sxy / sxx : -1.2));
  pts.forEach(function(q){ q.v = q.p - b * (q.hr - 140); });
  pts.forEach(function(q){ const near = pts.filter(function(o){ return o !== q && Math.abs(prDays(o.date, q.date)) <= 28; }).map(function(o){ return o.v; }); if(near.length >= 3) q.r = q.v - _lwMed(near); });
  return pts.filter(function(q){ return q.r != null && Math.abs(q.r) < 60; });
}
// séances de qualité : réussie ou non (slCheck)
function lwQualPoints(all, st){
  return all.map(function(s){
    if((s.type !== 'tempo' && s.type !== 'frac') || s.ext) return null;
    if((typeof vmaIsPart === 'function' && vmaIsPart(s)) || (typeof vmaIsTest === 'function' && vmaIsTest(s))) return null;
    let c = null; try { c = typeof slCheck === 'function' ? slCheck(s, st) : null; } catch(e) { return null; }
    return c && c.verdict ? { s: s, date: s.date, ok: c.verdict === 'ok' ? 1 : 0 } : null;
  }).filter(Boolean);
}
const _lwConf = function(z){ return z >= 2.5 ? 'solid' : z >= 1.8 ? 'likely' : 'hint'; };
function lwLaws(st, today){
  st = st || state; today = today || prTodayIso();
  const all = typeof prAllDone === 'function' ? prAllDone(today) : [], C = lwCtx(st, all);
  const E = lwEasyPoints(all), Q = lwQualPoints(all, st), laws = [], pending = [];
  LW_FACTORS.forEach(function(F){
    // footings : écart d'allure à cœur égal
    const a = [], b = [];
    E.forEach(function(q){ const g = F.g(q.s, C); if(g === 'A') a.push(q.r); else if(g === 'B') b.push(q.r); });
    if(a.length >= 6 && b.length >= 6){
      const ma = _lwMean(a), mb = _lwMean(b), e = ma - mb, se = Math.sqrt(Math.max(25, _lwVar(a, ma)) / a.length + Math.max(25, _lwVar(b, mb)) / b.length), z = Math.abs(e) / se;
      if(Math.abs(e) >= 3 && z >= 1.3) laws.push({ id: F.id + ':easy', f: F.id, ic: F.ic, n: F.n, kind: 'easy', e: Math.round(e), z: Math.round(z * 10) / 10, conf: _lwConf(z), nA: a.length, nB: b.length,
        t: F.A + ' : ' + Math.abs(Math.round(e)) + ' s/km ' + (e < 0 ? 'plus vite' : 'plus lent') + ' à cœur égal ' + _lwQue(F.B) });
    } else pending.push({ f: F.id, ic: F.ic, n: F.n, kind: 'easy', nA: a.length, nB: b.length, need: 6 });
    if(F.easyOnly) return;
    // séances de qualité : part des séances réussies
    const qa = [], qb = [];
    Q.forEach(function(q){ const g = F.g(q.s, C); if(g === 'A') qa.push(q.ok); else if(g === 'B') qb.push(q.ok); });
    if(qa.length >= 4 && qb.length >= 4){
      const pa = _lwMean(qa), pb = _lwMean(qb), p = (pa * qa.length + pb * qb.length) / (qa.length + qb.length), se = Math.sqrt(Math.max(0.04, p * (1 - p)) * (1 / qa.length + 1 / qb.length)), z = Math.abs(pa - pb) / se;
      if(Math.abs(pa - pb) >= 0.15 && z >= 1.3) laws.push({ id: F.id + ':qual', f: F.id, ic: F.ic, n: F.n, kind: 'qual', pa: Math.round(pa * 100), pb: Math.round(pb * 100), z: Math.round(z * 10) / 10, conf: _lwConf(z), nA: qa.length, nB: qb.length,
        t: F.A + ' : séances de qualité réussies ' + Math.round(pa * 100) + ' % du temps, contre ' + Math.round(pb * 100) + ' % ' + F.B });
    }
  });
  // chaussures : chaque paire contre les autres (footings)
  Object.keys(C.shoes).forEach(function(name){
    const a = [], b = []; E.forEach(function(q){ const sh = q.s.x && q.s.x.shoe; if(!sh) return; (sh === name ? a : b).push(q.r); });
    if(a.length < 6 || b.length < 6) return;
    const ma = _lwMean(a), mb = _lwMean(b), e = ma - mb, se = Math.sqrt(Math.max(25, _lwVar(a, ma)) / a.length + Math.max(25, _lwVar(b, mb)) / b.length), z = Math.abs(e) / se;
    if(Math.abs(e) >= 3 && z >= 1.3) laws.push({ id: 'shoe:' + name, f: 'shoe', ic: '👟', n: C.shoes[name], kind: 'easy', e: Math.round(e), z: Math.round(z * 10) / 10, conf: _lwConf(z), nA: a.length, nB: b.length,
      t: 'Avec les ' + C.shoes[name] + ' : ' + Math.abs(Math.round(e)) + ' s/km ' + (e < 0 ? 'plus vite' : 'plus lent') + ' à cœur égal qu\'avec tes autres paires' });
  });
  const rank = { solid: 0, likely: 1, hint: 2 };
  laws.sort(function(x, y){ return rank[x.conf] - rank[y.conf] || y.z - x.z; });
  // aujourd'hui : les lois qui s'appliquent à ta journée
  const tod = [];
  LW_FACTORS.forEach(function(F){
    if(!F.now) return; let v = null; try { v = F.now(C, today); } catch(e) {} if(!v || !v.g) return;
    laws.filter(function(L){ return L.f === F.id; }).forEach(function(L){ tod.push({ id: L.id, g: v.g, v: v.v, L: L }); });
  });
  const first = all.length ? all[0].date : null;
  return { n: E.length, nq: Q.length, from: first, laws: laws, pending: pending.filter(function(p){ return !laws.some(function(L){ return L.f === p.f; }); }), today: tod };
}
// phrase « aujourd'hui » d'une loi : ce qu'elle annonce pour ta séance du jour
function lwTodayLine(T){
  const L = T.L, inA = T.g === 'A';
  if(L.kind === 'easy'){ const s = inA ? L.e : -L.e; return T.v + ' : d\'habitude, ' + Math.abs(s) + ' s/km ' + (s < 0 ? 'plus vite' : 'plus lent') + ' à cœur égal.'; }
  return T.v + ' : tes séances de qualité réussissent ' + (inA ? L.pa : L.pb) + ' % du temps dans ce cas.';
}
// gardé pour le Coach (contexte du chat) : les 8 premières lois
function lwStore(R){
  try {
    if(!R || (typeof _prepView !== 'undefined' && _prepView)) return;
    const v = { at: prTodayIso(), n: R.n, list: R.laws.slice(0, 8).map(function(L){ return { t: L.t, c: LW_CONF[L.conf] }; }) };
    if(JSON.stringify(state._laws || {}) === JSON.stringify(v)) return;
    state._laws = v; if(typeof save === 'function') save();
  } catch(e) { diagSilent(e, 'laws-ui:lwStore'); }
}

// ─── Écran ───────────────────────────────────────────────────────────────────
function _lwCss(){
  if(document.getElementById('lw-css')) return;
  const s = document.createElement('style'); s.id = 'lw-css';
  s.textContent = '.lw .ros-head{background:linear-gradient(135deg,#0F766E,#1E1B4B);}'
    + '.lw-intro{font-size:13.5px;color:#475569;line-height:1.45;margin:0 2px 12px;}'
    + '.lw-sec{margin:16px 2px 8px;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#64748B;}'
    + '.lw-today{background:#F0FDFA;border:1px solid #99F6E4;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:6px;}.lw-today p{margin:0;font-size:14px;color:#134E4A;line-height:1.4;}'
    + '.lw-list{display:flex;flex-direction:column;gap:10px;}'
    + '.lw-card{background:#fff;border:1px solid #DCE5F3;border-radius:16px;padding:14px;display:grid;grid-template-columns:auto 1fr;gap:4px 12px;align-items:start;}'
    + '.lw-ic{grid-row:span 3;font-size:24px;line-height:1;}.lw-big{font-size:26px;font-weight:900;color:#0F172A;font-variant-numeric:tabular-nums;line-height:1.05;}.lw-big small{font-size:13px;font-weight:700;color:#64748B;margin-left:4px;}'
    + '.lw-big.good{color:#047857;}.lw-big.bad{color:#B45309;}.lw-t{font-size:14px;color:#334155;line-height:1.4;}'
    + '.lw-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;color:#64748B;}.lw-c{font-weight:800;border-radius:999px;padding:2px 8px;font-size:11.5px;}'
    + '.lw-c.solid{background:#DCFCE7;color:#166534;}.lw-c.likely{background:#DBEAFE;color:#1E40AF;}.lw-c.hint{background:#F1F5F9;color:#475569;}'
    + '.lw-bars{grid-column:2;display:flex;flex-direction:column;gap:3px;margin-top:4px;}.lw-bar{display:flex;align-items:center;gap:8px;font-size:11.5px;color:#64748B;}.lw-bar i{display:block;height:6px;border-radius:3px;background:#0F766E;}.lw-bar.b i{background:#CBD5E1;}'
    + '.lw-pend{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:4px 14px;}.lw-pend p{display:flex;justify-content:space-between;gap:10px;margin:0;padding:9px 0;border-bottom:1px solid #EEF2F7;font-size:13.5px;color:#334155;}.lw-pend p:last-child{border-bottom:none;}.lw-pend span{color:#64748B;font-size:12.5px;white-space:nowrap;}'
    + '.lw-empty{background:#fff;border:1px dashed #CBD5E1;border-radius:16px;padding:18px;text-align:center;font-size:14px;color:#475569;line-height:1.5;}'
    + '.lw-how{margin:16px 2px 0;font-size:12.5px;color:#64748B;line-height:1.5;}.lw-how summary{cursor:pointer;font-weight:800;color:#334155;}';
  document.head.appendChild(s);
}
function openLaws(){
  _lwCss();
  let R = null; try { R = lwLaws(state); lwStore(R); } catch(e) { diagSilent(e, 'laws-ui:openLaws'); }
  const E = prEsc, old = document.getElementById('lw-ov'); if(old) old.remove();
  let h = '';
  if(!R || (!R.laws.length && R.n < 12)){
    h += '<div class="lw-empty">Il me faut encore quelques sorties avec la FC (au moins 12 footings ou sorties longues) pour trouver tes lois.<br>Chaque séance validée m\'en apprend un peu plus.</div>';
  } else {
    h += '<p class="lw-intro">Tirées de <b>' + R.n + ' footings et sorties longues</b> et <b>' + R.nq + ' séances de qualité</b>' + (R.from ? ' depuis le ' + E(new Date(R.from + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })) : '') + '. Elles s\'affinent à chaque séance.</p>';
    if(R.today.length){ h += '<p class="lw-sec">Aujourd\'hui</p><div class="lw-today">' + R.today.slice(0, 4).map(function(T){ return '<p>' + T.L.ic + ' ' + E(lwTodayLine(T)) + '</p>'; }).join('') + '</div>'; }
    h += '<p class="lw-sec">Tes lois · ' + R.laws.length + '</p>';
    if(!R.laws.length) h += '<div class="lw-empty">Aucune loi nette pour l\'instant : rien ne change vraiment ta façon de courir dans ce que j\'ai pu comparer. Les pistes en cours sont ci-dessous.</div>';
    else h += '<div class="lw-list">' + R.laws.map(function(L){
      const good = L.kind === 'easy' ? L.e < 0 : L.pa > L.pb;
      const big = L.kind === 'easy' ? (L.e > 0 ? '+' : '−') + Math.abs(L.e) + '<small>s/km</small>' : L.pa + ' %<small>vs ' + L.pb + ' %</small>';
      const bars = L.kind === 'qual' ? '<div class="lw-bars"><span class="lw-bar"><i style="width:' + Math.max(4, L.pa) + '%"></i>' + L.pa + ' %</span><span class="lw-bar b"><i style="width:' + Math.max(4, L.pb) + '%"></i>' + L.pb + ' %</span></div>' : '';
      return '<div class="lw-card" data-id="' + E(L.id) + '"><span class="lw-ic" aria-hidden="true">' + L.ic + '</span><span class="lw-big ' + (good ? 'good' : 'bad') + '">' + big + '</span><span class="lw-t">' + E(L.t) + '</span>'
        + '<span class="lw-meta"><span class="lw-c ' + L.conf + '">' + LW_CONF[L.conf] + '</span>' + L.nA + ' séances contre ' + L.nB + '</span>' + bars + '</div>';
    }).join('') + '</div>';
    if(R.pending.length){
      const lab = { sleep: 'nuits de moins de 7h et de plus de 7h30', rec: 'récupérations sous 50 % et au-dessus de 67 %', alc: 'lendemains de soirée et soirées sans alcool', heat: 'sorties au-dessus de 18° et entre 5 et 14°', cold: 'sorties sous 3°', morning: 'sorties le matin et le midi', evening: 'sorties le soir et le midi', prev: 'lendemains de séance dure et de repos', rhr: 'matins à FC repos haute et normale' };
      h += '<p class="lw-sec">En cours d\'apprentissage</p><div class="lw-pend">' + R.pending.filter(function(p){ return p.kind === 'easy'; }).map(function(p){
        return '<p>' + p.ic + ' ' + E(p.n) + '<span>' + Math.min(p.nA, p.need) + '/' + p.need + ' et ' + Math.min(p.nB, p.need) + '/' + p.need + '</span></p>'; }).join('') + '</div>'
        + '<p class="lw-how" style="margin-top:6px;">Il faut au moins 6 sorties de chaque côté pour comparer (par exemple, des ' + E(lab[R.pending[0].f] || 'sorties de chaque sorte') + ').</p>';
    }
  }
  h += '<details class="lw-how"><summary>Comment c\'est calculé</summary>Pour les footings et sorties longues, je prends ton allure sur plat ramenée à la même fréquence cardiaque (140 bpm, avec ta propre pente allure / cœur), puis je la compare aux sorties des 4 semaines autour : ta forme du moment est retirée. Pour les séances de qualité, je compte celles qui sont réussies (tous les blocs dans la fourchette). Une loi n\'apparaît que si l\'écart est assez grand et assez sûr : « Solide » = très peu de chances que ce soit le hasard, « À confirmer » = une piste.</details>';
  const ov = document.createElement('div'); ov.id = 'lw-ov'; ov.className = 'ros pe lw';
  ov.innerHTML = '<div class="ros-box" role="dialog" aria-modal="true" aria-labelledby="lw-t"><div class="ros-head"><div class="ros-top"><button type="button" class="ros-x" onclick="document.getElementById(\'lw-ov\').remove()" aria-label="Fermer">×</button><div><p class="ros-eb">Tes lois personnelles</p><p class="ros-title" id="lw-t">Ce qui te fait courir vite</p></div></div></div><div class="ros-body">' + h + '</div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}
