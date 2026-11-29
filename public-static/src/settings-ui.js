// ─── Réglages rares (à la demande, groupe settings) : Compte › « ✅ Validation automatique », « 🤖 Pilote automatique », historique d'une paire, imprévu, badges, allure EF, plan de course ───
// Les calculs et le reste des écrans restent dans auto-validate.js et autopilot.js (moteur).
function avOpenSettings(){
  _avCss();
  const on = avOn(), mc = document.getElementById('modal-container'), ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'av-set'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  const log = (state._autoval_log ? Object.keys(state._autoval_log).map(function(id){ return state._autoval_log[id]; }) : []).sort(function(a, b){ return String(b.at).localeCompare(String(a.at)); }).slice(0, 5);
  const row = function(x){ return '<li><b>' + (x.st === 'ok' ? '✅' : x.st === 'manual' ? '✋' : '·') + '</b> ' + prEsc(x.date || '') + ' · ' + prEsc(String(x.km || '').replace('.', ',')) + ' km · ' + prEsc(x.st === 'ok' ? x.title || 'validée' : x.reason || '') + '</li>'; };
  ov.innerHTML = '<div class="modal-box" style="max-height:90vh;"><div class="av-head"><div><p class="av-eb">Séances</p><p class="av-title">🤖 Validation automatique</p><p class="av-sub">Ta sortie est validée seule, ton ressenti te sera demandé</p></div>'
    + '<button class="av-x" onclick="document.getElementById(\'av-set\').remove()" aria-label="Fermer">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#F5F7FB;"><div style="padding:14px 16px 24px;display:flex;flex-direction:column;gap:10px;">'
    + '<button type="button" class="av-opt' + (on ? ' on' : '') + '" onclick="avSet(\'on\')"><b>Activée</b><span>Validée dès que les 3 sources concordent</span></button>'
    + '<button type="button" class="av-opt' + (!on ? ' on' : '') + '" onclick="avSet(\'off\')"><b>Désactivée</b><span>Tu valides toi-même chaque séance</span></button>'
    + (on ? '<button type="button" class="av-save" onclick="document.getElementById(\'av-set\').remove();avFinish()">🏁 J\'ai fini ma séance : vérifier maintenant</button>' : '')
    + '<div class="av-rules"><p>Validée seulement si :</p><ul><li>🟠 <b>Strava</b> · une course rattachée à une seule séance du plan</li><li>💚 <b>WHOOP</b> · l\'entraînement de cette sortie (mêmes horaires)</li><li>🌡️ <b>Météo</b> · au lieu et à l\'heure de la sortie</li></ul><p>Sinon : rien n\'est validé, tu reçois une notification pour valider à la main.</p></div>'
    + (log.length ? '<div class="av-rules"><p>Dernières sorties</p><ul>' + log.map(row).join('') + '</ul></div>' : '')
    + (typeof openQuickValidateHelp === 'function' ? '<button type="button" class="av-opt" onclick="document.getElementById(\'av-set\').remove();openQuickValidateHelp()"><b>⚡ Validation express</b><span>Raccourci iPhone : Strava pré-rempli</span></button>' : '') + '</div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
}
function openAutopilotSettings(){
  _apCss();
  const m = apMode(), mc = document.getElementById('modal-container'), ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'ap-set'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  const opt = function(v, t, d){ return '<button type="button" class="ap-opt' + (m === v ? ' on' : '') + '" onclick="apSetMode(\'' + v + '\')"><b>' + t + '</b><span>' + d + '</span></button>'; };
  ov.innerHTML = '<div class="modal-box" style="max-height:90vh;"><div class="ap-head"><div><p class="ap-eb">Plan</p><p class="ap-title">🤖 Pilote automatique</p><p class="ap-sub">Chaque nuit, ton plan des 7 prochains jours s\'ajuste à tes données</p></div>'
    + '<button class="ap-x" onclick="document.getElementById(\'ap-set\').remove()" aria-label="Fermer">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#F5F7FB;"><div style="padding:14px 16px 24px;display:flex;flex-direction:column;gap:8px;">'
    + opt('auto', 'Automatique', 'Les ajustements sont appliqués la nuit. Le brief du matin t\'explique ce qui a changé et pourquoi ; tu peux annuler en un geste.')
    + opt('suggest', 'Sur proposition', 'Rien n\'est modifié : le brief te signale les ajustements, tu les appliques dans « MAJ le plan ».')
    + opt('off', 'Désactivé', 'Le plan ne bouge que lorsque tu ouvres « MAJ le plan ».')
    + '<p style="font-size:12px;color:#64748B;margin:6px 2px 0;line-height:1.45;">Ce qui peut changer : allures (au plus 10 s/km par fois), km des séances, allègement après une fatigue WHOOP ou une douleur. Jamais : la course, une séance ajoutée, un jour déplacé. Un ajustement que tu annules n\'est pas refait.</p></div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
}
function openShoeHistory(shoeName){
  const sh=getShoes().find(s=>s.name===shoeName);
  if(!sh) return;
  const sessions=[];
  const _cw=getEffectiveCW();
  for(let ws=1;ws<_cw;ws++){
    getOrderedWeekSessions(ws).forEach(({s,ei})=>{
      if(s.shoe!==shoeName||s.km===0||!state[`extra_w${ws}_s${ei}_done`]) return;
      const kmReal=state[`extra_w${ws}_s${ei}_km`]!=null?state[`extra_w${ws}_s${ei}_km`]:s.km;
      sessions.push({title:sessionTitle(s),km:kmReal,ws});
    });
  }
  // Semaine en cours : séances déjà cochées
  getOrderedWeekSessions(_cw).forEach(({s,ei})=>{
    if(s.shoe!==shoeName||s.km===0) return;
    const done=state[`extra_w${_cw}_s${ei}_done`]||state[`extra_w${_cw}_s${ei}_km`]!=null;
    if(!done) return;
    const kmReal=state[`extra_w${_cw}_s${ei}_km`]!=null?state[`extra_w${_cw}_s${ei}_km`]:s.km;
    sessions.push({title:sessionTitle(s),km:kmReal,ws:_cw});
  });

  const mc=document.getElementById('modal-container');
  const overlay=document.createElement('div');
  overlay.className='modal-overlay';

  // Grouper par mois
  const byMonth={};
  sessions.forEach(s=>{
    const month=weeks[s.ws-1].month;
    if(!byMonth[month]) byMonth[month]=[];
    byMonth[month].push(s);
  });

  const rows=sessions.length===0
    ?`<p style="text-align:center;color:var(--muted);font-size:13px;padding:20px 0;">Aucune séance réalisée pour l'instant</p>`
    :Object.entries(byMonth).map(([month,seances])=>`
      <div style="font-size:10px;font-weight:700;color:var(--orange);text-transform:uppercase;letter-spacing:0.08em;padding:10px 0 4px;border-bottom:1px solid var(--border);">${month}</div>
      ${seances.map((s,i)=>`
        <div style="display:grid;grid-template-columns:40px 1fr 45px;align-items:center;gap:8px;padding:9px 0;${i<seances.length-1?'border-bottom:1px solid var(--border)':''}">
          <span style="font-size:11px;font-weight:600;color:var(--muted);">S${s.ws}</span>
          <span style="font-size:13px;color:var(--text);font-weight:500;">${s.title}</span>
          <span style="font-size:13px;font-weight:700;color:var(--text);text-align:right;">${s.km} km</span>
        </div>`).join('')}
    `).join('');
  const totalKm=Math.round(sessions.reduce((a,s)=>a+s.km,0)*10)/10;
  overlay.innerHTML=`<div class="modal-box" style="max-height:85vh;overflow-y:auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:12px;height:12px;border-radius:50%;background:${sh.color};display:inline-block;"></span>
        <p style="font-size:16px;font-weight:600;color:var(--text);">${shoeName}</p>
      </div>
      <button onclick="closeModal()" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:24px;line-height:1;">×</button>
    </div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:16px;">${sessions.length} séance${sessions.length>1?'s':''} · ${totalKm} km total</p>
    <div>${rows}</div>
  </div>`;
  overlay.onclick=e=>{if(e.target===overlay)closeModal();};
  _lockBodyScroll();
  mc.appendChild(overlay);
}
function openImprevu(){
  _pdCss(); const today = prTodayIso();
  _pdImp = { type: 'indispo', from: today, to: prAddDays(today, 2), changes: [] };
  const mc = document.getElementById('modal-container'), ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'pd-imprevu'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  ov.innerHTML = '<div class="modal-box" style="max-height:94vh;"><div class="pd-head imp"><div><p class="pd-eb">Plan</p><p class="pd-title">Un imprévu ?</p><p class="pd-sub">Le plan s\'adapte : séances clés déplacées, le reste allégé ou retiré</p></div><button class="pd-x" onclick="document.getElementById(\'pd-imprevu\').remove()" aria-label="Fermer">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#F3F6FC;"><div style="padding:14px 16px 18px;display:flex;flex-direction:column;gap:12px;">'
    + '<div class="pd-types">' + Object.keys(PD_IMPREVUS).map(function(k){ const t = PD_IMPREVUS[k]; return '<button type="button" class="pd-type' + (k === 'indispo' ? ' on' : '') + '" data-t="' + k + '" onclick="_pdImpSet(\'type\',\'' + k + '\')"><span>' + t[0] + '</span><b>' + t[1] + '</b><small>' + t[2] + '</small></button>'; }).join('') + '</div>'
    + '<div class="pd-card pd-dates"><label>Du<input type="date" id="pd-from" value="' + _pdImp.from + '" min="' + today + '" onchange="_pdImpSet(\'from\',this.value)"></label><label>Au<input type="date" id="pd-to" value="' + _pdImp.to + '" min="' + today + '" onchange="_pdImpSet(\'to\',this.value)"></label></div>'
    + '<p class="pd-sec">Ce qui change</p><div id="pd-imp-list" class="pd-card"></div></div></div>'
    + '<div class="pd-foot"><button type="button" id="pd-imp-apply" class="pd-btn" onclick="applyImprevu()">Appliquer</button></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
  _pdImpRender();
}
function openBadges(){
  _pdCss(); const B = prBadges(), got = state._badges || {};
  const mc = document.getElementById('modal-container'), ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'pd-badges'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  ov.innerHTML = '<div class="modal-box" style="max-height:90vh;"><div class="pd-head bdg"><div><p class="pd-eb">Ta prépa</p><p class="pd-title">🏅 Badges</p><p class="pd-sub">' + B.list.filter(function(b){ return b.on; }).length + ' sur ' + B.list.length + ' · série en cours : ' + B.c.streak + ' séance' + (B.c.streak > 1 ? 's' : '') + '</p></div><button class="pd-x" onclick="document.getElementById(\'pd-badges\').remove()" aria-label="Fermer">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#F3F6FC;"><div class="pd-bgrid">' + B.list.map(function(b){ return '<div class="pd-b' + (b.on ? ' on' : '') + '"><span>' + b.ico + '</span><b>' + prEsc(b.t) + '</b><small>' + (b.on ? (got[b.id] ? 'le ' + prFmtDate(got[b.id]) : 'obtenu') : 'à débloquer') + '</small></div>'; }).join('') + '</div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
}
function openEditEFModal(){
  if(document.getElementById('ef-edit-overlay')) return;
  const current = (state.ef_pace && state.ef_pace_auto !== 'true') ? state.ef_pace : (getBestEfPace() || state.ef_pace || "6'40");   // la valeur affichée
  const overlay = document.createElement('div');
  overlay.id = 'ef-edit-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9999;display:flex;align-items:flex-end;padding:0;';
  overlay.innerHTML = `
    <div style="width:100%;background:#fff;border-radius:20px 20px 0 0;padding:24px 20px max(20px,env(safe-area-inset-bottom));box-shadow:0 -4px 30px rgba(0,0,0,0.15);">
      <div style="width:36px;height:4px;background:#E0E0E0;border-radius:2px;margin:0 auto 20px;"></div>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
        <div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#0C447C,#1565C0);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
        </div>
        <div>
          <p style="font-size:16px;font-weight:800;color:#0C447C;margin:0;">Allure EF</p>
          <p style="font-size:12px;color:#888;margin:2px 0 0;">Endurance fondamentale — FC ${hrEfMax()-8}-${hrEfMax()} bpm</p>
        </div>
      </div>
      <p style="font-size:13px;color:#666;margin:12px 0 6px;">Saisir l'allure cible (ex : <b>5'45</b> ou <b>6'10</b>)</p>
      <input id="ef-pace-input" type="text" inputmode="text" placeholder="ex : 5'45" value="${current}"
        style="width:100%;box-sizing:border-box;font-size:28px;font-weight:800;color:#0C447C;text-align:center;border:2px solid #E0E0E0;border-radius:14px;padding:14px;outline:none;background:#F8FAFF;font-family:inherit;"
        oninput="this.style.borderColor='#0C447C'">
      <p id="ef-edit-err" style="color:#E24B4A;font-size:12px;text-align:center;margin:6px 0 0;min-height:18px;"></p>
      <button onclick="saveEditEF()" style="margin-top:12px;width:100%;padding:16px;background:linear-gradient(135deg,#0C447C,#1565C0);color:#fff;border:none;border-radius:14px;font-size:16px;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(12,68,124,0.35);">Enregistrer</button>
    </div>`;
  overlay.onclick = e => { if(e.target === overlay) closeEditEFModal(); };
  document.getElementById('modal-container').appendChild(overlay);
  setTimeout(() => { const inp = document.getElementById('ef-pace-input'); if(inp){ inp.focus(); inp.select(); } }, 300);
  if(typeof _lockBodyScroll === 'function') _lockBodyScroll();
}
function openRacePlan(){
  _pdCss();
  const I = prRaceInfo(); if(!I){ alert('Ajoute la date et la distance de ta course objectif pour préparer ton plan de course.'); return; }
  const saved = state._race_plan && state._race_plan.date === I.R.date ? state._race_plan : null;
  const mode = saved ? saved.mode : I.goal && I.real && I.goal >= I.real * 0.985 ? 'goal' : I.real ? 'real' : 'goal';
  _pdRace = { I: I, mode: mode, custom: saved && saved.mode === 'custom' ? saved.target : null };
  const mc = document.getElementById('modal-container'), ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'pd-race'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  ov.innerHTML = '<div class="modal-box" style="max-height:94vh;"><div class="pd-head race"><div><p class="pd-eb">Jour de course</p><p class="pd-title">🏁 Plan de course</p><p class="pd-sub">' + prEsc(I.R.name) + ' · ' + prFmtDate(I.R.date, { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + prEsc(I.time) + (I.days >= 0 ? ' · J-' + I.days : '') + '</p></div><button class="pd-x" onclick="document.getElementById(\'pd-race\').remove()" aria-label="Fermer">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#F3F6FC;"><div id="pd-race-c" style="padding:14px 16px 18px;display:flex;flex-direction:column;gap:12px;"></div></div>'
    + '<div class="pd-foot"><button type="button" class="pd-btn" onclick="saveRacePlan()">Enregistrer mon plan de course</button></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
  _pdRaceRender();
  if(I.days >= 0 && I.days <= 7){
    const P = _pdRace;
    (typeof firebase !== 'undefined' ? firebase.database().ref('live/race').once('value').then(function(s){ return s.val(); }).catch(function(){ return null; }) : Promise.resolve(null)).then(function(r){
      const p0 = r && r.date === I.R.date && Array.isArray(r.route) && r.route[0];
      if(p0) return prWxLoadAt(p0[0], p0[1]).then(function(w){ if(w){ P.wx = w; P.wxWhere = r.place || 'au départ'; } });
      return prWxLoad().then(function(w){ if(w){ P.wx = w; P.wxWhere = 'chez toi (lieu de la course non renseigné)'; } });
    }).then(function(){ if(_pdRace === P && document.getElementById('pd-race')) _pdRaceRender(); });
  }
}
