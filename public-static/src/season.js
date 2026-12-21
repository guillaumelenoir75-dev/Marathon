// season.js — « 🗓️ Ma saison » : toutes les courses de l'année sur une frise (prépa en cours, prépa à venir, étapes),
// phases et volume prévu semaine par semaine, alertes (objectifs trop proches, récupération sacrifiée, semaines
// insuffisantes, étape dans l'affûtage) et intégration automatique des étapes dans le plan :
//   B « à fond » : course insérée, 2 jours avant allégés, récupération après (pas d'intensité, volume réduit) ;
//   C « à l'entraînement » : course insérée à la place de la sortie longue de la semaine, lendemain facile.
// Chaque intégration garde les valeurs d'avant (race.applied.prev) : retirer la course rétablit le plan.
// Courses ajoutées : state._season = { races: [{ id, name, date, km, prio: 'B'|'C', applied? }] } (gardé d'une prépa à
// l'autre). Les séances insérées portent _season = id : jamais prises pour la course objectif (preps.js, race-analysis.js).
// Module chargé à la demande (groupe « season », point d'entrée openSeason).
const SEASON_RECOV = { '5 km': 3, '10 km': 6, 'Semi-marathon': 13, 'Marathon': 26 };
const SEASON_MINW = { '5 km': 6, '10 km': 8, 'Semi-marathon': 10, 'Marathon': 16 };
const SEASON_PHASES = { 1: 'Base', 2: 'Développement', 3: 'Spécifique', 4: 'Affûtage' };
function seasonCat(km){ km = +km || 0; return km >= 40 ? 'Marathon' : km >= 20 ? 'Semi-marathon' : km >= 9 ? '10 km' : km >= 4 ? '5 km' : null; }
function seasonRecov(km){ const c = seasonCat(km); return c ? SEASON_RECOV[c] : Math.max(2, Math.round((+km || 0) / 1.6)); }
const _seAdd = function(iso, n){ const d = new Date(String(iso).slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n); return prIso(d); };
const _seDate = function(d, y){ return new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', y ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' }); };
const _seDays = function(a, b){ return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); };
function seasonKm(o){ const ob = (o && o.onboarding) || {}; return parseFloat(ob.race_distance_km) || ({ 'Marathon': 42.195, 'Semi-marathon': 21.1, '10 km': 10, '5 km': 5 })[ob.course] || null; }

// une prépa (en cours ou à venir) : semaines, phases, km prévus, course objectif
function seasonPrep(st, kind, meta){
  if(!st || !st.plan_start_date) return null;
  const mon = prIso(prMonday(st.plan_start_date)), ob = st.onboarding || {}, weeks = [];
  const S = prSessions(st);
  for(let w = 1; w <= 60; w++){
    if(st['extra_w' + w + '_s0'] === undefined && !st['meta_w' + w]) { if(w > 1) break; else continue; }
    let m = {}; try { m = JSON.parse(st['meta_w' + w] || '{}') || {}; } catch(e) {}
    const ph = typeof m.phase === 'number' ? SEASON_PHASES[m.phase] || 'Phase ' + m.phase : m.phase || '';
    const km = S.filter(function(s){ return s.w === w && !s.skip && s.type !== 'rest'; }).reduce(function(t, s){ return t + (s.done ? s.km : s.kmPlan); }, 0);
    weeks.push({ w: w, mon: _seAdd(mon, (w - 1) * 7), phase: m.isTaper ? 'Affûtage' : m.isRecov ? 'Récupération' : ph, taper: !!m.isTaper, recov: !!m.isRecov, peak: !!m.isPeak, km: Math.round(km) });
  }
  const date = ob.date || (meta && meta.date) || null;
  return { kind: kind, start: mon, end: date || (weeks.length ? _seAdd(weeks[weeks.length - 1].mon, 6) : mon), weeks: weeks,
    race: date ? { id: kind, name: ob.race_name || (meta && meta.title) || ob.course || 'Course objectif', date: date, km: seasonKm(st) || (meta && parseFloat(meta.km)) || null, prio: 'A', kind: kind } : null };
}
// toutes les courses : objectifs (prépas), étapes ajoutées, courses passées (prep_index)
function seasonRaces(st, cur, next, idx){
  const out = [];
  if(cur && cur.race) out.push(cur.race);
  if(next && next.race) out.push(next.race);
  ((st._season || {}).races || []).forEach(function(r){ if(r && r.date) out.push(Object.assign({ kind: 'etape' }, r)); });
  Object.keys(idx || {}).forEach(function(id){ const m = idx[id] || {}; if(m.date && (!cur || !cur.race || m.date !== cur.race.date)) out.push({ id: 'past-' + id, name: m.race || m.title || 'Course', date: m.date, km: ({ 'Marathon': 42.195, 'Semi-marathon': 21.1, '10 km': 10, '5 km': 5 })[m.dist] || parseFloat(m.km) || null, prio: 'A', kind: 'past', result: m.result || null }); });
  return out.sort(function(a, b){ return a.date.localeCompare(b.date); });
}
// alertes de la saison (à venir seulement)
function seasonChecks(races, cur, next, today){
  const out = [], fut = races.filter(function(r){ return r.date >= today && r.kind !== 'past'; });
  const fmt = function(r){ return r.name + ' (' + _seDate(r.date) + ')'; };
  // prépa à venir : semaines disponibles et récupération de la course d'avant
  if(next && next.race){
    const cat = seasonCat(next.race.km), weeks = Math.floor(_seDays(next.start, next.race.date) / 7) + 1;
    if(cat && weeks < SEASON_MINW[cat]) out.push({ lvl: 'bad', t: next.race.name + ' : ' + weeks + ' sem. de prépa, ' + SEASON_MINW[cat] + ' conseillées' });
    const prev = races.filter(function(r){ return r.prio === 'A' && r.date < next.start; }).pop();
    if(prev && prev.km){ const gap = _seDays(prev.date, next.start), need = Math.ceil(seasonRecov(prev.km) / 2);
      if(gap < need) out.push({ lvl: 'warn', t: 'Prépa ' + next.race.name + ' : ' + gap + ' j après ' + prev.name + ', ' + need + ' j de repos conseillés' }); }
  }
  fut.forEach(function(r, i){
    const nxt = fut.slice(i + 1);
    // deux objectifs trop proches
    nxt.filter(function(o){ return r.prio === 'A' && o.prio === 'A'; }).forEach(function(o){ const gap = _seDays(r.date, o.date), need = seasonRecov(r.km) + 21;
      if(gap < need) out.push({ lvl: 'bad', t: 'Deux objectifs à ' + gap + ' j : ' + r.name + ' et ' + o.name }); });
    if(r.prio === 'B' || r.prio === 'C'){
      const A = fut.filter(function(o){ return o.prio === 'A' && o.date >= r.date; })[0];
      if(A){ const gap = _seDays(r.date, A.date), lim = r.prio === 'B' ? Math.max(10, seasonRecov(r.km) + 4) : 6;
        if(gap < lim) out.push({ lvl: r.prio === 'B' ? 'bad' : 'warn', t: fmt(r) + ' à ' + gap + ' j de ' + A.name + (r.prio === 'B' ? ' : passe-la à l\'entraînement' : ' : trop près') }); }
      const Ab = races.filter(function(o){ return o.prio === 'A' && o.date < r.date; }).pop();
      if(Ab && Ab.km){ const gap = _seDays(Ab.date, r.date), rec = seasonRecov(Ab.km); if(gap < rec) out.push({ lvl: 'warn', t: fmt(r) + ' : ' + gap + ' j après ' + Ab.name + ', récupération de ' + rec + ' j' }); }
      const B2 = nxt.filter(function(o){ return o.prio === 'B'; })[0];
      if(r.prio === 'B' && B2 && _seDays(r.date, B2.date) < 14) out.push({ lvl: 'warn', t: 'Deux courses à fond à ' + _seDays(r.date, B2.date) + ' j : ' + r.name + ', ' + B2.name });
      [cur, next].forEach(function(P){ if(!P) return; const W = P.weeks.find(function(x){ return r.date >= x.mon && r.date <= _seAdd(x.mon, 6); });
        if(W && W.taper && r.prio === 'B') out.push({ lvl: 'warn', t: fmt(r) + ' tombe dans l\'affûtage' }); });
    }
  });
  return out;
}

