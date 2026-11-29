// ─── Réglages rares (à la demande, groupe settings) : Compte › « ✅ Validation automatique », « 🤖 Pilote automatique », historique d'une paire ───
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
