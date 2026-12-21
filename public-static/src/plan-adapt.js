// ─── Plan qui s'adapte à ce que tu encaisses ───────────────────────────────
// A. Note d'absorption de chaque séance faite (paAbsorb) : allure tenue, FC, effort ressenti, dérive, km, douleur, récup du lendemain
//    → « facile / juste / dur », dans les deux sens (le plan peut monter, pas seulement s'alléger) ; tendance sur 3 semaines (paTrend).
// B. Échelles de progression par famille de séance (paLadderProposals) : la prochaine séance de seuil / fractionné / vitesse /
//    allure course monte d'un palier quand les deux dernières ont été faciles, redescend après une séance dure.
// C. Volume visé selon ton objectif et ton niveau (paGoalPeak, lu par prVolumePlan) ; progression selon la tendance (paProg).
// F. Données de l'écran « Comprendre ton plan » (paEvolution, dessiné par plan-review-ui.js).

// effort ressenti attendu (sur 10) et part de la FC max moyenne attendue sur la séance
const PA_RPE = { ef: [2, 4], long: [3, 5], tempo: [5, 7], frac: [6, 8], race: [8, 10] };
const PA_FAM = { T: 'Seuil / tempo', I: 'Fractionné', R: 'Vitesse', race: 'Allure course' };
const PA_FAM_IC = { T: '🔥', I: '⚡', R: '💨', race: '🎯' };
const PA_REC = { T: '2 min', I: '1\'30', R: '1 min', race: '2 min' };
// paliers : [répétitions, quantité] — même unité que la séance (min ou m) ; une séance garde toujours son unité
const PA_LADDERS = {
  'T|min': [[3, 6], [3, 8], [4, 8], [3, 10], [2, 15], [3, 12], [2, 20]],
  'T|m': [[3, 1600], [2, 2000], [3, 2000], [2, 3000], [3, 3000], [2, 4000], [2, 5000]],
  'I|m': [[8, 400], [6, 600], [5, 800], [6, 800], [5, 1000], [6, 1000], [5, 1200], [4, 1600]],
  'I|min': [[6, 2], [5, 3], [6, 3], [5, 4], [4, 5], [5, 5]],
  'R|m': [[8, 200], [10, 200], [8, 300], [10, 300], [8, 400]],
  'R|min': [[6, 1], [8, 1], [10, 1], [12, 1], [8, 1.5], [10, 1.5]],
  'race|m|5 km': [[6, 800], [5, 1000], [4, 1200], [3, 1600], [3, 2000]],
  'race|m|10 km': [[5, 1000], [4, 1500], [3, 2000], [3, 2500], [2, 3000], [3, 3000]],
  'race|m|Semi-marathon': [[3, 2000], [3, 2500], [3, 3000], [2, 4000], [2, 5000], [3, 4000]],
  'race|m|Marathon': [[3, 3000], [2, 5000], [3, 5000], [2, 8000], [3, 6000], [2, 10000]]
};
const PA_RE = /(\d+)\s*[×x]\s*(\d{1,2}(?:[  ]\d{3})+|\d+(?:[,.]\d+)?)\s*(min|m)\b/i;

// répétitions d'une séance : « 3 × 8 min », « 6 × 1 000 m », « 3 × 3 000 m à AS21 »
function paParseReps(text){
  const m = String(text || '').match(PA_RE); if(!m) return null;
  const q = parseFloat(m[2].replace(/[  ]/g, '').replace(',', '.')), n = +m[1];
  if(!(n >= 1 && n <= 40 && q > 0)) return null;
  return { n: n, q: q, unit: m[3].toLowerCase(), raw: m[0] };
}
function paFam(s){ const it = typeof prIntent === 'function' ? prIntent(s) : null; return it === 'E' ? 'E' : it; }
function paLadderKey(fam, unit, cat){ return fam === 'race' ? 'race|m|' + (PA_LADDERS['race|m|' + cat] ? cat : 'Semi-marathon') : fam + '|' + unit; }
// palier le plus proche (quantité de travail = répétitions × quantité)
function paRung(L, r){
  const w = r.n * r.q; let best = 0, d = Infinity;
  L.forEach(function(x, i){ const e = Math.abs(x[0] * x[1] - w) + (x[1] === r.q ? -0.01 : 0); if(e < d){ d = e; best = i; } });
  return best;
}
const paFmtQ = function(q, unit){ return unit === 'min' ? String(q).replace('.', ',') + ' min' : (q >= 1000 ? Math.floor(q / 1000) + ' ' + String(q % 1000).padStart(3, '0') : String(q)) + ' m'; };