// ─── Intégration d'une étape dans un plan (état st) : changements à écrire, valeurs d'avant ───
function seasonRaceChanges(st, race){
  if(!st || !st.plan_start_date || !race || !race.date) return { error: 'pas de plan' };
  const mon = prIso(prMonday(st.plan_start_date)), d0 = _seDays(mon, race.date);
  if(d0 < 0) return { error: 'avant la prépa' };
  const w = Math.floor(d0 / 7) + 1;
  if(st['extra_w' + w + '_s0'] === undefined) return { error: 'après la prépa' };
  const sets = {}, notes = [], km = Math.round((+race.km || 10) * 10) / 10, B = race.prio === 'B';
  let n = 0; while(n <= 50 && st['extra_w' + w + '_s' + n] !== undefined) n++;
  const key = 'extra_w' + w + '_s' + n;
  sets[key] = JSON.stringify({ type: 'race', km: km, d: '🏁 ' + race.name + '|' + (B ? 'course à fond · échauffement 3 km + 3 lignes droites' : 'à l\'entraînement : allure marathon à semi, jamais dans le rouge'),
    sched_date: race.date, sched_day: prWeekday(race.date), sched_time: race.time || '09:30', _season: race.id });
  const S = prSessions(st).filter(function(s){ return !s.done && !s.skip && s.type !== 'rest' && s.type !== 'race' && s.date; });
  const easy = function(s, f, why){
    const x = Object.assign({}, s.x), km2 = Math.max(3, Math.round(s.kmPlan * f));
    if(s.type === 'tempo' || s.type === 'frac'){ x.type = 'ef'; x.d = 'Footing EF|très facile · ' + km2 + ' km' + (why === 'avant' ? ' + 4 lignes droites' : ''); }
    else { const parts = String(x.d || '').split('|'); x.d = parts[0] + '|' + (typeof prKmDetail === 'function' ? prKmDetail(parts.slice(1).join('|'), x.type, s.kmPlan, km2) : parts.slice(1).join('|')); }
    x.km = km2; x._seq = (x._seq || 0) + 1; sets[s.key] = JSON.stringify(x);
    notes.push(_seDate(s.date) + ' · ' + s.title + ' → ' + (x.type === 'ef' && s.type !== 'ef' ? 'Footing EF ' : '') + km2 + ' km');
  };
  const skip = function(s, why){ sets[s.key + '_skip'] = true; sets[s.key + '_skip_reason'] = why; notes.push(_seDate(s.date) + ' · ' + s.title + ' → retirée (' + why + ')'); };
  S.filter(function(s){ return s.date === race.date; }).forEach(function(s){ skip(s, 'jour de course'); });
  if(B){
    const rec = Math.max(2, Math.round(seasonRecov(km) * 0.6));
    S.forEach(function(s){
      const dd = _seDays(race.date, s.date);
      if(dd >= -2 && dd <= -1) easy(s, s.type === 'long' ? 0.6 : 0.7, 'avant');
      else if(dd >= 1 && dd <= rec && (s.type === 'tempo' || s.type === 'frac' || s.type === 'long')) easy(s, s.type === 'long' ? 0.75 : 0.7, 'après');
    });
  } else {
    const L = S.filter(function(s){ return s.type === 'long' && s.date !== race.date && Math.abs(_seDays(race.date, s.date)) <= 3; })[0];
    if(L) skip(L, 'remplacée par ' + race.name);
    S.filter(function(s){ return _seDays(race.date, s.date) === 1 && (s.type === 'tempo' || s.type === 'frac'); }).forEach(function(s){ easy(s, 0.8, 'après'); });
  }
  const prev = {}; Object.keys(sets).forEach(function(k){ prev[k] = st[k] === undefined ? null : st[k]; });
  return { w: w, key: key, sets: sets, prev: prev, notes: notes };
}
// retrait : chaque clé rétablie si elle n'a pas changé depuis l'intégration (séance faite ou retouchée : gardée)
function seasonRaceUndo(st, applied){
  const up = {}, kept = [];
  Object.keys((applied && applied.sets) || {}).forEach(function(k){
    const cur = st[k] === undefined ? null : st[k], set = applied.sets[k];
    if(String(cur) !== String(set) || (/^extra_w\d+_s\d+$/.test(k) && (st[k + '_done'] || st[k + '_km'] != null))){ kept.push(k); return; }
    up[k] = applied.prev[k] === undefined ? null : applied.prev[k];
  });
  return { up: up, kept: kept };
}

