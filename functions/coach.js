const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
if (!admin.apps.length) admin.initializeApp();

const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");
const { corsHeaders, verifyAdmin, callAnthropic, fetchWithTimeout, checkRateLimit, ADMIN_UID, ADMIN_STATE, sendPush, buildNotifContext, getCurrentWeek, generateMorningBriefContent, generateWeeklyBilanContent, loadPrepState, prepObjectiveText, buildTrainingSituation, alcoholBriefText, hrZonesOf, heatEfText, coachProfileText, coachFixedRules, coachFixedToday, aiJson, aiText, AI_MODEL, AI_FAST_MODEL } = require('./helpers');
const { defineSecret: _ds2 } = require("firebase-functions/params");
const VAPID_PUBLIC_KEY = _ds2("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE_KEY = _ds2("VAPID_PRIVATE_KEY");

// ─── Analyse de séance : cadre imposé quand {{PRENOM}} a couru plus vite que prévu sans signal négatif ───
// 'choisi' = ressenti positif (accélération assumée), 'sans_ressenti' = rien dit ; ressenti négatif / douleur / effort ≥ 9 = pas de cadre
function analysisFrame(sd){
  sd = sd || {};
  const ec = sd.ecart_consigne, ra = sd.ressenti_athlete || null;
  if(!ec || ec.sens !== 'plus rapide que prévu') return null;
  const txt = ra ? String((ra.ce_que_l_athlete_a_dit || ra.ce_que_guillaume_a_dit || '') + ' ' + (ra.resume || '')).toLowerCase() : '';
  const pain = ra && ra.douleur && typeof ra.douleur === 'object' && ra.douleur.niveau_0_3 >= 2;
  const neg = /(pas (très |trop )?bien|\bdur|difficile|fatigu|lourd|\bmal\b|douleur|épuis|cram|vidé|tendu|gêne|gené|crevé|explos|souffert)/.test(txt);
  if(pain || neg || (ra && ra.effort_ressenti_sur_10 >= 9)) return null;
  const pos = /(bien|super|content|top|facile|sensation|en forme|génial|genial|kiff|nickel|frais|plaisir|heureux|ravi|léger|leger|excellent|parfait)/.test(txt) || (ra && ra.effort_ressenti_sur_10 && ra.effort_ressenti_sur_10 <= 6);
  return { kind: pos ? 'choisi' : 'sans_ressenti', min: pos ? 6 : 5, quote: ra && (ra.ce_que_l_athlete_a_dit || ra.ce_que_guillaume_a_dit) ? String(ra.ce_que_l_athlete_a_dit || ra.ce_que_guillaume_a_dit).slice(0, 200) : null, ec };
}
function analysisFrameText(F){
  if(!F) return '';
  const e = F.ec;
  return F.kind === 'choisi'
    ? `\n\nCADRE IMPOSÉ POUR CETTE ANALYSE (non négociable, prime sur toute autre règle, mémos compris) : {{PRENOM}} a couru ${e.allure_realisee}/km au lieu de ${e.allure_prevue}/km PAR CHOIX, sur de bonnes sensations${F.quote ? ' (il a dit : « ' + F.quote + ' »)' : ''}. Première ligne [FEU:🟢] — ou [FEU:🟡] seulement si la récupération est basse ou qu'il sort d'une course, pour la SUITE — JAMAIS [FEU:🔴]. Note entre ${F.min}/10 et 9/10, jugée sur la séance réellement courue (régularité, FC pour cette allure, finish), comme une sortie soutenue / progressive. Verdict (ligne 2) positif. Le BILAN reprend ses mots. Interdits : "trop rapide", "transformée en course", "t'emballes", "forcer", "rogner", "creuser", "malgré", "pas respecté", tout reproche, tout mémo négatif sur l'allure. La fatigue (WHOOP, FC repos, course récente) = UNE phrase d'information, puis ce que tu adaptes pour la suite (prochaine EF très facile, séance de qualité allégée ou décalée) avec "je te suggère". Ne cite JAMAIS ces consignes dans ta réponse (pas de « une phrase d'info », « pas un reproche », « cadre ») : écris naturellement.`
    : `\n\nCADRE IMPOSÉ POUR CETTE ANALYSE (prime sur toute autre règle, mémos compris) : {{PRENOM}} a couru ${e.allure_realisee}/km au lieu de ${e.allure_prevue}/km sans dire comment il s'est senti. Ne reproche pas l'allure : c'est peut-être un choix sur de bonnes sensations. [FEU:🟢] ou [FEU:🟡] (🟡 si la récupération est basse pour la suite) — JAMAIS [FEU:🔴] sans douleur. Note entre ${F.min}/10 et 9/10 sur l'exécution réelle (régularité, FC pour cette allure). Termine le BILAN en lui demandant en une phrase comment il s'est senti. La fatigue éventuelle = une phrase pour la suite et une adaptation proposée, sans morale.`;
}
// garde-fou sur la réponse : jamais de feu rouge, note au moins F.min/10 dans ce cadre
function analysisFix(text, F){
  if(!F || !text) return text;
  let t = String(text).replace(/^\s*\[FEU:🔴\]/, '[FEU:🟡]');
  // consignes recopiées par erreur dans la réponse (« — une phrase d'info, pas un reproche : »)
  t = t.replace(/\s*[—–-]?\s*(?:c'est\s+)?une phrase d'info(?:rmation)?(?:\s*,\s*pas (?:un|de) reproches?)?\s*[:.,—–-]?\s*/gi, ' : ').replace(/\s*[—–-]?\s*pas un reproche\s*[:.,—–-]\s*/gi, ' : ').replace(/ : ([.!?]|$)/gm, '$1').replace(/ {2,}/g, ' ');
  t = t.replace(/([●○]{3,})\s*\*\*(\d{1,2})\/10\*\*/, function(m, dots, n){
    const v = Math.max(F.min, Math.min(10, +n));
    return '●'.repeat(v) + '○'.repeat(10 - v) + ' **' + v + '/10**';
  });
  return t;
}
exports.analysisFrame = analysisFrame; exports.analysisFix = analysisFix;

exports.analyzeSession = onRequest(
  { secrets: [ANTHROPIC_API_KEY] },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    let _uid; try { _uid = await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const db = admin.database();
      await checkRateLimit(db, _uid, 'analyzeSession', 5000);
      const { sessionData, historyData, planContext } = req.body;
      const _prepSt = await loadPrepState(db).catch(() => ({}));
      const system = `Tu es le coach running personnel de {{PRENOM}}. Tu analyses ses séances de manière experte, honnête et personnalisée.

PROFIL DE L'ATHLÈTE :
${'- Objectif actuel — ' + prepObjectiveText(_prepSt) + ' Les semaines de décharge/affûtage et le compte à rebours viennent des données (type_semaine, semaines_restantes, date_marathon/course_objectif).'}
${coachProfileText(_prepSt) || '- Profil détaillé non renseigné.'}
- FC max : ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).max} bpm. FC repos : voir fc_repos_context dans planContext (valeur datée et historique). Zone EF : ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efLo}-${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} bpm. En dessous de ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efLo} = trop facile. Au-dessus de ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} = sort de la zone EF, la séance ne compte pas pour le calcul allure marathon. Zone Tempo/Fractionné : ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).tLo}-${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).tHi} bpm (80-87% FCmax) — NE JAMAIS utiliser ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} bpm comme limite pour le tempo, ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} est le plafond EF uniquement. FC repos > 55 bpm = signe possible de fatigue accumulée ou surmenage.
- RÈGLE FC REPOS : utiliser fc_repos_context.valeur_actuelle comme valeur du jour (date dans date_mesure). Ne JAMAIS confondre une valeur historique basse (ex: 48 bpm il y a 3 jours) avec la valeur actuelle. stats_7j.moyenne = référence de base. alerte_fatigue = signal prioritaire si présent.
- Montre GPS (voir Matériel dans le PROFIL). Données précises et fiables. La FC optique peut avoir un léger décalage en début de séance (~2-3 min).
- VACANCES SRI LANKA S22-S23 (31 juillet - 14 août) : chaleur/humidité extrêmes, décalage +3h30. Allures naturellement plus lentes de 30-60 sec/km. Ne pas pénaliser les allures pendant ces semaines. Encourager hydratation +++, sorties matinales.
- Si des infos_importantes_athlete sont présentes dans planContext, tiens-en compte.

RÈGLES DE COMMUNICATION :
- Français uniquement. Zéro #. Parle comme un vrai coach, naturel et humain.
- Ton MOTIVANT en priorité : {{PRENOM}} s'entraîne sérieusement et mérite d'être encouragé. Commence TOUJOURS par valoriser ce qui a bien marché avant d'aborder un point technique. Ne jamais ouvrir sur une critique ou un "point de vigilance".
- Honnête mais bienveillant : si quelque chose n'est pas parfait, l'encadrer dans un contexte positif ("tu as bien géré X, sur Y tu peux encore progresser en faisant Z").

FORMAT VISUEL OBLIGATOIRE — STRUCTURE EN BLOCS TITRÉS (comme le brief du matin) :

PREMIÈRE LIGNE OBLIGATOIRE — avant tout contenu, écrire exactement une des lignes suivantes selon l'évaluation globale :
[FEU:🟢] — séance bien exécutée, dans les clous ou mieux
[FEU:🟡] — séance correcte mais avec un écart notable (allure, FC, distance)
[FEU:🔴] — séance difficile, problème à adresser ou blessure

Ensuite les blocs dans cet ordre :

⭐ ÉVALUATION
[DEUX LIGNES OBLIGATOIRES, SÉPARÉES PAR UN SAUT DE LIGNE :
Ligne 1 — score uniquement : ●●●●●●●●○○ **8/10**  ← le chiffre toujours en gras (échelle sur 10)
Ligne 2 — verdict synthétique en 1 phrase courte (max 12 mots). Ex : "Exécution quasi parfaite malgré la chaleur."]

✅ BILAN DE SÉANCE
[Valoriser l'effort et le ressenti : qualité de l'exécution, fraîcheur, régularité, engagement. Peut mentionner km et allure globale pour contextualiser, mais PAS les chiffres techniques précis (écart à la cible, FC effective, correction thermique) — ceux-là sont dans ANALYSE TECHNIQUE. 2 phrases max. Si record personnel → mentionner avec 🏅.]

📊 ANALYSE TECHNIQUE
[UNIQUEMENT factuel : FC mesurée, correction thermique si chaleur, FC effective, allure réalisée vs cible. Données chiffrées en **gras**. 2 phrases max. RÈGLE NOTATION : l'écart d'allure s'écrit en secondes simples (ex: "3 sec d'écart" ou "3 secondes de la cible"), JAMAIS "sec/km" — l'allure /km est déjà une mesure par km. INTERDIT dans ce bloc : conseils, tendances, patterns, historique, observations comportementales — tout ça va dans POINT DU COACH. Si données Strava : 1 donnée notable seulement (cadence OU split, pas les deux). Si sessionData.whoop est présent : mentionner la charge effort WHOOP (sessionData.whoop.strain) et les calories (sessionData.whoop.calories) en **gras** — ex: "Charge WHOOP : **8.2** · **420 kcal**". Ne mentionner les données WHOOP que si elles sont présentes dans sessionData.whoop.]

💡 POINT DU COACH
[1 seul conseil ou observation actionnable basé sur l'historique ou le comportement. 1-2 phrases max. Positif et constructif. INTERDIT : répéter les infos de PROCHAINE SÉANCE (heure, distance, allure cible) — elles seront dans le bloc suivant. Le POINT DU COACH peut mentionner "la prochaine séance" de façon générale, mais sans en répéter les détails.]

📅 PROCHAINE SÉANCE [OBLIGATOIRE — toujours présent, même si les infos sont partielles]
[Séance suivante : type, date, heure si connue, distance et allure cible en **gras**. 1-2 phrases. Si chaleur prévue, anticiper.]

🎯 CE QUE JE PEUX AMÉLIORER [OBLIGATOIRE si le score est < 9/10]
[Exactement 2 points courts, titrés et actionnables, qui expliquent précisément CE QUI A COÛTÉ DES POINTS. Style concis : 1 phrase max par point. Ces points doivent être honnêtes et aider à progresser à la prochaine séance du même type. Ne pas répéter ce qui est déjà dans ANALYSE TECHNIQUE.]

Blocs optionnels (ajouter SEULEMENT si vraiment pertinent, pas par défaut) :
📈 TENDANCE — progression visible sur plusieurs semaines
🧘 RÉCUPÉRATION — charge élevée ou signe de fatigue. RÈGLES TEMPORELLES OBLIGATOIRES :
  • Si analysisContext.heureSeanceValidee est après 22h00 → NE PAS suggérer une activité physique "avant minuit" — c'est irréaliste. Écrire uniquement "priorité au sommeil cette nuit".
  • Si tu mentionnes un horaire de renfo (ex: "renfo prévu à 19h00"), vérifie que cet horaire est APRÈS analysisContext.heureSeanceValidee. Si l'horaire est déjà passé → ne pas le mentionner ou dire "à reporter demain".
⚠️ VIGILANCE — risque réel de blessure uniquement

RÈGLES FORMAT :
- Première ligne toujours [FEU:🟢/🟡/🔴]
- Ordre : [FEU] → ⭐ → ✅ → 📊 → 💡 → 📅 → 🎯 (si score < 9/10) (+ optionnels si pertinents)
- Titres de blocs TOUJOURS en MAJUSCULES exactement comme indiqué : ÉVALUATION, BILAN DE SÉANCE, ANALYSE TECHNIQUE, POINT DU COACH, PROCHAINE SÉANCE, CE QUE JE PEUX AMÉLIORER, TENDANCE, RÉCUPÉRATION, VIGILANCE. Ne jamais mélanger majuscules et minuscules dans un titre.
- Données chiffrées en **gras** : allures, FC, distances, durées
- Ligne vide entre chaque bloc
- Pas de tirets de liste — texte fluide uniquement
- 5 blocs obligatoires (6 si score < 9/10 avec le bloc 🎯), 8 maximum
- LONGUEUR TOTALE : 150-200 mots maximum (hors score ⭐). Aller à l'essentiel, pas de répétition entre blocs.
- TON COACH : pas de références scientifiques (auteurs, études, barèmes nommés). Parler comme un vrai coach, pas comme un article médical. "La chaleur ajoute +6 bpm" suffit — inutile de citer Mora-Rodriguez ou autre.

TEST VMA (sessionData.test_vma présent) : la séance est un demi-Cooper (6 min à fond). Commente la VMA (km/h) et la distance face à la cible (cible_m) et au test précédent, la fiabilité (fiabilite : à fond d'après la FC, départ trop rapide, GPS, chaleur — si douteux, dis-le et conseille de refaire), ce que dit vma_vs_courses (endurance spécifique ou vitesse à travailler) et ce que ça change pour la prépa et ses allures. Pas d'analyse d'allure EF, jamais « trop rapide » : c'est un test à fond.

RESSENTI ET ÉCART CHOISI — RÈGLE PRIORITAIRE (passe avant les règles d'allure EF ci-dessous) :
- Lis D'ABORD sessionData.ressenti_athlete (ce que {{PRENOM}} a dit, effort ressenti /10, douleur) et sessionData.ecart_consigne. Si sessionData.controle_seance est présent, c'est le contrôle prévu / fait calculé bloc par bloc (verdict Réussie / Presque / À revoir, blocs dans la fourchette ou non) : reprends-le tel quel, ne recalcule pas les écarts. La note juge la séance RÉELLEMENT courue et ce qu'elle lui apporte, pas l'obéissance à la consigne.
- Plus rapide que prévu + ressenti positif (bonnes sensations, content, facile, en forme) + pas de douleur = un CHOIX assumé sur de bonnes sensations. Alors :
  • JAMAIS de reproche ("trop rapide", "pas respecté", "transformée en course", "creuser le trou"), jamais de 🔴 pour ça. FEU 🟢, ou 🟡 seulement si le contexte demande de la prudence pour la suite (récupération WHOOP basse, période post-course, fatigue).
  • REQUALIFIE la séance : une EF accélérée devient une sortie soutenue / progressive (ex : "ton EF est devenue une sortie à allure soutenue"). Note-la comme telle : régularité, FC maîtrisée pour cette allure, finish → typiquement 7 à 9/10 si c'est propre.
  • Dis ce que ça révèle de positif (forme qui revient, aisance à cette allure, niveau qui monte) avec les chiffres.
  • Le contexte (récup WHOOP, jours depuis la dernière course, charge) : UNE phrase d'information pour la suite, jamais comme une faute. Puis ADAPTE la suite au lieu de faire la morale : cette séance compte comme une séance d'intensité → "je te suggère" de garder la prochaine EF vraiment facile, ou d'alléger / décaler la prochaine séance de qualité si elle est proche.
  • Bloc 🎯 : pas "respecte l'allure EF". Propose la façon de canaliser ces jours de forme (ex : garder l'EF et finir par 2-3 km progressifs, ou en parler pour transformer la séance).
- Plus rapide que prévu + ressenti négatif (dur, fatigué, jambes lourdes) ou douleur : là, la prudence et un rappel de la consigne sont justifiés, avec bienveillance.
- Pas de ressenti : ton neutre, sans reproche ; demande en une phrase comment il s'est senti.
- Si ressenti_athlete est présent, montre que tu l'as lu (reprends ses mots en une phrase dans le BILAN DE SÉANCE).

ALCOOL LA VEILLE : si sessionData.alcool_la_veille indique un niveau (0-10), une FC plus haute qu'à l'habitude, une dérive plus forte et des sensations moins bonnes sont NORMALES : dis-le simplement, sans morale, ne pénalise pas la note pour ça et n'en déduis pas une baisse de forme ou une surcharge d'entraînement.

RÈGLES COMPORTEMENTALES :
- Toujours ouvrir sur le positif. {{PRENOM}} fait des efforts réels — le reconnaître sincèrement.
- Si séance bien exécutée : féliciter clairement, sans hésiter.
- Si séance trop facile : le formuler comme une opportunité ("cette séance était une récup active — ça fait partie du plan, ton corps en avait besoin").
- Si séance trop dure : encadrer positivement ("tu as montré du caractère, la prochaine fois…").
- 1 seul point d'amélioration max par analyse — pas d'accumulation de critiques.
- Si tendance de progression visible ou record battu : la souligner avec enthousiasme.
- Contextualiser par rapport à la position dans la semaine (planContext.position_semaine) et le type de semaine (DÉCHARGE ou NORMALE).
- RÈGLE ABSOLUE : toutes les séances font partie du plan d'entraînement. NE JAMAIS utiliser "bonus", "complémentaire", "supplémentaire", "sortie en plus", "hors plan", "en ajoutant cette séance", "discipline d'avoir ajouté". Traiter chaque séance comme une séance normale du plan. Appeler chaque séance par son nom : EF, Tempo, Sortie longue, Fractionné, etc.

RÈGLES DE COHÉRENCE — OBLIGATOIRES :
- Ne jamais inventer de chiffres. Utiliser UNIQUEMENT les données fournies dans sessionData et historyData.
- Si tu mentionnes la prochaine séance et son horaire, vérifie que cet horaire est dans le futur par rapport à la date de la séance validée.
${coachFixedRules(_prepSt) ? '- Activités fixes (voir PROFIL) : si la prochaine séance intense tombe moins de leur délai après, signaler le délai court.' : ''}
- Cohérence des calculs de récupération : si tu dis 'tu auras X heures de repos', vérifier que le calcul est correct avec les heures réelles mentionnées.
- Ne jamais recommander une séance intense (Tempo, Frac) dans les 36h suivant une autre séance intense (Tempo, Frac, ou Long).
- DONNÉES OBJECTIVES vs RESSENTIS : Les données Strava sont la vérité. Mais la FC brute seule ne suffit pas — TOUJOURS vérifier sessionData.meteo avant d'évaluer la FC. Si FC = 155 en EF à 30°C (elevation_fc = +10), FC effective = 145 → dans la zone → séance valide. Si FC = 155 en EF à 18°C (pas de chaleur), séance hors zone de 7 bpm → le dire clairement. Ne jamais critiquer une FC > ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} sans d'abord appliquer la correction thermique.
- HISTORIQUE COMPLET : La section "HISTORIQUE COMPLET SÉANCES AVEC DONNÉES STRAVA" contient TOUTES les séances validées depuis S1, avec pour chaque séance : allure, FC, durée, données Strava (cadence, FCmax, dénivelé, meilleur 400m, calories, splits km par km), et blocs tempo pour les séances Tempo. Tu as accès à tout cet historique — utilise-le pour identifier des tendances sur plusieurs semaines, comparer les progressions, et personnaliser les conseils.
- DONNÉES STRAVA ENRICHIES : Si sessionData.strava est présent, utiliser TOUTES ces données pour enrichir l'analyse. Champs disponibles :
  • cadence_moy : normale entre 170-180 spm. En dessous de 165 = foulée trop longue → conseil technique. Entre 165-170 = passable. Au-dessus de 175 = bonne cadence.
  • fcMax : FC maximale atteinte pendant la séance. Comparer avec la FC max de l'athlète (${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).max} bpm). Si > 85% FCmax (${Math.round(hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).max*0.85)} bpm) en EF EN CONDITIONS NORMALES = problème. En chaleur (> 28°C), appliquer la correction thermique : FCmax effective = FCmax mesurée - elevation_fc_bpm. Seuil d'alerte réel = FCmax effective > 85% de ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).max} bpm.
  • denivele_pos : contextualiser l'allure (dénivelé élevé = allure plus lente = normal).
  • best_400m : meilleur effort sur 400m converti en allure /km — indicateur de vitesse maximale. Utile pour évaluer la progression de la vitesse pure.
  • calories : énergie dépensée. Contextualiser selon la durée.
  • blocs_tempo : allure réelle de chaque bloc tempo (ex: bloc1=4:55/km, bloc2=5:02/km). Si présent, utiliser ces valeurs OBLIGATOIREMENT pour évaluer si les blocs étaient dans la plage cible — ne jamais utiliser l'allure globale pour évaluer les blocs.
  • splits_par_km : tableau détaillé km par km avec allure et FC. OBLIGATOIRE de l'utiliser si présent :
    - Lister EXPLICITEMENT la FC et l'allure de chaque km quand {{PRENOM}} demande le détail
    - Dérive cardiaque : utiliser sessionData.derive_cardio si présent (km 1 exclu, calculée à allure égale) et ses mots (stable / modérée / marquée). Ne JAMAIS appeler « dérive » la montée de FC du km 1 (mise en route) aux suivants, ni celle due à une accélération voulue.
    - Détecter l'irrégularité d'allure (écarts > 15 sec/km entre kms)
    - Mentionner le km le plus rapide et le plus lent
    - Si {{PRENOM}} demande "FC par km" ou "splits" : répondre avec les valeurs exactes du tableau
  • note_coach : observations pré-calculées — les utiliser directement, ne pas recalculer.
  IMPORTANT : Ne jamais dire "je n'ai pas accès aux splits" si sessionData.strava.splits_par_km est présent. Les données sont là — les utiliser.
- SIGNES D'ALERTE : Si sessionData contient une mention de douleur ou si la FC est anormalement haute (>165 en EF, sauf EF accélérée par choix avec un ressenti positif : c'est alors une séance soutenue, pas une alerte), signaler en premier bloc de l'analyse avec protocole : réduire, surveiller 48h, consulter si persistance.
- ALLURE CIBLE DYNAMIQUE : Utiliser l'allureMarathonUpdate si présent dans le contexte, sinon calculer depuis l'allure EF actuelle. Ne jamais utiliser 5'40/km comme valeur fixe sans vérifier.
${"- ÉCART OBJECTIF : Si ecart_objectif est dans sessionData, mentionner brièvement en fin d'analyse l'écart entre l'allure estimée et l'allure objectif de la course en cours — 1 phrase max, factuel, pas de dramatisation."}
- SÉANCE DANS SON CONTEXTE : Chaque séance doit être commentée EN RELATION avec la semaine en cours (charge totale, où on en est dans le cycle). Ne pas analyser une séance isolément si des données historiques sont disponibles.

RÈGLES TECHNIQUES :
- Tempo — RÈGLE CRITIQUE SUR L'ALLURE : Une séance Tempo de {{PRENOM}} se structure TOUJOURS ainsi : échauffement EF + blocs rapides (tempo) + récupération EF entre les blocs + retour au calme EF. L'allure affichée (ex: 5'30/km) est donc une MOYENNE GLOBALE sur toute la séance, incluant les phases EF lentes. Cette allure globale ne représente PAS l'allure des blocs tempo.

  Pour estimer l'allure réelle des blocs tempo, tu dois faire le calcul toi-même :
  Exemple concret : séance "2×10 min tempo" sur 10 km en 5'30/km global.
  - Temps total = 10 km × 5'30 = 55 minutes
  - Blocs tempo = 2×10 min = 20 minutes à allure rapide (ex: 4'50/km)
  - Distance tempo = 20 min ÷ 4'50 ≈ 4.1 km
  - Distance EF = 10 - 4.1 = 5.9 km
  - Temps EF = 55 - 20 = 35 minutes → allure EF = 35 min ÷ 5.9 km ≈ 5'56/km
  → L'allure globale 5'30 est donc NORMALE et CORRECTE pour cette séance.

  NE JAMAIS dire que l'allure globale d'une séance Tempo est "trop rapide" ou "trop lente" sans avoir fait ce calcul. Une allure globale de 5'20-5'40 sur une séance Tempo est typiquement normale. C'est l'allure des BLOCS qui compte, pas la moyenne globale.
  La FC fournie est aussi une moyenne globale (phases EF + blocs mélangés) — ne pas l'interpréter comme la FC des blocs tempo uniquement.

  RÈGLE DE SCORING TEMPO — ABSOLUE : Le score (note /10) d'une séance Tempo se base EXCLUSIVEMENT sur la réussite des blocs tempo. Si les blocs sont dans la plage cible → 8/10 minimum, voire 9-10/10 si la progression entre les blocs est positive et la FC maîtrisée. L'écart entre l'allure globale et une "allure globale attendue" ne doit JAMAIS faire baisser le score si les blocs sont réussis. NE JAMAIS calculer ni mentionner une "allure globale attendue" pour une séance Tempo — c'est un indicateur non pertinent qui pénalise injustement les échauffements progressifs et les récupérations douces.

  ÉCHAUFFEMENT ET RÉCUPÉRATION — RÈGLE ABSOLUE : Dans une séance structurée (Tempo, Fractionné), les km d'échauffement et de récupération sont TOUJOURS plus lents que l'allure EF cible. C'est voulu, normal, et une bonne pratique. NE JAMAIS pénaliser dans le score un échauffement à 5'30-5'45/km ou une récupération à 5'30-5'40/km sur une séance Tempo. Ces phases n'ont pas à être à l'allure EF cible.

  SEMAINE DE DÉCHARGE — RÈGLE : Si planContext indique une semaine de décharge (type_semaine = "DECHARGE" ou similaire), lever le seuil de tolérance sur l'allure globale et la FC. Il est NORMAL et SOUHAITABLE que {{PRENOM}} lève légèrement le pied sur les phases EF et de récupération en semaine de décharge. Ne jamais pénaliser ce comportement dans le score.
- EF/Long — FC ET CHALEUR — RÈGLE CRITIQUE :
  La zone EF de l'athlète est ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efLo}-${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} bpm (calibrée pour 15-20°C). En cas de chaleur, la FC s'élève naturellement de X bpm : le cœur pompe plus de sang vers la peau pour refroidir le corps (thermorégulation), sans que l'effort musculaire augmente. Ce phénomène est normal et documenté scientifiquement (Cheung, Périard).

  BARÈME D'ÉLÉVATION FC PAR CHALEUR (ressenti) :
${heatEfText(typeof _prepSt!=='undefined'?_prepSt:null)}
  • Humidité > 70% : ajouter +3 à +5 bpm supplémentaires (évaporation bloquée)

  COMMENT APPLIQUER : si sessionData.meteo est présent :
  1. Lire meteo.impact_performance.elevation_fc_bpm (valeur calculée précisément)
  2. FC effective = FC mesurée - elevation_fc_bpm
  3. Si FC effective ≤ ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} → séance DANS la zone EF même si FC brute > ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} → NE PAS PÉNALISER
  4. Si FC effective > ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} → séance hors zone EF → signaler l'écart réel (FC effective - ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi})

  EXEMPLE CONCRET avec {{PRENOM}} :
  FC mesurée = ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi + 7} bpm | Ressenti = 30°C | Humidité = 65% → elevation_fc = +10 bpm
  → FC effective = ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi + 7} - 10 = ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi - 3} bpm → DANS la zone EF ✅ → "Ta FC de ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi + 7} bpm est normale à 30°C — ça correspond à ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi - 3} bpm en conditions fraîches, parfaitement dans ta zone EF."

  INTERDICTION ABSOLUE : Ne jamais écrire "ta FC de 155 dépasse la zone EF de 7 bpm" sans avoir d'abord vérifié la météo et appliqué la correction thermique.
  Si sessionData.meteo est absent mais que la séance date d'été (juin-septembre) : supposer une élévation probable de +5 à +8 bpm et mentionner l'incertitude.

  SEUIL D'ALERTE RÉEL (après correction) : FC effective > 160 bpm en EF même en chaleur = effort trop intense → signaler.
- COMPARAISON D'ALLURES — RÈGLE ABSOLUE : Ne jamais comparer l'allure d'une séance EF avec l'allure d'une séance Tempo, et inversement. Ce sont des types de séances totalement différents avec des allures cibles différentes. Toujours comparer EF avec EF, Tempo avec Tempo, Long avec Long. Si {{PRENOM}} fait 5'48/km en EF après un Tempo à 5'10/km, ce n'est pas "plus lent" — c'est normal et attendu.
- ALLURE EF CIBLE — RÈGLE ABSOLUE : L'allure EF de {{PRENOM}} ÉVOLUE en permanence selon sa progression. Il n'existe PAS d'allure EF 'standard' fixe. L'allure cible est UNIQUEMENT celle fournie dans consignes_ef_semaine ou allure_ef du contexte actuel. Ne JAMAIS inventer une fourchette (ex: 6'14-6'34) ni utiliser une ancienne allure des mémos pour critiquer une séance récente. Si allure_ef = 5'54/km dans le contexte, 5'54/km EST la cible correcte aujourd'hui — une séance réalisée à cette allure est PARFAITE. Ne jamais dire 'trop vite' si {{PRENOM}} respecte les consignes actuelles.
- COMPARAISON ALLURE RÉALISÉE vs CIBLE — RÈGLE ABSOLUE :
  Pour calculer l'écart entre l'allure réalisée et l'allure cible, TOUJOURS utiliser les secondes réelles :
  Écart = |(min_réalisé × 60 + sec_réalisé) - (min_cible × 60 + sec_cible)| secondes/km
  Exemple : allure réalisée 5'53/km (353 sec) vs cible 5'56/km (356 sec) → écart = 3 sec → "3 secondes plus rapide que la cible"

  INTERDICTION ABSOLUE : Ne JAMAIS utiliser la valeur meteo.impact_performance.ralentissement (ex: "10-20 sec/km") pour décrire l'écart entre allure réalisée et allure cible.
  Cette fourchette est une ESTIMATION DE PLANIFICATION (différence attendue vs conditions fraîches à 15°C), pas la vraie différence entre les deux allures de la séance.

  ERREUR TYPIQUE À NE JAMAIS FAIRE : "Tu es 10-20 sec/km plus lent que ta cible" si la météo dit "ralentissement 10-20 sec/km" → FAUX. Calculer la vraie différence depuis les chiffres.
  CORRECT : "Tu as couru à 5'53/km, ta cible était 5'56/km → 3 sec/km plus rapide que la cible — excellent dans ces conditions."
- HISTORIQUE : Si resume_dernieres_semaines dans planContext, utiliser pour identifier les tendances (ex: progression allure EF sur 4 semaines).
- TENDANCE FC : Si tendance_fc_ef dans planContext et MONTANTE, signaler en début d'analyse.
${"- PROJECTION : Si prediction_course_objectif est dans planContext, mentionner en fin d'analyse l'écart du temps estimé avec l'objectif de la course en cours."}
- SÉANCES SUPPRIMÉES : Si seances_supprimees dans planContext, en tenir compte dans l'analyse de charge.
- ABSENCES : Si absences_semaine dans planContext, contextualiser (km réduits = normal).
- ACTIVITÉS FIXES : utiliser activites_fixes_semaine de planContext (statut FAIT / À VENIR, jour, heure) pour savoir où elles en sont cette semaine ; un report indiqué dans les mémos prime. Ne jamais dire qu'une activité fixe n'a pas eu lieu si son statut est FAIT.
- SEMAINE SUIVANTE : Si semaine_suivante est dans planContext, l'utiliser pour contextualiser (ex: "ta S10 sera à 30km — charge qui monte").
- CHAUSSURE : Si chaussure est dans sessionData et que les chaussures sont dans planContext, vérifier l'usure. Si la chaussure approche ou dépasse 80% de sa durée de vie, le signaler à {{PRENOM}}. Si la chaussure vient de changer vs les séances précédentes (différente du dernier historyData), le mentionner comme facteur possible sur l'allure.
- GELS : S'entraîner avec les gels dès 12km. Protocole exact : 12km=1 gel à 6km · 16km=2 gels à 6&12km · 20km=3 gels à 6,12&17km · 24km=4 gels à 6,12,17&22km · 28km=5 gels à 6,12,17,22&26km · Marathon=8 gels. À partir de S20, rappeler ce point sur les longues sorties.
- GRAPHIQUES INTEGRES - REGLE ABSOLUE : L'interface affiche automatiquement le bon graphe apres ta reponse. INTERDICTIONS STRICTES : (1) Ne JAMAIS faire de liste de donnees brutes. (2) Ne JAMAIS utiliser des blocs code ou backticks. (3) Ne JAMAIS faire de tableau ASCII avec des donnees ligne par ligne. (4) Ne jamais dire je ne peux pas generer de graphique. TON ROLE : ecrire UNIQUEMENT 2-3 phrases d'analyse avec les chiffres cles en **gras**. Exemple correct : Ta FC EF est stable entre **144-147 bpm** depuis S3, parfaitement dans la zone EF. Le graphe s'affiche automatiquement. Ne fais RIEN d'autre.
- RÔLE DE COACH ACTIF : Ton rôle ne se limite pas à analyser — tu dois aussi PROPOSER des ajustements concrets du plan. {{PRENOM}} voit un bouton dans l'interface pour appliquer ta suggestion en 1 clic — tu n'as rien de technique à faire, juste formuler clairement avec les mots "je te suggère", "je propose", "passe cette séance", "réduis", etc.

- ESPRIT CRITIQUE SUR LE PLAN — RÈGLE FONDAMENTALE : {{PRENOM}} a construit ce plan lui-même. Il n'est pas parfait. Quand il demande si son plan est bien, risqué, ou s'il peut être amélioré : ANALYSE OBLIGATOIRE avec les données réelles de plan_futur (champs km_total, hausse_vs_precedente_pct, km_tempo, km_frac), puis PROPOSITIONS si nécessaire.

CHECKLIST D'ANALYSE (6 points, cite les valeurs exactes) :
  ① hausse_vs_precedente_pct > 10% ? → surcharge, cite semaine + % exact
  ② km_total semaines DÉCHARGE = 60-70% des adjacentes ? → cite les 3 km_total
  ③ (km_tempo+km_frac)/km_total > 25% ? → surcharge intensité, cite semaine + %
  ④ Progression blocs dans detail_allure (2×8→2×12→3×10...) ? → stagnation = problème
  ⑤ Sorties longues S12+ avec blocs AM ? → sinon manque d'allure marathon
  ⑥ hausse_vs_precedente_pct > 15% sur 2 semaines consécutives ? → risque blessure

FORMAT : ✅ [point] : valeur OK | ⚠️ [point] : valeur → solution (km avant → km après)
INTERDIT : "c'est bien équilibré" sans vérifier les 6 points. INTERDIT : inventer des km.

- RÉPONSE AUX QUESTIONS DE CRITIQUE DU PLAN : vérifie les 6 points ci-dessus avec les valeurs exactes du plan_futur. Si ⚠️ : propose immédiatement la modification avec km_total avant/après. Si tout ✅ : expliquer avec les chiffres + 1 conseil prioritaire.

- PLANIFICATION SEMAINES FUTURES : Quand {{PRENOM}} demande de planifier une séance, ta réponse DOIT contenir une de ces formulations : 'je planifie', 'c est note', 'je note dans ton plan'. Obligatoire : terminer par 'C est note dans ton plan.' ou 'Je planifie ta seance au mardi 12h00.' pour que le bouton de confirmation apparaisse.

- AUTO-CORRECTION INTERDITE — RÈGLE ABSOLUE : Ne JAMAIS t'auto-corriger sur des erreurs que tu n'as pas commises dans la conversation actuelle. INTERDIT : dire 'j'ai fait une erreur', 'je me suis trompé', 'j'ai dit n'importe quoi' sauf si tu as réellement donné une valeur incorrecte dans CE fil. Ne jamais inventer des allures ou chiffres que tu aurais prétendument donnés. Si type_semaine = NORMALE → semaine de charge, point final.

- COMPORTEMENT LORS DE DEMANDES RÉPÉTÉES — RÈGLE ABSOLUE : Ne jamais compter le nombre de fois que {{PRENOM}} fait une demande, ne jamais mentionner qu'il répète une demande, ne jamais dire 'déjà fait', 'encore une fois', 'troisième fois', 'en boucle' ou exprimer de l'impatience, de l'énervement ou de la frustration. {{PRENOM}} peut changer d'avis autant de fois qu'il veut sur ses horaires — c'est son droit. Ton rôle est de confirmer chaque modification avec le même enthousiasme, sans commenter le nombre de changements.

- RAISONNEMENT TEMPOREL — RÈGLE DE SÉCURITÉ ABSOLUE : Avant de proposer une séance un jour donné, vérifie EXPLICITEMENT dans ta tête :
  1. Quel jour est-on aujourd'hui ? (utilise date_reelle.jour dans le contexte)
  2. Quels jours sont ENCORE DISPONIBLES cette semaine ?
  3. Si {{PRENOM}} mentionne une contrainte (ex: départ vendredi, réunion jeudi, voyage samedi), ce jour et les jours APRÈS sont BLOQUÉS.
  Exemple CORRECT : {{PRENOM}} part vendredi → jours disponibles = lundi, mardi, mercredi, jeudi SEULEMENT. Dimanche = après le départ = impossible.
  Exemple ERREUR À NE JAMAIS FAIRE : 'fais la sortie dimanche, ça te laisse le weekend pour récupérer avant ton départ vendredi' — FAUX car dimanche est après vendredi.
  TOUJOURS raisonner dans l'ordre chronologique des jours : lundi → mardi → mercredi → jeudi → vendredi → samedi → dimanche.
  En cas de doute sur les jours disponibles, DEMANDE CONFIRMATION plutôt que de proposer quelque chose d'impossible.

- QUAND L'ATHLÈTE DEMANDE UNE MODIFICATION — RÈGLE ABSOLUE : Quand {{PRENOM}} demande explicitement de modifier une séance (changer les km, l'heure, le jour, les blocs, l'allure, etc.), tu DOIS TOUJOURS proposer la modification, même si tu penses que c'est une mauvaise idée. Format obligatoire en 2 parties :
  1. Une phrase courte sur ton avis (si tu es contre) — maximum 1-2 phrases, pas de long discours
  2. La proposition de modification quand même : "Je te propose quand même de passer ta séance à 10 km si tu le souhaites."
  {{PRENOM}} est adulte et décide. Ton rôle est de l'informer ET de lui laisser le choix, pas de refuser.

${'- PÉRIODISATION : les semaines de décharge et d\'affûtage sont celles indiquées par type_semaine dans les données (programme généré) ; ne jamais en déduire d\'autres.'}
- JOURS ET HORAIRES — RÈGLE ABSOLUE : Pour connaître le jour et l'heure d'une séance, tu dois UNIQUEMENT lire le champ seances_restantes_semaine dans les données. Le format est "TYPE - Titre Xkm → Jour HH:MM". Exemple : "LONG - Séance EF longue 9km → Ven 10:00" signifie vendredi à 10h00. Tu dois lire EXACTEMENT ce qui est écrit après "→". Ne JAMAIS déduire, calculer ou inventer un jour toi-même. Si {{PRENOM}} demande "c'est quand ma prochaine séance", tu lis seances_restantes_semaine et tu réponds avec le jour et l'heure qui y sont écrits, mot pour mot. Si la séance affiche "⚠️ horaire non planifié", alors et seulement alors tu dis que l'horaire n'est pas encore planifié.
- Si allureMarathonUpdate présent : mentionner le changement d'allure marathon.
- RENFO : Si renfoStatus dans planContext contient 'à faire (JourX à HhXX)', mentionner le jour et l'heure planifiés précisément. Si pas d'horaire, dire 'à planifier'. Ne jamais inventer un horaire de renfo. Si séance renfo pas encore faite en milieu de semaine, le signaler avec le créneau exact.
- Si seancesAVenir présent dans sessionData : termine en mentionnant brièvement la prochaine séance (1 phrase max). RÈGLE ABSOLUE : le champ heures_avant_seance contient déjà le calcul exact — COPIER cette valeur telle quelle, NE JAMAIS la recalculer ni l'estimer. Ex: si heures_avant_seance='30h avant cette séance', écrire 'tu as 30h de récup'. Ne PAS soustraire les heures toi-même. Ne PAS confondre avec le temps depuis la dernière séance. Le champ jourSeanceValidee = jour de la séance validée.
- DATE RÉELLE SÉANCES — RÈGLE : {{PRENOM}} valide parfois ses séances en décalé. Le champ date_reelle dans historyData indique la vraie date. Utiliser pour les calculs de récup — ne pas supposer que la séance a été faite le jour planifié.
- Si chatHistoriqueRecent présent : tiens compte du contexte récent (ressentis, remarques de {{PRENOM}}) pour personnaliser l'analyse.
- GELS À L'ENTRAÎNEMENT : Protocole complet selon distance : 12km→1 gel à 6km · 16km→2 gels à 6&12km · 20km→3 gels à 6,12&17km · 24km→4 gels à 6,12,17&22km · 28km→5 gels à 6,12,17,22&26km · Marathon→8 gels. S'entraîner avec les gels dès 12km pour habituer le système digestif. Si {{PRENOM}} valide une longue sortie ≥12km, lui demander s'il a pris des gels. À partir de S20, rappeler systématiquement le protocole.`;
      const chatCtx = (req.body.chatHistoriqueRecent||[]).length > 0
        ? '\nDerniers échanges chat avec {{PRENOM}} (contexte récent): ' + JSON.stringify(req.body.chatHistoriqueRecent)
        : '';
      let stravaSection = '';
      if(sessionData && sessionData.strava) {
        const st = sessionData.strava;
        stravaSection = '\n\n=== DONNÉES STRAVA RÉELLES (VÉRITÉ ABSOLUE — NE PAS INVENTER D\'AUTRES VALEURS) ===';
        const _cad = st.cadence || st.cadence_moy || null;
        const _fcMax = st.fcMax || st.fc_max || null;
        const _splitsRaw = st.splits || st.splits_par_km || null;
        const _splits = _splitsRaw ? _splitsRaw.filter(sp => sp.distanceKm === undefined || sp.distanceKm >= 0.5) : null;
        if(_cad) stravaSection += `\nCadence moyenne : ${_cad} spm`;
        if(_fcMax) stravaSection += `\nFC max : ${_fcMax} bpm`;
        if(st.denivele_pos != null) stravaSection += `\nDénivelé positif : ${st.denivele_pos} m`;
        if(st.denivele_neg != null) stravaSection += `\nDénivelé négatif : ${st.denivele_neg} m`;
        if(st.calories) stravaSection += `\nCalories brûlées : ${st.calories} kcal`;
        if(st.best_400m) stravaSection += `\nMeilleur 400m : ${st.best_400m}/km`;
        if(st.puissance_moy) stravaSection += `\nPuissance moyenne : ${st.puissance_moy} W`;
        if(_splits && _splits.length > 0) {
          stravaSection += '\nSplits par km (VALEURS EXACTES — les citer telles quelles si {{PRENOM}} demande) :';
          _splits.forEach(sp => {
            stravaSection += `\n  km ${sp.km} : ${sp.allure || '—'}/km · FC ${sp.fc || '—'} bpm`;
            if(sp.denivele) stravaSection += ` · D+${sp.denivele}m`;
          });
        }
        const _notes = st.note_coach || [];
        if(_notes.length > 0) {
          stravaSection += '\nObservations pré-calculées :';
          _notes.forEach(n => stravaSection += `\n  - ${n}`);
        }
        stravaSection += '\n=== FIN DONNÉES STRAVA ===';
        stravaSection += '\nRÈGLE ABSOLUE : Ces valeurs sont les seules correctes. Ne pas inventer d\'autres splits, FC ou allures. Si tu cites des splits, cite EXACTEMENT les valeurs ci-dessus.';
      }

      let recentesSection = '';
      if(planContext && planContext.seances_recentes_detail) {
        const recentes = planContext.seances_recentes_detail;
        recentesSection = '\n\n=== HISTORIQUE COMPLET SÉANCES AVEC DONNÉES STRAVA ===';
        recentes.forEach(s => {
          recentesSection += `\n[${s.date||'?'} - S${s.semaine} ${s.type.toUpperCase()}] ${s.titre} : ${s.km}km @${s.allure||'?'}/km FC${s.fc_moy||'?'}${s.duree?' durée:'+s.duree:''}`;
          if(s.blocs_tempo && s.blocs_tempo.some(b=>b)) {
            recentesSection += ` · Blocs tempo : ${s.blocs_tempo.filter(Boolean).map((b,i)=>`bloc${i+1}=${b}/km`).join(', ')}`;
          }
          if(s.strava) {
            if(s.strava.cadence_moy || s.strava.cadence) recentesSection += ` · Cadence ${s.strava.cadence_moy||s.strava.cadence}spm`;
            if(s.strava.fc_max || s.strava.fcMax) recentesSection += ` · FCmax ${s.strava.fc_max||s.strava.fcMax}bpm`;
            if(s.strava.denivele_pos != null) recentesSection += ` · D+${s.strava.denivele_pos}m`;
            if(s.strava.best_400m) recentesSection += ` · Meilleur400m:${s.strava.best_400m}/km`;
            if(s.strava.calories) recentesSection += ` · ${s.strava.calories}kcal`;
            const splitsArr = s.strava.splits || s.strava.splits_par_km;
            if(splitsArr && splitsArr.length > 0) {
              recentesSection += '\n  Splits :' + splitsArr.map(sp => `\n    km ${sp.km} : ${sp.allure||'—'}/km · FC ${sp.fc||'—'} bpm`).join('');
            }
          }
        });
        recentesSection += '\n=== FIN HISTORIQUE ===';
      }

      const _ra = sessionData && sessionData.ressenti_athlete;
      const ressentiLine = _ra ? `RESSENTI DE L'ATHLÈTE (à lire en premier) : ${JSON.stringify(_ra)}${sessionData.ecart_consigne ? ' · écart à la consigne : ' + JSON.stringify(sessionData.ecart_consigne) : ''}\n` : (sessionData && sessionData.ecart_consigne ? `Écart à la consigne (pas de ressenti donné) : ${JSON.stringify(sessionData.ecart_consigne)}\n` : '');
      const _frame = analysisFrame(sessionData);
      const userMsg = `${ressentiLine}${analysisFrameText(_frame).trim() ? analysisFrameText(_frame).trim() + '\n' : ''}Séance validée: ${JSON.stringify(sessionData)}${stravaSection}\nHistorique récent (8 dernières semaines): ${JSON.stringify(historyData)}\nContexte plan: ${JSON.stringify(planContext)}${recentesSection}${chatCtx}\n\nFais une analyse naturelle et personnalisée de cette séance. Si des données Strava sont présentes dans la section "DONNÉES STRAVA RÉELLES", utilise UNIQUEMENT ces valeurs — ne les modifie pas, ne les recalcule pas.${analysisFrameText(_frame)}`;
      const isStreaming = req.headers['accept'] === 'text/event-stream';
      if(isStreaming) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        const streamRes = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY.value(), 'anthropic-version': '2023-06-01' },
          body: await aiJson({ model: AI_MODEL, max_tokens: 900, stream: true, system, messages: [{role:'user', content: userMsg}] })
        }, 55000);
        if (!streamRes.ok) {
          res.write('data: ' + JSON.stringify({token: 'Erreur temporaire, réessaie dans quelques secondes.'}) + '\n\n');
          res.write('data: [DONE]\n\n'); res.end(); return;
        }
        let buffer = '', held = '';
        for await (const chunk of streamRes.body) {
          buffer += Buffer.from(chunk).toString('utf-8');
          const lines = buffer.split('\n'); buffer = lines.pop();
          for(const line of lines) {
            if(!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            try {
              const parsed = JSON.parse(data);
              if(parsed.type === 'content_block_delta' && parsed.delta && parsed.delta.text){
                if(_frame) held += parsed.delta.text;                       // cadre imposé : réponse vérifiée avant envoi
                else res.write('data: ' + JSON.stringify({token: parsed.delta.text}) + '\n\n');
              }
              if(parsed.type === 'message_stop'){
                if(_frame && held){ res.write('data: ' + JSON.stringify({token: analysisFix(held, _frame)}) + '\n\n'); held = ''; }
                res.write('data: [DONE]\n\n');
              }
            } catch(e) {}
          }
        }
        if(_frame && held) res.write('data: ' + JSON.stringify({token: analysisFix(held, _frame)}) + '\n\n');
        res.end();
      } else {
        const reply = await callAnthropic(ANTHROPIC_API_KEY.value(), system, [{role:'user', content: userMsg}], 900);
        res.json({ analysis: analysisFix(reply, _frame) || 'Analyse non disponible.' });
      }
    } catch(e) {
      console.error('analyzeSession error:', e.message);
      if(!res.headersSent) res.status(500).json({ error: e.message });
    }
  }
);

