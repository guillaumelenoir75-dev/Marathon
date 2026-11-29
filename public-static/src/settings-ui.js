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
