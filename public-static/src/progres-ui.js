// ─── Progrès en 3 cartes (demandé) : niveau, volume, allure EF — un chiffre, une flèche, une phrase ; détail au toucher ───
// Module à la demande (groupe `progres`), chargé à l'ouverture de l'écran Statistiques. Calculs : stProgData (testé).
const SP_FMT = function(v, d){ return String(Math.round(v * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).replace('.', ','); };
function stProgData(st, today){
  st = st || state; today = today || prTodayIso();
  const out = {};
  // 1. niveau (équivalent VDOT) : maintenant vs il y a 4 semaines
  let H = []; try { H = typeof bsLevelHistory === 'function' ? bsLevelHistory(today) : []; } catch(e) { diagSilent(e, 'progres-ui:level'); }
  if(H.length){
    const now = H[H.length - 1].v, prev = H.length >= 5 ? H[H.length - 5].v : null, d = prev != null ? Math.round((now - prev) * 10) / 10 : null;
    let race = null;
    try { const R = typeof prepRace === 'function' ? prepRace() : {}, cat = typeof predRaceCat === 'function' ? predRaceCat(R) : null, P = cat && typeof predRace === 'function' ? predRace(cat, today) : null;
      if(P && P.sec) race = { cat: cat, sec: P.sec }; } catch(e) { diagSilent(e, 'progres-ui:race'); }
    out.level = { v: Math.round(now * 10) / 10, d: d, dir: d == null ? 'flat' : d >= 0.3 ? 'up' : d <= -0.3 ? 'down' : 'flat', race: race,
      t: d == null ? 'Ton niveau d\'après tes courses et tes séances' : d >= 0.3 ? 'En progrès : +' + SP_FMT(d, 1) + ' en 4 semaines' : d <= -0.3 ? 'En baisse : −' + SP_FMT(-d, 1) + ' en 4 semaines' : 'Stable sur 4 semaines' };
  }
  // 2. volume : km par semaine des 4 dernières semaines terminées vs les 4 d'avant
  const done = (st === state && typeof prAllDone === 'function' ? prAllDone(today) : prSessions(st)).filter(function(s){ return s.done && !s.skip && s.date && s.date < prIso(prMonday(today)); });
  const mon0 = prIso(prMonday(today)), wk = [0, 0, 0, 0, 0, 0, 0, 0];
  done.forEach(function(s){ const k = Math.ceil(prDays(s.date, mon0) / 7) - 1; if(k >= 0 && k < 8) wk[k] += +s.km || 0; });   // 0 = semaine dernière
  const a4 = (wk[0] + wk[1] + wk[2] + wk[3]) / 4, b4 = (wk[4] + wk[5] + wk[6] + wk[7]) / 4;
  if(a4 > 0 || b4 > 0){
    const pc = b4 > 0 ? Math.round((a4 / b4 - 1) * 100) : null;
    out.volume = { v: Math.round(a4), pc: pc, weeks: wk.slice(0, 4).reverse().map(function(x){ return Math.round(x); }), dir: pc == null ? 'flat' : pc >= 5 ? 'up' : pc <= -5 ? 'down' : 'flat',
      t: (pc == null ? 'Moyenne des 4 dernières semaines' : (pc > 0 ? '+' : pc < 0 ? '−' : '±') + Math.abs(pc) + ' % par rapport aux 4 semaines d\'avant') };
  }
  // 3. allure EF (sur plat, au frais, FC sous le plafond) : maintenant vs il y a 6 semaines
  let S = null; try { S = typeof bsPaceSeries === 'function' ? bsPaceSeries('ef', '3m', today) : null; } catch(e) { diagSilent(e, 'progres-ui:ef'); }
  const pts = S && S.pts || [];
  if(pts.length){
    const now = pts[pts.length - 1].v, cut = prAddDays(today, -42), old = pts.filter(function(p){ return p.date <= cut; }).pop(), d = old ? now - old.v : null;
    out.ef = { v: now, d: d, max: typeof hrEfMax === 'function' ? hrEfMax(st) : null, dir: d == null ? 'flat' : d <= -3 ? 'up' : d >= 3 ? 'down' : 'flat',
      t: d == null ? 'Allure de tes sorties faciles, FC sous ton plafond' : d <= -3 ? Math.abs(Math.round(d)) + ' s/km plus vite qu\'il y a 6 semaines' : d >= 3 ? Math.round(d) + ' s/km plus lent qu\'il y a 6 semaines' : 'Comme il y a 6 semaines' };
  }
  return out;
}
const SP_ARROW = { up: '↗', down: '↘', flat: '→' };
function stProgFill(){
  const el = typeof document !== 'undefined' && document.getElementById('st-prog'); if(!el) return;
  _spCss();
  let D = {}; try { D = stProgData(state); } catch(e) { diagSilent(e, 'progres-ui:stProgFill'); }
  const card = function(k, lbl, big, unit, x, go){
    return '<button type="button" class="sp-card ' + (x ? x.dir : 'flat') + '" data-k="' + k + '" onclick="' + go + '"><span class="sp-l">' + lbl + '</span><span class="sp-v"><b>' + big + '</b>' + (unit ? '<small>' + unit + '</small>' : '') + '<i aria-hidden="true">' + SP_ARROW[x ? x.dir : 'flat'] + '</i></span><span class="sp-t">' + prEsc(x ? x.t : 'Pas encore assez de séances') + '</span></button>';
  };
  const L = D.level, V = D.volume, F = D.ef;
  const pace = function(v){ return typeof prPace === 'function' ? prPace(v) : v; };
  let h = '<div class="sp-grid">'
    + card('level', 'Niveau', L ? SP_FMT(L.v, 1) : '—', L && L.race ? (L.race.cat === 'Marathon' ? 'marathon' : L.race.cat.toLowerCase()) + ' prévu ' + (typeof prTime === 'function' ? prTime(L.race.sec) : '') : '', L, 'openLevelChart()')
    + card('volume', 'Volume', V ? V.v : '—', 'km / semaine', V, 'stProgGo(\'train\')')
    + card('ef', 'Allure EF', F ? pace(F.v) : '—', F && F.max ? '/km · FC ≤ ' + F.max : '/km', F, 'openPaceChart(\'ef\')');
  let R = null; try { R = injRisk(state); injRiskStore(R); } catch(e) { diagSilent(e, 'progres-ui:injRisk'); }
  h += _irCardHtml(R);
  const LW = state._laws, nL = LW && LW.list ? LW.list.length : 0;
  h += '<button type="button" class="sp-card lwc" data-k="laws" onclick="openLaws()"><span class="sp-l">Ce qui te fait courir vite</span><span class="sp-v"><b>' + (nL || '🧬') + '</b>' + (nL ? '<small>loi' + (nL > 1 ? 's' : '') + '</small>' : '') + '</span><span class="sp-t">' + prEsc(nL ? LW.list[0].t : 'Tes lois personnelles : sommeil, alcool, chaleur, heure, chaussures') + '</span></button>';
  h += '</div>';
  el.innerHTML = h;
  // tout le détail (forme du jour, charge, zones, historique) : replié, ouvert au toucher (gardé sur le téléphone)
  const det = document.getElementById('st-detail'), tg = document.getElementById('st-more-t');
  let openD = false; try { openD = localStorage.getItem('pm_st_more') === '1'; } catch(e) {}
  if(det) det.hidden = !openD; if(tg){ tg.hidden = false; tg.setAttribute('aria-expanded', String(openD)); tg.lastChild.textContent = openD ? ' ▴' : ' ▾'; }
}
function stProgMore(open){
  const det = document.getElementById('st-detail'), tg = document.getElementById('st-more-t'); if(!det) return;
  const o = open == null ? det.hidden : !!open; det.hidden = !o;
  try { localStorage.setItem('pm_st_more', o ? '1' : '0'); } catch(e) {}
  if(tg){ tg.setAttribute('aria-expanded', String(o)); tg.lastChild.textContent = o ? ' ▴' : ' ▾'; }
  if(o && typeof renderStats === 'function' && typeof rendered !== 'undefined'){ rendered.stats = false; }
}
function stProgGo(tab){ stProgMore(true); if(typeof statsTab === 'function') statsTab(tab); const t = document.getElementById('st-tabs'); if(t && t.scrollIntoView) try { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch(e) {} }
function _spCss(){
  if(document.getElementById('sp-css')) return;
  const s = document.createElement('style'); s.id = 'sp-css';
  s.textContent = '.sp-grid{display:flex;flex-direction:column;gap:10px;margin:0 0 12px;}'
    + '.sp-card{display:grid;grid-template-columns:1fr auto;grid-template-areas:"l v" "t v";align-items:center;gap:2px 12px;width:100%;text-align:left;background:#fff;border:1px solid #DCE5F3;border-radius:18px;padding:14px 16px;font:inherit;cursor:pointer;box-shadow:0 1px 3px rgba(15,23,42,.06);}'
    + '.sp-l{grid-area:l;font-size:11.5px;font-weight:900;text-transform:uppercase;letter-spacing:.06em;color:#64748B;}.sp-t{grid-area:t;font-size:13.5px;color:#334155;line-height:1.35;}'
    + '.sp-v{grid-area:v;display:flex;flex-direction:column;align-items:flex-end;}.sp-v b{font-size:30px;font-weight:900;color:#0F172A;font-variant-numeric:tabular-nums;line-height:1;}.sp-v small{font-size:11px;color:#64748B;font-weight:700;margin-top:3px;text-align:right;max-width:140px;}'
    + '.sp-card.ir .sp-v b{font-size:22px;}.sp-card.ir.low{border-color:#BBF7D0;}.sp-card.ir.low .sp-v b{color:#16A34A;}.sp-card.ir.mid{border-color:#FED7AA;background:#FFFBF5;}.sp-card.ir.mid .sp-v b{color:#D97706;}.sp-card.ir.high{border-color:#FECACA;background:#FEF2F2;}.sp-card.ir.high .sp-v b{color:#DC2626;}'
    + '.ir .ros-head{background:linear-gradient(135deg,#B91C1C,#7F1D1D);}.ir-top{position:relative;overflow:hidden;background:#fff;border:1px solid #DCE5F3;border-radius:16px;padding:14px 16px 18px;}.ir-top b{display:block;font-size:26px;font-weight:900;color:#0F172A;}.ir-top span{font-size:13px;color:#475569;}.ir-top i{position:absolute;left:0;bottom:0;height:5px;background:#16A34A;}.ir-top.mid i{background:#F59E0B;}.ir-top.high i{background:#DC2626;}.ir-top.high b{color:#DC2626;}.ir-top.mid b{color:#D97706;}'
    + '.ir-sec{margin:16px 2px 8px;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#64748B;}.ir-list{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:4px 12px;}.ir-list p{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 10px;margin:0;padding:9px 0;border-bottom:1px solid #EEF2F7;font-size:14px;color:#0F172A;}.ir-list p:last-child{border-bottom:none;}.ir-list b{color:#DC2626;}.ir-list small{flex-basis:100%;font-size:12px;color:#64748B;}'
    + '.ir-card{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:12px 14px;font-size:14px;color:#334155;line-height:1.45;}.ir-card b{display:block;color:#0F172A;}.ir-card span{font-size:13px;color:#16A34A;font-weight:800;}.ir-ok{font-size:14px;color:#16A34A;font-weight:700;margin:0;}'
    + '.ir-go{width:100%;margin:10px 0 0;border:none;background:#DC2626;color:#fff;border-radius:12px;padding:12px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;}.ir-note{margin:16px 2px 0;font-size:12px;color:#64748B;line-height:1.45;}'
    + '.sp-v i{font-style:normal;font-size:18px;font-weight:900;margin-top:2px;color:#94A3B8;}.sp-card.up .sp-v i{color:#16A34A;}.sp-card.down .sp-v i{color:#DC2626;}.sp-card.up{border-color:#BBF7D0;}';
  document.head.appendChild(s);
}

// ─── Prévoir les blessures (demandé) : risque à 2 semaines, appris sur TON historique ───
// Signaux sur une fenêtre autour du jour d (passé + séances prévues des 7 jours) : charge de la semaine vs ton habitude (load),
// semaine à venir chargée (plan), sortie longue très lourde (long), séances dures rapprochées (hard), douleur récente (pain) ;
// signaux du jour seulement : récupération basse (rec), alcool (alc), chaussures en fin de vie (shoe), foulée qui se dégrade (stride).
// Épisodes passés = douleur gênante ou forte, ou arrêt de 10 jours (hors repos après une course). Poids = poids de départ × risque
// relatif observé dans ton historique (rapproché du départ tant qu'il y a peu de semaines).
const IR_PRIOR = { load: 16, plan: 10, long: 9, hard: 9, pain: 22, rec: 9, alc: 5, shoe: 6, stride: 9 };
const IR_LBL = { load: 'Charge de la semaine au-dessus de ton habitude', plan: 'Semaine à venir plus chargée que d\'habitude', long: 'Sortie longue très lourde pour ton volume',
  hard: 'Séances dures rapprochées', pain: 'Douleur récente', rec: 'Récupération basse ces dernières nuits', alc: 'Alcool ces derniers jours', shoe: 'Chaussures en fin de vie', stride: 'Foulée qui se dégrade' };
function _irPainLvl(p){ return p && p.pain ? +(p.pain.level || p.pain) || 0 : 0; }
// séances (faites, et prévues pour le présent) → signaux actifs au jour d
function irFeatures(L, d){
  const inW = function(a, b){ return L.filter(function(s){ return s.date >= prAddDays(d, a) && s.date <= prAddDays(d, b); }); };
  const km = function(A){ return A.reduce(function(t, s){ return t + (+s.km || 0); }, 0); };
  const acute = km(inW(-6, 0)), chronic = km(inW(-27, 0)) / 4, next = km(inW(1, 7)), F = {};
  if(chronic >= 10 && acute >= chronic * 1.3) F.load = Math.round(acute / chronic * 100) / 100;
  if(chronic >= 10 && next >= chronic * 1.3) F.plan = Math.round(next / chronic * 100) / 100;
  const lg = inW(-6, 7).filter(function(s){ return s.type === 'long'; }).reduce(function(m, s){ return Math.max(m, +s.km || 0); }, 0);
  if(lg >= 18 && chronic >= 10 && lg >= chronic * 0.6) F.long = lg;
  const hd = inW(-3, 3).filter(function(s){ return s.type === 'tempo' || s.type === 'frac' || s.type === 'race'; }).length;
  if(hd >= 3) F.hard = hd;
  const pn = inW(-13, 0).reduce(function(m, s){ return Math.max(m, _irPainLvl(s.perf)); }, 0);
  if(pn >= 1) F.pain = pn;
  return F;
}
// intensité d'un signal (1 = au seuil marquant) : la charge à 1,3 × ton habitude pèse moins qu'à 1,6 ×
function irIntensity(k, v){
  if(k === 'load' || k === 'plan') return Math.max(0.5, Math.min(1.5, (v - 1) / 0.4));
  if(k === 'hard') return Math.min(1.5, (v - 2) / 1);
  if(k === 'pain') return v >= 2 ? 1.3 : 1;
  return 1;
}
// épisodes : douleur gênante / forte, ou 10 jours sans courir (sauf après une course)
function irEvents(done){
  const E = [];
  done.forEach(function(s, i){
    if(_irPainLvl(s.perf) >= 2) E.push({ date: s.date, k: 'pain', zone: s.perf.pain && s.perf.pain.zone || '' });
    const n = done[i + 1]; if(n && prDays(s.date, n.date) >= 10 && s.type !== 'race' && !done.slice(Math.max(0, i - 3), i + 1).some(function(x){ return x.type === 'race'; })) E.push({ date: prAddDays(s.date, 1), k: 'gap', days: prDays(s.date, n.date) });
  });
  return E.filter(function(e, i, A){ return !A.some(function(f, j){ return j < i && Math.abs(prDays(f.date, e.date)) < 14; }); });
}
// poids appris : risque relatif (épisode dans les 14 jours) de chaque signal, semaine par semaine de ton historique
function irLearn(done, E, today){
  const W = {}, first = done.length ? done[0].date : today;
  Object.keys(IR_PRIOR).forEach(function(k){ W[k] = { w: IR_PRIOR[k], n: 0, rr: null }; });
  if(!E.length) return { W: W, weeks: 0 };
  const C = {}; let weeks = 0;
  for(let d = prAddDays(first, 27); d <= prAddDays(today, -14); d = prAddDays(d, 1)){   // chaque jour (une fenêtre par semaine ratait les fins de semaine)
    const F = irFeatures(done.filter(function(s){ return s.date <= prAddDays(d, 7); }), d), ev = E.some(function(e){ return e.date > d && e.date <= prAddDays(d, 14); });
    weeks += 1 / 7;
    ['load', 'plan', 'long', 'hard', 'pain'].forEach(function(k){ const c = C[k] = C[k] || [0, 0, 0, 0]; if(F[k] != null){ c[0]++; if(ev) c[1]++; } else { c[2]++; if(ev) c[3]++; } });
  }
  Object.keys(C).forEach(function(k){
    const c = C[k]; if(!c[0] || !c[2]) return;
    const rr = Math.max(0.3, Math.min(3, ((c[1] + 0.5) / (c[0] + 1)) / ((c[3] + 0.5) / (c[2] + 1)))), n = c[0] / 7;   // en semaines
    W[k] = { w: Math.round(IR_PRIOR[k] * (6 + n * rr) / (6 + n)), n: Math.round(n * 10) / 10, rr: Math.round(rr * 10) / 10 };
  });
  return { W: W, weeks: Math.round(weeks) };
}
function injRisk(st, today){
  st = st || state; today = today || prTodayIso();
  const done = (st === state && typeof prAllDone === 'function' ? prAllDone(today) : prSessions(st)).filter(function(s){ return s.done && !s.skip && s.date && s.date <= today && s.perf; })
    .map(function(s){ return { date: s.date, km: +s.km || 0, type: s.type, perf: s.perf, title: s.title }; }).sort(function(a, b){ return a.date.localeCompare(b.date); });
  if(done.length < 6) return null;
  const plan = prSessions(st).filter(function(s){ return !s.done && !s.skip && s.date && s.date >= today && prDays(today, s.date) <= 7 && s.type !== 'rest'; })
    .map(function(s){ return { date: s.date, km: +s.kmPlan || 0, type: s.type, perf: null, key: s.key, title: s.title }; });
  const E = irEvents(done), Lr = irLearn(done, E, today), W = Lr.W;
  // risque à 2 semaines : signaux d'aujourd'hui et de dans 4 jours (séances prévues comprises)
  const both = function(P){ const all = done.concat(P), A = irFeatures(all, today), B = irFeatures(all, prAddDays(today, 4)); ['load', 'long', 'hard'].forEach(function(k){ if(B[k] != null && (A[k] == null || B[k] > A[k])) A[k] = B[k]; }); return A; };
  const F = both(plan);
  // signaux du jour
  const rc = ((st.whoop_data && st.whoop_data.recoveries) || []).filter(function(r){ return r && r.date && r.score != null && r.date <= today && prDays(r.date, today) <= 3; });
  if(rc.length >= 2 && rc.reduce(function(a, r){ return a + r.score; }, 0) / rc.length < 40) F.rec = Math.round(rc.reduce(function(a, r){ return a + r.score; }, 0) / rc.length);
  const A = st._alcohol || {}; let al = 0; for(let i = 0; i < 3; i++){ const x = A[prAddDays(today, -i)]; if(x && x.l) al += +x.l; } if(al >= 8) F.alc = al;
  const bs = st._body_signals; if(bs && bs.level && bs.level !== 'ok' && bs.at && prDays(bs.at, today) <= 3) F.stride = bs.level;
  try { if(typeof getShoes === 'function' && typeof shoeKmTotal === 'function'){ const old = getShoes().filter(function(sh){ return !sh.retired && sh.max && shoeKmTotal(sh.name) >= sh.max; }); if(old.length && plan.some(function(s){ const x = JSON.parse(st[s.key] || '{}'); return x.shoe && old.some(function(o){ return o.name === x.shoe; }); })) F.shoe = old[0].name; } } catch(e) { diagSilent(e, 'progres-ui:shoe'); }
  const keys = Object.keys(F), sc = function(F2){ return Math.min(95, Math.round(6 + Object.keys(F2).reduce(function(t, k){ return t + (W[k] ? W[k].w : IR_PRIOR[k]) * irIntensity(k, F2[k]); }, 0))); };
  const score = sc(F);
  const level = score >= 50 ? 'high' : score >= 25 ? 'mid' : 'low';
  const factors = keys.map(function(k){ return { k: k, t: IR_LBL[k], w: Math.round((W[k] ? W[k].w : IR_PRIOR[k]) * irIntensity(k, F[k])), v: F[k], learned: W[k] && W[k].rr != null ? W[k].rr : null }; }).sort(function(a, b){ return b.w - a.w; });
  // épisode semblable : celui dont les signaux d'avant ressemblent le plus à ceux d'aujourd'hui
  let like = null;
  E.forEach(function(e){ const Fe = irFeatures(done.filter(function(s){ return s.date < e.date; }), prAddDays(e.date, -1)), common = keys.filter(function(k){ return Fe[k] != null; });
    if(common.length && (!like || common.length > like.common.length)) like = { date: e.date, k: e.k, zone: e.zone, days: e.days, common: common }; });
  // ajustement qui fait le plus baisser le risque : alléger la plus grosse séance à venir qui nourrit un signal
  let adv = null;
  const nextLong = plan.filter(function(s){ return s.type === 'long'; }).sort(function(a, b){ return b.km - a.km; })[0], nextHard = plan.filter(function(s){ return s.type === 'tempo' || s.type === 'frac'; })[0];
  const sim = function(p2){ const F2 = both(p2); Object.keys(F).forEach(function(k){ if(['rec', 'alc', 'shoe', 'stride'].indexOf(k) >= 0) F2[k] = F[k]; }); return sc(F2); };
  if(level !== 'low'){
    const C = [];
    if(nextLong){ const km2 = Math.max(8, Math.round(nextLong.km * 0.75)); C.push({ kind: 'long', key: nextLong.key, date: nextLong.date, title: nextLong.title, from: nextLong.km, to: km2, t: 'Raccourcis ta sortie longue du ' + _irDay(nextLong.date) + ' : ' + nextLong.km + ' → ' + km2 + ' km',
      score: sim(plan.map(function(s){ return s === nextLong ? Object.assign({}, s, { km: km2 }) : s; })) }); }
    if(nextHard){ C.push({ kind: 'hard', key: nextHard.key, date: nextHard.date, title: nextHard.title, from: nextHard.km, to: Math.max(5, Math.round(nextHard.km * 0.8)), t: 'Remplace « ' + nextHard.title + ' » du ' + _irDay(nextHard.date) + ' par un footing facile',
      score: sim(plan.map(function(s){ return s === nextHard ? Object.assign({}, s, { type: 'ef', km: Math.max(5, Math.round(s.km * 0.8)) }) : s; })) }); }
    C.sort(function(a, b){ return a.score - b.score; });
    if(C.length && C[0].score < score) adv = C[0];
    else if(F.pain) adv = { kind: 'pain', t: 'Garde des footings faciles tant que la douleur est là, et parles-en au Coach', score: score };
    else if(F.rec || F.alc) adv = { kind: 'sleep', t: 'Dors un peu plus ces prochains soirs et reste sur des séances faciles', score: score };
  }
  return { date: today, score: score, level: level, factors: factors, like: like, adv: adv, events: E.length, weeks: Lr.weeks, learned: Object.keys(W).filter(function(k){ return W[k].rr != null; }).length };
}
const _irDay = function(d){ return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }); };
const IR_LEVEL = { low: 'Faible', mid: 'Modéré', high: 'Élevé' };
// gardé chaque jour pour l'accueil et le Coach (le serveur le recalcule la nuit)
function injRiskStore(R){
  if(!R || (typeof _prepView !== 'undefined' && _prepView)) return;
  const v = { date: R.date, score: R.score, level: R.level, top: R.factors[0] ? R.factors[0].t : '', adv: R.adv ? R.adv.t : '' };
  if(JSON.stringify(v) === JSON.stringify(state._inj_risk || null)) return;
  state._inj_risk = v; if(typeof dbRef !== 'undefined' && dbRef) dbRef.child('_inj_risk').set(v).catch(function(){});
}
function _irCardHtml(R){
  if(!R) return '';
  return '<button type="button" class="sp-card ir ' + R.level + '" data-k="inj" onclick="openInjuryRisk()"><span class="sp-l">Risque de blessure · 2 semaines</span><span class="sp-v"><b>' + IR_LEVEL[R.level] + '</b><small>' + R.score + ' / 100</small></span><span class="sp-t">'
    + prEsc(R.factors[0] ? R.factors[0].t + (R.factors.length > 1 ? ' + ' + (R.factors.length - 1) + ' autre' + (R.factors.length > 2 ? 's' : '') : '') : 'Aucun signal en ce moment') + '</span></button>';
}
function openInjuryRisk(){
  _spCss();
  let R = null; try { R = injRisk(state); injRiskStore(R); } catch(e) { diagSilent(e, 'progres-ui:openInjuryRisk'); }
  if(!R){ if(typeof showToast === 'function') showToast('Pas encore assez de séances pour estimer le risque', 'ℹ️'); return; }
  const E = prEsc, old = document.getElementById('ir-ov'); if(old) old.remove();
  let h = '<div class="ir-top ' + R.level + '"><b>' + IR_LEVEL[R.level] + '</b><span>' + R.score + ' / 100 · risque sur 2 semaines</span><i style="width:' + R.score + '%"></i></div>';
  h += '<p class="ir-sec">Ce qui pèse aujourd\'hui</p>' + (R.factors.length ? '<div class="ir-list">' + R.factors.map(function(f){ return '<p><span>' + E(f.t) + '</span><b>+' + f.w + '</b>' + (f.learned != null && f.learned >= 1.3 ? '<small>chez toi : ' + String(f.learned).replace('.', ',') + ' fois plus d\'épisodes après</small>' : '') + '</p>'; }).join('') + '</div>' : '<p class="ir-ok">Aucun signal : continue comme ça.</p>');
  if(R.like) h += '<p class="ir-sec">Déjà vu</p><div class="ir-card">Comme avant ' + (R.like.k === 'pain' ? 'ta douleur' + (R.like.zone && R.like.zone !== 'Non précisée' ? ' (' + E(String(R.like.zone).toLowerCase()) + ')' : '') : 'ton arrêt de ' + R.like.days + ' jours') + ' du ' + new Date(R.like.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ' : ' + R.like.common.map(function(k){ return IR_LBL[k].toLowerCase(); }).join(', ') + '.</div>';
  if(R.adv){
    h += '<p class="ir-sec">Ce qui le ferait le plus baisser</p><div class="ir-card"><b>' + E(R.adv.t) + '</b>' + (R.adv.score < R.score ? '<span>Risque ' + R.score + ' → ' + R.adv.score + '</span>' : '') + '</div>';
    if(R.adv.key) h += '<button type="button" class="ir-go" onclick="irApply()">Appliquer (annulable)</button>';
  }
  h += '<p class="ir-note">Appris sur ' + R.weeks + ' semaines de ton historique et ' + R.events + ' épisode' + (R.events > 1 ? 's' : '') + ' (douleur gênante ou arrêt de 10 jours). Ce n\'est pas un avis médical : une douleur qui dure se montre à un professionnel.</p>';
  const ov = document.createElement('div'); ov.id = 'ir-ov'; ov.className = 'ros pe ir';
  ov.innerHTML = '<div class="ros-box" role="dialog" aria-modal="true" aria-labelledby="ir-t"><div class="ros-head"><div class="ros-top"><button type="button" class="ros-x" onclick="document.getElementById(\'ir-ov\').remove()" aria-label="Fermer">×</button><div><p class="ros-eb">Prévention</p><p class="ros-title" id="ir-t">Risque de blessure</p></div></div></div><div class="ros-body">' + h + '</div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
  window._irLast = R;
}
function irApply(){
  const R = window._irLast, A = R && R.adv; if(!A || !A.key) return;
  const s = prSessions(state).filter(function(x){ return x.key === A.key; })[0]; if(!s || s.done) return;
  const ch = A.kind === 'long' ? { key: s.key, w: s.w, date: s.date, field: 'km', title: s.title, type: s.type, before: s.kmPlan, after: A.to, kind: 'injury', reason: 'Risque de blessure : sortie longue raccourcie' }
    : { key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: { t: 'Footing facile', d: "Allure facile, en aisance respiratoire · " + A.to + " km", km: A.to, type: 'ef' }, kind: 'injury', reason: 'Risque de blessure : séance dure remplacée par un footing' };
  if(!prApplyChanges([ch], { kind: 'injury', at: new Date().toISOString() }).n) return;
  save(); if(typeof rendered !== 'undefined'){ rendered.plan = false; } try { if(typeof renderHome === 'function') renderHome(); } catch(e) { diagSilent(e, 'progres-ui:irApply'); }
  if(typeof showToast === 'function') showToast('Plan ajusté · annulable dans « Comprendre ton plan »', '🩹');
  openInjuryRisk(); stProgFill();
}