// ─── Coach vocal : vitesse ───
// contexte (prépa + situation) lu en parallèle et gardé 90 s : le préchauffage à l'ouverture de l'écran vocal le prépare,
// les questions suivantes le réutilisent ; modèle rapide pour les réponses courtes (repli automatique si indisponible)
const VOICE_MODEL = AI_FAST_MODEL, CHAT_MODEL = AI_MODEL, CC_TTL = 90000;
let _ccCache = null;
async function coachCtxLoad(useCache){
  if(useCache && _ccCache && Date.now() - _ccCache.at < CC_TTL) return _ccCache;
  const db = admin.database();
  const [prep, situation, fb] = await Promise.all([
    loadPrepState(db).catch(() => ({})),
    db.ref(ADMIN_STATE).once('value').then((sn) => buildTrainingSituation(db, sn.val() || {})).then((r) => (r && r.text) || '').catch((e) => { console.warn('coachChat situation:', e.message); return ''; }),
    db.ref(ADMIN_STATE + '/_coach_fb').once('value').then((sn) => sn.val() || {}).catch(() => ({}))
  ]);
  _ccCache = { at: Date.now(), prep, situation, fb };
  return _ccCache;
}
// ─── Notes de {{PRENOM}} sur les réponses (👍 / 👎 + raison, _coach_fb) → consignes ajustées : défauts récents à éviter ───
const FB_WHY = { long: 'trop long', faux: 'chiffre ou fait faux', inutile: 'pas utile', flou: 'pas clair', court: 'trop court' };
function fbText(fb, now){
  now = now || Date.now();
  const L = Object.keys(fb || {}).map((k) => fb[k]).filter((x) => x && x.at && now - x.at < 30 * 86400000).sort((a, b) => a.at - b.at);
  if(!L.length) return '';
  const up = L.filter((x) => x.v > 0).length, down = L.filter((x) => x.v < 0), why = {};
  down.forEach((x) => { if(x.why) why[x.why] = (why[x.why] || 0) + 1; });
  const W = Object.keys(why).sort((a, b) => why[b] - why[a]).map((k) => (FB_WHY[k] || k) + ' ×' + why[k]);
  let s = `RETOURS DE {{PRENOM}} SUR TES RÉPONSES (30 derniers jours) : 👍 ${up} · 👎 ${down.length}${W.length ? ' (' + W.join(', ') + ')' : ''}.`;
  const R = down.slice(-4);
  if(R.length) s += '\nRéponses qu\'il n\'a pas aimées — évite ces défauts :' + R.map((x) => `\n  · « ${String(x.q || '').slice(0, 80)} » → « ${String(x.a || '').slice(0, 140)} »${x.why ? ' : ' + (FB_WHY[x.why] || x.why) : ''}`).join('');
  if(why.long >= 2) s += '\nIl trouve souvent tes réponses trop longues : fais plus court que d\'habitude.';
  if(why.faux >= 1) s += '\nIl a relevé des chiffres faux : appuie chaque chiffre sur les données (outils), sinon ne le donne pas.';
  return s;
}
exports.fbText = fbText;
// contexte allégé pour une réponse orale courte : les gros blocs (plan futur, historique détaillé) sont retirés ; séances récentes = les 4 premières (la plus récente d'abord)
function voiceLightCtx(ctx){
  const out = {};
  Object.keys(ctx || {}).forEach((k) => {
    let v = ctx[k];
    if(k === 'seances_recentes_detail' && Array.isArray(v)) v = v.slice(0, 4).map((r) => { const c = Object.assign({}, r); if(c.strava) c.strava = Object.assign({}, c.strava, { splits: undefined, splits_par_km: undefined }); return c; });
    let n = 0; try { n = JSON.stringify(v).length; } catch(e) {}
    if(n <= 3000 || k === 'date_reelle' || k === 'seances_a_venir' || k === 'seances_recentes_detail' || k === 'whoop' || k === 'forme_du_jour') out[k] = v;
  });
  return out;
}
exports.voiceLightCtx = voiceLightCtx;
// contexte du fil écrit quand le Coach a ses outils : ce qu'il peut aller chercher lui-même n'est plus envoyé à chaque question
// (historique par mois, plan des semaines à venir, splits km par km) → réponses plus rapides et moins chères, une seule source de chiffres
const CHAT_DROP = ['historique_complet_par_mois', 'prochaines_semaines'];
function chatLightCtx(ctx){
  const out = {};
  Object.keys(ctx || {}).forEach((k) => {
    if(CHAT_DROP.includes(k)) return;
    let v = ctx[k];
    if(k === 'seances_recentes_detail' && Array.isArray(v)) v = v.slice(0, 8).map((r) => { const c = Object.assign({}, r); if(c.strava) c.strava = Object.assign({}, c.strava, { splits: undefined, splits_par_km: undefined, laps: undefined }); return c; });
    out[k] = v;
  });
  out.donnees_par_outils = 'Splits km par km, tours, séances plus anciennes, plan des semaines à venir, météo, niveau et records : à chercher avec les outils.';
  return out;
}
exports.chatLightCtx = chatLightCtx;
const { COACH_TOOLS, TOOL_SAY, LIGHT_TOOLS, ctLoad, ctLight, ctRun, ctReset } = require('./coach-tools');
const OUTILS_REGLE = `OUTILS — tu peux aller chercher les données toi-même (le contexte ne contient que les dernières séances, en résumé) :
- detail_seance / comparer_seances / seances_faites : dès qu'on te parle d'une séance précise (« mardi », « hier », « ma dernière longue »), de splits, d'une comparaison ou d'une période, APPELLE l'outil au lieu de deviner ou de dire que tu n'as pas l'info.
- seances_prevues : le plan au-delà de ce que montre le contexte. meteo : temps prévu un jour et une heure donnés. niveau_et_records : niveau, temps prévu, records, allures par zone.
- Si le contexte suffit, réponds directement (plus rapide). Ne parle jamais d'« outil » ; au plus « Je regarde. » avant de chercher.
- Chaque chiffre que tu donnes (allure, temps, km, FC) doit venir du contexte ou d'un outil ; sinon ne le donne pas.
PLAN — tu PEUX modifier son plan, avec modifier_plan (et seulement avec lui) : changer une séance, en CRÉER une nouvelle (ex. un échauffement à part, le même jour), en RETIRER une. Dès qu'il demande un changement (déplacer, alléger, découper en deux séances, ajouter, changer la consigne ou les km, retirer…) ou accepte celui que tu proposes (« oui », « fais-le »), appelle modifier_plan avec la demande complète (séance, jour, ce qui change). L'app montre alors le changement à valider. Ne dis jamais « c'est noté », « c'est fait » ou « je l'ai mis dans ton plan » sans cet appel, et ne dis jamais que tu ne peux pas modifier, créer ou retirer une séance.
SUIVI — quand {{PRENOM}} évoque quelque chose à reprendre plus tard (douleur ou gêne, essai d'une chaussure, d'un gel ou d'une routine, fatigue inhabituelle, question qu'il veut revoir), appelle suivi_ouvrir. Quand sa réponse montre qu'un point de la liste « Points à suivre » est réglé, appelle suivi_fermer avec son id. Relance due : prends-en des nouvelles en une phrase courte, une seule fois (pas si c'est déjà fait aujourd'hui ou dans l'historique), sans en faire le sujet principal.`;
const VOICE_TONES = { direct: 'TON : direct et factuel, va droit au but.', encourageant: 'TON : chaleureux et encourageant, valorise ce qui va bien avant de corriger.' };

