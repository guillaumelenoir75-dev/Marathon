// ─── Réglages rares (à la demande, groupe settings) : Compte › « ✅ Validation automatique », « 🤖 Pilote automatique », historique d'une paire, imprévu, badges, allure EF, plan de course, paires (ajout / modification), abonnement calendrier, course suivie terminée ───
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
function _shoeModalHtml({title, namePlaceholder='ex: Nike Pegasus 41', nameVal='', color='#1438A8', maxVal=600, saveBtn, colors=['#1438A8','#E8530A','#3B6D11','#534AB7','#D4537E','#C4960A','#888780','#0C447C']}){
  const colorBtns=colors.map(c=>`<button type="button" onclick="selectShoeColor('${c}')" id="sc-${c.replace('#','')}"
    style="width:36px;height:36px;border-radius:50%;background:${c};border:3px solid ${c===color?'#fff':'transparent'};cursor:pointer;transition:all 0.15s;box-shadow:${c===color?'0 0 0 2px '+c:'none'};flex-shrink:0;"
    ></button>`).join('');
  const maxOptions=[400,500,600,700,800,1000];
  const maxBtns=maxOptions.map(v=>`<button type="button" onclick="selectShoeMax(${v})" id="sm-${v}"
    style="flex:1;padding:8px 4px;border-radius:10px;border:1.5px solid ${v===maxVal?'#1B4FD8':'var(--border)'};background:${v===maxVal?'#EEF2FD':'var(--bg2)'};color:${v===maxVal?'#1B4FD8':'var(--muted)'};font-size:12px;font-weight:700;cursor:pointer;">
    ${v}</button>`).join('');
  return `<div class="modal-box" style="max-height:90vh;overflow-y:auto;">
    <div style="background:linear-gradient(135deg,#0C447C,#1B4FD8);padding:20px 20px 16px;border-radius:var(--radius) var(--radius) 0 0;flex-shrink:0;">
      <div style="width:36px;height:4px;border-radius:4px;background:rgba(255,255,255,0.3);margin:0 auto 14px;"></div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <p style="font-size:10px;font-weight:800;opacity:0.7;letter-spacing:0.1em;text-transform:uppercase;margin-bottom:4px;color:#fff;">👟 Chaussures</p>
          <p style="font-size:20px;font-weight:900;letter-spacing:-0.02em;color:#fff;">${title}</p>
        </div>
        <button onclick="closeModal()" style="background:rgba(255,255,255,0.2);border:none;cursor:pointer;color:#fff;font-size:18px;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;">×</button>
      </div>
      <div id="shoe-preview-strip" style="margin-top:14px;height:6px;border-radius:4px;background:rgba(255,255,255,0.2);overflow:hidden;">
        <div id="shoe-preview-bar" style="height:100%;width:100%;background:${color};border-radius:4px;transition:background 0.2s;"></div>
      </div>
    </div>
    <div style="padding:16px;display:flex;flex-direction:column;gap:14px;">
      <div>
        <p style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px;text-transform:uppercase;letter-spacing:0.05em;">Nom</p>
        <input type="text" id="new-shoe-name" placeholder="${namePlaceholder}" value="${nameVal}"
          style="background:var(--bg2);border:2px solid var(--border);border-radius:12px;padding:12px 14px;font-size:16px;font-weight:600;color:var(--text);width:100%;outline:none;box-sizing:border-box;"
          oninput="document.getElementById('shoe-preview-bar')&&(document.getElementById('shoe-preview-bar').style.background=document.getElementById('new-shoe-color').value)">
      </div>
      <div>
        <p style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.05em;">Couleur</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;" id="shoe-color-picker">${colorBtns}</div>
        <input type="hidden" id="new-shoe-color" value="${color}">
      </div>
      <div>
        <p style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.05em;">Durée de vie (km)</p>
        <p style="font-size:11px;color:var(--muted);margin-bottom:8px;">Distance maximale recommandée par le fabricant</p>
        <div style="display:flex;gap:6px;" id="shoe-max-picker">${maxBtns}</div>
        <input type="hidden" id="new-shoe-max" value="${maxVal}">
      </div>
      <p id="shoe-add-error" style="display:none;color:var(--error,#DC2626);font-size:12px;text-align:center;margin:0;"></p>
      <button onclick="${saveBtn}" style="width:100%;padding:14px;background:#1B4FD8;border:none;border-radius:14px;font-size:15px;font-weight:800;color:#fff;cursor:pointer;letter-spacing:-0.01em;">${title}</button>
    </div>
  </div>`;
}
function openAddShoeModal(){
  const mc=document.getElementById('modal-container');
  const overlay=document.createElement('div');
  overlay.className='modal-overlay';
  overlay.style.setProperty('--_overlay-bg','rgba(0,0,0,0.4)');
  overlay.innerHTML=_shoeModalHtml({title:'Nouvelle paire', saveBtn:'saveNewShoe()'});
  overlay.onclick=e=>{if(e.target===overlay)closeModal();};
  _lockBodyScroll();
  mc.appendChild(overlay);
  _initSwipeToDismiss(overlay, overlay.querySelector('.modal-box'));
  selectShoeColor('#1438A8');
}
function openEditShoeModal(name){
  const arr=getShoes();
  const sh=arr.find(s=>s.name===name);
  if(!sh) return;
  const mc=document.getElementById('modal-container');
  const overlay=document.createElement('div');
  overlay.className='modal-overlay';
  overlay.style.setProperty('--_overlay-bg','rgba(0,0,0,0.4)');
  overlay.innerHTML=_shoeModalHtml({
    title:'Modifier la paire',
    nameVal:sh.name,
    color:sh.color,
    maxVal:sh.max,
    saveBtn:`saveEditShoe('${name}')`
  });
  // Remplacer le hidden id="new-shoe-name" par id="edit-shoe-name" pour saveEditShoe
  const nameInput=overlay.querySelector('#new-shoe-name');
  if(nameInput) nameInput.id='edit-shoe-name';
  overlay.onclick=e=>{if(e.target===overlay)closeModal();};
  _lockBodyScroll();
  mc.appendChild(overlay);
  _initSwipeToDismiss(overlay, overlay.querySelector('.modal-box'));
  selectShoeColor(sh.color);
  selectShoeMax(sh.max);
}
async function showCalendarUrl() {
  const mc = document.getElementById('modal-container'); if(!mc) return;
  const old = document.getElementById('cal-modal'); if(old) old.remove();
  const ov = document.createElement('div');
  ov.className = 'modal-overlay'; ov.id = 'cal-modal'; ov.style.setProperty('--_overlay-bg', 'rgba(0,0,0,0.45)');
  ov.innerHTML = '<div class="modal-box" style="max-height:90vh;"><div style="flex-shrink:0;padding:16px;border-radius:24px 24px 0 0;color:#fff;background:linear-gradient(135deg,#15803D,#22C55E);display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">'
    + '<div><p style="font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;opacity:.8;margin:0;">Compte</p><p style="font-size:20px;font-weight:900;margin:2px 0;">📅 Calendrier</p><p style="font-size:12.5px;margin:0;opacity:.9;">Tes séances dans Calendrier, Google ou Outlook</p></div>'
    + '<button onclick="document.getElementById(\'cal-modal\').remove()" aria-label="Fermer" style="background:rgba(255,255,255,.2);border:none;color:#fff;width:34px;height:34px;border-radius:50%;font-size:20px;cursor:pointer;flex-shrink:0;">×</button></div>'
    + '<div class="modal-scroll-body" style="background:#F6FBF7;"><div style="padding:14px 16px 24px;display:flex;flex-direction:column;gap:12px;font-size:13.5px;color:#14532D;line-height:1.45;">'
    + '<div id="cal-link" style="background:#fff;border:1px solid #BBF7D0;border-radius:14px;padding:12px 14px;">⏳ Chargement de l\'adresse…</div>'
    + '<div id="cal-check" style="background:#fff;border:1px solid #BBF7D0;border-radius:14px;padding:12px 14px;">⏳ Vérification du calendrier…</div>'
    + '</div></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  mc.appendChild(ov);
  const token = await firebase.auth().currentUser.getIdToken();
  const link = document.getElementById('cal-link'), chk = document.getElementById('cal-check');
  try {
    const resp = await fetch(FUNCTIONS_BASE + '/calendarToken', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token } });
    const data = await resp.json();
    if(!data.url) throw new Error(data.error || 'pas d\'adresse');
    _calUrl = data.url;
    if(link) link.innerHTML = '<p style="margin:0 0 8px;font-weight:800;">Adresse d\'abonnement</p>'
      + '<p id="cal-url-txt" style="margin:0 0 10px;font-size:11.5px;word-break:break-all;color:#166534;background:#F0FDF4;border-radius:8px;padding:8px;">' + escHtmlCal(data.url) + '</p>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      + '<a href="' + escHtmlCal(data.url.replace(/^https:/, 'webcal:')) + '" style="flex:1;min-width:140px;text-align:center;padding:11px;border-radius:12px;background:#16A34A;color:#fff;font-weight:900;text-decoration:none;">📱 S\'abonner sur l\'iPhone</a>'
      + '<button type="button" id="cal-copy" onclick="calCopyUrl(this)" style="flex:1;min-width:120px;padding:11px;border-radius:12px;border:1.5px solid #16A34A;background:#fff;color:#15803D;font-weight:900;font:inherit;cursor:pointer;">📋 Copier</button></div>'
      + '<p style="margin:8px 0 0;font-size:11.5px;color:#4D7C0F;">Google / Outlook : « Ajouter par URL ». Mise à jour par ton agenda (Google : jusqu\'à 24 h).</p>';
  } catch(e) { if(link) link.textContent = '❌ Adresse indisponible : ' + e.message; }
  try {
    const r = await fetch(FUNCTIONS_BASE + '/calendar?debug=1', { headers: { 'Authorization': 'Bearer ' + token } });
    const j = await r.json();
    if(chk) chk.innerHTML = calCheckHtml(j, typeof prSessions === 'function' ? prSessions(state) : null, typeof prTodayIso === 'function' ? prTodayIso() : new Date().toISOString().slice(0, 10));
  } catch(e) { if(chk) chk.textContent = '❌ Vérification impossible : ' + e.message; }
}
function calCheckHtml(cal, sessions, today){
  if(!cal || !Array.isArray(cal.events)) return '❌ Réponse inattendue du calendrier.';
  const day = function(d){ return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const C = sessions ? calCompare(cal, sessions) : null;
  const pb = C ? C.missing.length + C.moved.length + C.extra.length : 0;
  let h = '<p style="margin:0 0 6px;font-weight:800;">' + (C && !pb ? '✅ Identique à ton plan' : C ? '⚠️ Écarts avec ton plan' : 'Contenu du calendrier') + ' · ' + cal.count + ' entrées</p>';
  if(C){
    C.missing.forEach(function(s){ h += '<p style="margin:2px 0;color:#B45309;">Manquante : ' + escHtmlCal(day(s.date) + ' · ' + s.title) + '</p>'; });
    C.moved.forEach(function(x){ h += '<p style="margin:2px 0;color:#B45309;">Date différente : ' + escHtmlCal(x.s.title + ' · ' + day(x.e.date) + ' au lieu de ' + day(x.s.date)) + '</p>'; });
    C.extra.forEach(function(e){ h += '<p style="margin:2px 0;color:#B45309;">En trop : ' + escHtmlCal(day(e.date) + ' · ' + e.title) + '</p>'; });
  }
  (cal.dups || []).forEach(function(d){ h += '<p style="margin:2px 0;color:#B45309;">Doublon dans ton plan (affiché une fois) : ' + escHtmlCal(day(d.date) + ' · ' + d.title) + '</p>'; });
  const next = cal.events.filter(function(e){ return e.date >= today; }).slice(0, 8);
  if(next.length){
    h += '<p style="margin:10px 0 4px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#4D7C0F;">À venir dans le calendrier</p>';
    next.forEach(function(e){ h += '<p style="margin:2px 0;display:flex;gap:8px;"><span style="min-width:88px;color:#166534;font-variant-numeric:tabular-nums;">' + escHtmlCal(day(e.date) + ' ' + e.time) + '</span><span>' + escHtmlCal(e.title) + '</span></p>'; });
  }
  return h;
}
async function openLivePastRace(i){
  const r = _livePast[i]; if(!r || document.getElementById('lv-past-sheet')) return;
  const url = LIVE_PAGE + '?course=' + encodeURIComponent(r.id);
  const ov = document.createElement('div'); ov.id = 'lv-past-sheet'; ov.className = 'ros';
  const day = r.date ? new Date(r.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  ov.innerHTML = '<div class="ros-box" role="dialog" aria-modal="true" aria-labelledby="lvp-title">'
    + '<div class="ros-head"><div class="ros-top"><button type="button" class="ros-x" onclick="closeLivePastRace()" aria-label="Fermer">×</button>'
    +   '<div style="min-width:0;"><p class="ros-eb">Suivi de course · terminé</p><p class="ros-title" id="lvp-title">' + _prepEsc(r.title) + '</p>'
    +   '<p class="ros-sub">' + _prepEsc([day.charAt(0).toUpperCase() + day.slice(1), r.result, r.note ? r.note.toLowerCase() : ''].filter(Boolean).join(' · ')) + '</p></div></div>'
    + '<div class="ros-acts"><button type="button" onclick="liveShareUrl(\'' + url + '\')">↗ Partager</button><a href="' + url + '" target="_blank" rel="noopener">🎬 Revoir la course</a></div></div>'
    + '<div class="ros-body" id="lvp-body"><p class="lvp-n">Chargement…</p></div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) closeLivePastRace(); });
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  let race = null, live = null;
  try {
    const db = firebase.database(), a = (await db.ref('live_archive/' + r.id).once('value')).val();
    if(a && a.race) { live = a; race = a.race; }
    else { const l = (await db.ref('live').once('value')).val(); if(l && l.race && l.race.id === r.id){ live = l; race = l.race; } }
  } catch(e) {}
  const body = document.getElementById('lvp-body'); if(!body) return;
  body.innerHTML = livePastRaceHtml(r, race, live);
}
function livePastRaceHtml(r, race, live){
  race = race || {}; live = live || {};
  const T = function(sec){ sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const P = function(sec){ sec = Math.round(sec); return Math.floor(sec / 60) + "'" + String(sec % 60).padStart(2, '0') + '/km'; };
  const rp = race.replay || {}, chrono = live.finishedAt && live.startedAt ? (live.finishedAt - live.startedAt) / 1000 : null;
  const sec = (typeof prepTimeSec === 'function' && prepTimeSec(r.result)) || rp.official || race.final || chrono || null;
  const km = race.official ? race.official / 1000 : ({ '10 km': 10, '5 km': 5, 'Semi-marathon': 21.0975, 'Marathon': 42.195 })[r.dist] || null;
  const gap = sec && race.target ? Math.round(sec - race.target) : null;
  const tile = function(k, v, s){ return '<div class="lvp-t"><small>' + k + '</small><b>' + v + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div>'; };
  let h = '<div class="lvp-card"><div class="lvp-tiles">'
    + tile('Temps', sec ? T(sec) : '–', r.note || '')
    + tile('Allure', sec && km ? P(sec / km) : '–', km ? String(Math.round(km * 100) / 100).replace('.', ',') + ' km' : '')
    + (race.target ? tile('Objectif', T(race.target), gap == null ? '' : gap <= 0 ? Math.abs(gap) + ' s plus vite' : gap + ' s de plus') : '')
    + tile('Encouragements', String(live.cheers || 0), 'de tes amis') + '</div>'
    + ([race.place, race.start ? 'départ ' + race.start.replace(':', 'h') : ''].filter(Boolean).length ? '<p class="lvp-n">📍 ' + _prepEsc([race.place, race.start ? 'départ ' + race.start.replace(':', 'h') : ''].filter(Boolean).join(' · ')) + '</p>' : '') + '</div>';
  const sp = (rp.splits || []).filter(function(x){ return x > 0; });
  if(sp.length){
    const f = sec && rp.official ? sec / rp.official : 1, lo = Math.min.apply(null, sp), hi = Math.max.apply(null, sp);
    h += '<div class="lvp-card"><p class="lvp-h">Km par km</p>' + sp.map(function(x, k){
      const w = hi > lo ? 55 + 45 * (hi - x) / (hi - lo) : 100;
      return '<div class="lvp-km"><span>' + (k + 1) + '</span><i style="width:' + w.toFixed(0) + '%"' + (x === lo ? ' class="best"' : '') + '></i><b>' + P(x * f) + '</b></div>'; }).join('') + '</div>';
  } else h += '<div class="lvp-card"><p class="lvp-n">Km par km : dès que les temps au km Strava de la course sont lus.</p></div>';
  h += '<div class="lvp-acts">'
    + (typeof openPrepDebrief === 'function' ? '<button type="button" onclick="closeLivePastRace();openPrepDebrief(\'' + r.prep + '\')">📋 Bilan de la prépa</button>' : '')
    + '<button type="button" onclick="closeLivePastRace();openLivePanel()">⏱ Corriger le temps</button></div>';
  return h;
}

// ─── Mode course (demandé) : de J-3 au jour J, tout ce qui sert pour la course au même endroit ───
// compte à rebours, le jour J heure par heure, liste à cocher (gardée par course), plan (temps, allure, passages), ravito,
// météo et tenue, coucher de la veille, suivi des amis. Course = prochaine séance « course » à 3 jours au plus (objectif ou étape).
const RM_CAT = function(km){ return Math.abs(km - 42.2) < 1 ? 'Marathon' : Math.abs(km - 21.1) < 1 ? 'Semi-marathon' : Math.abs(km - 10) < 0.8 ? '10 km' : Math.abs(km - 5) < 0.6 ? '5 km' : null; };
const RM_HM = function(m){ m = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'); };
function rmData(st, today, wx){
  st = st || state; today = today || prTodayIso();
  const N = rmNext(st, today); if(!N) return null;
  const s = prSessions(st).filter(function(x){ return x.key === N.key; })[0]; if(!s) return null;
  let sc = {}; try { sc = JSON.parse(st[s.key + '_sched'] || '{}') || {}; } catch(e) {}
  const time = sc.time || (s.x && s.x.sched_time) || '09:00', t0 = (+time.slice(0, 2)) * 60 + (+time.slice(3, 5) || 0);
  const R = typeof prepRace === 'function' ? prepRace() : {}, obj = !!R.date && R.date === s.date;
  const km = obj && R.km ? +R.km : +s.kmPlan || 0, cat = RM_CAT(km), long = cat === 'Marathon' || cat === 'Semi-marathon';   // course objectif : sa vraie distance (sans l'échauffement compté dans la séance)
  // temps visé : plan de course enregistré, sinon objectif (course objectif), sinon temps prévu par ton niveau
  let target = null, src = '';
  const P = st._race_plan && st._race_plan.date === s.date ? st._race_plan : null;
  if(P && P.target){ target = Math.round(P.target); src = 'ton plan de course'; }
  if(!target && obj && st.target_time){ const p = String(st.target_time).split(':').map(Number); if(p.length >= 2) target = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; src = 'ton objectif'; }
  if(!target){ const SR = ((st._season && st._season.races) || []).filter(function(r){ return r.date === s.date && r.target; })[0]; if(SR){ target = Math.round(+SR.target); src = 'ton objectif'; } }
  if(!target && cat && typeof predRace === 'function'){ const pr = predRace(cat, today); if(pr){ target = Math.round(pr.now); src = 'ton niveau du moment'; } }
  const pace = target && km ? target / km : null;
  // le jour J heure par heure
  const plan = [[t0 - (long ? 180 : 150), '☕', 'Petit-déjeuner (le dernier vrai repas)'], [t0 - 75, '🚗', 'Arrivée sur place'], [t0 - (cat === 'Marathon' ? 20 : 30), '🔥', cat === 'Marathon' ? 'Échauffement léger : 2 km + 3 lignes droites' : 'Échauffement : 3 km + 3 lignes droites'],
    [t0 - 8, '📍', 'Dans ton sas'], [t0, '🏁', 'Départ'], [target ? t0 + target / 60 : null, '🎉', 'Arrivée prévue']].filter(function(x){ return x[0] != null; })
    .map(function(x){ return { at: x[0], h: RM_HM(x[0]), ic: x[1], t: x[2] }; });
  const wake = t0 - (long ? 210 : 165);
  // ravito : un gel toutes les 40 min à partir de la 40e (marathon, semi de plus d'1h15)
  const gels = [];
  if(target && pace && (cat === 'Marathon' || (cat === 'Semi-marathon' && target > 4500))){ for(let m = 40; m * 60 < target - 15 * 60; m += 40) gels.push({ min: m, km: Math.round(m * 60 / pace) }); }
  // passages tous les 5 km (10 km : chaque 2 km)
  const step = km >= 20 ? 5 : 2, pass = [];
  if(pace){ for(let k = step; k < km - 0.5; k += step) pass.push({ km: k, t: Math.round(k * pace) }); pass.push({ km: Math.round(km * 10) / 10, t: target, fin: true }); }
  // météo du départ et tenue
  let W = null;
  if(wx && typeof prWxAt === 'function'){ const w = prWxAt(s.date, time, wx); if(w && w.t != null) W = { t: Math.round(w.t), wind: Math.round(w.w || 0) }; }
  const wear = !W ? 'Regarde la météo la veille au soir' : W.t < 6 ? 'Manches longues, gants, vieux pull à jeter au départ' : W.t < 12 ? 'T-shirt + manchettes, vieux pull à jeter au départ' : W.t < 18 ? 'T-shirt léger' : 'Débardeur, casquette, bois à chaque ravito';
  // chaussures : la paire choisie pour la séance, sinon la paire de course
  let shoe = s.x && s.x.shoe || ''; if(!shoe){ try { shoe = (JSON.parse(st._shoe_rules || '{}') || {}).race || ''; } catch(e) {} }
  const items = [['dossard', 'Dossard retiré' + (N.d >= 1 ? ' (au village de la course)' : '')], ['epingles', 'Dossard épinglé, puce au bon endroit'], ['tenue', 'Tenue prête : ' + wear.toLowerCase()],
    ['chaussures', 'Chaussures : ' + (shoe || 'ta paire de course') + ', lacets vérifiés'], ['montre', 'Montre chargée, séance « course » prête']];
  if(gels.length) items.push(['gels', gels.length + ' gel' + (gels.length > 1 ? 's' : '') + ' + 1 de secours']);
  if(long) items.push(['vestiaire', 'Sac pour la consigne : vêtements secs, en-cas']);
  items.push(['reveil', 'Réveil réglé à ' + RM_HM(wake)], ['trajet', 'Trajet prévu : sur place à ' + RM_HM(t0 - 75)]);
  const C = st._race_check && st._race_check.key === s.key ? st._race_check.done || {} : {};
  const check = items.map(function(x){ return { id: x[0], t: x[1], ok: !!C[x[0]] }; });
  return { key: s.key, name: N.title, date: s.date, time: time, d: N.d, km: km, cat: cat, obj: obj, target: target, src: src, pace: pace, plan: plan, wake: RM_HM(wake),
    gels: gels, pass: pass, wx: W, wear: wear, check: check, done: check.filter(function(x){ return x.ok; }).length };
}
let _rmWx = null;
function rmCheck(id){
  const D = rmData(); if(!D) return;
  const C = state._race_check && state._race_check.key === D.key ? Object.assign({}, state._race_check.done || {}) : {};
  if(C[id]) delete C[id]; else C[id] = 1;
  state._race_check = { key: D.key, done: C }; save(); openRaceMode();
}
function openRaceMode(){
  const D = rmData(state, null, _rmWx); if(!D){ if(typeof showToast === 'function') showToast('Pas de course dans les 3 prochains jours', 'ℹ️'); return; }
  _rmCss();
  const E = prEsc, old = document.getElementById('rm-ov'), keep = old ? (old.querySelector('.ros-body') || {}).scrollTop || 0 : 0; if(old) old.remove();
  const day = new Date(D.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const T = function(s){ return typeof prTime === 'function' ? prTime(s) : s; }, PC = function(p){ return typeof prPace === 'function' ? prPace(p) : p; };
  let h = '<div class="rm-count"><b>' + (D.d === 0 ? 'C\'est aujourd\'hui' : D.d === 1 ? 'Demain' : 'J-' + D.d) + '</b><span>Départ ' + E(D.time.replace(':', 'h')) + ' · ' + String(D.km).replace('.', ',') + ' km</span></div>';
  if(D.target) h += '<div class="rm-goal"><div><small>Temps visé</small><b>' + T(D.target) + '</b></div><div><small>Allure</small><b>' + PC(D.pace) + '/km</b></div><p>D\'après ' + E(D.src) + (D.obj ? '' : ' · course de préparation') + '</p></div>';
  h += '<p class="rm-sec">Prêt ? <span>' + D.done + ' sur ' + D.check.length + '</span></p><div class="rm-check">' + D.check.map(function(c){
    return '<button type="button" class="' + (c.ok ? 'ok' : '') + '" aria-pressed="' + c.ok + '" onclick="rmCheck(\'' + c.id + '\')"><i aria-hidden="true">' + (c.ok ? '✓' : '') + '</i><span>' + E(c.t) + '</span></button>'; }).join('') + '</div>';
  h += '<p class="rm-sec">Le jour J</p><div class="rm-plan"><p><b>' + D.wake + '</b><span>⏰ Réveil</span></p>' + D.plan.map(function(x){ return '<p><b>' + x.h + '</b><span>' + x.ic + ' ' + E(x.t) + '</span></p>'; }).join('') + '</div>';
  if(D.pass.length) h += '<p class="rm-sec">Tes passages</p><div class="rm-pass">' + D.pass.map(function(p){ return '<span' + (p.fin ? ' class="fin"' : '') + '><small>' + (p.fin ? 'Arrivée' : 'km ' + p.km) + '</small><b>' + T(p.t) + '</b></span>'; }).join('') + '</div>';
  if(D.gels.length) h += '<p class="rm-sec">Ravito</p><div class="rm-plan">' + D.gels.map(function(g, i){ return '<p><b>' + g.min + ' min</b><span>🍯 Gel ' + (i + 1) + ' · vers le km ' + g.km + ', avec de l\'eau au ravito</span></p>'; }).join('') + '</div>';
  h += '<p class="rm-sec">Météo et tenue</p><div class="rm-card">' + (D.wx ? '<b>' + D.wx.t + ' °C au départ</b>' + (D.wx.wind >= 20 ? ' · vent ' + D.wx.wind + ' km/h : abrite-toi dans un groupe' : '') + '<br>' : '') + E(D.wear) + '</div>';
  if(D.d >= 1 && typeof bsBedtime === 'function'){ try { const B = D.d === 1 ? bsBedtime() : null; if(B && B.bed) h += '<p class="rm-sec">La veille</p><div class="rm-card">🌙 Couche-toi vers <b>' + E(B.bed) + '</b> · dîner riche en glucides, rien de nouveau</div>'; else if(D.d > 1) h += '<p class="rm-sec">Ces jours-ci</p><div class="rm-card">Dors bien les deux nuits d\'avant : c\'est celle-là qui compte le plus. Mange un peu plus de glucides, bois régulièrement.</div>'; } catch(e) { diagSilent(e, 'settings-ui:openRaceMode'); } }
  const acts = [];
  if(D.obj) acts.push('<button type="button" class="pri" onclick="document.getElementById(\'rm-ov\').remove();openRacePlan()">🏁 Mon plan km par km</button>');
  if(typeof isAdmin === 'function' && isAdmin() && typeof openLivePanel === 'function') acts.push('<button type="button" onclick="document.getElementById(\'rm-ov\').remove();openLivePanel()">📡 Suivi de tes amis</button>');
  if(acts.length) h += '<div class="rm-acts">' + acts.join('') + '</div>';
  const ov = document.createElement('div'); ov.id = 'rm-ov'; ov.className = 'ros pe rm' + (old ? ' rm-re' : '');
  ov.innerHTML = '<div class="ros-box" role="dialog" aria-modal="true" aria-labelledby="rm-t"><div class="ros-head"><div class="ros-top"><button type="button" class="ros-x" onclick="document.getElementById(\'rm-ov\').remove()" aria-label="Fermer">×</button>'
    + '<div style="min-width:0;"><p class="ros-eb">Mode course · ' + E(day) + '</p><p class="ros-title" id="rm-t">' + E(D.name) + '</p></div></div></div><div class="ros-body">' + h + '</div></div>';
  document.body.appendChild(ov);
  if(keep){ const b = ov.querySelector('.ros-body'); if(b) b.scrollTop = keep; }
  // météo du jour J (7 jours de prévision) : chargée une fois, puis l'écran se redessine
  if(!_rmWx && D.d <= 6 && typeof prWxLoad === 'function') prWxLoad().then(function(w){ if(w){ _rmWx = w; if(document.getElementById('rm-ov')) openRaceMode(); } }).catch(function(){});
}
function _rmCss(){
  if(document.getElementById('rm-css')) return;
  const s = document.createElement('style'); s.id = 'rm-css';
  s.textContent = '.rm .ros-head{background:linear-gradient(135deg,#C2410C,#7C2D12);}.rm-re,.rm-re .ros-box{animation:none;}'
    + '.rm-count{display:flex;align-items:baseline;justify-content:space-between;gap:10px;background:#fff;border:1px solid #DCE5F3;border-radius:16px;padding:14px 16px;margin:0 0 10px;}.rm-count b{font-size:28px;font-weight:900;color:#0F172A;}.rm-count span{font-size:13px;font-weight:700;color:#475569;}'
    + '.rm-goal{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#FFF7ED;border:1px solid #FED7AA;border-radius:16px;padding:12px 14px;margin:0 0 6px;}.rm-goal small{display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#9A3412;}.rm-goal b{font-size:22px;font-weight:900;color:#0F172A;font-variant-numeric:tabular-nums;}.rm-goal p{grid-column:1/-1;margin:0;font-size:12px;color:#7C2D12;}'
    + '.rm-sec{display:flex;justify-content:space-between;margin:16px 2px 8px;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#64748B;}.rm-sec span{color:#C2410C;}'
    + '.rm-check{display:flex;flex-direction:column;gap:6px;}.rm-check button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#fff;border:1px solid #DCE5F3;border-radius:12px;padding:11px 12px;font:inherit;font-size:14px;color:#0F172A;cursor:pointer;}.rm-check i{flex:0 0 22px;height:22px;border-radius:50%;border:2px solid #CBD5E1;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;color:#fff;font-size:13px;}.rm-check button.ok{background:#F0FDF4;border-color:#BBF7D0;color:#166534;}.rm-check button.ok i{background:#16A34A;border-color:#16A34A;}'
    + '.rm-plan{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:4px 12px;}.rm-plan p{display:flex;gap:12px;margin:0;padding:9px 0;border-bottom:1px solid #EEF2F7;font-size:14px;color:#0F172A;}.rm-plan p:last-child{border-bottom:none;}.rm-plan b{flex:0 0 58px;font-variant-numeric:tabular-nums;color:#C2410C;}'
    + '.rm-pass{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px;}.rm-pass span{background:#fff;border:1px solid #DCE5F3;border-radius:12px;padding:8px 10px;}.rm-pass span.fin{background:#FFF7ED;border-color:#FED7AA;}.rm-pass small{display:block;font-size:11px;color:#64748B;font-weight:700;}.rm-pass b{font-size:15px;font-variant-numeric:tabular-nums;color:#0F172A;}'
    + '.rm-card{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:12px 14px;font-size:14px;color:#334155;line-height:1.45;}'
    + '.rm-acts{display:flex;flex-direction:column;gap:8px;margin:16px 0 4px;}.rm-acts button{border:1px solid #DCE5F3;background:#fff;color:#C2410C;border-radius:12px;padding:12px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;}.rm-acts button.pri{background:#C2410C;border-color:#C2410C;color:#fff;}';
  document.head.appendChild(s);
}

// ─── Notifications (demandé) : un seul écran — chaque notification, son heure, un exemple, un interrupteur ; mode calme ───
// [clé de préférence, icône, nom, quand, admin seulement, gardée en mode calme, exemple]
const NS_LIST = [
  ['notif_brief_matin', '☀️', 'Brief du matin', 'Après ton réveil, jusqu\'à midi', 1, 1, 'Footing EF 8 km à 12h · 9 °C · bonne forme (72)'],
  ['notif_seance', '⏱️', 'Séance dans 1 heure', '1 h avant chaque séance', 0, 1, 'Footing EF 8 km dans 1 heure. Prépare tes affaires !'],
  ['notif_bedtime', '🌙', 'Heure de coucher', 'Tous les soirs à 21h', 1, 1, 'Couche-toi vers 22h40 · demain 7h30 : Footing EF · 8h20 de sommeil'],
  ['notif_fc_repos', '⏰', 'Rappel de réveil', '12h30 en semaine, 13h30 le week-end, si pas encore déclaré', 1, 0, 'Réveillé ? Déclare ton réveil : synchro WHOOP et forme du jour.'],
  ['notif_shaker', '🥤', 'Shaker', '30 min après la séance, 14h les jours sans séance', 1, 0, 'Belle séance ! Pense à ton shaker de récupération.'],
  ['notif_missed', '⏭️', 'Séance clé manquée', 'Le lendemain à 11h45', 1, 0, 'Tempo 3 × 8 min pas faite hier — Réorganiser ma semaine ›'],
  ['notif_bilan_semaine', '📊', 'Bilan de la semaine', 'Dimanche 17h', 1, 0, 'Semaine 6 bouclée · 46/48 km · récup 62 % → S7 : 50 km'],
  ['notif_plan_review', '🔄', 'Relecture du plan', 'Dimanche 18h30', 1, 0, '3 séances depuis la dernière relecture : le Coach ajuste ta semaine.'],
  ['notif_planif', '📅', 'Planifier la semaine', 'Dimanche 20h', 0, 0, 'Prends 2 min pour placer tes séances de la semaine.'],
  ['notif_congrats', '🏆', 'Semaine complète', 'Quand toutes tes séances sont validées', 0, 0, 'Semaine 6 complète ! Beau travail.'],
  ['notif_unvalidated', '⚠️', 'Séances non validées', 'Le soir, s\'il en reste', 0, 0, '2 séances de la semaine ne sont pas encore cochées.']];
function nsItems(admin){ return NS_LIST.filter(function(n){ return admin || !n[4]; }); }
// mode calme : seules les notifications essentielles restent ; les autres reprennent leur réglage d'avant quand on l'enlève
function nsCalmPrefs(prefs, on, admin){
  const p = Object.assign({}, prefs || {}), L = nsItems(admin);
  if(on){ const prev = {}; L.forEach(function(n){ prev[n[0]] = p[n[0]] !== false; if(!n[5]) p[n[0]] = false; }); p._calm = true; p._calm_prev = prev; }
  else { const prev = p._calm_prev || {}; L.forEach(function(n){ if(!n[5]) p[n[0]] = prev[n[0]] !== false; }); delete p._calm; delete p._calm_prev; }
  return p;
}
function nsToggle(key){
  const p = getPrefs(); p[key] = p[key] === false; if(p._calm && p[key]){ delete p._calm; delete p._calm_prev; }
  savePrefs(p); openNotifSettings();
}
function nsCalm(){ const p = getPrefs(); savePrefs(nsCalmPrefs(p, !p._calm, typeof isAdmin === 'function' && isAdmin())); openNotifSettings(); }
function openNotifSettings(){
  _nsCss();
  const p = getPrefs(), admin = typeof isAdmin === 'function' && isAdmin(), L = nsItems(admin), old = document.getElementById('ns-ov'), keep = old ? (old.querySelector('.ros-body') || {}).scrollTop || 0 : 0; if(old) old.remove();
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unavailable', on = L.filter(function(n){ return p[n[0]] !== false; }).length;
  const sw = function(o, js, lbl){ return '<button type="button" class="ns-sw' + (o ? ' on' : '') + '" role="switch" aria-checked="' + o + '" aria-label="' + prEsc(lbl) + '" onclick="' + js + '"><i></i></button>'; };
  let h = '';
  if(perm !== 'granted') h += '<button type="button" class="ns-perm" onclick="document.getElementById(\'ns-ov\').remove();handleNotifBtn()"><b>' + (perm === 'denied' ? 'Notifications bloquées' : 'Notifications pas encore activées') + '</b><span>' + (perm === 'denied' ? 'Réglages de l\'iPhone › Prépa Marathon › Notifications' : 'Touche ici pour les activer') + '</span></button>';
  h += '<div class="ns-calm' + (p._calm ? ' on' : '') + '"><div><b>🌙 Mode calme</b><span>Seulement ' + L.filter(function(n){ return n[5]; }).map(function(n){ return n[2].toLowerCase(); }).join(', ') + '</span></div>' + sw(!!p._calm, 'nsCalm()', 'Mode calme') + '</div>';
  h += '<p class="ns-sec">Tes notifications <span>' + on + ' sur ' + L.length + '</span></p><div class="ns-list">' + L.map(function(n){
    const o = p[n[0]] !== false;
    return '<div class="ns-row' + (o ? '' : ' off') + '"><span class="ns-ic">' + n[1] + '</span><div class="ns-tx"><b>' + prEsc(n[2]) + '</b><span>' + prEsc(n[3]) + '</span><em>« ' + prEsc(n[6]) + ' »</em>'
      + (typeof testLocalNotif === 'function' ? '<button type="button" class="ns-try" onclick="testLocalNotif(\'' + n[0] + '\')">Tester</button>' : '') + '</div>' + sw(o, 'nsToggle(\'' + n[0] + '\')', n[2]) + '</div>'; }).join('') + '</div>';
  const ov = document.createElement('div'); ov.id = 'ns-ov'; ov.className = 'ros pe ns' + (old ? ' ns-re' : '');
  ov.innerHTML = '<div class="ros-box" role="dialog" aria-modal="true" aria-labelledby="ns-t"><div class="ros-head"><div class="ros-top"><button type="button" class="ros-x" onclick="document.getElementById(\'ns-ov\').remove()" aria-label="Fermer">×</button>'
    + '<div><p class="ros-eb">Réglages</p><p class="ros-title" id="ns-t">Notifications</p></div></div></div><div class="ros-body">' + h + '</div></div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
  if(keep){ const b = ov.querySelector('.ros-body'); if(b) b.scrollTop = keep; }
}
function _nsCss(){
  if(document.getElementById('ns-css')) return;
  const s = document.createElement('style'); s.id = 'ns-css';
  s.textContent = '.ns .ros-head{background:linear-gradient(135deg,#B45309,#7C2D12);}.ns-re,.ns-re .ros-box{animation:none;}'
    + '.ns-perm{display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;background:#FFF7ED;border:1px solid #FED7AA;border-radius:14px;padding:12px 14px;margin:0 0 10px;font:inherit;cursor:pointer;}.ns-perm b{color:#9A3412;font-size:14px;}.ns-perm span{color:#9A3412;font-size:12.5px;}'
    + '.ns-calm{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #DCE5F3;border-radius:16px;padding:14px 16px;}.ns-calm.on{background:#EEF2FF;border-color:#C7D2FE;}.ns-calm>div{flex:1;min-width:0;}.ns-calm b{display:block;font-size:15px;color:#0F172A;}.ns-calm span{font-size:12.5px;color:#475569;}'
    + '.ns-sec{display:flex;justify-content:space-between;margin:16px 2px 8px;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#64748B;}.ns-sec span{color:#B45309;}'
    + '.ns-list{display:flex;flex-direction:column;gap:6px;}.ns-row{display:flex;align-items:flex-start;gap:10px;background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:12px;}.ns-row.off{opacity:.6;}.ns-ic{font-size:20px;line-height:1.2;}'
    + '.ns-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}.ns-tx b{font-size:14px;color:#0F172A;}.ns-tx span{font-size:12.5px;color:#475569;}.ns-tx em{font-size:12px;color:#64748B;}'
    + '.ns-try{align-self:flex-start;margin-top:4px;border:1px solid #DCE5F3;background:#F5F8FD;color:#1B4FD8;border-radius:999px;padding:4px 10px;font:inherit;font-size:11.5px;font-weight:800;cursor:pointer;}'
    + '.ns-sw{flex-shrink:0;width:48px;height:28px;border-radius:14px;border:none;background:#CBD5E1;position:relative;cursor:pointer;padding:0;}.ns-sw i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:left .2s;}.ns-sw.on{background:#16A34A;}.ns-sw.on i{left:23px;}';
  document.head.appendChild(s);
}

// ─── Plan de course (sorti du bundle : la fenêtre ne s'ouvre qu'au toucher, openRacePlan) ───
function _pdRaceTarget(){
  const P = _pdRace, I = P.I;
  return P.mode === 'custom' && P.custom ? P.custom : P.mode === 'real' && I.real ? I.real : I.goal || I.real;
}
function _pdRaceRender(){
  const box = document.getElementById('pd-race-c'); if(!box || !_pdRace) return;
  const P = _pdRace, I = P.I, cat = I.cat, long = cat === 'Marathon' || cat === 'Semi-marathon';
  const wx = I.days >= 0 && I.days <= 7 && P.wx ? prWxAt(I.R.date, I.time, P.wx) : null, adj = prWxAdj(wx);
  let target = _pdRaceTarget(); if(!target){ box.innerHTML = '<p class="pd-note">Ajoute un objectif ou des records pour calculer ton plan de course.</p>'; return; }
  const tgtWx = adj.pct >= 1 ? target * (1 + adj.pct / 100) : target;
  const pac = (state._recette || {}).pacing, sp = prRaceSplits(tgtWx, I.dist, pac && pac.start); P.splits = sp; P.target = tgtWx;
  const mk = function(m, l, t){ return '<button type="button" class="pd-seg' + (P.mode === m ? ' on' : '') + '" onclick="_pdRace.mode=\'' + m + '\';_pdRaceRender()"><b>' + l + '</b><small>' + t + '</small></button>'; };
  let h = '<div class="pd-segs">' + (I.goal ? mk('goal', 'Objectif', prTime(I.goal)) : '') + (I.real ? mk('real', 'Réaliste', prTime(I.real)) : '')
    + '<button type="button" class="pd-seg' + (P.mode === 'custom' ? ' on' : '') + '" onclick="_pdRace.mode=\'custom\';_pdRaceRender();setTimeout(function(){const e=document.getElementById(\'pd-custom\');if(e)e.focus();},50)"><b>Mon temps</b><small>' + (P.custom ? prTime(P.custom) : 'à saisir') + '</small></button></div>';
  const custom = P.mode === 'custom' ? '<div class="pd-card"><label class="pd-lab">Temps visé<input id="pd-custom" inputmode="numeric" placeholder="' + (long ? 'h:mm:ss' : 'mm:ss') + '" value="' + (P.custom ? prTime(P.custom) : '') + '" oninput="if(typeof prFmtTimeInput===\'function\')prFmtTimeInput(this)" onchange="_pdCustom(this.value)"></label></div>' : '';
  h += custom;
  const notes = (I.real && P.mode !== 'real' ? '<p class="pd-note">' + (target < I.real * 0.985 ? '⚠️ Plus rapide que ton niveau actuel (' + prTime(I.real) + ') : départ très prudent, accélère seulement après la mi-course si tout va bien.' : '✓ Cohérent avec ton niveau actuel (' + prTime(I.real) + ').') + '</p>' : '')
    + (adj.pct >= 1 ? '<p class="pd-note pd-warm">🌡️ Prévision ' + prEsc(P.wxWhere || '') + ' : ' + prEsc(adj.why) + ' : allures +' + prV(adj.pct) + ' % (' + prTime(target) + ' → ' + prTime(tgtWx) + ').</p>' : wx ? '<p class="pd-note">🌤️ Prévision ' + prEsc(P.wxWhere || '') + ' : ' + Math.round(wx.t) + ' °C, vent ' + Math.round(wx.w) + ' km/h, conditions favorables.</p>' : '');
  h += '<div class="pd-card pd-hero"><div><small>Temps visé</small><b>' + prTime(tgtWx) + '</b></div><div><small>Allure moyenne</small><b>' + prPace(tgtWx / I.dist) + '<i>/km</i></b></div>' + notes + '</div>';
  // passages (thème Piste de nuit : haut de la fenêtre redessiné, piste-screens.js psRaceTop)
  const _pacNote = pac && pac.start ? '🐢 D\'après ta dernière course : ' + prEsc(pac.why) + ' — départ plus prudent sur les 2 premiers km.' : 'Départ un peu plus lent, régularité jusqu\'à la mi-course, puis on relance : finir plus vite qu\'on est parti.';
  if(typeof phIsOn === 'function' && phIsOn() && typeof psRaceTop === 'function') h = psRaceTop({ P: P, I: I, sp: sp, tgt: tgtWx, wx: wx, custom: custom, notes: notes ? '<div class="pd-card">' + notes + '</div>' : '', pacNote: _pacNote });
  else {
    const marks = sp.filter(function(x, i){ return i === sp.length - 1 || (I.dist <= 10 ? true : I.dist <= 22 ? (i + 1) % 2 === 1 || i === 0 : (i + 1) % 5 === 0); });
    h += '<p class="pd-sec">Allure km par km</p><div class="pd-card pd-splits"><table><thead><tr><th>Km</th><th>Allure</th><th>Passage</th></tr></thead><tbody>'
      + marks.map(function(x, i){ return '<tr' + (x.km === sp[sp.length - 1].km ? ' class="fin"' : '') + '><td>' + (x.km === sp[sp.length - 1].km ? '🏁 ' + String(x.km).replace('.', ',') : x.km) + '</td><td>' + prPace(x.pace) + '</td><td>' + prTime(x.cum) + '</td></tr>'; }).join('') + '</tbody></table>'
      + '<p class="pd-note">Départ un peu plus lent (+' + Math.round(sp[0].pace - tgtWx / I.dist) + ' s au 1er km), régularité jusqu\'à la mi-course, puis on relance légèrement : finir plus vite qu\'on est parti.</p>'
      + (pac && pac.start ? '<p class="pd-note pd-warm">🐢 D\'après ta dernière course : ' + prEsc(pac.why) + ' — départ encore plus prudent sur les 2 premiers km.</p>' : '') + '</div>';
  }
  // échauffement, ravitaillement, consignes
  const warm = cat === 'Marathon' ? '8-10 min de footing très léger + 2 lignes droites, 20 min avant le départ. Garde de l\'énergie : les premiers km servent d\'échauffement.'
    : cat === 'Semi-marathon' ? '12-15 min de footing + 3 accélérations progressives de 80 m + 1 min à allure course, à finir 10 min avant le départ.'
    : '15-20 min de footing + 4-5 accélérations de 80-100 m + 2 min à allure course, à finir 5-10 min avant le départ.';
  const fuel = cat === 'Marathon' ? 'Gel toutes les ~35-40 min : vers les km 8, 15, 22, 29 et 35, avec de l\'eau. Boire à chaque ravito, par petites gorgées.'
    : cat === 'Semi-marathon' ? '1 gel vers le km 10-12 (≈ 45-50 min), avec de l\'eau. Quelques gorgées aux ravitos, surtout s\'il fait chaud.'
    : 'Pas de gel nécessaire. Bien boire avant (500 ml dans les 2 h) ; un verre d\'eau au ravito s\'il fait chaud.';
  const pre = 'Dernier vrai repas 3 h avant (glucides, peu de fibres). Café possible 45-60 min avant si tu en as l\'habitude. Rien de nouveau le jour J.';
  const cues = cat === 'Marathon' ? ['Km 1-10 : facile, ne gagne pas de temps', 'Km 10-30 : régularité, mange et bois', 'Km 30-42 : la course commence, relance'] : cat === 'Semi-marathon' ? ['Km 1-5 : contrôle, laisse partir les autres', 'Km 5-15 : régularité, en rythme', 'Km 15-21 : relance progressive jusqu\'à l\'arrivée'] : ['Km 1-2 : contrôle, ne pars pas trop vite', 'Km 3-7 : régularité, souffle maîtrisé', 'Km 8-10 : tout donner, finir fort'];
  h += '<p class="pd-sec">Le jour J</p><div class="pd-card pd-list"><p><span>🔥</span><b>Échauffement</b>' + warm + '</p><p><span>🍌</span><b>Avant</b>' + pre + '</p><p><span>💧</span><b>Ravitaillement</b>' + fuel + '</p><p><span>🧠</span><b>En course</b>' + cues.join(' · ') + '</p></div>';
  // gels à tester en sortie longue (ancienne « Stratégie gels » de Statistiques) : semi et marathon
  if(long && typeof gels !== 'undefined' && gels.length){
    const gl = gels.filter(function(g){ return typeof g.km === 'number' && (cat === 'Marathon' || g.km <= 20); });
    if(gl.length) h += '<p class="pd-sec">Gels en sortie longue <span>pour habituer ton ventre avant le jour J</span></p><div class="pd-card pd-splits"><table><thead><tr><th>Sortie</th><th>Gels</th><th>Quand</th></tr></thead><tbody>'
      + gl.map(function(g){ return '<tr><td>' + g.km + ' km</td><td>' + g.nb + '</td><td>' + prEsc(g.t) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  // carte mémo
  const memo = sp.filter(function(x, i){ return i === sp.length - 1 || [1, 3, 5, 7, 10, 15, 21, 25, 30, 35, 40].indexOf(Math.round(x.km)) >= 0 && x.km === Math.round(x.km); });
  h += '<p class="pd-sec">Carte mémo <span>capture d\'écran à garder sur toi</span></p><div class="pd-memo"><p class="pd-memo-h">' + prEsc(I.R.name) + ' · ' + prTime(tgtWx) + '</p><div class="pd-memo-g">'
    + memo.map(function(x){ return '<div><small>' + (x.km === sp[sp.length - 1].km ? 'Arrivée' : 'km ' + x.km) + '</small><b>' + prTime(x.cum) + '</b></div>'; }).join('') + '</div><p class="pd-memo-f">Allure ' + prPace(tgtWx / I.dist) + '/km · départ ' + prPace(sp[0].pace) + ' · ' + (long ? 'gel ' + (cat === 'Marathon' ? 'km 8-15-22-29-35' : 'km 10-12') : 'finir fort') + '</p></div>';
  if(typeof isAdmin === 'function' && isAdmin()) h += '<button type="button" class="pd-btn sec" onclick="saveRacePlan(true)">📡 Utiliser ce plan pour le suivi en direct</button>';
  box.innerHTML = h;
}
function _pdCustom(v){
  const s = prTimeSec(v), d = _pdRace && _pdRace.I.dist; if(!s || !d) return;
  const pace = s / d;
  if(pace < 150 || pace > 600){ alert('Temps peu probable sur ' + String(d).replace('.', ',') + ' km (' + prPace(pace) + '/km) : saisis un temps entre ' + prTime(d * 150) + ' et ' + prTime(d * 600) + '.'); return; }
  _pdRace.custom = s; _pdRaceRender();
}
function saveRacePlan(live){
  if(!_pdRace || !_pdRace.splits) return;
  if(_pdRace.mode === 'custom' && !_pdRace.custom){ alert('Saisis d\'abord ton temps visé, ou choisis « Objectif » / « Réaliste ».'); return; }
  const P = _pdRace, I = P.I;
  state._race_plan = { date: I.R.date, mode: P.mode, target: P.mode === 'custom' ? P.custom : Math.round(_pdRaceTarget()), withWx: Math.round(P.target), cum: P.splits.map(function(x){ return Math.round(x.cum); }), savedAt: prTodayIso() };
  save();
  if(live && typeof firebase !== 'undefined'){
    firebase.database().ref('live/race').once('value').then(function(s){
      const r = s.val();
      if(!r || r.date !== I.R.date){ alert('Prépare d\'abord le suivi de cette course (Accueil › Course en direct), puis réessaie.'); return; }
      return firebase.database().ref('live/race').update({ plan: state._race_plan.cum, target: Math.round(P.target) }).then(function(){ if(typeof showToast === 'function') showToast('Plan de course envoyé au suivi en direct', '📡'); });
    }).catch(function(e){ alert('Suivi en direct non mis à jour (' + e.message + ').'); });
  } else if(typeof showToast === 'function') showToast('Plan de course enregistré', '🏁');
}

// ─── Plan de course du jour J : haut de la fenêtre (temps, choix, km par km, 3 tuiles) ──
function psRaceRows(sp, avg){
  const n = sp.length, last = sp[n - 1] || { km: 0 }, dist = last.km || 1;
  const keep = sp.filter(function(x, i){ return n <= 22 || i === n - 1 || i === 0 || Math.round(x.km) % 5 === 0 && x.km === Math.round(x.km); });
  return keep.map(function(x, i){
    const slow = x.pace > avg * 1.005, end = x.km > dist * 0.8;
    return { km: x.km === last.km && x.km !== Math.round(x.km) ? String(x.km).replace('.', ',') : String(Math.round(x.km)), pace: x.pace, cum: x.cum, w: Math.round(x.km / dist * 100), cls: slow && x.km <= 3 ? 'start' : end ? 'end' : 'mid', fin: x === last };
  });
}
function psRaceTop(o){
  _psCss(); _psRaceCss();
  const T = typeof phTime === 'function' ? phTime : prTime, P = o.P, I = o.I, sp = o.sp, tgt = o.tgt, avg = tgt / I.dist, long = I.cat === 'Marathon' || I.cat === 'Semi-marathon';
  const ch = function(m, l, t){ return '<button type="button" class="ps-ch' + (P.mode === m ? ' on' : '') + '" aria-pressed="' + (P.mode === m) + '" onclick="_pdRace.mode=\'' + m + '\';_pdRaceRender()' + (m === 'custom' ? ';setTimeout(function(){const e=document.getElementById(\'pd-custom\');if(e)e.focus();},50)' : '') + '"><small>' + l + '</small><b>' + t + '</b></button>'; };
  let h = '<div class="ps-race"><div class="ps-rh"><div><small>' + _psE(I.R.name) + ' · ton temps</small><b>' + T(tgt) + '</b></div><div class="ps-ra"><small>Allure</small><b>' + prPace(avg) + ' /km</b></div></div>'
    + '<div class="ps-chs" role="group" aria-label="Temps visé">' + (I.goal ? ch('goal', 'Objectif', T(I.goal)) : '') + (I.real ? ch('real', 'Réaliste', T(I.real)) : '') + ch('custom', 'Mon temps', P.custom ? T(P.custom) : 'à saisir') + '</div></div>';
  h += o.custom || '';
  h += o.notes || '';
  h += '<div class="ps-splits">' + psRaceRows(sp, avg).map(function(r){
    return '<div class="ps-sr' + (r.fin ? ' fin' : '') + '"><span class="ps-sk">' + (r.fin ? '🏁' : r.km) + '</span><span class="ps-sb"><i class="' + r.cls + '" style="width:' + r.w + '%"></i></span><span class="ps-sp ' + r.cls + '">' + prPace(r.pace) + '</span><span class="ps-sc">' + T(r.cum) + '</span></div>'; }).join('')
    + (o.pacNote ? '<p class="ps-note">' + o.pacNote + '</p>' : '') + '</div>';
  const warm = I.cat === 'Marathon' ? '10 min léger' : I.cat === 'Semi-marathon' ? '15 min + 3 LD' : '20 min + 5 LD';
  const fuel = I.cat === 'Marathon' ? 'Gel / 35 min' : I.cat === 'Semi-marathon' ? '1 gel km 10' : 'Eau au ravito';
  h += '<div class="ps-tiles"><div><small>Météo</small><b>' + (o.wx && typeof o.wx.temp === 'number' ? Math.round(o.wx.temp) + '°' : o.wx && typeof o.wx.t === 'number' ? Math.round(o.wx.t) + '°' : I.days > 7 ? 'À J-7' : '—') + '</b></div><div><small>Échauffement</small><b>' + warm + '</b></div><div><small>' + (long ? 'Ravito' : 'Boire') + '</small><b>' + fuel + '</b></div></div>';
  return h;
}

function _psRaceCss(){
  if(typeof document === 'undefined' || document.getElementById('ps-race-css')) return;
  const st = document.createElement('style'); st.id = 'ps-race-css'; st.dataset.th = '1';
  const BS = "'Big Shoulders Display',Manrope,sans-serif";
  st.textContent = ''
    + '.ps-race{background:#F2F4F8;color:#0E1424;border-radius:24px;padding:16px;display:flex;flex-direction:column;gap:12px;}'
    + '.ps-rh{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;}.ps-rh>div{display:flex;flex-direction:column;min-width:0;}'
    + '.ps-rh small{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#3A4559;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
    + '.ps-rh b{font-family:' + BS + ';font-weight:900;font-size:60px;line-height:.9;}.ps-ra{text-align:right;align-items:flex-end;}.ps-ra b{font-family:Manrope,sans-serif;font-size:19px;font-weight:800;line-height:1.2;white-space:nowrap;}'
    + '.ps-chs{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:6px;}'
    + '.ps-ch{height:50px;border:none;border-radius:12px;background:#E3E7EF;color:#0E1424;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;}.ps-ch small{font-size:11px;font-weight:700;}.ps-ch b{font-size:15px;font-weight:800;}'
    + '.ps-ch.on{background:#0E1424;color:#F2F4F8;}'
    + '.ps-splits{background:#111A2E;border:1px solid #1E2944;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 10px 24px rgba(0,0,0,.45);border-radius:22px;padding:8px 14px;display:flex;flex-direction:column;}'
    + '.ps-sr{display:flex;align-items:center;gap:10px;height:34px;border-bottom:1px solid #24304D;}.ps-sr.fin{border-bottom:none;}'
    + '.ps-sk{width:24px;font-family:' + BS + ';font-weight:800;font-size:18px;color:#9AA6BF;}.ps-sb{flex:1;height:6px;border-radius:3px;background:#24304D;overflow:hidden;}.ps-sb i{display:block;height:100%;border-radius:3px;background:#8AA0D8;}'
    + '.ps-sb i.start{background:#4FB3D9;}.ps-sb i.end{background:#E0603A;}.ps-sp{width:46px;text-align:right;font-size:14px;font-weight:800;color:#F2F4F8;font-variant-numeric:tabular-nums;}.ps-sp.start{color:#4FB3D9;}'
    + '.ps-sc{width:62px;text-align:right;font-size:13px;font-weight:600;color:#C2CADB;font-variant-numeric:tabular-nums;}'
    + '.ps-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;}.ps-tiles>div{background:#111A2E;border:1px solid #1E2944;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 10px 24px rgba(0,0,0,.45);border-radius:16px;padding:10px 12px;display:flex;flex-direction:column;gap:2px;min-width:0;}'
    + '.ps-tiles small{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#9AA6BF;}.ps-tiles b{font-size:14px;font-weight:800;color:#F2F4F8;}'
    + 'html[data-theme=dark][data-piste] #pd-race .modal-scroll-body{background:#070B16!important;}';
  document.head.appendChild(st);
}