// ─── Écran ───
let _seNext = null, _seNextSt = null, _seIdx = null;
function _seEsc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function _seCss(){
  if(document.getElementById('se-css')) return;
  const s = document.createElement('style'); s.id = 'se-css';
  s.textContent = '.se-sec{display:flex;flex-direction:column;gap:8px;}.se-h{margin:0;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#64748B;}'
    + '.se-tl{position:relative;overflow-x:auto;background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:10px 0 6px;}.se-tl-in{position:relative;height:150px;}'
    + '.se-m{position:absolute;top:0;bottom:0;border-left:1px dashed #E2E8F0;font-size:10px;color:#94A3B8;padding-left:3px;}'
    + '.se-bar{position:absolute;height:12px;border-radius:3px;}.se-vol{position:absolute;bottom:22px;width:6px;border-radius:2px 2px 0 0;background:#93C5FD;}'
    + '.se-race{position:absolute;top:34px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;font-size:10px;font-weight:800;white-space:nowrap;}'
    + '.se-race i{font-style:normal;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;}'
    + '.se-today{position:absolute;top:0;bottom:0;border-left:2px solid #DC2626;}'
    + '.se-leg{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:11px;color:#475569;}.se-leg span{display:inline-flex;align-items:center;gap:4px;}.se-leg b{width:10px;height:10px;border-radius:2px;display:inline-block;}'
    + '.se-al{margin:0;padding:8px 10px;border-radius:10px;font-size:12.5px;font-weight:650;}.se-al.bad{background:#FEF2F2;color:#991B1B;}.se-al.warn{background:#FFF7ED;color:#9A3412;}'
    + '.se-r{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:9px 11px;}'
    + '.se-p{flex-shrink:0;width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;color:#fff;}'
    + '.se-r span{flex:1;min-width:0;display:flex;flex-direction:column;}.se-r b{font-size:14px;color:#0F172A;}.se-r small{font-size:11.5px;color:#64748B;}'
    + '.se-x{border:none;background:#F1F5F9;color:#475569;border-radius:8px;padding:6px 9px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;}'
    + '.se-f{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:12px;}'
    + '.se-f input,.se-f select{width:100%;box-sizing:border-box;padding:9px;border:1.5px solid #CBD5E1;border-radius:10px;font:inherit;font-size:14px;}'
    + '.se-f .full{grid-column:1/-1;}.se-go{grid-column:1/-1;padding:12px;border:none;border-radius:12px;background:#1B4FD8;color:#fff;font:inherit;font-weight:800;cursor:pointer;}'
    + '.se-pri{display:flex;gap:6px;grid-column:1/-1;}.se-pri button{flex:1;padding:9px 6px;border-radius:10px;border:1.5px solid #CBD5E1;background:#fff;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;}.se-pri button.on{border-color:#1B4FD8;background:#EEF2FF;color:#1B4FD8;}'
    + '.se-notes{margin:0;padding-left:16px;font-size:12px;color:#334155;}';
  document.head.appendChild(s);
}
const SE_COL = { A: '#D97706', B: '#7C3AED', C: '#64748B' };
const SE_PH = function(p){ p = String(p || '').toLowerCase(); return /affût/.test(p) ? '#A855F7' : /récup|reprise/.test(p) ? '#94A3B8' : /spécif|allègement|course/.test(p) ? '#F97316' : /dév|consolid|fraction|construct/.test(p) ? '#22C55E' : '#3B82F6'; };
function _seTimeline(cur, next, races, today){
  const from = _seAdd(today, -35), to0 = races.concat([{ date: _seAdd(today, 150) }]).reduce(function(m, r){ return r.date > m ? r.date : m; }, today), to = _seAdd(to0, 21);
  const days = _seDays(from, to), W = Math.max(320, Math.round(days * 3.2)), x = function(d){ return Math.round(_seDays(from, d) / days * W); };
  let h = '<div class="se-tl-in" style="width:' + W + 'px;">';
  for(let d = from.slice(0, 8) + '01'; d <= to; d = _seAdd(d.slice(0, 8) + '28', 4).slice(0, 8) + '01'){
    if(d < from) continue;
    h += '<div class="se-m" style="left:' + x(d) + 'px;">' + new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short' }) + '</div>';
  }
  const maxKm = Math.max(10, ...[cur, next].filter(Boolean).flatMap(function(P){ return P.weeks.map(function(w){ return w.km; }); }));
  [cur, next].filter(Boolean).forEach(function(P, pi){
    P.weeks.forEach(function(w){
      if(_seAdd(w.mon, 6) < from) return;
      h += '<div class="se-bar" style="left:' + x(w.mon) + 'px;width:' + Math.max(4, x(_seAdd(w.mon, 7)) - x(w.mon) - 1) + 'px;top:' + (16 + pi * 0) + 'px;background:' + SE_PH(w.phase) + ';" title="S' + w.w + ' · ' + _seEsc(w.phase) + ' · ' + w.km + ' km"></div>';
      h += '<div class="se-vol" style="left:' + (x(w.mon) + 4) + 'px;height:' + Math.round(w.km / maxKm * 50) + 'px;" title="' + w.km + ' km"></div>';
    });
  });
  races.forEach(function(r){
    if(r.date < from) return;
    const c = r.kind === 'past' ? '#CBD5E1' : SE_COL[r.prio] || '#64748B';
    h += '<div class="se-race" style="left:' + x(r.date) + 'px;color:' + c + ';"><i style="background:' + c + ';">' + (r.prio || 'A') + '</i>' + _seEsc(String(r.name).slice(0, 16)) + '</div>';
    if(r.prio === 'A' && r.km && r.kind !== 'past') h += '<div class="se-bar" style="left:' + x(r.date) + 'px;width:' + Math.max(3, x(_seAdd(r.date, seasonRecov(r.km))) - x(r.date)) + 'px;top:30px;height:4px;background:#CBD5E1;" title="récupération"></div>';
  });
  h += '<div class="se-today" style="left:' + x(today) + 'px;" title="aujourd\'hui"></div></div>';
  return h;
}
let _sePrio = 'B';
async function openSeason(){
  _seCss();
  const mc = document.getElementById('modal-container'); if(!mc) return;
  const old = document.getElementById('se-modal'); if(old) old.remove();
  const ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'se-modal'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  ov.innerHTML = '<div class="modal-box" style="max-height:92vh;"><div style="flex-shrink:0;padding:16px;border-radius:24px 24px 0 0;color:#fff;background:linear-gradient(135deg,#1E3A8A,#2563EB);display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">'
    + '<div><p style="font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;opacity:.8;margin:0;">Plan</p><p style="font-size:20px;font-weight:900;margin:2px 0;">🗓️ Ma saison</p><p style="font-size:12.5px;margin:0;opacity:.9;">Tes courses, tes phases, ton volume</p></div>'
    + '<button onclick="document.getElementById(\'se-modal\').remove()" aria-label="Fermer" style="background:rgba(255,255,255,.2);border:none;color:#fff;width:34px;height:34px;border-radius:50%;font-size:20px;cursor:pointer;flex-shrink:0;">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#F5F8FF;"><div id="se-body" style="padding:14px 16px 24px;display:flex;flex-direction:column;gap:14px;"><p style="margin:0;color:#475569;">⏳ Chargement…</p></div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
  try {
    const nx = typeof _prepRef === 'function' ? await _prepRef('prep_next').once('value') : null, v = nx && nx.val ? nx.val() : null;
    _seNext = v && v.meta || null; _seNextSt = v && v.state || null;
    const ix = typeof _prepRef === 'function' ? await _prepRef('prep_index').once('value') : null; _seIdx = ix && ix.val ? ix.val() || {} : {};
  } catch(e) { _seNext = null; _seNextSt = null; _seIdx = {}; }
  seasonRender();
}
function seasonRender(msg){
  const box = document.getElementById('se-body'); if(!box) return;
  const today = prTodayIso(), cur = seasonPrep(state, 'cur'), next = _seNextSt ? seasonPrep(Object.assign({}, _seNextSt, { onboarding: _seNextSt.onboarding || (_seNext && _seNext.onboarding) }), 'next', _seNext) : null;
  const races = seasonRaces(state, cur, next, _seIdx), al = seasonChecks(races, cur, next, today);
  const up = races.filter(function(r){ return r.date >= today; }), past = races.filter(function(r){ return r.date < today; }).slice(-3);
  const line = function(r){
    const cat = seasonCat(r.km), lab = r.prio === 'A' ? (r.kind === 'next' ? 'Objectif · prépa à venir' : r.kind === 'past' ? 'Objectif passé' + (r.result ? ' · ' + r.result : '') : 'Objectif') : r.prio === 'B' ? 'À fond' : 'À l\'entraînement';
    return '<div class="se-r"><i class="se-p" style="background:' + (r.kind === 'past' ? '#CBD5E1' : SE_COL[r.prio]) + ';font-style:normal;">' + r.prio + '</i><span><b>' + _seEsc(r.name) + '</b><small>' + _seDate(r.date, true) + (cat ? ' · ' + cat : r.km ? ' · ' + r.km + ' km' : '') + ' · ' + lab
      + (r.applied ? ' · intégrée au plan' : '') + '</small></span>' + (r.kind === 'etape' ? '<button type="button" class="se-x" onclick="seasonRemove(\'' + r.id + '\')">Retirer</button>' : '') + '</div>';
  };
  box.innerHTML = (msg ? '<p class="se-al" style="background:#ECFDF3;color:#166534;">' + msg + '</p>' : '')
    + '<div class="se-sec"><p class="se-h">Frise</p><div class="se-tl">' + _seTimeline(cur, next, races, today) + '</div>'
    + '<div class="se-leg"><span><b style="background:#3B82F6"></b>Base</span><span><b style="background:#22C55E"></b>Développement</span><span><b style="background:#F97316"></b>Spécifique</span><span><b style="background:#A855F7"></b>Affûtage</span><span><b style="background:#94A3B8"></b>Récup</span><span><b style="background:#93C5FD"></b>km / sem.</span></div></div>'
    + (al.length ? '<div class="se-sec"><p class="se-h">À surveiller</p>' + al.map(function(a){ return '<p class="se-al ' + a.lvl + '">' + (a.lvl === 'bad' ? '⚠️ ' : '🟠 ') + _seEsc(a.t) + '</p>'; }).join('') + '</div>' : '<p class="se-al" style="background:#ECFDF3;color:#166534;">✅ Saison cohérente</p>')
    + '<div class="se-sec"><p class="se-h">À venir</p>' + (up.length ? up.map(line).join('') : '<p style="margin:0;color:#64748B;font-size:13px;">Aucune course à venir.</p>') + '</div>'
    + '<div class="se-sec"><p class="se-h">Ajouter une course</p><div class="se-f">'
    + '<input id="se-name" class="full" placeholder="Nom (ex. Corrida de Noël)" maxlength="40">'
    + '<input id="se-date" type="date" min="' + today + '"><select id="se-km"><option value="5">5 km</option><option value="10" selected>10 km</option><option value="15">15 km</option><option value="21.1">Semi</option><option value="42.195">Marathon</option></select>'
    + '<div class="se-pri"><button type="button" data-p="B" class="' + (_sePrio === 'B' ? 'on' : '') + '" onclick="seasonPrio(\'B\')">B · à fond</button><button type="button" data-p="C" class="' + (_sePrio === 'C' ? 'on' : '') + '" onclick="seasonPrio(\'C\')">C · à l\'entraînement</button></div>'
    + '<button type="button" class="se-go" onclick="seasonAdd()">Ajouter et adapter le plan</button></div></div>'
    + (past.length ? '<div class="se-sec"><p class="se-h">Dernières courses</p>' + past.map(line).join('') + '</div>' : '');
}
function seasonPrio(p){ _sePrio = p === 'C' ? 'C' : 'B'; document.querySelectorAll('.se-pri button').forEach(function(b){ b.classList.toggle('on', b.dataset.p === _sePrio); }); }
// plan visé par une date : prépa en cours (état affiché) ou prépa à venir (prep_next/state)
function _seTarget(date){
  const nst = _seNextSt;
  if(nst && nst.plan_start_date && date >= prIso(prMonday(nst.plan_start_date))) return { st: nst, next: true };
  return { st: state, next: false };
}
async function _seWrite(T, up){
  if(T.next){ Object.keys(up).forEach(function(k){ if(up[k] === null) delete T.st[k]; else T.st[k] = up[k]; }); await _prepRef('prep_next/state').update(up); }
  else { Object.keys(up).forEach(function(k){ if(up[k] === null) delete state[k]; else state[k] = up[k]; }); }
}
async function seasonAdd(){
  const name = (document.getElementById('se-name').value || '').trim(), date = document.getElementById('se-date').value, km = parseFloat(document.getElementById('se-km').value);
  if(!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)){ alert('Indique le nom et la date de la course.'); return; }
  if(date < prTodayIso()){ alert('Choisis une date à venir.'); return; }
  const race = { id: 'se' + Date.now().toString(36), name: name.slice(0, 40), date: date, km: km, prio: _sePrio };
  const T = _seTarget(date), C = seasonRaceChanges(T.st, race);
  let msg = '✅ ' + race.name + ' ajoutée';
  if(!C.error){
    await _seWrite(T, C.sets);
    race.applied = { at: new Date().toISOString(), next: T.next, sets: C.sets, prev: C.prev, notes: C.notes };
    msg += ' et intégrée au plan' + (C.notes.length ? ' : ' + C.notes.length + ' séance' + (C.notes.length > 1 ? 's' : '') + ' adaptée' + (C.notes.length > 1 ? 's' : '') : '');
  } else msg += ' (hors de tes prépas : pas de séance modifiée)';
  const S = state._season && Array.isArray(state._season.races) ? state._season : { races: [] };
  state._season = { races: S.races.concat([race]) };
  save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; rendered.stats = false; }
  try { renderHome(); } catch(e) { diagSilent(e, 'season:seasonAdd'); }
  seasonRender(msg + (race.applied && race.applied.notes.length ? '<ul class="se-notes">' + race.applied.notes.map(function(n){ return '<li>' + _seEsc(n) + '</li>'; }).join('') + '</ul>' : ''));
}
async function seasonRemove(id){
  const S = (state._season || {}).races || [], r = S.find(function(x){ return x.id === id; }); if(!r) return;
  if(!confirm('Retirer ' + r.name + ' de ta saison ?' + (r.applied ? ' Les séances adaptées reprennent leur version d\'avant.' : ''))) return;
  let kept = [];
  if(r.applied){
    const T = r.applied.next ? { st: _seNextSt || {}, next: true } : { st: state, next: false }, U = seasonRaceUndo(T.st, r.applied);
    kept = U.kept; if(Object.keys(U.up).length) await _seWrite(T, U.up);
  }
  state._season = { races: S.filter(function(x){ return x.id !== id; }) };
  save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; rendered.stats = false; }
  try { renderHome(); } catch(e) { diagSilent(e, 'season:seasonRemove'); }
  seasonRender('↩ ' + _seEsc(r.name) + ' retirée' + (kept.length ? ' (' + kept.length + ' séance' + (kept.length > 1 ? 's' : '') + ' déjà faite' + (kept.length > 1 ? 's' : '') + ' ou retouchée' + (kept.length > 1 ? 's' : '') + ' gardée' + (kept.length > 1 ? 's' : '') + ')' : ''));
}