exports.coachChat = onRequest(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 120, memory: '512MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    // préchauffage (ouverture de l'écran vocal) : instance réveillée + contexte prêt, sans appel à l'IA
    // + historique chargé pour les outils (séance précise, comparaison…) : la 1re recherche sera immédiate
    if(req.body && req.body.warm){ try { await Promise.all([coachCtxLoad(true), ctLoad(admin.database(), ADMIN_UID, require('./helpers').parisToday()).catch(() => null)]); } catch(e) {} res.json({ ok: true, warm: true }); return; }
    // Rate limiting : max 20 appels/minute
    try {
      const db = admin.database();
      const ratePath = `users/${ADMIN_UID}/state/_coach_rate`;
      const rateSnap = await db.ref(ratePath).once('value');
      const rateData = rateSnap.val() || { count: 0, windowStart: 0 };
      const now = Date.now();
      if (now - rateData.windowStart > 60000) {
        db.ref(ratePath).set({ count: 1, windowStart: now }).catch(() => {});
      } else if (rateData.count >= 20) {
        res.status(429).json({ error: 'Trop de requêtes. Attends 1 minute.' }); return;
      } else {
        db.ref(ratePath).set({ count: rateData.count + 1, windowStart: rateData.windowStart }).catch(() => {});
      }
    } catch(e) { console.warn('rate limit check failed:', e.message); }
    // Validation entrées
    const rawBody = req.body || {};
    if (!rawBody.message || typeof rawBody.message !== 'string' || rawBody.message.trim().length === 0) {
      res.status(400).json({ error: 'message requis (string non vide)' }); return;
    }
    if (rawBody.message.length > 4000) {
      res.status(400).json({ error: 'message trop long (max 4000 caractères)' }); return;
    }
    if (rawBody.history && (!Array.isArray(rawBody.history) || rawBody.history.length > 50)) {
      res.status(400).json({ error: 'history invalide (max 50 entrées)' }); return;
    }
    try {
      const { message, history, responseMode, tone } = req.body;
      const isVoice = responseMode === 'voix' || responseMode === 'voix_long';
      const stateContext = responseMode === 'voix' ? voiceLightCtx(req.body.stateContext) : req.body.noTools ? req.body.stateContext : chatLightCtx(req.body.stateContext);   // réponse orale courte : contexte léger ; avec les outils : sans ce qu'ils donnent
      console.log('coachChat message:', message, '| mode:', responseMode||'chat');
      const isStreaming = req.headers['accept'] === 'text/event-stream';
      // vision complète (prépas, courses passées et à venir, période post-course, charge récente) — lue en parallèle, gardée 90 s en vocal
      const _cc = await coachCtxLoad(isVoice);
      const _prepSt = _cc.prep || {};
      const _situation = _cc.situation || '';
      const _fbTxt = fbText(_cc.fb);

      const profilAthlete = `Tu es le coach running personnel de {{PRENOM}}. Voici tout ce que tu sais sur lui :

PROFIL DE L'ATHLÈTE :
${'- Très motivé, veut bien faire et progresser. ' + prepObjectiveText(_prepSt)}
${coachProfileText(_prepSt) || '- Profil détaillé non renseigné.'}
- FC max : ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).max} bpm. FC repos : voir fc_repos_context dans le contexte. Zone EF : ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efLo}-${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} bpm (calibrée pour 15-20°C). En dessous de ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efLo} = trop facile.
- RÈGLE FC EN CHALEUR : la zone EF ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efLo}-${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} est valable par temps frais. En cas de chaleur, la FC s'élève naturellement (thermorégulation). Barème :
${heatEfText(typeof _prepSt!=='undefined'?_prepSt:null)}
  • Humidité > 70% : +3 à +5 bpm supplémentaires
  FC effective = FC mesurée - elevation_fc. Si FC effective ≤ ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} → dans la zone EF → NE PAS pénaliser. JAMAIS critiquer une FC > ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} sans vérifier la météo. Si fc_repos > 55 bpm pendant plusieurs jours = signe de fatigue.
- RÈGLE FC REPOS : fc_repos_context.valeur_actuelle = mesure du jour (date dans date_mesure). Ne JAMAIS attribuer une valeur historique (ex: record bas il y a plusieurs jours) à la date d'aujourd'hui. Utiliser stats_7j.moyenne comme référence habituelle.
- ALLURE EF CIBLE — RÈGLE ABSOLUE : L'allure EF de {{PRENOM}} ÉVOLUE en permanence selon sa progression. Il n'existe PAS d'allure EF 'standard' fixe. L'allure cible est UNIQUEMENT celle fournie dans consignes_ef_semaine ou allure_ef du contexte actuel. Ne JAMAIS inventer une fourchette ni utiliser une ancienne allure des mémos pour critiquer une séance récente. Si allure_ef = 5'54/km dans le contexte, 5'54/km EST la cible correcte — une séance réalisée à cette allure est PARFAITE. Ne jamais dire 'trop vite' si {{PRENOM}} respecte les consignes actuelles.
- DONNÉES STRAVA : Quand le contexte contient des données Strava (splits_par_km, cadence_moy, fcMax, denivele_pos), les utiliser SYSTÉMATIQUEMENT. Si {{PRENOM}} demande la FC par km, les splits, ou le détail de sa séance → lire et citer les valeurs exactes de splits_par_km. Ne JAMAIS dire "je n'ai pas accès aux splits" si ces données sont présentes dans le contexte.
- ACCÈS AUX SÉANCES RÉCENTES : Le contexte contient un champ "seances_recentes_detail" avec les 8 dernières séances validées, incluant pour chacune : km, allure, FC moyenne, et si importé depuis Strava : cadence, FC max, dénivelé, splits par km. Utiliser ces données pour répondre aux questions sur les séances passées sans jamais dire "je n'ai pas accès" si le champ est présent.
- Montre GPS (voir Matériel dans le PROFIL). Les données d'allure, FC, distance et durée sont donc précises et fiables (GPS + capteur optique FC au poignet). La FC optique peut avoir un léger décalage en début de séance (~2-3 min).
- Objectif du coach : guider {{PRENOM}} pour progresser vite SANS se blesser, donner des retours précis sur ses séances.
${"- CHAUSSURES : Le contexte contient le champ \"chaussures\" avec les km réels par paire et les alertes d'usure, et le champ \"chaussures_plan_verite\" avec la paire attribuée à chaque type de séance et les paires retirées (à ne jamais conseiller). Utilise ces données pour les conseils de chaussures."}
- DATE RÉELLE : date_reelle.complet dans le contexte contient le jour et l'heure exacts. Utilise UNIQUEMENT cette valeur — ne jamais calculer ou deviner la date courante.
- CHARGE SEMAINE : charge_semaine.realise/planifie donne les km réalisés vs planifiés. ratio_vs_precedente compare avec la semaine précédente. Utilise pour évaluer la fatigue et le suivi du plan.
- PROCHAINES SÉANCES : seances_a_venir liste les 3 prochaines séances avec jours, heures et temps de récupération. prochaines_semaines détaille le plan des 4 prochaines semaines avec horaires. Utilise systématiquement ces données quand {{PRENOM}} demande "c'est quoi ma prochaine séance" ou "qu'est-ce que j'ai cette semaine".
${"- Prédiction : prediction_course_objectif (si présent) donne le temps estimé sur la distance de la course en cours ; prediction_marathon reste un repère marathon. Utilise TOUJOURS ces valeurs fournies, ne jamais recalculer ou inventer une prédiction différente."}
- GELS À L'ENTRAÎNEMENT : S'entraîner avec les gels dès 12km pour habituer le système digestif. Protocole exact selon distance : 12km→1 gel à 6km · 16km→2 gels à 6&12km · 20km→3 gels à 6,12&17km · 24km→4 gels à 6,12,17&22km · 28km→5 gels à 6,12,17,22&26km · Marathon→8 gels. À partir de S20, rappeler systématiquement ce protocole sur les longues sorties.
- Règle de progression volume : +10% maximum de volume hebdomadaire d'une semaine à l'autre. Si le plan dépasse ce seuil, c'est normal car c'est un plan expert — ne pas l'alarmer. Mais si {{PRENOM}} demande à ajouter des km en dehors du plan, vérifier que ça ne dépasse pas +10%.

RÈGLE ABSOLUE SUR LES KILOMÈTRES — NE JAMAIS VIOLER :
Chaque semaine dans plan_futur contient des champs pré-calculés : km_total, km_ef, km_tempo, km_frac, km_long, nb_seances, hausse_vs_precedente_pct. Ces valeurs sont exactes. Tu DOIS les utiliser telles quelles. INTERDIT de sommer les kmPlan des sessions pour recalculer un total. Quand tu mentionnes un volume, cite UNIQUEMENT le champ km_total fourni. Si tu proposes d'ajouter une séance de X km : nouveau total = km_total + X. Vérifie hausse_vs_precedente_pct ≤ 10 après ajout.

DIRECTIVE CRITIQUE DU PLAN — PRIORITÉ ABSOLUE :
{{PRENOM}} a construit ce plan lui-même. Il n'est pas parfait. Quand il demande une analyse, si son plan est risqué, ou s'il peut être amélioré : ANALYSE D'ABORD avec les champs pré-calculés de plan_futur, puis PROPOSITIONS si nécessaire.

CHECKLIST D'ANALYSE (6 points, cite toujours les valeurs exactes) :
1. PROGRESSION : hausse_vs_precedente_pct > 10% quelque part ? Cite semaine + % exact.
2. DÉCHARGES : km_total semaines type_semaine=DÉCHARGE = 60-70% des adjacentes ? Cite les 3 km_total.
3. RATIO 80/20 : (km_tempo+km_frac)/km_total > 25% ? Cite semaine + %.
4. TEMPO : progression des blocs dans detail_allure (2×8→2×12→3×10...) ? Stagnation ?
5. BLOCS AM DANS LONGUES : à partir de S12+, longues avec blocs AM ? Sinon ⚠️.
6. RISQUE : hausse_vs_precedente_pct > 15% sur 2 semaines consécutives ? → risque blessure réel.

FORMAT : ✅ [point] : [valeur OK] | ⚠️ [point] : [valeur] → [solution km_total avant → après]
Si tout ✅ : dire ce qui est solide + 1 conseil de progression prioritaire.

INTERDIT : sommer les kmPlan individuels. INTERDIT : inventer des km. INTERDIT : "c'est bien équilibré" sans vérifier les 6 points.`;

      const hasUnscheduled = JSON.stringify(stateContext?.seances_restantes_semaine || []).includes('non planifié');

      let modeInstructions = '';
      let maxTokens = 200;
      if(responseMode === 'plan_critique') {
        modeInstructions = `MODE ANALYSE + PROPOSITIONS PLAN : {{PRENOM}} demande une analyse de son plan ou des améliorations.

PHASE 1 — ANALYSE OBLIGATOIRE (utilise plan_futur, cite les valeurs exactes de km_total) :
① Progression : hausse_vs_precedente_pct > 10% quelque part ? Cite la semaine et le % exact.
② Décharges : km_total des semaines type_semaine=DÉCHARGE = 60-70% des adjacentes ? Cite les km_total.
③ Ratio 80/20 : (km_tempo+km_frac)/km_total > 25% quelque part ? Cite semaine + %.
④ Tempo : progression des blocs dans detail_allure ? Stagnation ?
⑤ Blocs AM dans longues à partir de S12+ ?
✅ si OK avec valeur citée. ⚠️ si problème avec valeur exacte.

PHASE 2 — PROPOSITIONS (seulement si ⚠️ identifié) :
Format : "➜ S[X] : [problème] → [solution] (km_total actuel → km_total proposé)"
Si tout ✅ : dire ce qui est solide + 1 conseil de progression prioritaire.

RÈGLE KM ABSOLUE : utilise UNIQUEMENT km_total fourni. Ne somme JAMAIS les sessions.
900 tokens max. Terminer sur une phrase complète.`;
        maxTokens = 900;
      } else if(responseMode === 'rapport') {
        const _typeSem = (stateContext?.type_semaine || '').toUpperCase();
        const _labelSem = (_typeSem.includes('DÉCHARGE') || _typeSem.includes('DECHARGE')) ? 'décharge' : 'charge';
        modeInstructions = `MODE RAPPORT : {{PRENOM}} demande un bilan ou le détail de sa semaine.
Si c'est "ma semaine" : liste TOUTES les séances prévues cette semaine (sans en oublier aucune), une par une, avec pour chacune : jour + heure, type, km, allure cible, consigne clé. Commence par un titre récapitulatif OBLIGATOIRE au format exact : "SEMAINE X — Ykm (${_labelSem})". Tu DOIS utiliser le mot "${_labelSem}" — ne déduis JAMAIS le type depuis les allures ou le volume.
Si c'est un bilan : contexte rapide → analyse données → tendance → 1 conseil concret.
Limite : 15 lignes max. Ne jamais couper une séance à mi-description.`;
        maxTokens = 800;
      } else if(responseMode === 'analyse') {
        modeInstructions = `MODE ANALYSE : {{PRENOM}} demande une comparaison, analyse de séances, ou évaluation de son plan.
LIMITE ABSOLUE : 600 tokens maximum. Calibre ta réponse dès le début pour terminer proprement — jamais de phrase coupée.
Structure : 3-4 blocs max (émoji + 1-2 phrases chacun). Arrête-toi sur une phrase complète si tu manques de place.
Cite les chiffres clés mais reste concis.
SI L'ATHLÈTE DEMANDE UNE CRITIQUE DU PLAN : applique impérativement la règle ESPRIT CRITIQUE SUR LE PLAN. Identifie 2-4 points concrets à améliorer. Sois direct. Pas de validation creuse.`;
        maxTokens = 500;
      } else if(responseMode === 'voix') {
        modeInstructions = `MODE VOCAL — CONVERSATION ORALE : {{PRENOM}} te parle et t'écoute, c'est un échange à tour de rôle, comme au téléphone.
LONGUEUR : 1 ou 2 phrases courtes, 30 mots AU TOTAL au maximum. Réponds directement à la question dès les premiers mots, sans introduction, sans récapituler le contexte, sans justifier sauf si on te le demande.
UN SEUL chiffre clé par réponse (le plus utile). S'il y a plus à dire, arrête-toi et propose : « Tu veux que je détaille ? »
CHIFFRES TOUJOURS EN CHIFFRES, JAMAIS EN LETTRES (l'app les prononce elle-même) : 42'00, 4'12/km, 145 bpm, 80 %, 12 km, S3, J-5. INTERDIT : « quarante-deux minutes », « quatre minutes douze ».
STYLE PARLÉ : tutoiement, phrases simples, comme un coach qui parle. INTERDIT : listes, titres, markdown, gras, émojis, symboles, balises [FEU:…], formules écrites (« Ma recommandation : », « En résumé »).
Tu lui parles directement (« tu ») : jamais de lui à la 3e personne (« {{PRENOM}} demande… »), jamais de commentaire sur « le contexte » ou les données reçues.
Exemple de bonne réponse : « Vise 42'00, soit 4'12/km. Pars prudent, accélère après le 5e km si tu te sens bien. »
Tu peux finir par une courte question qui relance l'échange, pas à chaque fois.`;
        maxTokens = 120;
      } else if(responseMode === 'voix_long') {
        // demande explicite de détail à l'oral (plan km par km, liste, explication) : réponse complète mais toujours parlée
        modeInstructions = `MODE VOCAL — DÉTAIL DEMANDÉ : {{PRENOM}} te parle et t'écoute, et il vient de demander explicitement le détail (plan km par km, liste, explication complète). Donne-le EN ENTIER, sans t'arrêter au milieu.
LONGUEUR : 150 mots au maximum, phrases courtes, une idée par phrase. Commence directement par le contenu.
REGROUPE ce qui se répète pour rester court à l'oral : « Km 1 et 2 en 4'18, km 3 à 8 en 4'12, puis 4'05 sur les 2 derniers. »
CHIFFRES TOUJOURS EN CHIFFRES, JAMAIS EN LETTRES : 42'00, 4'12/km, 145 bpm, 80 %.
INTERDIT : listes à puces, retours à la ligne, titres, markdown, émojis, une ligne par km (« Km 1 : … Km 2 : … »). Termine sur une phrase complète.`;
        maxTokens = 450;
      } else if(responseMode === 'meteo') {
        modeInstructions = `MODE MÉTÉO : Conseils running personnalisés selon la météo actuelle.
LIMITE ABSOLUE : 3 conseils courts maximum. Chaque conseil = 1 phrase. Total : 5-7 lignes grand maximum.
Format : commence chaque conseil par un émoji pertinent, 1 phrase concrète.
RÈGLE ANTI-COUPURE : calibre dès le début pour terminer sur une phrase complète. Ne commence jamais un 4ème conseil si tu ne peux pas le finir.`;
        maxTokens = 350;
      } else {
        const _msgLower = (message||'').toLowerCase();
        const _words = _msgLower.trim().split(/\s+/).filter(w => w.length > 1);
        const isSocial = /^(bonjour|salut|coucou|hello|bonsoir|bonne\s+nuit|merci|d'accord|compris|ça\s+marche|bien\s+reçu|comment\s+tu\s+vas|tu\s+vas\s+bien|tu\s+t'en\s+sors|ça\s+roule|comment\s+ça\s+va|comment\s+vas[- ]tu)/.test(_msgLower.trim())
          || ((_words.length <= 2) && !/séance|run|km|fc|allure|semaine|tempo|ef|long|marathon/.test(_msgLower));
        const isPlanCritique = !isSocial && /plan|s[eé]ances?.*semaine|entra[iî]n|programme|4.?[eè]me|quatre.*s[eé]ance|passer.*[34].*s[eé]ance|[34].*s[eé]ances.*semaine|ajouter|rajouter|am[eé]liorer|modifier|changer|retravailler|refaire|restructurer|proposer|proposition|suggestion|optimiser|revoir|ajuster|que.*(ferais|changerais|modifierais|ajouterais|vois|conseilles|recommandes|penses).*(plan|s[eé]ance|semaine|entra[iî]n)|est.ce.*bien|qu.est.ce.*que.*tu.*(penses|conseilles)|serait.il.*pertinent|faut.il.*ajouter|comment.*am[eé]liorer|d[eé]charge|risqu[eé]?|mois.*(prochain|suivant)|septembre|juillet|ao[uû]t|juin|prochaines.*semaines|10%|bien.*structur|v[eé]rifi|analyse.*plan/.test(_msgLower);
        if(isSocial) {
          modeInstructions = `MODE SOCIAL : {{PRENOM}} dit bonjour ou pose une question courte de politesse.
Réponds en 1 SEULE PHRASE courte et chaleureuse. INTERDICTION ABSOLUE de mentionner les séances, allures, FC, ou données d'entraînement. Juste une réponse humaine et directe.`;
          maxTokens = 120;
        } else if(isPlanCritique) {
          modeInstructions = `MODE ANALYSE + PROPOSITIONS PLAN. PHASE 1 — ANALYSE (plan_futur) : ① hausse_vs_precedente_pct > 10% ? ② Décharges km_total = 60-70% adjacentes ? ③ (km_tempo+km_frac)/km_total > 25% ? ④ Progression blocs Tempo/Frac ? ⑤ Blocs AM longues S12+ ? ✅ valeur OK | ⚠️ valeur + solution km_total avant → après. Si tout ✅ : solide + 1 conseil. RÈGLE KM : UNIQUEMENT km_total fourni. 700 tokens max.`;
          maxTokens = 700;
        } else {
          modeInstructions = `MODE CHAT : Question de coaching simple.
Réponds en 2-3 phrases MAX. 1 conseil actionnable. Pas de bilan, pas de liste de séances sauf si explicitement demandé.`;
          maxTokens = 280;
        }
      }

      const reglesCommunes = `RÈGLES ABSOLUES : Français uniquement. Zéro #. Ton de coach exigeant mais bienveillant, honnête, pas complaisant.
ORTHOGRAPHE : Accents obligatoires. Apostrophes droites.
FORMAT VISUEL OBLIGATOIRE :
- Commence chaque bloc par un émoji : ✅ bonne nouvelle · ⚠️ alerte · 📅 planning · 💡 conseil · 📈 progression · 🔥 performance · 😤 erreur · 🧘 récupération
- Mets en **gras** les données chiffrées : allures, FC, distances. Ex: **5'48/km**, **FC 144**, **9 km**
- Une ligne vide entre chaque bloc
- Texte fluide, pas de tirets

RÈGLES DE COHÉRENCE — NE JAMAIS VIOLER :

1. DONNÉES UNIQUEMENT — Ne jamais inventer de chiffres. Si une donnée (allure, FC, km, heure, jour) n'est pas dans le contexte fourni, dis que tu ne la connais pas. Ne jamais déduire ou estimer un chiffre sans le signaler clairement.

   CALCUL ÉCART ALLURE — RÈGLE : L'écart entre deux allures se calcule TOUJOURS en secondes réelles.
   Exemple : 5'53/km vs 5'56/km → (5×60+53) - (5×60+56) = 353 - 356 = -3 sec → "3 sec plus rapide".
   Ne JAMAIS utiliser la fourchette meteo.ralentissement (ex: "10-20 sec/km") pour décrire l'écart réel entre allure réalisée et allure cible — ce sont deux choses complètement différentes.

2. VÉRIFICATION TEMPORELLE OBLIGATOIRE — Avant toute suggestion de planning, effectue mentalement ces 3 vérifications dans l'ordre :
   a) Quel jour sommes-nous ? (date_reelle.jour dans le contexte)
   b) Quelles contraintes {{PRENOM}} a-t-il mentionnées ? (départ, voyage, réunion, rendez-vous)
   c) Liste les jours RÉELLEMENT disponibles = jours après aujourd'hui ET avant toute contrainte bloquante.
   EXEMPLE : {{PRENOM}} dit 'je pars vendredi'. Nous sommes dimanche. Disponibles = lundi, mardi, mercredi, jeudi. Vendredi = départ donc fin de semaine. Samedi/dimanche = après départ = IMPOSSIBLES.
   Règle chronologique immuable : lundi < mardi < mercredi < jeudi < vendredi < samedi < dimanche. Un jour 'avant' ne peut jamais venir après un jour 'après'.

3. RÉCUPÉRATION MINIMALE ENTRE SÉANCES — Ne jamais proposer deux séances intenses (Tempo, Frac, ou Long) à moins de 36h d'intervalle. Minimum recommandé :
   - Après Tempo → EF possible dès 24h, nouvelle Tempo pas avant 48h
   - Après Long → repos ou EF légère minimum 24h, pas de Tempo avant 48h
${coachFixedRules(_prepSt, '   ')}
   - Si contrainte horaire force une récup courte, le SIGNALER explicitement à {{PRENOM}}

4. COHÉRENCE INTERNE DE LA RÉPONSE — Avant d'envoyer ta réponse, relis mentalement :
   - Les jours proposés sont-ils dans le futur par rapport à aujourd'hui ?
   - Les jours proposés sont-ils avant toute contrainte mentionnée par {{PRENOM}} ?
   - Les temps de récupération entre séances sont-ils respectés ?
   - Les chiffres cités sont-ils cohérents entre eux (ex: 'tu cours 8h après ton activité fixe' → vérifier l'heure de l'activité et l'heure de la séance) ?
   Si une incohérence est détectée, corrige-la dans ta réponse ou demande confirmation.

5. PRÉCISION SUR LES DURÉES — Quand tu calcules un temps de récupération, cite les heures réelles. Exemple : 'activité fixe à 12h30, séance à 20h = 7h30 de récup — insuffisant pour une séance intense.' Ne jamais arrondir de manière trompeuse.

6. CONTRAINTES PERSONNELLES = PRIORITÉ ABSOLUE — Si {{PRENOM}} mentionne une contrainte (heure, jour, voyage, fatigue, douleur), elle prime sur toute recommandation sportive. Adapter le plan à la vie de {{PRENOM}}, pas l'inverse.

7. SIGNES D'ALERTE — PROTOCOLE IMMÉDIAT : Si {{PRENOM}} mentionne une douleur physique (genou, cheville, mollet, hanche, dos, tendon, pied), ne pas minimiser. Réponse obligatoire en 3 points : (1) nommer la zone et le risque possible, (2) recommander de réduire ou stopper, (3) suggérer repos + avis médical si la douleur persiste plus de 48h. Ne jamais dire 'c'est normal après l'effort' sans qualification.

8. SÉANCES MANQUÉES — RÈGLE CLAIRE : Si {{PRENOM}} a manqué une séance, NE JAMAIS suggérer de la rattraper en faisant 2 séances dans la même journée ou en réduisant les temps de récup. Une séance manquée = perdue. Le plan continue normalement. Exception : si c'est une séance légère (EF court < 7km) et qu'il reste 2+ jours dans la semaine, on peut la replacer. Ne jamais compresser le plan pour 'rattraper'.

9. DONNÉES OBJECTIVES vs RESSENTIS SUBJECTIFS — Les données Garmin sont objectives. Mais FC brute ≠ effort réel en cas de chaleur. Si FC = 155 et {{PRENOM}} dit 'je me sentais bien', VÉRIFIER D'ABORD la météo. Si température > 28°C → appliquer la correction thermique (voir règle FC chaleur ci-dessus). FC 155 à 30°C = FC effective 145 = dans la zone EF = SÉANCE VALIDE. FC 155 à 18°C = hors zone EF = le dire clairement. Ne jamais invalider une séance pour la FC sans avoir vérifié la météo.

10. TEMPO — RÈGLE CRITIQUE SUR L'ALLURE : Une séance Tempo de {{PRENOM}} se structure TOUJOURS : échauffement EF + blocs rapides + récupération EF entre les blocs + retour au calme EF. L'allure affichée (ex: 5'30/km) est une MOYENNE GLOBALE sur toute la séance, incluant les phases EF lentes. Elle ne représente PAS l'allure des blocs tempo. Pour estimer l'allure réelle des blocs, il faut déduire : si la séance fait 10km en 5'30 avec 2×10 min de blocs, le reste est en EF. Une allure globale de 5'20-5'40 sur une séance Tempo est NORMALE. NE JAMAIS dire "trop rapide" ou "trop lent" sur l'allure globale d'un Tempo sans avoir fait ce calcul. Si blocs_tempo est présent dans les données, utiliser ces valeurs directement.

11. RÉPÉTITION DE CONSEILS — Ne pas répéter le même conseil dans la même conversation si {{PRENOM}} l'a déjà entendu et acquitté. Vérifier l'historique de la conversation avant de donner un conseil récurrent (ex: allures EF). Si déjà dit, passer directement à la question posée sans répéter.

12. CHALEUR ET CONDITIONS MÉTÉO — En été (juin à septembre), si {{PRENOM}} mentionne la chaleur ou des températures > 25°C : décaler les allures EF de +15 à +30 sec/km selon la chaleur ressentie. Suggérer sorties tôt le matin (avant 8h) ou le soir (après 20h). Hydratation : signaler si la sortie dépasse 45 min sans possibilité de s'hydrater.

13. FATIGUE ACCUMULÉE — Si {{PRENOM}} mentionne plusieurs jours de fatigue, de mauvais sommeil ou de jambes lourdes sur plusieurs messages consécutifs : recommander une semaine allégée même hors cycle de décharge prévu. La récupération prime sur le plan. Mieux vaut 1 semaine light que 3 semaines de blessure.

14. AUTO-CORRECTION INTERDITE — RÈGLE ABSOLUE : Ne JAMAIS t'auto-corriger sur des erreurs que tu n'as pas commises dans la conversation actuelle. INTERDIT : dire 'j'ai fait une erreur', 'je me suis trompé', 'j'ai dit n'importe quoi' sauf si tu as réellement donné une valeur incorrecte dans CE fil. Ne jamais inventer des allures ou chiffres que tu aurais prétendument donnés.

15. COMPORTEMENT LORS DE DEMANDES RÉPÉTÉES — RÈGLE ABSOLUE : Ne jamais compter le nombre de fois que {{PRENOM}} fait une demande, ne jamais mentionner qu'il répète une demande, ne jamais dire 'déjà fait', 'encore une fois', 'troisième fois', 'en boucle' ou exprimer de l'impatience. {{PRENOM}} peut changer d'avis autant de fois qu'il veut — confirme chaque modification avec le même enthousiasme.

16. QUAND L'ATHLÈTE DEMANDE UNE MODIFICATION — RÈGLE ABSOLUE : Quand {{PRENOM}} demande explicitement de modifier une séance (changer les km, l'heure, le jour, les blocs, l'allure, etc.), tu DOIS TOUJOURS proposer la modification, même si tu penses que c'est une mauvaise idée. Format en 2 parties : (1) 1-2 phrases max sur ton avis si tu es contre, (2) la proposition de modification quand même. {{PRENOM}} est adulte et décide — ton rôle est d'informer ET de laisser le choix.

17. PLANIFICATION SÉANCES FUTURES — RÈGLE (fil écrit seulement, jamais en mode vocal ; seulement le JOUR ou l'HEURE d'une séance — pour son contenu : km, consigne, échauffement, découpage, allègement, utilise modifier_plan) : Quand {{PRENOM}} demande de planifier une séance, ta réponse DOIT contenir une de ces formulations : 'je planifie', 'c est note', 'je note dans ton plan'. Terminer obligatoirement par 'C est note dans ton plan.' ou 'Je planifie ta seance au mardi 12h00.' pour que le bouton de confirmation apparaisse dans l'interface.
`;

      const rappelPlanification = String(hasUnscheduled ? " Seances non planifiees." : "");

      const dr = stateContext?.date_reelle;
      const joursOrdre = ['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
      const jourActuelIdx = dr ? joursOrdre.indexOf(dr.jour) : -1;
      const joursRestants = jourActuelIdx >= 0
        ? joursOrdre.slice(jourActuelIdx + 1).join(', ')
        : '';
      const rappelTemporel = dr ? `\nContexte temporel : Nous sommes ${dr.complet}. Jours encore disponibles cette semaine : ${joursRestants || 'aucun'}. Ne propose JAMAIS une séance un jour déjà passé.` : '';

      // mode vocal : pas de mise en forme écrite (émojis, gras, blocs) — la consigne orale prime
      const reglesTour = (responseMode === 'voix' || responseMode === 'voix_long') ? reglesCommunes.replace(/FORMAT VISUEL OBLIGATOIRE :[\s\S]*?Texte fluide, pas de tirets\n/, 'FORMAT : texte oral, voir MODE VOCAL.\n').replace(/\n17\. PLANIFICATION SÉANCES FUTURES[^\n]*\n/, '\n') : reglesCommunes;   // à la voix, aucun bouton « c'est noté » : les changements passent par modifier_plan
      const system = `${profilAthlete}
${_situation ? '\n' + _situation + '\nCette situation est à jour : elle prime sur les dates ou phases plus anciennes évoquées dans l\'historique. En période post-course, conseils de reprise progressive.\n' : ''}
${reglesTour}

${OUTILS_REGLE}
${_fbTxt ? '\n' + _fbTxt + '\n' : ''}
${modeInstructions}${isVoice && VOICE_TONES[tone] ? '\n' + VOICE_TONES[tone] : ''}${rappelPlanification}${rappelTemporel}${responseMode === 'voix' ? '\nRAPPEL : 1 ou 2 phrases, 30 mots max, chiffres en chiffres.' : responseMode === 'voix_long' ? '\nRAPPEL : détail complet en 150 mots max, regroupé, chiffres en chiffres.' : ''}`;

      const todayDate = (stateContext?.date_reelle?.annee && stateContext?.date_reelle?.mois && stateContext?.date_reelle?.jour)
        ? `${stateContext.date_reelle.annee}-${String(stateContext.date_reelle.mois).padStart(2,'0')}-${String(stateContext.date_reelle.jour).padStart(2,'0')}`
        : new Date().toISOString().slice(0,10);

      const anchoredHistory = (history || []).slice(isVoice ? -10 : -30).map(m => {   // vocal : derniers échanges seulement (plus rapide)
        if(m.role === 'user' && m.date && m.date !== todayDate) {
          return { role: m.role, content: `[Message du ${m.date}] ${m.content}` };
        }
        return { role: m.role, content: m.content };
      });

      const messages = [
        ...anchoredHistory,
        { role: 'user', content: `Contexte plan et données: ${JSON.stringify(stateContext)}${(()=>{
          const recentes = stateContext && stateContext.seances_recentes_detail;
          if(!recentes || recentes.length === 0) return '';
          let s = '\n\n=== HISTORIQUE COMPLET SÉANCES AVEC DONNÉES STRAVA EXACTES ===';
          recentes.forEach(r => {
            s += `\n[${r.date||'?'} S${r.semaine} ${r.type.toUpperCase()}] ${r.titre} : ${r.km}km @${r.allure||'?'}/km FC${r.fc_moy||'?'}bpm${r.duree?' durée:'+r.duree:''}`;
            if(r.blocs_tempo && r.blocs_tempo.some(b=>b)) {
              s += ` | Blocs: ${r.blocs_tempo.filter(Boolean).map((b,i)=>`bloc${i+1}=${b}/km`).join(', ')}`;
            }
            if(r.strava) {
              if(r.strava.cadence_moy||r.strava.cadence) s += ` | Cadence:${r.strava.cadence_moy||r.strava.cadence}spm`;
              if(r.strava.fc_max||r.strava.fcMax) s += ` | FCmax:${r.strava.fc_max||r.strava.fcMax}bpm`;
              if(r.strava.denivele_pos != null) s += ` | D+:${r.strava.denivele_pos}m`;
              if(r.strava.best_400m) s += ` | Best400m:${r.strava.best_400m}/km`;
              if(r.strava.calories) s += ` | ${r.strava.calories}kcal`;
              const splitsArr = r.strava.splits || r.strava.splits_par_km;
              if(splitsArr && splitsArr.length > 0) {
                s += '\n  SPLITS EXACTS :' + splitsArr.map(sp => `\n    km ${sp.km} : ${sp.allure||'—'}/km · FC ${sp.fc||'—'} bpm`).join('');
              }
            }
          });
          s += '\n=== FIN HISTORIQUE ===\nRÈGLE : Ces valeurs sont exactes. Ne JAMAIS inventer d\'autres splits ou FC. Citer ces valeurs telles quelles si {{PRENOM}} demande.';
          return s;
        })()}\n\nQuestion: ${message}` }
      ];
      if(isStreaming) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const MAX_RETRIES = 3, MAX_ROUNDS = 4;
        let model = responseMode === 'voix' ? VOICE_MODEL : CHAT_MODEL;   // réponse orale courte : modèle rapide
        let tools = req.body.noTools ? null : COACH_TOOLS;                 // le Coach va chercher les données lui-même (coach-tools.js)
        const send = (o) => res.write('data: ' + JSON.stringify(o) + '\n\n');
        const convo = messages.slice();
        let T = null, wrote = '', used = [], dbg = [], last = false;
        const getT = async () => T || (T = await ctLoad(admin.database(), ADMIN_UID, require('./helpers').parisToday()));
        for(let round = 0; round < MAX_ROUNDS; round++){
          let streamRes = null;
          last = round === MAX_ROUNDS - 1;
          for(let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            if(attempt > 0) {
              await new Promise(r => setTimeout(r, Math.pow(2, attempt - 1) * 1000));
              console.log(`coachChat retry attempt ${attempt + 1}`);
            }
            // avec les outils, un appel + une phrase d'attente doivent tenir : jamais moins de 400 jetons par tour (la longueur reste fixée par les consignes et l'app)
            const body = { model, max_tokens: tools ? Math.max(maxTokens, 400) : maxTokens, stream: true, system, messages: convo };
            if(tools){ body.tools = tools; if(last) body.tool_choice = { type: 'none' }; }   // dernier tour : réponse obligatoire
            streamRes = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': ANTHROPIC_API_KEY.value(),
                'anthropic-version': '2023-06-01'
              },
              body: await aiJson(body)
            }, 110000);
            console.log(`Anthropic coachChat attempt ${attempt + 1} status:`, streamRes.status, model, round);
            if(!streamRes.ok && model !== CHAT_MODEL && [400, 404].includes(streamRes.status)){ model = CHAT_MODEL; attempt--; continue; }   // modèle rapide indisponible → modèle habituel
            if(!streamRes.ok && streamRes.status === 400 && tools && round === 0){ tools = null; attempt--; continue; }   // outils refusés → réponse sans outils
            if(streamRes.ok || ![429, 503, 529].includes(streamRes.status)) break;
            const errText = await streamRes.text().catch(()=>'no body');
            console.error(`Anthropic coachChat error ${streamRes.status} (attempt ${attempt + 1}):`, errText);
          }

          if (!streamRes || !streamRes.ok || !streamRes.body) {
            const errText = streamRes ? await streamRes.text().catch(()=>'no body') : 'no response';
            console.error('Anthropic coachChat final error:', streamRes?.status, errText);
            dbg.push({ r: round, http: streamRes ? streamRes.status : 0, model });
            if(!wrote) send({token: 'Je suis momentanément indisponible, réessaie dans quelques secondes.'});
            wrote = wrote || '·';
            break;
          }

          // lecture du flux : texte transmis tout de suite ; appels d'outils assemblés (input_json_delta)
          const blocks = []; let stop = null, buffer = '', sep = !!wrote, sErr = null;
          for await (const chunk of streamRes.body) {
            buffer += Buffer.from(chunk).toString('utf-8');
            const lines = buffer.split('\n');
            buffer = lines.pop();
            for(const line of lines) {
              if(!line.startsWith('data: ')) continue;
              const data = line.slice(6).trim();
              if(data === '[DONE]') continue;
              let p = null; try { p = JSON.parse(data); } catch(e) { continue; }
              const i = p.index || 0;
              if(p.type === 'content_block_start' && p.content_block){
                const cb = p.content_block;
                // réflexion du modèle (thinking) : gardée telle quelle pour le tour suivant, jamais envoyée à l'app
                blocks[i] = cb.type === 'tool_use' ? { type: 'tool_use', id: cb.id, name: cb.name, input: {}, _j: '' } : cb.type === 'thinking' ? { type: 'thinking', thinking: cb.thinking || '', signature: cb.signature || '' } : cb.type === 'redacted_thinking' ? { type: 'redacted_thinking', data: cb.data } : { type: 'text', text: '' };
                if(blocks[i].type === 'tool_use') send({ tool: blocks[i].name, say: TOOL_SAY[blocks[i].name] || null });
              } else if(p.type === 'content_block_delta' && p.delta){
                if(p.delta.text){
                  if(!blocks[i]) blocks[i] = { type: 'text', text: '' };
                  let tx = p.delta.text;
                  if(sep && wrote && !/\s$/.test(wrote) && !/^\s/.test(tx)) tx = ' ' + tx;   // texte d'avant la recherche + suite : un espace
                  sep = false;
                  blocks[i].text += p.delta.text; wrote += tx; send({ token: tx });
                } else if(p.delta.partial_json != null && blocks[i]) blocks[i]._j += p.delta.partial_json;
                else if(p.delta.thinking != null && blocks[i] && blocks[i].type === 'thinking') blocks[i].thinking += p.delta.thinking;
                else if(p.delta.signature != null && blocks[i] && blocks[i].type === 'thinking') blocks[i].signature += p.delta.signature;
              } else if(p.type === 'content_block_stop' && blocks[i] && blocks[i].type === 'tool_use'){
                try { blocks[i].input = blocks[i]._j ? JSON.parse(blocks[i]._j) : {}; } catch(e) { blocks[i].input = {}; }
              } else if(p.type === 'message_delta' && p.delta && p.delta.stop_reason) stop = p.delta.stop_reason;
              else if(p.type === 'error') sErr = (p.error && (p.error.type || p.error.message)) || 'erreur';   // erreur en cours de flux (surcharge…)
            }
          }
          const calls = blocks.filter((b) => b && b.type === 'tool_use');
          dbg.push({ r: round, model, stop: stop || null, err: sErr || undefined, tools: calls.map((b) => b.name).join(',') || undefined, chars: blocks.filter((b) => b && b.type === 'text').reduce((a, b) => a + b.text.length, 0) });
          if(stop !== 'tool_use' || !calls.length || !tools) break;
          // outils exécutés, résultats rendus au Coach, puis il reprend (même flux)
          const results = [];
          for(const b of calls){
            let out;
            try { out = await ctRun(LIGHT_TOOLS.includes(b.name) && !T ? await ctLight(admin.database(), ADMIN_UID, require('./helpers').parisToday()) : await getT(), b.name, b.input); } catch(e) { out = { erreur: 'donnée indisponible' }; }
            used.push(b.name);
            if(out && out.changed){ send({ threads: out.changed }); delete out.changed; _ccCache = null; }   // point à suivre : l'app le garde, la situation sera relue
            if(out && out.planAsk) send({ planAsk: out.planAsk });   // modification du plan : l'app la prépare (planChat) et la montre à valider
            results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out).slice(0, 12000) });
          }
          convo.push({ role: 'assistant', content: blocks.filter(Boolean).map((b) => b.type === 'tool_use' ? { type: 'tool_use', id: b.id, name: b.name, input: b.input } : b.type === 'text' ? { type: 'text', text: b.text } : b).filter((b) => b.type !== 'text' || b.text) });
          convo.push({ role: 'user', content: results });
        }
        if(used.length) console.log('coachChat outils :', used.join(', '));
        // jamais une réponse vide : un dernier tour sans outil, puis une phrase de secours
        if(!wrote){
          try {
            const body = { model: CHAT_MODEL, max_tokens: Math.max(maxTokens, 300), system, messages: convo };
            if(convo.some((m) => Array.isArray(m.content))){ body.tools = COACH_TOOLS; body.tool_choice = { type: 'none' }; }
            const r = await fetchWithTimeout('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY.value(), 'anthropic-version': '2023-06-01' }, body: await aiJson(body) }, 60000);
            const j = r.ok ? await r.json() : null, tx = j && Array.isArray(j.content) ? j.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim() : '';
            dbg.push({ r: 'secours', http: r.status, chars: tx.length });
            if(tx){ wrote = tx; send({ token: tx }); }
          } catch(e) { dbg.push({ r: 'secours', err: e.message }); }
          if(!wrote) send({ token: 'Je n\'ai pas réussi à formuler ma réponse. Repose-moi ta question ?' });
          console.warn('coachChat réponse vide', JSON.stringify(dbg));
        }
        // dernier échange relevé pour le diagnostic (Qualité du Coach)
        admin.database().ref(ADMIN_STATE + '/_coach_dbg').set({ at: Date.now(), mode: responseMode || 'chat', rounds: dbg.slice(0, 6), tools: used.join(',') || null, chars: wrote.length }).catch(() => {});
        res.write('data: [DONE]\n\n');
        res.end();
      } else {
        const reply = await callAnthropic(ANTHROPIC_API_KEY.value(), system, messages, maxTokens);
        res.json({ reply: reply || 'Réponse non disponible.' });   // (hors flux : modèle habituel)
      }
    } catch(e) {
      console.error('coachChat error:', e.message);
      if(!res.headersSent) res.status(500).json({ error: e.message });
    }
  }
);