// ─── A. Absorption d'une séance faite ───────────────────────────────────────
function paAbsorb(s, st, opt){
  st = st || state; opt = opt || {};
  if(!s || !s.done || !s.perf || s.type === 'race' || s.type === 'rest' || /demi[- ]?cooper|· test VMA/i.test(s.title || '')) return null;   // test VMA : à fond par définition (et son échauffement / retour au calme)
  const p = s.perf, fam = paFam(s), parts = [];
  const add = function(k, v, t){ parts.push({ k: k, v: v, t: t }); };
  // allure des blocs (séances de qualité), corrigée de la chaleur
  if(fam && fam !== 'E' && s.pace){
    const bl = (p.blocsAllure || p._blocsAuto || []).map(function(b){ const m = String(b).match(/(\d{1,2})['’:](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }).filter(Boolean);
    if(bl.length >= 2){
      const wx = typeof prWxAdjFromMeteo === 'function' ? prWxAdjFromMeteo(p.meteo).pct : 0;
      const avg = bl.reduce(function(a, b){ return a + b; }, 0) / bl.length / (1 + wx / 100);
      if(avg <= s.pace.lo - 3) add('pace', 1, 'blocs à ' + prPace(avg) + ', plus vite que visé (' + s.pace.text.replace(/\s*\/\s*km$/, '') + ')');
      else if(avg > s.pace.hi + 3) add('pace', -1, 'blocs à ' + prPace(avg) + ', plus lents que visé (' + s.pace.text.replace(/\s*\/\s*km$/, '') + ')');
      else add('pace', 0, 'blocs dans l\'allure visée');
    }
  }
  // séance réussie ? (session-lib.js) : blocs manqués, dernier bloc qui a coûté
  if(fam && fam !== 'E' && typeof slCheck === 'function'){
    let C = null; try { C = slCheck(s, st); } catch(e) { C = null; }
    if(C && C.kind === 'blocs'){
      if(C.nDone < C.nPlan * 0.75) add('check', -1, C.nDone + ' blocs faits sur ' + C.nPlan);
      else if(C.fade >= 8 && C.verdict !== 'ok') add('check', -0.5, 'dernier bloc plus lent de ' + C.fade + ' s');
    }
  }
  // FC : endurance sous le plafond = aisance ; séance de qualité au-dessus de 93 % de la FC max = limite
  const hr = parseInt(p.hr) || null;
  if(hr){
    if(fam === 'E'){
      const cap = typeof hrEfMax === 'function' ? hrEfMax(st) : 148, slow = s.pace && p.pace && typeof prPaceSec === 'function' ? prPaceSec(p.pace) > s.pace.hi + 15 : false;
      if(hr <= cap - 6 && !slow) add('hr', 1, 'FC ' + hr + ' bien sous ton plafond d\'endurance (' + cap + ')');
      else if(hr > cap + 3) add('hr', -1, 'FC ' + hr + ' au-dessus de ton plafond d\'endurance (' + cap + ')');
    } else {
      const H = typeof prHrRef === 'function' ? prHrRef(st, [], opt.today || prTodayIso()) : null, max = (H && H.max) || parseInt(st.fc_max) || null;
      if(max && hr > 0.93 * max) add('hr', -1, 'FC moyenne ' + hr + ' (' + Math.round(hr / max * 100) + ' % de ta FC max)');
    }
  }
  // effort ressenti vs attendu
  const rpe = parseInt(p.rpe) || null, R = s.type === 'long' && paLongRaceKm(s.detail) ? [4, 7] : paRpeRange(s.type);   // longue avec allure course : plus d'effort attendu ; sinon ton effort habituel (historique)
  if(rpe && R){
    if(rpe < R[0]) add('rpe', 1, 'effort ' + rpe + '/10 (attendu ' + R[0] + '-' + R[1] + ')');
    else if(rpe >= R[1] + 2) add('rpe', -1, 'effort ' + rpe + '/10 (attendu ' + R[0] + '-' + R[1] + ')');
    else if(rpe === R[1] + 1) add('rpe', -0.5, 'effort ' + rpe + '/10, un peu au-dessus de l\'attendu');
    else add('rpe', 0, 'effort ' + rpe + '/10, comme attendu');
  }
  // dérive cardiaque (endurance avec splits Strava)
  if(fam === 'E'){
    const sp = ((p.strava || {}).splits || []).filter(function(x){ return x.allure && x.fc && x.distanceKm >= 0.9; });
    if(sp.length >= 6 && typeof prPaceSec === 'function'){
      const body = sp.slice(1), h = Math.floor(body.length / 2);
      const eff = function(a){ const v = a.map(function(x){ const sec = +x.gap >= 120 && +x.gap <= 900 ? +x.gap : prPaceSec(x.allure); return sec ? (1000 / sec) / x.fc : null; }).filter(Boolean); return v.length ? v.reduce(function(a, b){ return a + b; }, 0) / v.length : null; };
      const e1 = eff(body.slice(0, h)), e2 = eff(body.slice(h));
      if(e1 && e2){ const d = (e1 - e2) / e1 * 100;
        if(d < 3) add('drift', 0.5, 'dérive cardiaque ' + Math.round(d * 10) / 10 + ' %, très stable');
        else if(d > 8) add('drift', -1, 'dérive cardiaque ' + Math.round(d) + ' %');
        else if(d > 5) add('drift', -0.5, 'dérive cardiaque ' + Math.round(d) + ' %'); }
    }
  }
  // séance écourtée
  if(s.kmPlan > 0 && s.km > 0 && s.km < s.kmPlan * 0.85) add('km', -1, Math.round(s.km * 10) / 10 + ' km sur ' + s.kmPlan + ' prévus');
  // douleur
  const pain = p.pain && p.pain.level ? +p.pain.level : 0;
  if(pain >= 2) add('pain', -2, 'douleur ' + (pain >= 3 ? 'forte' : 'gênante'));
  else if(pain === 1) add('pain', -0.5, 'petite gêne');
  // récupération WHOOP le lendemain (séances exigeantes)
  if(s.date && (fam !== 'E' || s.type === 'long')){
    const next = typeof prAddDays === 'function' ? prAddDays(s.date, 1) : null;
    const r = (((st.whoop_data || {}).recoveries) || []).filter(function(x){ return x && x.date === next && x.score != null; })[0];
    if(r && !(typeof alcRunAffected === 'function' && st === state && alcRunAffected(next))){
      if(r.score < 34) add('whoop', -0.5, 'récup du lendemain ' + r.score + ' %');
      else if(r.score >= 67) add('whoop', 0.5, 'récup du lendemain ' + r.score + ' %');
    }
  }
  if(!parts.length) return { key: s.key, date: s.date, title: s.title, type: s.type, fam: fam, score: 0, margin: 0, verdict: null, parts: parts };
  const score = parts.reduce(function(a, x){ return a + x.v; }, 0);
  const margin = parts.filter(function(x){ return x.k === 'rpe' || x.k === 'hr' || x.k === 'drift'; }).reduce(function(a, x){ return a + x.v; }, 0);
  const worst = Math.min.apply(null, parts.map(function(x){ return x.v; }));
  const verdict = score >= 1 && worst > -1 ? 'easy' : score <= -1 || worst <= -2 ? 'hard' : 'ok';
  return { key: s.key, date: s.date, title: s.title, type: s.type, fam: fam, score: Math.round(score * 10) / 10, margin: margin, verdict: verdict, parts: parts };
}
const PA_VERDICT = { easy: ['Facile', '🟢', 'Absorbée facilement'], ok: ['Juste', '🔵', 'Bien dosée'], hard: ['Dure', '🟠', 'Séance dure'] };
// séances faites récentes (toutes prépas) avec leur absorption, la plus récente d'abord
function paRecent(st, today, days){
  st = st || state; today = today || prTodayIso();
  const done = st === state && typeof prAllDone === 'function' ? prAllDone(today) : prSessions(st).filter(function(s){ return s.done; });
  return done.filter(function(s){ return s.done && s.date && s.date <= today && prDays(s.date, today) <= (days || 21) && !s.ext; })
    .sort(function(a, b){ return b.date.localeCompare(a.date); })
    .map(function(s){ return paAbsorb(s, st, { today: today }); }).filter(function(x){ return x && x.verdict; });
}
// tendance sur 3 semaines : facile (le plan peut monter), juste, dure (on ne monte pas)
function paTrend(st, today){
  const L = paRecent(st, today, 21);
  if(!L.length) return { n: 0, mean: 0, verdict: null, list: [] };
  const mean = L.reduce(function(a, x){ return a + x.score; }, 0) / L.length;
  const hard2 = L.slice(0, 2).filter(function(x){ return x.verdict === 'hard'; }).length;
  const easyN = L.filter(function(x){ return x.verdict === 'easy'; }).length;
  const verdict = hard2 >= 2 || mean <= -0.5 ? 'hard' : L.length >= 3 && mean >= 0.6 && easyN >= Math.ceil(L.length / 2) && hard2 === 0 ? 'easy' : 'ok';
  return { n: L.length, mean: Math.round(mean * 100) / 100, verdict: verdict, list: L };
}

// ─── B. Échelles des séances de qualité ─────────────────────────────────────
// prochaine séance de chaque famille (14 jours) : +1 palier après deux séances faciles (ou une facile sans séance dure),
// −1 après une séance dure ; jamais en affûtage, semaine allégée, semaine de course ni pendant la récup d'une course
function paLadderProposals(st, a, pace){
  st = st || state;
  const today = a.opt.today, cat = a.opt.raceCat, W = prWeeks(st, today), raceW = Object.keys(W).map(Number).filter(function(w){ return W[w].race; }).pop();
  const paceBy = {}; (pace || []).forEach(function(p){ if(p.field === 'detail') paceBy[p.key] = p; });
  const hist = (st === state && typeof prAllDone === 'function' ? prAllDone(today) : prSessions(st).filter(function(s){ return s.done; }))
    .filter(function(s){ return s.done && s.date && s.date <= today && prDays(s.date, today) <= 42 && !s.ext && !/^Test\b/i.test(s.title); })
    .sort(function(x, y){ return y.date.localeCompare(x.date); });
  // consignes fixées par le Coach après la dernière course : on n'y touche pas
  const lastRace = a.opt.lastRace && a.opt.lastRace.date, byCoach = {};
  (st._plan_reviews || []).forEach(function(h){ if(h.undone || (lastRace && h.date && h.date < lastRace)) return; (h.changes || []).forEach(function(c){ if(c.src === 'coach') byCoach[c.ref] = 1; }); });
  const out = [], seen = {};
  prSessions(st).filter(function(s){ return !s.done && !s.skip && s.date && s.date >= today && prDays(today, s.date) <= 14 && (s.type === 'tempo' || s.type === 'frac') && !(s.x && s.x.lib); })
    .sort(function(x, y){ return x.date.localeCompare(y.date); }).forEach(function(s){
      const fam = paFam(s); if(!fam || fam === 'E' || seen[fam]) return;
      const r = paParseReps(s.title + ' ' + s.detail); if(!r || !s.pace || /^Test\b/i.test(s.title) || byCoach[s.key]) return;
      seen[fam] = 1;
      const o = W[s.w]; if(!o || o.kind === 'taper' || o.kind === 'recov' || o.race || (raceW != null && raceW - s.w <= 1)) return;
      const key = paLadderKey(fam, r.unit, cat), L = PA_LADDERS[key]; if(!L) return;
      // séances faites de la même famille, avec des répétitions lisibles (même unité)
      const mine = hist.filter(function(x){ return paFam(x) === fam; }).map(function(x){ const rr = paParseReps(x.title + ' ' + x.detail); return rr && rr.unit === r.unit ? { s: x, r: rr, ab: paAbsorb(x, st, { today: today }) } : null; }).filter(Boolean).slice(0, 2);
      if(!mine.length || !mine[0].ab || !mine[0].ab.verdict) return;
      const v0 = mine[0].ab.verdict, v1 = mine[1] && mine[1].ab ? mine[1].ab.verdict : null;
      const adapt = paAdapt(v0, v1, (a.ladderCalib || {}).mode);               // réglage appris : franc / normal / prudent
      if(!adapt) return;
      if(adapt > 0 && a.opt.noFasterUntil && s.date <= a.opt.noFasterUntil) return;           // récup d'une course : on ne monte pas
      if(adapt > 0 && a.opt.noVolumeUp) return;                                               // fatigue WHOOP, douleur, foulée : pas de hausse
      const P = paRung(L, r), Ldone = paRung(L, mine[0].r);
      let to = Math.max(0, Math.min(L.length - 1, Ldone + adapt));
      if(adapt > 0){ if(to <= P) return; to = Math.min(to, P + 2); } else { if(to >= P) return; to = Math.max(to, P - 1); }
      const nr = L[to];
      // allure : celle proposée par le calcul du jour si elle change, sinon la consigne actuelle
      const pp = paceBy[s.key], paceTxt = pp ? pp.pa + ' /km' : s.pace.text, lo = pp ? (prParsePace.apply(null, (pp.pa.match(/(\d{1,2})['’](\d{2})/) || []).slice(1)) || s.pace.lo) : s.pace.lo;
      const hiM = String(paceTxt).match(/[—–-]\s*(\d{1,2})['’](\d{2})/), hi = hiM ? +hiM[1] * 60 + +hiM[2] : lo;
      const mid = (lo + hi) / 2;
      const di = s.detail.search(PA_RE), prefix = di > 0 ? s.detail.slice(0, di) : /^\d+\s*km EF/i.test(s.detail) ? s.detail.split('·')[0].trim() + ' · ' : '3 km EF · ';
      const recM = s.detail.match(/récup[^·|]*/i), rec = recM ? recM[0].trim() : 'récup ' + PA_REC[fam];
      const tag = (s.title + ' ' + s.detail).match(/\b(AS21|AS10|AS42|AS5|AM)\b/i);
      const qTxt = paFmtQ(nr[1], r.unit);
      const per = r.unit === 'm' && fam !== 'T' ? ' (' + prPace(lo * nr[1] / 1000) + (hi !== lo ? ' — ' + prPace(hi * nr[1] / 1000) : '') + ')' : '';
      const title = nr[0] + ' × ' + qTxt + (fam === 'T' ? (/seuil/i.test(s.title) ? ' seuil' : r.unit === 'min' ? ' tempo' : '') : fam === 'race' ? ' à ' + (tag ? tag[1].toUpperCase() : 'allure course') : '');
      const det = prefix + nr[0] + ' × ' + qTxt + (fam === 'race' && tag ? ' à ' + tag[1].toUpperCase() : '') + ' à ' + paceTxt + per + ' · ' + rec;
      const work = function(n, q){ return r.unit === 'm' ? n * q / 1000 : n * q * 60 / mid; };
      const km = Math.max(4, Math.round(s.kmPlan + work(nr[0], nr[1]) - work(r.n, r.q)));
      const why = adapt > 0 ? 'tes ' + (mine.length > 1 && v1 === 'easy' ? 'deux dernières séances' : 'dernière séance') + ' de ' + PA_FAM[fam].toLowerCase() + ' ' + (mine.length > 1 && v1 === 'easy' ? 'ont été faciles' : 'a été facile') + ' (' + mine[0].ab.parts.filter(function(x){ return x.v > 0; }).map(function(x){ return x.t; }).slice(0, 2).join(', ') + ')'
        : 'ta dernière séance de ' + PA_FAM[fam].toLowerCase() + ' a été dure (' + mine[0].ab.parts.filter(function(x){ return x.v < 0; }).map(function(x){ return x.t; }).slice(0, 2).join(', ') + ')';
      out.push({ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, kind: 'ladder', src: 'calcul', fam: fam, delta: to - P, rung: to, rungs: L.length,
        before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: { t: title, d: det, km: km, type: s.type },
        reason: (adapt > 0 ? 'Palier suivant' : 'Palier en dessous') + ' (' + s.title + ' → ' + title + ') : ' + why + '.',
        short: (adapt > 0 ? 'Ça monte : ' : 'On souffle : ') + title + ', car ' + why + '.' });
    });
  return out;
}

// ─── C. Volume visé selon l'objectif et le niveau ───────────────────────────
// km/semaine au pic qu'une prépa demande pour viser ce niveau (repères Daniels / Pfitzinger, prudents)
const PA_GOAL_PEAK = { '5 km': [30, 36, 42, 48], '10 km': [35, 42, 50, 56], 'Semi-marathon': [40, 48, 56, 64], 'Marathon': [55, 65, 75, 85] };
function paGoalPeak(cat, vdot, perWeek){
  const T = PA_GOAL_PEAK[cat]; if(!T || !vdot) return null;
  const i = vdot < 45 ? 0 : vdot < 50 ? 1 : vdot < 55 ? 2 : 3;
  // borné par le nombre de séances de course par semaine (~14 km par séance au plus, 17 pour un marathon)
  const cap = perWeek ? perWeek * (cat === 'Marathon' ? 17 : 14) : Infinity;
  return Math.round(Math.min(T[i], cap));
}
// progression hebdomadaire selon la tendance d'absorption (la recette fixe la base)
function paProg(base, trend){
  const v = trend && trend.verdict;
  return v === 'easy' ? Math.min(1.15, base + 0.03) : v === 'hard' ? 1 : base;
}

// ─── 3. Le plan s'évalue lui-même : quand il a fait monter une séance, l'as-tu tenue ? ─────────────────
// changements « palier » (kind ladder, delta > 0) appliqués et non annulés → séance faite sans être dure = réussie
function paLadderCalib(st, today){
  st = st || state; today = today || prTodayIso();
  const byKey = {}; prSessions(st).forEach(function(s){ byKey[s.key] = s; });
  const fams = {}; let n = 0, ok = 0;
  (st._plan_reviews || []).forEach(function(h){ if(h.undone) return; (h.changes || []).forEach(function(c){
    if(c.kind !== 'ladder' || !(c.delta > 0)) return;
    const s = byKey[c.ref]; if(!s || !s.date || s.date > today) return;
    if(!s.done && !s.skip) return;                                         // pas encore jouée
    const ab = s.done ? paAbsorb(s, st, { today: today }) : null, good = !!(s.done && (!ab || ab.verdict !== 'hard'));
    const f = c.fam || paFam(s) || '?'; fams[f] = fams[f] || { n: 0, ok: 0 }; fams[f].n++; if(good) fams[f].ok++;
    n++; if(good) ok++;
  }); });
  // paliers franchis dans tout l'historique (séances pas déjà comptées ci-dessus)
  const seenK = {}; (st._plan_reviews || []).forEach(function(h){ (h.changes || []).forEach(function(c){ if(c.kind === 'ladder' && byKey[c.ref]) seenK[c.ref + '|' + byKey[c.ref].date] = 1; }); });
  const H = st === state && typeof paHist === 'function' ? paHist(today) : null; let hn = 0;
  (H && H.ladder ? H.ladder.list : []).forEach(function(x){
    if(seenK[x.key + '|' + x.date]) return;
    fams[x.fam] = fams[x.fam] || { n: 0, ok: 0 }; fams[x.fam].n++; if(x.ok) fams[x.fam].ok++;
    n++; hn++; if(x.ok) ok++;
  });
  const rate = n ? ok / n : null;
  const mode = n >= 3 && rate >= 0.8 ? 'bold' : n >= 3 && rate <= 0.6 ? 'careful' : 'normal';
  return { n: n, ok: ok, rate: rate, mode: mode, fams: fams, hist: hn };
}
// palier suivant selon les 2 dernières séances et le réglage appris : franc (une séance facile suffit, deux = +2),
// normal (une facile sans dure avant), prudent (deux faciles de suite)
function paAdapt(v0, v1, mode){
  if(v0 === 'hard') return -1;
  if(v0 !== 'easy') return 0;
  if(mode === 'bold') return v1 === 'easy' ? 2 : v1 === 'hard' ? 0 : 1;
  if(mode === 'careful') return v1 === 'easy' ? 1 : 0;
  return v1 !== 'hard' ? 1 : 0;
}

// ─── 1. Sortie longue : l'allure course entre dans la sortie longue, par paliers ───────────────────────
// km à allure course dans la sortie longue (total), à partir de N semaines de la course, jamais en semaine allégée / affûtage
const PA_LONG = { 'Semi-marathon': { tag: 'AS21', steps: [0, 2, 4, 6, 8], weeks: 10, share: 0.45 }, 'Marathon': { tag: 'AM', steps: [0, 3, 6, 10, 14, 16], weeks: 12, share: 0.6 }, '10 km': { tag: 'AS10', steps: [0, 2, 3, 4], weeks: 8, share: 0.3 } };
function paLongRaceKm(text){
  const t = String(text || '');
  const m2 = t.match(/(\d+)\s*[×x]\s*(\d+(?:[,.]\d+)?)\s*km\s*(?:à\s*)?(?:l['’])?(AS21|AS10|AS42|AM)\b/i); if(m2) return +m2[1] * parseFloat(m2[2].replace(',', '.'));
  const m1 = t.match(/(\d+(?:[,.]\d+)?)\s*km\s*(?:à\s*)?(?:l['’])?(AS21|AS10|AS42|AM)\b/i); return m1 ? parseFloat(m1[1].replace(',', '.')) : 0;
}
function paLongProposals(st, a, pace){
  st = st || state;
  const cat = a.opt.raceCat, L = PA_LONG[cat]; if(!L) return [];
  const today = a.opt.today, W = prWeeks(st, today), raceW = Object.keys(W).map(Number).filter(function(w){ return W[w].race; }).pop(); if(raceW == null) return [];
  const m = PR_RACE_M[cat] / 1000, gp = a.opt.goalSec ? a.opt.goalSec / m : a.fit && a.fit.preds && a.fit.preds[cat] ? a.fit.preds[cat] / m : null; if(!gp) return [];
  const s = prSessions(st).filter(function(x){ return x.type === 'long' && !x.done && !x.skip && x.date && x.date >= today && prDays(today, x.date) <= 14 && !(x.x && x.x.lib); }).sort(function(x, y){ return x.date.localeCompare(y.date); })[0];
  if(!s) return [];
  const o = W[s.w], toRace = raceW - s.w;
  if(!o || o.kind === 'recov' || o.kind === 'taper' || o.race || toRace < 2 || toRace > L.weeks) return [];
  if(a.opt.noVolumeUp || (a.opt.noFasterUntil && s.date <= a.opt.noFasterUntil)) return [];
  const last = (st === state && typeof prAllDone === 'function' ? prAllDone(today) : prSessions(st)).filter(function(x){ return x.done && x.type === 'long' && x.date && x.date <= today && prDays(x.date, today) <= 21 && !x.ext; })
    .sort(function(x, y){ return y.date.localeCompare(x.date); }).slice(0, 2).map(function(x){ return { s: x, ab: paAbsorb(x, st, { today: today }) }; });
  if(!last.length || !last[0].ab || !last[0].ab.verdict) return [];
  const rungOf = function(km){ return L.steps.reduce(function(b, k, i){ return k <= km ? i : b; }, 0); };
  const cur = paLongRaceKm(s.detail), P = rungOf(cur), Ldone = rungOf(paLongRaceKm(last[0].s.detail));
  const adapt = paAdapt(last[0].ab.verdict, last[1] && last[1].ab ? last[1].ab.verdict : null, (a.ladderCalib || {}).mode);
  if(!adapt) return [];
  let to = Math.max(0, Math.min(L.steps.length - 1, Ldone + Math.max(-1, Math.min(1, adapt))));   // un palier à la fois depuis la dernière longue faite
  while(to > 0 && L.steps[to] > s.kmPlan * L.share) to--;                    // jamais plus de 45 % de la sortie à allure semi
  if(adapt > 0 ? to <= P : to >= P) return [];
  const q = L.steps[to];
  const pp = (pace || []).filter(function(p){ return p.key === s.key && p.field === 'detail' && typeof p.after === 'string'; })[0];   // nouvelle allure EF du jour gardée
  const base = (pp ? pp.after : s.detail).replace(/\s*·?\s*dont\s+[^·|]*?(AS21|AS10|AS42|AM)[^·|]*/i, '').trim();
  const seg = q >= 6 && cat !== 'Marathon' ? '2 × ' + String(q / 2).replace('.', ',') + ' km à ' + L.tag + ' (récup 1 km EF)' : q + ' km à ' + L.tag;
  const after = q ? base + ' · dont ' + seg + ' en fin de sortie (' + prPace(gp) + '/km)' : base;
  const why = adapt > 0 ? 'ta dernière sortie longue a été facile (' + last[0].ab.parts.filter(function(x){ return x.v > 0; }).map(function(x){ return x.t; }).slice(0, 2).join(', ') + ')'
    : 'ta dernière sortie longue a été dure (' + last[0].ab.parts.filter(function(x){ return x.v < 0; }).map(function(x){ return x.t; }).slice(0, 2).join(', ') + ')';
  return [{ key: s.key, w: s.w, date: s.date, field: 'detail', title: s.title, type: 'long', kind: 'ladder', fam: 'long', src: 'calcul', delta: to - P, rung: to, rungs: L.steps.length,
    before: s.detail, after: after,
    reason: (q > cur ? 'Allure course dans la sortie longue : ' + (cur ? cur + ' → ' : '') + q + ' km' : q ? 'Moins d\'allure course : ' + cur + ' → ' + q + ' km' : 'Sortie longue tout en endurance') + ', car ' + why + '.',
    short: (q > cur ? 'Sortie longue + ' + seg : q ? 'Sortie longue : ' + seg + ' seulement' : 'Sortie longue sans allure course') + ', car ' + why + '.' }];
}

// ─── 2. L'objectif qui se réajuste (toutes les 4 semaines au plus, jamais à moins de 4 semaines de la course) ───
function paGoalCheck(a, st){
  st = st || state;
  const T = a.trajectory, g = a.opt.goalSec, cat = a.opt.raceCat;
  const RU = g ? paGoalRule(st, cat, g, a.opt.today, T) : undefined; if(RU !== undefined) return RU;
  if(!T || !T.race || !g || !PR_RACE_M[cat] || T.race.days < 28) return null;
  const gc = st._goal_check || {}; if(gc.at && prDays(gc.at, a.opt.today) < 28) return null;
  const step = PR_RACE_M[cat] >= 21000 ? 30 : 10, rnd = function(x){ return Math.round(x / step) * step; }, mid = T.race.mid;
  if(mid <= g * 0.985) return { dir: 'up', from: g, to: rnd(mid * 1.005), mid: mid, cat: cat };
  if(mid >= g * 1.03 && T.verdict === 'ambitieux') return { dir: 'down', from: g, to: rnd(mid), mid: mid, cat: cat };
  return null;
}
// règle choisie pour l'objectif (`state._goal_rule` {id, name, date, rows [[temps max de la course repère, objectif]]}) :
// rien avant la course repère, puis l'objectif de la ligne de son temps (une fois répondu, plus rien) ; undefined = pas de règle
function paGoalRule(st, cat, g, today, T){
  const GR = st && st._goal_rule; if(!GR || !GR.date || !Array.isArray(GR.rows) || cat !== 'Marathon') return undefined;
  if(today <= GR.date) return null;
  const s = prSessions(st).filter(function(x){ return x.done && x.x && x.x._season === GR.id; })[0];
  if(!s) return prDays(GR.date, today) > 10 ? undefined : null;
  const t = prTimeSec((s.perf || {}).official || (s.perf || {}).dur); if(!t) return undefined;
  const row = GR.rows.filter(function(r){ return t <= r[0]; })[0]; if(!row) return undefined;
  if((st._goal_check || {}).rule === GR.id || row[1] === g) return null;
  return { dir: row[1] < g ? 'up' : 'down', from: g, to: row[1], mid: T && T.race ? T.race.mid : row[1], cat: cat, rule: { id: GR.id, name: GR.name, t: t } };
}
// « objectif 3h10 (4'30/km) » : objectif écrit dans la consigne de la course, recalé quand l'objectif change (paGoalSet)
function paRaceGoalText(sec, km){ sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60; return 'objectif ' + (h ? h + 'h' + String(m).padStart(2, '0') + (x ? ':' + String(x).padStart(2, '0') : '') : m + ':' + String(x).padStart(2, '0')) + ' (' + prPace(sec / km) + '/km)'; }
function paRaceGoalSync(st, sec){
  const R = typeof prepRace === 'function' ? prepRace() : null; if(!R || !R.date || !R.km) return;
  prSessions(st).forEach(function(s){
    if(s.done || s.type !== 'race' || (s.x && s.x._season) || s.date !== R.date || !/objectif \d+h\d\d(:\d\d)? \(\d+'\d\d\/km\)/.test(s.detail || '')) return;
    let x = null; try { x = JSON.parse(st[s.key]); } catch(e) {} if(!x) return;
    const P = String(x.d || '').split('|'); P[1] = P.slice(1).join('|').replace(/objectif \d+h\d\d(:\d\d)? \(\d+'\d\d\/km\)/, paRaceGoalText(sec, R.km));
    x.d = P[0] + '|' + P[1]; st[s.key] = JSON.stringify(x);
  });
}
const paHms = function(sec){ sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
function paGoalSet(sec, keep){
  const today = prTodayIso(), a = typeof _prReview !== 'undefined' && _prReview && _prReview.a, g = a && a.goalCheck;
  if(keep){ state._goal_check = { at: today, from: g ? g.from : null, to: g ? g.to : null, answer: 'kept' }; if(g && g.rule) state._goal_check.rule = g.rule.id; }
  else {
    const t = paHms(sec); state.target_time = t;
    if(state.onboarding && typeof state.onboarding === 'object') state.onboarding = Object.assign({}, state.onboarding, { target_time: t });
    state._goal_check = { at: today, from: g ? g.from : null, to: sec, answer: 'changed' }; if(g && g.rule) state._goal_check.rule = g.rule.id;
    try { paRaceGoalSync(state, sec); } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'plan-adapt:paGoalSet'); }
  }
  save();
  if(typeof prHistoryChanged === 'function') prHistoryChanged();
  if(typeof showToast === 'function') showToast(keep ? 'Objectif gardé' : 'Nouvel objectif : ' + prTime(sec), '🎯');
  if(typeof openPlanReview === 'function' && document.getElementById('plan-review')){ closePlanReview(); openPlanReview(); }
}

// ─── 5. Ta vraie semaine : les jours où tu fais vraiment tes séances clés ──────────────────────────────
// au moins 3 des 4 dernières séances d'un type faites un même jour de la semaine, différent du jour prévu → séances des 2 prochaines
// semaines déplacées sur ce jour (échangées avec un footing s'il y en a un), sans deux séances dures à moins de 48 h, ni sur une activité fixe
function paHabits(st, today){
  st = st || state; today = today || prTodayIso();
  const out = {};
  ['tempo', 'frac', 'long'].forEach(function(ty){
    const done = prSessions(st).filter(function(s){ return s.done && s.type === ty && s.date && s.date <= today && prDays(s.date, today) <= 70; }).sort(function(a, b){ return b.date.localeCompare(a.date); }).slice(0, 4);
    if(done.length < 3) return;
    const c = {}; done.forEach(function(s){ const d = prWeekday(s.date); c[d] = (c[d] || 0) + 1; });
    const d = +Object.keys(c).sort(function(a, b){ return c[b] - c[a]; })[0];
    if(c[d] >= 3) out[ty] = { day: d, n: c[d], of: done.length };
  });
  return out;
}
const PA_DAYS = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
function paHabitProposals(st, a){
  st = st || state;
  const today = a.opt.today, H = paHabits(st, today), out = [], used = {};
  const all = prSessions(st).filter(function(s){ return !s.done && !s.skip && s.date; });
  const hard = function(s){ return ['tempo', 'frac', 'long', 'race'].indexOf(s.type) >= 0; };
  const fixedHard = function(date){ return typeof cpFixedOn === 'function' ? cpFixedOn(st, prWeekday(date)).some(function(f){ return (f.gap || 0) >= 12; }) : false; };
  Object.keys(H).forEach(function(ty){
    const day = H[ty].day;
    all.filter(function(s){ return s.type === ty && s.date > today && prDays(today, s.date) <= 14 && prWeekday(s.date) !== day && !used[s.key]; }).forEach(function(s){
      const target = prAddDays(s.date, day - prWeekday(s.date)); if(target <= today || fixedHard(target)) return;
      const week = all.filter(function(x){ return x.w === s.w && x.key !== s.key; });
      if(week.some(function(x){ return hard(x) && Math.abs(prDays(x.date, target)) <= 1; })) return;   // 48 h entre deux séances dures
      const there = week.filter(function(x){ return x.date === target; });
      if(there.some(function(x){ return x.type !== 'ef'; })) return;
      const why = 'tu fais tes séances de ce type le ' + PA_DAYS[day] + ' (' + H[ty].n + ' des ' + H[ty].of + ' dernières)';
      const pair = 'habit-' + s.key;
      out.push({ key: s.key, w: s.w, date: s.date, field: 'date', title: s.title, type: s.type, before: s.date, after: target, src: 'calcul', kind: 'habit', pair: there.length ? pair : undefined, reason: 'Déplacée au ' + PA_DAYS[day] + ' : ' + why + '.', short: 'Au ' + PA_DAYS[day] + ', ton jour habituel pour cette séance.' });
      there.forEach(function(x){ used[x.key] = 1; out.push({ key: x.key, w: x.w, date: x.date, field: 'date', title: x.title, type: x.type, before: x.date, after: s.date, src: 'calcul', kind: 'habit', pair: pair, reason: 'Échangée avec ' + s.title + ' (' + why + ').', short: 'Échangée avec ' + s.title + '.' }); });
      used[s.key] = 1;
    });
  });
  return out;
}

// ─── 6. La semaine prochaine préparée (samedi, dimanche) ──────────────────────────────────────────────
function paNextWeek(a, today){
  today = today || a.opt.today;
  const wd = prWeekday(today); if(wd < 6) return null;
  const from = prAddDays(today, 8 - wd), to = prAddDays(from, 6);
  const props = (a.proposals || []).filter(function(p){ return p.date && p.date >= from && p.date <= to; });
  const sess = prSessions(state).filter(function(s){ return s.date && s.date >= from && s.date <= to && !s.skip && s.type !== 'rest'; }).sort(function(x, y){ return x.date.localeCompare(y.date); });
  if(!sess.length) return null;
  let km = sess.reduce(function(x, s){ return x + (s.type === 'race' ? 0 : s.kmPlan); }, 0);
  props.forEach(function(p){ if(p.field === 'km') km += p.after - p.before; else if(p.field === 'session' && p.after) km += (+p.after.km || 0) - (+p.before.km || 0); });
  return { from: from, to: to, km: Math.round(km), props: props, sessions: sess.map(function(s){ const p = props.filter(function(x){ return x.key === s.key; })[0]; return { key: s.key, date: s.date, title: p && p.field === 'session' && p.after ? p.after.t : s.title, km: s.kmPlan, changed: !!p }; }) };
}

// ─── M. Les propositions dites simplement (accueil « Ton plan », MAJ le plan) ──────────────────────────
// sens d'un changement : monte / s'allège / bouge / autre ; phrase courte de ce qui change
function paPaceDelta(p){
  if(p.pb && p.pa && p.delta) return p.delta;
  if(p.field !== 'detail' || typeof PR_PACE_RE === 'undefined') return 0;
  const m1 = String(p.before || '').match(PR_PACE_RE), m2 = String(p.after || '').match(PR_PACE_RE);
  if(!m1 || !m2 || m1[0] === m2[0]) return 0;
  const mid = function(m){ const x = +m[1] * 60 + +m[2], y = m[3] ? +m[3] * 60 + +m[4] : x; return (x + y) / 2; };
  return Math.round(mid(m2) - mid(m1));
}
function paDir(p){
  if(p.kind === 'test' || p.kind === 'vmatest') return 'other';
  if(p.kind === 'pick') return 'lib';
  if(p.kind === 'lib') return p.sub === 'step' ? (p.delta > 0 ? 'up' : 'down') : 'lib';
  if(p.field === 'date') return 'move';
  if(p.field === 'skip') return 'down';
  if(p.field === 'add') return 'up';
  if(p.field === 'km') return +p.after > +p.before ? 'up' : +p.after < +p.before ? 'down' : 'other';
  if(p.kind === 'ladder') return p.delta > 0 ? 'up' : 'down';
  if(p.field === 'session'){
    if(p.kind === 'whoop' || p.kind === 'pain') return 'down';
    const a = +((p.after || {}).km) || 0, b = +((p.before || {}).km) || 0; return a > b ? 'up' : a < b ? 'down' : 'other';
  }
  const d = paPaceDelta(p); return d < 0 ? 'up' : d > 0 ? 'down' : 'other';
}
const PA_DIR = { up: ['↑', 'Ça monte'], down: ['↓', 'On allège'], move: ['⇄', 'Ça bouge'], lib: ['✦', 'Séances de pro'], other: ['•', 'Autres ajustements'] };
function paLine(p){
  const f = p.field, A = p.after || {}, dir = paDir(p);
  const day = function(d){ return typeof prFmtDate === 'function' ? prFmtDate(d, { weekday: 'long' }) : d; };
  let t;
  if(p.kind === 'test') t = 'Test 5 km pour mesurer ton niveau';
  else if(p.kind === 'vmatest') t = 'Test VMA : demi-Cooper (6 min à fond)';
  else if(p.kind === 'pick') t = (p.advice ? (p.sub === 'pro' ? '✦ Pro conseillée : ' : 'Classique conseillée : ') : (p.sub === 'pro' ? 'Version pro : ' : 'Version classique : ')) + (A.t || '');
  else if(p.kind === 'lib') t = p.sub === 'refresh' ? 'Allures recalées sur ton niveau' : (p.sub === 'step' ? (p.delta > 0 ? 'Un cran plus dur : ' : 'Un cran plus facile : ') : 'Devient : ') + (A.t || '');
  else if(f === 'date') t = 'Déplacée au ' + day(p.after);
  else if(f === 'km'){ const d = Math.round((+p.after - +p.before) * 10) / 10; t = (d > 0 ? '+' : '−') + String(Math.abs(d)).replace('.', ',') + ' km · ' + String(p.after).replace('.', ',') + ' km au total'; }
  else if(f === 'session') t = (p.kind === 'ladder' ? (p.delta > 0 ? 'Un cran plus dur : ' : 'Un cran plus facile : ') : p.kind === 'whoop' || p.kind === 'pain' ? 'Remplacée par ' : 'Devient ') + (A.t || 'séance') + (A.km ? ' · ' + A.km + ' km' : '');
  else if(f === 'detail' && p.fam === 'long') t = String(p.short || '').split(', car')[0];
  else if(f === 'skip') t = 'Retirée du plan';
  else if(f === 'add') t = 'Ajoutée : ' + (A.t || 'séance');
  else if(f === 'type') t = 'Devient ' + ((typeof typeLabel !== 'undefined' && typeLabel[p.after]) || p.after);
  else if(f === 'title') t = 'Nouveau nom : ' + p.after;
  else {
    const d = paPaceDelta(p), pa = p.pa || ((String(p.after || '').match(PR_PACE_RE) || [''])[0]).replace(/\s*\/\s*km$/, '');
    t = d ? (d < 0 ? 'Plus rapide de ' : 'Plus lente de ') + Math.abs(d) + ' s/km · ' + pa + '/km' : 'Consigne revue';
  }
  return { dir: dir, t: t };
}
// la raison principale en une phrase (tête de la carte de l'accueil et de MAJ le plan)
function paLead(a){
  const pn = a.internal && a.internal.pains && a.internal.pains[0], f = a.fit || {}, pv = a.planVdotNow || a.planVdot;
  const V = function(x){ return String(Math.round(x * 10) / 10).replace('.', ','); };
  if(pn && pn.level >= 2) return { ic: '🩹', t: 'Douleur signalée : le plan s\'allège quelques jours.' };
  if(a.whoop && a.whoop.tired) return { ic: '😮‍💨', t: 'Récup basse ces nuits : on lève le pied.' };
  if(a.opt && a.opt.postRace) return { ic: '🛌', t: 'Récup après ta course : on reprend doucement.' };
  if(f.vdot && pv && f.vdot - pv >= 1) return { ic: '📈', t: 'Tu as progressé : niveau ' + V(f.vdot) + ', ton plan est à ' + V(pv) + '.' };
  if(a.absorb && a.absorb.verdict === 'easy') return { ic: '💪', t: 'Tes séances passent bien : le plan monte d\'un cran.' };
  if(a.absorb && a.absorb.verdict === 'hard') return { ic: '🧘', t: 'Séances récentes dures : le plan ne monte pas.' };
  if(f.vdot && pv && pv - f.vdot >= 1) return { ic: '🧭', t: 'Ton plan est au-dessus de ton niveau : on le recale.' };
  return (a.proposals || []).length ? { ic: '🔧', t: 'Petits ajustements pour coller à ton niveau.' } : { ic: '✓', t: 'Ton plan est à ton niveau.' };
}
// résumé pour la carte de l'accueil
function planNews(a, st){
  st = st || state;
  const P = (a.proposals || []).slice().sort(function(x, y){ return (x.date || '').localeCompare(y.date || ''); });
  const counts = { up: 0, down: 0, move: 0, lib: 0, other: 0 };
  const nm = function(p){ return typeof normalizeSessionTitle === 'function' ? normalizeSessionTitle(p.title, p.type, typeof p.before === 'string' ? p.before : p.before && p.before.d) || p.title : p.title; };
  const lines = P.map(function(p){ const L = paLine(p); counts[L.dir]++; return { key: p.key, date: p.date, title: nm(p), dir: L.dir, t: L.t, pair: p.pair || null }; })
    .filter(function(x, i, arr){ return !x.pair || arr.findIndex(function(y){ return y.pair === x.pair; }) === i; });   // un échange = une ligne
  const NW = a.nextWeek && st._week_ok !== a.nextWeek.from ? a.nextWeek : null;
  const CV = typeof prCoachVerdict === 'function' ? prCoachVerdict() : null;
  const coach = CV && CV.fresh && !CV.agree && !CV.applied && CV.n ? { n: CV.n, text: CV.text, first: CV.first ? { title: nm(CV.first), date: CV.first.date, t: paLine(CV.first).t } : null } : null;
  const RC = st._hist_recal && !st._hist_recal.undone && st._hist_recal.n && prDays(st._hist_recal.date, a.opt.today) <= 7 ? st._hist_recal : null;
  const RA = st._race_analysis, s0 = st.plan_start_date;
  const carry = s0 && RA && RA.date && RA.date <= s0 && prDays(RA.date, s0) <= 28 && a.opt.today <= prAddDays(s0, 21) ? (RA.name || 'ta dernière course') : null;   // ce que la prépa reprend de la course d'avant
  return { carry: carry, offer: !!a.libOffer, libOn: typeof slLibOnNow === 'function' ? slLibOnNow(st) : !!st._lib_on, coach: coach, coachOk: !!(CV && CV.fresh && CV.agree), recal: RC, n: P.length, lead: paLead(a), counts: counts, lines: lines, goal: a.goalCheck || null, next: NW ? { from: NW.from, km: NW.km, n: NW.props.length } : null,
    green: a.greenLight ? a.greenLight.text : null, unseen: !!P.length && typeof prSig === 'function' && prSig(a.proposals) !== st._review_seen,
    gp: typeof goalProb === 'function' ? goalProb(a, st) : null, small: paSmallNow(st, a.opt.today), calm: paCalm(a, P, coach, a.opt.today), chg: paChgMap(P) };
}
// ─── 5. Un seul rendez-vous par semaine : en semaine, la carte se tait (une ligne) sauf urgence ───
// urgence = douleur, récup basse, le Coach propose autre chose, ou un changement dans les 2 prochains jours ; le samedi et le dimanche, la carte complète
function paCalm(a, P, coach, today){
  if(!today) return false;
  const wd = new Date(today + 'T12:00:00').getDay(); if(wd === 0 || wd === 6) return false;
  if(coach || a.goalCheck) return false;
  const L = paLead(a); if(L.ic === '🩹' || L.ic === '😮‍💨') return false;
  const soon = prAddDays(today, 1);
  return !P.some(function(p){ return p.date && p.date <= soon; });
}
// temps écrit comme l'objectif de l'accueil : « 1h28'30 », « 41'40 »
function gpT(sec){ const t = prTime(sec); return typeof homeTimeTxt === 'function' ? homeTimeTxt(t) : t; }
// probabilité posée dans la carte « Ta course » de l'accueil Piste de nuit (#ph-gp) : l'objectif est écrit juste au-dessus
function gpFill(G){ if(typeof document === 'undefined') return; const el = document.getElementById('ph-gp'); if(!el) return;
  el.innerHTML = G ? '<button type="button" class="ph-why" onclick="openGoalProb()">' + G.p + ' % de chances d\'atteindre ton objectif ›</button>' : ''; }
// ─── 4. Le changement affiché sur la séance : pastille courte « ↑ 3'58/km (−5 s) » ───
function paChip(p){
  const dir = paDir(p), f = p.field, A = p.after || {};
  const day = function(d){ return typeof prFmtDate === 'function' ? prFmtDate(d, { weekday: 'long' }) : d; };
  let t;
  if(p.kind === 'pick') t = p.sub === 'pro' ? (p.advice ? 'Pro conseillée' : 'Version pro') : (p.advice ? 'Classique conseillée' : 'Version classique');
  else if(p.kind === 'lib') t = p.sub === 'refresh' ? 'Allures recalées' : p.sub === 'step' ? (p.delta > 0 ? 'Un cran plus dur' : 'Un cran plus facile') : 'Séance changée';
  else if(p.kind === 'test') t = 'Test 5 km';
  else if(p.kind === 'vmatest') t = 'Test VMA';
  else if(f === 'date') t = 'Déplacée au ' + day(p.after);
  else if(f === 'km'){ const d = Math.round((+p.after - +p.before) * 10) / 10; t = String(p.after).replace('.', ',') + ' km (' + (d > 0 ? '+' : '−') + String(Math.abs(d)).replace('.', ',') + ')'; }
  else if(f === 'skip') t = 'Retirée';
  else if(f === 'session') t = p.kind === 'ladder' ? (p.delta > 0 ? 'Un cran plus dur' : 'Un cran plus facile') : p.kind === 'whoop' || p.kind === 'pain' ? 'Allégée' : 'Séance changée';
  else if(f === 'detail' && p.fam === 'long') t = 'Allure course dans la longue';
  else {
    const d = paPaceDelta(p), pa = p.pa || ((String(p.after || '').match(PR_PACE_RE) || [''])[0]).replace(/\s*\/\s*km$/, '');
    t = d && pa ? pa + '/km (' + (d < 0 ? '−' : '+') + Math.abs(d) + ' s)' : 'Consigne revue';
  }
  return { dir: dir, t: t };
}
function paChgMap(P){ const M = {}; (P || []).forEach(function(p){ if(p.key && !M[p.key]) M[p.key] = paChip(p); }); return M; }
// pastilles posées par l'accueil et le Plan (<span class="pa-chg" data-k>) remplies d'après la dernière analyse ; toucher = MAJ le plan
function paChgFill(){
  if(typeof document === 'undefined') return;
  const M = (_hpCache && _hpCache.n && _hpCache.n.chg) || {};
  if(Object.keys(M).length) _hpCss();
  document.querySelectorAll('.pa-chg[data-k]').forEach(function(el){
    const c = M[el.dataset.k];
    if(!c){ el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false; el.className = 'pa-chg ' + c.dir; el.setAttribute('role', 'button'); el.title = 'Changement proposé : voir et valider';
    el.setAttribute('onclick', 'event.stopPropagation();openPlanReview()');
    el.textContent = (PA_DIR[c.dir] || PA_DIR.other)[0] + ' ' + c.t;
  });
}
// ─── 3. Petits recalages faits pour toi : allure ±5 s/km, ±1 km — appliqués chaque jour (pilote en « auto »), annulables ───
const PA_SMALL_FROM = '2026-11-28', PA_SMALL_PACE = 5, PA_SMALL_KM = 1;
function paIsSmall(p){
  if(!p || !p.key || !p.date || p.held || p.revert || p.pair || p.src === 'coach' || p.type === 'race') return false;
  if(['test', 'ladder', 'pick', 'lib', 'habit', 'whoop', 'pain'].indexOf(p.kind) >= 0) return false;
  if(p.field === 'km'){ const d = Math.abs(+p.after - +p.before); return d > 0 && d <= PA_SMALL_KM; }
  if(p.field === 'detail' && p.fam !== 'long'){ const d = Math.abs(paPaceDelta(p)); return d > 0 && d <= PA_SMALL_PACE; }
  return false;
}
// petits recalages des 4 prochaines semaines ; jamais ce que tu as annulé, ni une séance ajustée il y a moins de 7 jours
function paSmallSel(a, today, st){
  st = st || state;
  const no = {}, since = prAddDays(today, -6), end = prAddDays(today, 27);
  (st._plan_reviews || []).forEach(function(h){ if(h.undone || h.date >= since) (h.changes || []).forEach(function(c){ no[c.ref + '|' + c.field] = 1; }); });
  return ((a && a.proposals) || []).filter(function(p){ return paIsSmall(p) && p.date >= today && p.date <= end && !no[p.key + '|' + p.field] && !(typeof prRevertOf === 'function' && prRevertOf(p)); });
}
function paSmallAuto(){
  try {
    if(typeof state === 'undefined' || !state || !state._plan_engine || (typeof _prepView !== 'undefined' && _prepView) || (typeof _adminPreviewUid !== 'undefined' && _adminPreviewUid) || !window._prPrefetchDone) return null;
    const today = prTodayIso(); if(today < PA_SMALL_FROM || state._small_day === today) return null;
    if((typeof apMode === 'function' ? apMode() : 'auto') !== 'auto') return null;
    const a = prAnalyze(), sel = paSmallSel(a, today), at = new Date().toISOString();
    state._small_day = today;
    if(!sel.length){ save(); return null; }
    const r = prApplyChanges(sel, { kind: 'small', vdot: a.fit && a.fit.vdot, at: at });
    if(r.n){
      const nm = function(p){ return typeof normalizeSessionTitle === 'function' ? normalizeSessionTitle(p.title, p.type, typeof p.before === 'string' ? p.before : '') || p.title : p.title; };
      state._small_auto = { at: at, date: today, n: r.n, list: sel.slice(0, 6).map(function(p){ return { title: nm(p), date: p.date, t: paChip(p).t }; }) };
    }
    save();
    return r.n ? state._small_auto : null;
  } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'plan-adapt:paSmallAuto'); return null; }
}
function paSmallNow(st, today){ const S = st._small_auto; return S && !S.undone && S.n && S.date && prDays(S.date, today) <= 6 ? S : null; }
function paSmallUndo(){
  const S = state._small_auto; if(!S) return;
  const i = (state._plan_reviews || []).findIndex(function(h){ return h.at === S.at && h.kind === 'small'; });
  if(i >= 0 && typeof prUndoReview === 'function') prUndoReview(i);
  state._small_auto = Object.assign({}, S, { undone: true }); save();
  if(typeof renderHome === 'function') try { renderHome(); } catch(e) { diagSilent(e, 'plan-adapt:paSmallUndo'); }
}
// ─── 2. Valider depuis l'accueil : les changements proposés (ceux que MAJ le plan coche d'office), « Annuler » juste après ───
function planCardApply(){
  try {
    const a = prAnalyze(), at = new Date().toISOString(), NW = a.nextWeek;
    const sel = (a.proposals || []).filter(function(p){ return !p.held && !(typeof prRevertOf === 'function' && prRevertOf(p)); });
    const r = sel.length ? prApplyChanges(sel, { kind: 'home', vdot: a.fit && a.fit.vdot, at: at }) : { n: 0 };
    if(NW && state._week_ok !== NW.from) state._week_ok = NW.from;
    if(typeof prSig === 'function') state._review_seen = prSig(a.proposals);
    save();
    if(typeof rendered !== 'undefined'){ rendered.plan = false; rendered.stats = false; }
    if(typeof renderHome === 'function') try { renderHome(); } catch(e) { diagSilent(e, 'plan-adapt:planCardApply'); }
    _hpSnack(r.n ? r.n + ' séance' + (r.n > 1 ? 's' : '') + ' mise' + (r.n > 1 ? 's' : '') + ' à jour' : 'Semaine validée', r.n ? at : null);
    return r.n;
  } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'plan-adapt:planCardApply'); return 0; }
}
function _hpSnack(text, at){
  if(typeof document === 'undefined') return;
  if(typeof _prSnackCss === 'function') _prSnackCss();
  const old = document.getElementById('pr-snack'); if(old) old.remove();
  const el = document.createElement('div'); el.id = 'pr-snack'; el.className = 'pr-snack';
  el.innerHTML = '<span class="pr-snack-t"><b>✓ ' + text + '</b></span>' + (at ? '<button type="button" onclick="planCardUndo(\'' + at + '\')">Annuler</button>' : '');
  document.body.appendChild(el);
  setTimeout(function(){ if(el.parentNode) el.remove(); }, 8000);
}
function planCardUndo(at){
  const i = (state._plan_reviews || []).findIndex(function(h){ return h.at === at && !h.undone; });
  if(i >= 0 && typeof prUndoReview === 'function') prUndoReview(i);
  const el = document.getElementById('pr-snack'); if(el) el.remove();
  if(typeof renderHome === 'function') try { renderHome(); } catch(e) { diagSilent(e, 'plan-adapt:planCardUndo'); }
}
// carte « Ton plan » de l'accueil (#home-plan-card) : calcul gardé tant que les données ne changent pas
// ─── Icônes au trait des écrans du plan (à la place des émojis : même famille, couleur du texte) ───
const PI_PATHS = {
  trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  pulse: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  bars: '<path d="M12 20V10M18 20V4M6 20v-4"/>',
  check: '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><polyline points="22 4 12 14 9 11"/>',
  spark: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
  flask: '<path d="M9 3h6M10 3v6L4 20h16L14 9V3"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  bot: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8V4M9 13v2M15 13v2"/>',
  msg: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'
};
const PI_OF = { '📈': 'trend', '🎯': 'target', '📅': 'cal', '🛌': 'bed', '🗂️': 'layers', '🗂': 'layers', '🔎': 'search', '🎚️': 'sliders', '🕘': 'history', '🪜': 'bars', '📊': 'bars', '✅': 'check', '✓': 'check', '🟢': 'check', '✦': 'spark',
  '🧪': 'flask', '📚': 'book', '🧬': 'repeat', '🤖': 'bot', '💬': 'msg', '⚠️': 'alert', '🩹': 'alert', '😮‍💨': 'heart', '💚': 'heart', '🧘': 'heart', '🧭': 'compass', '🔧': 'tool', '💪': 'zap', '🏁': 'target', '⏸️': 'bed', '🔄': 'repeat', '🐢': 'pulse', '🧱': 'alert' };
// icône au trait d'un émoji connu (sinon l'émoji tel quel)
function piIc(e, cls){ const k = PI_OF[e] || (PI_PATHS[e] ? e : null); if(!k) return e;
  return '<svg class="pi' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PI_PATHS[k] + '</svg>'; }
let _hpCache = null;
function planCardRender(){
  if(typeof document === 'undefined') return;
  const el = document.getElementById('home-plan-card'); if(!el) return;
  const sec = document.getElementById('ph-sec-plan');
  const hide = function(){ el.innerHTML = ''; el.style.display = 'none'; if(sec) sec.style.display = 'none'; _hpCache = null; paChgFill(); };
  if(!state || !state._plan_engine || (typeof _prepView !== 'undefined' && _prepView) || (typeof _adminPreviewUid !== 'undefined' && _adminPreviewUid) || !window._prPrefetchDone || typeof prAnalyze !== 'function') return hide();
  let N;
  try {
    const today = prTodayIso(), R = state._plan_reviews || [], last = R[R.length - 1] || {};
    const key = [today, prDataSig(), R.length, last.at || last.date || '', last.undone ? 1 : 0, state.target_time || '', state._week_ok || '', (state._goal_check || {}).at || '', state._review_seen || '', JSON.stringify(state._hist_recal || null), JSON.stringify(state._small_auto || null), (state._coach_review || {}).at || '', (state._coach_review || {}).applied ? 1 : 0, state._lib_on || '', JSON.stringify(state._lib_offer || null), Object.keys(state).length, typeof _prHistGen !== 'undefined' ? _prHistGen : 0].join('|');
    if(_hpCache && _hpCache.key === key && Date.now() - _hpCache.t < 300000) N = _hpCache.n;
    else { N = planNews(prAnalyze(), state); _hpCache = { key: key, t: Date.now(), n: N };
      try { document.querySelectorAll('.sl-vchip[data-k]').forEach(function(el){ let x = null; try { x = JSON.parse(state[el.dataset.k]); } catch(e) { return; } const h = slChipHtml(x, el.dataset.k); if(h) el.outerHTML = h; }); } catch(e) { diagSilent(e, 'plan-adapt:chips'); } }
  } catch(e) { diagSilent(e, 'plan-adapt:planCardRender'); return hide(); }
  _hpCss(); paChgFill();
  if(N.gp){ gpStore(N.gp); gpFill(N.gp); }
  el.style.display = ''; if(sec) sec.style.display = '';
  const esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const D = function(d){ return d ? prFmtDate(d, { weekday: 'short', day: 'numeric' }).replace('.', '') : ''; };
  const evo = typeof openPlanEvolution === 'function';
  const carry = N.carry && typeof openPlanEvolution === 'function' ? '<div class="hp-rc"><span>' + piIc('🧬') + ' Ta prépa reprend ' + esc(N.carry) + '</span><button type="button" onclick="openPlanEvolution()">Voir</button></div>' : '';
  const G = N.gp, pr = G ? gpTrend(prTodayIso()) : null;
  const gpRow = G ? '<button type="button" class="hp-gp" onclick="openGoalProb()"><span class="hp-gpv ' + (G.p >= 60 ? 'ok' : G.p >= 35 ? 'mid' : 'low') + '">' + G.p + ' %</span><span class="hp-x"><b>de chances d\'atteindre ton objectif</b><small>' + esc(gpT(G.goal)) + ' · prévu ' + esc(gpT(G.time)) + (pr != null && pr !== G.p ? ' · ' + (G.p > pr ? '+' : '−') + Math.abs(G.p - pr) + ' % en 7 jours' : '') + '</small></span><span class="hp-go">›</span></button>' : '';
  const recal = gpRow + carry + (N.recal ? '<div class="hp-rc"><span>' + piIc('🧬') + ' Recalé sur tout ton historique · ' + N.recal.n + ' séance' + (N.recal.n > 1 ? 's' : '') + '</span><button type="button" onclick="paHistUndo()">Annuler</button></div>' : '')
    + (N.small ? '<div class="hp-sm"><span>✓ ' + N.small.n + ' petit' + (N.small.n > 1 ? 's' : '') + ' ajustement' + (N.small.n > 1 ? 's' : '') + ' fait' + (N.small.n > 1 ? 's' : '') + ' pour toi<small>' + esc(N.small.list.slice(0, 2).map(function(x){ return D(x.date) + ' ' + x.title + ' : ' + x.t; }).join(' · ')) + '</small></span><button type="button" onclick="paSmallUndo()">Annuler</button></div>' : '');
  const coachRow = N.coach ? '<button type="button" class="hp-r coach" onclick="openPlanReview()"><i aria-hidden="true">' + piIc('🤖') + '</i><span class="hp-x"><b>Le Coach propose autre chose</b><small>' + esc(N.coach.first ? D(N.coach.first.date) + ' · ' + N.coach.first.title + ' : ' + N.coach.first.t : (N.coach.text || N.coach.n + ' changement' + (N.coach.n > 1 ? 's' : ''))) + '</small></span></button>' : '';
  // la carte dit l'essentiel : la raison, 3 lignes au plus (objectif, Coach, puis les changements les plus proches), un bouton
  if(!N.n && !N.goal && !N.next && !N.coach){
    if(recal){ el.innerHTML = '<section class="hp">' + recal + '<button type="button" class="hp-h" style="margin-top:8px" onclick="' + (evo ? 'openPlanEvolution()' : 'openPlanReview()') + '"><span class="hp-ic ok">✓</span><span class="hp-t"><b>Ton plan est à jour</b><small>' + esc(N.green || N.lead.t) + '</small></span><span class="hp-go">›</span></button></section>'; return; }
    el.innerHTML = '<button type="button" class="hp hp-ok" onclick="' + (evo ? 'openPlanEvolution()' : 'openPlanReview()') + '"><span class="hp-ic ok">✓</span><span class="hp-t"><b>Ton plan est à jour</b><small>' + esc(N.green || N.lead.t) + '</small></span><span class="hp-go">›</span></button>';
    return;
  }
  // en semaine, sans urgence : une ligne, le rendez-vous est le week-end (« Ta semaine prochaine »)
  if(N.calm){
    el.innerHTML = '<section class="hp hp-calm" aria-label="Ton plan">' + recal + '<button type="button" class="hp-h" onclick="openPlanReview()"><span class="hp-ic">' + piIc('📅') + '</span><span class="hp-t"><b>Ton plan</b><small>' + (N.n ? N.n + ' ajustement' + (N.n > 1 ? 's' : '') + ' prêt' + (N.n > 1 ? 's' : '') + ' · rien d\'urgent aujourd\'hui' : esc(N.lead.t)) + '</small></span><span class="hp-go">›</span></button></section>';
    return;
  }
  const rows = [];
  if(N.goal) rows.push('<button type="button" class="hp-r goal" onclick="openPlanReview()"><i aria-hidden="true">' + piIc('🎯') + '</i><span class="hp-x"><b>' + (N.goal.rule ? esc(N.goal.rule.name + ' en ' + prTime(N.goal.rule.t) + ' : ta règle') : N.goal.dir === 'up' ? 'Tu es en avance sur ton objectif' : 'Ton objectif semble loin') + '</b><small>' + esc(prTime(N.goal.from) + ' → ' + prTime(N.goal.to) + ' possible') + '</small></span></button>');
  if(coachRow) rows.push(coachRow);
  N.lines.slice(0, Math.max(1, 3 - rows.length - (N.next ? 1 : 0))).forEach(function(x){
    rows.push('<button type="button" class="hp-r ' + x.dir + '" onclick="openPlanReview()"><i aria-hidden="true">' + PA_DIR[x.dir][0] + '</i><span class="hp-d">' + esc(D(x.date)) + '</span><span class="hp-x"><b>' + esc(x.title) + '</b><small>' + esc(x.t) + '</small></span></button>');
  });
  if(N.next) rows.push('<button type="button" class="hp-r next" onclick="openPlanReview()"><i aria-hidden="true">' + piIc('📅') + '</i><span class="hp-x"><b>Semaine prochaine prête</b><small>' + N.next.km + ' km' + (N.next.n ? ' · ' + N.next.n + ' ajustement' + (N.next.n > 1 ? 's' : '') : '') + (N.coachOk ? ' · relue par le Coach' : '') + ' · à valider</small></span></button>');
  el.innerHTML = '<section class="hp" aria-label="Ton plan">' + recal
    + '<button type="button" class="hp-h" onclick="openPlanReview()"><span class="hp-ic">' + piIc(N.lead.ic) + '</span><span class="hp-t"><b>' + (N.n ? 'Ton plan s\'adapte' : 'Ton plan') + (N.unseen ? ' <em class="hp-new">Nouveau</em>' : '') + '</b><small>' + esc(N.lead.t) + '</small></span></button>'
    + '<div class="hp-l">' + rows.join('') + '</div>'
    + (N.green ? '<p class="hp-g">' + piIc('🟢') + ' ' + esc(N.green) + '</p>' : '')
    + '<div class="hp-a">' + (N.n || N.next ? '<button type="button" class="hp-b pri" onclick="planCardApply()">✓ ' + (N.n ? 'Valider ' + (N.n > 1 ? 'les ' + N.n : 'le changement') : 'Valider ma semaine') + '</button>' : '')
    + '<button type="button" class="hp-b' + (N.n || N.next ? '' : ' pri') + '" onclick="openPlanReview()">Voir</button>' + (evo ? '<button type="button" class="hp-b" onclick="openPlanEvolution()">Comprendre</button>' : '') + '</div></section>';
}
function _hpCss(){
  if(document.getElementById('hp-css')) return;
  const s = document.createElement('style'); s.id = 'hp-css';
  s.textContent = '.hp{display:block;width:100%;box-sizing:border-box;background:#fff;border:1px solid #DCE5F3;border-radius:18px;padding:12px;margin:0 0 4px;font-family:inherit;color:#0F172A;text-align:left;}'
    + 'button.hp{cursor:pointer;display:flex;align-items:center;gap:10px;}'
    + '.hp-h{display:flex;align-items:center;gap:10px;width:100%;background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-align:left;cursor:pointer;}'
    + '.hp-ic{flex:0 0 36px;height:36px;border-radius:12px;background:#EEF3FC;display:flex;align-items:center;justify-content:center;font-size:18px;}.hp-ic.ok{background:#ECFDF5;color:#047857;font-weight:900;}'
    + '.hp-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}.hp-t b{font-size:15px;font-weight:800;}.hp-t small{font-size:12.5px;color:#475569;line-height:1.35;}'
    + '.hp-new{font-style:normal;font-size:10.5px;font-weight:800;color:#fff;background:#1B4FD8;border-radius:8px;padding:1px 6px;margin-left:6px;vertical-align:2px;}'
    + '.hp-go{font-size:22px;color:#94A3B8;}'
    + '.pi{display:inline-block;vertical-align:-4px;flex-shrink:0;}.hp-ic{color:#1B4FD8;}.hp-ic.ok{color:#047857;}.hp-r i .pi{width:15px;height:15px;vertical-align:0;}.hp-r.goal i,.hp-r.coach i,.hp-r.next i{color:#1B4FD8;}'
    + '.hp-c.up,.hp-r.up i{background:#ECFDF5;color:#047857;}.hp-c.down,.hp-r.down i{background:#FFFBEB;color:#B45309;}.hp-c.move,.hp-r.move i{background:#EEF3FC;color:#1B4FD8;}.hp-c.lib,.hp-r.lib i{background:#F5F3FF;color:#6D28D9;}.hp-r.other i,.hp-r.goal i,.hp-r.next i,.hp-r.coach i{background:#F1F5F9;color:#334155;}'
    + '.hp-l{display:flex;flex-direction:column;gap:6px;margin-top:8px;}'
    + '.hp-r{display:flex;align-items:center;gap:9px;width:100%;background:#F5F8FD;border:0;border-radius:12px;padding:8px 10px;font:inherit;color:inherit;text-align:left;cursor:pointer;min-width:0;}'
    + '.hp-r i{flex:0 0 26px;height:26px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:14px;}'
    + '.hp-d{flex:0 0 auto;font-size:12px;font-weight:800;color:#475569;text-transform:capitalize;min-width:44px;}'
    + '.hp-x{flex:1;min-width:0;display:flex;flex-direction:column;}.hp-x b{font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.hp-x small{font-size:12px;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
    + '.hp-g{margin:8px 0 0;font-size:12.5px;color:#065F46;background:#ECFDF5;border-radius:10px;padding:7px 10px;}'
    + '.hp-rc{display:flex;align-items:center;gap:8px;background:#F5F3FF;color:#5B21B6;border-radius:12px;padding:7px 10px;margin-bottom:10px;font-size:12.5px;font-weight:700;}.hp-rc span{flex:1;min-width:0;}.hp-rc button{border:0;background:#fff;color:#5B21B6;border-radius:9px;padding:4px 9px;font:inherit;font-size:12px;font-weight:800;cursor:pointer;}'
    + '.hp-sm{display:flex;align-items:center;gap:8px;background:#ECFDF5;color:#065F46;border-radius:12px;padding:7px 10px;margin-bottom:10px;font-size:12.5px;font-weight:800;}.hp-sm span{flex:1;min-width:0;display:flex;flex-direction:column;}.hp-sm small{font-weight:600;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.hp-sm button{border:0;background:#fff;color:#065F46;border-radius:9px;padding:4px 9px;font:inherit;font-size:12px;font-weight:800;cursor:pointer;}'
    + '.hp-calm .hp-sm,.hp-calm .hp-rc{margin-bottom:8px;}'
    + '.pa-chg{display:inline-block;margin:3px 0 0;font-size:11.5px;font-weight:800;border-radius:8px;padding:2px 7px;cursor:pointer;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;}.pa-chg[hidden]{display:none;}.pa-chg.up{background:#ECFDF5;color:#047857;}.pa-chg.down{background:#FFFBEB;color:#B45309;}.pa-chg.move{background:#EEF3FC;color:#1B4FD8;}.pa-chg.lib{background:#F5F3FF;color:#6D28D9;}.pa-chg.other{background:#F1F5F9;color:#334155;}'
    + '.hp-gp{display:flex;align-items:center;gap:10px;width:100%;background:#F5F8FD;border:0;border-radius:12px;padding:8px 10px;margin-bottom:10px;font:inherit;color:inherit;text-align:left;cursor:pointer;}.hp-gpv{flex:0 0 auto;font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;}.hp-gpv.ok{color:#047857;}.hp-gpv.mid{color:#B45309;}.hp-gpv.low{color:#B42318;}.hp-calm .hp-gp{margin-bottom:8px;}'
    + '.hp-a{display:flex;gap:8px;margin-top:10px;}.hp-a .hp-b.pri{flex:1.5;}.hp-b{flex:1;border:1px solid #DCE5F3;background:#F5F8FD;color:#1B4FD8;border-radius:12px;padding:10px 6px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;}.hp-b.pri{background:#1B4FD8;border-color:#1B4FD8;color:#fff;}';
  document.head.appendChild(s);
}


// ─── N. Ce que tout ton historique apprend au plan ────────────────────────────────────────────────────
// Le moteur est rejoué sur tout ce que tu as couru (prépas enregistrées, prépa en cours, historique Strava complet) :
//  • prédiction : pour chaque course passée, le temps que le plan aurait prévu 6 semaines avant (prTrajectory à cette date, sans rien
//    savoir de la suite) comparé au vrai temps → écart médian = recalage des temps prévus (paHistBias, lu par prTrajectory) ;
//  • progression de volume : hausses d'une semaine à l'autre encaissées ou suivies d'une douleur / d'un arrêt → la hausse que tu tiens
//    (remplace les +12 % par défaut de prVolumePlan) et ton meilleur volume tenu 4 semaines (le pic peut y monter) ;
//  • effort ressenti habituel par type de séance (paRpeRange : un 5/10 en footing n'est pas « dur » si c'est ton habitude) ;
//  • paliers des séances de qualité déjà franchis dans le passé, tenus ou non (ajoutés au réglage franc / prudent, paLadderCalib).
const PA_HIST_V = 1;
let _paHistCache = null;
const paMed = function(a){ if(!a.length) return null; const b = a.slice().sort(function(x, y){ return x - y; }), m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const paQuant = function(a, q){ if(!a.length) return null; const b = a.slice().sort(function(x, y){ return x - y; }); return b[Math.min(b.length - 1, Math.max(0, Math.round(q * (b.length - 1))))]; };
function paHist(today){
  today = today || (typeof prTodayIso === 'function' ? prTodayIso() : null);
  if(!today || typeof prAllDone !== 'function' || typeof state === 'undefined' || !state) return null;
  let done;
  try { done = prAllDone(today).filter(function(x){ return x.date && x.date <= today; }).sort(function(a, b){ return a.date.localeCompare(b.date); }); } catch(e) { return null; }
  const races = typeof prKnownRaces === 'function' ? prKnownRaces() : [];
  const key = today + '|' + done.length + '|' + (done.length ? done[done.length - 1].date + ':' + done[done.length - 1].km : '') + '|' + races.length;
  if(_paHistCache && _paHistCache.key === key) return _paHistCache.v;
  _paHistCache = { key: key, v: null };                                         // en cours de calcul : pas de recalage pendant le rejeu
  let v = null;
  try {
    v = { v: PA_HIST_V, first: done.length ? done[0].date : null, n: done.length, km: Math.round(done.reduce(function(a, x){ return a + (+x.km || 0); }, 0)),
      pred: paHistPred(done, races, today), vol: paHistVol(done, today), rpe: paHistRpe(done, today), ladder: paHistLadder(done, today) };
  } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'plan-adapt:paHist'); v = null; }
  _paHistCache = { key: key, v: v };
  return v;
}
// rejeu des courses : niveau la veille, et temps prévu 6 semaines avant
function paHistPred(done, races, today){
  const out = [];
  races.filter(function(r){ return r && r.date && r.date < today && PR_RACE_M[r.cat] && prDays(r.date, today) <= 1095; })
    .sort(function(a, b){ return b.date.localeCompare(a.date); }).slice(0, 12).forEach(function(r){
      const sec = prTimeSec(r.time); if(!sec) return;
      const actual = vdotFromRace(PR_RACE_M[r.cat], sec), d1 = prAddDays(r.date, -1), d6 = prAddDays(r.date, -42);
      const before = done.filter(function(x){ return x.date <= d6; });
      if(before.length < 10) return;                                                  // trop peu d'entraînement connu avant
      const f1 = prFitness(state, { today: d1, races: races, done: done }), f6 = prFitness(state, { today: d6, races: races, done: done });
      let proj = null;
      if(f6 && f6.vdot){ const T = prTrajectory({ fit: f6, opt: { today: d6, raceCat: r.cat, noHist: true }, race: { date: r.date } }); proj = T && T.race ? T.race.v : null; }
      if(proj == null) return;
      out.push({ cat: r.cat, date: r.date, label: r.label || r.cat, sec: sec, actual: Math.round(actual * 10) / 10, eve: f1 && f1.vdot ? Math.round(f1.vdot * 10) / 10 : null,
        proj: Math.round(proj * 10) / 10, projSec: Math.round(raceTimeFromVdot(proj, PR_RACE_M[r.cat])), err: Math.round((actual - proj) * 10) / 10 });
    });
  const errs = out.map(function(x){ return x.err; }), n = errs.length, med = n ? paMed(errs) : 0;
  // peu de courses : on ne recale qu'une partie de l'écart (n / (n + 2)), 1,2 point au plus
  const bias = n ? Math.max(-1.2, Math.min(1.2, med * n / (n + 2))) : 0;
  return { races: out, n: n, med: Math.round(med * 10) / 10, bias: Math.round(bias * 10) / 10, mae: n ? Math.round(errs.reduce(function(a, e){ return a + Math.abs(e); }, 0) / n * 10) / 10 : null };
}
function paHistBias(today){ const H = paHist(today); return H && H.pred && H.pred.n ? H.pred.bias : 0; }
// volume semaine après semaine (lundi → dimanche) depuis la 1re séance
function paHistWeeks(done, today){
  const iso = prIso;
  const wk = {}; done.forEach(function(x){ const m = iso(prMonday(x.date)); wk[m] = (wk[m] || 0) + (+x.km || 0); });
  const cur = iso(prMonday(today)), out = [];
  if(!done.length) return out;
  for(let m = iso(prMonday(done[0].date)); m < cur; m = prAddDays(m, 7)) out.push({ m: m, km: Math.round((wk[m] || 0) * 10) / 10 });
  return out;
}
function paHistVol(done, today){
  const W = paHistWeeks(done, today); if(W.length < 6) return null;
  const pain = done.filter(function(x){ return x.perf && x.perf.pain && (+x.perf.pain.level || 0) >= 2; }).map(function(x){ return x.date; });
  const racesD = done.filter(function(x){ return x.type === 'race'; }).map(function(x){ return x.date; });
  const days = done.map(function(x){ return x.date; });
  const safe = [], bad = [];
  for(let i = 1; i < W.length; i++){
    const a = W[i - 1].km, b = W[i].km; if(a < 15 || b < a * 1.03) continue;
    const from = W[i].m, to = prAddDays(from, 20);
    if(racesD.some(function(d){ return d >= prAddDays(from, -7) && d <= to; })) continue;   // autour d'une course : rien à conclure
    const hurt = pain.some(function(d){ return d >= from && d <= to; });
    // arrêt : 10 jours ou plus sans courir qui commencent dans les 3 semaines
    const nxt = days.filter(function(d){ return d >= from; });
    let stop = false; for(let j = 1; j < nxt.length; j++){ if(nxt[j - 1] > to) break; if(prDays(nxt[j - 1], nxt[j]) >= 10){ stop = true; break; } }
    if(!stop && nxt.length && nxt[nxt.length - 1] <= to && prDays(nxt[nxt.length - 1], today) >= 10) stop = true;
    (hurt || stop ? bad : safe).push(Math.round(b / a * 100) / 100);
  }
  let prog = null;
  if(safe.length + bad.length >= 6 && safe.length >= 4){
    prog = paQuant(safe, 0.6);
    const minBad = bad.length ? Math.min.apply(null, bad) : null;
    if(minBad && minBad > 1.05) prog = Math.min(prog, minBad - 0.02);
    prog = Math.round(Math.max(1.05, Math.min(1.18, prog)) * 100) / 100;
  }
  const recent = W.filter(function(w){ return prDays(w.m, today) <= 730; });
  let best4 = 0; for(let i = 3; i < recent.length; i++){ const s = (recent[i].km + recent[i - 1].km + recent[i - 2].km + recent[i - 3].km) / 4; if(s > best4) best4 = s; }
  return { weeks: W.length, ups: safe.length + bad.length, safe: safe.length, bad: bad.length, prog: prog, worstBad: bad.length ? Math.min.apply(null, bad) : null, best4: Math.round(best4) || null };
}
// effort ressenti habituel par type (12 derniers mois, 6 séances notées au moins)
function paHistRpe(done, today){
  const out = {};
  ['ef', 'long', 'tempo', 'frac'].forEach(function(t){
    const r = done.filter(function(x){ return x.type === t && x.perf && +x.perf.rpe >= 1 && prDays(x.date, today) <= 365 && !(t === 'long' && paLongRaceKm(x.detail)); }).map(function(x){ return +x.perf.rpe; });
    if(r.length >= 6) out[t] = { med: paMed(r), n: r.length };
  });
  return out;
}
function paRpeRange(type){
  const def = PA_RPE[type]; if(!def) return def;
  const H = _paHistCache && _paHistCache.v, r = H && H.rpe && H.rpe[type];              // jamais de calcul ici : seulement ce qui est déjà appris
  if(!r) return def;
  const c = (def[0] + def[1]) / 2; if(Math.abs(r.med - c) > 2.5) return def;          // trop loin du repère : on garde le repère
  return [Math.max(1, Math.round(r.med) - 1), Math.min(10, Math.round(r.med) + 1)];
}
// paliers de qualité franchis dans le passé (même famille, même unité, à 21 jours au plus) : tenus ou non
function paHistLadder(done, today){
  const list = [], fams = {};
  const Q = done.filter(function(x){ return (x.type === 'tempo' || x.type === 'frac') && !x.ext && x.perf && prDays(x.date, today) <= 365 && !/^Test\b/i.test(x.title || ''); });
  const last = {};
  Q.forEach(function(x){
    const fam = paFam(x); if(!fam || fam === 'E' || fam === 'race') return;
    const r = paParseReps((x.title || '') + ' ' + (x.detail || '')); if(!r) return;
    const k = paLadderKey(fam, r.unit), L = PA_LADDERS[k]; if(!L) return;
    const rung = paRung(L, r), prev = last[k];
    if(prev && prDays(prev.date, x.date) <= 21 && rung > prev.rung){
      const ab = paAbsorb(x, state, { today: today }), ok = !ab || ab.verdict !== 'hard';
      list.push({ key: x.key, date: x.date, fam: fam, ok: ok });
      fams[fam] = fams[fam] || { n: 0, ok: 0 }; fams[fam].n++; if(ok) fams[fam].ok++;
    }
    last[k] = { date: x.date, rung: rung };
  });
  return { n: list.length, ok: list.filter(function(x){ return x.ok; }).length, list: list, fams: fams };
}
// recalage du plan, une fois, dès que l'historique est appris : propositions appliquées (annulable d'un geste)
const PA_HIST_FROM = '2026-11-27';
function paHistRecal(){
  try {
    if(typeof state === 'undefined' || !state || !state._plan_engine || (typeof _prepView !== 'undefined' && _prepView) || (typeof _adminPreviewUid !== 'undefined' && _adminPreviewUid)) return null;
    const today = prTodayIso(); if(today < PA_HIST_FROM || state._hist_cal_v === PA_HIST_V || !window._prPrefetchDone) return null;
    const H = paHist(today); if(!H || H.n < 10) return null;
    const a = prAnalyze(), at = new Date().toISOString();
    const sel = (a.proposals || []).filter(function(p){ return !p.held && !p.revert && p.kind !== 'test' && p.kind !== 'vmatest' && p.kind !== 'habit' && ['date', 'skip', 'add'].indexOf(p.field) < 0 && p.date && p.date >= today; });
    const r = sel.length ? prApplyChanges(sel, { kind: 'hist', vdot: a.fit && a.fit.vdot, at: at }) : { n: 0 };
    state._hist_cal_v = PA_HIST_V;
    state._hist_recal = { at: at, date: today, n: r.n || 0, bias: H.pred ? H.pred.bias : 0, prog: H.vol ? H.vol.prog : null };
    save();
    if(r.n && typeof showToast === 'function') showToast('Plan recalé sur tout ton historique : ' + r.n + ' séance' + (r.n > 1 ? 's' : ''), '🧬');
    return state._hist_recal;
  } catch(e) { if(typeof diagSilent === 'function') diagSilent(e, 'plan-adapt:paHistRecal'); return null; }
}
function paHistUndo(){
  const R = state._hist_recal; if(!R) return;
  const i = (state._plan_reviews || []).findIndex(function(h){ return h.at === R.at && h.kind === 'hist'; });
  if(i >= 0 && typeof prUndoReview === 'function') prUndoReview(i);
  state._hist_recal = Object.assign({}, R, { undone: true }); save();
  if(typeof showToast === 'function') showToast('Recalage annulé', '↩');
  if(typeof renderHome === 'function') try { renderHome(); } catch(e) { diagSilent(e, 'plan-adapt:paHistUndo'); }
}