// ─── Demandé (18 déc.) : la prépa du semi de Paris devient la prépa du marathon de Paris (4 avril 2027) ───
// une fois (compte admin) : objectif marathon, semaines à venir recalculées par le générateur (semaines passées et en cours
// gardées, ni séance faite ni semaine avec une séance faite touchée), semi du 7 mars gardé en course étape B (seasonRaceChanges :
// course insérée, 2 jours avant allégés, récupération), allures recalées ensuite sur la VMA (vmaAutoApply) ; chargé à la
// demande par preps.js le temps de la bascule. Renvoie {weeks, sessions, semi} ou null (prépa qui n'est pas celle du semi)
const SE_MARA = { date: '2027-04-04', name: 'Marathon de Paris', target: '03:10:00', semi: { id: 'se-semi-paris-2027', name: 'Semi de Paris', date: '2027-03-07', km: 21.1, prio: 'B' } };
function seasonToMarathon(st, today){
  st = st || state; today = today || prTodayIso();
  let ob = st.onboarding; if(typeof ob === 'string') try { ob = JSON.parse(ob); } catch(e) { ob = null; }
  if(!ob || st._mara_v1 || !st.plan_start_date || ob.course !== 'Semi-marathon' || ob.date !== SE_MARA.semi.date) return null;
  const ob2 = Object.assign({}, ob, { course: 'Marathon', date: SE_MARA.date, race_name: SE_MARA.name, race_distance_km: 42.195, target_time: SE_MARA.target, plan_start_date: st.plan_start_date });
  const gen = generateAthletePlan(Object.assign({}, ob2, { recette: st._recette || null }));
  const mon = prIso(prMonday(st.plan_start_date)), cw = Math.floor(_seDays(mon, today) / 7) + 1;
  // heure du semi d'après sa séance « course » actuelle
  const old = prSessions(st).filter(function(s){ return s.type === 'race' && s.date === SE_MARA.semi.date; })[0];
  const semi = Object.assign({}, SE_MARA.semi, { time: (old && old.x.sched_time) || '09:30' });
  let nW = 0, nS = 0;
  for(let w = cw + 1; w <= 60; w++){
    let keep = false, ei = 0;
    for(; ei <= 50 && st['extra_w' + w + '_s' + ei] !== undefined; ei++) if(st['extra_w' + w + '_s' + ei + '_done'] || st['extra_w' + w + '_s' + ei + '_km'] != null) keep = true;
    const has = gen['extra_w' + w + '_s0'] !== undefined;
    if(keep || (!ei && !has)) { if(!has && !ei) break; continue; }
    for(let i = 0; i < ei; i++) ['', '_skip', '_skip_reason', '_sched', '_perf'].forEach(function(x){ delete st['extra_w' + w + '_s' + i + x]; });
    delete st['meta_w' + w];
    if(!has) continue;
    for(let i = 0; i <= 50 && gen['extra_w' + w + '_s' + i] !== undefined; i++){
      let v = gen['extra_w' + w + '_s' + i];
      // course test du générateur : le vrai semi (7 mars) en tient lieu → sortie longue EF aux mêmes km
      try { const x = JSON.parse(v); if(x.type === 'race' && x.sched_date !== SE_MARA.date){ x.type = 'long'; x.d = 'Sortie longue EF|' + x.km + ' km EF · allure confort, FC basse'; v = JSON.stringify(x); } } catch(e) {}
      if(typeof shoeForType === 'function') try { const x = JSON.parse(v); if(!x.shoe) x.shoe = shoeForType(x.type); v = JSON.stringify(x); } catch(e) {}
      st['extra_w' + w + '_s' + i] = v; nS++;
    }
    if(gen['meta_w' + w] !== undefined) st['meta_w' + w] = gen['meta_w' + w];
    nW++;
  }
  ['plan_version', 'plan_peak_week', 'plan_config'].forEach(function(k){ if(gen[k] !== undefined) st[k] = gen[k]; });
  st.onboarding = ob2; st.target_time = SE_MARA.target; st.race_distance_km = 42.195;
  // le semi : course étape « à fond » dans la nouvelle prépa
  const C = seasonRaceChanges(st, semi);
  // la sortie longue des 6 jours avant le semi : remplacée par le semi lui-même
  if(!C.error) prSessions(st).forEach(function(s){ const d = _seDays(s.date || '', semi.date); if(!s.done && !s.skip && s.type === 'long' && d >= 1 && d <= 6){ C.sets[s.key + '_skip'] = true; C.sets[s.key + '_skip_reason'] = 'remplacée par le ' + semi.name; C.prev[s.key + '_skip'] = null; C.prev[s.key + '_skip_reason'] = null; C.notes.push(s.title + ' → retirée (semi)'); } });
  if(!C.error){ Object.keys(C.sets).forEach(function(k){ st[k] = C.sets[k]; }); semi.applied = { at: new Date().toISOString(), next: false, sets: C.sets, prev: C.prev, notes: C.notes }; }
  const S = st._season && Array.isArray(st._season.races) ? st._season.races.filter(function(r){ return r.id !== semi.id; }) : [];
  st._season = { races: S.concat([semi]) };
  // repères liés aux anciennes séances à venir : effacés (les allures sont recalées sur la VMA au lancement suivant)
  ['_vma_apply', '_plan_refused', '_lib_pick', '_coach_review', '_goal_check'].forEach(function(k){ delete st[k]; });
  st._mara_v1 = today;
  return { weeks: nW, sessions: nS, semi: !C.error, from: cw + 1 };
}
// demandé (19 déc.) : deux vraies sorties longues de marathon, une fois (compte admin) — 30 km mi-février (≥ 2 semaines avant le
// semi) et 32 km dont 10 km à allure marathon vers le 21 mars (2 semaines avant), sur la plus longue sortie de chaque fenêtre ;
// annulable (« Qui a changé ton plan »). Renvoie {n} ou null
const SE_LONG = [{ from: '2027-02-01', to: '2027-02-21', km: 30 }, { from: '2027-03-14', to: '2027-03-24', km: 32, mp: 10 }];
function seasonLongPeaks(st, today){
  st = st || state; today = today || prTodayIso();
  let ob = st.onboarding; if(typeof ob === 'string') try { ob = JSON.parse(ob); } catch(e) { ob = null; }
  if(st._long30_v1 || !ob || ob.course !== 'Marathon' || ob.date !== SE_MARA.date) return null;
  const S = prSessions(st).filter(function(s){ return !s.done && !s.skip && s.type === 'long' && s.date > today; });
  const tgt = typeof prTimeSec === 'function' ? prTimeSec(st.target_time || ob.target_time) : 11400, mp = prPace(Math.round((tgt || 11400) / 42.195));
  const sel = [];
  SE_LONG.forEach(function(L){
    const s = S.filter(function(x){ return x.date >= L.from && x.date <= L.to; }).sort(function(a, b){ return b.kmPlan - a.kmPlan; })[0];
    if(!s || s.kmPlan >= L.km) return;
    const after = L.mp ? { t: 'Sortie longue ' + L.km + ' km', type: 'long', km: L.km, d: (L.km - L.mp) + ' km EF puis ' + L.mp + ' km à ' + mp + '/km (allure marathon) · ravito comme le jour J : un gel toutes les 40-45 min' }
      : { t: 'Sortie longue ' + L.km + ' km', type: 'long', km: L.km, d: L.km + ' km EF · allure confort, FC basse · teste ta stratégie de ravito : un gel toutes les 40-45 min' };
    sel.push({ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: after, kind: 'long30', reason: 'Sortie longue de marathon (' + L.km + ' km), demandée' });
  });
  st._long30_v1 = today;
  if(!sel.length) return { n: 0 };
  const r = prApplyChanges(sel, { kind: 'long30', at: new Date().toISOString() });
  return { n: r.n };
}
// demandé (18 déc., audit du plan) : fin de prépa marathon réécrite une fois, semaine par semaine (le générateur sautait de
// 34 à 51 km et de 13 à 26 km de sortie longue, mettait 69 km en « affûtage » et une seule séance dans la semaine du marathon) :
// 4 séances / sem. (lun EF, mer EF, jeu qualité, sam longue), +10 % au plus par semaine, 3 semaines de charge puis 1 allégée,
// allure marathon progressive (2 × 4 km → 2 × 5 km → 6, 8 puis 10 km dans la longue), semi du 7 mars préparé (rappel, veille),
// récupération, 32 km, affûtage −25 %, semaine du marathon complète. Séances faites jamais touchées ; annulable (kind marafix)
const SE_EF = "5'20 — 5'45 /km · aisance respiratoire", SE_LG = "5'20 — 5'45 /km · régulier, FC basse", SE_T = "4'08 — 4'13 /km";
const SE_FIX_PH = [['2026-12-21', 'Semaine allégée', 'r'], ['2026-12-28', 'Développement', ''], ['2027-01-04', 'Développement', ''], ['2027-01-11', 'Développement', ''],
  ['2027-01-18', 'Semaine allégée', 'r'], ['2027-01-25', 'Spécifique marathon', ''], ['2027-02-01', 'Spécifique marathon', ''], ['2027-02-08', 'Semaine allégée', 'r'],
  ['2027-02-15', 'Pic : 30 km', ''], ['2027-02-22', 'Spécifique semi', ''], ['2027-03-01', 'Semaine du semi', ''], ['2027-03-08', 'Récupération du semi', 'r'],
  ['2027-03-15', 'Pic : 30 km', 'p'], ['2027-03-22', 'Affûtage', 't'], ['2027-03-29', 'Semaine du marathon', 't']];