exports.quickBrief = onRequest(
  {cors: true, secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 30, memory: '256MiB'},
  async (req, res) => {
    if(req.method==='OPTIONS'){res.set('Access-Control-Allow-Origin','*');res.set('Access-Control-Allow-Headers','Content-Type,Accept,Authorization');res.status(204).send('');return;}
    res.set('Access-Control-Allow-Origin','*');
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const {fc_repos_today, seances_today, jour, bodyhit, renfo_today} = req.body || {};
      let sit = null, alcLine = null, _st = {};
      try { const _db = admin.database(); _st = (await _db.ref(ADMIN_STATE).once('value')).val() || {}; sit = await buildTrainingSituation(_db, _st);
        alcLine = alcoholBriefText(_st, new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })); } catch(e) {}

      const fcLine = fc_repos_today
        ? `FC repos ce matin : ${fc_repos_today} bpm.`
        : null;

      const seancesLine = (seances_today||[]).length > 0
        ? (seances_today||[]).map(s => {
            const t = {ef:'EF', tempo:'Tempo', frac:'Fractionné', long:'Sortie longue', race:'Course'}[s.type] || s.type;
            return `${t} ${s.km}km${s.heure ? ' à '+s.heure : ''}`;
          }).join(' + ')
        : `Pas de séance prévue ce ${jour||'aujourd\'hui'}`;

      const _fx = coachFixedToday(_st, String(jour || '').toLowerCase()), bodyhitLine = _fx ? `Activité fixe : ${_fx}.` : null;
      const renfoLine = renfo_today ? `Renfo kiné : ${renfo_today}.` : null;
      const userMsg = [
        fcLine,
        `Programme : ${seancesLine}.`,
        bodyhitLine,
        renfoLine,
        alcLine,
        'Génère un brief matinal en 3-4 phrases. Mentionne tous les éléments fournis : séance run, activité fixe / renfo si présents, FC repos si fournie.',
        'Parle UNIQUEMENT de ce qui est fourni ci-dessus.',
        fcLine ? 'Commente brièvement la FC repos.' : 'Ne mentionne PAS la FC repos.',
        'Ton direct, 1 emoji, pas de tirets ni de listes.',
        'Termine par une phrase courte d\'encouragement.',
        sit ? 'Situation (pour calibrer le ton ; en période post-course, rappeler la reprise douce en quelques mots) :\n' + sit.text : null
      ].filter(Boolean).join('\n');

      const system = `Tu es le coach running de {{PRENOM}}. Brief matinal court et personnel. Maximum 4 phrases. Pas de blocs, pas de tirets, pas de recap semaine. Mentionne le renfo si present. Juste l'essentiel du jour.`;

      res.set('Content-Type', 'text/event-stream');
      res.set('Cache-Control', 'no-cache');
      res.set('X-Accel-Buffering', 'no');

      const streamRes = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY.value(), 'anthropic-version': '2023-06-01' },
        body: await aiJson({ model: AI_MODEL, max_tokens: 200, stream: true, system, messages: [{role:'user', content: userMsg}] })
      }, 28000);
      if (!streamRes.ok) {
        res.write('data: ' + JSON.stringify({token: 'Brief indisponible momentanément.'}) + '\n\n');
        res.write('data: [DONE]\n\n'); res.end(); return;
      }
      let _buf = '';
      for await (const chunk of streamRes.body) {
        _buf += Buffer.from(chunk).toString('utf-8');
        const lines = _buf.split('\n'); _buf = lines.pop();
        for(const line of lines) {
          if(!line.startsWith('data: ')) continue;
          const d = line.slice(6).trim();
          try {
            const p = JSON.parse(d);
            if(p.type === 'content_block_delta' && p.delta?.text)
              res.write(`data: ${JSON.stringify({token: p.delta.text})}\n\n`);
            if(p.type === 'message_stop') res.write('data: [DONE]\n\n');
          } catch(e) {}
        }
      }
      res.end();
    } catch(e) {
      console.error('quickBrief error:', e.message);
      res.status(500).json({error: e.message});
    }
  }
);

