function showLoginScreen(msg){
  let lo=document.getElementById('loading-overlay');
  if(!lo){
    lo=document.createElement('div');
    lo.id='loading-overlay';
    lo.style.cssText='position:fixed;inset:0;background:var(--bg,#fff);z-index:9999;display:flex;align-items:center;justify-content:center;';
    document.body.appendChild(lo);
  }
  lo.innerHTML=`<form id="login-form" onsubmit="loginWithEmail();return false;" style="text-align:center;padding:32px 24px;font-family:inherit;max-width:360px;width:100%;">
    <div style="font-size:44px;margin-bottom:12px;">🏃</div>
    <p style="font-size:20px;font-weight:700;color:#1B4FD8;margin:0 0 6px;">En Piste</p>
    <p style="font-size:13px;color:var(--muted,#6b6b6b);margin:0 0 28px;">${msg||'Connecte-toi pour accéder à ton plan'}</p>
    <input id="login-email" type="email" name="email" placeholder="Adresse e-mail" autocomplete="username" aria-label="Adresse e-mail"
      style="width:100%;padding:13px 14px;border:1.5px solid var(--border,#e0e0e0);border-radius:12px;font-size:14px;margin-bottom:10px;box-sizing:border-box;outline:none;font-family:inherit;background:var(--bg,#fff);color:var(--text,#1a1a1a);">
    <div style="position:relative;margin-bottom:18px;">
      <input id="login-password" type="password" name="password" placeholder="Mot de passe" autocomplete="current-password" aria-label="Mot de passe"
        style="width:100%;padding:13px 44px 13px 14px;border:1.5px solid var(--border,#e0e0e0);border-radius:12px;font-size:14px;box-sizing:border-box;outline:none;font-family:inherit;background:var(--bg,#fff);color:var(--text,#1a1a1a);">
      <button type="button" onclick="togglePwd('login-password',this)" tabindex="-1"
        style="position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:4px;color:#888;">
        <svg id="eye-login" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
      </button>
    </div>
    <button type="submit"
      style="width:100%;padding:14px;background:#1B4FD8;color:#fff;border:none;border-radius:12px;font-size:15px;font-weight:600;cursor:pointer;font-family:sans-serif;">
      Se connecter
    </button>
    <p id="login-error" style="font-size:12px;color:#e53e3e;margin-top:14px;display:none;"></p>
    <button type="button" onclick="loginForgot()" style="margin-top:14px;background:none;border:none;color:#1B4FD8;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;">Mot de passe oublié ?</button>
  </form>`;
}