const SE_FIX = [
  ['2026-12-21', 'ef', 8, 'Footing facile', SE_EF], ['2026-12-23', 'ef', 7, 'Footing facile', SE_EF + ' · très facile'],
  ['2026-12-24', 'frac', 8, 'Fartlek 8 × 1 min', "2 km EF · 8 × 1 min à 3'28 — 3'36 /km · récup 1 min trot · 2 km EF"], ['2026-12-26', 'long', 14, 'Sortie longue', SE_LG],
  ['2026-12-28', 'ef', 10, 'Footing + lignes droites', SE_EF + ' · 5 lignes droites à la fin'], ['2026-12-30', 'ef', 8, 'Footing facile', SE_EF],
  ['2026-12-31', 'tempo', 10, 'Seuil 3 × 10 min', '3 km EF · 3 × 10 min à ' + SE_T + ' · récup 2 min · 2 km EF'], ['2027-01-02', 'long', 17, 'Sortie longue', SE_LG],
  ['2027-01-04', 'ef', 10, 'Footing + lignes droites', SE_EF + ' · 5 lignes droites à la fin'], ['2027-01-06', 'ef', 8, 'Footing facile', SE_EF],
  ['2027-01-07', 'tempo', 12, 'Allure marathon 2 × 4 km', "2 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF"], ['2027-01-09', 'long', 19, 'Sortie longue', SE_LG],
  ['2027-01-11', 'ef', 11, 'Footing + lignes droites', SE_EF + ' · 5 lignes droites à la fin'], ['2027-01-13', 'ef', 8, 'Footing facile', SE_EF],
  ['2027-01-14', 'tempo', 12, 'Seuil 2 × 15 min', '3 km EF · 2 × 15 min à ' + SE_T + ' · récup 3 min · 2 km EF'], ['2027-01-16', 'long', 21, 'Sortie longue', SE_LG],
  ['2027-01-18', 'ef', 9, 'Footing facile', SE_EF], ['2027-01-20', 'ef', 7, 'Footing facile', SE_EF + ' · très facile'],
  ['2027-01-21', 'frac', 11, 'VMA 5 × 1 000 m', "3 km EF · 5 × 1000 m à 3'45 — 3'50 /km · récup 2 min trot · 2 km EF"], ['2027-01-23', 'long', 15, 'Sortie longue', SE_LG],
  ['2027-01-25', 'ef', 11, 'Footing + lignes droites', SE_EF + ' · 5 lignes droites à la fin'], ['2027-01-27', 'ef', 9, 'Footing facile', SE_EF],
  ['2027-01-28', 'tempo', 14, 'Allure marathon 2 × 5 km', "2 km EF · 2 × 5 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF"], ['2027-01-30', 'long', 23, 'Sortie longue', SE_LG],
  ['2027-02-01', 'ef', 11, 'Footing + lignes droites', SE_EF + ' · 5 lignes droites à la fin'], ['2027-02-03', 'ef', 9, 'Footing facile', SE_EF],
  ['2027-02-04', 'tempo', 12, 'Seuil 3 × 12 min', '3 km EF · 3 × 12 min à ' + SE_T + ' · récup 2 min · 2 km EF'],
  ['2027-02-06', 'long', 26, 'Sortie longue 26 km', "20 km EF à 5'20 — 5'45 /km puis 6 km à 4'30 /km (allure marathon)"],
  ['2027-02-08', 'ef', 9, 'Footing facile', SE_EF], ['2027-02-10', 'ef', 8, 'Footing facile', SE_EF + ' · très facile'],
  ['2027-02-11', 'frac', 9, 'Vitesse 8 × 400 m', "3 km EF · 8 × 400 m à 3'28 — 3'34 /km · récup 1'15 trot · 2 km EF"], ['2027-02-13', 'long', 18, 'Sortie longue', SE_LG],
  ['2027-02-15', 'ef', 11, 'Footing + lignes droites', SE_EF + ' · 5 lignes droites à la fin'], ['2027-02-17', 'ef', 8, 'Footing facile', SE_EF],
  ['2027-02-18', 'tempo', 10, 'Seuil 3 × 8 min', '3 km EF · 3 × 8 min à ' + SE_T + ' · récup 2 min · 2 km EF'],
  ['2027-02-20', 'long', 30, 'Sortie longue 30 km', "30 km EF à 5'20 — 5'45 /km · teste ton ravito : un gel toutes les 40-45 min"],
  ['2027-02-22', 'ef', 10, 'Footing facile', SE_EF + ' · récupère des 30 km'], ['2027-02-24', 'ef', 9, 'Footing facile', SE_EF],
  ['2027-02-25', 'tempo', 12, 'Rythme semi 3 × 2 km', "3 km EF · 3 × 2 km à 4'12 — 4'15 /km (ton rythme du semi) · récup 2 min · 2 km EF"],
  ['2027-02-27', 'long', 20, 'Sortie longue 20 km', "14 km EF à 5'20 — 5'45 /km puis 6 km à 4'30 /km (allure marathon)"],
  ['2027-03-01', 'ef', 9, 'Footing facile', SE_EF], ['2027-03-03', 'ef', 8, 'Footing facile', SE_EF],
  ['2027-03-04', 'tempo', 8, 'Rappel rythme semi 3 × 1 km', "2 km EF · 3 × 1 km à 4'15 /km · récup 1'30 · 2 km EF · rester frais"],
  ['2027-03-06', 'ef', 4, 'Footing veille de course', "4 km très facile · 3 lignes droites"],
  ['2027-03-08', 'ef', 6, 'Footing récupération', "Très facile · 6'00 /km ou plus lent · lendemain du semi"], ['2027-03-10', 'ef', 8, 'Footing facile', SE_EF],
  ['2027-03-11', 'ef', 8, 'Footing + lignes droites', SE_EF + ' · 4 lignes droites à la fin · pas encore d\'intensité'], ['2027-03-13', 'long', 18, 'Sortie longue', SE_LG],
  ['2027-03-15', 'ef', 10, 'Footing facile', SE_EF], ['2027-03-17', 'ef', 8, 'Footing facile', SE_EF],
  ['2027-03-18', 'ef', 9, 'Footing + lignes droites', SE_EF + ' · 6 lignes droites à la fin · garde tes jambes pour samedi'],
  ['2027-03-20', 'long', 30, 'Sortie longue 30 km', "22 km EF à 5'20 — 5'45 /km puis 8 km à 4'30 /km (allure marathon) · ravito comme le jour J : un gel toutes les 40-45 min"],
  ['2027-03-22', 'ef', 8, 'Footing facile', SE_EF], ['2027-03-24', 'ef', 8, 'Footing facile', SE_EF],
  ['2027-03-25', 'tempo', 11, 'Allure marathon 2 × 4 km', "2 km EF · 2 × 4 km à 4'30 /km (allure marathon) · récup 1 km EF · 1 km EF"], ['2027-03-27', 'long', 18, 'Sortie longue', SE_LG],
  ['2027-03-29', 'ef', 8, 'Footing facile', SE_EF], ['2027-03-31', 'tempo', 8, 'Rappel allure marathon 3 × 1 km', "2 km EF · 3 × 1 km à 4'30 /km (allure marathon) · récup 500 m trot · 2 km EF"],
  ['2027-04-01', 'ef', 5, 'Footing + lignes droites', "5 km très facile · 4 lignes droites"], ['2027-04-03', 'ef', 4, 'Footing veille du marathon', "4 km très facile · 3 lignes droites · prépare tes affaires"]];
