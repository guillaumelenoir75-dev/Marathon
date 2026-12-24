// ─── Écrans de la bibliothèque de séances (à la demande, groupe « sdui ») ─────────────────────────────
// openSessionDetail(clé) : la séance en entier (étapes, allures, FC, but, conseils, version courte, ravito, météo, autres séances
// possibles) · openRunnerProfile() : ton profil de coureur · openLibCatalog() : la bibliothèque · openLibPreview() : ta prépa version pro
// textes des séances de la bibliothèque (pourquoi, comment la réussir, réussie si) : chargés avec les écrans, recopiés dans SL_LIB
const SL_TXT = {
  'seuil-2k': ['Repousser ton seuil : courir plus vite sans t\'asphyxier, le cœur de la performance du 10 km au marathon.', ['Régulier : le 1er bloc n\'est pas plus rapide que le dernier', 'Respiration rythmée mais contrôlée'], 'Tous les blocs dans la fourchette, le dernier aussi bien que le premier.'],
  'seuil-1k': ['Beaucoup de temps au seuil avec des récupérations très courtes : le lactate s\'accumule à peine.', ['Récup vraiment courte : on repart avant d\'être frais', 'Ne pas courir plus vite que la fourchette'], 'Les 1 000 m réguliers, aucun au-dessus de la fourchette.'],
  'tempo-continu': ['Tenir longtemps une allure soutenue sans casser : endurance au seuil et mental.', ['Départ sur le haut de la fourchette (plus lent)', 'Accélère seulement si tout va bien à mi-parcours'], 'Allure tenue jusqu\'au bout, sans finir à bloc.'],
  'over-under': ['Alterner juste au-dessus et juste en dessous du seuil apprend au corps à recycler le lactate en courant.', ['Les changements d\'allure se font sans à-coups', 'Le « dessous » n\'est pas une récup : on reste concentré'], 'Les deux allures bien distinctes, toutes les séries complètes.'],
  'evacuation': ['Un bloc rapide fait monter le lactate, le bloc à allure semi qui suit t\'apprend à l\'éliminer sans ralentir.', ['Ne relâche pas après le bloc rapide : c\'est là que la séance travaille'], 'L\'allure semi tenue juste après chaque bloc rapide.'],
  'norvegien': ['Méthode des Ingebrigtsen : beaucoup de temps juste sous le seuil, intense mais récupérable rapidement.', ['Plutôt sous le seuil que dessus : c\'est la clé de la méthode', 'Récup de 1 min debout ou en marchant'], 'Aucun bloc au-dessus de la fourchette, sensation de pouvoir en faire un de plus.'],
  'seuil-escalier': ['Trois blocs de plus en plus rapides : finir vite quand la fatigue arrive.', ['Le 1er bloc doit sembler facile'], 'Chaque bloc plus rapide que le précédent.'],
  'tempo-descente': ['Trois allures de plus en plus vives sur des durées de plus en plus courtes : tenir puis relancer.', ['Récup courte : 2 min de trot'], 'Le dernier bloc à allure 10 km sans exploser.'],
  'billat-3030': ['Le classique de Véronique Billat : beaucoup de temps près de ta VO₂max sans jamais être à bloc.', ['Les 30 s rapides restent fluides, pas un sprint', 'Les 30 s lentes sont courues, pas marchées'], 'Toutes les répétitions à la même allure, la dernière comprise.'],
  '4515': ['Des récupérations de 15 s seulement : la FC reste haute, temps maximal à VO₂max.', ['Démarre prudemment : ça monte vite'], 'Les dernières répétitions tenues sans ralentir.'],
  'kenyan-400': ['Récupération courue à allure soutenue : on travaille la VO₂max sans jamais redescendre, comme les Kényans.', ['Les 200 m de récup sont courus, pas trottinés'], 'Les 400 m réguliers, la récup courue jusqu\'au bout.'],
  'pyramide': ['Varier les distances garde la séance vivante et travaille VO₂max et tolérance à l\'effort.', ['Pense à la descente : ne grille pas tout sur la montée'], 'La descente de la pyramide aussi rapide que la montée.'],
  'michigan': ['La séance mythique de l\'université du Michigan : des fractions de plus en plus rapides séparées par du seuil.', ['Les blocs au seuil ne sont pas une récup', 'Séance très dure : bien dormir la veille'], 'Chaque fraction plus rapide que la précédente, seuil tenu entre elles.'],
  'degressif': ['Plus c\'est court, plus c\'est vite : on finit la séance à vitesse VMA alors que la fatigue est là.', ['Le 1er bloc à allure 10 km, pas plus'], 'Accélérer à chaque bloc jusqu\'au dernier.'],
  'vo2-long': ['Des fractions de 3 à 5 min : le meilleur rapport entre temps à VO₂max et fatigue.', ['Récup égale au temps d\'effort, en trottinant'], 'Toutes les fractions dans la fourchette.'],
  'echelle': ['Monter puis redescendre en durée : on apprend à doser son effort.', ['Récup = moitié du temps d\'effort'], 'Allure stable sur toute l\'échelle.'],
  '321': ['Trois vitesses dans chaque série : allure 5 km, VO₂, puis VMA.', ['90 s de récup entre chaque bloc'], 'La minute finale de chaque série la plus rapide.'],
  '200-relache': ['De la vitesse sans fatigue : économie de course, cadence, foulée plus efficace.', ['Vite mais relâché : épaules basses, mâchoire détendue', 'Récup complète'], 'Des 200 m fluides et réguliers.'],
  '300-vite': ['Puissance et vitesse pure, utiles même pour un semi : plus de marge à allure course.', ['Récup 300 m marche + trot'], 'Les 300 m tous à la même vitesse.'],
  'vitesse-seuil': ['Réveiller la vitesse puis courir au seuil avec des jambes « réveillées » : relâchement à allure soutenue.', ['Les 200 m ne sont pas un sprint'], 'Le seuil tenu facilement après les 200 m.'],
  'cotes-longues': ['La force spécifique du coureur : puissance aérobie et foulée solide, sans traumatisme.', ['Effort au seuil en montée (pas l\'allure)', 'Redescente en trottinant'], 'Même effort et même hauteur à chaque montée.'],
  'cotes-60': ['VO₂max et force en même temps, avec un impact réduit sur les jambes.', ['Pente de 4 à 8 %', 'Monter sur l\'avant du pied'], 'Montées régulières, la dernière aussi haute que la première.'],
  'cotes-kenyanes': ['Montées et descentes courues sans arrêt : force, technique et cardio, la base des coureurs des hauts plateaux.', ['Descente active, pas freinée', 'Montée à petits pas rapides'], 'Rythme constant du début à la fin.'],
  'circuit-cotes': ['Force et technique de course : chaque montée suivie de gammes en haut de la côte.', ['Gammes appliquées, pas bâclées'], 'Technique propre jusqu\'à la dernière série.'],
  'mona': ['Le fartlek de Steve Moneghetti : 20 min sans arrêt, des efforts de plus en plus courts, récup courue égale.', ['Les récupérations sont courues à allure marathon', 'Accélère sur les efforts courts'], '20 min courues sans t\'arrêter.'],
  'fartlek-kenyan': ['Une minute vite, une minute courue : simple, efficace, et ça apprend à relancer.', ['La minute « lente » reste courue'], 'Toutes les minutes vites à la même allure.'],
  'fartlek-suedois': ['Plusieurs allures dans la même série, de la plus lente à la plus vive : souplesse et changements de rythme.', ['Courir aux sensations, la montre en appui'], 'Bien sentir 4 allures différentes.'],
  'rp-blocs': ['Ancrer l\'allure de ta course : la sentir, la tenir, la mémoriser.', ['L\'allure doit sembler « facile pour l\'instant »', 'Boire comme le jour J'], 'Chaque bloc pile dans la fourchette.'],
  'alternance': ['Pas de récupération : on alterne ton allure course et une allure à peine plus lente, sur une longue distance.', ['Le km lent n\'est pas une récup : rester concentré'], 'Toute la distance courue sans s\'arrêter.'],
  'progressive-course': ['Accélérer palier par palier jusqu\'à dépasser ton allure course : finir fort.', ['Chaque palier un peu plus vite, sans à-coup'], 'Le dernier palier plus rapide que ton allure course.'],
  'rp-plus-moins': ['Encadrer ton allure course : un peu plus lent, pile, un peu plus vite. Le jour J, tu sauras où tu en es sans regarder la montre.', ['Les écarts sont petits : sois précis'], 'Trois allures distinctes dans chaque bloc.'],
  'rp-float': ['La méthode de Renato Canova : récupérer en courant vite, pour habituer le corps à l\'allure course sous fatigue.', ['La récup courue est soutenue : c\'est voulu'], 'Toutes les fractions à allure course malgré la récup courue.'],
  'simulation': ['Une répétition générale : même échauffement, mêmes chaussures, même ravito que le jour J.', ['Tout comme le jour J : heure, petit-déjeuner, tenue'], 'Allure tenue avec de la marge à la fin.'],
  'rappel-course': ['Garder les sensations de l\'allure course sans se fatiguer avant le jour J.', ['Facile : tu dois finir frais'], 'Allure course qui semble facile.'],
  'rappel-3030': ['Réveiller le moteur sans le fatiguer, à quelques jours de la course.', ['Une seule série, fluide'], 'Jambes vives à la fin.'],
  'long-ef': ['La base de tout : capillaires, mitochondries, économie, et le mental des longues distances.', ['Conversation possible tout du long', 'Boire toutes les 20 min si plus de 1h15'], 'FC sous le plafond d\'endurance jusqu\'au bout.'],
  'long-relances': ['Une relance d\'1 min tous les 3 km casse la monotonie et garde de la vivacité en fin de sortie.', ['Relance à allure semi, puis retour immédiat en endurance'], 'Les relances vives, l\'endurance vraiment facile entre elles.'],
  'long-tiers': ['Un tiers facile, un tiers modéré, un tiers à allure marathon : finir une longue sortie en accélérant.', ['Le 1er tiers doit sembler trop lent'], 'Chaque tiers plus rapide que le précédent.'],
  'long-finale': ['Accélérer quand les jambes sont fatiguées : la qualité qui fait la différence en fin de course.', ['Ne commence la finale que si tout va bien'], 'La finale courue à allure marathon ou plus vite.'],
  'long-surges': ['Six minutes rapides réparties dans la sortie : endurance et vivacité dans la même séance.', ['Accélérations dans la 2e moitié'], 'Accélérations vives, endurance facile entre elles.'],
  'long-vallonnee': ['Le relief renforce sans vitesse : force, endurance musculaire, foulée.', ['Effort constant, pas allure constante'], 'Montées à l\'effort, sans t\'asphyxier.'],
  'ef': ['Le socle : développer le moteur aérobie sans fatigue.', ['Conversation possible'], 'FC sous le plafond d\'endurance.'],
  'ef-lignes': ['Six accélérations de 80 m en fin de footing : vitesse et foulée sans fatigue.', ['Progressives, relâchées, sur du plat'], 'Lignes droites fluides.'],
  'ef-sprints-cote': ['Huit sprints de 10 s en côte raide : force maximale et recrutement musculaire, presque sans fatigue.', ['Récup complète en marchant (1 min 30)'], 'Sprints explosifs, foulée propre.'],
  'ef-lances': ['30 m lancés à vitesse maximale : la vitesse pure entretenue toute la prépa.', ['20 m d\'élan, 30 m vite, 30 m pour ralentir'], 'Vitesse sans crispation.'],
  'ef-progressif': ['Commencer très facile et finir à allure marathon : endurance et sens de l\'allure.', ['Aucune accélération brusque'], 'Les 2 derniers km à allure marathon sans forcer.'],
  'ef-gammes': ['Dix minutes de gammes au milieu du footing : technique de course et économie.', ['Gammes sur 20 m, retour en marchant'], 'Gammes propres.'],
  'ef-recup': ['Le lendemain d\'une séance dure : faire circuler le sang sans rien demander aux jambes.', ['Plus lent que ton endurance habituelle', 'Raccourcir si les jambes sont lourdes'], 'Jambes plus légères à la fin qu\'au début.'],
  'activation': ['La veille ou l\'avant-veille : réveiller les jambes et sentir l\'allure course.', ['Court et facile, rien à prouver'], 'Jambes vives, envie de courir.'],
  'test-seuil': ['Mesurer ta FC seuil : la FC moyenne des 20 dernières minutes recale toutes tes zones.', ['Effort constant, le plus fort que tu puisses tenir 30 min', 'Montre en mode FC'], 'Effort régulier du début à la fin.']
};
Object.keys(SL_TXT).forEach(function(id){ const L = SL_BY_ID[id]; if(L){ L.why = SL_TXT[id][0]; L.tips = SL_TXT[id][1]; L.ok = SL_TXT[id][2]; } });
const SL_FOCUS = { vitesse: 'vitesse', specifique: 'endurance spécifique', aerobie: 'base aérobie' };
const _slEsc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
const SL_COL = { warm: '#94A3B8', cool: '#94A3B8', drills: '#A78BFA', strides: '#38BDF8', work: '#EF4444', hill: '#B45309', float: '#F59E0B', rec: '#CBD5E1', steady: '#22C55E' };
const SL_KEYCOL = { E: '#22C55E', M: '#84CC16', H: '#EAB308', T: '#F97316', Tc: '#F59E0B', K10: '#F97316', F5: '#EF4444', I: '#DC2626', V: '#B91C1C', R: '#7C3AED', RP: '#E0603A', RPs: '#E0603A', RPf: '#E0603A', FL: '#F59E0B', trot: '#CBD5E1' };
function _slCss(){
  if(document.getElementById('sl-css')) return;
  const s = document.createElement('style'); s.id = 'sl-css';
  s.textContent = '.sl .ros-head{background:linear-gradient(135deg,#7C2D12,#1E1B4B);}'
    + '.sl-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;}.sl-tile{background:#fff;border:1px solid #DCE5F3;border-radius:12px;padding:8px 6px;text-align:center;min-width:0;}.sl-tile b{display:block;font-size:16px;font-weight:900;color:#0F172A;font-variant-numeric:tabular-nums;}.sl-tile small{font-size:10.5px;color:#64748B;}'
    + '.sl-bar{display:flex;height:16px;border-radius:8px;overflow:hidden;margin:2px 0 12px;background:#E2E8F0;}.sl-bar i{display:block;height:100%;min-width:2px;border-right:1px solid rgba(255,255,255,.6);}'
    + '.sl-steps{display:flex;flex-direction:column;gap:6px;}.sl-st{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:8px 10px;}.sl-st i{flex:0 0 10px;height:10px;border-radius:50%;margin-top:5px;}'
    + '.sl-st .sl-tx{flex:1;min-width:0;}.sl-st b{font-size:13.5px;color:#0F172A;}.sl-st small{display:block;font-size:12px;color:#475569;margin-top:1px;}.sl-st .sl-pz{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;}.sl-pz span{font-size:11.5px;font-weight:800;border-radius:8px;padding:2px 7px;background:#F1F5F9;color:#0F172A;font-variant-numeric:tabular-nums;}.sl-pz span.hr{background:#FEF2F2;color:#B91C1C;}'
    + '.sl-rep{border:1.5px dashed #CBD5E1;border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:6px;}.sl-rep>p{margin:0;font-size:12.5px;font-weight:900;color:#0F172A;}'
    + '.sl-sec{margin:14px 0 6px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#64748B;}.sl-p{margin:0;font-size:13.5px;color:#334155;line-height:1.45;}.sl-ul{margin:0;padding-left:18px;font-size:13.5px;color:#334155;line-height:1.5;}'
    + '.sl-chip{display:inline-block;font-size:11.5px;font-weight:800;border-radius:9px;padding:2px 8px;background:#F5F3FF;color:#6D28D9;margin-right:4px;}'
    + '.sl-alt{display:flex;flex-direction:column;gap:6px;}.sl-alt button{display:flex;justify-content:space-between;gap:8px;align-items:center;width:100%;text-align:left;background:#fff;border:1px solid #DCE5F3;border-radius:12px;padding:9px 11px;font:inherit;font-size:13px;color:#0F172A;cursor:pointer;}.sl-alt button small{color:#64748B;font-size:11.5px;}'
    + '.sl-acts{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;}.sl-acts button{flex:1;min-width:30%;border:1px solid #DCE5F3;background:#fff;color:#1B4FD8;border-radius:12px;padding:10px 6px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;}.sl-acts button.pri{background:#1B4FD8;border-color:#1B4FD8;color:#fff;}'
    + '.sl-pf{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:9px 11px;margin-bottom:6px;}.sl-pf em{font-style:normal;font-size:11px;font-weight:900;border-radius:8px;padding:2px 7px;flex-shrink:0;}.sl-pf em.weak{background:#FFFBEB;color:#B45309;}.sl-pf em.strong{background:#ECFDF5;color:#047857;}.sl-pf em.ok{background:#F1F5F9;color:#334155;}'
    + '.sl-wk{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:10px;margin-bottom:8px;}.sl-wk h4{margin:0 0 6px;font-size:13px;color:#0F172A;display:flex;justify-content:space-between;gap:8px;}.sl-wk h4 span{font-size:11.5px;color:#6D28D9;font-weight:800;}'
    + '.sl-row{display:flex;gap:8px;font-size:12.5px;color:#334155;padding:3px 0;border-top:1px solid #F1F5F9;}.sl-row:first-of-type{border-top:0;}.sl-row b{flex:0 0 44px;color:#64748B;font-weight:800;}.sl-row s{color:#94A3B8;}'
    + '.sl-cat{background:#fff;border:1px solid #DCE5F3;border-radius:14px;margin-bottom:8px;overflow:hidden;}.sl-cat summary{list-style:none;cursor:pointer;padding:10px 12px;display:flex;flex-direction:column;gap:2px;}.sl-cat summary::-webkit-details-marker{display:none;}.sl-cat summary b{font-size:14px;color:#0F172A;}.sl-cat summary small{font-size:12px;color:#64748B;}.sl-cat .sl-steps{padding:0 10px 10px;}.sl-cat .sl-alt{padding:0 10px 10px;}.sl-alt button.mine{border-color:#1B4FD8;background:#EEF3FC;}'
    + '.sl-pth{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;margin-bottom:4px;scrollbar-width:none;}.sl-pth::-webkit-scrollbar{display:none;}.sl-pth button{flex:none;border:1px solid #DCE5F3;background:#fff;border-radius:999px;padding:7px 11px;font:inherit;font-size:12.5px;font-weight:700;color:#334155;cursor:pointer;white-space:nowrap;}.sl-pth button small{color:#94A3B8;font-weight:600;}.sl-pth button.on{background:#1B4FD8;border-color:#1B4FD8;color:#fff;}.sl-pth button.on small{color:#DCE5F3;}'
    + '.sl-pk-q{width:100%;box-sizing:border-box;border:1px solid #DCE5F3;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;margin:0 0 8px;background:#fff;color:#0F172A;}.sl-pdur{padding-bottom:6px;align-items:center;}.sl-pdl{flex:none;font-size:11.5px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:.04em;}.sl-pdur button{padding:5px 10px;font-size:12px;}'
    + '.sl-ct{display:flex;justify-content:space-between;align-items:center;gap:8px;}.sl-fav{border:none;background:none;font-size:20px;line-height:1;color:#94A3B8;cursor:pointer;padding:2px 4px;}.sl-fav.on{color:#D97706;}.sl-hint{font-style:normal;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;align-self:flex-start;}.sl-hint.ok{background:#E8F5E9;color:#166534;}.sl-hint.hard{background:#FFF4E5;color:#9A3412;}.sl-cat summary small.sl-hl{color:#1B4FD8;font-weight:600;}.sl-my{padding:8px 0 0;}.sl-hint.pre{background:#EEF3FC;color:#1B4FD8;}.sl-alt button.sl-cust{border-style:dashed;}'
    + '.sl-reco{display:flex;flex-direction:column;gap:4px;width:100%;text-align:left;background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:11px 12px;margin-bottom:8px;font:inherit;color:#0F172A;cursor:pointer;}.sl-reco.top{border-color:#1B4FD8;box-shadow:0 0 0 1px #1B4FD8 inset;}.sl-reco .sl-rh{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}.sl-reco .sl-rh b{font-size:14.5px;}.sl-reco small{font-size:12px;color:#64748B;}.sl-rw{display:flex;flex-direction:column;gap:2px;}.sl-rw i{font-style:normal;font-size:12px;color:#166534;}.sl-rw i::before{content:"✓ ";}'
    + '.sl-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px;}.sl-re,.sl-re .ros-box{animation:none;}.sl-in-r .ros-box{animation:slInR .22s ease;}.sl-in-l .ros-box{animation:slInL .22s ease;}.sl-in-r,.sl-in-l{animation:none;}@keyframes slInR{from{transform:translateX(40px);opacity:.4}to{transform:none;opacity:1}}@keyframes slInL{from{transform:translateX(-40px);opacity:.4}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){.sl-in-r .ros-box,.sl-in-l .ros-box{animation:none;}}.sl .ros-box{transition:transform .18s ease;}.sl-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;}.sl-nav small{font-size:11.5px;color:#64748B;font-weight:700;text-align:center;}.sl-nav button{border:1px solid #DCE5F3;background:#fff;color:#1B4FD8;border-radius:999px;padding:6px 12px;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;text-transform:capitalize;min-width:64px;}.sl-nav span{min-width:64px;}.sl-undo{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;border-radius:12px;padding:8px 12px;margin:0 0 10px;font-size:13px;font-weight:700;}.sl-undo button{border:none;background:#065F46;color:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}.sl-ver{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:9px 12px;margin:0 0 10px;font:inherit;cursor:pointer;}.sl-ver em{font-style:normal;font-size:11px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;color:#1B4FD8;white-space:nowrap;}.sl-ver.pro em{color:#6D28D9;}.sl-ver span{flex:1;min-width:0;font-size:12.5px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.sl-ver i{font-style:normal;font-weight:900;color:#1B4FD8;}.sl-adv.one{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 12px;}.sl-adv.one > span{flex:1 1 60%;font-size:12.5px;}.sl-adv.one .sl-adv-b{margin:0;}.sl-adj,.sl-more{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:0 12px;margin:10px 0;}.sl-adj > summary,.sl-more > summary{list-style:none;cursor:pointer;padding:11px 0;font-size:13.5px;font-weight:800;color:#0F172A;}.sl-adj > summary::-webkit-details-marker,.sl-more > summary::-webkit-details-marker{display:none;}.sl-adj[open],.sl-more[open]{padding-bottom:12px;}.sl-adj .sl-kmst{border:none;padding:0;margin:0 0 10px;}.sl-ar{display:flex;align-items:center;gap:10px;margin:0 0 10px;}.sl-ar > span{width:84px;flex-shrink:0;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#64748B;}.sl-ar input,.sl-ar select{flex:1;min-width:0;border:1px solid #DCE5F3;background-color:#F5F8FD;border-radius:10px;padding:8px 10px;font:inherit;font-size:14px;color:#0F172A;}.sl-days{flex:1;display:grid;grid-template-columns:repeat(7,1fr);gap:4px;}.sl-days button{border:1px solid #DCE5F3;background:#F5F8FD;border-radius:10px;padding:5px 0;font:inherit;font-size:13px;font-weight:800;color:#0F172A;cursor:pointer;display:flex;flex-direction:column;align-items:center;}.sl-days button small{font-size:9.5px;color:#64748B;font-weight:800;}.sl-days button.on{background:#1B4FD8;border-color:#1B4FD8;color:#fff;}.sl-days button.on small{color:#fff;}.sl-days button:disabled{opacity:.35;cursor:default;}.sl-dock{flex-shrink:0;background:#fff;border-top:1px solid #DCE5F3;padding:10px 12px calc(env(safe-area-inset-bottom) + 10px);}.sl-dockb{display:flex;gap:8px;}.sl-dockb button{flex:1 1 0;min-width:0;border:1px solid #DCE5F3;background:#fff;color:#1B4FD8;border-radius:12px;padding:11px 4px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;}.sl-dockb button.pri{background:#1B4FD8;border-color:#1B4FD8;color:#fff;}.sl-dockb .sl-mb{flex:0 0 46px;font-size:18px;}.sl-menu{display:flex;flex-direction:column;gap:6px;margin:0 0 8px;}.sl-menu[hidden]{display:none;}.sl-menu button{text-align:left;border:1px solid #DCE5F3;background:#F5F8FD;color:#0F172A;border-radius:12px;padding:10px 12px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;}.sl-sec{margin:14px 2px 8px;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#64748B;}.sl-spl{position:relative;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:3px;align-items:end;background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:12px 10px 8px;}.sl-spl span{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;min-width:0;height:132px;}.sl-spl i{display:block;width:100%;max-width:22px;border-radius:5px 5px 2px 2px;background:#93C5FD;}.sl-spl i.best{background:#1B4FD8;}.sl-spl em{font-style:normal;font-size:9px;font-weight:800;color:#475569;white-space:nowrap;letter-spacing:-.03em;}.sl-spl em.best{color:#1B4FD8;}.sl-spl small{font-size:10px;color:#94A3B8;height:12px;}.sl-spl .sl-spl-l{position:absolute;left:10px;right:10px;border-top:2px dashed #94A3B8;height:0;}.sl-cmpl{background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:10px 12px;margin:10px 0;}.sl-cmpl.up{background:#F0FDF4;border-color:#BBF7D0;}.sl-cmpl.down{background:#FFF7ED;border-color:#FED7AA;}.sl-cmpl p{margin:0 0 3px;font-size:13.5px;color:#0F172A;}.sl-cmpl .sl-cmph{font-weight:900;}.sl-cmpl small{font-size:12px;color:#64748B;}.sl-rpe{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px;}.sl-rpe button{height:42px;border:1px solid #DCE5F3;border-radius:10px;background:#fff;font:inherit;font-size:15px;font-weight:800;color:#475569;cursor:pointer;padding:0;}.sl-rpe button.on.g{background:#16A34A;border-color:#16A34A;color:#fff;}.sl-rpe button.on.b{background:#0EA5E9;border-color:#0EA5E9;color:#fff;}.sl-rpe button.on.a{background:#F59E0B;border-color:#F59E0B;color:#fff;}.sl-rpe button.on.r{background:#DC2626;border-color:#DC2626;color:#fff;}.sl-rpel{margin:6px 2px 0;font-size:13px;font-weight:700;color:#334155;}.sl-jr{margin:8px 2px 0;font-size:13px;font-style:italic;color:#475569;line-height:1.45;}.sl-gmini{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:3px;}.sl-gmini li{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;color:#475569;}.sl-gmini li b{font-weight:700;color:#0F172A;}.sl-gmini li span{font-variant-numeric:tabular-nums;white-space:nowrap;}.sl-gmini li.in{padding-left:14px;}.sl-gmini li.rep{font-weight:800;color:#C2410C;}.sl-kmst{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#fff;border:1px solid #DCE5F3;border-radius:14px;padding:9px 12px;margin:0 0 12px;}.sl-kmst > span{font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#64748B;}.sl-kmst > button{width:34px;height:34px;border-radius:50%;border:1px solid #DCE5F3;background:#F5F8FD;font:inherit;font-size:18px;font-weight:800;color:#1B4FD8;cursor:pointer;}.sl-kmst > button:disabled{opacity:.35;}.sl-kmst > b{font-size:18px;color:#0F172A;min-width:58px;text-align:center;}.sl-kmst small{flex-basis:100%;font-size:12.5px;color:#475569;}.sl-kmst .sl-kmplan{width:auto;height:auto;border-radius:999px;padding:5px 10px;font-size:12px;}.sl-chips .sl-chip{margin:0;}'
    + '.sl-gm{background:#fff;border:1px solid #DCE5F3;border-radius:16px;padding:12px;margin:0 0 12px;}.sl-gmh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;}.sl-gmh b{font-size:14px;color:#0F172A;}.sl-gmh button{border:1px solid #DCE5F3;background:#F5F8FD;border-radius:999px;padding:5px 12px;font:inherit;font-size:12.5px;font-weight:700;color:#1B4FD8;cursor:pointer;}.sl-gm .sl-bar{margin:0 0 10px;}'
    + '.sl-gml{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}.sl-gs{display:flex;align-items:center;gap:10px;margin-left:calc(var(--d) * 16px);padding:9px 10px;border-radius:12px;background:#F7F9FC;border-left:4px solid var(--c);}.sl-gs > i{flex:none;width:22px;height:22px;border-radius:50%;background:#E8EEF8;color:#334155;font-style:normal;font-size:11.5px;font-weight:800;display:flex;align-items:center;justify-content:center;}.sl-gt{flex:1;min-width:0;display:flex;flex-direction:column;}.sl-gt b{font-size:13.5px;color:#0F172A;}.sl-gt em{font-style:normal;font-size:15px;font-weight:800;color:#0F172A;}.sl-gz{display:flex;flex-direction:column;align-items:flex-end;gap:3px;font-size:12.5px;font-weight:700;color:#334155;text-align:right;}.sl-gz .hr{color:#B91C1C;}.sl-gz .ef{font-weight:500;color:#64748B;}.sl-gr{margin-left:calc(var(--d) * 16px);font-size:12.5px;font-weight:800;color:#1B4FD8;padding:2px 4px;}'
    + '.sl-inf{display:flex;flex-direction:column;gap:6px;margin:0 0 10px;}.sl-inf p{display:grid;grid-template-columns:22px 1fr;column-gap:6px;margin:0;font-size:13px;line-height:1.35;color:#334155;}.sl-inf p span{grid-row:span 2;}.sl-inf p b{font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;color:#64748B;}.sl-tips{margin:0 0 10px;}.sl-tips summary{cursor:pointer;font-size:13px;font-weight:700;color:#1B4FD8;}'
    + '.sl-imp{display:flex;flex-direction:column;gap:3px;background:#F0F7F1;border:1px solid #CDE7D2;border-radius:12px;padding:9px 11px;margin:0 0 12px;font-size:13px;color:#14532D;}.sl-imp b{font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;}.sl-imp.warn{background:#FFF7ED;border-color:#FED7AA;color:#7C2D12;}.sl-imp em{font-style:normal;font-weight:700;}'
    + '.sl-cmp{overflow-x:auto;margin:0 0 12px;}.sl-cmp table{width:100%;border-collapse:collapse;font-size:12.5px;}.sl-cmp th,.sl-cmp td{padding:7px 6px;border-bottom:1px solid #E2E8F0;text-align:left;vertical-align:top;}.sl-cmp th{font-size:13px;color:#0F172A;}.sl-cmp td:first-child{color:#64748B;font-weight:700;white-space:nowrap;}.sl-cmpb{display:flex;flex-direction:column;gap:12px;}.sl-cmpb > div > b{display:block;margin:0 0 6px;font-size:14px;}.sl-cmpb button.pri{width:100%;border:none;border-radius:12px;padding:11px;background:#1B4FD8;color:#fff;font:inherit;font-weight:800;cursor:pointer;}'
    + '.sl-frm{display:flex;flex-direction:column;gap:10px;margin-bottom:10px;}.sl-frm label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:#475569;}.sl-frm input,.sl-frm select{border:1px solid #DCE5F3;border-radius:10px;padding:9px 10px;font:inherit;font-size:14px;background:#fff;color:#0F172A;min-width:0;}.sl-frow{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px;}'
    + '.sl-ch{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 6px;}.sl-cv{position:relative;display:flex;flex-direction:column;gap:2px;text-align:left;background:#fff;border:1.5px solid #DCE5F3;border-radius:14px;padding:9px 10px 10px;font:inherit;color:#0F172A;cursor:pointer;min-width:0;}'
    + '.sl-cv em{font-style:normal;font-size:10.5px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:#64748B;}.sl-cv.pro em{color:#6D28D9;}.sl-cv b{font-size:13px;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}.sl-cv small{font-size:11.5px;color:#64748B;font-variant-numeric:tabular-nums;}'
    + '.sl-cv.view{border-color:#1B4FD8;box-shadow:0 0 0 3px rgba(27,79,216,.12);}.sl-cv.pro.view{border-color:#7C3AED;box-shadow:0 0 0 3px rgba(124,58,237,.14);}.sl-cv .sl-cur{position:absolute;top:-8px;right:8px;font-size:10px;font-weight:900;border-radius:8px;padding:1px 7px;background:#0F172A;color:#fff;}'
    + '.sl-adv{display:flex;flex-direction:column;gap:6px;border-radius:12px;padding:9px 11px;margin:0 0 8px;font-size:13px;line-height:1.4;background:#F8FAFC;border:1px solid #E2E8F0;color:#334155;}.sl-adv.pro{background:#F5F3FF;border-color:#DDD6FE;color:#4C1D95;}.sl-adv b{font-weight:900;}.sl-adv small{font-size:12px;color:#64748B;}'
    + '.sl-adv-b{display:flex;gap:6px;flex-wrap:wrap;}.sl-adv-b button{border:1px solid #DDD6FE;background:#fff;color:#6D28D9;border-radius:10px;padding:5px 10px;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}.sl-adv-b button.pri{background:#7C3AED;border-color:#7C3AED;color:#fff;}'
    + '.sl-pk-a{margin:6px 2px 0;font-size:11.5px;font-weight:700;color:#6D28D9;}.sl-pk-a.cl{color:#64748B;}.sl-pk-2 button.adv{border-style:dashed;border-color:#7C3AED;}'
    + '.sl-ck{border-radius:14px;padding:10px 12px;margin:0 0 10px;border:1px solid #E2E8F0;background:#fff;}.sl-ck h4{margin:0 0 2px;font-size:15px;font-weight:900;}.sl-ck.ok h4{color:#047857;}.sl-ck.partial h4{color:#B45309;}.sl-ck.miss h4{color:#B91C1C;}.sl-ck p{margin:2px 0;font-size:13px;color:#334155;line-height:1.4;}'
    + '.sl-ckx{margin:8px 0 0;font-size:12px;color:#64748B;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}.sl-ckx button{border:1.5px solid #CBD5E1;background:#FFFFFF;color:#1D4ED8;border-radius:10px;padding:6px 10px;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}'
    + '.sl-ckt{width:100%;border-collapse:collapse;margin-top:6px;font-size:12.5px;font-variant-numeric:tabular-nums;}.sl-ckt th{text-align:left;font-size:11px;color:#64748B;font-weight:800;padding:3px 4px;}.sl-ckt td{padding:4px;border-top:1px solid #F1F5F9;color:#0F172A;}.sl-ckt td.ok{color:#047857;font-weight:800;}.sl-ckt td.slow{color:#B91C1C;font-weight:800;}.sl-ckt td.fast{color:#1B4FD8;font-weight:800;}'
    + '.sl-chn{margin:0 0 10px;font-size:12px;color:#64748B;}.sl-acts button.pro{background:#7C3AED;border-color:#7C3AED;color:#fff;}'
    + '.sl-pk{background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:8px;margin-top:6px;}.sl-pk-h{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:0 2px 6px;font-size:12px;font-weight:800;color:#64748B;}.sl-pk-h button{border:0;background:none;font:inherit;font-size:12px;font-weight:800;color:#1B4FD8;cursor:pointer;padding:0;}'
    + '.sl-pk-2{display:grid;grid-template-columns:1fr 1fr;gap:6px;}.sl-pk-2 button{display:flex;flex-direction:column;gap:1px;text-align:left;border:1.5px solid #E2E8F0;background:#F8FAFC;border-radius:10px;padding:6px 8px;font:inherit;color:#64748B;cursor:pointer;min-width:0;}.sl-pk-2 button small{font-size:10px;font-weight:900;letter-spacing:.05em;text-transform:uppercase;}.sl-pk-2 button span{font-size:12.5px;font-weight:700;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}'
    + '.sl-pk-2 button.on{background:#EEF3FC;border-color:#1B4FD8;color:#0F172A;}.sl-pk-2 button.pro.on{background:#F5F3FF;border-color:#7C3AED;}.sl-pk-2 button.pro small{color:#6D28D9;}.sl-pk-2 button:disabled{opacity:.55;cursor:default;}'
    + '.sl-tog{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:10px 12px;font-size:13.5px;color:#0F172A;}.sl-tog button{border:1px solid #DCE5F3;background:#F5F8FD;border-radius:10px;padding:6px 10px;font:inherit;font-weight:800;color:#1B4FD8;cursor:pointer;}';
  document.head.appendChild(s);
}
function _slSheet(id, eb, title, sub, body, foot, dir){
  _slCss();
  const old = document.getElementById(id), keep = old && old.getAttribute('data-t') === title && !dir ? (old.querySelector('.ros-body') || {}).scrollTop || 0 : 0; if(old) old.remove();
  const ov = document.createElement('div'); ov.id = id; ov.className = 'ros pe sl' + (dir ? ' sl-in-' + dir : old ? ' sl-re' : ''); ov.setAttribute('data-t', title);
  ov.innerHTML = '<div class="ros-box" role="dialog" aria-modal="true" aria-labelledby="' + id + '-t"><div class="ros-head"><div class="ros-top"><button type="button" class="ros-x" onclick="document.getElementById(\'' + id + '\').remove()" aria-label="Fermer">×</button>'
    + '<div style="min-width:0;"><p class="ros-eb">' + _slEsc(eb) + '</p><p class="ros-title" id="' + id + '-t">' + _slEsc(title) + '</p>' + (sub ? '<p class="ros-sub">' + _slEsc(sub) + '</p>' : '') + '</div></div></div>'
    + '<div class="ros-body">' + body + '</div>' + (foot || '') + '</div>';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
  if(keep){ const b = ov.querySelector('.ros-body'); if(b) b.scrollTop = keep; }
  return ov;
}
const _slPx = function(p){ return typeof prPace === 'function' ? prPace(p) : p; };
function _slStepHtml(x, ctx){
  if(x.rep){
    return '<div class="sl-rep"><p>' + x.rep + ' ×</p>' + x.steps.map(function(y){ return _slStepHtml(y, ctx); }).join('')
      + (x.gap ? '<p style="font-weight:700;color:#64748B;font-size:12px;">Entre les séries : ' + _slEsc(slStepTxt(x.gap, ctx, false)) + '</p>' : '') + '</div>';
  }
  const pr = x.pace || slPaceOf(x, ctx), hr = slHrOf(x, ctx), col = SL_KEYCOL[x.p] || SL_COL[x.k] || '#94A3B8';
  const lbl = x.p && SL_PLBL[x.p] ? SL_PLBL[x.p] : x.p === 'RP' ? 'allure course' : x.p === 'RPs' ? 'allure course + 5 s' : x.p === 'RPf' ? 'allure course − 5 s' : '';
  return '<div class="sl-st"><i style="background:' + col + '"></i><div class="sl-tx"><b>' + _slEsc(x.n) + (x.d || x.s ? ' · ' + _slEsc(slQ(x)) : '') + '</b>'
    + (lbl || x.eff ? '<small>' + _slEsc([lbl, x.eff].filter(Boolean).join(' · ')) + '</small>' : '')
    + (pr || hr ? '<div class="sl-pz">' + (pr ? '<span>' + _slPx(pr[0]) + ' – ' + _slPx(pr[1]) + ' /km</span>' : '') + (hr ? '<span class="hr">♥ ' + hr[0] + '-' + hr[1] + '</span>' : '') + '</div>' : '') + '</div></div>';
}
// barre de la séance : chaque étape proportionnelle à sa durée, couleur de son allure
function _slBar(b){
  const segs = []; const flat = function(x, n){ if(x.rep){ for(let i = 0; i < x.rep; i++){ x.steps.forEach(function(y){ flat(y); }); if(x.gap && i < x.rep - 1) flat(x.gap); } return; } const m = slMeasure(x, b.ctx); segs.push({ s: m.s || 30, c: SL_KEYCOL[x.p] || SL_COL[x.k] || '#94A3B8' }); };
  b.steps.forEach(function(x){ flat(x); });
  const tot = segs.reduce(function(a, x){ return a + x.s; }, 0) || 1;
  return '<div class="sl-bar" aria-hidden="true">' + segs.map(function(x){ return '<i style="width:' + (x.s / tot * 100).toFixed(2) + '%;background:' + x.c + '"></i>'; }).join('') + '</div>';
}
function _slFindSession(key){ return prSessions(state).filter(function(s){ return s.key === key; })[0] || null; }
// séance vue dans son autre version (classique ou pro) : mêmes jour et créneau, autre contenu
function _slAltSession(s, v){
  const x = Object.assign({}, s.x || {}); if(v.lib) x.lib = v.lib; else delete x.lib;
  const det = v.d || '', pm = typeof PR_PACE_RE !== 'undefined' ? det.match(PR_PACE_RE) : null;
  let pace = null; if(pm && typeof prParsePace === 'function'){ const a = prParsePace(pm[1], pm[2]), b = pm[3] ? prParsePace(pm[3], pm[4]) : a; pace = { lo: Math.min(a, b), hi: Math.max(a, b), range: !!pm[3], text: pm[0] }; }
  return Object.assign({}, s, { title: v.t, detail: det, kmPlan: +v.km || s.kmPlan, type: v.type || s.type, x: x, pace: pace });
}
function _slBOf(s){ let D = null; try { D = slDetail(s, state); } catch(e) { diagSilent(e, 'session-lib-ui:_slBOf'); } return D; }
function _slSum(s){ const D = _slBOf(s), b = D && D.b; return String(b ? b.km : s.kmPlan).replace('.', ',') + ' km' + (b && b.min ? ' · ~' + b.min + ' min' : '') + (b && b.workMin ? ' · ' + b.workMin + ' min de travail' : '') + (D && D.L ? ' · ' + SL_STIM[D.L.stim].toLowerCase() : ''); }
let _slA = null;   // analyse du plan (prAnalyze) gardée quelques secondes pendant les choix
function _slAnalyze(){ if(_slA && _slA.st === state && Date.now() - _slA.t < 20000) return _slA.a; const a = prAnalyze(); _slA = { st: state, t: Date.now(), a: a }; return a; }
function _slChoiceOf(s){
  if(typeof _prepView !== 'undefined' && _prepView && !_prepView.next) return null;      // prépa consultée en lecture seule
  try { const a = _slAnalyze(), C = slChoice(state, s, a); if(C) C.adv = (a.advice || {})[s.key] || null; return C; } catch(e) { diagSilent(e, 'session-lib-ui:_slChoiceOf'); return null; }
}
// classique vs pro : minutes de travail et intensité (une phrase)
function _slCompare(s0, C){
  const sc = C.cur === 'classic' ? s0 : _slAltSession(s0, C.classic), sp = C.cur === 'pro' ? s0 : _slAltSession(s0, C.pro);
  const dc = _slBOf(sc), dp = _slBOf(sp); if(!dc || !dp) return '';
  const ic = SL_INTENS[dc.b.stim] || 0, ip = SL_INTENS[dp.L ? dp.L.stim : dp.b.stim] || 0, wc = dc.b.workMin || 0, wp = dp.b.workMin || 0;
  if(!wc && !wp) return dp.b.min && dc.b.min && Math.abs(dp.b.min - dc.b.min) >= 5 ? 'La pro : ~' + dp.b.min + ' min contre ~' + dc.b.min + ' min.' : '';
  return 'Travail : ' + (wc ? wc + ' min' : 'continu') + ' en classique, ' + (wp ? wp + ' min' : 'continu') + ' en pro' + (ip > ic ? ' (plus intense)' : ip < ic ? ' (moins intense)' : '') + '.';
}
function _slAdvHtml(s0, C, alt, short){
  const A = C && C.adv; if(!A) return '';
  const cmp = C.classic && C.pro && !short ? _slCompare(s0, C) : '';
  const pro = A.rec === 'pro', btn = [];
  if(pro && C.cur === 'classic' && !alt) btn.push('<button type="button" class="pri" onclick="openSessionDetail(\'' + s0.key + '\',\'alt\')">Voir la pro</button>', '<button type="button" onclick="slAdviceNo(\'' + s0.key + '\')">Non merci</button>');
  return '<div class="sl-adv' + (pro ? ' pro' : '') + (short ? ' one' : '') + '"><span><b>' + (pro ? '✦ Pro conseillée' : 'La classique suffit') + '</b> · ' + _slEsc(A.why) + '</span>'
    + (cmp ? '<small>' + _slEsc(cmp) + '</small>' : '') + (btn.length ? '<div class="sl-adv-b">' + btn.join('') + '</div>' : '') + '</div>';
}
function _slChoiceHtml(s0, C, alt){
  if(!C || !C.classic || !C.pro) return '';
  const vs = [['classic', 'Classique', C.classic], ['pro', '✦ Pro', C.pro]];
  return '<div class="sl-ch" role="group" aria-label="Deux versions de la séance">' + vs.map(function(v){
    const mine = C.cur === v[0], view = alt ? !mine : mine, ss = mine ? s0 : _slAltSession(s0, v[2]);
    return '<button type="button" class="sl-cv' + (v[0] === 'pro' ? ' pro' : '') + (view ? ' view' : '') + '" aria-pressed="' + view + '" onclick="openSessionDetail(\'' + s0.key + '\'' + (mine ? '' : ',\'alt\'') + ')">'
      + (mine ? '<span class="sl-cur">✓ Ta séance</span>' : '') + '<em>' + v[1] + '</em><b>' + _slEsc(v[2].t) + '</b><small>' + _slEsc(_slSum(ss)) + '</small></button>';
  }).join('') + '</div>' + _slAdvHtml(s0, C, alt) + '<p class="sl-chn">' + (alt ? 'Tu regardes l\'autre version. Elle remplace ta séance si tu la prends.' : 'Deux versions possibles : touche l\'autre pour la voir.') + '</p>';
}
// séance faite : prévu vs fait, bloc par bloc (slCheck)
// « Corriger les blocs » : la fenêtre de correction s'ouvre directement sur les blocs
function slBlocsEdit(w, ei){
  const ov = document.getElementById('sl-ov'); if(ov) ov.remove();
  openPerfEditExtraModal(w, ei);
  setTimeout(function(){ const b = document.getElementById('pedit-blocs'); if(b && b.scrollIntoView) b.scrollIntoView({ block: 'center' }); const i = b && b.querySelector('input'); if(i) i.focus({ preventScroll: true }); }, 120);
}
function _slCheckHtml(s){
  let C = null; try { C = slCheck(s, state); } catch(e) { diagSilent(e, 'session-lib-ui:_slCheckHtml'); }
  if(!C){   // séance de qualité sans blocs saisis : les saisir d'après la montre
    const sp = s && s.done && (s.type === 'tempo' || s.type === 'frac') && s.w != null && typeof prBlocSpec === 'function' && typeof openPerfEditExtraModal === 'function' ? prBlocSpec(s.title, s.detail, s.type) : null;
    return sp ? '<div class="sl-ck"><p style="margin:0;">⚡ Blocs pas encore saisis</p><p class="sl-ckx"><span>D\'après ta montre</span><button type="button" onclick="slBlocsEdit(' + s.w + ',' + s.ei + ')">✏️ Saisir mes blocs</button></p></div>' : '';
  }
  const sign = function(d){ return d ? (d > 0 ? '+' : '−') + Math.abs(d) + ' s' : '✓'; };
  return '<div class="sl-ck ' + C.verdict + '"><h4>' + (C.verdict === 'ok' ? '✓ ' : C.verdict === 'partial' ? '◐ ' : '✗ ') + C.label + '</h4><p>' + _slEsc(C.line) + '</p>'
    + C.notes.map(function(n){ return '<p style="color:#64748B;font-size:12px;">' + _slEsc(n) + '</p>'; }).join('')
    + (C.rows.length ? '<table class="sl-ckt"><tr><th>Bloc</th><th>Prévu</th><th>Fait</th><th>Écart</th></tr>' + C.rows.map(function(r){ return '<tr><td>' + r.i + '</td><td>' + _slPx(r.lo) + ' – ' + _slPx(r.hi) + '</td><td>' + _slPx(r.v) + '</td><td class="' + r.st + '">' + sign(r.d) + '</td></tr>'; }).join('') + '</table>' : '')
    // blocs corrigeables : lus dans les tours Strava (« Lus dans tes tours Strava »), ou saisis
    + (C.kind === 'blocs' && s.w != null && typeof openPerfEditExtraModal === 'function' ? '<p class="sl-ckx"><span></span>'
      + '<button type="button" onclick="slBlocsEdit(' + s.w + ',' + s.ei + ')">✏️ Corriger les blocs</button></p>' : '') + '</div>';
}
// ─── Affichage d'une séance « prêt pour Garmin » (demandé : simple, lisible, sans gros blocs de texte) ───
// étapes numérotées avec le vocabulaire de la montre : Échauffement, Course, Récupération, Retour au calme, Répéter × N
const SL_GSTEP = { warm: 'Échauffement', work: 'Course', steady: 'Course', hill: 'Course en côte', rec: 'Récupération', float: 'Récupération courue', cool: 'Retour au calme', strides: 'Ligne droite', drills: 'Gammes' };
function _slGStepLines(b){
  const ctx = b.ctx, out = [];
  const one = function(x, depth){
    if(x.rep){ out.push({ rep: x.rep, depth: depth }); x.steps.forEach(function(y){ one(y, depth + 1); }); if(x.gap) one(x.gap, depth); return; }
    const pr = x.pace || slPaceOf(x, ctx), hr = slHrOf(x, ctx);
    out.push({ depth: depth, k: x.k, lbl: x.k === 'steady' ? (x.n === 'Endurance' ? 'Course' : x.n) : SL_GSTEP[x.k] || x.n, q: x.d || x.s ? slQ(x) : '', pace: pr && pr.length ? slPx(pr[0]) + (pr[1] && Math.round(pr[1]) !== Math.round(pr[0]) ? '–' + slPx(pr[1]) : '') + '/km' : '', hr: hr ? hr[0] + '–' + hr[1] : '', eff: !pr && x.eff ? x.eff.split(',')[0] : '' });
  };
  b.steps.forEach(function(x){ one(x, 0); });
  return out;
}
// texte à recopier dans Garmin Connect (une étape par ligne)
function slGarminText(b, title){
  const L = _slGStepLines(b);
  return [title || b.title].concat(L.map(function(l){ const ind = new Array(l.depth + 1).join('   ');
    return l.rep ? ind + 'Répéter ' + l.rep + ' ×' : ind + '• ' + l.lbl + (l.q ? ' : ' + l.q : '') + (l.pace ? ' · ' + l.pace : '') + (l.hr ? ' · FC ' + l.hr : ''); })).join('\n');
}
function _slGarminHtml(b, title){
  const L = _slGStepLines(b), col = { warm: '#22C55E', cool: '#22C55E', steady: '#22C55E', work: '#F97316', hill: '#F97316', rec: '#94A3B8', float: '#60A5FA', strides: '#38BDF8', drills: '#A78BFA' };
  let h = '<div class="sl-gm"><div class="sl-gmh"><b>Ta séance, étape par étape</b><button type="button" onclick="slGarminCopy(this)" data-t="' + _slEsc(slGarminText(b, title)) + '">Copier</button></div>' + _slBar(b) + '<ol class="sl-gml">';
  let n = 0;
  L.forEach(function(l){
    if(l.rep){ h += '<li class="sl-gr" style="--d:' + l.depth + '"><span>⟳ Répéter ' + l.rep + ' ×</span></li>'; return; }
    n++;
    h += '<li class="sl-gs" style="--d:' + l.depth + ';--c:' + (col[l.k] || '#94A3B8') + '"><i>' + n + '</i><span class="sl-gt"><b>' + _slEsc(l.lbl) + '</b>' + (l.q ? '<em>' + _slEsc(l.q) + '</em>' : '') + '</span>'
      + '<span class="sl-gz">' + (l.pace ? '<span>' + _slEsc(l.pace) + '</span>' : '') + (l.hr ? '<span class="hr">♥ ' + l.hr + '</span>' : '') + (l.eff ? '<span class="ef">' + _slEsc(l.eff) + '</span>' : '') + '</span></li>';
  });
  return h + '</ol></div>';
}
function slGarminCopy(btn){
  const t = btn && btn.getAttribute('data-t'); if(!t) return;
  const done = function(){ btn.textContent = '✓ Copiée'; setTimeout(function(){ btn.textContent = 'Copier'; }, 1800); };
  try { navigator.clipboard.writeText(t).then(done, function(){ if(typeof showToast === 'function') showToast('Copie impossible : recopie les étapes ci-dessous', 'ℹ️'); }); } catch(e) { if(typeof showToast === 'function') showToast('Copie impossible : recopie les étapes ci-dessous', 'ℹ️'); }
}
function _slTilesHtml(b, rpe){
  return '<div class="sl-tiles"><div class="sl-tile"><b>' + String(b.km).replace('.', ',') + '</b><small>km</small></div><div class="sl-tile"><b>~' + b.min + '</b><small>min</small></div>'
    + '<div class="sl-tile"><b>' + (b.workMin || '–') + '</b><small>min de travail</small></div>' + (rpe ? '<div class="sl-tile"><b>' + rpe[0] + '-' + rpe[1] + '</b><small>effort /10</small></div>' : '') + '</div>';
}
// l'essentiel en lignes courtes (une idée par ligne) ; les conseils repliés
const _slShort = function(t, n){ t = String(t || '').split(/(?<=[.!?])\s/)[0].replace(/\s*\.$/, ''); return t.length > (n || 110) ? t.slice(0, (n || 110) - 1).replace(/\s\S*$/, '') + '…' : t; };
function _slInfoHtml(D){
  const rows = [['🎯', 'But', _slShort(D.why)], ['✅', 'Réussie si', _slShort(D.ok)], ['😮‍💨', 'Si tu es fatigué', _slShort(D.shortTxt)]];
  if(D.fuel) rows.push(['💧', 'Ravito', _slShort(D.fuel)]);
  if(D.wx && D.wx.pct >= 1) rows.push(['🌡️', 'Météo', D.wx.t + ' °C : vise ~' + Math.round(D.wx.pct) + ' % plus lent, ou suis la FC']);
  if(D.shoe) rows.push(['👟', 'Chaussures', D.shoe]);
  return '<div class="sl-inf">' + rows.map(function(r){ return '<p><span>' + r[0] + '</span><b>' + r[1] + '</b>' + _slEsc(r[2]) + '</p>'; }).join('') + '</div>'
    + (D.tips && D.tips.length ? '<details class="sl-tips"><summary>Conseils pour la réussir</summary><ul class="sl-ul">' + D.tips.map(function(t){ return '<li>' + _slEsc(t) + '</li>'; }).join('') + '</ul></details>' : '');
}