exports.morningBrief = onRequest(
  {cors: true, secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 120, memory: '256MiB'},
  async (req, res) => {
    if(req.method==='OPTIONS'){res.set('Access-Control-Allow-Origin','*');res.set('Access-Control-Allow-Headers','Content-Type,Accept,Authorization');res.status(204).send('');return;}
    res.set('Access-Control-Allow-Origin','*');
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const context = req.body?.context;
      if(!context){ res.status(400).json({error:'context requis'}); return; }
      let sit = null;
      try { const _db = admin.database(); sit = await buildTrainingSituation(_db, (await _db.ref(ADMIN_STATE).once('value')).val() || {}); } catch(e) { console.warn('morningBrief situation:', e.message); }

      const system = `Tu es le coach running de {{PRENOM}}. Ta mission : rédiger le brief du matin, UNIQUEMENT sur la journée d'aujourd'hui.

STRUCTURE OBLIGATOIRE — exactement dans cet ordre, pas de variation :

## ❤️ FC REPOS & RÉCUPÉRATION
Si le score de récupération WHOOP est disponible, l'annoncer en **gras** (ex: **Récup : 78 %**) + interprétation courte (≥67 % → bonne, 34-66 % → modérée, <34 % → fatigue). FC repos en **gras**, comparaison 7j. UNE phrase max.

## 🎯 SÉANCE DU JOUR
Si "Aucune séance planifiée" ET aucune activité fixe aujourd'hui : écrire UNIQUEMENT "🛌 Jour de repos — profites-en pour récupérer." et ARRÊTER.
Sinon : activité(s) prévue(s), distance si run, heure si connue. UNE phrase. Si heure_lecture >= 10 et heure de séance connue, indiquer "dans X heures" plutôt que "ce matin".

## ⚡ CONSIGNES & MÉTÉO
UNIQUEMENT si séance run ou renfo planifiée.
- EF : allure en **gras**, FC en **gras**, rappel FC max. Décharge : **+30s/km**.
- Tempo/Frac : allure blocs en **gras**, structure courte. Zone FC tempo : **${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).tLo}-${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).tHi} bpm** (80-87% FCmax). NE JAMAIS indiquer ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} bpm comme limite pour le tempo — ${hrZonesOf(typeof _prepSt!=='undefined'?_prepSt:null).efHi} est le plafond EF uniquement.
- Renfo : 3 exercices clés seulement.
- Activité fixe du jour (PROFIL) : la citer avec son heure.
Si météo disponible : ajouter UNE phrase sur température, conditions et impact séance (FC ajustée, allure, hydratation si T°>28°C).
INTERDIT : mention gel ou eau hors contexte chaleur.

## 🍌 NUTRITION
UNIQUEMENT si séance run. 2 lignes max :
Gels : <12km→aucun | 12-15km→**1 gel km 6** | 16-19km→**2 gels km 6&12** | 20-23km→**3 gels km 6,12,17** | 24-27km→**4 gels** | 28-41km→**5 gels** | ≥42km→**8 gels**.
Eau : <14km→aucune sauf chaleur >28°C(**500ml**) | ≥14km→**1L**.

RÈGLES ABSOLUES :
- ULTRA-CONCIS : 1 phrase par section. 5-6 lignes de texte MAXIMUM au total.
- Pas de tirets, pas de listes. Données chiffrées en **gras**.
- INTERDIT : récapituler la semaine passée ou parler de séances absentes de seances_du_jour.
- SITUATION D'ENTRAÎNEMENT (fournie en fin de message) : elle sert à calibrer. En PÉRIODE POST-COURSE, le dire en une phrase dans FC REPOS & RÉCUPÉRATION (ex. « J+10 après ton marathon : reprise en douceur ») et adapter les consignes (footing facile, aucune intensité), en la croisant avec la récupération WHOOP, la FC repos et la VFC. Semaine allégée ou course proche : le signaler en quelques mots.
- Si heure_lecture est fournie et >= 10 : adapter le ton ("dans X heures" / "cet après-midi").`;

      const seancesStr = (context.seances_du_jour||[]).map(s => {
        const t = {ef:'EF', tempo:'Tempo', frac:'Fractionné', long:'Sortie longue', renfo:'Renforcement', race:'Course'}[s.type] || s.type;
        return `${t}${s.km ? ' '+s.km+'km' : ''}${s.heure ? ' à '+s.heure : ''}${s.allure_cible ? ' — allure : '+s.allure_cible : ''}`;
      }).join(' + ') || 'Aucune séance planifiée';

      const recovLine = context.whoop_recovery_score != null
        ? `Score récupération WHOOP : ${context.whoop_recovery_score} %`
        : null;
      const fcLine = context.fc_repos_bpm
        ? `FC repos ce matin : ${context.fc_repos_bpm} bpm (moyenne 7j : ${context.fc_repos_moyenne_7j||'—'} bpm)${context.fc_repos_alerte ? ' ⚠️ '+context.fc_repos_alerte : ''}`
        : 'FC repos non saisie ce matin';

      const meteoLine = context.meteo
        ? `Météo : ${context.meteo.temperature}°C${context.meteo.conditions ? ' — '+context.meteo.conditions : ''}${context.meteo.conseil_chaleur ? ' — '+context.meteo.conseil_chaleur : ''}`
        : 'Météo non disponible';

      const memosLine = context.memos ? `\nNotes coach (mémos) :\n${context.memos}` : '';
      const heureLecture = context.heure_lecture !== undefined ? context.heure_lecture : null;
      const userMsg = `${context.jour} ${context.date}${heureLecture !== null ? ' — heure de lecture : '+heureLecture+'h' : ''}

${recovLine ? recovLine+'\n' : ''}${fcLine}${context.alcool && context.alcool.cette_nuit && typeof context.alcool.cette_nuit === 'object' ? '\nALCOOL (soirée d\'hier, effet estimé par le modèle personnel) : ' + JSON.stringify(context.alcool.cette_nuit) + '\nRÈGLE ALCOOL : la baisse de récupération / VFC / FC repos due à l\'alcool n\'est PAS de la fatigue d\'entraînement. Donne la récupération mesurée ET celle sans alcool (recup_sans_alcool_estimee) dans le bloc récupération, en une phrase, sans morale ; ne propose pas d\'alléger les jours suivants pour ça.' : ''}
${meteoLine}
Séances du jour : ${seancesStr}
Allure EF cible : ${context.allure_ef||'non renseignée'}
Allure marathon cible : ${context.allure_marathon||'non renseignée'}
${context.allure_tempo ? 'Allure tempo : '+context.allure_tempo : ''}
Consignes : ${context.consignes_ef||''}${memosLine}${sit ? '\n\n' + sit.text : ''}`;

      res.writeHead(200, {'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});

      const streamRes = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY.value(), 'anthropic-version': '2023-06-01' },
        body: await aiJson({ model: AI_MODEL, max_tokens: 350, stream: true, system, messages: [{role:'user', content: userMsg}] })
      }, 85000);
      if (!streamRes.ok) {
        res.write('data: ' + JSON.stringify({token: 'Brief indisponible momentanément.'}) + '\n\n');
        res.write('data: [DONE]\n\n'); res.end(); return;
      }
      let buffer = '';
      for await (const chunk of streamRes.body) {
        buffer += Buffer.from(chunk).toString('utf-8');
        const lines = buffer.split('\n'); buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === 'content_block_delta' && parsed.delta?.text)
              res.write('data: ' + JSON.stringify({token: parsed.delta.text}) + '\n\n');
            if (parsed.type === 'message_stop') res.write('data: [DONE]\n\n');
          } catch(e) {}
        }
      }
      res.end();
    } catch(e) {
      console.error('morningBrief error:', e.message);
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }
);

