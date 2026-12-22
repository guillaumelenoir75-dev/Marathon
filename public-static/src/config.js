// Semaines de la prépa en cours : remplies par syncPlanCompat() à partir du programme (extra_w*, meta_w*, plan_start_date)
const weekDates=[];
let CW=1;                                // ajusté par syncPlanCompat()
// Flag global pour ne pas afficher le brief du matin plus d'une fois par session
let _briefShownToday = false;
// Semaine affichée sur l'accueil (peut différer de CW via navigation)
let homeViewWeek = CW;

function getAthleteMaxWeek(){
  // Nombre de semaines dans le plan de l'athlète
  let max=0;
  for(let ws=1;ws<=52;ws++){if(state['extra_w'+ws+'_s0'])max=ws; else if(ws>max+4)break;}
  return max||16;
}

function getEffectiveCW(){
  // programme généré : jamais au-delà de sa dernière semaine (après la course, on reste sur la semaine de course)
  return Math.min(getAthleteCW(),Math.max(1,getAthleteMaxWeek()));
}

// Km total planifié pour une semaine athlète (extra_w*)
function getAthleteWeekKm(ws){
  let t=0,ei=0;
  while(ei<=20&&state[`extra_w${ws}_s${ei}`]){
    try{t+=parseFloat(JSON.parse(state[`extra_w${ws}_s${ei}`]).km)||0;}catch(e){}
    ei++;
  }
  return Math.round(t*10)/10;
}

function homeNavWeek(dir){
  const newW = homeViewWeek + dir;
  const maxW = getAthleteMaxWeek();
  if(newW < 1 || newW > maxW) return;
  const savedScroll = window.scrollY || document.documentElement.scrollTop || 0;
  homeViewWeek = newW;
  renderHome();
  // Restaurer la position de scroll après le rendu (iOS remet à 0 lors du reflow DOM)
  requestAnimationFrame(()=>{
    window.scrollTo(0, savedScroll);
  });
}
function getGrandTotal(){
  // total des km prévus de la prépa en cours
  let t=0;
  for(let ws=1;ws<=52;ws++){let ei=0;while(ei<=20&&state[`extra_w${ws}_s${ei}`]){try{t+=parseFloat(JSON.parse(state[`extra_w${ws}_s${ei}`]).km)||0;}catch(e){}ei++;}}
  return Math.round(t);
}

const P='Pegasus',S='Salomon',Z='Zoom Fly';
const shoeStyle={
  [P]:{bg:'#EEF2FD',color:'#102B8A',dot:'#1438A8'},
  [S]:{bg:'#FBEAF0',color:'#72243E',dot:'#D4537E'},
  [Z]:{bg:'#FEFCE8',color:'#854F0B',dot:'#EAB308'}
};
const defaultShoeColors=['#1438A8','#D4537E','#EAB308','#3B6D11','#534AB7','#E8530A','#888780'];
function getShoes(){
  if(state._shoes){try{return JSON.parse(state._shoes);}catch(e){}}
  // Les chaussures de Guillaume sont prédéfinies uniquement pour son compte admin
  if(isAdmin()) return [{name:P,color:'#1438A8',max:600},{name:S,color:'#D4537E',max:600},{name:Z,color:'#EAB308',max:600}];
  return [];
}
function saveShoes(arr){state._shoes=JSON.stringify(arr);save();}
const typeColor={ef:'#3B6D11',tempo:'#E8530A',frac:'#C4141B',long:'#534AB7',rest:'#888780',race:'#C4960A'};
const typeBg={ef:'#EAF3DE',tempo:'#FDF0EB',frac:'#FEF0F0',long:'#EEEDFE',rest:'#F1EFE8',race:'#FEFCE8'};
const typeLabel={ef:'EF',tempo:'Tempo',frac:'Frac',long:'Long',rest:'Repos',race:'Course'};
const typeEmoji={ef:'🏃',tempo:'⚡',frac:'🔄',long:'🛣️',rest:'😴',race:'🏆'};