// échauffement de 3 km au moins (demandé) : séances de qualité de la prépa revue
SE_FIX.forEach(function(f){ const r = (f[1] === 'tempo' || f[1] === 'frac') && slWarm3(f[4], f[2]); if(r){ f[4] = r.d; f[2] = r.km; } });
function seasonMaraFix(st, today){
  st = st || state; today = today || prTodayIso();
  let ob = st.onboarding; if(typeof ob === 'string') try { ob = JSON.parse(ob); } catch(e) { ob = null; }
  if(st._mara_fix_v1 || !st._mara_v1 || !ob || ob.course !== 'Marathon' || ob.date !== SE_MARA.date) return null;
  const mon = function(d){ return prIso(prMonday(d)); }, have = {}, want = {}, sel = [];
  prSessions(st).forEach(function(s){ if(s.done || s.skip || s.type === 'race' || (s.x && s.x._season) || !s.date || s.date < today) return; (have[mon(s.date)] = have[mon(s.date)] || []).push(s); });
  SE_FIX.forEach(function(f){ if(f[0] >= today) (want[mon(f[0])] = want[mon(f[0])] || []).push(f); });
  Object.keys(want).forEach(function(m){
    const H = (have[m] || []).sort(function(a, b){ return a.date < b.date ? -1 : 1; });
    want[m].forEach(function(f, i){
      const s = H[i], after = { t: f[3], d: f[4], km: f[2], type: f[1] };
      if(s) sel.push({ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: after, kind: 'rewrite', reason: 'Prépa marathon revue : progression régulière' });
      else sel.push({ field: 'add', date: f[0], title: f[3], type: f[1], after: Object.assign({ date: f[0], time: (H[0] && H[0].x.sched_time) || st.run_time || '12:00' }, after), kind: 'rewrite', reason: 'Prépa marathon revue : séance ajoutée' });
    });
  });
  // phases : semaines allégées, pic et affûtage au bon endroit
  SE_FIX_PH.forEach(function(P){ if(P[0] < mon(today)) return; const w = prWeekOfDate(st, P[0]); if(w && st['meta_w' + w] !== undefined) st['meta_w' + w] = JSON.stringify({ phase: P[1], isRecov: P[2] === 'r', isPeak: P[2] === 'p', isTaper: P[2] === 't' }); });
  st.plan_peak_week = prWeekOfDate(st, '2027-03-15') || st.plan_peak_week;
  // le semi retiré plus tard (Ma saison) ne remet plus les séances d'avant la révision : seule la course est retirée
  ((st._season || {}).races || []).forEach(function(r){
    if(r.id !== SE_MARA.semi.id || !r.applied || !r.applied.sets) return;
    const k = Object.keys(r.applied.sets).filter(function(k){ try { return JSON.parse(r.applied.sets[k])._season === r.id; } catch(e) { return false; } }), sets = {}, prev = {};
    k.forEach(function(x){ sets[x] = r.applied.sets[x]; prev[x] = null; }); r.applied.sets = sets; r.applied.prev = prev;
  });
  st._mara_fix_v1 = today;
  if(!sel.length) return { n: 0 };
  const r = prApplyChanges(sel, { kind: 'marafix', at: new Date().toISOString() });
  return { n: r.n, add: sel.filter(function(p){ return p.field === 'add'; }).length };
}
// audit des sorties longues (demandé, 19 déc.) : une fois, annulable (kind ask) — seulement si la séance est encore celle de la prépa revue
//  • 27 févr. : 22 km dont 8 à allure marathon → 20 km dont 6 (rythme semi 2 jours avant, semi 8 jours après)
//  • 20 mars : 32 km dont 10 à allure marathon → 30 km dont 8 (fin de la récup du semi, 15 jours avant le marathon)
const SE_LFIX = [{ date: '2027-02-27', km: 22 }, { date: '2027-03-20', km: 32 }];   // semaine de la séance (jour du plan de l'athlète)
function seasonLongFix(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._long_fix_v1 || !st._mara_fix_v1) return null;
  st._long_fix_v1 = today;
  const sel = [];
  SE_LFIX.forEach(function(L){
    const f = SE_FIX.filter(function(x){ return x[0] === L.date; })[0], m = prIso(prMonday(L.date)), s = prSessions(st).filter(function(x){ return !x.done && !x.skip && x.type === 'long' && x.date && prIso(prMonday(x.date)) === m && +x.kmPlan === L.km; })[0];
    if(!f || !s || s.date < today) return;
    sel.push({ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: { t: f[3], d: f[4], km: f[2], type: f[1] }, kind: 'rewrite', reason: 'Audit des sorties longues : ' + L.km + ' → ' + f[2] + ' km' });
    // le moteur ne la rallonge plus (ni km, ni allure marathon en plus) jusqu'à sa date : refus retenu, effaçable dans MAJ le plan
    const R = st._plan_refused = Object.assign({}, st._plan_refused || {});
    ['km', 'detail', 'session'].forEach(function(fd){ R[s.key + '|' + fd + '|up'] = { at: today, until: s.date, title: f[3], t: 'Gardée à ' + f[2] + ' km (audit des sorties longues)' }; });
  });
  if(SE_FIX_PH.some(function(P){ return P[0] === '2027-03-15'; })){ const w = prWeekOfDate(st, '2027-03-15'); let m = null; try { m = JSON.parse(st['meta_w' + w] || 'null'); } catch(e) {} if(m && /32 km/.test(m.phase || '')){ m.phase = 'Pic : 30 km'; st['meta_w' + w] = JSON.stringify(m); } }
  if(!sel.length) return { n: 0 };
  return { n: prApplyChanges(sel, { kind: 'ask', at: new Date().toISOString() }).n };
}
// demandé (19 déc.) : échauffement de 3 km au moins sur toutes les séances de qualité à venir (« 2 km EF · … ») — le retour au calme
// absorbe la différence (1 km au moins) ; séances de la bibliothèque réécrites (échauffement 3 km) ; une fois, annulable (kind ask)
function seasonWarmFix(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._warm3_v1) return null;
  st._warm3_v1 = today;
  const sel = [];
  prSessions(st).forEach(function(s){
    if(s.done || s.skip || !s.date || s.date < today || (s.type !== 'tempo' && s.type !== 'frac') || (typeof vmaIsPart === 'function' && vmaIsPart(s))) return;
    let after = null;
    if(s.x && s.x.lib && SL_BY_ID[s.x.lib.id]){
      let b = slOfSession(s, st); if(b && s.x.lib.fit && typeof slAdjustCool === 'function') b = slAdjustCool(b, s.kmPlan);
      if(b && b.text !== s.detail){ const A = slAsSession(b); A.lib = Object.assign({}, s.x.lib, { at: today }); after = { t: s.title, d: b.text, km: b.km, type: s.type, lib: A.lib }; }
    } else { const r = slWarm3(s.detail, s.kmPlan); if(r) after = { t: s.title, d: r.d, km: r.km, type: s.type }; }
    if(after) sel.push({ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: after, kind: 'rewrite', reason: 'Échauffement de 3 km au moins' });
  });
  if(!sel.length) return { n: 0 };
  return { n: prApplyChanges(sel, { kind: 'ask', at: new Date().toISOString() }).n };
}
// demandé (19 déc.) : le 10 km des Champs-Élysées (dimanche 7 février) dans la prépa marathon — course étape « à fond » (B),
// 8 semaines avant le marathon ; une fois (`_tenk_v1`), annulable (kind ask). La semaine du 10 km s'allège (rappel d'allure 10 km le
// jeudi, footing la veille à la place des 26 km), la suivante récupère (footing de récupération, pas d'intensité) et garde une longue
// de 24 km EF le samedi pour rester sur la progression vers les 30 km du 20 février.
const SE_TENK = { id: 'se-10k-champs-elysees-2027', name: '10 km des Champs-Élysées', date: '2027-02-07', km: 10, prio: 'B', time: '10:30' };
function seasonTenK(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._tenk_v1 || !st._mara_v1) return null;
  st._tenk_v1 = today;
  const R = Object.assign({}, SE_TENK), races = (st._season && st._season.races) || [];
  if(races.some(function(r){ return r.id === R.id || (r.date === R.date && +r.km === 10); })) return { n: 0, already: true };
  // la course : séance « course » de la saison (seule cette séance, les séances autour sont réécrites ci-dessous)
  const C = seasonRaceChanges(st, R); if(C.error) return { n: 0, error: C.error };
  const sets = {}, prev = {};
  Object.keys(C.sets).forEach(function(k){ try { if(JSON.parse(C.sets[k])._season === R.id){ sets[k] = C.sets[k]; prev[k] = null; st[k] = C.sets[k]; } } catch(e) {} });
  R.applied = { at: new Date().toISOString(), next: false, sets: sets, prev: prev, notes: ['Course ajoutée le ' + _seDate(R.date)] };
  st._season = { races: races.concat([R]) };
  // allure 10 km du moment (VMA / niveau)
  let k10 = 'à ton allure 10 km';
  try { const ctx = slCtx(st, {}), P = ctx && ctx.P && ctx.P.K10; if(P) k10 = 'à ' + prPace(P[0]) + ' — ' + prPace(P[1]) + ' /km (allure 10 km)'; } catch(e) { diagSilent(e, 'season:seasonTenK'); }
  const SE_EF2 = "5'20 — 5'45 /km · aisance respiratoire";
  const W = [
    ['2027-02-04', ['tempo', 'frac'], { t: 'Rappel allure 10 km 4 × 1 km', type: 'tempo', km: 9, d: '3 km EF · 4 × 1 km ' + k10 + ' · récup 1\'30 trot · 1 km EF · rester frais' }],
    ['2027-02-06', ['long'], { t: 'Footing veille de course', type: 'ef', km: 5, d: '5 km très facile · 3 lignes droites · prépare tes affaires' }],
    ['2027-02-08', ['ef'], { t: 'Footing récupération', type: 'ef', km: 6, d: "Très facile · 6'00 /km ou plus lent · lendemain du 10 km" }],
    ['2027-02-11', ['tempo', 'frac'], { t: 'Footing + lignes droites', type: 'ef', km: 8, d: SE_EF2 + ' · 5 lignes droites à la fin · pas encore d\'intensité' }],
    ['2027-02-13', ['long'], { t: 'Sortie longue 24 km', type: 'long', km: 24, d: "24 km EF à 5'20 — 5'45 /km · régulier, FC basse · relance vers les 30 km de la semaine suivante" }]];
  const S = prSessions(st), sel = [], used = {};
  W.forEach(function(w){
    const m = prIso(prMonday(w[0]));
    // la séance de ce type dans la même semaine (jour du plan de l'athlète), la plus proche de la date visée
    const c = S.filter(function(x){ return !x.done && !x.skip && x.date && x.date >= today && !used[x.key] && !(x.x && x.x._season) && w[1].indexOf(x.type) >= 0 && prIso(prMonday(x.date)) === m; })
      .sort(function(a, b){ return Math.abs(_seDays(a.date, w[0])) - Math.abs(_seDays(b.date, w[0])); })[0];
    if(!c) return; used[c.key] = 1;
    sel.push({ key: c.key, w: c.w, date: c.date, field: 'session', title: c.title, type: c.type, before: { t: c.title, d: c.detail, km: c.kmPlan, type: c.type }, after: w[2], kind: 'rewrite', reason: '10 km des Champs-Élysées : ' + w[2].t });
  });
  // phases : semaine du 10 km, puis récupération
  [['2027-02-01', 'Semaine du 10 km', false], ['2027-02-08', 'Récupération du 10 km', true]].forEach(function(P){ const w = prWeekOfDate(st, P[0]); if(w && st['meta_w' + w] !== undefined){ let m = {}; try { m = JSON.parse(st['meta_w' + w]) || {}; } catch(e) {} m.phase = P[1]; m.isRecov = P[2]; st['meta_w' + w] = JSON.stringify(m); } });
  const n = sel.length ? prApplyChanges(sel, { kind: 'ask', at: new Date().toISOString() }).n : 0;
  return { n: n, race: Object.keys(sets).length };
}
// demandé (21 déc.) : départ du 10 km à 10h30, temps visés des deux courses (10 km 39:50, semi 1:29:30) dans leur consigne et
// `_season.races[].target` (lu par le mode course), règle de l'objectif du marathon après le semi `_goal_rule` (lue par
// paGoalCheck : rien avant le semi, puis 1:29 ou moins → 3h05, jusqu'à 1:32 → 3h10, au-delà → 3h15) ; une fois `_goals_v1`
const SE_GOALS = { races: [{ id: 'se-10k-champs-elysees-2027', time: '10:30', target: 2390 }, { id: 'se-semi-paris-2027', target: 5370, rule: true }],
  rule: { id: 'se-semi-paris-2027', name: 'Semi de Paris', date: '2027-03-07', rows: [[5340, 11100], [5519, 11400], [86400, 11700]] } };