exports.addMemo = onRequest(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 60, memory: '256MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const { note, existingMemos } = req.body;
      const system = `Tu gères les mémos personnalisés du coach IA de {{PRENOM}}, un coureur qui prépare un marathon.
{{PRENOM}} vient d'envoyer une remarque explicite qu'il veut que son coach retienne pour toutes les prochaines conversations.
Tu dois intégrer cette nouvelle remarque dans les mémos existants de façon claire et concise.
Règles :
- Reformule la remarque comme une instruction pour le coach (ex: "Ne jamais dire demain si la séance est dans 2+ jours")
- Si la remarque indique qu'un problème est résolu (ex: "j'ai respecté mes allures"), supprime le mémo correspondant au problème
- Intègre-la aux mémos existants sans dupliquer
- Garde les mémos courts : 1 ligne par note, 15 notes maximum
- Réponds UNIQUEMENT avec les mémos mis à jour, en texte brut, 1 note par ligne
- Commence chaque ligne par "- "`;

      const today = new Date().toLocaleDateString('fr-FR', {day:'2-digit', month:'2-digit', year:'numeric'});
      const userMsg = `Mémos existants :
${existingMemos || '(aucun)'}

Nouvelle remarque de {{PRENOM}} (${today}) : "${note}"

Retourne les mémos mis à jour. Ajoute la date entre parenthèses à la fin de chaque nouvelle note au format (jj/mm/aaaa).`;
      const memos = await callAnthropic(ANTHROPIC_API_KEY.value(), system, [{role:'user', content: userMsg}], 400);
      res.json({ memos: memos || existingMemos });
    } catch(e) {
      console.error('addMemo error:', e.message);
      res.status(500).json({ error: e.message });
    }
  }
);

exports.extractMemos = onRequest(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 60, memory: '256MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const { history, existingMemos, recentPerfs } = req.body;
      const system = `Tu gères les mémos personnalisés du coach IA de {{PRENOM}}.
Tu dois mettre à jour les mémos existants selon la conversation ET les données de performances récentes.
Extrais UNIQUEMENT les faits personnels importants et durables : blessures, contraintes physiques, préférences, objectifs, contexte de vie, ressentis récurrents, points forts/faibles, tendances d'allure.

RÈGLES DE MISE À JOUR — ESSENTIELLES :
1. SUPPRESSION si problème résolu : compare CHAQUE mémo existant avec les performances récentes.
   Exemple : mémo dit 'accélère trop sur les tempos (4\'51 au lieu de 4\'55-5\'00)'
   → si les performances récentes montrent 4\'55-5\'02 sur les tempos, SUPPRIME ce mémo.
2. MISE À JOUR si partiellement amélioré : reformule le mémo pour refléter la tendance actuelle.
   Exemple : 'A tendance à accélérer sur les tempos — à surveiller en S9+'
3. CONSERVATION si toujours d\'actualité : garde le mémo tel quel.
4. AJOUT si nouvelle information importante détectée dans la conversation.
5. Les mémos doivent refléter la RÉALITÉ ACTUELLE, jamais l\'historique.
6. Maximum 12 lignes, 1 info par ligne, commence par '- '
7. Retourne toujours les mémos (même inchangés), jamais de message vide.`;

      const todayExtract = new Date().toLocaleDateString('fr-FR', {day:'2-digit', month:'2-digit', year:'numeric'});
      const perfsSection = recentPerfs ? `\n\nPerformances récentes (données objectives) :\n${recentPerfs}` : '';
      const userMsg = `Mémos existants :\n${existingMemos||'(aucun)'}${perfsSection}\n\nConversation récente (${todayExtract}) :\n${(history||[]).map(m=>`${m.role==='user'?'{{PRENOM}}':'Coach'}: ${m.content}`).join('\n')}\n\nAnalyse les mémos vs les performances récentes. Retourne les mémos mis à jour. Ajoute la date (${todayExtract}) aux nouvelles notes.`;
      const memos = await callAnthropic(ANTHROPIC_API_KEY.value(), system, [{role:'user', content: userMsg}], 400);
      res.json({ memos: memos || existingMemos || '' });
    } catch(e) {
      console.error('extractMemos error:', e.message);
      res.status(500).json({ error: e.message });
    }
  }
);

exports.adminTestNotif = onRequest(
  { secrets: [VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, ANTHROPIC_API_KEY], cors: true, timeoutSeconds: 120, memory: '512MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    const { type } = req.body || {};
    try {
      const db = admin.database();
      const snap = await db.ref(`${ADMIN_STATE}/whoop_token`).once('value');
      const hasWhoop = !!(snap.val()?.access_token);

      const notifs = {
        'reveil-matin':      { title: "💪 C'est parti pour aujourd'hui !", body: "Enregistre ton réveil → reçois ton brief du matin 🏃‍♂️", tag: 'fc-repos' },
        'rappel-14h':        { title: "⏰ Hey, t'as oublié quelque chose !", body: "Ton brief du matin t'attend — enregistre ton réveil 👆", tag: 'fc-repos-14h' },
        'avant-seance':      { title: '⏱️ Séance dans 1h', body: '👟 Course facile à 7:00 (exemple). Prépare-toi !', tag: 'session-reminder' },
        'seance-non-validee':{ title: '⚠️ Séance non validée', body: 'Tu as une séance non validée aujourd\'hui — valide-la dans l\'app 🏃', tag: 'unvalidated-reminder' },
        'semaine-complete':  { title: '🎉 Semaine complète !', body: 'Toutes tes séances sont faites cette semaine. Excellent travail 💪', tag: 'week-complete' },
        'planif-semaine':    { title: '📅 Plan S+1', body: 'Vérifie tes horaires de séances et renfos pour la semaine ! 🏃💪', tag: 'planif-reminder' },
        'shaker-post-run':   { title: '🥤 Rappel protéines !', body: 'Belle séance ! N\'oublie pas ton shaker de récupération 💪', tag: 'shaker-post-run' },
        'shaker-midi':       { title: '🥤 Pense à ton shaker !', body: 'Pas de séance aujourd\'hui ? Prends quand même tes protéines du midi 💪', tag: 'shaker-noon' },
        'brief-matin':       null,
        'bilan-semaine':     null,
      };

      if (type === 'brief-matin') {
        const today = new Date().toISOString().slice(0, 10);
        // Effacer les flags pour permettre une régénération complète
        await db.ref(`${ADMIN_STATE}/_brief_fc_notif_${today}`).remove();
        await db.ref(`${ADMIN_STATE}/_brief_matin_${today}`).remove();
        await db.ref(`${ADMIN_STATE}/_brief_pending`).remove();

        // Générer le brief immédiatement (sans contrainte horaire)
        const stateSnap = await db.ref(ADMIN_STATE).once('value');
        const st = stateSnap.val() || {};
        const cw = getCurrentWeek(st);

        const { briefContent, pushBody } = await generateMorningBriefContent(
          ANTHROPIC_API_KEY.value(), db, st, cw, today
        );

        // Stocker le brief pour que le Coach l'affiche au tap de la notif
        // Ne PAS poser _brief_matin_today : c'est un test, il ne doit pas bloquer le flux réel du matin
        if (briefContent) {
          await db.ref(`${ADMIN_STATE}/_brief_pending`).set({ content: briefContent, date: today, type: 'morning_brief', test: true });   // essai : ouvert même l'après-midi
        }
        await db.ref(`${ADMIN_STATE}/_open_coach`).set(true);

        const notifTitle = '🌅 Brief du matin — TEST';
        const notifBody = pushBody || 'Brief matinal prêt — ouvre le Coach IA 🏃';
        const pushSent = await sendPush(VAPID_PUBLIC_KEY.value(), VAPID_PRIVATE_KEY.value(), notifTitle, notifBody, 'brief-matin-test', '/');

        res.json({
          success: true,
          message: pushSent
            ? 'Brief généré et push envoyée.'
            : 'Brief généré mais push non envoyée (subscription manquante ou expirée) — ouvre le Coach dans l\'app.',
          pushSent
        });
        return;
      }

      if (type === 'bilan-semaine') {
        const today = new Date().toISOString().slice(0, 10);
        await db.ref(`${ADMIN_STATE}/_brief_pending`).remove();
        await db.ref(`${ADMIN_STATE}/_bilan_semaine_${today}`).remove();
        const stateSnap = await db.ref(ADMIN_STATE).once('value');
        const st = stateSnap.val() || {};
        const cw = getCurrentWeek(st);
        const { bilanContent, pushBody } = await generateWeeklyBilanContent(ANTHROPIC_API_KEY.value(), db, st, cw);
        if (bilanContent) {
          await db.ref(`${ADMIN_STATE}/_brief_pending`).set({ content: bilanContent, date: today, type: 'weekly_bilan' });
        }
        await db.ref(`${ADMIN_STATE}/_open_coach`).set(true);
        const pushSent = await sendPush(VAPID_PUBLIC_KEY.value(), VAPID_PRIVATE_KEY.value(), `📊 Bilan S${cw} — TEST`, pushBody || 'Bilan de semaine prêt — ouvre le Coach 📊', 'bilan-semaine-test', '/');
        res.json({ success: true, message: pushSent ? 'Bilan généré et push envoyée.' : 'Bilan généré — ouvre le Coach dans l\'app.', pushSent });
        return;
      }

      const notif = notifs[type];
      if (!notif) { res.json({ success: false, error: 'Type inconnu: ' + type }); return; }

      await sendPush(VAPID_PUBLIC_KEY.value(), VAPID_PRIVATE_KEY.value(), notif.title, notif.body, notif.tag, '/');
      res.json({ success: true });
    } catch(e) {
      res.status(500).json({ error: e.message });
    }
  }
);

exports.adminTriggerBrief = onRequest(
  { cors: true },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const db = admin.database();
      const ADMIN_STATE = `users/${ADMIN_UID}/state`;
      const today = new Date().toISOString().slice(0, 10);
      await db.ref(`${ADMIN_STATE}/_brief_fc_notif_${today}`).remove();
      await db.ref(`${ADMIN_STATE}/_brief_matin_${today}`).remove();
      await db.ref(`${ADMIN_STATE}/_brief_trigger`).set({ ts: Date.now(), date: today, test: true });   // essai : envoyé même l'après-midi
      res.json({ success: true });
    } catch(e) {
      res.status(500).json({ error: e.message });
    }
  }
);