// Titre affiché d'une séance : le même dans tous les plans (Seine-Eure, programmes générés, programmes importés)
// et partout (Accueil, Plan, Stats, chaussures, Coach, notifications). Le titre enregistré n'est pas modifié.
//   sortie longue → « Sortie longue » (les variantes du générateur gardent leur précision : « Sortie longue progressive »…)
//   EF → « Footing EF », « Footing EF + accélérations » ou « Footing EF + allure marathon »
//   tempo / fractionné → « Tempo 3×6 min », « Fractionné 4×1000 m » (type devant, écriture compacte)
function normalizeSessionTitle(title, type, detail){
  if(!title) return title;
  const t = String(title).trim();
  if(/^Test\b/i.test(t)) return t;                                                  // séance test (MAJ du plan) : titre gardé
  const compact = function(x){ return x.replace(/(\d)[\s\u202f\u00a0]+(\d{3})\b/g, '$1$2').replace(/(\d)\s*[×x]\s*(\d)/g, '$1×$2')
    .replace(/\s+à\s+AS21\b/i, ' allure semi').replace(/\s+tempo$/i, '').trim(); };
  if(type === 'long') return /^sortie longue\b/i.test(t) ? 'Sortie longue' + t.slice(13) : 'Sortie longue';
  if(type === 'ef'){
    if(/^(Marche-Course|Course progressive)/.test(t)) return t;                       // débutants : formats particuliers
    const all = t + ' ' + (detail || '');
    if(/accél|strides|éducatifs|lignes droites|progressives/i.test(all)) return 'Footing EF + accélérations';
    if(/\bAM\b/.test(t)) return 'Footing EF + allure marathon';
    return 'Footing EF';
  }
  if(type === 'tempo') return /^tempo\b/i.test(t) ? compact(t) : 'Tempo ' + compact(t);
  if(type === 'frac') return /^(Fractionné|Séance côtes|Côtes|Fartlek|Course en progression|VMA)/i.test(t) ? compact(t).replace(/^Fartlek [a-zéèàû]+/, 'Footing avec accélérations') : 'Fractionné ' + compact(t);
  if(/^(Séance EF|Endurance fondamentale|Footing aérobie)(\b|$)/.test(t)) return 'Footing EF';
  return t;
}
function sessionTitle(s){ if(!s) return ''; const p = String(s.d || '').split('|'); return normalizeSessionTitle(p[0], s.type, p[1]) || p[0]; }

const weeks=[];   // semaines de la prépa en cours (syncPlanCompat)

// ─── Prépa en cours de l'admin ────────────────────────────────────────────
// syncPlanCompat() remplit CW / weeks / weekDates à partir du programme (extra_w*, meta_w*, plan_start_date) : le Coach IA,
// les stats et la validation, écrits autour de CW et weeks, suivent la prépa en cours.
const _MONTHS_FR = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
function syncPlanCompat(){
  // athlète : semaine et plan de SA prépa (plus la semaine du plan Seine-Eure écrit en dur) dès qu'il a un programme
  const _adm = typeof isAdmin === 'function' && isAdmin();
  if(!_adm && !(state && state.plan_start_date && getAthleteMaxWeek() > 0)) return;
  weeks.length = 0; weekDates.length = 0;
  const max = Math.max(1, getAthleteMaxWeek());
  const start = state.plan_start_date ? new Date(state.plan_start_date + 'T12:00:00') : new Date();
  const mon = new Date(start); const dw = mon.getDay(); mon.setDate(mon.getDate() + (dw === 0 ? -6 : 1 - dw));
  for(let ws = 1; ws <= max; ws++){
    const d = new Date(mon); d.setDate(mon.getDate() + (ws - 1) * 7);
    const sessions = []; let ei = 0;
    while(ei <= 50 && state['extra_w' + ws + '_s' + ei] !== undefined){
      try { const s = JSON.parse(state['extra_w' + ws + '_s' + ei]); sessions.push({ d: s.d || 'Séance', km: parseFloat(s.km) || 0, type: s.type || 'ef', shoe: s.shoe || null }); } catch(e) {}
      ei++;
    }
    const dd = String(d.getDate()).padStart(2, '0'), mm = String(d.getMonth() + 1).padStart(2, '0');
    weekDates.push(d.getFullYear() + '-' + mm + '-' + dd);
    weeks.push({ s: ws, km: Math.round(getAthleteWeekKm(ws)), date: dd + '/' + mm, month: _MONTHS_FR[d.getMonth()], sessions: sessions });
  }
  CW = Math.min(Math.max(1, getAthleteCW()), weeks.length);
  if(!(homeViewWeek >= 1 && homeViewWeek <= weeks.length)) homeViewWeek = CW;   // garde la semaine consultée à l'accueil (save() rappelle cette fonction)
  // créneaux renfo habituels de l'admin (mercredi 19:00, vendredi 18:30) pour la semaine en cours et la suivante
  const rfDef = { 1: { day: 3, time: '19:00' }, 2: { day: 5, time: '18:30' } };
  if(_adm) [CW, Math.min(CW + 1, weeks.length)].forEach(function(w){ [1, 2].forEach(function(r){ const k = 'rf' + w + 'r' + r + 'sched'; if(!state[k]) state[k] = JSON.stringify(rfDef[r]); }); });
}
// Course objectif de la prépa en cours
function prepRace(){
  const ob = state.onboarding || {}, d = ob.date || '';
  const km = parseFloat(ob.race_distance_km) || ({ 'Marathon': 42.195, 'Semi-marathon': 21.1, '10 km': 10, '5 km': 5 })[ob.course] || null;
  const tt = state.target_time || ob.target_time || '';
  return { name: ob.race_name || ob.course || 'Course objectif', course: ob.course || '', date: d,
    label: d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'date non définie',
    km: km, objectif: tt ? String(tt).replace(/^00:/, '').replace(/^0/, '') : 'non défini' };
}
function planTotalWeeks(){ return Math.max(1, weeks.length); }
// Semaine de décharge (récupération) : lue dans le programme
function isRecoveryWeek(ws){
  try { return !!JSON.parse(state['meta_w' + ws] || '{}').isRecov; } catch(e) { return false; }
}

