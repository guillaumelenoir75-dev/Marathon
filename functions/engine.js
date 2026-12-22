// Moteur de plan de l'app (scripts de public-static/src) chargé tel quel dans un contexte isolé : utilisé côté serveur
// (pilote automatique de nuit) et par les tests unitaires — même code que l'app, jamais une copie réécrite.
// Source : functions/engine-src (copiée au déploiement par scripts/copy-engine.js, predeploy de firebase.json),
// sinon ../public-static/src (tests, développement).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ENGINE_FILES = ['plan-review.js', 'plan-optim.js', 'plan-adapt.js', 'session-lib.js', 'session-lib-ui.js', 'plan-daily.js', 'vma.js', 'vma-ui.js', 'settings-ui.js', 'prep-debrief.js', 'body-signals.js', 'journal.js', 'plan-whatif.js', 'week-share.js', 'quick-validate.js', 'fitness-model.js', 'autopilot.js', 'race-analysis.js', 'next-race.js', 'plan-generate.js', 'alcohol.js', 'shoes.js', 'stats.js', 'whoop.js', 'auto-validate.js', 'health.js', 'season.js', 'renfo-guide.js', 'my-day.js', 'piste-home.js', 'piste-screens.js', 'search.js', 'coach-profile.js', 'coach-plus.js', 'usage.js',
  // écrans chargés à la demande dans l'app (*-ui.js) : chargés ici aussi, pour la recherche et les tests
  'predict-ui.js', 'plan-review-ui.js', 'week-share-ui.js', 'body-signals-ui.js', 'alcohol-ui.js', 'race-analysis-ui.js', 'coach-voice.js', 'coach-quality-ui.js', 'selftest-ui.js', 'piste-ui.js', 'progres-ui.js', 'laws-ui.js', 'year-ui.js', 'career-ui.js'];