const _slRo0 = function(s){ return (typeof _prepView !== 'undefined' && _prepView && !_prepView.next) || s.done || s.skip; };
let _slUndo = null;   // dernier changement fait depuis la fiche : bandeau « Annuler » en tête de la fiche (20 s)
// ─── La fiche d'une séance (demandé : moins d'étapes) ───
// séance à faire : étapes d'abord, version (classique / pro) en une ligne, « Ajuster » dans la fiche, infos repliées,
// trois boutons fixes en bas (Valider · Changer · Ajuster) + « ⋯ » ; glisser à gauche / droite = séance d'à côté, vers le bas = fermer
function openSessionDetail(key, view, dir){
  if(view === 'pick') return openSessionPicker(key);
  const s0 = _slFindSession(key); if(!s0) return;
  const C = slChoosable(s0) ? _slChoiceOf(s0) : null;
  const altV = view === 'alt' && C && C.classic && C.pro ? (C.cur === 'pro' ? C.classic : C.pro) : null;
  const s = altV ? _slAltSession(s0, altV) : s0;
  let D = null; try { D = slDetail(s, state); } catch(e) { diagSilent(e, 'session-lib-ui:openSessionDetail'); }
  const doneV = s0.done && !s0.skip && !altV;
  if(!D && !doneV){ if(typeof showToast === 'function') showToast('Détail indisponible : ton niveau n\'est pas encore connu', 'ℹ️'); return; }
  const b = D && D.b, L = D && D.L, today = prTodayIso();
  const day = s.date ? new Date(s.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const PH = b && typeof slPhases === 'function' ? slPhases(state, today, b.ctx.cat) : {}, ph = PH[s.w] ? SL_PHASE[PH[s.w].phase] : '';
  const chips = L ? '<p class="sl-chips"><span class="sl-chip">' + SL_STIM_IC[L.stim] + ' ' + SL_STIM[L.stim] + '</span>' + (ph ? '<span class="sl-chip" style="background:#EEF3FC;color:#1B4FD8;">' + ph + '</span>' : '') + (L.lvl ? '<span class="sl-chip" style="background:#F1F5F9;color:#334155;">Palier ' + (b.r + 1) + '/' + b.rungs + '</span>' : '') + '</p>' : '';
  const ro = typeof _prepView !== 'undefined' && _prepView && !_prepView.next, sub = b && b.title !== s.title ? b.title : (L ? L.n : '');
  const coachB = typeof coachAI === 'function' && coachAI() && typeof openPlanChat === 'function' && !ro ? '<button type="button" onclick="document.getElementById(\'sl-ov\').remove();openPlanChat(' + _slEsc(JSON.stringify('Ma séance du ' + day + ' : ' + s.title + '. ')) + ')">💬 En parler au Coach</button>' : '';
  const vmaB = typeof vmaIsTest === 'function' && vmaIsTest(s) ? '<button type="button" onclick="document.getElementById(\'sl-ov\').remove();openVma()">🎯 Conseils du test et ta VMA</button>' : '';
  if(altV){   // l'autre version, en détail : la prendre ou garder la sienne
    const m = C.cur === 'pro' ? 'classic' : 'pro';
    const h = _slChoiceHtml(s0, C, true) + _slTilesHtml(b, D.rpe) + chips + _slGarminHtml(b) + _slInfoHtml(D)
      + '<div class="sl-acts"><button type="button" class="' + (m === 'pro' ? 'pro' : 'pri') + '" onclick="slPick(\'' + s0.key + '\',\'' + m + '\')">Prendre la version ' + (m === 'pro' ? 'pro' : 'classique') + '</button>'
      + '<button type="button" onclick="openSessionDetail(\'' + s0.key + '\')">Garder ma séance</button></div>';
    _slSheet('sl-ov', day, s0.title, (m === 'pro' ? 'Version pro : ' : 'Version classique : ') + s.title, h); return;
  }
  const live = !ro && !s0.done && !s0.skip;
  let h = _slNavHtml(s0);
  if(doneV){   // séance faite : sa fiche (chiffres, km par km, réussie ?, comparaison, ressenti) — demandé : une seule fiche
    const F = _slDoneHtml(s0, b, D, ro), ov = _slSheet('sl-ov', day, s.title, F.sub, h + F.h, F.foot, dir);
    _slSwipeOn(ov, s0); if(view === 'feel'){ const r = ov.querySelector('.sl-rpe'); if(r && r.scrollIntoView) try { r.scrollIntoView({ block: 'center' }); } catch(e) {} } return;
  }
  if(!live){   // séance retirée ou prépa consultée : à lire
    h += _slTilesHtml(b, D.rpe) + chips + _slGarminHtml(b) + _slInfoHtml(D);
    if(coachB || vmaB) h += '<div class="sl-acts">' + vmaB + coachB + '</div>';
    _slSwipeOn(_slSheet('sl-ov', day, s.title, sub, h, '', dir), s0); return;
  }
  if(_slUndo && _slUndo.key === key && Date.now() - _slUndo.t < 20000) h += '<div class="sl-undo"><span>✓ ' + _slEsc(_slUndo.msg) + '</span><button type="button" onclick="slUndoNow(\'' + key + '\')">Annuler</button></div>';
  h += _slTilesHtml(b, D.rpe) + (C && C.classic && C.pro ? _slVerHtml(s0, C) : '') + _slGarminHtml(b) + _slAdjHtml(s0, view === 'adj')
    + '<details class="sl-more"><summary>Pourquoi, comment la réussir, ravito…</summary>' + chips + _slInfoHtml(D) + '</details>';
  // en bas : Valider (le jour même) · Changer · Ajuster · ⋯
  const race = s0.type === 'race', cur = typeof getEffectiveCW === 'function' ? getEffectiveCW() : s0.w, menu = [];
  if(race && typeof openRacePlan === 'function') menu.push('<button type="button" onclick="document.getElementById(\'sl-ov\').remove();openRacePlan()">🏁 Plan de course</button>');
  if(typeof openEditExtraModal === 'function' && !race) menu.push('<button type="button" onclick="document.getElementById(\'sl-ov\').remove();openEditExtraModal(' + s0.w + ',' + s0.ei + ')">✏️ Modifier la consigne</button>');
  if(vmaB) menu.push(vmaB); if(coachB) menu.push(coachB);
  if(C && C.cur === 'pro' && C.classic && C.classic.t) menu.push('<button type="button" onclick="slPick(\'' + key + '\',\'classic\')">↩ Revenir à la séance du plan</button>');
  else if(slLastSwap(state, key) >= 0) menu.push('<button type="button" onclick="slSwapUndo(\'' + key + '\')">↩ Revenir à la séance d\'avant</button>');
  const bt = [];
  if(s0.date && s0.date <= today && s0.w === cur && typeof toggleDoneExtra === 'function') bt.push('<button type="button" class="pri" onclick="document.getElementById(\'sl-ov\').remove();toggleDoneExtra(' + s0.w + ',' + s0.ei + ')">✓ Valider</button>');
  if(!race) bt.push('<button type="button" class="' + (bt.length ? '' : 'pri') + '" onclick="openSessionPicker(\'' + key + '\')">📚 Changer</button>', '<button type="button" onclick="slAdjToggle()">⚙️ Ajuster</button>');
  if(menu.length) bt.push('<button type="button" class="sl-mb" aria-label="Plus d\'actions" aria-expanded="false" onclick="slMenuToggle(this)">⋯</button>');
  const foot = '<div class="sl-dock">' + (menu.length ? '<div class="sl-menu" hidden>' + menu.join('') + '</div>' : '') + '<div class="sl-dockb">' + bt.join('') + '</div></div>';
  const ov = _slSheet('sl-ov', day, s.title, sub, h, foot, dir);
  _slSwipeOn(ov, s0);
  if(view === 'adj'){ const a = ov.querySelector('.sl-adj'); if(a && a.scrollIntoView) try { a.scrollIntoView({ block: 'center' }); } catch(e) {} }
}
// ─── Fiche d'une séance faite (demandé : une seule fiche, au même format que les séances à faire) ───
const SL_RPE = ['', 'Très facile', 'Très facile', 'Facile', 'Facile', 'Modéré', 'Modéré', 'Soutenu', 'Dur', 'Très dur', 'Maximal'];
// dernière séance faite comparable (même type ; qualité : même forme « N × Q » si possible ; km à ±35 % ; 60 derniers jours) avant celle-ci
function slSimilarDone(st, s){
  st = st || state; if(!s || !s.done || !s.date) return null;
  const all = st === state && typeof prAllDone === 'function' ? prAllDone(prTodayIso()) : prSessions(st).filter(function(x){ return x.done; });
  const shape = slShape(s), q = s.type === 'tempo' || s.type === 'frac';
  const C = all.filter(function(x){ return x.done && !x.skip && x.type === s.type && x.date && x.date < s.date && prDays(x.date, s.date) <= 60 && x.key !== s.key && x.perf && (!(typeof vmaIsPart === 'function') || !vmaIsPart(x)); })
    .filter(function(x){ const k0 = +s.km || +s.kmPlan || 0, k1 = +x.km || 0; return q ? slShape(x) === shape || (k0 && Math.abs(k1 - k0) / k0 <= 0.35) : k0 && Math.abs(k1 - k0) / k0 <= 0.35; })
    .sort(function(a, b){ return (q && slShape(b) === shape) - (q && slShape(a) === shape) || b.date.localeCompare(a.date); });
  const o = C[0]; if(!o) return null;
  const ps = function(p){ return p && typeof prPaceSec === 'function' ? prPaceSec(String(p).replace("'", ':')) : null; };
  const avgB = function(x){ const v = (x.perf.blocsAllure || x.perf._blocsAuto || []).map(ps).filter(Boolean); return v.length ? Math.round(v.reduce(function(a, b){ return a + b; }, 0) / v.length) : null; };
  const a = { pace: ps(s.perf && s.perf.pace), hr: +(s.perf && s.perf.hr) || null, blocs: q ? avgB(s) : null }, b0 = { pace: ps(o.perf.pace), hr: +o.perf.hr || null, blocs: q ? avgB(o) : null };
  const useB = a.blocs && b0.blocs, cur = useB ? a.blocs : a.pace, prev = useB ? b0.blocs : b0.pace;
  return { date: o.date, title: o.title, km: o.km, days: prDays(o.date, s.date), what: useB ? 'blocs' : 'allure', cur: cur, prev: prev, dPace: cur && prev ? cur - prev : null,
    hr: a.hr, hrPrev: b0.hr, dHr: a.hr && b0.hr ? a.hr - b0.hr : null, same: q && slShape(o) === shape };
}
function _slCmpFill(key){
  const go = function(){ try { const el = document.querySelector('.sl-cmp-slot[data-k="' + key + '"]'); if(!el || typeof cmpSession !== 'function') return; const C = cmpSession(state, key); if(C && C.v) el.innerHTML = cmpHtml(C); } catch(e) { diagSilent(e, 'session-lib-ui:_slCmpFill'); } };
  if(typeof cmpSession === 'function') go(); else if(typeof lazyLoad === 'function') lazyLoad('share').then(go, function(){});
}
function _slCmpLine(M){
  if(!M || M.dPace == null) return '';
  const px = function(v){ return typeof prPace === 'function' ? prPace(v) : v; }, sg = function(v, u){ return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v)) + u; };
  const better = M.dPace < -2 && (M.dHr == null || M.dHr <= 2), worse = M.dPace > 3 && (M.dHr == null || M.dHr >= -2);
  const when = new Date(M.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return '<div class="sl-cmpl' + (better ? ' up' : worse ? ' down' : '') + '"><p class="sl-cmph">' + (better ? '↗ Mieux que la dernière fois' : worse ? '↘ Moins vite que la dernière fois' : '→ Comme la dernière fois') + '</p>'
    + '<p>' + (M.what === 'blocs' ? 'Blocs' : 'Allure') + ' <b>' + px(M.cur) + '</b> contre ' + px(M.prev) + ' (' + sg(M.dPace, ' s/km') + ')'
    + (M.dHr != null ? ' · FC <b>' + M.hr + '</b> contre ' + M.hrPrev + ' (' + sg(M.dHr, '') + ')' : '') + '</p>'
    + '<small>' + _slEsc(M.title) + ' du ' + when + ' · il y a ' + M.days + ' j' + (M.same ? ' · même séance' : '') + '</small></div>';
}
function _slSplitsHtml(B){
  if(!B) return '';
  return '<div class="sl-spl" role="img" aria-label="Allure kilomètre par kilomètre" style="--n:' + B.n + '">' + (B.line != null ? '<i class="sl-spl-l" style="bottom:' + (B.line + 16) + 'px"></i>' : '')
    + B.bars.map(function(x){ return '<span><em' + (x.best ? ' class="best"' : '') + '>' + (x.lab ? (typeof prPace === 'function' ? prPace(x.sec) : x.sec) : '') + '</em><i style="height:' + x.h + 'px"' + (x.best ? ' class="best"' : '') + '></i><small>' + (B.n <= 16 || +x.km % 2 === 0 ? x.km : '') + '</small></span>'; }).join('') + '</div>';
}
function _slDoneHtml(s0, b, D, ro){
  const S = typeof sessionShareData === 'function' ? sessionShareData(s0.key) : null, p = s0.perf || {}, E = _slEsc;
  const T = function(sec){ if(!sec) return '—'; const hh = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = Math.round(sec % 60); return hh ? hh + 'h' + String(m).padStart(2, '0') : m + '\'' + String(x).padStart(2, '0'); };
  let h = '<div class="sl-tiles"><div class="sl-tile"><b>' + String(S ? S.km : s0.km).replace('.', ',') + '</b><small>km</small></div><div class="sl-tile"><b>' + (S ? T(S.dur) : '—') + '</b><small>durée</small></div>'
    + '<div class="sl-tile"><b>' + E(S && S.pace || '—') + '</b><small>/km</small></div><div class="sl-tile"><b>' + (S && S.hr || '—') + '</b><small>FC moy.</small></div></div>';
  const extra = [S && S.official ? '🏁 ' + S.official : '', S && S.temp != null ? '🌡️ ' + S.temp + ' °C' : '', S && S.cad ? 'Cadence ' + S.cad : '', S && S.up ? 'D+ ' + S.up + ' m' : '', S && S.strain != null ? 'Effort WHOOP ' + S.strain : '', p.auto ? '🤖 Validée automatiquement' : ''].filter(Boolean);
  if(extra.length) h += '<p class="sl-chips">' + extra.map(function(x){ return '<span class="sl-chip" style="background:#F1F5F9;color:#334155;">' + E(x) + '</span>'; }).join('') + '</p>';
  h += _slCheckHtml(s0);
  const B = S && typeof psSplitBars === 'function' ? psSplitBars(S.splits, s0.pace ? s0.pace.lo : null) : null;
  if(B) h += '<p class="sl-sec">Allure km par km</p>' + _slSplitsHtml(B);
  let M = null; try { M = slSimilarDone(state, s0); } catch(e) { diagSilent(e, 'session-lib-ui:slSimilarDone'); }
  h += '<div class="sl-cmp-slot" data-k="' + E(s0.key) + '">' + _slCmpLine(M) + '</div>';
  setTimeout(function(){ _slCmpFill(s0.key); }, 0);   // « Face à tes séances » (week-share-ui.js) à la place de la ligne simple
  // ressenti : effort 1-10 (modifiable), douleur et récit
  const r = +p.rpe || 0;
  h += '<p class="sl-sec">Ton ressenti</p><div class="sl-rpe" role="group" aria-label="Effort ressenti de 1 à 10">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function(n){
    return '<button type="button" class="' + (n === r ? 'on' : '') + (n <= 4 ? ' g' : n <= 6 ? ' b' : n <= 8 ? ' a' : ' r') + '" aria-pressed="' + (n === r) + '"' + (ro ? ' disabled' : ' onclick="slSetRpe(\'' + s0.key + '\',' + n + ')"') + '>' + n + '</button>'; }).join('') + '</div>'
    + '<p class="sl-rpel">' + (r ? r + '/10 · ' + SL_RPE[r] : 'Pas encore noté : touche un chiffre') + (p.pain && (p.pain.level || +p.pain) ? ' · ' + (['', 'douleur légère', 'douleur gênante', 'douleur forte'][p.pain.level || +p.pain] || 'douleur') + (p.pain.zone && p.pain.zone !== 'Non précisée' ? ' (' + E(String(p.pain.zone).toLowerCase()) + ')' : '') : '') + '</p>'
    + (p.journal || p.note ? '<p class="sl-jr">« ' + E(String(p.journal || p.note).slice(0, 280)) + ' »</p>' : '');
  if(b) h += '<details class="sl-more"><summary>Ce qui était prévu</summary>' + _slGarminHtml(b) + _slInfoHtml(D) + '</details>';
  else if(s0.detail) h += '<details class="sl-more"><summary>Ce qui était prévu</summary><p class="sl-jr" style="font-style:normal;">' + E(s0.detail) + '</p></details>';
  const menu = [];
  if(typeof coachAI === 'function' && coachAI() && typeof openPlanChat === 'function' && !ro) menu.push('<button type="button" onclick="document.getElementById(\'sl-ov\').remove();openPlanChat(' + E(JSON.stringify('Ma séance du ' + s0.date + ' : ' + s0.title + '. ')) + ')">💬 En parler au Coach</button>');
  if(typeof vmaIsTest === 'function' && vmaIsTest(s0) && typeof openVmaResult === 'function') menu.push('<button type="button" onclick="document.getElementById(\'sl-ov\').remove();openVmaResult(\'' + s0.key + '\')">🎯 Résultat du test VMA</button>');
  const bt = [];
  if(!ro){
    bt.push('<button type="button" class="pri" onclick="slRpeScroll()">😊 Ressenti</button>');
    if(typeof openPerfEditExtraModal === 'function') bt.push('<button type="button" onclick="document.getElementById(\'sl-ov\').remove();openPerfEditExtraModal(' + s0.w + ',' + s0.ei + ')">✏️ Corriger</button>');
  }
  if(typeof openSessionShare === 'function') bt.push('<button type="button" onclick="openSessionShare(\'' + s0.key + '\')">📸 Partager</button>');
  if(menu.length) bt.push('<button type="button" class="sl-mb" aria-label="Plus d\'actions" aria-expanded="false" onclick="slMenuToggle(this)">⋯</button>');
  const foot = bt.length ? '<div class="sl-dock">' + (menu.length ? '<div class="sl-menu" hidden>' + menu.join('') + '</div>' : '') + '<div class="sl-dockb">' + bt.join('') + '</div></div>' : '';
  return { h: h, foot: foot, sub: '✓ Faite' + (S && S.date ? ' · ' + new Date(S.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }) : '') };
}
function slRpeScroll(){ const r = document.querySelector('#sl-ov .sl-rpe'); if(r && r.scrollIntoView) try { r.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch(e) {} }
function slSetRpe(key, n){
  let p = {}; try { p = JSON.parse(state[key + '_perf'] || '{}') || {}; } catch(e) {}
  p.rpe = n; state[key + '_perf'] = JSON.stringify(p); save();
  if(typeof sessionChanged === 'function') sessionChanged();
  openSessionDetail(key, 'feel');
}
// version en une ligne : celle en cours, toucher = voir l'autre ; conseil en une ligne
function _slVerHtml(s0, C){
  const pro = C.cur === 'pro', o = pro ? C.classic : C.pro;
  return '<button type="button" class="sl-ver' + (pro ? ' pro' : '') + '" onclick="openSessionDetail(\'' + s0.key + '\',\'alt\')"><em>' + (pro ? '✦ Version pro' : 'Version classique') + '</em><span>Voir la ' + (pro ? 'classique' : 'pro') + ' : ' + _slEsc(o.t) + '</span><i aria-hidden="true">⇄</i></button>'
    + _slAdvHtml(s0, C, false, true);
}
// séances de la même semaine, dans l'ordre des jours (glisser à gauche / à droite dans la fiche)
function _slWeekSess(s0){
  return prSessions(state).filter(function(x){ return x.w === s0.w && x.type !== 'rest' && !x.skip; })
    .sort(function(a, b){ return String(a.date || '').localeCompare(String(b.date || '')) || a.ei - b.ei; });
}
function _slNavHtml(s0){
  const W = _slWeekSess(s0), i = W.findIndex(function(x){ return x.key === s0.key; }); if(i < 0 || W.length < 2) return '';
  const lab = function(x){ return x.date ? new Date(x.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') : ''; };
  const btn = function(x, d){ return x ? '<button type="button" onclick="openSessionDetail(\'' + x.key + '\',null,\'' + d + '\')" aria-label="Séance ' + (d === 'l' ? 'précédente' : 'suivante') + '">' + (d === 'l' ? '‹ ' + lab(x) : lab(x) + ' ›') + '</button>' : '<span></span>'; };
  return '<div class="sl-nav">' + btn(W[i - 1], 'l') + '<small>Séance ' + (i + 1) + ' sur ' + W.length + ' de la semaine</small>' + btn(W[i + 1], 'r') + '</div>';
}
// gestes : glisser à gauche / à droite = séance d'à côté, vers le bas (en haut de la fiche) = fermer
function _slSwipeOn(ov, s0){
  if(!ov) return;
  const box = ov.querySelector('.ros-box'), body = ov.querySelector('.ros-body'); let x0 = null, y0 = 0, dx = 0, dy = 0, ax = null;
  ov.addEventListener('touchstart', function(e){ const t = e.touches && e.touches[0]; if(!t || t.clientX < 30){ x0 = null; return; } x0 = t.clientX; y0 = t.clientY; dx = dy = 0; ax = null; }, { passive: true });
  ov.addEventListener('touchmove', function(e){
    const t = e.touches && e.touches[0]; if(x0 == null || !t) return; dx = t.clientX - x0; dy = t.clientY - y0;
    if(ax == null && Math.abs(dx) + Math.abs(dy) > 12){ ax = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : dy > 0 && body && body.scrollTop <= 0 ? 'y' : 'n'; if(e.target && e.target.closest && e.target.closest('input,select,.sl-days')) ax = 'n'; }
    if(box && ax === 'x') box.style.transform = 'translateX(' + Math.round(dx * .35) + 'px)';
    else if(box && ax === 'y') box.style.transform = 'translateY(' + Math.round(Math.max(0, dy) * .6) + 'px)';
  }, { passive: true });
  ov.addEventListener('touchend', function(){
    if(x0 == null) return; x0 = null; if(box) box.style.transform = '';
    if(ax === 'y' && dy > 110){ ov.remove(); return; }
    if(ax !== 'x' || Math.abs(dx) < 70) return;
    const W = _slWeekSess(s0), i = W.findIndex(function(x){ return x.key === s0.key; }), n = W[i + (dx < 0 ? 1 : -1)];
    if(n) openSessionDetail(n.key, null, dx < 0 ? 'r' : 'l');
  }, { passive: true });
}
function slMenuToggle(b){ const m = document.querySelector('#sl-ov .sl-menu'); if(!m) return; m.hidden = !m.hidden; if(b) b.setAttribute('aria-expanded', String(!m.hidden)); }
function slAdjToggle(){ const a = document.querySelector('#sl-ov .sl-adj'); if(!a) return; a.open = !a.open; if(a.open && a.scrollIntoView) try { a.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch(e) {} }
function slUndoNow(key){ const adj = document.querySelector('#sl-ov .sl-adj[open]'); _slUndo = null; slSwapUndo(key); if(adj) openSessionDetail(key, 'adj'); }
// « Ajuster » dans la fiche : distance (seul le retour au calme bouge), jour de la semaine, heure, chaussures
function _slTimeOf(s){ let sc = {}; try { sc = JSON.parse(state[s.key + '_sched'] || '{}') || {}; } catch(e) {} return sc.time || (s.x && s.x.sched_time) || ''; }
function _slAdjHtml(s0, open){
  const KM = s0.type !== 'race' ? slKmModel(s0) : null, today = prTodayIso();
  let h = '<details class="sl-adj"' + (open ? ' open' : '') + '><summary>⚙️ Ajuster · distance, jour, heure, chaussures</summary>';
  if(KM) h += _slKmStepHtml(s0.kmPlan, KM.min, 'slSetKm(\'' + s0.key + '\',' + (Math.ceil(s0.kmPlan) - 1) + ')', 'slSetKm(\'' + s0.key + '\',' + (Math.floor(s0.kmPlan) + 1) + ')', KM.cool);
  if(s0.date){
    const mon = prIso(prMonday(s0.date)), dn = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    h += '<div class="sl-ar"><span>Jour</span><div class="sl-days">' + dn.map(function(l, i){ const d = prAddDays(mon, i), on = d === s0.date, past = d < today;
      return '<button type="button"' + (on ? ' class="on" aria-pressed="true"' : '') + (past && !on ? ' disabled' : '') + ' onclick="slSetDay(\'' + s0.key + '\',\'' + d + '\')"><small>' + l + '</small>' + (+d.slice(8, 10)) + '</button>'; }).join('') + '</div></div>';
  }
  h += '<div class="sl-ar"><span>Heure</span><input type="time" value="' + _slEsc(_slTimeOf(s0)) + '" onchange="slSetTime(\'' + s0.key + '\',this.value)"></div>';
  if(typeof getShoeOptions === 'function' && typeof getShoes === 'function' && getShoes().length) h += '<div class="sl-ar"><span>Chaussures</span><select onchange="slSetShoe(\'' + s0.key + '\',this.value)">' + getShoeOptions((s0.x && s0.x.shoe) || '') + '</select></div>';
  return h + '</details>';
}
function _slAdjDone(key, msg){
  save(); _slSelCache = null; _slA = null;
  if(typeof rendered !== 'undefined'){ rendered.plan = false; }
  try { if(typeof renderHome === 'function') renderHome(); if(typeof psPlanRender === 'function') psPlanRender(); } catch(e) { diagSilent(e, 'session-lib-ui:_slAdjDone'); }
  if(typeof showToast === 'function') showToast(msg, '✓');
  openSessionDetail(key, 'adj');
}
// jour : la séance passe à un autre jour de sa semaine (annulable, comme un déplacement de MAJ le plan)
function slSetDay(key, date){
  const s = _slFindSession(key); if(!s || s.done || !date || date === s.date) return;
  const r = prApplyChanges([{ key: s.key, w: s.w, date: s.date, field: 'date', title: s.title, type: s.type, kind: 'move', before: s.date, after: date, reason: 'Déplacée à ta demande' }], { kind: 'ask', at: new Date().toISOString() });
  if(!r.n) return;
  _slUndo = { key: key, msg: 'Déplacée au ' + new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long' }), t: Date.now() };
  _slAdjDone(key, _slUndo.msg);
}
function slSetTime(key, t){
  const s = _slFindSession(key); if(!s || s.done || !/^\d\d:\d\d$/.test(String(t))) return;
  let x; try { x = JSON.parse(state[key]); } catch(e) { return; } if(!x) return;
  x.sched_time = t; x._seq = (x._seq || 0) + 1; state[key] = JSON.stringify(x);
  let sc = null; try { sc = JSON.parse(state[key + '_sched'] || 'null'); } catch(e) {}
  if(sc){ sc.time = t; state[key + '_sched'] = JSON.stringify(sc); }
  _slAdjDone(key, 'Heure : ' + t.replace(/^0/, ''));
}
function slSetShoe(key, name){
  const s = _slFindSession(key); if(!s || s.done) return;
  let x; try { x = JSON.parse(state[key]); } catch(e) { return; } if(!x) return;
  x.shoe = name || null; x._seq = (x._seq || 0) + 1; state[key] = JSON.stringify(x);
  _slAdjDone(key, name ? 'Chaussures : ' + name : 'Sans chaussures choisies');
}
// étapes d'une séance en quelques lignes (carte du jour du Plan en piste) : « Échauffement 20 min · 5'49–6'14/km »
function slStepsMini(b){
  const L = _slGStepLines(b);
  return '<ol class="sl-gmini">' + L.map(function(l){
    if(l.rep) return '<li class="rep">⟳ ' + l.rep + ' ×</li>';
    return '<li' + (l.depth ? ' class="in"' : '') + '><b>' + _slEsc(l.lbl) + (l.q ? ' ' + _slEsc(l.q) : '') + '</b>' + (l.pace ? '<span>' + _slEsc(l.pace) + '</span>' : l.eff ? '<span>' + _slEsc(l.eff) + '</span>' : '') + '</li>';
  }).join('') + '</ol>';
}
function slStepsFill(root){
  root = root || document; _slCss();
  (root.querySelectorAll ? root.querySelectorAll('.ps-gs[data-k]') : []).forEach(function(el){
    const s = _slFindSession(el.getAttribute('data-k')); if(!s) return;
    let D = null; try { D = slDetail(s, state); } catch(e) { diagSilent(e, 'session-lib-ui:slStepsFill'); }
    if(D && D.b && D.b.steps && D.b.steps.length) el.innerHTML = slStepsMini(D.b);
  });
}

// changer la séance du créneau pour une autre de la bibliothèque (annulable)
function slSwap(key, id, r, km){
  const s = _slFindSession(key); if(!s || s.done) return;
  const lib = s.x && s.x.lib, ctx = slCtx(state, lib ? { v: lib.v, ef: lib.ef, cat: lib.cat } : {}); if(!ctx) return;
  const T = SL_BY_ID[id]; if(!T) return;
  slLearn(id);
  const b = r != null ? slBuild(id, r, ctx, s.kmPlan) : slFit(id, lib && lib.r != null ? Math.min(lib.r, T.prog.length - 1) : 0, ctx, s.kmPlan); if(!b) return;
  const bf = km ? slAdjustCool(b, km) : b, A = slAsSession(bf); A.lib.at = prTodayIso(); if(km && bf !== b) A.lib.fit = 1;
  prApplyChanges([{ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, kind: 'lib', sub: 'swap', src: 'calcul', before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: A, short: 'Séance changée : ' + T.n }], { kind: 'lib', at: new Date().toISOString() });
  save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; }
  try { if(typeof renderHome === 'function') renderHome(); } catch(e) { diagSilent(e, 'session-lib-ui:slSwap'); }
  if(typeof showToast === 'function') showToast('Séance changée : ' + T.n, '✦');
  _slUndo = { key: key, msg: 'Séance changée : ' + T.n, t: Date.now() };
  ['sl-pv', 'sl-pick', 'sl-cmpo'].forEach(function(i){ const e = document.getElementById(i); if(e) e.remove(); });
  openSessionDetail(key);
}

// choisir la version d'une séance (classique ou pro) : un changement annulable, et le choix est retenu (le moteur ne la repasse pas en pro de lui-même)
function _slPickSet(keys, mode){
  const P = state._lib_pick && state._lib_pick.prep === slOfferKey(state) ? state._lib_pick : { prep: slOfferKey(state), k: {} };
  const k = Object.assign({}, P.k || {}); keys.forEach(function(x){ k[x] = mode; });
  state._lib_pick = { prep: P.prep, k: k };
}
function _slRefuse(type){ const R = Object.assign({}, state._lib_refuse || {}); R[type] = (R[type] || 0) + 1; state._lib_refuse = R; }
// « Non merci » sur un conseil : la séance reste classique, le moteur ne la repropose plus, et conseille moins ce type de séance
function slAdviceNo(key){
  const s = _slFindSession(key); if(!s) return;
  _slRefuse(s.type); _slPickSet([key], 'classic'); _slAfterPick();
  if(typeof showToast === 'function') showToast('C\'est noté : tu gardes la classique', '✓');
  openSessionDetail(key);
}
function slAutoSet(on){ state._lib_auto = !!on; save(); openLibPreview(); }
function _slAfterPick(){
  _slSelCache = null; _slA = null; save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; }
  try { if(typeof renderHome === 'function') renderHome(); } catch(e) { diagSilent(e, 'session-lib-ui:_slAfterPick'); }
}
function slPick(key, mode, from){
  const s = _slFindSession(key); if(!s) return;
  const C = _slChoiceOf(s), ch = slPickChange(state, s, C, mode);
  if(!ch){ if(typeof showToast === 'function') showToast(C && C.cur === mode ? 'C\'est déjà ta séance' : 'Pas d\'autre version pour cette séance', 'ℹ️'); return; }
  const r = prApplyChanges([ch], { kind: 'pick', at: new Date().toISOString() });
  if(!r.n){ if(typeof showToast === 'function') showToast('Séance déjà faite ou modifiée : rien changé', 'ℹ️'); return; }
  if(mode === 'classic' && C && C.adv && C.adv.rec === 'pro') _slRefuse(s.type);           // conseil refusé : retenu pour ce type de séance
  _slPickSet([key], mode); _slAfterPick();
  if(typeof showToast === 'function') showToast(mode === 'pro' ? 'Version pro : ' + ch.after.t : 'Version classique : ' + ch.after.t, mode === 'pro' ? '✦' : '✓');
  _slUndo = { key: key, msg: (mode === 'pro' ? 'Version pro : ' : 'Version classique : ') + ch.after.t, t: Date.now() };
  if(from === 'list') openLibPreview(); else openSessionDetail(key);
}
// toutes les séances à venir dans une version (liste « Tes séances : classique ou pro »)
function slPickAll(mode){
  if(mode === 'pro'){ slLibOn(); openLibPreview(); return; }
  const S = prSessions(state).filter(function(s){ return slChoosable(s) && s.x && s.x.lib; }), sel = [];
  S.forEach(function(s){ const ch = slPickChange(state, s, slChoice(state, s, null), 'classic'); if(ch) sel.push(ch); });
  const r = sel.length ? prApplyChanges(sel, { kind: 'pick', at: new Date().toISOString() }) : { n: 0 };
  _slPickSet(sel.map(function(c){ return c.key; }), 'classic');
  state._lib_on = null; state._lib_offer = { key: slOfferKey(state), answer: 'no', at: new Date().toISOString() };
  _slAfterPick();
  if(typeof showToast === 'function') showToast(r.n ? r.n + ' séance' + (r.n > 1 ? 's' : '') + ' en version classique' : 'Tes séances sont déjà classiques', '✓');
  openLibPreview();
}

// ─── Ton profil de coureur ───────────────────────────────────────────────────
function openRunnerProfile(){
  const a = typeof prAnalyze === 'function' ? prAnalyze() : null; if(!a) return;
  const P = a.profile || slProfile(state, a), today = a.opt.today;
  const FOC = { vitesse: 'Vitesse : séances courtes et rapides, côtes, lignes droites', specifique: 'Endurance à allure course : blocs longs, alternances, finales rapides', aerobie: 'Base aérobie : volume facile, seuil, sorties longues progressives' };
  let h = '';
  if(P.focus.length) h += '<div class="lvp-card"><p class="lvp-h">Ce qu\'on travaille en priorité</p>' + P.focus.map(function(k, i){ return '<p class="sl-p"><b>' + (i + 1) + '.</b> ' + _slEsc(FOC[k] || k) + '</p>'; }).join('') + '<p class="lvp-n">Le moteur de séances s\'en sert pour choisir tes séances clés.</p></div>';
  else h += '<div class="lvp-card"><p class="sl-p">Pas de point faible net : le plan suit la progression classique de ta préparation.</p></div>';
  h += '<p class="sl-sec">Tes forces et tes points faibles</p>' + (P.items.length ? P.items.map(function(x){ return '<div class="sl-pf"><em class="' + x.tone + '">' + (x.tone === 'weak' ? 'À travailler' : x.tone === 'strong' ? 'Force' : 'Équilibré') + '</em><span><b style="font-size:13.5px;">' + _slEsc(x.t) + '</b><br><span style="font-size:12.5px;color:#475569;">' + _slEsc(x.v) + '</span></span></div>'; }).join('')
    : '<p class="sl-p">Pas encore assez de courses et de séances notées pour te décrire. Chaque séance validée avec ton ressenti affine ce profil.</p>');
  const R = P.resp || {}, ks = Object.keys(R).filter(function(k){ return SL_STIM[k]; });
  if(ks.length) h += '<p class="sl-sec">Ta réponse aux séances</p>' + ks.map(function(k){ const r = R[k]; return '<div class="sl-pf"><em class="' + (r.hard / r.n >= 0.5 ? 'weak' : r.easy / r.n >= 0.6 ? 'strong' : 'ok') + '">' + SL_STIM_IC[k] + '</em><span style="font-size:13px;"><b>' + SL_STIM[k] + '</b> · ' + r.n + ' séance' + (r.n > 1 ? 's' : '') + ' · ' + r.easy + ' facile' + (r.easy > 1 ? 's' : '') + ', ' + r.hard + ' dure' + (r.hard > 1 ? 's' : '') + '</span></div>'; }).join('');
  const pf = slPrefs(state);
  h += '<p class="sl-sec">Tes conditions</p><div class="sl-tog"><span>⛰️ Une côte près de chez moi</span><button type="button" onclick="slSetPref(\'hills\',' + (!pf.hills) + ')">' + (pf.hills ? 'Oui' : 'Non') + '</button></div>';
  h += '<div class="sl-acts"><button type="button" onclick="openLibCatalog()">📚 La bibliothèque</button><button type="button" class="pri" onclick="openLibPreview()">Classique ou pro</button></div>';
  _slSheet('sl-prof', 'Plan', 'Ton profil de coureur', 'Forces, faiblesses et ce que le plan travaille en priorité', h);
}
function slSetPref(k, v){ state._lib_prefs = Object.assign({}, state._lib_prefs || {}, { [k]: v }); save(); openRunnerProfile(); }

// ─── Choisir une autre séance (demandé) : tout le catalogue rangé par thème, à tes allures et pour ce créneau ;
// rien ne change tant qu'on ne touche pas une séance ; le choix remplace la séance (annulable) et revient au plan d'un toucher
const SL_PICK_TH = [['seuil', '🔥', 'Seuil et tempo'], ['vo2', '⚡', 'VMA'], ['specifique', '🎯', 'Allure course'], ['mixte', '🎛️', 'Fartlek'],
  ['vitesse', '💨', 'Vitesse'], ['force', '⛰️', 'Côtes'], ['long', '🛣️', 'Sorties longues'], ['ef', '🌿', 'Footings']];
function slPickTheme(L){ return L.type === 'long' ? 'long' : L.type === 'ef' ? 'ef' : L.stim; }
function slPickList(th){ return SL_LIB.filter(function(L){ return L.stim !== 'test' && slPickTheme(L) === th; }); }
function slPickDefault(s){
  const lib = s.x && s.x.lib;
  if(lib && SL_BY_ID[lib.id]) return slPickTheme(SL_BY_ID[lib.id]);
  return s.type === 'long' ? 'long' : s.type === 'ef' ? 'ef' : s.type === 'frac' ? 'vo2' : /allure (marathon|semi|course)|as21|as42/i.test(s.title + ' ' + s.detail) ? 'specifique' : 'seuil';
}
// contexte du créneau pour les repères du catalogue : séance dure la veille, sortie longue le lendemain, semaine allégée / affûtage, phase
function _slDay(d, n){ const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return prIso(x); }
function slPickCtx(st, s, today){
  st = st || state; today = today || prTodayIso();
  const S = prSessions(st), d = s.date || today, hard = function(x){ return !x.skip && (x.type === 'tempo' || x.type === 'frac' || x.type === 'race'); };
  let M = {}; try { M = JSON.parse(st['meta_w' + s.w] || '{}') || {}; } catch(e) {}
  let ph = null; try { const R = typeof prepRace === 'function' && st === state ? prepRace() : {}; const P = slPhases(st, today, (typeof predRaceCat === 'function' && predRaceCat(R)) || 'Semi-marathon'); ph = P[s.w] ? P[s.w].phase : null; } catch(e) { diagSilent(e, 'session-lib-ui:slPickCtx'); }
  return { prevHard: S.some(function(x){ return x.key !== s.key && x.date === _slDay(d, -1) && hard(x); }),
    nextLong: S.some(function(x){ return x.key !== s.key && !x.skip && (x.type === 'long' || x.type === 'race') && x.date === _slDay(d, 1); }),
    recov: !!M.isRecov, taper: !!M.isTaper, phase: ph };
}
// repère d'une séance du catalogue pour ce créneau : {k: 'ok' | 'hard' | '', t}
function slPickHint(L, C, b){
  if(!L || !C) return { k: '', t: '' };
  if(L.type === 'ef') return C.prevHard && L.stim === 'recup' ? { k: 'ok', t: 'Idéale après la séance dure de la veille' } : { k: '', t: '' };
  // sortie longue le lendemain d'une séance de qualité : l'enchaînement classique du marathon, si elle reste facile
  if(L.type === 'long' && C.prevHard) return b && b.workMin > 0 ? { k: 'hard', t: 'Séance dure la veille : garde-la facile' } : { k: 'ok', t: 'Facile : bien placée après ta séance de qualité' };
  if(C.prevHard) return { k: 'hard', t: 'Séance dure la veille' };
  if(L.type !== 'long' && C.nextLong) return { k: 'hard', t: 'Sortie longue le lendemain' };
  if(C.taper && (L.ph || []).indexOf('taper') < 0) return { k: 'hard', t: 'Trop dure en affûtage' };
  if(C.recov && L.type !== 'long' && (L.lvl || 1) > 1) return { k: 'hard', t: 'Semaine allégée' };
  if(C.recov && L.type === 'long') return { k: 'hard', t: 'Semaine allégée' };
  if(C.phase && (L.ph || []).indexOf(C.phase) >= 0 && (L.type === 'long' || (SL_PLAN[C.phase] || []).indexOf(L.stim) >= 0)) return { k: 'ok', t: 'Conseillée maintenant · ' + SL_PHASE[C.phase].toLowerCase() };
  return { k: '', t: '' };
}
// ce que tu as déjà fait de chaque séance du catalogue (toutes prépas) : {id: [{date, label}]} du plus récent au plus ancien
function slPickHist(st, today){
  st = st || state; today = today || prTodayIso();
  let D = []; try { D = typeof prAllDone === 'function' && st === state ? prAllDone(today) : prSessions(st); } catch(e) { D = prSessions(st); }
  const H = {};
  D.forEach(function(x){ const l = x.done && x.x && x.x.lib; if(!l || !SL_BY_ID[l.id]) return;
    let lab = ''; try { const c = slCheck(x, st); lab = c ? c.label : ''; } catch(e) { diagSilent(e, 'session-lib-ui:slPickHist'); }
    (H[l.id] = H[l.id] || []).push({ date: x.date, label: lab }); });
  Object.keys(H).forEach(function(k){ H[k].sort(function(a, b){ return b.date.localeCompare(a.date); }); });
  return H;
}
function _slHistLine(h){
  if(!h || !h.length) return '';
  const d = new Date(h[0].date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return 'Faite ' + (h.length > 1 ? h.length + ' fois · dernière le ' : 'le ') + d + (h[0].label ? ' · ' + h[0].label : '');
}
// séances créées par toi : allures de ta VMA (ou de ton niveau), consigne lisible par la validation (« N × 1000 m », « N × 8 min »)
const SL_MY_Z = { T: ['Seuil', ' (seuil)'], Tc: ['Tempo', ' (tempo)'], I: ['VMA', ' (VMA)'], R: ['Vitesse', ' (vitesse)'], K10: ['Rythme 10 km', ' (rythme 10 km)'], H: ['Rythme semi', ' (ton rythme du semi)'], M: ['Allure marathon', ' (allure marathon)'] };
const SL_MY_REC = [30, 45, 60, 75, 90, 120, 150, 180, 240];
function _slSecTxt(sec){ sec = +sec || 0; return sec < 60 ? sec + ' s' : sec % 60 ? Math.floor(sec / 60) + "'" + String(sec % 60).padStart(2, '0') : sec / 60 + ' min'; }
function slMySession(m, ctx){
  if(!m || !ctx || !SL_MY_Z[m.z]) return null;
  const P = ctx.P[m.z]; if(!P) return null;
  const n = Math.max(1, Math.min(30, m.n | 0)), v = +m.v || 0, mid = (P[0] + P[1]) / 2, E = ctx.P.E ? (ctx.P.E[0] + ctx.P.E[1]) / 2 : 330, trot = ctx.P.trot || E + 20;
  if(!v) return null;
  const q = m.u === 'min' ? v + ' min' : v >= 1000 && v % 1000 === 0 && v > 1000 ? v / 1000 + ' km' : v + ' m';
  const workS = m.u === 'min' ? n * v * 60 : n * v / 1000 * mid, workKm = m.u === 'min' ? workS / mid : n * v / 1000;
  const recS = (n - 1) * (+m.r || 0), recKm = recS / trot, w = Math.max(3, +m.w || 0), c = +m.c || 0;   // échauffement : 3 km au moins (demandé)
  const km = Math.round((w + c + workKm + recKm) * 2) / 2, min = Math.round(((w + c) * E + workS + recS) / 60);
  const pace = prPace(P[0]) + ' — ' + prPace(P[1]) + ' /km';
  const d = (w ? w + ' km EF · ' : '') + n + ' × ' + q + ' à ' + pace + SL_MY_Z[m.z][1] + (n > 1 && m.r ? ' · récup ' + _slSecTxt(m.r) + ' trot' : '') + (c ? ' · ' + c + ' km EF' : '');
  return { base: w + workKm + recKm, cool: c, t: String(m.name || '').trim() || SL_MY_Z[m.z][0] + (n > 1 ? ' ' + n + ' × ' + q : ' ' + q + ' continu'), d: d, km: km, min: min, workMin: Math.round(workS / 60), type: m.z === 'I' || m.z === 'R' ? 'frac' : 'tempo' };
}
// ─── Distance ajustée (demandé) : l'échauffement et le cœur de la séance ne bougent jamais, seul le retour au calme s'adapte ───
// séance classique / créée : retour au calme = km voulus − (échauffement + cœur), au demi-km, jamais négatif
function slMyFit(m, ctx, km){
  const x = m && slMySession(Object.assign({}, m, { c: 0 }), ctx); if(!x || !km) return m;
  return Object.assign({}, m, { c: Math.max(0, Math.round((km - x.base) * 2) / 2) });
}
// séance de la bibliothèque : le retour au calme devient une distance (km voulus − le reste, aux 100 m : la distance choisie est atteinte) ; footing / longue = construits aux km voulus
function slAdjustCool(b, km){
  if(!b || !km) return b;
  if(b.type === 'ef' || b.type === 'long') return b.id ? slBuild(b.id, b.r, b.ctx, km) || b : b;
  const i = b.steps.map(function(x){ return x.k; }).lastIndexOf('cool'); if(i < 0) return b;
  let d0 = 0; b.steps.forEach(function(x, j){ if(j !== i) d0 += slMeasure(x, b.ctx).d; });
  const cd = Math.max(0, Math.round((km * 1000 - d0) / 100) * 100);
  const steps = b.steps.slice(0, i).concat(cd ? [{ k: 'cool', n: 'Retour au calme', d: cd, p: 'E' }] : []).concat(b.steps.slice(i + 1));
  let d = 0, sec = 0; steps.forEach(function(x){ const m = slMeasure(x, b.ctx); d += m.d; sec += m.s; });
  const out = Object.assign({}, b, { steps: steps, km: Math.round(d / 100) / 10, min: Math.round(sec / 60) });
  out.text = String(b.text || '').replace(/ · retour au calme \d+ min/, cd ? ' · retour au calme ' + String(cd / 1000).replace('.', ',') + ' km' : '');
  return out;
}
// consigne classique « 3 km EF · … · 2 km EF » : seul le dernier « N km EF » (retour au calme) change ; null si la consigne ne s'y prête pas
function slRetuneDetail(det, km0, km){
  const re = /(\d+(?:[,.]\d+)?)\s*km\s+EF/g, all = []; let m; det = String(det || '');
  while((m = re.exec(det))) all.push(m);
  if(all.length < 2) return null;
  const last = all[all.length - 1], c0 = parseFloat(last[1].replace(',', '.')), c = Math.max(0, Math.round((c0 + (km - km0)) * 2) / 2);
  const tail = det.slice(last.index + last[0].length);
  if(!c) return det.slice(0, last.index).replace(/\s*·\s*$/, '') + tail;
  return det.slice(0, last.index) + String(c).replace('.', ',') + ' km EF' + tail;
}
// ce qu'on peut ajuster sur une séance du plan : {kind, cool (km), min (km au plus court)} ou null
function slKmModel(s, st){
  st = st || state; if(!s || s.done || s.type === 'race') return null;
  if(s.x && s.x.lib && SL_BY_ID[s.x.lib.id]){
    let b = slOfSession(s, st); if(!b) return null;
    if(s.x.lib.fit) b = slAdjustCool(b, s.kmPlan);
    if(b.type === 'ef' || b.type === 'long') return { kind: 'easy', cool: null, min: 2 };
    const c = b.steps.filter(function(x){ return x.k === 'cool'; })[0]; if(!c && !s.x.lib.fit) return null;
    const cd = c ? slMeasure(c, b.ctx).d / 1000 : 0;
    return { kind: 'lib', cool: Math.round(cd * 10) / 10, min: Math.ceil(b.km - cd) };
  }
  if(s.type === 'ef' || s.type === 'long') return { kind: 'easy', cool: null, min: 2 };
  const det = s.detail || '', all = det.match(/(\d+(?:[,.]\d+)?)\s*km\s+EF/g) || [];
  if(all.length < 2) return null;
  const c = parseFloat(all[all.length - 1].replace(',', '.'));
  return { kind: 'classic', cool: c, min: Math.ceil(s.kmPlan - c) };
}
// change la distance d'une séance du plan (annulable) : seul le retour au calme bouge
function slSetKm(key, km){
  const s = _slFindSession(key); if(!s || s.done) return;
  const M = slKmModel(s); if(!M) return;
  km = Math.max(M.min, Math.min(60, Math.round(km * 2) / 2)); if(km === s.kmPlan) return;
  const before = { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, ch = { key: s.key, w: s.w, date: s.date, title: s.title, type: s.type, kind: 'rewrite', before: before, reason: 'Distance ajustée : ' + String(km).replace('.', ',') + ' km' };
  if(M.kind === 'lib'){
    const b = slAdjustCool(slOfSession(s, state), km); if(!b) return;
    Object.assign(ch, { field: 'session', after: { t: s.title, d: b.text, km: b.km, type: s.type, lib: Object.assign({}, s.x.lib, { fit: 1 }) } });
  } else if(M.kind === 'classic'){
    const d = slRetuneDetail(s.detail, s.kmPlan, km); if(d == null) return;
    Object.assign(ch, { field: 'session', after: { t: s.title, d: d, km: km, type: s.type } });
  } else Object.assign(ch, { field: 'km', after: km });
  if(!prApplyChanges([ch], { kind: 'ask', at: new Date().toISOString() }).n) return;
  _slUndo = { key: key, msg: 'Distance : ' + String(km).replace('.', ',') + ' km', t: Date.now() };
  _slAdjDone(key, _slUndo.msg);
}
function _slKmStepHtml(km, min, minus, plus, cool, extra){
  return '<div class="sl-kmst"><span>Distance</span><button type="button" aria-label="Un km de moins"' + (km <= min ? ' disabled' : '') + ' onclick="' + minus + '">−</button><b>' + String(km).replace('.', ',') + ' km</b><button type="button" aria-label="Un km de plus" onclick="' + plus + '">+</button>'
    + (cool != null ? '<small>Retour au calme ' + String(cool).replace('.', ',') + ' km</small>' : '') + (extra || '') + '</div>';
}

function _slMine(){ return Array.isArray(state._my_sess) ? state._my_sess.filter(function(m){ return m && m.id; }) : []; }
function _slFav(){ return state._lib_fav && typeof state._lib_fav === 'object' ? state._lib_fav : {}; }
function _slNorm(t){ return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d)[\s\u202f\u00a0]+(?=\d{3})/g, '$1'); }
function slPickMatch(q, txt){ const w = _slNorm(q).split(/\s+/).filter(Boolean), t = _slNorm(txt); return w.every(function(x){ return t.indexOf(x) >= 0; }); }

// ─── Choisir une autre séance (demandé) : tout le catalogue rangé par thème, à tes allures et pour ce créneau ;
// repères « conseillée / trop dure ce jour-là », recherche, filtre de durée, favoris, tes séances, ce que tu en as déjà fait ;
// toucher = aperçu, rien ne change avant « Prendre cette séance » (annulable) ; « Revenir à la séance du plan » d'un toucher
// séances classiques du plan, en variantes (demandé : « 2 × 8 min », « 3 × 10 min »…) : séances simples « N × Q » à tes allures,
// reconnues par la validation (blocs) et par les échelles du plan ; personnalisables (blocs, durée, récupération)
const SL_PRESETS = {
  seuil: [{ z: 'T', lbl: 'Seuil en minutes', ph: ['base', 'dev', 'spec'], v: [[2, 8, 'min', 120], [2, 10, 'min', 120], [3, 8, 'min', 120], [3, 10, 'min', 120], [2, 12, 'min', 150], [4, 8, 'min', 90], [3, 12, 'min', 150], [2, 15, 'min', 180], [4, 10, 'min', 120], [1, 20, 'min', 0], [1, 25, 'min', 0]] },
    { z: 'Tc', lbl: 'Tempo en minutes', ph: ['base', 'dev', 'spec'], v: [[2, 12, 'min', 120], [3, 10, 'min', 90], [2, 15, 'min', 120], [3, 12, 'min', 120], [1, 30, 'min', 0]] }],
  vo2: [{ z: 'I', lbl: 'VMA en mètres', ph: ['dev', 'spec'], v: [[10, 400, 'm', 75], [8, 500, 'm', 90], [6, 800, 'm', 120], [5, 1000, 'm', 120], [6, 1000, 'm', 120], [4, 1200, 'm', 150], [3, 1600, 'm', 180]] }],
  specifique: [{ z: 'M', lbl: 'Allure marathon', ph: ['spec', 'dev'], v: [[3, 3000, 'm', 180], [2, 4000, 'm', 240], [2, 5000, 'm', 240], [3, 4000, 'm', 240], [2, 6000, 'm', 240]] },
    { z: 'H', lbl: 'Rythme semi', ph: ['spec', 'dev'], v: [[3, 2000, 'm', 120], [4, 2000, 'm', 120], [3, 3000, 'm', 150], [2, 5000, 'm', 180]] },
    { z: 'K10', lbl: 'Rythme 10 km', ph: ['dev', 'spec'], v: [[6, 1000, 'm', 75], [5, 1000, 'm', 90], [3, 2000, 'm', 120]] }],
  vitesse: [{ z: 'R', lbl: 'Vitesse', ph: ['base', 'dev'], v: [[10, 200, 'm', 60], [12, 200, 'm', 60], [8, 300, 'm', 90]] }]
};
const SL_PRE_STIM = { T: 'seuil', Tc: 'seuil', I: 'vo2', M: 'specifique', H: 'specifique', K10: 'specifique', R: 'vitesse' };
function slPreSpec(spec){ const p = String(spec || '').split('|'); return SL_MY_Z[p[0]] ? { z: p[0], n: +p[1], v: +p[2], u: p[3] === 'm' ? 'm' : 'min', r: +p[4] || 0, w: 3, c: 2 } : null; }
function _slPreKey(z, v){ return [z, v[0], v[1], v[2], v[3]].join('|'); }
// nature d'une séance (pour lire la semaine) et du créneau
function _slStimOfSess(x){
  const l = x.x && x.x.lib; if(l && SL_BY_ID[l.id]) return SL_BY_ID[l.id].stim;
  const t = (x.title + ' ' + x.detail).toLowerCase();
  if(/allure (marathon|semi|course)|rythme (du )?semi|rythme 10|as21|as42/.test(t)) return 'specifique';
  if(x.type === 'tempo') return 'seuil';
  if(x.type === 'frac') return /\b(200|300) ?m\b|vitesse/.test(t) ? 'vitesse' : /côte|cote/.test(t) ? 'force' : 'vo2';
  return x.type === 'long' ? 'long' : 'endurance';
}
function slSlotKind(s){ const l = s.x && s.x.lib, L = l && SL_BY_ID[l.id], t = L ? L.type : s.type; return t === 'long' ? 'long' : t === 'ef' ? 'ef' : 'q'; }
// les séances recommandées pour ce créneau, tout pris en compte : forme du jour, semaine (ce qui est déjà prévu ou fait),
// phase de la prépa, veille / lendemain, semaine allégée / affûtage, ton profil, ce que le plan choisirait, ce que tu as fait
// récemment, temps dispo → [{kind 'lib' | 'pre', id, r | spec, b | x, score, why[], plan}] (6 au plus ; par effet recherché, une de la bibliothèque et une classique)
function slRecommend(st, s, o){
  st = st || state; o = o || {};
  const today = o.today || prTodayIso(), ctx = o.ctx || slCtx(st, {}); if(!ctx || !s) return [];
  const C = o.C || slPickCtx(st, s, today), H = o.H || {}, slot = slSlotKind(s), ph = C.phase, focus = o.focus || [];
  const near = s.date ? prDays(today, s.date) <= 1 : true, form = near && o.form != null ? o.form : null, low = form != null && form < 45;
  const mon = prIso(prMonday(s.date || today)), week = prSessions(st).filter(function(x){ return x.key !== s.key && !x.skip && x.date && prIso(prMonday(x.date)) === mon && (x.type === 'tempo' || x.type === 'frac'); });
  const wk = []; week.forEach(function(x){ const k = _slStimOfSess(x); if(wk.indexOf(k) < 0) wk.push(k); });
  const pf = slPrefs(st), plan = SL_PLAN[ph] || [], km = s.kmPlan || 10, out = [];
  const score = function(stim, phs, lvl, id){
    let sc = 0; const why = [], intense = ['vo2', 'vitesse', 'force', 'mixte'].indexOf(stim) >= 0;
    if(ph && (phs || []).indexOf(ph) >= 0) sc += 2;
    if(slot === 'q'){
      const pi = plan.indexOf(stim); if(pi >= 0){ sc += 3 - pi; why.push('Au programme de la phase ' + SL_PHASE[ph].toLowerCase()); }
      if(focus[0] && (SL_FOCUS_STIM[focus[0]] || []).indexOf(stim) >= 0){ sc += 2; why.push('Travaille ' + SL_FOCUS_LBL[focus[0]]); }
      if(wk.indexOf(stim) >= 0) sc -= 3; else if(wk.length){ sc += 1; why.push('Complète ta semaine (' + wk.map(function(k){ return (SL_STIM[k] || k).toLowerCase(); }).join(', ') + ' déjà prévu)'); }
      if(C.prevHard || C.nextLong) sc -= intense ? 4 : 1.5;
      if(C.taper && (phs || []).indexOf('taper') < 0) sc -= 3;
      if(C.recov){ sc -= (lvl || 1) > 1 ? 2 : 0; if((lvl || 1) === 1) why.push('Légère : semaine allégée'); }
      if(form != null){ if(low) sc -= intense ? 4 : stim === 'seuil' || stim === 'specifique' ? 2 : 0; else if(form >= 70){ sc += intense ? 1 : 0.5; why.push('Ta forme est bonne (' + form + '/100)'); } }
    }
    const h = id && H[id] && H[id][0]; if(h && prDays(h.date, today) <= 14) sc -= 2;
    if(id && o.pro === id){ sc += 3; why.unshift('Le choix du plan pour ce créneau'); }
    return { sc: sc, why: why };
  };
  // ce que tu choisis, ce que tu écartes, ce qui t'a réussi (state._lib_learn {t: prises, s: recommandées en tête mais pas prises})
  const LR = o.learn || st._lib_learn || {}, learn = function(key, id, R){
    const t = (LR.t || {})[key] || 0, sk = (LR.s || {})[key] || 0, h = id && H[id] && H[id][0];
    R.sc += Math.min(1.5, t * 0.5) - Math.min(1.5, sk * 0.5);
    if(h && h.label === 'Réussie'){ R.sc += 1; R.why.push('Réussie la dernière fois'); } else if(h && h.label === 'À revoir') R.sc -= 1.5;
    if(t >= 2) R.why.push('Tu la choisis souvent');
  };
  const pickR = function(L){
    let best = null; L.prog.forEach(function(_, r){ const b = slBuild(L.id, r, ctx, km); if(!b || (o.dur && b.min > o.dur)) return; if(!best || (b.km <= km * 1.15 && (best.km > km * 1.15 || b.r > best.r))) best = b; });
    if(best && (low || C.recov) && best.r > 0){ const b2 = slBuild(L.id, best.r - 1, ctx, km); if(b2) best = b2; }
    return best;
  };
  SL_LIB.forEach(function(L){
    if(L.stim === 'test' || (L.hill && !pf.hills)) return;
    const kind = L.type === 'long' ? 'long' : L.type === 'ef' ? 'ef' : 'q', tired = low || C.prevHard || C.nextLong;
    if(kind !== slot && !(slot === 'q' && tired && L.stim === 'recup')) return;
    if(slot === 'q' && tired && ['vo2', 'vitesse', 'force', 'mixte'].indexOf(L.stim) >= 0) return;
    if(ph && kind !== 'q' && kind === slot && (L.ph || []).indexOf(ph) < 0) return;                    // footing / longue d'une autre phase (activation d'avant course…) : pas en tête   // jamais en tête un jour où le corps n'est pas frais (restent dans les thèmes, avec l'alerte)
    const b = pickR(L); if(!b) return;
    const R = score(L.stim, L.ph, L.lvl, L.id);
    if(slot === 'long'){ if(C.prevHard){ if(b.workMin > 0) R.sc -= 2; else { R.sc += 1.5; R.why.push('Facile : bien placée après ta séance de qualité'); } } if(low && b.workMin > 0) R.sc -= 2; }
    if(slot === 'ef' || L.stim === 'recup'){
      if(L.stim === 'recup' && (C.prevHard || low || (slot === 'q' && C.nextLong))){ R.sc += low || slot !== 'q' ? 3 : 0; R.why.push(low ? 'Ta forme est basse (' + form + '/100) : récupère' : C.prevHard ? 'Récupère de la séance de la veille' : 'Garde tes jambes pour la sortie longue'); }
      if(/lignes|activation/.test(L.id) && (C.nextLong || C.taper)){ R.sc += 1; R.why.push('Garde des jambes vives sans te fatiguer'); }
      if(slot === 'q') R.sc += 2;
    }
    learn(L.id, L.id, R);
    out.push({ kind: 'lib', id: L.id, r: b.r, b: b, stim: L.stim, score: R.sc, why: R.why, plan: o.pro === L.id, learn: L.id });
  });
  if(slot === 'q') Object.keys(SL_PRESETS).forEach(function(th){ SL_PRESETS[th].forEach(function(P){
    const stim = SL_PRE_STIM[P.z]; if(P.z === 'M' && ctx.cat !== 'Marathon') return; if(P.z === 'H' && ctx.cat === 'Marathon' && ph !== 'spec') return;
    if((stim === 'vo2' || stim === 'vitesse') && (low || C.prevHard || C.nextLong)) return;
    let best = null, bi = -1;
    P.v.forEach(function(v, i){ const x = slMySession(slPreSpec(_slPreKey(P.z, v)), ctx); if(!x || (o.dur && x.min > o.dur)) return; if(!best || (x.km <= km * 1.15 && (best.km > km * 1.15 || x.km > best.km))){ best = x; bi = i; } });
    if(!best) return;
    if((low || C.recov) && bi > 0){ const x = slMySession(slPreSpec(_slPreKey(P.z, P.v[bi - 1])), ctx); if(x){ best = x; bi--; } }
    const R = score(stim, P.ph, 1, null); R.sc -= 0.25;                  // à égalité, la séance de la bibliothèque (plus détaillée) d'abord
    learn('pre_' + P.z, null, R);
    out.push({ kind: 'pre', spec: _slPreKey(P.z, P.v[bi]), x: best, stim: stim, score: R.sc, why: R.why, learn: 'pre_' + P.z });
  }); });
  out.sort(function(a, b){ return b.score - a.score; });
  const per = {}, top = [];
  out.forEach(function(c){ const k = c.stim + c.kind; if(top.length >= 6 || per[k]) return; per[k] = 1; c.why = c.why.slice(0, 3); top.push(c); });   // par effet : une de la bibliothèque, une classique
  return top;
}
function _slFormNow(){ try { if(typeof phFormNow === 'function'){ const f = phFormNow(); if(f && f.score != null) return Math.round(f.score); } if(typeof prFormScore === 'function'){ const f = prFormScore(); if(f && f.score != null) return Math.round(f.score); } } catch(e) { diagSilent(e, 'session-lib-ui:_slFormNow'); } return null; }

let _slPk = null;
function openSessionPicker(key, th){
  const s = _slFindSession(key); if(!s) return;
  if(s.done || s.skip || s.type === 'race'){ if(typeof showToast === 'function') showToast('Séance faite ou course : rien à changer', 'ℹ️'); return; }
  const lib = s.x && s.x.lib, ctx = slCtx(state, lib ? { v: lib.v, ef: lib.ef, cat: lib.cat } : {});
  if(!ctx){ if(typeof showToast === 'function') showToast('Ton niveau n\'est pas encore connu', 'ℹ️'); return; }
  const keep = _slPk && _slPk.key === key ? _slPk : null;
  let focus = [], pro = null; try { const a = _slAnalyze(); focus = (a.profile || slProfile(state, a)).focus || []; const pp = slProOf(state, s, a); pro = pp && pp.after && pp.after.lib ? pp.after.lib.id : null; } catch(e) { diagSilent(e, 'session-lib-ui:openSessionPicker'); }
  _slPk = { key: key, th: th || (keep && keep.th) || 'reco', q: keep ? keep.q : '', dur: keep ? keep.dur : 0, ctx: ctx, C: slPickCtx(state, s), H: slPickHist(state), form: _slFormNow(), focus: focus, pro: pro };
  const day = s.date ? new Date(s.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const C0 = _slPk.C, ctxL = [C0.prevHard ? 'séance dure la veille' : '', C0.nextLong ? 'sortie longue le lendemain' : '', C0.recov ? 'semaine allégée' : '', C0.taper ? 'affûtage' : ''].filter(Boolean);
  let h = '<div class="lvp-card"><p class="sl-p" style="margin:0;"><b>Ta séance :</b> ' + _slEsc(s.title) + ' · ' + String(s.kmPlan).replace('.', ',') + ' km</p>'
    + (ctxL.length ? '<p class="lvp-n" style="margin:4px 0 0;">Ce jour-là : ' + _slEsc(ctxL.join(' · ')) + '</p>' : '')
    + '<p class="lvp-n" style="margin:4px 0 0;">Touche une séance pour la voir. Rien ne change avant « Prendre cette séance ».</p>';
  const Ch = lib && typeof _slChoiceOf === 'function' ? _slChoiceOf(s) : null, ui = slLastSwap(state, key);
  if(Ch && Ch.classic && Ch.classic.t) h += '<div class="sl-acts" style="margin-top:8px;"><button type="button" onclick="slPick(\'' + key + '\',\'classic\')">↩ Revenir à la séance du plan : ' + _slEsc(Ch.classic.t) + '</button></div>';
  else if(ui >= 0) h += '<div class="sl-acts" style="margin-top:8px;"><button type="button" onclick="slSwapUndo(\'' + key + '\')">↩ Revenir à la séance d\'avant</button></div>';
  h += '</div><input id="sl-pk-q" class="sl-pk-q" type="search" placeholder="Rechercher : 30/30, côte, 1000…" value="' + _slEsc(_slPk.q) + '" oninput="slPkSet(\'q\',this.value)" aria-label="Rechercher une séance">'
    + '<div id="sl-pk-dur" class="sl-pth sl-pdur"></div><div id="sl-pk-tabs" class="sl-pth" role="tablist"></div><div id="sl-pk-list"></div>';
  _slSheet('sl-pick', day, 'Choisir une autre séance', 'Catalogue rangé par thème, à tes allures', h);
  const old = document.getElementById('sl-ov'); if(old) old.remove();
  _slPkRender();
}
function slPkSet(k, v){ if(!_slPk) return; _slPk[k] = k === 'dur' ? +v || 0 : v; _slPkRender(); }
function _slPkRender(){
  const P = _slPk; if(!P) return;
  const dEl = document.getElementById('sl-pk-dur'), tEl = document.getElementById('sl-pk-tabs'), lEl = document.getElementById('sl-pk-list'); if(!lEl) return;
  if(dEl) dEl.innerHTML = '<span class="sl-pdl">Temps dispo</span>' + [[0, 'Tout'], [45, '45 min'], [60, '1 h'], [75, '1 h 15'], [90, '1 h 30']].map(function(x){ return '<button type="button"' + (P.dur === x[0] ? ' class="on"' : '') + ' onclick="slPkSet(\'dur\',' + x[0] + ')">' + x[1] + '</button>'; }).join('');
  const fav = _slFav(), mine = _slMine(), nFav = Object.keys(fav).filter(function(id){ return SL_BY_ID[id]; }).length + mine.length;
  if(tEl){ tEl.style.display = P.q ? 'none' : ''; tEl.innerHTML = [['reco', '✨', 'Recommandées', ''], ['mine', '⭐', 'Mes séances', nFav]].concat(SL_PICK_TH.map(function(T){ return [T[0], T[1], T[2], slPickList(T[0]).length + (SL_PRESETS[T[0]] ? SL_PRESETS[T[0]].length : 0)]; })).map(function(T){
    return '<button type="button" role="tab" aria-selected="' + (T[0] === P.th) + '"' + (T[0] === P.th ? ' class="on"' : '') + ' onclick="slPkSet(\'th\',\'' + T[0] + '\')">' + T[1] + ' ' + T[2] + ' <small>' + T[3] + '</small></button>';
  }).join(''); }
  if(P.th === 'reco' && !P.q){ lEl.innerHTML = _slRecoHtml(P); return; }
  let Ls, Ms = [];
  if(P.q){ Ls = SL_LIB.filter(function(L){ return L.stim !== 'test' && slPickMatch(P.q, L.n + ' ' + L.why + ' ' + SL_STIM[L.stim] + ' ' + L.prog.map(function(_, r){ const b = slBuild(L.id, r, P.ctx, 10); return b ? b.title : ''; }).join(' ')); }); Ms = mine.filter(function(m){ const x = slMySession(m, P.ctx); return x && slPickMatch(P.q, x.t + ' ' + x.d); }); }
  else if(P.th === 'mine'){ Ls = SL_LIB.filter(function(L){ return fav[L.id]; }); Ms = mine; }
  else Ls = slPickList(P.th);
  let h = '';
  if(P.th === 'mine' && !P.q) h += '<div class="sl-acts" style="margin:0 0 8px;"><button type="button" class="pri" onclick="openSessionBuilder()">＋ Créer ma séance</button></div>';
  Ms.forEach(function(m){ const x = slMySession(m, P.ctx); if(!x || (P.dur && x.min > P.dur)) return;
    h += '<div class="sl-cat sl-my"><div class="sl-alt"><button type="button" onclick="openSessionPreview(\'my\',\'' + _slEsc(m.id) + '\')"><span><b>✎ ' + _slEsc(x.t) + '</b><br><small>' + String(x.km).replace('.', ',') + ' km · ~' + x.min + ' min · ' + x.workMin + ' min de travail</small></span><span>›</span></button></div></div>'; });
  let shown = 0;
  // classiques en variantes (seuil 2 × 8 min, 3 × 10 min…) en tête du thème, ou trouvées par la recherche
  const Ps = [];
  Object.keys(SL_PRESETS).forEach(function(th){ if(!P.q && th !== P.th) return; SL_PRESETS[th].forEach(function(G){
    if(P.q && !slPickMatch(P.q, G.lbl + ' ' + SL_STIM[th] + ' ' + G.v.map(function(v){ const x = slMySession(slPreSpec(_slPreKey(G.z, v)), P.ctx); return x ? x.t : ''; }).join(' '))) return; Ps.push(G); }); });
  Ps.forEach(function(G){
    const rows = [];
    G.v.forEach(function(v){ const sp = _slPreKey(G.z, v), x = slMySession(slPreSpec(sp), P.ctx); if(!x || (P.dur && x.min > P.dur)) return;
      rows.push('<button type="button" onclick="openSessionPreview(\'pre\',\'' + sp + '\')"><span><b>' + _slEsc(x.t) + '</b><br><small>' + String(x.km).replace('.', ',') + ' km · ~' + x.min + ' min · ' + x.workMin + ' min de travail</small></span><span>›</span></button>'); });
    if(!rows.length) return; shown++;
    rows.push('<button type="button" class="sl-cust" onclick="openSessionBuilder(null,\'' + _slPreKey(G.z, G.v[Math.min(3, G.v.length - 1)]) + '\')"><span><b>✎ Personnaliser</b><br><small>Nombre de blocs, durée, récupération, échauffement</small></span><span>›</span></button>');
    h += '<details class="sl-cat"><summary><span class="sl-ct"><b>' + _slEsc(G.lbl) + '</b></span><em class="sl-hint pre">Classique du plan</em><small>' + _slEsc(G.v.length + ' variantes : ' + G.v.slice(0, 3).map(function(v){ return v[0] > 1 ? v[0] + ' × ' + v[1] + (v[2] === 'min' ? ' min' : ' m') : v[1] + (v[2] === 'min' ? ' min' : ' m'); }).join(', ') + '…') + '</small><small>Allures d\'après ' + (typeof vmaFresh === 'function' && vmaFresh(state) ? 'ta VMA' : 'ton niveau') + ' · blocs saisis à la validation</small></summary><div class="sl-alt">' + rows.join('') + '</div></details>';
  });
  // séances conseillées ce jour-là d'abord, celles à éviter en dernier
  const rank = function(L){ const b0 = slBuild(L.id, 0, P.ctx, (_slFindSession(P.key) || {}).kmPlan), k = slPickHint(L, P.C, b0).k; return k === 'ok' ? 0 : k === 'hard' ? 2 : 1; };
  Ls = Ls.map(function(L, i){ return { L: L, k: rank(L), i: i }; }).sort(function(a, b){ return a.k - b.k || a.i - b.i; }).map(function(x){ return x.L; });
  Ls.forEach(function(L){
    const seen = {}, rows = [], lib = (_slFindSession(P.key) || {}).x; const cur = lib && lib.lib;
    L.prog.forEach(function(_, r){
      const b = slBuild(L.id, r, P.ctx, (_slFindSession(P.key) || {}).kmPlan); if(!b || seen[b.title] || (P.dur && b.min > P.dur)) return; seen[b.title] = 1;
      const mine1 = cur && cur.id === L.id && cur.r === r;
      rows.push('<button type="button"' + (mine1 ? ' class="mine"' : '') + ' onclick="openSessionPreview(\'' + L.id + '\',' + r + ')"><span><b>' + _slEsc(b.title) + '</b><br><small>'
        + String(b.km).replace('.', ',') + ' km · ~' + b.min + ' min' + (b.workMin ? ' · ' + b.workMin + ' min de travail' : '') + '</small></span><span>' + (mine1 ? '✓' : '›') + '</span></button>');
    });
    if(!rows.length) return; shown++;
    const hint = slPickHint(L, P.C, slBuild(L.id, 0, P.ctx, (_slFindSession(P.key) || {}).kmPlan)), hl = _slHistLine(P.H[L.id]), open = cur && cur.id === L.id;
    h += '<details class="sl-cat"' + (open ? ' open' : '') + '><summary><span class="sl-ct"><b>' + _slEsc(L.n) + (L.hill ? ' · côte' : '') + '</b><button type="button" class="sl-fav' + (fav[L.id] ? ' on' : '') + '" aria-label="' + (fav[L.id] ? 'Retirer des favoris' : 'Ajouter aux favoris') + '" onclick="event.preventDefault();event.stopPropagation();slFavToggle(\'' + L.id + '\')">' + (fav[L.id] ? '★' : '☆') + '</button></span>'
      + (hint.t ? '<em class="sl-hint ' + hint.k + '">' + (hint.k === 'ok' ? '✓ ' : '⚠️ ') + _slEsc(hint.t) + '</em>' : '')
      + '<small>' + _slEsc(String(L.why).split(':')[0].slice(0, 90)) + '</small>' + (hl ? '<small class="sl-hl">' + _slEsc(hl) + '</small>' : '')
      + '<small>' + (P.q ? SL_STIM_IC[L.stim] + ' ' + SL_STIM[L.stim] + ' · ' : '') + L.ph.map(function(p){ return SL_PHASE[p]; }).join(' · ') + ' · ' + rows.length + ' version' + (rows.length > 1 ? 's' : '') + '</small></summary><div class="sl-alt">' + rows.join('') + '</div></details>';
  });
  if(!h || (!shown && !Ms.length && !(P.th === 'mine' && !P.q))) h += '<p class="sl-p" style="text-align:center;color:#64748B;">' + (P.q ? 'Aucune séance pour « ' + _slEsc(P.q) + ' ».' : P.dur ? 'Aucune séance de ce thème en ' + P.dur + ' min au plus.' : 'Rien ici pour l\'instant.') + '</p>';
  if(P.th === 'mine' && !P.q && !nFav) h += '<p class="sl-p" style="text-align:center;color:#64748B;">Touche ☆ sur une séance pour la retrouver ici, ou crée la tienne.</p>';
  lEl.innerHTML = h;
}
function _slRecoHtml(P){
  const s = _slFindSession(P.key); if(!s) return '';
  let R = []; try { R = slRecommend(state, s, { ctx: P.ctx, C: P.C, H: P.H, form: P.form, focus: P.focus, pro: P.pro, dur: P.dur }); } catch(e) { diagSilent(e, 'session-lib-ui:_slRecoHtml'); }
  const C = P.C, near = s.date ? prDays(prTodayIso(), s.date) <= 1 : true, mon = prIso(prMonday(s.date || prTodayIso()));
  const wk = prSessions(state).filter(function(x){ return x.key !== s.key && !x.skip && x.date && prIso(prMonday(x.date)) === mon && (x.type === 'tempo' || x.type === 'frac' || x.type === 'long' || x.type === 'race'); })
    .map(function(x){ return new Date(x.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') + ' ' + (x.type === 'long' ? 'longue' : x.type === 'race' ? 'course' : (SL_STIM[_slStimOfSess(x)] || 'qualité').toLowerCase()) + (x.done ? ' ✓' : ''); });
  const ctxL = [near && P.form != null ? 'forme ' + P.form + '/100' : '', C.phase ? 'phase ' + SL_PHASE[C.phase].toLowerCase() : '', wk.length ? 'ta semaine : ' + wk.join(', ') : '', C.prevHard ? 'séance dure la veille' : '', C.nextLong ? 'longue le lendemain' : '', C.recov ? 'semaine allégée' : '', C.taper ? 'affûtage' : ''].filter(Boolean);
  let h = '<div class="lvp-card sl-rctx"><p class="sl-p" style="margin:0;"><b>Choisies pour ce créneau</b></p><p class="lvp-n" style="margin:4px 0 0;">' + _slEsc(ctxL.join(' · ') || 'D\'après ta phase et ton plan') + '</p></div>';
  if(!R.length) return h + '<p class="sl-p" style="text-align:center;color:#64748B;">' + (P.dur ? 'Rien en ' + P.dur + ' min au plus pour ce créneau.' : 'Pas de recommandation pour ce créneau.') + '</p>';
  P.recoTop = R[0].learn;
  R.forEach(function(c, i){
    const t = c.kind === 'lib' ? c.b.title : c.x.t, km = c.kind === 'lib' ? c.b.km : c.x.km, mn = c.kind === 'lib' ? c.b.min : c.x.min, wm = c.kind === 'lib' ? c.b.workMin : c.x.workMin;
    const L = c.kind === 'lib' ? SL_BY_ID[c.id] : null, on = c.kind === 'lib' ? 'openSessionPreview(\'' + c.id + '\',' + c.r + ')' : 'openSessionPreview(\'pre\',\'' + c.spec + '\')';
    h += '<button type="button" class="sl-reco' + (i === 0 ? ' top' : '') + '" onclick="' + on + '"><span class="sl-rh"><b>' + _slEsc(t) + '</b>' + (i === 0 ? '<em class="sl-hint ok">✓ La meilleure pour ce créneau</em>' : '') + (c.plan && i ? '<em class="sl-hint pre">Le choix du plan</em>' : '') + '</span>'
      + '<small>' + (L ? _slEsc(L.n) + ' · ' : 'Classique · ') + (SL_STIM[c.stim] || '') + ' · ' + String(km).replace('.', ',') + ' km · ~' + mn + ' min' + (wm ? ' · ' + wm + ' min de travail' : '') + '</small>'
      + (c.why.length ? '<span class="sl-rw">' + c.why.map(function(w){ return '<i>' + _slEsc(w) + '</i>'; }).join('') + '</span>' : '') + '</button>';
  });
  return h + '<p class="lvp-n" style="text-align:center;margin-top:8px;">Les thèmes ci-dessus donnent tout le catalogue, les conseillées en tête.</p>';
}
// ce que tu prends (et la recommandation de tête que tu n'as pas prise) : lu par slRecommend
function slLearn(key){
  if(!key) return;
  const L = state._lib_learn && typeof state._lib_learn === 'object' ? state._lib_learn : {}, t = Object.assign({}, L.t || {}), sk = Object.assign({}, L.s || {});
  t[key] = (t[key] || 0) + 1;
  const top = _slPk && _slPk.recoTop; if(top && top !== key) sk[top] = (sk[top] || 0) + 1;
  state._lib_learn = { t: t, s: sk, at: prTodayIso() };
}
function slFavToggle(id){
  const f = Object.assign({}, _slFav()); if(f[id]) delete f[id]; else f[id] = 1;
  state._lib_fav = f; save();
  if(typeof showToast === 'function') showToast(f[id] ? 'Ajoutée à tes séances' : 'Retirée de tes séances', f[id] ? '⭐' : '☆');
  _slPkRender();
}
// aperçu avant de prendre : séance de la bibliothèque (id, palier) ou séance créée par toi ('my', id)
// une séance du catalogue, quelle que soit sa source : bibliothèque (id, palier), classique en variante ('pre', spec) ou créée par toi ('my', id)
function _slItem(id, r, P, s, km){
  if(id === 'pre' || id === 'my'){
    const m0 = id === 'pre' ? slPreSpec(r) : _slMine().filter(function(x){ return x.id === r; })[0], m = km ? slMyFit(m0, P.ctx, km) : m0, x = m && slMySession(m, P.ctx); if(!x) return null;
    const b = slClassic(_slAltSession(s, { t: x.t, d: x.d, km: x.km, type: x.type }), P.ctx); b.km = x.km; b.min = x.min; b.workMin = x.workMin; b.title = x.t;
    const gen = SL_GENERIC[x.type] || SL_GENERIC.tempo;
    return { kind: id, a: r, t: x.t, b: b, km: x.km, min: x.min, workMin: x.workMin, type: x.type, stim: SL_PRE_STIM[m.z], why: gen.why, ok: gen.ok, tips: gen.tips, learn: id === 'pre' ? 'pre_' + m.z : 'my_' + m.id,
      cool: x.cool, kmMin: Math.ceil(x.base), take: (id === 'pre' ? 'slTakeSpec(\'' + r + '\',null,' : 'slTakeMine(\'' + _slEsc(m.id) + '\',null,') + (km || 0) + ')' };
  }
  const L = SL_BY_ID[id], b0 = L && slBuild(id, r, P.ctx, s.kmPlan), b = km ? slAdjustCool(b0, km) : b0; if(!b) return null;
  const cs = b.steps.filter(function(x){ return x.k === 'cool'; })[0], cd = cs ? slMeasure(cs, b.ctx).d / 1000 : 0;
  return { kind: 'lib', id: id, a: r, t: b.title, b: b, km: b.km, min: b.min, workMin: b.workMin, type: b.type, stim: L.stim, L: L, why: L.why, ok: L.ok, tips: L.tips, learn: id,
    cool: b.type === 'ef' || b.type === 'long' ? null : Math.round(cd * 10) / 10, kmMin: b.type === 'ef' || b.type === 'long' ? 2 : Math.ceil(b.km - cd), take: 'slSwap(\'' + P.key + '\',\'' + id + '\',' + r + ',' + (km || 0) + ')' };
}
// ce que la séance changerait à ta semaine (demandé) : km avant → après, séances dures, sortie longue, alertes
function slWeekImpact(st, s, nw){
  st = st || state; if(!s || !s.date || !nw) return null;
  const mon = prIso(prMonday(s.date)), W = prSessions(st).filter(function(x){ return !x.skip && x.date && prIso(prMonday(x.date)) === mon; });
  const hard = function(t){ return t === 'tempo' || t === 'frac' || t === 'race'; };
  const before = W.reduce(function(a, x){ return a + (+x.kmPlan || 0); }, 0), after = before - (+s.kmPlan || 0) + (+nw.km || 0);
  const others = W.filter(function(x){ return x.key !== s.key; }), nHard = others.filter(function(x){ return hard(x.type); }).length + (hard(nw.type) ? 1 : 0);
  const lg = others.filter(function(x){ return x.type === 'long'; })[0] || (nw.type === 'long' ? { date: s.date, kmPlan: nw.km } : null), warn = [];
  if(nHard >= 3) warn.push(nHard + ' séances dures dans la semaine');
  if(hard(nw.type)) others.forEach(function(x){ const d = prDays(s.date, x.date); if((d === 1 || d === -1) && hard(x.type)) warn.push('Séance dure ' + (d === 1 ? 'le lendemain' : 'la veille')); });
  if(s.type === 'long' && nw.type !== 'long' && !others.some(function(x){ return x.type === 'long'; })) warn.push('Plus de sortie longue cette semaine');
  if(after > before * 1.15 && after - before >= 3) warn.push('+' + Math.round(after - before) + ' km sur la semaine');
  return { before: Math.round(before * 10) / 10, after: Math.round(after * 10) / 10, delta: Math.round((after - before) * 10) / 10, hard: nHard, long: lg ? { day: new Date(lg.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''), km: lg.kmPlan } : null, warn: warn };
}
function _slImpactHtml(I){
  if(!I) return '';
  const km = function(v){ return String(v).replace('.', ','); }, d = I.delta ? ' (' + (I.delta > 0 ? '+' : '−') + km(Math.abs(I.delta)) + ')' : '';
  return '<div class="sl-imp' + (I.warn.length ? ' warn' : '') + '"><b>Ta semaine avec cette séance</b><span>' + km(I.before) + ' → ' + km(I.after) + ' km' + d + ' · ' + I.hard + ' séance' + (I.hard > 1 ? 's' : '') + ' dure' + (I.hard > 1 ? 's' : '') + (I.long ? ' · longue ' + I.long.day + ' ' + km(I.long.km) + ' km' : '') + '</span>'
    + I.warn.map(function(w){ return '<em>⚠️ ' + _slEsc(w) + '</em>'; }).join('') + '</div>';
}
// aperçu avant de prendre : étapes prêtes pour Garmin, impact sur ta semaine, l'essentiel en lignes courtes ; Prendre / Comparer / Retour
function openSessionPreview(id, r, km){
  const P = _slPk; if(!P) return; const s = _slFindSession(P.key); if(!s) return;
  const it = _slItem(id, r, P, s, km || 0); if(!it) return;
  const ra = id === 'pre' || id === 'my' ? '\'' + _slEsc(String(r)) + '\'' : r, go = function(k){ return 'openSessionPreview(\'' + id + '\',' + ra + ',' + k + ')'; };
  const kmH = _slKmStepHtml(it.km, it.kmMin, go(Math.max(it.kmMin, Math.ceil(it.km) - 1)), go(Math.floor(it.km) + 1), it.cool,
    s.kmPlan && Math.abs(s.kmPlan - it.km) >= 0.5 && s.kmPlan >= it.kmMin ? '<button type="button" class="sl-kmplan" onclick="' + go(s.kmPlan) + '">' + String(s.kmPlan).replace('.', ',') + ' km du plan</button>' : '');
  const hint = it.L ? slPickHint(it.L, P.C, it.b) : { t: '' }, hl = it.kind === 'lib' ? _slHistLine(P.H[it.id]) : '';
  let h = _slTilesHtml(it.b) + kmH + (hint.t ? '<p class="sl-chips"><em class="sl-hint ' + hint.k + '">' + (hint.k === 'ok' ? '✓ ' : '⚠️ ') + _slEsc(hint.t) + '</em></p>' : '') + (hl ? '<p class="lvp-n">' + _slEsc(hl) + '</p>' : '');
  h += _slImpactHtml(slWeekImpact(state, s, it)) + _slGarminHtml(it.b, it.t);
  h += _slInfoHtml({ why: it.why, ok: it.ok, tips: it.tips, shortTxt: it.L && it.a > 0 ? (slBuild(it.id, it.a - 1, P.ctx, s.kmPlan) || {}).title || 'Raccourcir de 20 %' : 'Raccourcir de 20 % et rester en endurance' });
  let acts = '<button type="button" class="pri" onclick="' + it.take + '">Prendre cette séance</button>';
  if(it.kind === 'pre') acts += '<button type="button" onclick="openSessionBuilder(null,\'' + r + '\')">✎ Personnaliser</button>';
  if(it.kind === 'my') acts += '<button type="button" onclick="openSessionBuilder(\'' + _slEsc(r) + '\')">Modifier</button><button type="button" onclick="slMineDel(\'' + _slEsc(r) + '\')">Supprimer</button>';
  if(it.kind === 'lib') acts += '<button type="button" class="sl-fav-b" onclick="slFavToggle(\'' + id + '\');' + go(km || 0) + '">' + (_slFav()[id] ? '★ Dans tes séances' : '☆ Ajouter à tes séances') + '</button>';
  const inCmp = _slCmp.some(function(c){ return c.id === id && String(c.r) === String(r); });
  acts += '<button type="button" onclick="slCmpAdd(\'' + id + '\',\'' + _slEsc(String(r)) + '\')">' + (inCmp ? '⇄ Comparer (choisie)' : _slCmp.length ? '⇄ Comparer avec « ' + _slEsc(_slShort(_slCmpTitle(_slCmp[0]), 28)) + ' »' : '⇄ Comparer') + '</button>';
  acts += '<button type="button" onclick="document.getElementById(\'sl-pv\').remove()">Retour</button>';
  _slSheet('sl-pv', 'Aperçu', it.t, 'Rien ne change avant « Prendre cette séance »', h + '<div class="sl-acts">' + acts + '</div>');
}
// ─── Comparer deux séances côte à côte (demandé) ───
let _slCmp = [];
function _slCmpTitle(c){ const P = _slPk, s = P && _slFindSession(P.key), it = s && _slItem(c.id, c.id === 'pre' || c.id === 'my' ? c.r : +c.r, P, s); return it ? it.t : ''; }
function slCmpAdd(id, r){
  const c = { id: id, r: id === 'pre' || id === 'my' ? r : +r };
  if(_slCmp.some(function(x){ return x.id === c.id && String(x.r) === String(c.r); })){ if(typeof showToast === 'function') showToast('Choisis une 2e séance à comparer', '⇄'); return; }
  _slCmp = _slCmp.concat([c]).slice(-2);
  const pv = document.getElementById('sl-pv'); if(pv) pv.remove();
  if(_slCmp.length < 2){ if(typeof showToast === 'function') showToast('Choisis une 2e séance à comparer', '⇄'); return; }
  openSessionCompare();
}
function openSessionCompare(){
  const P = _slPk; if(!P || _slCmp.length < 2) return; const s = _slFindSession(P.key); if(!s) return;
  const its = _slCmp.map(function(c){ return _slItem(c.id, c.r, P, s); }).filter(Boolean); if(its.length < 2) return;
  const workPace = function(b){ let p = null; const f = function(x){ if(p) return; if(x.rep) return x.steps.forEach(f); if(x.k === 'work' || x.k === 'hill'){ const pr = x.pace || slPaceOf(x, b.ctx); if(pr) p = slPx(pr[0]) + (pr[1] ? '–' + slPx(pr[1]) : ''); } }; b.steps.forEach(f); return p || '–'; };
  const dots = function(stim){ const v = SL_INTENS[stim] != null ? SL_INTENS[stim] : 1; return '●'.repeat(Math.max(1, Math.round(v * 2))) + '○'.repeat(Math.max(0, 5 - Math.max(1, Math.round(v * 2)))); };
  const I = its.map(function(it){ return slWeekImpact(state, s, it); });
  const rows = [['Distance', function(it){ return String(it.km).replace('.', ',') + ' km'; }], ['Durée', function(it){ return '~' + it.min + ' min'; }], ['Travail', function(it){ return (it.workMin || 0) + ' min'; }],
    ['Allure de travail', function(it){ return workPace(it.b); }], ['Effet', function(it){ return (SL_STIM_IC[it.stim] || '') + ' ' + (SL_STIM[it.stim] || '–'); }], ['Intensité', function(it){ return dots(it.stim); }],
    ['Ta semaine', function(it, i){ return I[i] ? String(I[i].after).replace('.', ',') + ' km · ' + I[i].hard + ' dure' + (I[i].hard > 1 ? 's' : '') : '–'; }],
    ['Ce jour-là', function(it){ const k = it.L ? slPickHint(it.L, P.C, it.b) : { t: '' }; return k.t ? (k.k === 'ok' ? '✓ ' : '⚠️ ') + k.t : '—'; }]];
  let h = '<div class="sl-cmp"><table><tr><th></th>' + its.map(function(it){ return '<th>' + _slEsc(it.t) + '</th>'; }).join('') + '</tr>'
    + rows.map(function(r){ return '<tr><td>' + r[0] + '</td>' + its.map(function(it, i){ return '<td>' + _slEsc(r[1](it, i)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  h += '<div class="sl-cmpb">' + its.map(function(it){ return '<div><b>' + _slEsc(it.t) + '</b>' + _slGarminHtml(it.b, it.t) + '<button type="button" class="pri" onclick="_slCmp=[];' + it.take + '">Prendre celle-ci</button></div>'; }).join('') + '</div>';
  h += '<div class="sl-acts"><button type="button" onclick="_slCmp=[];document.getElementById(\'sl-cmpo\').remove()">Fermer et vider</button></div>';
  _slSheet('sl-cmpo', 'Comparer', 'Deux séances côte à côte', 'Pour le même créneau', h);
}
function _slAfterSwap(key, msg){
  save(); _slSelCache = null; _slA = null; _slUndo = /remise/.test(msg) ? null : { key: key, msg: msg, t: Date.now() };
  if(typeof rendered !== 'undefined'){ rendered.plan = false; }
  try { if(typeof renderHome === 'function') renderHome(); } catch(e) { diagSilent(e, 'session-lib-ui:_slAfterSwap'); }
  if(typeof showToast === 'function') showToast(msg, '✦');
  ['sl-pv', 'sl-pick', 'sl-new', 'sl-cmpo'].forEach(function(i){ const e = typeof document !== 'undefined' && document.getElementById(i); if(e) e.remove(); });
  openSessionDetail(key);
}
function slTakeMine(mid, key, km){ return _slTake(_slMine().filter(function(x){ return x.id === mid; })[0], key, km); }
function slTakeSpec(spec, key, km){ return _slTake(slPreSpec(spec), key, km); }
function _slTake(m, key, km){
  key = key || (_slPk && _slPk.key); const s = _slFindSession(key); if(!s || s.done) return;
  const ctx = slCtx(state, {}); if(km && m) m = slMyFit(m, ctx, km);
  const x = m && slMySession(m, ctx); if(!x) return;
  slLearn(m.id ? 'my_' + m.id : 'pre_' + m.z);
  const r = prApplyChanges([{ key: s.key, w: s.w, date: s.date, field: 'session', title: s.title, type: s.type, kind: 'rewrite', before: { t: s.title, d: s.detail, km: s.kmPlan, type: s.type }, after: { t: x.t, d: x.d, km: x.km, type: x.type }, short: 'Ta séance : ' + x.t }], { kind: 'ask', at: new Date().toISOString() });
  if(!r.n) return;
  _slAfterSwap(s.key, 'Séance changée : ' + x.t);
}
// dernier changement de séance fait depuis le catalogue pour ce créneau (annulable) : index dans _plan_reviews, sinon −1
function slLastSwap(st, key){
  const H = (st || state)._plan_reviews || [];
  for(let i = H.length - 1; i >= 0; i--){ const h = H[i]; if(h.undone || ['lib', 'ask', 'pick'].indexOf(h.kind) < 0) continue; if((h.changes || []).some(function(c){ return c.ref === key && c.field !== 'title'; })) return i; }
  return -1;
}
function slSwapUndo(key){
  const i = slLastSwap(state, key); if(i < 0) return;
  prUndoReview(i); _slAfterSwap(key, 'Séance d\'avant remise');
}
function slMineDel(mid){
  state._my_sess = _slMine().filter(function(x){ return x.id !== mid; }); save();
  const e = document.getElementById('sl-pv'); if(e) e.remove();
  if(typeof showToast === 'function') showToast('Séance supprimée de tes séances', '🗑'); _slPkRender();
}
// créer (ou modifier) ta propre séance : allure, blocs, récupération, échauffement et retour au calme ; aperçu en direct
function openSessionBuilder(mid, spec){
  const m0 = mid ? _slMine().filter(function(x){ return x.id === mid; })[0] : null, m = m0 || (spec && slPreSpec(spec)) || { z: 'T', n: 3, u: 'min', v: 10, r: 120, w: 3, c: 2, name: '' };
  const opt = function(arr, val){ return arr.map(function(o){ return '<option value="' + o[0] + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''); };
  const h = '<input type="hidden" id="sl-nw-id" value="' + _slEsc(m0 ? m0.id : '') + '">'
    + '<div class="sl-frm"><label>Nom (facultatif)<input id="sl-nw-name" type="text" maxlength="40" value="' + _slEsc(m.name || '') + '" placeholder="Ex. : Seuil du jeudi" oninput="slNewPreview()"></label>'
    + '<label>Allure<select id="sl-nw-z" onchange="slNewPreview()">' + opt(Object.keys(SL_MY_Z).map(function(k){ return [k, SL_MY_Z[k][0]]; }), m.z) + '</select></label>'
    + '<div class="sl-frow"><label>Blocs<input id="sl-nw-n" type="number" inputmode="numeric" min="1" max="30" value="' + m.n + '" oninput="slNewPreview()"></label>'
    + '<label>De<input id="sl-nw-v" type="number" inputmode="numeric" min="1" value="' + m.v + '" oninput="slNewPreview()"></label>'
    + '<label>&nbsp;<select id="sl-nw-u" onchange="slNewPreview()">' + opt([['min', 'min'], ['m', 'mètres']], m.u) + '</select></label></div>'
    + '<label>Récupération entre les blocs<select id="sl-nw-r" onchange="slNewPreview()">' + opt((SL_MY_REC.indexOf(+m.r) < 0 ? [+m.r || 0] : []).concat(SL_MY_REC).map(function(x){ return [x, x ? _slSecTxt(x) + ' trot' : 'Aucune (bloc unique)']; }), m.r) + '</select></label>'
    + '<div class="sl-frow"><label>Échauffement (km EF)<input id="sl-nw-w" type="number" inputmode="decimal" min="3" max="10" step="0.5" value="' + m.w + '" oninput="slNewPreview()"></label>'
    + '<label>Retour au calme (km)<input id="sl-nw-c" type="number" inputmode="decimal" min="0" max="10" step="0.5" value="' + m.c + '" oninput="slNewPreview()"></label></div></div>'
    + '<div id="sl-nw-pv" class="lvp-card"></div>'
    + '<div class="sl-acts">' + (_slPk ? '<button type="button" class="pri" onclick="slNewSave(true)">Enregistrer et prendre pour cette séance</button>' : '') + '<button type="button" onclick="slNewSave(false)">Enregistrer dans mes séances</button><button type="button" onclick="document.getElementById(\'sl-new\').remove()">Annuler</button></div>';
  _slSheet('sl-new', 'Mes séances', m0 ? 'Modifier ma séance' : 'Créer ma séance', 'Allures calculées d\'après ta VMA', h);
  slNewPreview();
}
function _slNewRead(){
  const g = function(i){ const e = document.getElementById(i); return e ? e.value : ''; };
  return { id: g('sl-nw-id') || 'm' + Date.now().toString(36), name: String(g('sl-nw-name')).trim().slice(0, 40), z: g('sl-nw-z'), n: Math.max(1, Math.min(30, parseInt(g('sl-nw-n')) || 1)), u: g('sl-nw-u') === 'm' ? 'm' : 'min',
    v: Math.max(1, parseFloat(g('sl-nw-v')) || 1), r: isNaN(parseInt(g('sl-nw-r'))) ? 60 : parseInt(g('sl-nw-r')), w: Math.max(3, Math.min(10, parseFloat(g('sl-nw-w')) || 0)), c: Math.max(0, Math.min(10, parseFloat(g('sl-nw-c')) || 0)) };
}
function slNewPreview(){
  const el = document.getElementById('sl-nw-pv'); if(!el) return;
  const x = slMySession(_slNewRead(), slCtx(state, {}));
  el.innerHTML = x ? '<p class="sl-p" style="margin:0;"><b>' + _slEsc(x.t) + '</b></p><p class="sl-p" style="margin:4px 0;">' + _slEsc(x.d) + '</p><p class="lvp-n" style="margin:0;">' + String(x.km).replace('.', ',') + ' km · ~' + x.min + ' min · ' + x.workMin + ' min de travail</p>' : '<p class="sl-p">Ton niveau n\'est pas encore connu.</p>';
}
function slNewSave(take){
  const m = _slNewRead(); if(!slMySession(m, slCtx(state, {}))) return;
  const L = _slMine().filter(function(x){ return x.id !== m.id; }); L.push(m); state._my_sess = L.slice(-30); save();
  if(take && _slPk){ slTakeMine(m.id, _slPk.key); return; }
  const e = document.getElementById('sl-new'); if(e) e.remove();
  const pv = document.getElementById('sl-pv'); if(pv) pv.remove();
  if(typeof showToast === 'function') showToast('Enregistrée dans tes séances', '⭐');
  if(_slPk){ _slPk.th = 'mine'; _slPk.q = ''; _slPk.dur = 0; const q = document.getElementById('sl-pk-q'); if(q) q.value = ''; _slPkRender(); }
}

// ─── La bibliothèque ─────────────────────────────────────────────────────────
function openLibCatalog(){
  const ctx = slCtx(state, {}); if(!ctx){ if(typeof showToast === 'function') showToast('Ton niveau n\'est pas encore connu', 'ℹ️'); return; }
  const order = ['seuil', 'vo2', 'specifique', 'mixte', 'vitesse', 'force', 'endurance', 'recup', 'test'];
  let n = 0, v = 0; SL_LIB.forEach(function(L){ n++; v += L.prog.length; });
  let h = '<div class="lvp-card"><p class="sl-p"><b>' + n + ' séances</b> et <b>' + v + ' variantes</b>, aux allures de ton niveau (' + String(ctx.v).replace('.', ',') + '). Le moteur les choisit selon la phase de ta préparation, ton profil et ce que tu encaisses ; jamais la même en 3 semaines.</p></div>';
  order.forEach(function(k){
    const Ls = SL_LIB.filter(function(L){ return L.stim === k; }); if(!Ls.length) return;
    h += '<p class="sl-sec">' + SL_STIM_IC[k] + ' ' + SL_STIM[k] + '</p>';
    Ls.forEach(function(L){ const b = slBuild(L.id, Math.floor((L.prog.length - 1) / 2), ctx, L.type === 'long' ? 16 : 9);
      h += '<details class="sl-cat"><summary><b>' + _slEsc(L.n) + '</b><small>' + _slEsc(L.why) + '</small><small>' + L.ph.map(function(p){ return SL_PHASE[p]; }).join(' · ') + ' · ' + L.prog.length + ' palier' + (L.prog.length > 1 ? 's' : '') + (L.hill ? ' · côte' : '') + '</small></summary>'
        + (b ? '<div class="sl-steps"><p class="sl-p" style="margin:0 2px 4px;"><b>' + _slEsc(b.title) + '</b> · ' + String(b.km).replace('.', ',') + ' km · ~' + b.min + ' min</p>' + b.steps.map(function(x){ return _slStepHtml(x, ctx); }).join('') + '</div>' : '') + '</details>'; });
  });
  _slSheet('sl-cat', 'Plan', 'La bibliothèque de séances', 'Toutes les séances que le moteur peut te proposer', h);
}

// ─── Tes séances : classique ou pro — les deux versions de chaque séance à venir, choix séance par séance ───
// ce que chaque version t'apporte (slVersionStats) : une ligne, dès 3 séances de chaque
function _slVsHtml(a){
  let V = null; try { V = slVersionStats(state, a.opt.today); } catch(e) { diagSilent(e, 'session-lib-ui:_slVsHtml'); }
  if(!V || (!V.pro.n && !V.classic.n)) return '';
  const g = function(x){ return x.gain == null ? '' : ', ' + (x.gain >= 0 ? '+' : '') + String(x.gain).replace('.', ',') + ' de niveau en 3 sem.'; };
  const one = function(lbl, x){ return lbl + ' : ' + x.n + ' séance' + (x.n > 1 ? 's' : '') + (x.n ? ' (' + x.easy + ' facile' + (x.easy > 1 ? 's' : '') + g(x) + ')' : ''); };
  return '<p class="sl-p" style="margin-top:6px;font-size:12.5px;">' + _slEsc(one('Pro', V.pro) + ' · ' + one('Classique', V.classic)) + (V.best ? ' → <b>' + (V.best === 'pro' ? 'la pro te réussit : conseillée un peu plus souvent' : 'la classique te réussit : la pro est conseillée plus rarement') + '</b>' : '') + '</p>';
}
function openLibPreview(){
  const a = _slAnalyze(), today = a.opt.today, sel = slSelectCached(state, a), PH = slPhases(state, today, a.opt.raceCat || 'Semi-marathon');
  const proOf = {}; sel.forEach(function(p){ proOf[p.key] = p.after; });
  const S = prSessions(state).filter(function(s){ return slChoosable(s, today); }).sort(function(x, y){ return x.date.localeCompare(y.date); });
  const rows = S.map(function(s){ const pro = !!(s.x && s.x.lib); return { s: s, pro: pro, cl: pro ? slClassicOf(state, s) : { t: s.title }, pr: pro ? { t: s.title } : proOf[s.key] || null }; })
    .filter(function(r){ return r.cl && r.pr; });
  const nPro = rows.filter(function(r){ return r.pro; }).length, ADV = a.advice || {};
  const nAdv = rows.filter(function(r){ const A = ADV[r.s.key]; return A && A.rec === 'pro' && !r.pro; }).length;
  let h = '<div class="lvp-card"><p class="sl-p">Pour chaque séance, deux versions : <b>la classique</b> du plan, ou <b>une séance de coach</b> choisie pour ta phase et ton profil' + (a.profile && a.profile.focus.length ? ' (priorité : ' + _slEsc(a.profile.focus.map(function(k){ return SL_FOCUS[k] || k; }).join(', ')) + ')' : '') + '. Mêmes jours, volume proche. Tu choisis séance par séance.</p>'
    + '<p class="sl-p" style="margin-top:6px;font-weight:800;color:#0F172A;">' + nPro + ' en pro · ' + (rows.length - nPro) + ' en classique' + (nAdv ? ' · <span style="color:#6D28D9;">' + nAdv + ' pro conseillée' + (nAdv > 1 ? 's' : '') + '</span>' : '') + '</p>'
    + '<p class="sl-p" style="margin-top:4px;font-size:12.5px;color:#64748B;">La pro n\'est conseillée que quand elle sert : tu plafonnes, un point faible à travailler, la même séance qui revient, un moment clé.</p>' + _slVsHtml(a) + '</div>'
    + '<div class="sl-tog" style="margin-bottom:8px;"><span>🤖 Le pilote de nuit passe en pro les séances conseillées</span><button type="button" onclick="slAutoSet(' + (!state._lib_auto) + ')">' + (state._lib_auto ? 'Oui' : 'Non') + '</button></div>';
  if(!rows.length) h += '<p class="sl-p">Pas encore de version pro possible pour tes prochaines séances (niveau inconnu, ou séances de récupération et d\'affûtage).</p>';
  const byW = {}; rows.forEach(function(r){ (byW[r.s.w] = byW[r.s.w] || []).push(r); });
  Object.keys(byW).map(Number).sort(function(x, y){ return x - y; }).forEach(function(w){
    const wk = PH[w] || {};
    h += '<div class="sl-wk"><h4>S' + w + (wk.from ? ' · ' + _slEsc(prFmtDate(wk.from)) : '') + '<span>' + (SL_PHASE[wk.phase] || '') + (wk.recov ? ' · allégée' : '') + '</span></h4>'
      + byW[w].map(function(r){ const k = r.s.key;
        const A = ADV[k], ap = A && A.rec === 'pro';
        return '<div class="sl-pk" data-k="' + k + '"><p class="sl-pk-h"><span>' + _slEsc(prFmtDate(r.s.date, { weekday: 'short', day: 'numeric', month: 'short' })) + ' · ' + String(r.s.kmPlan).replace('.', ',') + ' km</span><button type="button" onclick="openSessionDetail(\'' + k + '\')">Détail ›</button></p><div class="sl-pk-2">'
          + '<button type="button" class="' + (r.pro ? '' : 'on') + '" aria-pressed="' + !r.pro + '" onclick="slPick(\'' + k + '\',\'classic\',\'list\')"><small>Classique</small><span>' + _slEsc(r.cl.t) + '</span></button>'
          + '<button type="button" class="pro' + (r.pro ? ' on' : '') + (ap && !r.pro ? ' adv' : '') + '" aria-pressed="' + r.pro + '" onclick="slPick(\'' + k + '\',\'pro\',\'list\')"><small>✦ Pro' + (ap ? ' conseillée' : '') + '</small><span>' + _slEsc(r.pr.t) + '</span></button></div>'
          + (A && (ap || (A.k === 'block' && r.pro)) ? '<p class="sl-pk-a' + (ap ? '' : ' cl') + '">' + (ap ? '✦ ' : '') + _slEsc(A.why) + '</p>' : '') + '</div>'; }).join('') + '</div>';
  });
  if(rows.length) h += '<div class="sl-acts"><button type="button" class="pro" onclick="slPickAll(\'pro\')">✦ Tout en pro</button><button type="button" onclick="slPickAll(\'classic\')">Tout en classique</button></div>';
  h += '<div class="sl-acts"><button type="button" onclick="openRunnerProfile()">Ton profil</button><button type="button" onclick="openLibCatalog()">La bibliothèque</button>' + (slOffer(state) ? '<button type="button" onclick="slLibLater()">Pas maintenant</button>' : '') + '</div>';
  const ov = _slSheet('sl-prev', 'Plan', 'Classique ou pro', 'Deux versions pour chaque séance : à toi de choisir', h);
  return ov;
}
function slLibOn(){
  const a = prAnalyze(), sel = slSelect(state, a), at = new Date().toISOString();
  const r = sel.length ? prApplyChanges(sel, { kind: 'libplan', vdot: a.fit && a.fit.vdot, at: at }) : { n: 0 }; _slA = null;
  state._lib_on = slOfferKey(state); state._lib_on_at = at; state._lib_offer = { key: slOfferKey(state), answer: 'yes', at: at };
  _slPickSet(sel.map(function(p){ return p.key; }), 'pro'); _slSelCache = null;
  save();
  if(typeof rendered !== 'undefined'){ rendered.plan = false; rendered.stats = false; }
  const ov = document.getElementById('sl-prev'); if(ov) ov.remove();
  try { if(typeof renderHome === 'function') renderHome(); } catch(e) { diagSilent(e, 'session-lib-ui:slLibOn'); }
  if(typeof showToast === 'function') showToast('Prépa version pro : ' + r.n + ' séances réécrites', '✦');
}
function slLibLater(){ state._lib_offer = { key: slOfferKey(state), answer: 'no', at: new Date().toISOString() }; save(); const ov = document.getElementById('sl-prev'); if(ov) ov.remove(); try { if(typeof planCardRender === 'function') planCardRender(); } catch(e) { diagSilent(e, 'session-lib-ui:slLibLater'); } }
function slLibOff(){
  const at = state._lib_on_at, i = (state._plan_reviews || []).findIndex(function(h){ return h.kind === 'libplan' && h.at === at; });
  if(i >= 0) prUndoReview(i);
  state._lib_on = null; state._lib_offer = { key: slOfferKey(state), answer: 'no', at: new Date().toISOString() };
  save();
  const ov = document.getElementById('sl-prev'); if(ov) ov.remove();
  try { if(typeof renderHome === 'function') renderHome(); } catch(e) { diagSilent(e, 'session-lib-ui:slLibOff'); }
}

// ─── Détail d'une séance (bibliothèque ou classique) : étapes + but + conseils + version courte + ravito ───
function slDetail(s, st){
  st = st || state; if(!s) return null;
  let b = slOfSession(s, st);
  if(b && s.x && s.x.lib && s.x.lib.fit) b = slAdjustCool(b, s.kmPlan || s.km);
  const ctx = b ? b.ctx : slCtx(st, {});
  if(!b && ctx) b = slClassic(s, ctx);
  if(!b) return null;
  const L = SL_BY_ID[b.id] || null;
  const it = typeof prIntent === 'function' ? prIntent(s) : null;
  const gen = SL_GENERIC[s.type] || SL_GENERIC.ef;
  const out = { b: b, L: L, why: L && L.why || gen.why, tips: L && L.tips || gen.tips, ok: L && L.ok || gen.ok, stim: b.stim, phase: null,
    rpe: typeof paRpeRange === 'function' ? paRpeRange(s.type) : null };
  // version courte (fatigue) : un palier en dessous, ou 20 % de moins
  if(L && b.r > 0) out.short = slBuild(L.id, b.r - 1, b.ctx, s.kmPlan);
  out.shortTxt = out.short ? out.short.title + ' · ~' + out.short.min + ' min' : 'Raccourcir de 20 % et rester en endurance si les jambes sont lourdes.';
  // ravito, chaussure, météo
  if(b.min >= 75) out.fuel = 'Boire 400-600 ml par heure, un gel à 45 min puis toutes les 30-40 min. C\'est l\'occasion de tester le ravito du jour J.';
  else if(b.min >= 60) out.fuel = 'Une petite bouteille si chaud ; rien à manger.';
  if(typeof shoeDayAdvice === 'function'){ try { const sh = shoeDayAdvice(s.x || {}, s.date); if(sh && sh.name) out.shoe = sh.name; } catch(e) {} }
  if(typeof prWxAt === 'function' && s.date){ const m = prWxAt(s.date, (s.x && s.x.sched_time) || '12:00'); if(m && typeof prWxAdj === 'function'){ const adj = prWxAdj(m); out.wx = { t: Math.round(m.t), pct: adj.pct, why: adj.why }; } }
  return out;
}
const SL_GENERIC = {
  ef: { why: 'Développer le moteur aérobie sans fatigue.', tips: ['Conversation possible', 'FC sous le plafond d\'endurance'], ok: 'FC sous le plafond du début à la fin.' },
  long: { why: 'Endurance, économie de course et mental des longues distances.', tips: ['Départ très facile', 'Boire toutes les 20 min si plus de 1h15'], ok: 'Finir avec de la réserve.' },
  tempo: { why: 'Repousser ton seuil.', tips: ['Régulier du premier au dernier bloc'], ok: 'Blocs dans la fourchette.' },
  frac: { why: 'Développer ta VO₂max.', tips: ['Ne pas partir trop vite', 'Récup trottinée'], ok: 'Toutes les répétitions dans la fourchette.' },
  race: { why: 'Le jour J.', tips: ['Partir à ton allure, pas à celle des autres'], ok: 'Négative split.' }
};
// séance classique → étapes (lecture de la consigne : « 15 min EF », « N × Q », « récup R min », « retour au calme »)
function slClassic(s, ctx){
  const t = (s.title || '') + ' · ' + (s.detail || ''), km = s.kmPlan || s.km || 8;
  const out = { id: null, r: 0, rungs: 1, name: s.title, title: s.title, type: s.type, stim: s.type === 'long' || s.type === 'ef' ? 'endurance' : s.type === 'tempo' ? 'seuil' : s.type === 'frac' ? 'vo2' : 'specifique', ctx: ctx, steps: [] };
  const pace = s.pace ? [s.pace.lo, s.pace.hi] : null;
  if(s.type === 'ef' || s.type === 'long' || s.type === 'race'){
    out.steps = [Object.assign(sEf({ d: km * 1000 }, s.type === 'race' ? 'Course' : s.type === 'long' ? 'Sortie longue' : 'Footing'), pace ? { p: null, pace: pace } : {})];
  } else {
    const wm = t.match(/(\d+)\s*(?:-\s*\d+\s*)?min\s+(?:EF|d'échauffement)/i), wk = t.match(/(\d+(?:[,.]\d+)?)\s*km\s+EF/i), rp = typeof paParseReps === 'function' ? paParseReps(t) : null;
    const rc = t.match(/récup\s+(\d+(?:[,.]\d+)?)\s*(min|s|'|’)/i), cool = /retour au calme/i.test(t);
    out.steps.push(wk ? Object.assign(sEf({ d: parseFloat(wk[1].replace(',', '.')) * 1000 }, 'Échauffement'), { k: 'warm' }) : sW(wm ? +wm[1] : 15));
    if(rp){ const wkS = Object.assign({ k: 'work', n: 'Bloc', p: null, pace: pace }, rp.unit === 'm' ? { d: rp.q } : { s: rp.q * 60 });
      const rec = rc ? sRc(/min|'|’/.test(rc[2]) ? { s: Math.round(parseFloat(rc[1].replace(',', '.')) * 60) } : { s: +rc[1] }) : sRc({ s: 120 });
      out.steps.push(sRep(rp.n, [wkS, rec])); }
    else out.steps.push({ k: 'work', n: 'Partie principale', p: null, pace: pace, eff: s.detail });
    // retour au calme : « … · 2 km EF » en fin de consigne (2e mention de km EF), sinon « retour au calme »
    const ce = t.match(/·\s*(\d+(?:[,.]\d+)?)\s*km\s+EF\s*(?:·[^·]*)?$/i);
    if(ce && (!wk || ce.index > wk.index)) out.steps.push(Object.assign(sEf({ d: parseFloat(ce[1].replace(',', '.')) * 1000 }, 'Retour au calme'), { k: 'cool' }));
    else if(cool) out.steps.push(sC(10));
  }
  let d = 0, sec = 0; out.steps.forEach(function(x){ const m = slMeasure(x, ctx); d += m.d; sec += m.s; });
  const work = function(x){ if(x.rep) return x.steps.reduce(function(t, y){ return t + work(y); }, 0) * x.rep; return x.k === 'work' && (x.d || x.s) ? slMeasure(x, ctx).s : 0; };
  out.km = km; out.min = Math.round(sec / 60) || Math.round(km * 5.5); out.workMin = Math.round(out.steps.reduce(function(t, x){ return t + work(x); }, 0) / 60); out.text = s.detail;
  return out;
}
// texte d'une séance détaillée pour l'agenda, le Coach (étapes une par ligne)
function slStepsText(b){
  const ctx = b.ctx, lines = [];
  const one = function(x, ind){
    if(x.rep){ lines.push(ind + x.rep + ' ×'); x.steps.forEach(function(y){ one(y, ind + '   '); }); if(x.gap) lines.push(ind + '(entre les séries : ' + slStepTxt(x.gap, ctx, false) + ')'); return; }
    const pr = x.pace || slPaceOf(x, ctx), hr = slHrOf(x, ctx);
    lines.push(ind + '• ' + x.n + (x.d || x.s ? ' ' + slQ(x) : '') + (pr ? ' · ' + slPx(pr[0]) + '–' + slPx(pr[1]) + '/km' : '') + (hr ? ' · FC ' + hr[0] + '-' + hr[1] : '') + (x.eff && !pr ? ' · ' + x.eff : ''));
  };
  b.steps.forEach(function(x){ one(x, ''); });
  return lines.join('\n');
}

// ─── Fiche d'une séance faite : allure par km en barres (repris de l'écran Piste de nuit) ───
// ─── Séance faite ────────────────────────────────────────────────────────────
// barres : plus rapide = plus haute ; ligne = haut de la consigne (paceLo, s/km) si elle tombe dans la plage
function psSplitBars(splits, paceLo){
  const S = (splits || []).filter(function(x){ return x && x.sec > 0; }); if(!S.length) return null;
  const secs = S.map(function(x){ return x.sec; }), mn = Math.min.apply(null, secs), mx = Math.max.apply(null, secs), span = Math.max(1, mx - mn), best = secs.indexOf(mn);
  const hOf = function(s){ return Math.round(22 + (mx - s) / span * 78); };
  const lab = S.length <= 16 ? 'all' : 'some';
  return { n: S.length, line: paceLo && paceLo >= mn && paceLo <= mx ? hOf(paceLo) : null,
    bars: S.map(function(x, i){ return { km: x.part ? String(Math.round((i + x.part) * 10) / 10).replace('.', ',') : String(x.km || i + 1), sec: x.sec, h: hOf(x.sec), best: i === best, lab: lab === 'all' || i === best || secs[i] === mx, fast: paceLo ? x.sec <= paceLo : false }; }) };
}
const PS_RPE = ['', 'Très facile', 'Très facile', 'Facile', 'Facile', 'Modéré', 'Modéré', 'Soutenu', 'Dur', 'Très dur', 'Maximal'];