const renfoTibial={nom:"Tibial Postérieur — Ballon",desc:"Assis ou allongé, ballon entre les bords internes des pieds (voûte plantaire). Comprimer fort 1 min 20 sec en imaginant écraser le ballon, relâcher 40 sec. Talons au sol, chevilles neutres. Répéter sur ~8 min. Fréquence recommandée : 3×/semaine.",series:"5 cycles × 1min20s"};
const renfo1=[
  renfoTibial,
  {nom:"Pont fessier",desc:"Genoux fléchis, talons au sol — levez le bassin lentement puis redescendez.",series:"3 séries × 10 rép."},
  {nom:"Pont fessier unipodal",desc:"Idem avec une jambe levée. Gardez le bassin bien droit.",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
  {nom:"Battements latéraux",desc:"Allongé sur le côté, jambe du dessus tendue — battements avec élastique à la cheville.",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
  {nom:"Ouvertures de hanche",desc:"Allongé sur le côté, élastique au-dessus des genoux — ouvrez en gardant les pieds serrés.",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
  {nom:"Extension de jambe",desc:"Assis, tendez une jambe lentement (4 sec) puis repliez doucement (4 sec).",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
  {nom:"Montées sur banc",desc:"Montez puis descendez doucement d'un banc ou d'une marche.",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
];
const renfo2=[
  renfoTibial,
  {nom:"Battements latéraux",desc:"Allongé sur le côté, jambe du dessus tendue — battements avec élastique à la cheville.",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
  {nom:"Bird dog",desc:"À 4 pattes, tendez simultanément la jambe droite et le bras gauche, maintenez 2 sec puis alternez. Gardez le dos plat et les abdos gainés.",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
  {nom:"Relevé de jambes",desc:"Allongé sur le dos, jambes tendues — montez-les lentement à 90° puis redescendez doucement.",series:"3 séries × 10 rép."},
  {nom:"Kick-back élastique",desc:"À 4 pattes, élastique autour des chevilles — extension de jambe vers l'arrière en gardant le dos plat et les abdos gainés.",series:"4 séries × 10 rép. (2 à gauche · 2 à droite)"},
  {nom:"Superman",desc:"Allongé sur le ventre, bras tendus devant toi — soulevez simultanément les bras et les jambes en creusant légèrement le bas du dos, maintenez 2 sec puis redescendez lentement.",series:"3 séries × 10 rép."},
];
const renfo3=[
  renfoTibial,
  {nom:"Planche frontale",desc:"Abdos gainés, dos plat, bras à 90° — maintenez la position sans laisser le bassin tomber.",series:"3 séries × 45 sec"},
  {nom:"Planche latérale",desc:"Corps aligné de la tête aux pieds, hanche haute, regard vers l'avant.",series:"3 séries × 30 sec (chaque côté)"},
  {nom:"Dead bug",desc:"Allongé sur le dos, tendez alternativement le bras droit et la jambe gauche sans cambrer le bas du dos.",series:"3 séries × 10 rép. (chaque côté)"},
  {nom:"Crunch inverse",desc:"Allongé sur le dos, ramenez les genoux vers la poitrine en décollant légèrement le bassin — redescendez lentement.",series:"3 séries × 15 rép."},
  {nom:"Mountain climber",desc:"Position pompe, amenez alternativement les genoux vers la poitrine rapidement en maintenant le dos plat.",series:"3 séries × 20 rép."},
];
const renfo4=[
  renfoTibial,
  {nom:"Montées sur pointe de pieds",desc:"Debout, montez lentement sur la pointe des pieds, maintenez 1 sec en haut puis redescendez lentement.",series:"4 séries × 20 rép."},
  {nom:"Montées excentriques",desc:"Sur une marche, montez à deux pieds puis descendez lentement sur un seul pied — contrôlez l'amortissement.",series:"3 séries × 12 rép. (chaque jambe)"},
  {nom:"Cercles de cheville",desc:"Assis, jambe tendue — tournez lentement la cheville dans les deux sens avec une amplitude maximale.",series:"2 séries × 15 rép. (chaque sens, chaque cheville)"},
  {nom:"Fentes marchées",desc:"Faites de grandes fentes en marchant, genou avant aligné au-dessus du pied, buste droit.",series:"3 séries × 10 rép. (chaque jambe)"},
  {nom:"Saut unipodal stabilisé",desc:"Sautez légèrement sur un pied et atterrissez en contrôlant l'amortissement — maintenez 2 sec en équilibre.",series:"3 séries × 10 rép. (chaque pied)"},
];
const renfo5=[
  renfoTibial,
  {nom:"Pompes",desc:"Corps aligné, coudes à 45° — descendez lentement (3 sec) et remontez de façon explosive.",series:"3 séries × 10 rép."},
  {nom:"Extension dorsale alternée",desc:"Allongé sur le ventre, levez alternativement le bras droit et la jambe gauche, maintenez 2 sec — dos plat.",series:"3 séries × 12 rép. (chaque côté)"},
  {nom:"Tirage élastique",desc:"Élastique fixé devant vous à hauteur de poitrine — tirez vers vous en serrant les omoplates et en gardant les coudes près du corps.",series:"3 séries × 15 rép."},
  {nom:"Rotation thoracique",desc:"À 4 pattes, une main derrière la tête — ouvrez le coude vers le plafond en faisant tourner la colonne, regard qui suit.",series:"3 séries × 10 rép. (chaque côté)"},
  {nom:"Gainage dynamique",desc:"Position pompe, touchez alternativement l'épaule opposée sans bouger le bassin — abdos bien gainés.",series:"3 séries × 20 rép."},
];
// Map globale des programmes de renforcement
const RENFO_PROGRAMS={
  1:{name:'Genoux & Hanches',   sub:'7 ex.',emoji:'🦵',exos:renfo1},
  2:{name:'Gainage & Dos',      sub:'6 ex.',emoji:'🔒',exos:renfo2},
  3:{name:'Abdos & Gainage',    sub:'6 ex.',emoji:'💪',exos:renfo3},
  4:{name:'Mollets & Chevilles',sub:'6 ex.',emoji:'⚡',exos:renfo4},
  5:{name:'Bras & Posture',     sub:'6 ex.',emoji:'🏋️',exos:renfo5},
};
// Retourne les données du programme sélectionné pour le slot r (1 ou 2)
function getRenfoData(r){
  const progId=parseInt(state&&state['renfo_prog'+r])||r;
  return RENFO_PROGRAMS[progId]||RENFO_PROGRAMS[r]||RENFO_PROGRAMS[1];
}
const ECHAUF_IMG1="img/echauf1.webp";
const ECHAUF_IMG2="img/echauf2.webp";
const ECHAUF_IMG3="img/echauf3.webp";
const ECHAUF_IMG4="img/echauf4.webp";
const ECHAUF_IMG5="img/echauf5.webp";
// Exercices affûtage (S30-S32) — échauffement avant chaque sortie
const renfoEchauffement=[
  {nom:"Étirements actifs ischios",desc:"Debout, jambe tendue en avant sur un appui — penchez le buste en avant en gardant le dos droit.",series:"3 × 15 rép. par jambe",img:ECHAUF_IMG3},
  {nom:"Squats",desc:"Pieds à largeur d'épaules, genou dans l'axe du pied — descendez en gardant le dos droit et les talons au sol.",series:"3 × 12 rép.",img:ECHAUF_IMG1},
  {nom:"Fentes",desc:"Grand pas en avant, genou avant aligné au-dessus du pied, buste droit — revenez en poussant sur le talon.",series:"3 × 12 rép. par jambe",img:ECHAUF_IMG2},
  {nom:"Chaise + décollage des talons",desc:"Dos contre le mur, cuisses parallèles au sol — montez lentement sur la pointe des pieds et redescendez.",series:"3 × 20 sec",img:ECHAUF_IMG5},
  {nom:"Équilibre unipodal",desc:"Debout sur un pied, genou légèrement fléchi — maintenez l'équilibre sans balancement.",series:"3 × 20 sec par jambe",img:ECHAUF_IMG4},
];
const RENFO_IMG6="img/renfo6.webp";
const RENFO_IMG7="img/renfo7.webp";
const RENFO_IMG8="img/renfo8.webp";
const RENFO_IMG9="img/renfo9.webp";
const RENFO_IMG10="img/renfo10.webp";
const RENFO_IMG11="img/renfo11.webp";
const RENFO_IMG12="img/renfo12.webp";
// Exercices affûtage — séance de renfo unique (1 fois / semaine)
const renfoAffutageUnique=[
  {nom:"Tibial postérieur avec ballon",img:RENFO_IMG12,desc:"Debout sur une jambe, ballon coincé entre la jambe et un mur — contractez sans bouger le genou.",series:"3 × 1min20 · récup 40s"},
  {nom:"Pont fessier",img:RENFO_IMG11,desc:"Allongé sur le dos, genoux fléchis, talons au sol — levez le bassin lentement puis redescendez.",series:"2 × 10 rép."},
  {nom:"Pont fessier unipodal",img:RENFO_IMG10,desc:"Idem pont fessier mais avec une jambe levée — gardez le bassin bien horizontal.",series:"2 × 8 rép. par jambe"},
  {nom:"Battements latéraux avec élastique",img:RENFO_IMG9,desc:"Debout, élastique aux chevilles — levez la jambe sur le côté en gardant le buste droit et l'appui stable.",series:"2 × 10 rép. par côté"},
  {nom:"Ouvertures de hanche (clamshell)",img:RENFO_IMG8,desc:"Allongé sur le côté, élastique au-dessus des genoux — ouvrez le genou comme une coquillage en gardant les pieds serrés.",series:"2 × 10 rép. par côté"},
  {nom:"Extension de jambe",img:RENFO_IMG7,desc:"Assis, tendez une jambe lentement (4 sec) puis repliez doucement. Charge très légère.",series:"2 × 8 rép. par côté"},
  {nom:"Montées sur banc / marche",img:RENFO_IMG6,desc:"Montez puis descendez lentement d'une marche basse en contrôlant l'appui.",series:"2 × 8 rép. par côté"},
];
// Semaine d'affûtage de l'admin : lue dans le programme (meta_w.isTaper)
function isAffutageWeek(){
  if(!isAdmin()) return false;
  try{ return !!JSON.parse(state['meta_w'+CW]||'{}').isTaper; }catch(e){ return false; }
}

const gels=[{km:12,nb:1,t:"À 6 km"},{km:16,nb:2,t:"6 & 12 km"},{km:20,nb:3,t:"6, 12 & 17 km"},{km:24,nb:4,t:"6, 12, 17 & 22 km"},{km:28,nb:5,t:"6, 12, 17, 22 & 26 km"},{km:'Marathon',nb:8,t:"6, 12, 17, 22, 26, 30, 34 & 38 km"}];
const shoes=[{name:P,color:'#1438A8',max:600},{name:S,color:'#D4537E',max:500},{name:Z,color:'#EAB308',max:600}];
function getShoeStyle(name){
  const predefined=shoeStyle[name];
  if(predefined) return predefined;
  const sh=getShoes().find(s=>s.name===name);
  if(!sh) return {bg:'#F1EFE8',color:'#444441',dot:'#888780'};
  return {bg:sh.color+'22',color:sh.color,dot:sh.color};
}
const shoeKm=[[16,46,69,87,110,126,142,157,174,192,211,228,247,267,287,305,325,346,367,386,396,416,439,459,479,488,498,508,516,533,541,546],[0,0,0,0,0,9,20,29,39,51,65,77,93,110,128,142,160,180,202,216,230,230,230,245,263,263,263,287,287,303,315,315],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,25,56,66,106,106,115,161]];

function shoeBadge(shoe){
  if(!shoe)return '';
  const st=getShoeStyle(shoe);
  const _sh=getShoes().find(s=>s.name===shoe);
  const abbr=_sh&&_sh.short?_sh.short:(shoe.length>6?shoe.substring(0,3):shoe);
  return `<span style="background:${st.bg};color:${st.color};padding:2px 7px;border-radius:20px;font-size:10px;font-weight:600;display:inline-flex;align-items:center;gap:3px;"><span style="width:6px;height:6px;border-radius:50%;background:${st.dot};display:inline-block;"></span>${abbr}</span>`;
}
function shoeFullBadge(shoe){
  if(!shoe)return '';
  const st=getShoeStyle(shoe);
  return `<span style="background:${st.bg};color:${st.color};padding:3px 9px;border-radius:20px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:4px;"><span style="width:7px;height:7px;border-radius:50%;border:1.5px solid ${st.dot};display:inline-block;"></span>${shoe}</span>`;
}
function getShoeOptions(currentShoe){
  const list=getShoes().filter(sh=>!sh.retired||sh.name===currentShoe);   // paires retirées : plus proposées
  return [...list.map(sh=>`<option value="${sh.name}" ${currentShoe===sh.name?'selected':''}>${sh.name}</option>`),
    `<option value="" ${!currentShoe?'selected':''}>— aucune —</option>`].join('');
}

/* Fix 4 : formatage automatique des champs durée mm:ss et allure mm:ss */
// Saisie d'un temps au pavé numérique, sans « : » : les chiffres se lisent depuis la droite (secondes, minutes, heures)
// 540 → 5:40 · 4255 → 42:55 · 10530 → 1:05:30 ; « : » tapés à la main acceptés (ignorés puis remis au bon endroit)
function fmtClockDigits(v, max){
  const d = String(v == null ? '' : v).replace(/\D/g, '').slice(0, max || 6);
  return d.length <= 2 ? d : d.length <= 4 ? d.slice(0, -2) + ':' + d.slice(-2) : d.slice(0, -4) + ':' + d.slice(-4, -2) + ':' + d.slice(-2);
}
function onDurInput(el){
  el.value=fmtClockDigits(el.value,6);
  if(typeof calcPerfEditPace==='function') calcPerfEditPace();
  if(typeof calcPace==='function'&&document.getElementById('val-km')) calcPace();   // fenêtre de validation
}
function onPaceInput(el){ el.value=fmtClockDigits(el.value,4); }   // 540 → 5:40 (avant : « 54:0 »)


// ─── Écrans rares chargés à la demande ──────────────────────────────────────
// En production, window.LAZY_BUNDLES (injecté par vite.config.js) donne le fichier minifié de chaque groupe ;
// en développement, les fichiers sources sont chargés un par un. Les points d'entrée ci-dessous sont remplacés par
// les vraies fonctions dès que le module est chargé (déclarations globales du même nom).
const LAZY_GROUPS = { course: ['race-nav-data.js', 'race-nav.js', 'race-map.js'], progress: ['prep-progress.js'], whatif: ['plan-whatif.js'], nextrace: ['next-race.js'], planchat: ['plan-chat.js'], season: ['season.js'], renfo: ['renfo-guide.js'], predict: ['predict-ui.js'], review: ['plan-review-ui.js'], share: ['week-share-ui.js'], charts: ['body-signals-ui.js'], alcui: ['alcohol-ui.js'], raui: ['race-analysis-ui.js'], voice: ['coach-voice.js'], cquality: ['coach-quality-ui.js'], selftest: ['selftest-ui.js'], pisteui: ['piste-ui.js'], sdui: ['session-lib-ui.js'], vma: ['vma-ui.js'], settings: ['settings-ui.js'], admin: ['plan-admin.js'] };
const _lazyP = {};
function lazyLoad(g){
  if(_lazyP[g]) return _lazyP[g];
  const B = window.LAZY_BUNDLES || {}, files = B[g] ? [B[g]] : LAZY_GROUPS[g].map(function(f){ return '/src/' + f; });
  _lazyP[g] = files.reduce(function(p, src){ return p.then(function(){ return new Promise(function(ok, ko){
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function(){ ko(new Error('chargement ' + src)); }; document.head.appendChild(s); }); }); }, Promise.resolve())
    .catch(function(e){ delete _lazyP[g]; if(typeof showToast === 'function') showToast('Connexion nécessaire pour ouvrir cet écran', '📶'); throw e; });
  return _lazyP[g];
}
function _lazyCall(g, name, stub, args){
  return lazyLoad(g).then(function(){ const f = window[name]; if(typeof f !== 'function' || f === stub) throw new Error(name + ' introuvable'); return f.apply(null, args); });
}
function initRaceOrgMap(){ return _lazyCall('course', 'initRaceOrgMap', initRaceOrgMap, arguments); }
function openProgress(){ return _lazyCall('progress', 'openProgress', openProgress, arguments); }
function openWhatIf(){ return _lazyCall('whatif', 'openWhatIf', openWhatIf, arguments); }
function openNextRace(){ return _lazyCall('nextrace', 'openNextRace', openNextRace, arguments); }
// écrans rares sortis du démarrage (fichiers *-ui.js) : la vraie fonction remplace ce point d'entrée une fois chargée
function openCoachQuality(){ return _lazyCall('cquality', 'openCoachQuality', openCoachQuality, arguments); }
function openSelfTest(){ return _lazyCall('selftest', 'openSelfTest', openSelfTest, arguments); }
function usageOpen(){ return _lazyCall('selftest', 'usageOpen', usageOpen, arguments); }
function avOpenSettings(){ return _lazyCall('settings', 'avOpenSettings', avOpenSettings, arguments); }
function openAutopilotSettings(){ return _lazyCall('settings', 'openAutopilotSettings', openAutopilotSettings, arguments); }
function openShoeHistory(){ return _lazyCall('settings', 'openShoeHistory', openShoeHistory, arguments); }
function openImprevu(){ return _lazyCall('settings', 'openImprevu', openImprevu, arguments); }
function openBadges(){ return _lazyCall('settings', 'openBadges', openBadges, arguments); }
function openEditEFModal(){ return _lazyCall('settings', 'openEditEFModal', openEditEFModal, arguments); }
function openRacePlan(){ return _lazyCall('settings', 'openRacePlan', openRacePlan, arguments); }
function openRaceMode(){ return _lazyCall('settings', 'openRaceMode', openRaceMode, arguments); }
function openNotifSettings(){ return _lazyCall('settings', 'openNotifSettings', openNotifSettings, arguments); }
function stProgFill(){ return _lazyCall('progres', 'stProgFill', stProgFill, arguments); }
function stProgMore(){ return _lazyCall('progres', 'stProgMore', stProgMore, arguments); }
function openInjuryRisk(){ return _lazyCall('progres', 'openInjuryRisk', openInjuryRisk, arguments); }
function openLaws(){ return _lazyCall('laws', 'openLaws', openLaws, arguments); }
function openYearStory(){ return _lazyCall('year', 'openYearStory', openYearStory, arguments); }
function openCareer(){ return _lazyCall('career', 'openCareer', openCareer, arguments); }
function openAddShoeModal(){ return _lazyCall('settings', 'openAddShoeModal', openAddShoeModal, arguments); }
function openEditShoeModal(){ return _lazyCall('settings', 'openEditShoeModal', openEditShoeModal, arguments); }
function showCalendarUrl(){ return _lazyCall('settings', 'showCalendarUrl', showCalendarUrl, arguments); }
function openLivePastRace(){ return _lazyCall('settings', 'openLivePastRace', openLivePastRace, arguments); }
function phFormOpen(){ return _lazyCall('pisteui', 'phFormOpen', phFormOpen, arguments); }
function openMarathonPredModal(){ return _lazyCall('predict', 'openMarathonPredModal', openMarathonPredModal, arguments); }
function openDistancePredModal(){ return _lazyCall('predict', 'openDistancePredModal', openDistancePredModal, arguments); }
function openPlanReview(){ return _lazyCall('review', 'openPlanReview', openPlanReview, arguments); }
function openPlanEvolution(){ return _lazyCall('review', 'openPlanEvolution', openPlanEvolution, arguments); }
// bibliothèque de séances (session-lib-ui.js) : détail d'une séance, ton profil de coureur, la bibliothèque, ta prépa version pro
// interface admin (plan-admin.js, chargée à la demande) : gestion des comptes, vue Coach sur un athlète, FC max, export
let _adminPreviewUid = null, _adminPreviewName = null;   // athlète consulté par l'admin (lu partout au démarrage)
function openProfileModal(){ return _lazyCall('admin', 'openProfileModal', openProfileModal, arguments); }
function _refreshAthleteCoachView(){ return _lazyCall('admin', '_refreshAthleteCoachView', _refreshAthleteCoachView, arguments); }
function openAthleteCoachView(){ return _lazyCall('admin', 'openAthleteCoachView', openAthleteCoachView, arguments); }
function cvRegeneratePlan(){ return _lazyCall('admin', 'cvRegeneratePlan', cvRegeneratePlan, arguments); }
function openRegenFromDateModal(){ return _lazyCall('admin', 'openRegenFromDateModal', openRegenFromDateModal, arguments); }
function adminUpdateAllPlans(){ return _lazyCall('admin', 'adminUpdateAllPlans', adminUpdateAllPlans, arguments); }
function cvDeletePlan(){ return _lazyCall('admin', 'cvDeletePlan', cvDeletePlan, arguments); }
function renderAthletePanel(){ return _lazyCall('admin', 'renderAthletePanel', renderAthletePanel, arguments); }
function openFcMaxEdit(){ return _lazyCall('admin', 'openFcMaxEdit', openFcMaxEdit, arguments); }
function deleteAthletePlan(){ return _lazyCall('admin', 'deleteAthletePlan', deleteAthletePlan, arguments); }
function exportPlanDocument(){ return _lazyCall('admin', 'exportPlanDocument', exportPlanDocument, arguments); }
function openSessionDetail(){ return _lazyCall('sdui', 'openSessionDetail', openSessionDetail, arguments); }
function slStepsFill(){ return _lazyCall('sdui', 'slStepsFill', slStepsFill, arguments); }
function openSessionPiste(k){ return openSessionDetail(k); }   // séance faite : la même fiche partout (session-lib-ui.js)
function openRunnerProfile(){ return _lazyCall('sdui', 'openRunnerProfile', openRunnerProfile, arguments); }
function openLibCatalog(){ return _lazyCall('sdui', 'openLibCatalog', openLibCatalog, arguments); }
function openLibPreview(){ return _lazyCall('sdui', 'openLibPreview', openLibPreview, arguments); }
function openVma(){ return _lazyCall('vma', 'openVma', openVma, arguments); }
function openVmaResult(){ return _lazyCall('vma', 'openVmaResult', openVmaResult, arguments); }
function openGoalProb(){ return _lazyCall('review', 'openGoalProb', openGoalProb, arguments); }
function openRecordsModal(){ return _lazyCall('review', 'openRecordsModal', openRecordsModal, arguments); }
function openWeekShare(){ return _lazyCall('share', 'openWeekShare', openWeekShare, arguments); }
function openSessionShare(){ return _lazyCall('share', 'openSessionShare', openSessionShare, arguments); }
function openSleepPlan(){ return _lazyCall('charts', 'openSleepPlan', openSleepPlan, arguments); }
function openDataQuality(){ return _lazyCall('charts', 'openDataQuality', openDataQuality, arguments); }
function openLevelChart(){ return _lazyCall('charts', 'openLevelChart', openLevelChart, arguments); }
function openPaceChart(){ return _lazyCall('charts', 'openPaceChart', openPaceChart, arguments); }
function openAlcoholInsights(){ return _lazyCall('alcui', 'openAlcoholInsights', openAlcoholInsights, arguments); }
function openRaceAnalysis(){ return _lazyCall('raui', 'openRaceAnalysis', openRaceAnalysis, arguments); }
function openCoachVoice(){ return _lazyCall('voice', 'openCoachVoice', openCoachVoice, arguments); }
// Coach IA (et toute consommation de tokens) : réservé au compte admin — l'app n'appelle jamais l'IA pour un athlète
function coachAI(){ return typeof isAdmin === 'function' && isAdmin(); }
// Onglet Coach : ouvre le Coach à la voix (choix par défaut) ; « Écrit » = l'ancien fil (réglage du Coach à la voix, localStorage pm_coach_tab)
function coachTabMode(){ try { return localStorage.getItem('pm_coach_tab') === 'text' ? 'text' : 'voice'; } catch(e) { return 'voice'; } }
function coachTab(){
  if(coachAI() && coachTabMode() === 'voice' && typeof openCoachVoice === 'function'){ openCoachVoice(); return; }
  if(typeof showScreen === 'function') showScreen('coach');
}
// Brief du matin : plus d'intérêt l'après-midi — dès 12h en semaine, 13h le week-end, il ne s'ouvre plus (reporté au lendemain)
function briefTooLate(d){ d = d || new Date(); const dow = d.getDay(); return d.getHours() >= (dow === 0 || dow === 6 ? 13 : 12); }
// Ouverture du Coach par une notification / au lancement, l'après-midi : le brief du matin en attente est abandonné
// (le prochain arrive demain matin) ; le bilan du dimanche, « semaine complète » et les essais restent ouverts.
async function briefLateSkip(){
  if(!briefTooLate()) return false;
  if(/bilan|week|test/i.test(String(window._pendingNotifTag || ''))) return false;
  let p = typeof state !== 'undefined' && state ? state._brief_pending : null;
  if(!p && typeof dbRef !== 'undefined' && dbRef){ try { const sn = await Promise.race([dbRef.child('_brief_pending').once('value'), new Promise(function(r){ setTimeout(function(){ r(null); }, 2500); })]); p = sn && sn.val ? sn.val() : null; } catch(e) {} }
  if(typeof p === 'string'){ try { p = JSON.parse(p); } catch(e) { p = null; } }
  if(p && (p.test || p.type === 'weekly_bilan' || p.type === 'week_complete' || p.needs_weekly_bilan)) return false;
  try { if(dbRef) await dbRef.child('_open_coach').remove(); } catch(e) {}
  if(p && (!p.type || p.type === 'morning_brief' || p.needs_full_brief)){ try { if(dbRef) await dbRef.child('_brief_pending').remove(); } catch(e) {} if(state) delete state._brief_pending; }
  return true;
}
function coachMode(){ return _lazyCall('planchat', 'coachMode', coachMode, arguments); }
function coachModeInit(){ return _lazyCall('planchat', 'coachModeInit', coachModeInit, arguments); }
function openPlanChat(){ return _lazyCall('planchat', 'openPlanChat', openPlanChat, arguments); }
function pcSend(){ return _lazyCall('planchat', 'pcSend', pcSend, arguments); }
function openSeason(){ return _lazyCall('season', 'openSeason', openSeason, arguments); }
function openRenfoGuide(){ return _lazyCall('renfo', 'openRenfoGuide', openRenfoGuide, arguments); }