// connexion : message selon la vraie cause (jamais « Erreur de connexion » sans raison), nouvel essai tout seul après une coupure
// réseau ou une erreur interne (iPhone : base locale de Firebase parfois indisponible juste après l'installation sur l'écran d'accueil)
function loginErrText(e){
  const c = (e && e.code) || '';
  if(/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return 'Email ou mot de passe incorrect.';
  if(/too-many-requests/.test(c)) return 'Trop d\'essais d\'affilée : la connexion est bloquée quelques minutes par sécurité. Attends 10 min, ou touche « Mot de passe oublié ».';
  if(/network-request-failed|timeout/.test(c)) return 'Le serveur ne répond pas : vérifie ta connexion (Wi-Fi ou 4G) et réessaie.';
  if(/user-disabled/.test(c)) return 'Ce compte est désactivé.';
  return 'Erreur de connexion' + (c ? ' (' + c.replace('auth/', '') + ')' : '') + '. Réessaie.';
}
function loginWithEmail(retry){
  const email=(document.getElementById('login-email')?.value||'').trim();
  const password=document.getElementById('login-password')?.value||'';
  const errEl=document.getElementById('login-error');
  if(!email||!password){
    if(errEl){errEl.textContent='Remplis tous les champs.';errEl.style.display='block';}
    return;
  }
  const btn=document.querySelector('#login-form button[type=submit]');
  if(btn){btn.textContent='Connexion...';btn.disabled=true;}
  if(errEl && !retry) errEl.style.display='none';
  firebase.auth().signInWithEmailAndPassword(email,password).catch(e=>{
    const c=(e&&e.code)||'';
    if(!retry && /network-request-failed|internal-error|timeout/.test(c)){ setTimeout(function(){ loginWithEmail(true); }, 1500); return; }
    if(btn){btn.textContent='Se connecter';btn.disabled=false;}
    if(errEl){ errEl.textContent=loginErrText(e); errEl.style.display='block'; }
    try { if(typeof diagLog === 'function') diagLog('Connexion refusée : ' + (c || 'sans code'), 'auth:loginWithEmail'); } catch(x) {}
  });
}
function loginForgot(){
  const email=(document.getElementById('login-email')?.value||'').trim(), errEl=document.getElementById('login-error');
  const say=function(t, ok){ if(errEl){ errEl.textContent=t; errEl.style.color=ok?'#047857':'#e53e3e'; errEl.style.display='block'; } };
  if(!email){ say('Écris ton adresse e-mail au-dessus, puis touche « Mot de passe oublié ».'); return; }
  firebase.auth().sendPasswordResetEmail(email).then(function(){ say('E-mail envoyé à ' + email + ' : suis le lien pour choisir un nouveau mot de passe (regarde aussi les indésirables).', true); })
    .catch(function(e){ say(/user-not-found|invalid-email/.test((e&&e.code)||'') ? 'Adresse inconnue : vérifie l\'e-mail.' : loginErrText(e)); });
}

function hideLoginScreen(){
  const lo=document.getElementById('loading-overlay');
  if(lo) lo.remove();
}

function applyRoleUI(){
  const navCoach=document.getElementById('nav-coach');
  const scCoach=document.getElementById('sc-coach');
  const calSec=document.getElementById('stats-calories-section');
  const gelSec=document.getElementById('stats-gels-section');
  const deleteBtn = document.getElementById('delete-account-btn');
  if(!isAdmin()){
    if(navCoach) navCoach.style.display='none';
    if(scCoach) scCoach.style.display='none';
    if(calSec) calSec.style.display='none';
    if(gelSec) gelSec.style.display='none';
    if(deleteBtn) deleteBtn.style.display='block';
  } else {
    if(navCoach) navCoach.style.display='';
    if(calSec) calSec.style.display='';
    if(gelSec) gelSec.style.display='';
    if(deleteBtn) deleteBtn.style.display='none';
  }
}

function _showConfirmModal({icon,title,message,confirmLabel,confirmStyle,onConfirm}){
  const existing=document.getElementById('confirm-modal-overlay');
  if(existing) existing.remove();
  const overlay=document.createElement('div');
  overlay.id='confirm-modal-overlay';
  overlay.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
  overlay.innerHTML=`
  <div style="background:#fff;border-radius:22px;width:100%;max-width:340px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.25);">
    <div style="padding:28px 24px 20px;text-align:center;">
      <div style="font-size:42px;margin-bottom:14px;">${icon}</div>
      <p style="font-size:18px;font-weight:800;color:#1a1a1a;margin-bottom:10px;letter-spacing:-0.02em;">${title}</p>
      <p style="font-size:14px;color:#666;line-height:1.5;">${message}</p>
    </div>
    <div style="display:flex;gap:0;border-top:1px solid #f0f0f0;">
      <button id="cm-cancel" style="flex:1;padding:16px;background:#fff;border:none;border-right:1px solid #f0f0f0;font-size:14px;font-weight:600;color:#666;cursor:pointer;border-radius:0 0 0 22px;">Annuler</button>
      <button id="cm-confirm" style="flex:1;padding:16px;border:none;font-size:14px;font-weight:700;cursor:pointer;border-radius:0 0 22px 0;${confirmStyle}">${confirmLabel}</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  const close=()=>overlay.remove();
  document.getElementById('cm-cancel').onclick=close;
  overlay.onclick=e=>{if(e.target===overlay)close();};
  document.getElementById('cm-confirm').onclick=()=>{close();onConfirm();};
}

function getPrefs(){
  try{ return JSON.parse(state._prefs||'{}'); }catch(e){ return {}; }
}
function savePrefs(prefs){
  state._prefs=JSON.stringify(prefs);
  if(dbRef) dbRef.child('_prefs').set(state._prefs).catch(()=>{});
}
function getPref(key, defaultVal=true){
  const p=getPrefs();
  if(p[key]!==undefined) return p[key];
  // FC repos et VO2max désactivés par défaut pour les athlètes
  if(!isAdmin()&&(key==='show_fc_repos'||key==='show_vo2max')) return false;
  return defaultVal;
}

function openPrefsModal(){
  const existing=document.getElementById('prefs-modal-overlay');
  if(existing) existing.remove();
  const ov=document.createElement('div');
  ov.id='prefs-modal-overlay';
  ov.style.cssText='position:fixed;inset:0;z-index:800;background:rgba(0,0,0,0.45);display:flex;align-items:flex-end;justify-content:center;';
  const p=getPrefs();
  const tog=(key,defaultVal=true)=>{
    const on=p[key]!==undefined?p[key]:defaultVal;
    return `<div onclick="togglePref('${key}',${defaultVal})" style="width:44px;height:26px;border-radius:13px;background:${on?'#1B4FD8':'#D1D5DB'};position:relative;cursor:pointer;transition:background 0.2s;flex-shrink:0;">
      <div style="position:absolute;top:3px;left:${on?'21':'3'}px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left 0.2s;box-shadow:0 1px 3px rgba(0,0,0,0.2);"></div>
    </div>`;
  };
  const row=(label,sub,key,defaultVal=true)=>`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 0;border-bottom:1px solid #f5f5f5;">
      <div><p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0;">${label}</p>${sub?`<p style="font-size:12px;color:#888;margin:2px 0 0;">${sub}</p>`:''}</div>
      ${tog(key,defaultVal)}
    </div>`;

  ov.innerHTML=`
  <div style="background:#f5f7fb;border-radius:24px 24px 0 0;width:100%;max-width:420px;box-sizing:border-box;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;">
    <div style="background:#fff;border-radius:24px 24px 0 0;padding:16px 20px 14px;flex-shrink:0;border-bottom:1px solid #f0f0f0;">
      <div style="width:36px;height:4px;border-radius:4px;background:#e0e0e0;margin:0 auto 14px;"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <p style="font-size:17px;font-weight:800;color:#1a1a1a;margin:0;">Préférences</p>
        <button onclick="document.getElementById('prefs-modal-overlay').remove()" style="background:#f5f5f5;border:none;width:32px;height:32px;border-radius:50%;font-size:18px;cursor:pointer;color:#666;">×</button>
      </div>
    </div>
    <div style="overflow-y:auto;flex:1;padding:16px;display:flex;flex-direction:column;gap:12px;">

      <!-- Affichage accueil -->
      <div style="background:#fff;border-radius:14px;padding:16px;border:1px solid #e8e8e8;">
        <p style="font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.06em;margin:0 0 4px;">🏠 Accueil</p>
        ${row('VO2max','Afficher la valeur VO2max','show_vo2max')}
      </div>

      <!-- Notifications -->
      <div style="background:#fff;border-radius:14px;padding:16px;border:1px solid #e8e8e8;">
        <p style="font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.06em;margin:0 0 8px;">🔔 Notifications</p>
        ${(()=>{
          const perm=('Notification' in window)?Notification.permission:'unavailable';
          const pushOk='PushManager' in window && 'serviceWorker' in navigator;
          if(!pushOk) return '<p style="font-size:12px;color:#888;padding:8px 0;">Les notifications push nécessitent iOS 16.4+ et l\'app installée sur l\'écran d\'accueil.</p>';
          const ctaBanner = perm !== 'granted' ? `<div onclick="handleNotifBtn();document.getElementById('prefs-modal-overlay')?.remove()" style="background:${perm==='denied'?'#FFF0F0':'#FEF3EE'};border:1.5px solid ${perm==='denied'?'#E24B4A40':'#E8530A40'};border-radius:12px;padding:10px 14px;margin-bottom:12px;cursor:pointer;display:flex;align-items:center;gap:10px;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${perm==='denied'?'#E24B4A':'#E8530A'}" stroke-width="2"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>
            <div style="flex:1;">
              <p style="font-size:13px;font-weight:700;color:${perm==='denied'?'#E24B4A':'#E8530A'};margin:0;">${perm==='denied'?'Notifications bloquées':'Notifications non activées'}</p>
              <p style="font-size:11px;color:#888;margin:2px 0 0;">${perm==='denied'?"Va dans Réglages > Marathon pour les débloquer":"Appuie ici pour les activer — obligatoire"}</p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${perm==='denied'?'#E24B4A':'#E8530A'}" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>
          </div>` : '';
          const rowN=(label,sub,key,defVal=true)=>`<div style="display:flex;align-items:center;justify-content:space-between;padding:11px 0;border-bottom:1px solid #f5f5f5;gap:8px;">
            <div style="flex:1;min-width:0;"><p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0;">${label}</p>${sub?`<p style="font-size:11px;color:#888;margin:2px 0 0;">${sub}</p>`:''}</div>
            <button id="test-notif-btn-${key}" onclick="event.stopPropagation();testLocalNotif('${key}')" style="padding:4px 10px;background:#EEF2FD;border:1.5px solid #d0dff5;border-radius:10px;font-size:11px;font-weight:700;color:#1B4FD8;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:all 0.2s;">Tester</button>
            ${tog(key,defVal)}
          </div>`;
          return ctaBanner
            + (isAdmin()?rowN('Brief du matin','Résumé chaque matin avant de courir','notif_brief_matin'):'')
            + rowN('Rappel 1h avant séance','Notification avant chaque entraînement','notif_seance')
            + (isAdmin()?rowN('Bilan de semaine','Dimanche 17h — km, séances, récup → semaine suivante · image à partager','notif_bilan_semaine'):'')
            + (isAdmin()?rowN('Séance clé manquée','Le lendemain vers midi — proposition de la caser plus tard dans la semaine','notif_missed'):'')
            + (isAdmin()?rowN('Relecture du plan','Dimanche 18h30 — le Coach ajuste la semaine suivante','notif_plan_review'):'')
            + rowN('Planification semaine','Rappel de planification le dimanche','notif_planif')
            + rowN('Félicitations semaine','Notification quand la semaine est complète','notif_congrats')
            + (isAdmin()?rowN('Rappel de réveil','Le matin, si ton réveil n\'est pas encore déclaré','notif_fc_repos'):'')
            + (isAdmin()?rowN('Heure de coucher','21h tous les soirs — besoin appris sur tes nuits WHOOP','notif_bedtime'):'')
            + (isAdmin()?rowN('Rappel shaker','Protéines 30 min après la séance, et à 14h les jours sans séance','notif_shaker'):'')
            + rowN('Séances non validées','Rappel si des séances ne sont pas cochées','notif_unvalidated');
        })()}
      </div>
      ${isAdmin()&&typeof wakeResetMorning==='function'?`<div style="margin-top:18px;">
        <p style="font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.06em;margin:0 0 8px;">🧪 Tests</p>
        <button type="button" onclick="wakeResetMorning()" style="width:100%;text-align:left;background:#FFF7ED;border:1px solid #FED7AA;border-radius:12px;padding:12px 14px;cursor:pointer;font:inherit;">
          <span style="display:block;font-size:14px;font-weight:700;color:#9A3412;">🔄 Réinitialiser ce matin</span>
          <span style="display:block;font-size:12px;color:#9A3412;opacity:.8;margin-top:2px;">Efface le réveil, l'alcool d'hier soir et le brief de ce matin, puis rouvre l'app sur « Je suis réveillé »</span>
        </button>
      </div>`:''}
    </div>
  </div>`;
  document.body.appendChild(ov);
  ov.addEventListener('click',e=>{if(e.target===ov)ov.remove();});
}

function togglePref(key, defaultVal=true){
  const p=getPrefs();
  const current=p[key]!==undefined?p[key]:defaultVal;
  p[key]=!current;
  savePrefs(p);
  // Mettre à jour le toggle visuellement
  openPrefsModal(); // rerendre le modal avec le nouvel état
}

function logoutUser(){
  _showConfirmModal({
    icon:'👋',
    title:'Se déconnecter ?',
    message:'Tu seras redirigé vers l\'écran de connexion.',
    confirmLabel:'Se déconnecter',
    confirmStyle:'background:#1B4FD8;color:#fff;',
    onConfirm:async()=>{
      // Nettoyer les subscriptions push avant déconnexion
      // → évite que le serveur tente d'envoyer des notifs vers un endpoint mort
      try{
        const uid=firebase.auth().currentUser?.uid;
        if(uid){
          const db=firebase.database();
          await Promise.all([
            dbRef?dbRef.child('_push_sub').remove():Promise.resolve(),
            db.ref('_push_subscribers/'+uid).remove(),
          ]);
        }
      }catch(e){console.warn('Cleanup push sub:',e);}
      if(typeof authForget==='function') authForget();
      firebase.auth().signOut();
    },
  });
}

function renderCompteScreen(){
  if(typeof renderPrepsRow==='function') renderPrepsRow();
  const user=firebase.auth().currentUser;
  const greetEl=document.getElementById('compte-greeting');
  const tagEl=document.getElementById('compte-tagline');
  if(greetEl&&user){
    // Prénom = displayName ou première partie du mail
    const prenom=(user.displayName||user.email||'').split(/[@\s]/)[0];
    const prenomCap=prenom.charAt(0).toUpperCase()+prenom.slice(1);
    const h=new Date().getHours();
    const salut=h<12?'Bonjour':h<18?'Bon après-midi':'Bonsoir';
    // Pour l'admin Guillaume, on sait que c'est un homme
    const gender=state.gender||(isAdmin()?'M':null);
    const genderEmoji=gender==='F'?'👩‍🏃':gender==='M'?'🏃':'🏃';
    greetEl.textContent=salut+' '+prenomCap+' '+genderEmoji;
    // Mettre à jour l'avatar aussi
    const avatarEl=document.getElementById('compte-avatar');
    if(avatarEl) avatarEl.textContent=genderEmoji;
    // Tagline selon rôle et heure
    const taglines=isAdmin()
      ?['Coach en chef 💪','On va les faire progresser ! 🚀','Ton équipe compte sur toi 🏆']
      :['Chaque km compte 🏃','Continue comme ça, tu assures ! 💪','La régularité fait la différence ⚡','Un pas après l\'autre 🌟'];
    tagEl.textContent=taglines[Math.floor(Math.random()*taglines.length)];
  }
  // Mettre à jour le sous-titre du bouton infos
  const sub=document.getElementById('info-subtitle');
  if(sub&&user) sub.textContent=user.email||user.displayName||'';
  // sections réservées à l'admin (Suivi de course, Administration) ; la carte Seine-Eure s'ouvre à la demande (openRaceOrgSheet)
  document.querySelectorAll('#sc-compte .cp-admin').forEach(el=>{ el.style.display=isAdmin()?'block':'none'; });
  if(typeof renderCompteHero==='function') renderCompteHero();
  if(typeof renderRecordsRow==='function') renderRecordsRow();
  const adminIntegrations=document.getElementById('user-integrations');
  if(adminIntegrations) adminIntegrations.style.display='block';
  // La liste des comptes se charge à la demande via openUsersListModal()
  checkStravaStatus();
  const whoopPanel=document.getElementById('whoop-panel');
  if(whoopPanel) whoopPanel.style.display=isAdmin()?'block':'none';
  const notifTestBtn=document.getElementById('notif-test-btn');
  if(notifTestBtn) notifTestBtn.style.display=isAdmin()?'flex':'none';
  const wakeupTestBtn=document.getElementById('wakeup-test-btn');
  if(wakeupTestBtn) wakeupTestBtn.style.display=isAdmin()?'flex':'none';
  const fcMaxRow=document.getElementById('fcmax-row');   // FC max : compte admin (les athlètes l'ont dans « Mon profil »)
  if(fcMaxRow){ fcMaxRow.style.display=isAdmin()?'flex':'none'; const sub=document.getElementById('fcmax-sub'); if(sub) sub.textContent=state&&state.fc_max?state.fc_max+' bpm · zones FC et allures':'Zones FC et allures'; }
  const cpRow=document.getElementById('coachprofile-row');   // ce que le Coach sait de toi : compte admin (Coach IA)
  if(cpRow) cpRow.style.display=isAdmin()?'flex':'none';
  const healthRow=document.getElementById('health-row');   // santé de l'app : compte admin
  if(healthRow) healthRow.style.display=isAdmin()?'flex':'none';
  const calUrlBtn=document.getElementById('cal-url-btn');
  if(calUrlBtn) calUrlBtn.style.display=isAdmin()?'flex':'none';
  const exportPlanBtn=document.getElementById('export-plan-btn');
  if(exportPlanBtn) exportPlanBtn.style.display=isAdmin()?'flex':'none';
  if(isAdmin()){
    if(typeof initWhoopStatus==='function') initWhoopStatus();
    const wd=state&&state.whoop_data;
    if(wd&&wd.recoveries&&wd.recoveries.length>0){
      const dp=document.getElementById('whoop-data-panel');
      if(dp&&typeof _renderWhoopPanel==='function') _renderWhoopPanel(wd,dp);
    }
  }
  renderAthletePanel();
}

let _usersCache=[];

function openUsersListModal(){
  let overlay=document.getElementById('users-list-overlay');
  if(overlay){overlay.style.display='flex';_renderUsersList(document.getElementById('ul-search')?.value||'');return;}
  overlay=document.createElement('div');
  overlay.id='users-list-overlay';
  overlay.style.cssText='position:fixed;inset:0;z-index:600;background:rgba(0,0,0,0.55);display:flex;align-items:flex-end;justify-content:center;';
  overlay.innerHTML=`
    <div style="background:#f5f7fb;border-radius:24px 24px 0 0;width:100%;max-width:480px;height:92vh;display:flex;flex-direction:column;box-shadow:0 -8px 40px rgba(0,0,0,0.22);overflow:hidden;">
      <!-- En-tête -->
      <div style="background:#fff;padding:16px 18px 0;flex-shrink:0;border-radius:24px 24px 0 0;">
        <div style="width:36px;height:4px;background:#e0e0e0;border-radius:2px;margin:0 auto 14px;"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <div>
            <p style="margin:0;font-size:18px;font-weight:800;color:#1a1a1a;">👥 Comptes</p>
            <p id="ul-count" style="margin:2px 0 0;font-size:12px;color:#888;font-weight:500;"></p>
          </div>
          <button onclick="document.getElementById('users-list-overlay').remove()" style="background:#f0f0f0;border:none;border-radius:50%;width:34px;height:34px;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#555;line-height:1;">×</button>
        </div>
        <!-- Barre de recherche -->
        <div style="position:relative;margin-bottom:14px;">
          <svg style="position:absolute;left:12px;top:50%;transform:translateY(-50%);opacity:0.4;" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input id="ul-search" type="search" placeholder="Rechercher par nom ou email…"
            oninput="_renderUsersList(this.value)"
            style="width:100%;box-sizing:border-box;padding:10px 12px 10px 36px;border:1.5px solid #e0e8f5;border-radius:12px;font-size:14px;color:#1a1a1a;background:#f9fbff;outline:none;font-family:sans-serif;">
        </div>
        <!-- Bouton mise à jour globale -->
        <div id="ul-update-all-wrap" style="margin-bottom:14px;display:none;">
          <button onclick="adminUpdateAllPlans()" style="width:100%;background:#EBF0FF;border:1.5px solid #b3c5f5;border-radius:10px;padding:10px 14px;font-size:13px;font-weight:700;color:#1B4FD8;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;">
            🔄 <span id="ul-update-label">Mettre à jour tous les plans</span>
          </button>
        </div>
      </div>
      <!-- Liste scrollable -->
      <div id="admin-users-list" style="flex:1;overflow-y:auto;padding:8px 12px 40px;">
        <div style="text-align:center;padding:32px;color:#aaa;font-size:13px;">Chargement…</div>
      </div>
    </div>`;
  overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});
  document.body.appendChild(overlay);
  loadAdminUsersList();
}

function _renderUsersList(query){
  const listEl=document.getElementById('admin-users-list');
  if(!listEl||!_usersCache.length) return;
  const q=(query||'').toLowerCase().trim();
  const filtered=q
    ?_usersCache.filter(u=>(u.displayName||'').toLowerCase().includes(q)||(u.email||'').toLowerCase().includes(q))
    :[..._usersCache];
  const countEl=document.getElementById('ul-count');
  if(countEl){
    const ath=_usersCache.filter(u=>u.role!=='admin').length;
    countEl.textContent=q?`${filtered.length} résultat${filtered.length>1?'s':''} sur ${_usersCache.length}`:`${ath} athlète${ath>1?'s':''} · ${_usersCache.length} compte${_usersCache.length>1?'s':''}`;
  }
  if(!filtered.length){
    listEl.innerHTML=`<div style="text-align:center;padding:40px 20px;color:#bbb;"><div style="font-size:32px;margin-bottom:10px;">🔍</div><p style="font-size:13px;">Aucun résultat pour "${query}"</p></div>`;
    return;
  }
  const colors=['#1B4FD8','#7C3AED','#0F766E','#C2610A','#BE185D','#15803D'];
  listEl.innerHTML=filtered.map((u,i)=>{
    const name=u.displayName||u.email||u.uid;
    const initial=(name[0]||'?').toUpperCase();
    const color=colors[name.charCodeAt(0)%colors.length];
    const isAdmin=u.role==='admin';
    return `
    <div style="background:#fff;border-radius:14px;margin-bottom:8px;display:flex;align-items:center;gap:12px;padding:12px 14px;box-shadow:0 1px 4px rgba(0,0,0,0.06);">
      <div style="width:42px;height:42px;border-radius:50%;background:${color}18;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
        <span style="font-size:17px;font-weight:800;color:${color};">${initial}</span>
      </div>
      <div style="flex:1;min-width:0;${isAdmin?'':'cursor:pointer;'}" ${isAdmin?'':
        `onclick="openAthleteCoachView('${u.uid}','${name.replace(/'/g,"\\'")}');document.getElementById('users-list-overlay').remove();"`}>
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:1px;">
          <span style="font-size:14px;font-weight:700;color:#1a1a1a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px;">${name}</span>
          ${isAdmin?`<span style="font-size:10px;font-weight:700;color:#7C3AED;background:#F3EEFF;border-radius:6px;padding:1px 7px;">Admin</span>`:`<span style="font-size:10px;font-weight:600;color:#15803D;background:#ECFDF5;border-radius:6px;padding:1px 7px;">Athlète</span>`}
        </div>
        <div style="font-size:11px;color:#999;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.email||''}</div>
        ${isAdmin?'':`<div style="font-size:11px;color:#1B4FD8;font-weight:600;margin-top:2px;">Voir le plan →</div>`}
      </div>
      ${isAdmin?'':`<button onclick="event.stopPropagation();adminDeleteUser('${u.uid}','${(u.email||u.uid).replace(/'/g,"\\'")}');_usersCache=_usersCache.filter(x=>x.uid!=='${u.uid}');_renderUsersList(document.getElementById('ul-search')?.value||'')" style="background:#FEF2F2;border:1px solid #fecaca;border-radius:10px;padding:6px 10px;font-size:11px;font-weight:700;color:#DC2626;cursor:pointer;flex-shrink:0;white-space:nowrap;">🗑 Suppr.</button>`}
    </div>`}).join('');
}

async function loadAdminUsersList(){
  const listEl=document.getElementById('admin-users-list');
  if(!listEl) return;
  try {
    const token=await getAuthToken();
    const resp=await fetch(FUNCTIONS_BASE+'/listUsers',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:'{}'});
    const users=await resp.json();
    if(!Array.isArray(users)){listEl.innerHTML='<p style="color:#e53e3e;padding:16px;">Erreur chargement.</p>';return;}
    // Tri alphabétique — admin en dernier
    _usersCache=users.slice().sort((a,b)=>{
      if(a.role==='admin'&&b.role!=='admin') return 1;
      if(b.role==='admin'&&a.role!=='admin') return -1;
      return (a.displayName||a.email||'').localeCompare(b.displayName||b.email||'','fr',{sensitivity:'base'});
    });
    const athletes=_usersCache.filter(u=>u.role!=='admin');
    const wrap=document.getElementById('ul-update-all-wrap');
    const lbl=document.getElementById('ul-update-label');
    if(wrap&&athletes.length>0){
      wrap.style.display='block';
      if(lbl) lbl.textContent=`Mettre à jour tous les plans (${athletes.length} athlète${athletes.length>1?'s':''})`;
    }
    _renderUsersList('');
  } catch(e){listEl.innerHTML='<p style="color:#e53e3e;padding:16px;">Erreur : '+e.message+'</p>';}
}

let _adminNewGender='';
function selectGender(g){
  _adminNewGender=g;
  ['M','F'].forEach(x=>{
    const b=document.getElementById('gender-btn-'+x);
    if(!b) return;
    const sel=x===g;
    b.style.borderColor=sel?'#1B4FD8':'#e0e0e0';
    b.style.background=sel?'#EBF0FF':'#f5f5f5';
    b.style.color=sel?'#1B4FD8':'#666';
  });
}

async function adminCreateUser(){
  const email=(document.getElementById('admin-new-email')?.value||'').trim();
  const password='password';
  const displayName=(document.getElementById('admin-new-name')?.value||'').trim();
  const gender=_adminNewGender||null;
  const msgEl=document.getElementById('admin-create-msg');
  if(!email){if(msgEl){msgEl.textContent='Email requis.';msgEl.style.color='#e53e3e';msgEl.style.display='block';}return;}
  const btn=document.querySelector('#admin-panel button[onclick="adminCreateUser()"]');
  if(btn){btn.textContent='Création...';btn.disabled=true;}
  try {
    const token=await getAuthToken();
    const resp=await fetch(FUNCTIONS_BASE+'/createUser',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({email,password,displayName,gender})});
    const data=await resp.json();
    if(data.error) throw new Error(data.error);
    // Sauvegarder le genre dans la DB de l'utilisateur créé
    if(gender&&data.uid){
      await fetch(FUNCTIONS_BASE+'/dbAdmin',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({action:'write',path:`users/${data.uid}/state/gender`,value:gender})}).catch(()=>{});
    }
    if(msgEl){msgEl.textContent='✅ Compte créé pour '+data.email;msgEl.style.color='#2d7d46';msgEl.style.display='block';}
    document.getElementById('admin-new-email').value='';
    document.getElementById('admin-new-name').value='';
    _adminNewGender='';selectGender('');
    loadAdminUsersList();
  } catch(e){
    if(msgEl){msgEl.textContent='Erreur : '+e.message;msgEl.style.color='#e53e3e';msgEl.style.display='block';}
  }
  if(btn){btn.textContent='Créer le compte';btn.disabled=false;}
}

async function adminDeleteUser(uid,label){
  await new Promise(resolve=>{
    _showConfirmModal({
      icon:'🗑️',
      title:'Supprimer ce compte ?',
      message:`Le compte <b>${label}</b> et toutes ses données seront définitivement supprimés. Cette action est irréversible.`,
      confirmLabel:'Supprimer',
      confirmStyle:'background:#DC2626;color:#fff;',
      onConfirm:resolve,
    });
  });
  try {
    const token=await getAuthToken();
    const resp=await fetch(FUNCTIONS_BASE+'/deleteUser',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({uid})});
    const data=await resp.json();
    if(data.error) throw new Error(data.error);
    loadAdminUsersList();
  } catch(e){alert('Erreur : '+e.message);}
}



// ── STRAVA ────────────────────────────────────────────────────────────────────
async function checkStravaStatus() {
  const label = document.getElementById('strava-status-label');
  const btn = document.getElementById('strava-connect-btn');
  const disconnectBtn = document.getElementById('strava-disconnect-btn');
  if (!label || !btn) return;
  try {
    const token = await getAuthToken();
    const resp = await fetch(FUNCTIONS_BASE + '/stravaFetch', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, body: JSON.stringify({})
    });
    const data = await resp.json();
    if (data.needsAuth) {
      label.textContent = 'Non connecté';
      label.style.color = '#e53e3e';
      btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/></svg> Connect with Strava';
      btn.style.background = '#FC4C02';
      btn.style.display = 'flex';
      if (disconnectBtn) disconnectBtn.style.display = 'none';
    } else {
      label.textContent = 'Connecté ✓';
      label.style.color = '#3B6D11';
      btn.style.display = 'none';
      if (disconnectBtn) disconnectBtn.style.display = 'block';
    }
  } catch(e) {
    label.textContent = 'Statut inconnu';
  }
}

async function disconnectStrava() {
  const btn = document.getElementById('strava-disconnect-btn');
  const connectBtn = document.getElementById('strava-connect-btn');
  const label = document.getElementById('strava-status-label');
  if (btn) { btn.disabled = true; btn.textContent = '…'; }
  try {
    if (dbRef) await dbRef.child('strava_token').remove();
    if (typeof state !== 'undefined') delete state.strava_token;
    if (label) { label.textContent = 'Non connecté'; label.style.color = '#e53e3e'; }
    if (connectBtn) {
      connectBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/></svg> Connect with Strava';
      connectBtn.style.background = '#FC4C02';
      connectBtn.style.display = 'flex';
    }
    if (btn) { btn.style.display = 'none'; btn.disabled = false; btn.textContent = 'Déconnecter'; }
  } catch(e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Déconnecter'; }
    alert('Erreur lors de la déconnexion Strava');
  }
}

async function adminConnectStrava() {
  const btn = document.getElementById('strava-connect-btn');
  const label = document.getElementById('strava-status-label');
  if (btn) { btn.textContent = '⏳ Connexion…'; btn.disabled = true; }
  // Récupère l'URL OAuth via POST avec Bearer token
  const token = await getAuthToken();
  const authResp = await fetch(FUNCTIONS_BASE + '/stravaAuth', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, body: JSON.stringify({})
  });
  const authData = await authResp.json();
  if (!authData.url) { if (btn) { btn.textContent = 'Connecter'; btn.disabled = false; } return; }
  const authWin = window.open(authData.url, '_blank', 'width=600,height=700');
  const check = setInterval(async () => {
    try {
      const t2 = await getAuthToken();
      const resp = await fetch(FUNCTIONS_BASE + '/stravaFetch', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t2 }, body: JSON.stringify({})
      });
      const data = await resp.json();
      if (!data.needsAuth) {
        clearInterval(check);
        if (authWin) authWin.close();
        if (label) { label.textContent = 'Connecté ✓'; label.style.color = '#3B6D11'; }
        if (btn) { btn.textContent = 'Reconnecter'; btn.style.background = '#888'; btn.disabled = false; }
      }
    } catch(e) {}
  }, 2000);
  setTimeout(() => { clearInterval(check); if (btn) { btn.textContent = 'Connecter'; btn.disabled = false; } }, 120000);
}

// ── SUPPRESSION DE COMPTE ─────────────────────────────────────────────────────
async function deleteAccount() {
  _showConfirmModal({
    icon: '⚠️',
    title: 'Supprimer mon compte',
    message: 'Cette action est irréversible. Toutes tes données (plan, séances, connexions Strava/WHOOP) seront définitivement supprimées.',
    confirmLabel: 'Supprimer',
    confirmStyle: 'background:#e53e3e;color:#fff;',
    onConfirm: async () => {
      const btn = document.getElementById('delete-account-btn');
      if (btn) { btn.disabled = true; btn.textContent = 'Suppression…'; }
      try {
        const uid = currentUserId;
        // Supprimer les données Firebase
        if (dbRef) await dbRef.remove();
        // Supprimer la subscription push
        try { await firebase.database().ref('_push_subscribers/' + uid).remove(); } catch(e) {}
        // Supprimer le compte Firebase Auth
        await firebase.auth().currentUser.delete();
      } catch(e) {
        if (e.code === 'auth/requires-recent-login') {
          alert('Pour des raisons de sécurité, reconnecte-toi puis retente la suppression.');
          if(typeof authForget==='function') authForget();
          firebase.auth().signOut();
        } else {
          if (btn) { btn.disabled = false; btn.textContent = 'Supprimer mon compte'; }
          alert('Erreur lors de la suppression : ' + (e.message || e.code));
        }
      }
    }
  });
}

// ── ONBOARDING ────────────────────────────────────────────────────────────────

// afficher / masquer le mot de passe (écran de connexion)
function togglePwd(inputId, btn){
  const inp=document.getElementById(inputId);
  if(!inp) return;
  const show=inp.type==='password';
  inp.type=show?'text':'password';
  // Swap icon
  const svg=btn.querySelector('svg');
  if(svg) svg.innerHTML=show
    ?'<path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'
    :'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
}