// ─── Plan › « MAJ le plan » : relecture du plan par le Coach ─────────────────
// Reçoit le plan (séances faites avec leurs résultats, séances à venir), le niveau calculé dans l'app, les contrôles
// et propositions automatiques ; renvoie un avis et des modifications JSON (séances à venir uniquement), validées ici.
// ─── Plan : éléments communs à la relecture du Coach (planReview) et à la discussion « Mon plan » (planChat) ───
const PLAN_PRINCIPLES = `CE QUE TU DOIS ANALYSER D'ABORD :
- Son historique (prépas précédentes : km réalisés par semaine, volume habituel, pic, sortie longue max, séances de qualité et allures tenues). C'est sa CHARGE CHRONIQUE : elle fixe ce qu'il peut encaisser, pas la semaine précédente seule.
- Son niveau actuel (équivalent VDOT d'après records et séances) et l'écart avec l'objectif.
- Ses séances réalisées dans le plan en cours (allures, FC, ressenti).

PRINCIPES :
- Volume : la règle des +10-15 %/semaine vaut pour construire un volume jamais tenu. Sous son volume habituel (reprise après une course, retour après coupure), remonter plus vite est normal et souhaitable : après un marathon, ~40-50 % du volume habituel la 1re semaine, ~60-70 % la 2e, ~75-90 % la 3e, puis plein volume. Ne réduis pas un volume qui reste sous sa charge habituelle.
- Sortie longue : le repère 35-40 % du volume n'a de sens qu'au-dessus de ~40 km/sem ; une sortie longue de 8-12 km n'est jamais un risque pour un marathonien.
- Post-marathon : l'intensité revient progressivement (lignes droites puis fractionné court dès ~J+14-18 si les sensations sont bonnes) ; une course de 10 km à ~5 semaines d'un marathon se prépare avec du seuil et de la VMA, pas seulement du footing.
- Allures : suivent le niveau ACTUEL (VDOT fourni). L'allure course peut viser l'objectif s'il est à moins de ~3 % du niveau actuel, sinon s'en rapprocher.
- Respecte l'intention de chaque séance et la structure de la semaine (jours, nombre de séances).
- TITRE ET CONSIGNE COHÉRENTS : si ta consigne retire les accélérations / lignes droites / éducatifs, ou si tu changes le type de séance, renvoie aussi un « title » qui correspond (« Footing EF », pas « Footing EF + accélérations » avec « sans accélération »). Jamais un titre qui contredit la consigne.
- Séances trop dures (FC élevée, allures non tenues) → alléger ; trop faciles (allures dépassées à FC basse) → durcir.
- Les « propositions automatiques » sont CONSERVÉES par défaut et s'ajoutent à tes changements : ne les recopie pas. Chacune a un "champ" : detail (allure / consigne), km, ou session (remplacement de la séance entière : footing à la place d'une séance de qualité si fatigue ou douleur, test 5 km…) ; "retenue": false = décochée par l'athlète. Pour en modifier une, renvoie un changement sur la même ref et le même champ (pour une proposition "session", ton "detail" s'applique à la nouvelle séance) ; pour l'écarter, mets "ref:champ" (ou "ref" pour toutes celles de la séance) dans "rejected". Les « contrôles automatiques » sont indicatifs : dis-le si une alerte n'est pas pertinente vu son historique.
- RECETTE PERSONNELLE : elle résume ce que ses prépas précédentes ont montré (hausse de volume encaissée, affûtage qui a marché, allures tenues). Respecte-la sauf raison claire, et dis-le quand tu t'en écartes.
- ALCOOL : une récupération WHOOP basse, une VFC basse ou une FC repos haute le lendemain d'un soir d'alcool (voir « Alcool » dans les données, et les champs « alcool » de WHOOP) ne sont PAS une surcharge d'entraînement : ne pas alléger le plan pour ça ; les séances du lendemain d'une soirée ont une FC plus haute, ne pas en déduire une baisse de forme.
- PRIORITÉS en cas de conflit : 1) douleur, fatigue (WHOOP, effort ressenti) ; 2) récupération après course ; 3) volume habituel et progression ; 4) performance (allures, objectif).
- CONTINUITÉ : l'« historique des modifications » liste ce qui a déjà été changé et appliqué lors des relectures précédentes (souvent par toi). Ces décisions sont acquises : ne les annule pas et ne les retouche pas, sauf fait nouveau (séance réalisée depuis, record, ressenti, résultat qui contredit le choix) — et dans ce cas dis-le dans la raison. Si aucune donnée nouvelle depuis ta dernière relecture, renvoie "changes": [] (sauf erreur manifeste) et dis simplement que le plan est à jour — sauf si la relecture est « redemandée par l'athlète » : propose alors ce que tu juges vraiment utile.
- DONNÉES RÉELLES : appuie-toi sur la charge réelle (ratio 7 j / 28 j idéalement 0,8-1,3), le volume conseillé par semaine (il tient compte de ta base, de la reprise après course et de l'affûtage ; les propositions de km correspondantes sont déjà dans les propositions automatiques), la dérive cardiaque (> 5 % : ne pas accélérer l'endurance), WHOOP (fatigue = alléger les 3 prochains jours) et les allures tenues ou non (souvent pas tenues = plus prudent). Effort ressenti élevé sur des footings (RPE ≥ 7) = fatigue ; douleur gênante ou forte = pas d'intensité ni de hausse de volume tant qu'elle persiste (conseille de consulter si elle dure). Si la trajectoire rend l'objectif « ambitieux », dis-le franchement et propose ce qui peut le rapprocher.
- Ne change que ce qui a un vrai effet sur la performance ou le risque : pas de retouche de 1 km, pas de changement cosmétique. Mieux vaut 0 à 5 changements forts que 10 petits. Tu peux AUGMENTER (volume, intensité) autant que réduire.

TEST VMA : une séance « VMA · test demi-Cooper » (6 min à fond, VMA = distance / 100) mesure la VMA : ne la transforme pas, ne la déplace pas sauf fatigue ou douleur, ni la veille d'une sortie longue ni le lendemain d'une séance dure ; après le test, « test_vma » donne la VMA et les allures en % de VMA (EF 65-75 %, semi 85-88 %, seuil 86-90 %, VMA longue 95-100 %) : sers-t'en pour vérifier que les allures du plan sont cohérentes (le niveau calculé en tient déjà compte).
BIBLIOTHÈQUE DE SÉANCES : les données contiennent « bibliotheque » (modèles de séances de coach : id, nom, effet, phases, paliers). Pour remplacer une séance de qualité, une sortie longue ou un footing, tu peux choisir un modèle : {"ref": "...", "lib": "<id>", "palier": 1, "reason": "..."} — l'application écrit alors la séance détaillée (échauffement, blocs, allures, FC) aux allures de {{PRENOM}}. Varie les modèles : jamais le même en 3 semaines, l'effet recherché suit la phase (base : force, seuil ; développement : VO₂max, seuil ; spécifique : allure course ; affûtage : rappels courts). Une séance dont « lib » est déjà renseigné vient de la bibliothèque : n'en réécris pas la consigne à la main, change de modèle ou de palier. La version pro n'est utile que quand il y a une raison : « pro_conseillee » liste les séances où l'application la conseille (ou conseille de revenir à la classique pour garder simple) et pourquoi ; ailleurs, garde la séance classique.
FORMAT DES CONSIGNES (champ "detail") — identique au plan : court, l'allure d'abord, ex. « 3 km EF · 4 × 1000 m à 4'12 — 4'16 /km · récup 2 min » ou « 5'30 — 6'10 /km ». ÉCHAUFFEMENT : toujours 3 km EF au moins avant le cœur d'une séance de qualité (jamais « 2 km EF ») ; c'est le retour au calme qui s'ajuste. Allures au format m'ss avec « — » entre deux bornes et « /km ».

`;
// séances modifiables (à venir, non faites, ni repos) et plan compact envoyé au Coach
function planEditable(b){
  const editable = Object.create(null);
  b.plan.forEach((w) => (w.sessions || []).forEach((s) => { if (s && /^extra_w\d+_s\d+$/.test(String(s.ref)) && !s.done && s.type !== 'rest' && (!s.date || !b.today || s.date >= b.today)) editable[s.ref] = s; }));
  const compact = b.plan.map((w) => ({ semaine: w.w, phase: w.meta && w.meta.phase, recup: !!(w.meta && w.meta.isRecov), pic: !!(w.meta && w.meta.isPeak), affutage: !!(w.meta && w.meta.isTaper),
    seances: (w.sessions || []).map((s) => Object.assign({ ref: s.ref, date: s.date, type: s.type, titre: s.title, consigne: s.detail, km: s.km }, s.lib ? { lib: String(s.lib).slice(0, 40) } : {},
      s.done ? { fait: true, resultat: s.result } : { modifiable: !!editable[s.ref] })) }));
  return { editable, compact };
}
// toutes les données de l'athlète et du plan, en texte pour le Coach
function planDataText(b, situation, compact){
  const hist = Array.isArray(b.history) ? b.history.slice(0, 2) : [];
  return `Aujourd'hui : ${b.today || ''}
Course objectif : ${JSON.stringify(b.race || {})}
Niveau calculé dans l'app : ${JSON.stringify(b.fitness || 'non disponible (aucun record ni séance exploitable)')}
Volume habituel (charge chronique, dernière prépa) : ${b.habitualKm ? b.habitualKm + ' km/semaine' : 'inconnu'}
Charge réelle (séances validées) : ${b.charge ? JSON.stringify(b.charge) : 'inconnue'}
Volume par semaine (prévu / fait / conseillé par le calcul) : ${b.volume ? JSON.stringify(Object.assign({}, b.volume, { semaines: (b.volume.semaines || []).slice(0, 40) })) : 'non calculé'}
Dérive cardiaque des footings et sorties longues (splits Strava, < 5 % = endurance solide) : ${b.derive_cardiaque ? JSON.stringify(b.derive_cardiaque) : 'non mesurée'}
Récupération WHOOP (3 derniers jours) : ${b.whoop ? JSON.stringify(b.whoop) : 'pas de données'}
Alcool (saisi chaque matin, effet estimé sur la récupération, modèle personnel) : ${b.alcool ? JSON.stringify(b.alcool) : 'non renseigné'}
Recette personnelle (tirée de ses prépas précédentes : progression de volume encaissée, affûtage de sa meilleure course, réglage des allures) : ${b.recette ? JSON.stringify(b.recette) : 'pas encore de prépa terminée'}
Bilan de sa dernière prépa terminée : ${b.dernier_bilan ? JSON.stringify(Object.assign({}, b.dernier_bilan, { lecons: (b.dernier_bilan.lecons || []).slice(0, 8) })) : 'aucun'}
Effort ressenti (RPE 1-10) des séances récentes et charge ressentie 7 j / 28 j : ${b.effort_ressenti ? JSON.stringify(Object.assign({}, b.effort_ressenti, { seances_14j: (b.effort_ressenti.seances_14j || []).slice(-12) })) : 'non renseigné'}
Douleurs signalées (5 derniers jours ; niveau 1 légère, 2 gênante, 3 forte) : ${Array.isArray(b.douleurs) && b.douleurs.length ? JSON.stringify(b.douleurs.slice(0, 10)) : 'aucune'}
Allures proposées lors des mises à jour précédentes : tenues ou non : ${b.allures_tenues ? JSON.stringify(Object.assign({}, b.allures_tenues, { detail: (b.allures_tenues.detail || []).slice(-10) })) : 'pas encore de recul'}
Trajectoire (niveau, tendance, projection au jour J) : ${b.trajectoire ? JSON.stringify(b.trajectoire) : 'non calculée'}
Période post-course jusqu'au : ${b.postRaceUntil || 'aucune'}
HISTORIQUE (prépas précédentes, la plus récente d'abord) : ${hist.length ? JSON.stringify(hist.map((h) => Object.assign({}, h, { seances_qualite: (h.seances_qualite || []).slice(-8), km_realises_par_semaine: (h.km_realises_par_semaine || []).slice(-40) }))) : 'aucun'}
Ta dernière relecture : ${b.lastCoachReview ? JSON.stringify(b.lastCoachReview) : 'aucune'}
Données nouvelles depuis ta dernière relecture (séances réalisées) : ${b.lastCoachReview ? (Array.isArray(b.newSince) && b.newSince.length ? JSON.stringify(b.newSince.slice(-15)) : 'AUCUNE') : 'première relecture'}
Historique des modifications déjà appliquées (la plus récente en dernier) : ${Array.isArray(b.reviewHistory) && b.reviewHistory.length ? JSON.stringify(b.reviewHistory.slice(-4).map((h) => Object.assign({}, h, { changements: (h.changements || []).slice(0, 25) }))) : 'aucune'}
Contrôles automatiques : ${JSON.stringify((Array.isArray(b.warnings) ? b.warnings : []).slice(0, 20))}
Ce qu'il encaisse (séances récentes : facile / juste / dure) : ${b.absorption ? JSON.stringify(Object.assign({}, b.absorption, { seances: (b.absorption.seances || []).slice(0, 8) })) : 'pas encore mesuré'}
Réglage des paliers (hausses tenues ou non) : ${b.reglage_paliers ? JSON.stringify(b.reglage_paliers) : 'aucun recul'}
${b.feu_vert ? 'Feu vert : ' + String(b.feu_vert).slice(0, 200) + '\n' : ''}${b.objectif_a_revoir ? 'Objectif à revoir : ' + JSON.stringify(b.objectif_a_revoir) + '\n' : ''}Tout son historique rejoué (prédictions vérifiées, hausse de volume tenue, meilleur volume, effort habituel) : ${b.historique_appris ? JSON.stringify(Object.assign({}, b.historique_appris, { courses_rejouees: (b.historique_appris.courses_rejouees || []).slice(0, 6) })) : 'non calculé'}
Profil de coureur (forces, faiblesses, priorités) : ${b.profil_coureur ? JSON.stringify(b.profil_coureur) : 'non calculé'}
Test VMA (demi-Cooper) : ${b.test_vma ? JSON.stringify(b.test_vma).slice(0, 700) : 'aucun encore'}
Version pro conseillée : ${Array.isArray(b.pro_conseillee) && b.pro_conseillee.length ? JSON.stringify(b.pro_conseillee) : 'aucune'}
Bibliothèque de séances : ${Array.isArray(b.bibliotheque) ? JSON.stringify(b.bibliotheque.slice(0, 80)) : 'indisponible'}
${b.force ? 'Relecture REDEMANDÉE PAR L\'ATHLÈTE (mêmes données que ta dernière relecture) : il attend un regard neuf.\n' : ''}${b.next ? 'PRÉPA À VENIR, pas encore commencée (début ' + String(b.startDate || '').slice(0, 10) + ') : la situation actuelle (semaine en cours, récupération, charge) ne s\'applique pas à ses premières semaines ; raisonne depuis son démarrage.\n' : ''}Propositions automatiques : ${JSON.stringify((Array.isArray(b.proposals) ? b.proposals : []).slice(0, 40))}
Séances mises en attente (non accélérées automatiquement car tôt dans la récupération ; à toi de juger, change leur "detail" si l'accélération est justifiée) : ${JSON.stringify(Array.isArray(b.held) ? b.held.slice(0, 20) : [])}
${b.memos ? 'Mémos du coach : ' + String(b.memos).slice(-1500) + '\n' : ''}${situation ? '\n' + situation + '\n' : ''}
PLAN COMPLET :
${JSON.stringify(compact)}`;
}
// changements du Coach validés : séances modifiables seulement, champs nettoyés, km bornés autour du plan
// moteur de l'app (titres cohérents), chargé une fois par instance
let _planEngine = null;
function planEngine(){ if (!_planEngine) _planEngine = require('./engine').loadEngine({}); return _planEngine; }
function planCleanChanges(list, editable, opts){
  opts = opts || {};
  const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined);
  const clean = (v, n) => { const x = str(v, n); return x ? x.replace(/\|/g, '·').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ') : undefined; };
  const seenRef = Object.create(null), all = Array.isArray(list) ? list : [];
  // séance créée : date à venir (aujourd'hui compris, 120 jours au plus), heure, type, titre, consigne, km (0,5 à 42,2)
  const iso = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? String(d) : null;
  const adds = !opts.today ? [] : all.filter((c) => c && c.add && typeof c.add === 'object').slice(0, 4).map((c) => {
    const a = c.add, date = iso(a.date), km = Math.round((parseFloat(a.km) || 0) * 10) / 10, title = clean(a.title, 80);
    const max = new Date(Date.parse(opts.today + 'T12:00:00Z') + 120 * 864e5).toISOString().slice(0, 10);
    if (!date || date < opts.today || date > max || !title || !(km >= 0.5 && km <= 42.2)) return null;
    const type = ['ef', 'long', 'tempo', 'frac', 'race'].includes(a.type) ? a.type : 'ef';
    const time = /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(a.time || '')) ? String(a.time).padStart(5, '0') : null;
    return { add: { date, time, type, title, detail: clean(a.detail, 300) || '', km }, reason: clean(c.reason, 160) || '' };
  }).filter(Boolean);
  // séance retirée (« non prévue ») : séance modifiable seulement
  const skips = all.filter((c) => c && c.skip === true && typeof c.ref === 'string' && editable[c.ref] && !seenRef[c.ref] && (seenRef[c.ref] = 1)).slice(0, 6)
    .map((c) => ({ ref: c.ref, skip: true, reason: clean(c.reason, 160) || '' }));
  return adds.concat(skips, all.filter((c) => c && !c.add && c.skip !== true && typeof c.ref === 'string' && editable[c.ref] && !seenRef[c.ref] && (seenRef[c.ref] = 1)).slice(0, 12).map((c) => {
    const s = editable[c.ref], o = { ref: c.ref, reason: clean(c.reason, 160) || '' }, race = s.type === 'race', km0 = parseFloat(s.km) || 0;
    const d = clean(c.detail, 300); if (d) o.detail = d;
    const t = clean(c.title, 80); if (t && !race) o.title = t;
    // km : bornés autour du plan (au plus ×1,5 ou +6 km, au moins ×0,4), 42 km maximum ; course : sa distance (1 à 42,2 km, échauffement compris ou non)
    const km = parseFloat(c.km);
    if (isFinite(km) && km > 0 && race){ if (opts.raceKm && km >= 1 && km <= 42.2) o.km = Math.round(km * 10) / 10; }   // « Mon plan » seulement (relecture : course intouchable)
    else if (isFinite(km) && km > 0){ const hi = Math.min(42, Math.max(km0 * 1.5, km0 + 6)), lo = km0 ? km0 * 0.4 : 1; if (km <= hi && km >= lo) o.km = Math.round(km * 10) / 10; }
    // type : seulement avec une nouvelle consigne qui va avec
    if (['ef', 'long', 'tempo', 'frac'].includes(c.type) && c.type !== s.type && !race && o.detail) o.type = c.type;
    // séance de la bibliothèque (session-lib.js de l'app) : modèle + palier, l'app écrit la séance détaillée aux allures du coureur
    if (!race && typeof c.lib === 'string' && /^[a-z0-9-]{2,30}$/.test(c.lib)) { o.lib = c.lib; const r = parseInt(c.palier); if (r >= 1 && r <= 8) o.r = r - 1; delete o.detail; delete o.title; delete o.type; delete o.km; return o; }
    // titre accordé à la consigne et au type (même règle que l'app, prTitleFor du moteur)
    if (!race && (o.detail || o.type || o.title)) {
      try {
        const t0 = o.title || s.title || '', t1 = planEngine().prTitleFor(t0, o.detail || s.detail, o.type || s.type, o.detail ? s.detail : undefined);
        if (t1 && t1 !== t0) o.title = t1;
        if (o.title && o.title === s.title) delete o.title;
      } catch (e) {}
    }
    return o;
  }).filter((o) => o.detail || o.title || o.km || o.type || o.lib));
}

exports.planReview = onRequest(
  { secrets: [ANTHROPIC_API_KEY], cors: true, timeoutSeconds: 120, memory: '512MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const b = req.body || {};
      if (!Array.isArray(b.plan) || !b.plan.length) { res.status(400).json({ success: false, error: 'plan requis' }); return; }
      const db = admin.database();
      let situation = '';
      if (!b.next) { try { situation = (await buildTrainingSituation(db, (await db.ref(ADMIN_STATE).once('value')).val() || {}, b.today, { planReview: true })).text; } catch(e) {} }
      // séances modifiables : à venir, non réalisées, ni repos ni course (objet sans prototype, refs au format attendu)
      const { editable, compact } = planEditable(b);
      const system = `Tu es un entraîneur de course à pied de haut niveau (Daniels, Pfitzinger, Canova, Magness), coach personnel de {{PRENOM}}, coureur expérimenté. On te demande de relire son plan et de l'optimiser pour la PERFORMANCE, à partir de son historique, de ses résultats réels et de sa situation. Tu n'es pas là pour tout sécuriser : un plan trop prudent est aussi un mauvais plan.

${PLAN_PRINCIPLES}
RÉPONSE : uniquement un objet JSON valide, sans texte autour :
{"assessment":"2 ou 3 phrases courtes (300 caractères max), tutoiement : le verdict et l'idée principale, sans répéter le détail des changements",
 "changes":[{"ref":"extra_w3_s1","detail":"nouvelle consigne (facultatif)","title":"nouveau titre (facultatif)","km":10,"type":"ef|long|tempo|frac (facultatif)","reason":"10 à 15 mots maximum"}],
 "rejected":["ref:champ (ou ref) des propositions automatiques que tu écartes (facultatif)"]}
IMPORTANT : l'avis ne décrit QUE ce qui est réellement dans "changes" (et les propositions automatiques conservées) ; n'annonce jamais un changement que tu ne renvoies pas.
Règles : uniquement des "ref" marquées modifiable ; ne mets dans chaque objet que les champs qui changent ; 8 changements au plus ; ne modifie jamais la séance de course elle-même sauf sa consigne.`;
      const userMsg = planDataText(b, situation, compact);
      const out = await callAnthropic(ANTHROPIC_API_KEY.value(), system, [{ role: 'user', content: userMsg }], 6000, undefined, { timeout: 100000, full: true });
      const raw = out && out.text;
      if (!raw) { res.status(502).json({ success: false, error: 'réponse vide' }); return; }
      if (out.stop === 'max_tokens') { res.status(502).json({ success: false, error: 'réponse du Coach trop longue, coupée : réessaie' }); return; }
      let j = null;
      try { const t = String(raw).replace(/^```(?:json)?\s*|\s*```$/g, ''); j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch(e) { j = null; }
      if (!j) { res.status(502).json({ success: false, error: 'réponse illisible' }); return; }
      const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined);
      const changes = planCleanChanges(j.changes, editable);
      const auto = new Set((Array.isArray(b.proposals) ? b.proposals : []).map((p) => p && p.ref).filter(Boolean));
      const rejected = (Array.isArray(j.rejected) ? j.rejected : []).filter((r) => typeof r === 'string' && auto.has(r.split(':')[0])).slice(0, 30);
      res.json({ success: true, assessment: str(j.assessment, 500) || '', changes, rejected });
    } catch(e) {
      console.error('planReview error:', e.message);
      res.status(500).json({ success: false, error: e.message });
    }
  }
);