const EXPORTS = 'SL_LIB, SL_BY_ID, SL_PHASE, SL_STIM, slPhases, slProfile, slResponse, slSelect, slProposals, slOffer, slOfferKey, slDetail, slClassic, slStepsText, slFit, slRung, slStimFor, slPrefs, slPaces, slHr, slCtx, slBuild, slText, slOfSession, slAsSession, slMeasure, slChoosable, slClassicOf, slProOf, slChoice, slPickChange, slPicks, slChipHtml, slSelectCached, slAdvice, slLibOnNow, paCarry, slPaceOf, slCheck, SL_CHECK_LBL, slAdviceProposals, slAdviceOf, slAdviceStore, slVersionStats, slStimOf, slShape, SL_INTENS, paHist, paHistPred, paHistVol, paHistWeeks, paHistRpe, paHistLadder, paHistBias, paRpeRange, paMed, PA_HIST_V, paDir, paLine, paLead, paPaceDelta, planNews, PA_DIR, paAbsorb, paTrend, paRecent, paParseReps, paRung, paLadderProposals, paLadderCalib, paAdapt, paLongProposals, paLongRaceKm, PA_LONG, paGoalCheck, paHabits, paHabitProposals, paNextWeek, prGreenLight, prWhoopProposals, paGoalPeak, paProg, paEvolution, PA_LADDERS, prSessions, prTitleFor, prTitlesCoherent, prWeeks, prMonday, prWeekday, prKmDetail, prPlanVdot, prPlanVdotNow, prOrigPaces, prPaceProposals, prChecks, prVolumePlan, prDoneLog, prLoad, prDrift, prTestTime, prTestProposal, prWhoop, prEasedSince, prCalib, prTrajectory, _prMergeCoach, prRevertOf, prBlocsFromLaps, prWxAdj, prRaceSplits, prImprevuChanges, prFixSchedDatesV1, prStreak, prBadges, prInternal, wellnessScore, wellnessScoreToday, wellnessWaiting, whoopFcToState, vdotFromRace, raceTimeFromVdot, prTime, prPace, prDataSig, prepDebrief, prepRecette, prepRecetteLines, prAllDone, prObservedEf, prFitness, hrEfMax, hrZonesEstimate, hrManualMax, hrFcMaxSet, hrZonesApply, prHrRef, prStride, jvParse, prWhatIf, weekShareData, wsPickWeek, wsPickWeeks, planBrand, shoeDayAdvice, bsDisplayZones, bsZonePaces, bsLevelNow, bsLevelHistory, bsPaceSeries, dqIssues, dqKeep, dqAck, dqReset, dqPending, qvMatch, bsBedtime, prStravaSessions, prStravaRaces, prKnownRaces, fmSeries, fmRaceDay, fmTaperBest, fmTaperChanges, fmTrimp, fmLsq, prApplyChanges, prUndoReview, prCoachItems, prWeekOfDate, prAnalyze, apRun, apSelect, apFindEntry, raAnalyze, raCurrent, raFromSnap, nrOptions, nrBuild, nrMinWeeks, generateAthletePlan, alcModel, alcImpact, alcCorrectRecovery, alcRunAffected, alcSave, alcCoachContext, alcStoreModel, alcDiagText, alcFormSplit, alcFormLabel, alcBlood, prFormScore, alcIgnore, alcHrCorrection, avActFromStrava, avMatch, avWhoop, avMeteoOk, avMeteoFromHourly, avDecide, avUpdates, avPendingFeel, avNowView, avFillPick, avFillResult, avFillMsg, avPace, avDur, wsWeekList, wsCurrentWeek, wsModeFor, wsDataFor, sessionShareData, stravaName, stravaDesc, stFamily, cmpSession, cmpCoach, cmpHtml, prEqPace, prEqPaceLabel, prRunVdot, rgParse, rgDose, rgAdapt, rgPlan, rgProgress, seasonPrep, seasonRaces, seasonChecks, seasonRaceChanges, seasonRaceUndo, seasonCat, seasonRecov, healthStatus, healthLocalItems, healthSummary, healthAlertText, hlAgo, mjSteps, mjPhase, searchFind, searchItems, predRace, predRaceCat, cpFixedWeek, cpFixedOn, cpClean, cpFixed, cvSpeakable, cvKeep, cvWantsLong, cvGreeting, cvCardKind, cvTimeIn, cvRaceCard, cvActionIntent, cvMemoIntent, cvChangeLine, cvFixTranscript, cvEcho, cvLatMedian, cvStateLabels, cvContext, cvRich, cvTtsRate, cvSentences, cvTurnWait, cvSuggest, cvIntent, cvBriefText, ssSplitLabel, phGreet, phTime, phRaceLabel, phWhen, phView, phNowView, phFormHead, phFormLine, phMeasureBase, phMeasures, mjNowInfo, psWeeks, psWeekLanes, psSplitBars, psLevelView, psRaceRows, prBlocSpec, prBlocPace, prBlocTime, prBlocsRead, prBlocFmt, prBlocMode0, cvVerify, cvVerifySentence, cfFacts, cfThreads, cfThreadDue, cfFollowQ, cfPainThreads, cfStats, cfCardCss, cfLog, cfLogGet, cvDebriefNext, cvDebriefOpening, cvEfPoints, shoesNov2026Changes, prepLegacyConvert, prepLegacyKeys, usageKeysOf, usageReport, usageKeyOf, usagePlan, usagePlanText, prRefSig, prRefuse, prRefusedMap, prUnrefuse, vmaIsTitle, vmaIsTest, vmaOf, vmaVdot, vmaTarget, vmaZones, vmaFromLaps, vmaTests, vmaFitSources, vmaCoach, vmaCheck, vmaFresh, vmaEndurance, vmaSplits, vmaPaceChanges, goalProb, gpPhi, gpTrend, vmaSession, vmaTestProposal, VMA_REF_PCT, vmaRef, vmaRange, vmaEfMid, vmaPaceSel, vmaAutoApply, vmaSplitChanges, seasonToMarathon, seasonLongPeaks, seasonMaraFix, SE_FIX, seasonSeuilFix, seasonLongFix, SE_LFIX, seasonWarmFix, seasonTenK, SE_TENK, seasonRaceGoals, SE_GOALS, seasonFive, SE_FIVE, seasonFiveFix, SE_FIVE_FIX, seasonAmFix, SE_AM18, paRaceGoalText, paRaceGoalSync, seasonShoeAlt, paGoalRule, slWarm3, SL_WARM, rmNext, rmData, stProgData, lwLaws, lwEasyPoints, lwQualPoints, lwTodayLine, lwHour, LW_FACTORS, yrData, yrSlides, yrShow, crData, injRisk, irFeatures, irEvents, irLearn, nsCalmPrefs, nsItems, NS_LIST, prTestLatest, prTestKeep, SL_PICK_TH, slPickList, slPickTheme, slPickDefault, slSwap, slPickCtx, slPickHint, slPickHist, slMySession, slPickMatch, slTakeMine, SL_MY_Z, slLastSwap, slRecommend, SL_PRESETS, slPreSpec, slSlotKind, slTakeSpec, slWeekImpact, slLearn, slSimilarDone, _slCmpLine, slMyFit, slAdjustCool, slRetuneDetail, slKmModel, slSetKm, slGarminText, _slGStepLines, _vmaEqHtml, vmaIsPart, vmaFromWhole, vmaDurSec, vmaFormLine, VMA_ENDUR, paChip, paChgMap, paCalm, paIsSmall, paSmallSel, paSmallAuto, paSmallNow, paSmallUndo, planCardApply, stVerdict, stReportText, stateSizes';