function seasonRaceGoals(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._goals_v1 || !st._tenk_v1) return null;
  st._goals_v1 = today;
  const races = ((st._season && st._season.races) || []).map(function(r){ return Object.assign({}, r); }), S = prSessions(st), sel = [];
  SE_GOALS.races.forEach(function(G){
    const R = races.filter(function(r){ return r.id === G.id; })[0]; if(!R) return;
    R.target = G.target; if(G.time) R.time = G.time;
    const s = S.filter(function(x){ return !x.done && x.x && x.x._season === G.id; })[0]; if(!s) return;
    if(G.time){
      let x = null; try { x = JSON.parse(st[s.key]); } catch(e) {}
      if(x){ x.sched_time = G.time; st[s.key] = JSON.stringify(x); }
      let sc = null; try { sc = JSON.parse(st[s.key + '_sched'] || 'null'); } catch(e) {}
      if(sc && sc.time){ sc.time = G.time; st[s.key + '_sched'] = JSON.stringify(sc); }
    }
    let d = 'course à fond · objectif ' + prTime(G.target) + ' (' + prPace(G.target / (+R.km || 10)) + '/km) · échauffement 3 km + 3 lignes droites';
    if(G.rule) d += ' · ensuite, objectif du marathon : 1:29 ou moins → 3h05, jusqu\'à 1:32 → 3h10, au-delà → 3h15';
    if(d !== s.detail) sel.push({ key: s.key, w: s.w, date: s.date, field: 'detail', title: s.title, type: s.type, before: s.detail, after: d, reason: 'Objectif ' + prTime(G.target) + ' (demandé)' });
  });
  st._season = { races: races };
  st._goal_rule = JSON.parse(JSON.stringify(SE_GOALS.rule));
  return { n: sel.length ? prApplyChanges(sel, { kind: 'ask', at: new Date().toISOString() }).n : 0 };
}
// demandé (21 déc.) : 5 séances par semaine pendant les 4 grosses semaines (footing facile, 27 km de plus) : le mardi, sinon
// le 1er jour libre (vendredi, dimanche…) ; une fois `_five_v1`, annulable (séances ajoutées, kind ask)
const SE_FIVE = [['2027-01-25', 7], ['2027-02-15', 7], ['2027-02-22', 6], ['2027-03-15', 7]], SE_FIVE_DAYS = [1, 4, 6, 0, 2, 3, 5];
function seasonFive(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._five_v1 || !st._mara_v1) return null;
  st._five_v1 = today;
  const S = prSessions(st), sel = [];
  SE_FIVE.forEach(function(F){
    const day = SE_FIVE_DAYS.map(function(o){ return prAddDays(F[0], o); }).filter(function(d){ return !S.some(function(x){ return x.date === d && !x.skip; }); })[0];
    if(!day || day < today) return;
    const m = prIso(prMonday(F[0])), W = S.filter(function(x){ return !x.skip && x.date && prIso(prMonday(x.date)) === m; });
    const ef = W.filter(function(x){ return x.type === 'ef'; })[0], pm = ef && String(ef.detail || '').match(/\d'\d\d — \d'\d\d \/km/);
    const time = (ef && ef.x && ef.x.sched_time) || '12:00';
    sel.push({ key: 'new:' + day, date: day, field: 'add', title: 'Footing facile', type: 'ef', before: null,
      after: { t: 'Footing facile', d: (pm ? pm[0] : "5'20 — 5'45 /km") + ' · aisance respiratoire · très facile · 5e séance de la semaine', km: F[1], type: 'ef', date: day, time: time },
      reason: '5 séances cette semaine (demandé)' });
  });
  return { n: sel.length ? prApplyChanges(sel, { kind: 'ask', at: new Date().toISOString() }).n : 0 };
}
// demandé (21 déc.) : semaines à 5 séances au même volume (+10 % au plus par rapport à la dernière semaine de charge) — le footing
// ajouté passe à 5 km et prend ses km aux deux autres footings : S10 65 → 57 km (lun 8, mer 6), S13 66 → 61 km (lun 9, mer 7),
// S17 64 → 62 km ; séance de qualité et sortie longue inchangées ; le moteur ne les rallonge plus jusqu'à leur date (refus retenu) ;
// une fois `_five_fix_v1`, annulable (kind ask)
const SE_FIVE_FIX = [['2027-01-25', [8, 6]], ['2027-02-15', [9, 7]], ['2027-03-15', null]];
function seasonFiveFix(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._five_fix_v1 || !st._five_v1) return null;
  st._five_fix_v1 = today;
  const S = prSessions(st), sel = [], R = st._plan_refused = Object.assign({}, st._plan_refused || {});
  SE_FIVE_FIX.forEach(function(F){
    const W = S.filter(function(x){ return !x.done && !x.skip && x.type === 'ef' && x.date && x.date >= today && prIso(prMonday(x.date)) === F[0]; })
      .sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    const five = function(x){ return /5e séance/.test(x.detail || ''); }, want = [];
    W.filter(five).forEach(function(x){ want.push([x, 5]); });
    if(F[1]) W.filter(function(x){ return !five(x); }).slice(0, 2).forEach(function(x, i){ want.push([x, F[1][i]]); });
    want.forEach(function(P){
      const x = P[0], km = P[1]; if(!(+x.kmPlan > km)) return;
      sel.push({ key: x.key, w: x.w, date: x.date, field: 'km', title: x.title, type: x.type, before: +x.kmPlan, after: km, reason: 'Semaine à 5 séances au même volume (+10 % au plus)' });
      R[x.key + '|km|up'] = { at: today, until: x.date, title: x.title, t: 'Gardée à ' + km + ' km (5 séances au même volume)' };
    });
  });
  return { n: sel.length ? prApplyChanges(sel, { kind: 'ask', at: new Date().toISOString() }).n : 0 };
}
// demandé (21 déc.) : jeudi 18 févr., « Seuil 3 × 8 min » → « Allure marathon 2 × 4 km » (13 km ; le seuil reste travaillé par le
// rythme semi du 25 févr. et le semi, plus de mois sans allure marathon, et plus de test VMA possible 2 jours avant les 30 km) ;
// footing du lundi 15 à 7 km (semaine à 62 km) ; course du 4 avril renommée « 🏆 Marathon de Paris » avec son objectif
// (`paRaceGoalText`, recalé par paGoalSet si l'objectif change) ; une fois `_am18_v1`, annulable (kind ask)
const SE_AM18 = { week: '2027-02-15', date: '2027-02-18', mon: 7 };
function seasonAmFix(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._am18_v1 || !st._mara_v1) return null;
  st._am18_v1 = today;
  const S = prSessions(st), sel = [], ob = st.onboarding || {};
  const tgt = prTimeSec(st.target_time || ob.target_time) || 11400, mp = prPace(Math.round(tgt / 42.195));
  const W = S.filter(function(x){ return !x.done && !x.skip && x.date && x.date >= today && prIso(prMonday(x.date)) === SE_AM18.week; });
  const q = W.filter(function(x){ return (x.type === 'tempo' || x.type === 'frac') && !prTestKeep(x); })
    .sort(function(a, b){ return Math.abs(_seDays(a.date, SE_AM18.date)) - Math.abs(_seDays(b.date, SE_AM18.date)); })[0];
  if(q){
    const after = { t: 'Allure marathon 2 × 4 km', type: 'tempo', km: 13, d: '3 km EF · 2 × 4 km à ' + mp + ' /km (allure marathon) · récup 1 km EF · 1 km EF' };
    sel.push({ key: q.key, w: q.w, date: q.date, field: 'session', title: q.title, type: q.type, before: { t: q.title, d: q.detail, km: q.kmPlan, type: q.type }, after: after, kind: 'rewrite', reason: 'Allure marathon à la place du seuil (demandé)' });
    const mon = W.filter(function(x){ return x.type === 'ef' && !/5e séance/.test(x.detail || ''); }).sort(function(a, b){ return a.date < b.date ? -1 : 1; })[0];
    if(mon && +mon.kmPlan > SE_AM18.mon){
      sel.push({ key: mon.key, w: mon.w, date: mon.date, field: 'km', title: mon.title, type: mon.type, before: +mon.kmPlan, after: SE_AM18.mon, reason: 'Semaine gardée à 62 km' });
      const R = st._plan_refused = Object.assign({}, st._plan_refused || {});
      R[mon.key + '|km|up'] = { at: today, until: mon.date, title: mon.title, t: 'Gardée à ' + SE_AM18.mon + ' km' };
    }
  }
  const race = typeof prepRace === 'function' ? prepRace() : null;
  const M = S.filter(function(x){ return !x.done && x.type === 'race' && !(x.x && x.x._season) && race && x.date === race.date; })[0];
  if(M && /marathon/i.test(ob.course || ob.race_name || '')){
    const t = '🏆 Marathon de Paris', d = paRaceGoalText(tgt, 42.195) + ' · échauffement léger 2 km';
    if(M.title !== t) sel.push({ key: M.key, w: M.w, date: M.date, field: 'title', title: M.title, type: M.type, before: M.title, after: t, reason: 'Course renommée (demandé)' });
    if(M.detail !== d) sel.push({ key: M.key, w: M.w, date: M.date, field: 'detail', title: M.title, type: M.type, before: M.detail, after: d, reason: 'Objectif du jour J' });
  }
  return { n: sel.length ? prApplyChanges(sel, { kind: 'ask', at: new Date().toISOString() }).n : 0 };
}
// demandé (21 déc.) : Evo SL et Boston en alternance pour l'entraînement (sorties longues entre elles, autres séances entre elles :
// jamais la même paire deux jours de suite, la moins usée d'abord), Adios Pro pour les courses ; règles de paires mises à jour
// pour les séances ajoutées ensuite ; une fois `_shoe_alt_v1`
function seasonShoeAlt(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._shoe_alt_v1 || !st._mara_v1) return null;
  st._shoe_alt_v1 = today;
  let arr = []; try { arr = JSON.parse(st._shoes || '[]') || []; } catch(e) {}
  const live = arr.filter(function(s){ return s && !s.retired; }), find = function(re){ const s = live.filter(function(x){ return re.test(x.name); })[0]; return s ? s.name : null; };
  const E = find(/evo ?sl/i), B = find(/boston/i), A = find(/adios/i);
  if(!E || !B) return { n: 0 };
  const km = function(n){ try { return typeof shoeKmTotal === 'function' ? (+shoeKmTotal(n) || 0) : 0; } catch(e) { return 0; } };
  const pair = km(B) <= km(E) ? [B, E] : [E, B];
  const S = prSessions(st).filter(function(x){ return !x.done && !x.skip && x.date && x.date >= today; })
    .sort(function(a, b){ const ka = a.date + ((a.x && a.x.sched_time) || ''), kb = b.date + ((b.x && b.x.sched_time) || ''); return ka < kb ? -1 : ka > kb ? 1 : 0; });
  let iL = 0, iO = 0, n = 0;
  S.forEach(function(s){
    let x = null; try { x = JSON.parse(st[s.key]); } catch(e) {} if(!x || x.type === 'rest') return;
    const want = x.type === 'race' ? (A || x.shoe) : x.type === 'long' ? pair[iL++ % 2] : pair[iO++ % 2];
    if(want && x.shoe !== want){ x.shoe = want; st[s.key] = JSON.stringify(x); n++; }
  });
  let r = {}; try { r = JSON.parse(st._shoe_rules || '{}') || {}; } catch(e) {}
  Object.assign(r, { ef: E, long: B, tempo: B, frac: E }); if(A) r.race = A;
  st._shoe_rules = JSON.stringify(r);
  return { n: n, E: E, B: B, A: A };
}
// demandé (19 déc.) : le « Test 5 km » du week-end du 19-20 déc. devient un seuil 2 × 8 min (10 km), une fois, annulable
function seasonSeuilFix(st, today){
  st = st || state; today = today || prTodayIso();
  if(st._seuil_v1 || today > '2026-12-20') return null;
  st._seuil_v1 = today;
  const s = prSessions(st).filter(function(x){ return !x.done && !x.skip && /^Test 5 ?km/i.test(x.title) && x.date >= '2026-12-19' && x.date <= '2026-12-20'; })[0];
  if(!s) return { n: 0 };
  const after = { t: 'Seuil 2 × 8 min', type: 'tempo', km: 10, d: "3 km EF · 2 × 8 min à 4'08 — 4'13 /km · récup 2 min · 2 km EF" };
  return { n: prApplyChanges([{ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: after, kind: 'rewrite', reason: 'Seuil 2 × 8 min à la place du test 5 km (demandé)' }], { kind: 'ask', at: new Date().toISOString() }).n };
}