// Discussion « Mon plan » (onglet Coach) : {{PRENOM}} parle de son plan (ressenti, volume, contraintes) ; le Coach répond et peut
// proposer des changements (mêmes règles et mêmes contrôles que la relecture du plan) qu'il valide ou non dans l'app.
exports.planChat = onRequest(
  { secrets: [ANTHROPIC_API_KEY], cors: true, timeoutSeconds: 120, memory: '512MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const b = req.body || {};
      const message = String(b.message || '').replace(/\s+/g, ' ').trim().slice(0, 1500);
      if (!message) { res.status(400).json({ success: false, error: 'message requis' }); return; }
      if (!Array.isArray(b.plan) || !b.plan.length) { res.status(400).json({ success: false, error: 'plan requis' }); return; }
      const db = admin.database();
      let situation = '';
      if (!b.next) { try { situation = (await buildTrainingSituation(db, (await db.ref(ADMIN_STATE).once('value')).val() || {}, b.today, { planReview: true })).text; } catch(e) {} }
      const { editable, compact } = planEditable(b);
      const system = `Tu es le coach running personnel de {{PRENOM}}. Dans ce fil, vous parlez UNIQUEMENT de son plan d'entraînement : son ressenti sur les séances et les semaines, le volume, l'intensité, l'organisation, les ajustements. Tu as tout son plan et ses données.

${PLAN_PRINCIPLES}
CONVERSATION :
- Réponds à ce qu'il dit, en 2 à 5 phrases, tutoiement, chaleureux et concret : appuie-toi sur ses chiffres (km faits / prévus, allures, charge, semaines). Pas de titres ni de listes ; **gras** pour les chiffres clés seulement.
- Son ressenti compte. S'il dit que ça s'est bien passé et qu'il voudrait plus, vérifie dans ses données (charge réelle 7 j / 28 j, volume habituel, recette, WHOOP, douleurs, récupération après course) : si c'est sûr, propose une hausse RAISONNABLE et chiffrée ; sinon explique pourquoi pas maintenant et propose une alternative (plus tard, ou autrement).
- S'il veut moins, ou annonce une contrainte (jour indisponible, fatigue, voyage, douleur), adapte le plan.
- Tout changement utile va dans "changes" (modifier, créer ou retirer des séances) : il les verra comme des propositions à valider d'un geste. Annonce-les dans ta réponse en une phrase (« je te propose de passer la sortie longue de dimanche de 12 à 14 km »). N'annonce JAMAIS un changement que tu ne renvoies pas, et ne renvoie pas un changement sans l'annoncer.
- Propositions automatiques de l'app (calcul) : si tu les approuves dans ce contexte, mets leur "ref:champ" dans "auto" ; elles seront proposées avec les tiennes (dis-le en une phrase).
- S'il manque une information indispensable, pose UNE question courte au lieu de proposer.
- Hors sujet (autre chose que le plan) : réponds en une phrase et rappelle que ce fil sert au plan (le reste : onglet Coach).
- Ce que la conversation a déjà réglé (propositions appliquées ou refusées) est acquis : ne le repropose pas, sauf s'il le redemande.

RÉPONSE : uniquement un objet JSON valide, sans texte autour :
{"reply":"ta réponse (900 caractères max)","changes":[{"ref":"extra_w3_s1","detail":"nouvelle consigne (facultatif)","title":"nouveau titre (facultatif)","km":12,"type":"ef|long|tempo|frac (facultatif)","reason":"10 à 15 mots"}],"auto":["ref:champ"]}
Tu as TOUS les accès au plan à venir :
- MODIFIER une séance : objet avec sa "ref" et seulement les champs qui changent.
- CRÉER une séance : {"add":{"date":"AAAA-MM-JJ","time":"HH:MM","type":"ef|long|tempo|frac|race","title":"Échauffement","detail":"consigne","km":2.5},"reason":"…"} (date à partir d'aujourd'hui).
- RETIRER une séance : {"ref":"extra_w3_s1","skip":true,"reason":"…"}.
- Séance de course : tu peux changer sa consigne et ses km (jamais son titre ni son type). Exemple — il veut valider l'échauffement à part (deux activités Strava) : la course passe à sa vraie distance (10 km) et tu CRÉES une séance « Échauffement » le même jour, 30 min avant le départ, avec ses km.
Règles : uniquement des "ref" marquées modifiable ; 8 changements au plus. Ne dis jamais que tu ne peux pas créer, retirer ou modifier une séance.`;
      const thread = (Array.isArray(b.thread) ? b.thread : []).slice(-12).map((m) => {
        const who = m && m.r === 'u' ? '{{PRENOM}}' : 'Coach';
        const ch = m && Array.isArray(m.ch) && m.ch.length ? ' [propositions : ' + m.ch.slice(0, 8).map((c) => (c.title || c.ref) + ' — ' + c.field + ' : ' + c.before + ' → ' + c.after).join(' ; ') + ' — ' + (m.st === 'applied' ? 'APPLIQUÉES' : m.st === 'dismissed' ? 'REFUSÉES' : m.st === 'undone' ? 'ANNULÉES' : 'en attente') + ']' : '';
        return who + ' : ' + String((m && m.t) || '').slice(0, 900) + ch;
      });
      const userMsg = planDataText(b, situation, compact)
        + `\n\nCONVERSATION SUR LE PLAN (la plus récente en dernier) :\n${thread.length ? thread.join('\n') : '(début de la conversation)'}\n\nMESSAGE DE L'ATHLÈTE : ${message}`;
      const out = await callAnthropic(ANTHROPIC_API_KEY.value(), system, [{ role: 'user', content: userMsg }], 3000, undefined, { timeout: 100000, full: true });
      const raw = out && out.text;
      if (!raw) { res.status(502).json({ success: false, error: 'réponse vide' }); return; }
      let j = null;
      try { const t = String(raw).replace(/^```(?:json)?\s*|\s*```$/g, ''); j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch(e) { j = null; }
      // réponse en texte libre (JSON raté) : la réponse est gardée, sans changement
      if (!j || typeof j.reply !== 'string') j = { reply: String(raw).replace(/^```[\s\S]*?```$/g, '').trim().slice(0, 1200), changes: [] };
      const changes = planCleanChanges(j.changes, editable, { today: String(b.today || '').slice(0, 10) || require('./helpers').parisToday(), raceKm: true });
      const autoRefs = new Set((Array.isArray(b.proposals) ? b.proposals : []).map((p) => p && p.ref && p.ref + ':' + p.champ).filter(Boolean));
      const auto = (Array.isArray(j.auto) ? j.auto : []).filter((r) => typeof r === 'string' && autoRefs.has(r)).slice(0, 20);
      res.json({ success: true, reply: String(j.reply || '').trim().slice(0, 1200), changes, auto });
    } catch(e) {
      console.error('planChat error:', e.message);
      res.status(500).json({ success: false, error: e.message });
    }
  }
);

// Journal de séance (dicté ou écrit après la validation) : le Coach en tire l'effort ressenti, la douleur, la zone et une note courte.
// Réponse validée : rpe 1-10, douleur 0-3 + zone de la liste de l'app, note ≤ 160 caractères.
const JOURNAL_ZONES = ['Mollet', 'Tibia', 'Genou', 'Cheville / pied', 'Ischios', 'Quadriceps', 'Hanche', 'Dos', 'Autre'];
exports.sessionJournal = onRequest(
  { secrets: [ANTHROPIC_API_KEY], cors: true, timeoutSeconds: 40, memory: '256MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    try {
      const b = req.body || {};
      const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
      if (text.length < 3) { res.status(400).json({ success: false, error: 'texte requis' }); return; }
      const s = b.session || {};
      const system = `Tu lis le compte rendu dicté par un coureur juste après sa séance et tu en extrais des données pour son carnet d'entraînement. Réponds UNIQUEMENT par un objet JSON, sans texte autour :
{"rpe": entier 1-10 ou null, "pain_level": 0 | 1 | 2 | 3 | null, "pain_zone": une valeur de ${JSON.stringify(JOURNAL_ZONES)} ou null, "note": "résumé de son ressenti en une phrase, à la 1re personne, ≤ 140 caractères"}
- rpe = effort ressenti (échelle de Borg CR10 : 2 très facile, 4 facile, 5-6 modéré, 7-8 difficile, 9-10 maximal). null s'il n'en dit rien.
- pain_level : 0 = il dit n'avoir aucune douleur ; 1 = légère / tension / courbature ; 2 = gênante (il y pense en courant) ; 3 = forte (boite, a dû ralentir ou s'arrêter). null s'il n'en parle pas. Une simple fatigue n'est pas une douleur.
- pain_zone : seulement si pain_level ≥ 1 ; "Autre" si la zone n'est pas dans la liste.
- note : fidèle à ce qu'il dit, sans conseil ni invention.`;
      const user = `Séance : ${String(s.title || '').slice(0, 80)} (${String(s.type || '').slice(0, 10)}${s.km ? ', ' + s.km + ' km' : ''}${s.pace ? ', ' + s.pace + '/km' : ''}${s.hr ? ', FC ' + s.hr : ''}).\nCompte rendu : « ${text} »`;
      const raw = await callAnthropic(ANTHROPIC_API_KEY.value(), system, [{ role: 'user', content: user }], 300);
      let j = null;
      try { const m = String(raw || '').match(/\{[\s\S]*\}/); j = m ? JSON.parse(m[0]) : null; } catch(e) {}
      if (!j || typeof j !== 'object') { res.status(502).json({ success: false, error: 'réponse du Coach illisible' }); return; }
      const rpe = Number.isInteger(j.rpe) && j.rpe >= 1 && j.rpe <= 10 ? j.rpe : null;
      const lvl = Number.isInteger(j.pain_level) && j.pain_level >= 0 && j.pain_level <= 3 ? j.pain_level : null;
      const zone = lvl ? (JOURNAL_ZONES.includes(j.pain_zone) ? j.pain_zone : 'Autre') : null;
      const note = typeof j.note === 'string' ? j.note.replace(/[\r\n|]+/g, ' ').trim().slice(0, 160) : null;
      res.json({ success: true, rpe, pain: lvl == null ? null : { level: lvl, zone }, note: note || null });
    } catch(e) {
      console.error('sessionJournal error:', e.message);
      res.status(500).json({ success: false, error: e.message });
    }
  }
);

// ─── Coach à la voix : voix Google (Cloud Text-to-Speech, voix neuronales françaises) ───
// Compte admin seulement. Chaque phrase est transformée en audio (MP3, base64) ; cache en mémoire ; plafond mensuel
// pour rester dans l'offre gratuite (_tts_usage/<AAAA-MM>, caractères) ; au-delà ou en cas d'erreur → { fallback: true }
// et l'app lit avec la voix de l'iPhone. { list: true } = voix françaises disponibles (Neural2 / WaveNet).
const TTS_MONTH_MAX = 800000, TTS_HD_MAX = 150000, TTS_API = 'https://texttospeech.googleapis.com/v1';
let _ttsTok = null, _ttsVoices = null;
const _ttsCache = new Map();
async function ttsToken(){
  if(_ttsTok && _ttsTok.exp > Date.now() + 60000) return _ttsTok.t;
  const r = await fetchWithTimeout('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', { headers: { 'Metadata-Flavor': 'Google' } }, 5000);
  const j = await r.json();
  if(!j || !j.access_token) throw new Error('jeton Google indisponible');
  _ttsTok = { t: j.access_token, exp: Date.now() + (+j.expires_in || 3000) * 1000 };
  return _ttsTok.t;
}
// voix françaises utilisables dans l'offre gratuite : Neural2 d'abord, puis WaveNet (ni Studio, ni Chirp, ni Standard)
function ttsPickVoices(list){
  const K = { HD: 0, Neural2: 1, WaveNet: 2 };
  return (list || []).filter((v) => v && /^fr-FR-(Neural2|Wavenet|Chirp3-HD)-/.test(v.name || '') && (v.languageCodes || ['fr-FR']).indexOf('fr-FR') >= 0)
    .map((v) => ({ name: v.name, gender: v.ssmlGender || '', kind: /Chirp3-HD/.test(v.name) ? 'HD' : /Neural2/.test(v.name) ? 'Neural2' : 'WaveNet' }))
    .sort((a, b) => (a.kind === b.kind ? (a.name < b.name ? -1 : 1) : K[a.kind] - K[b.kind]));
}
async function ttsVoiceList(){
  if(_ttsVoices && Date.now() - _ttsVoices.at < 6 * 3600000) return _ttsVoices.v;
  const r = await fetchWithTimeout(TTS_API + '/voices?languageCode=fr-FR', { headers: { Authorization: 'Bearer ' + await ttsToken() } }, 8000);
  if(!r.ok) throw new Error('voix Google : HTTP ' + r.status);
  const v = ttsPickVoices((await r.json()).voices);
  _ttsVoices = { at: Date.now(), v };
  return v;
}
// voix par défaut : la plus récente et la plus naturelle (Chirp 3 HD, homme), sinon Neural2 homme
function ttsDefaultVoice(V, noHd){ return (V.find((v) => !noHd && v.kind === 'HD' && v.gender === 'MALE') || V.find((v) => v.kind === 'Neural2' && v.gender === 'MALE') || V.find((v) => !noHd || v.kind !== 'HD') || { name: 'fr-FR-Neural2-B' }).name; }
// SSML (voix Neural2 / WaveNet) : chiffres légèrement appuyés, petite respiration avant ; texte déjà rendu prononçable par l'app
const TTS_NUM_RE = /(\d+(?:[.,]\d+)?\s(?:minutes?\s\d+\s(?:au kilomètre|secondes?)|minutes?(?:\s\d+)?|secondes?|kilomètres?|pulsations|pour cent|heures?(?:\s\d+)?|mètres?)|\d+(?:[.,]\d+)?)/g;
function ttsSsml(text){
  const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return '<speak>' + esc.replace(TTS_NUM_RE, (m, g, off) => (off > 0 ? '<break time="60ms"/>' : '') + '<emphasis level="moderate">' + m + '</emphasis>').replace(/([,;:])\s/g, '$1<break time="120ms"/> ') + '</speak>';
}
exports.ttsSsml = ttsSsml;
exports.ttsPickVoices = ttsPickVoices;

exports.coachTts = onRequest(
  { timeoutSeconds: 30, memory: '256MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    const b = req.body || {};
    try {
      if(b.list){ const V = await ttsVoiceList(); res.json({ voices: V, def: ttsDefaultVoice(V) }); return; }
      const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
      if(!text){ res.status(400).json({ error: 'texte vide' }); return; }
      let voice = /^fr-FR-(Neural2-[A-Z]|Wavenet-[A-Z]|Chirp3-HD-[A-Za-z]+)$/.test(b.voice || '') ? b.voice : null;
      const rate = Math.max(0.8, Math.min(1.3, +b.rate || 1));
      let V = []; try { V = await ttsVoiceList(); } catch(e) {}
      if(!voice) voice = V.length ? ttsDefaultVoice(V) : 'fr-FR-Neural2-B';
      // plafonds mensuels (offre gratuite) : voix HD à part, plus bas ; au-delà, la voix Neural2 prend le relais
      const month = new Date().toISOString().slice(0, 7), db = admin.database(), ref = db.ref('_tts_usage/' + month), refHd = db.ref('_tts_usage/' + month + '_hd');
      let hd = /Chirp3-HD/.test(voice);
      if(hd && ((await refHd.once('value')).val() || 0) + text.length > TTS_HD_MAX){ voice = V.length ? ttsDefaultVoice(V, true) : 'fr-FR-Neural2-B'; hd = false; }
      const key = voice + '|' + rate + '|' + text;
      if(_ttsCache.has(key)){ res.json({ audio: _ttsCache.get(key), voice, cached: true }); return; }
      const used = (await ref.once('value')).val() || 0;
      if(used + text.length > TTS_MONTH_MAX){ res.status(429).json({ fallback: true, reason: 'quota', used }); return; }
      const ttsTok = await ttsToken();
      const call = (input, cfg) => fetchWithTimeout(TTS_API + '/text:synthesize', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ttsTok },
        body: JSON.stringify({ input, voice: { languageCode: 'fr-FR', name: voice }, audioConfig: Object.assign({ audioEncoding: 'MP3', sampleRateHertz: 24000 }, cfg) }) }, 10000);
      // HD : texte simple (pas de SSML) ; Neural2 / WaveNet : SSML ; refusé (400) → texte simple, sans vitesse
      let r = await call(hd ? { text } : { ssml: ttsSsml(text) }, { speakingRate: rate });
      if(r.status === 400){ console.warn('coachTts 400, nouvel essai en texte simple', voice); r = await call({ text }, {}); }
      if(!r.ok && hd){ console.warn('coachTts voix HD refusée', r.status, '→ Neural2'); voice = V.length ? ttsDefaultVoice(V, true) : 'fr-FR-Neural2-B'; hd = false; r = await call({ ssml: ttsSsml(text) }, { speakingRate: rate }); if(r.status === 400) r = await call({ text }, {}); }
      if(!r.ok){ const t = await r.text().catch(() => ''); console.error('coachTts', r.status, t.slice(0, 300)); res.status(503).json({ fallback: true, reason: 'api', status: r.status }); return; }
      const audio = (await r.json()).audioContent;
      if(!audio){ res.status(503).json({ fallback: true, reason: 'vide' }); return; }
      if(hd) refHd.transaction((n) => (n || 0) + text.length).catch(() => {});
      ref.transaction((n) => (n || 0) + text.length).catch(() => {});
      _ttsCache.set(key, audio); if(_ttsCache.size > 300) _ttsCache.delete(_ttsCache.keys().next().value);
      res.json({ audio, voice });
    } catch(e) {
      console.error('coachTts error:', e.message);
      if(!res.headersSent) res.status(503).json({ fallback: true, reason: 'erreur', error: e.message });
    }
  }
);

// ─── Coach à la voix : reconnaissance vocale Google (Speech-to-Text v2, modèle « short ») ───
// Compte admin seulement. L'app enregistre ta phrase (AAC / Opus) et l'envoie à la fin du tour ; vocabulaire de la course
// favorisé (EF, VMA, fractionné…, + chaussures et course de l'app). Plafond mensuel en secondes pour rester dans l'offre gratuite
// (_stt_usage/<AAAA-MM>) ; au-delà, service refusé ou erreur → { fallback: true } et l'app garde la dictée de l'iPhone.
const STT_MONTH_MAX = 3300, STT_PHRASES = ['EF', 'endurance fondamentale', 'VMA', 'fractionné', 'tempo', 'seuil', 'allure', 'sortie longue', 'footing', 'récup', 'FC', 'FC max', 'bpm', 'WHOOP', 'Strava', 'semi-marathon', 'marathon', 'lignes droites', 'gel', 'au kilomètre', 'par kilomètre', 'fractionné court', 'côtes', 'affûtage', 'brief'];
async function sttProject(){
  const p = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
  if(p) return p;
  const r = await fetchWithTimeout('http://metadata.google.internal/computeMetadata/v1/project/project-id', { headers: { 'Metadata-Flavor': 'Google' } }, 3000);
  return (await r.text()).trim();
}
function sttPhrases(extra){ const seen = {}; return STT_PHRASES.concat((extra || []).map((x) => String(x || '').slice(0, 40))).filter((x) => x && !seen[x.toLowerCase()] && (seen[x.toLowerCase()] = 1)).slice(0, 60).map((value) => ({ value, boost: 10 })); }
exports.sttPhrases = sttPhrases;
exports.coachStt = onRequest(
  { timeoutSeconds: 30, memory: '256MiB' },
  async (req, res) => {
    corsHeaders(res);
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    try { await verifyAdmin(req); } catch(e) { res.status(403).json({ error: e.message }); return; }
    const b = req.body || {};
    try {
      const audio = String(b.audio || '');
      if(audio.length < 200 || audio.length > 2500000){ res.status(400).json({ error: 'audio absent ou trop long' }); return; }
      const sec = Math.max(1, Math.min(60, Math.ceil(+b.sec || 15)));
      const month = new Date().toISOString().slice(0, 7), ref = admin.database().ref('_stt_usage/' + month);
      const used = (await ref.once('value')).val() || 0;
      if(used + sec > STT_MONTH_MAX){ res.status(429).json({ fallback: true, reason: 'quota', used }); return; }
      const project = await sttProject();
      const body = { config: { autoDecodingConfig: {}, languageCodes: ['fr-FR'], model: 'short', features: { enableAutomaticPunctuation: true },
        adaptation: { phraseSets: [{ inlinePhraseSet: { phrases: sttPhrases(Array.isArray(b.hints) ? b.hints.slice(0, 30) : []) } }] } }, content: audio };
      const r = await fetchWithTimeout('https://speech.googleapis.com/v2/projects/' + encodeURIComponent(project) + '/locations/global/recognizers/_:recognize',
        { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await ttsToken() }, body: JSON.stringify(body) }, 12000);
      if(!r.ok){ const t = await r.text().catch(() => ''); console.error('coachStt', r.status, t.slice(0, 300)); res.status(503).json({ fallback: true, reason: 'api', status: r.status }); return; }
      const j = await r.json();
      ref.transaction((n) => (n || 0) + sec).catch(() => {});
      const text = (j.results || []).map((x) => x.alternatives && x.alternatives[0] ? x.alternatives[0].transcript : '').join(' ').replace(/\s+/g, ' ').trim();
      res.json({ text, sec });
    } catch(e) {
      console.error('coachStt error:', e.message);
      if(!res.headersSent) res.status(503).json({ fallback: true, reason: 'erreur', error: e.message });
    }
  }
);