function engineDir() {
  const own = path.join(__dirname, 'engine-src');
  return fs.existsSync(path.join(own, 'plan-review.js')) ? own : path.join(__dirname, '..', 'public-static', 'src');
}
function fakeDate(nowIso) {
  const RealDate = Date, fixed = new RealDate(nowIso).getTime();
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(fixed); else super(...a); }
    static now() { return fixed; }
  }
  return FakeDate;
}
// course objectif d'une prépa générée (même calcul que prepRace de config.js)
function raceFromState(st) {
  const ob = (st && st.onboarding) || {}; if (!ob.date) return null;
  const km = parseFloat(ob.race_distance_km) || ({ 'Marathon': 42.195, 'Semi-marathon': 21.1, '10 km': 10, '5 km': 5 })[ob.course] || null;
  const tt = st.target_time || ob.target_time || '';
  return { name: ob.race_name || ob.course || 'Course objectif', course: ob.course || '', date: ob.date, km, objectif: tt ? String(tt).replace(/^00:/, '').replace(/^0/, '') : 'non défini' };
}
// opts : state, now (ISO), race, admin, prepIndex, snaps { id: state }, strava { id: course }
function loadEngine(opts) {
  opts = opts || {};
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, dataset: {} });
  const st = opts.state || {};
  const race = opts.race || raceFromState(st);
  const ctx = {
    console, Math, JSON, Promise, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Date: opts.now ? fakeDate(opts.now) : Date,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, head: el(), body: el(), addEventListener() {}, visibilityState: 'visible' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: {}, location: { pathname: '/', search: '' }, history: { replaceState() {} },
    fetch: () => Promise.reject(new Error('pas de réseau dans le moteur')),
    state: st, dbRef: null, rendered: {}, _prepIndex: opts.prepIndex || null,
    diagSilent: (e, w) => { (ctx.__silent = ctx.__silent || []).push({ w, m: e && e.message ? e.message : String(e) }); },   // erreurs attrapées (diag.js), relevées par les tests
    isAdmin: () => opts.admin !== false, save() {}, showToast() {}, initFirebase() {},
    prepRace: () => race || { name: 'Course objectif', course: '', date: '', km: null, objectif: 'non défini' },
    normalizeSessionTitle: (t) => t, FUNCTIONS_BASE: 'https://functions.invalid', ADMIN_EMAIL: '',
    getShoes: () => { try { return JSON.parse(st._shoes || '[]'); } catch (e) { return []; } },
    P: 'Pegasus', S: 'Saucony', Z: 'Zoom', CW: 1, getOrderedWeekSessions: () => [], getEffectiveCW: () => 0,
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  // un seul script : les const / let de premier niveau restent visibles entre modules, comme dans le bundle
  const dir = engineDir();
  const code = ENGINE_FILES.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n')
    + '\n;globalThis.__app = { ' + EXPORTS + ' };'
    + '\n;globalThis.__setSnaps = function(o){ _prAllSnaps = o || {}; _prAllCache = null; };'
    + '\n;globalThis.__setStrava = function(h){ _prStravaHist = h; _prAllCache = null; };';
  vm.runInContext(code, ctx, { filename: 'app-bundle.js' });
  const app = ctx.__app;
  app.ctx = ctx;
  app.setSnaps = (o) => ctx.__setSnaps(o);
  app.setStrava = (h) => ctx.__setStrava(h);
  app.setState = (s) => { vm.runInContext('state = __next', Object.assign(ctx, { __next: s })); };
  if (opts.snaps) app.setSnaps(opts.snaps);
  if (opts.strava) app.setStrava(opts.strava);
  return app;
}
module.exports = { loadEngine, ENGINE_FILES, raceFromState };
