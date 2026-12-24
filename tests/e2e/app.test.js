// Tests de bout en bout : l'app construite (dist/) dans Chromium, avec une fausse Firebase (firebase-mock.js).
// Parcours : ancienne prépa Seine-Eure (copie de référence, convertie au format du programme) → enregistrer la prépa marathon → installer la Novemb'Run →
// mise à jour du plan (calcul, Coach simulé, application, annulation), imprévu, validation (effort, douleur),
// plan de course, forme du jour, prépa à venir. Lancer : npm run build && npm run test:e2e
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');
// moteur : Chromium par défaut, WebKit (celui de Safari sur iPhone) avec E2E_BROWSER=webkit
const ENGINE = process.env.E2E_BROWSER === 'webkit' ? 'webkit' : 'chromium';

const DIST = path.join(__dirname, '..', '..', 'dist');
const MOCK = path.join(__dirname, 'firebase-mock.js');
// admin sur l'ancien plan Seine-Eure (premier lancement de l'ancienne version, séances au format du programme) : point de départ des parcours
const SEINE = fs.readFileSync(path.join(__dirname, 'fixtures', 'seine-eure.json'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let server, base, browser, savedDb = null, semiDb = null;

test.before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'index.html')), 'lancer « npm run build » avant les tests de bout en bout');
  server = http.createServer((req, res) => {
    let f = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
    if (f.endsWith(path.sep) || !path.extname(f)) f = path.join(DIST, 'index.html');
    fs.readFile(f, (err, buf) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(buf); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await playwright[ENGINE].launch();
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

// nouvelle page à une date donnée, avec une base (JSON) éventuelle
async function open(dateIso, db, opts) {
  opts = opts || {};
  // WebKit : les appels passés par le service worker échappent aux réponses simulées → service worker bloqué dans ce moteur
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', geolocation: { latitude: 48.84, longitude: 2.29 }, permissions: ['geolocation'], serviceWorkers: ENGINE === 'webkit' ? 'block' : 'allow' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  // réponses simulées des fonctions : en-têtes d'accès entre sites (CORS) ajoutés — WebKit (Safari) les exige, comme le vrai serveur
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
  await ctx.route(/cloudfunctions\.net/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const r = { request: () => route.request(), abort: (e) => route.abort(e), continue: (o) => route.continue(o), fallback: (o) => route.fallback(o),
      fulfill: (o) => route.fulfill(Object.assign({}, o, { headers: Object.assign({}, CORS, (o && o.headers) || {}) })) };
    return opts.functions ? opts.functions(r) : r.fulfill({ contentType: 'application/json', body: '{"success":true,"analysis":"ok","reply":"ok","text":"ok"}' });
  });
  await ctx.route(/firebase-app-compat/, (r) => r.fulfill({ contentType: 'text/javascript', path: MOCK }));
  await ctx.route(/firebase-(auth|database|messaging)-compat/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await ctx.route(/chart\.umd/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.Chart=function(){return{destroy(){},update(){},data:{datasets:[]},options:{}}};window.Chart.register=function(){};' }));
  await ctx.addInitScript((t) => { const real = Date.now.bind(Date), off = t - real(), D = Date; class FD extends D { constructor(...a) { if (a.length === 0) super(real() + off); else super(...a); } static now() { return real() + off; } } window.Date = FD; }, new Date(dateIso).getTime());
  if (!opts.statsFold) await ctx.addInitScript(() => { try { if (!localStorage.getItem('pm_st_more')) localStorage.setItem('pm_st_more', '1'); } catch (e) {} });   // Statistiques : tout le détail ouvert (sauf test du repli)
  if (db) await ctx.addInitScript((j) => { window.__DB = JSON.parse(j); }, db);
  if (opts.init) await ctx.addInitScript(opts.init, opts.initArg);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // erreur attrapée par l'app sans rien afficher (diagSilent, diag.js) : un bug masqué compte comme une erreur
  page.on('console', (m) => { if (m.type() === 'warning' && /^\[attrapée\]/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.goto(base + (opts.query || ''));
  if (opts.noWait) return { ctx, page, errors };
  await page.waitForFunction(() => typeof firebaseReady !== 'undefined' && firebaseReady, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  // écran de réveil (6h-14h) : retiré pour ne pas gêner les tests, ou seulement masqué (opts.keepWakeup)
  await page.evaluate((keep) => { const w = document.getElementById('wakeup-banner'); if (w) { if (keep) w.style.display = 'none'; else w.remove(); } }, !!opts.keepWakeup);
  return { ctx, page, errors };
}
const db = (page) => page.evaluate(() => JSON.stringify(window.__DB));
// ouvre « Mettre à jour le plan » et attend la fin de l'analyse animée
async function openReview(page) {
  await page.evaluate(() => { showScreen('plan'); openPlanReview(); });
  await page.waitForFunction(() => typeof _prReview !== 'undefined' && _prReview && document.querySelector('#pr-content .pr-card'), null, { timeout: 15000 });
}

test('ancienne prépa Seine-Eure convertie au format du programme : tous les écrans sans erreur', async () => {
  const { ctx, page, errors } = await open('2026-10-27T10:00:00+01:00', SEINE);
  const conv = await page.evaluate(() => ({ e: state._plan_engine, s: state.plan_start_date, r: prepRace().name, w: weeks.length, db: window.__DB.users.ADMINUID.state._plan_engine }));
  assert.deepEqual(conv, { e: 'generated', s: '2026-03-09', r: 'Marathon Seine-Eure', w: 32, db: 'generated' }, 'conversion faite et enregistrée');
  for (const s of ['home', 'plan', 'renfo', 'stats', 'coach', 'compte']) { await page.evaluate((x) => showScreen(x), s); await page.waitForTimeout(400); }
  assert.deepEqual(errors, []);
  // enregistrer la prépa marathon (résultat) puis installer la Novemb'Run
  await page.evaluate(async () => { await openPrepsPanel(); }); await page.waitForTimeout(500);
  // fiche de la prépa (enregistrée automatiquement chaque jour, ou pas encore) : temps officiel saisi
  await page.click('#preps-body .pp-acts .pp-btn:first-child'); await page.fill('#pf-result', '3:37:05'); await page.click('#pf-save'); await page.waitForTimeout(700);
  await page.click('text=Installer cette prépa'); await page.waitForTimeout(300); await page.click('#cm-confirm'); await page.waitForTimeout(1500);
  const st = await page.evaluate(() => state);
  assert.ok(st._plan_engine && st.extra_w1_s0, 'Novemb\'Run installée');
  savedDb = await db(page);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('suivi en direct de la Novemb\'Run : préparé depuis l\'app avec le tracé officiel déjà fourni, page publique des amis sur ce parcours', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  // séance « course » installée avant la correction : départ à 9h00 → remis à l'heure officielle (10h00)
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  const rk = Object.keys(S).find((k) => /^extra_w\d+_s\d+$/.test(k) && JSON.parse(S[k]).type === 'race');
  S[rk] = JSON.stringify(Object.assign(JSON.parse(S[rk]), { sched_time: '09:00' })); delete S._race_time_fix;
  const { ctx, page, errors } = await open('2026-11-20T18:00:00+01:00', JSON.stringify(D));
  await page.waitForFunction((k) => JSON.parse(window.__DB.users.ADMINUID.state[k]).sched_time === '10:00', rk, { timeout: 8000 });
  await page.evaluate(() => openLivePanel());
  await page.waitForSelector('#lv-race .lv-go', { timeout: 8000 });
  assert.match(await page.textContent('#lv-race .lv-go'), /Novemb/);
  await page.click('#lv-race .lv-go'); await page.waitForTimeout(1500);
  const L = await page.evaluate(() => { const r = window.__DB.live.race; return { id: r.id, name: r.name, date: r.date, start: r.start, place: r.place, official: r.official, n: (r.route || []).length,
    has: SuiviGeo.has, len: Math.round(SuiviGeo.len), arch: Object.keys(window.__DB.live_archive || {}) }; });
  assert.equal(L.id, 'novembrun-2026'); assert.match(L.name, /Novemb/); assert.equal(L.date, '2026-11-22'); assert.equal(L.start, '10:00', 'départ officiel'); assert.match(L.place, /avenue Foch/);
  assert.equal(L.official, 10000); assert.ok(L.n > 100, 'tracé officiel posé tout seul : ' + L.n + ' points');
  assert.ok(L.has && Math.abs(L.len - 10000) < 150, 'parcours de ' + L.len + ' m');
  // panneau rangé en Avant / Pendant / Après, au style Piste de nuit : liste de contrôle, puis l'essai bascule sur « Pendant »
  const P1 = await page.evaluate(() => ({ tab: document.querySelector('#live-panel .lv-tabs button.on').textContent, items: document.querySelectorAll('#lv-check .lv-ci').length,
    route: !!document.querySelector('#lv-check .lv-ci.ok'), bg: getComputedStyle(document.querySelector('#live-panel .lv-box')).backgroundColor,
    pend: document.getElementById('lv-sec-pendant').hidden, start: !!document.querySelector('#lv-act-avant .lv-go') }));
  assert.equal(P1.tab, 'Avant'); assert.equal(P1.items, 6); assert.ok(P1.route); assert.equal(P1.bg, 'rgb(11, 17, 34)'); assert.equal(P1.pend, true); assert.ok(P1.start, 'bouton Démarrer dans « Avant »');
  await page.click('#lv-tab-pendant'); assert.equal(await page.evaluate(() => document.getElementById('lv-sec-pendant').hidden), false);
  await page.evaluate(() => liveTab('avant'));
  await page.click('#lv-act-avant .lv-ghost'); await page.waitForTimeout(800);   // « Lancer un essai »
  const P2 = await page.evaluate(() => ({ tab: document.querySelector('#live-panel .lv-tabs button.on').textContent, fin: !!document.querySelector('#lv-act-pendant .lv-fin'), tested: !!window.__DB.live.race.testedAt }));
  assert.equal(P2.tab, 'Pendant', 'l\'essai ouvre « Pendant »'); assert.ok(P2.fin, '« Je suis arrivé » dans « Pendant »'); assert.ok(P2.tested, 'essai noté pour la liste de contrôle');
  // pointage officiel au km 5 (comme au marathon) : km + temps tapé sans « : », distance et page des amis recalées, sans alerte d'allure
  const dialogs = []; page.on('dialog', (d) => dialogs.push(d.message()));
  await page.fill('#lv-km', '5'); await page.fill('#lv-t', '2058');
  assert.equal(await page.inputValue('#lv-t'), '20:58', 'saisie au pavé numérique');
  await page.click('#lv-sec-pendant .lv-card .lv-go'); await page.waitForTimeout(600);
  const PT = await page.evaluate(() => { const L = window.__DB.live, sp = L.splits && L.splits.k05000; return { sp, d: Math.round(suiviCalc(L, Date.now()).d), list: document.getElementById('lv-splits').textContent }; });
  assert.ok(PT.sp && PT.sp.km === 5 && PT.sp.el === 1258000, 'pointage enregistré : ' + JSON.stringify(PT.sp));
  assert.ok(PT.d >= 4990 && PT.d < 5400, 'distance recalée sur le pointage : ' + PT.d + ' m');
  assert.match(PT.list, /km 5/); assert.deepEqual(dialogs, [], 'aucune alerte : 20:58 au km 5 = allure du plan');
  // encouragement d'un ami reçu pendant la course : listé dans le panneau, montré et lu à voix haute (app ouverte)
  await page.evaluate(() => { window.__spoken = []; window.speechSynthesis.speak = (u) => window.__spoken.push(u.text);
    firebase.database().ref('live_cheers/novembrun-2026/c1').set({ n: 'Marie', t: 'Lâche rien 💪', at: Date.now(), el: 600000, st: 'running' }); });
  await page.waitForFunction(() => /Marie/.test((document.querySelector('#lv-sec-pendant .lv-cheer-box') || {}).textContent || ''), null, { timeout: 5000 });
  const CH = await page.evaluate(() => ({ spoken: window.__spoken, box: document.querySelector('#lv-sec-pendant .lv-cheer-box').textContent, hidden: document.querySelector('#lv-sec-pendant .lv-cheer-box').hidden }));
  assert.deepEqual(CH.spoken, ['Message de Marie : Lâche rien'], 'lu à voix haute, sans émoji'); assert.match(CH.box, /Lâche rien 💪/); assert.match(CH.box, /10 min de course/); assert.equal(CH.hidden, false);
  await page.click('#lv-sec-pendant .lv-cheer-box .lv-ghost');
  assert.match(await page.textContent('#lv-sec-pendant .lv-cheer-box .lv-ghost'), /coupée/); assert.equal(await page.evaluate(() => localStorage.getItem('pm_cheer_voice')), '0');
  // message d'essai supprimé : retiré de la liste et du compteur de la page des amis
  await page.evaluate(() => firebase.database().ref('live').update({ cheers: 1 }));
  await page.click('#lv-sec-pendant .lv-cheer-box .lv-cdel'); await page.waitForTimeout(300);
  const DEL = await page.evaluate(() => ({ db: Object.keys((window.__DB.live_cheers || {})['novembrun-2026'] || {}).length, n: window.__DB.live.cheers, box: document.querySelector('#lv-sec-pendant .lv-cheer-box').textContent }));
  assert.equal(DEL.db, 0); assert.equal(DEL.n, 0); assert.match(DEL.box, /Pas encore de message/);
  assert.equal(await page.evaluate(() => notifRunAction('?action=live', 0)), true, 'la notification d\'un encouragement ouvre la course en direct');
  await page.waitForTimeout(500); assert.equal(await page.evaluate(() => document.querySelectorAll('#live-panel').length), 1, 'un seul panneau, même ouvert deux fois');
  // arrivée : chrono du suivi faux (43:20) → temps final tapé à la main, chiffre par chiffre, « : » posé pendant la frappe
  await page.evaluate(() => { const s = Date.now() - 3000000; return _liveRef.update({ status: 'finished', test: null, startedAt: s, finishedAt: s + 2600000 }); }); await page.waitForTimeout(500);
  await page.evaluate(() => liveTab('apres')); await page.waitForSelector('#lv-final', { timeout: 5000 });
  const typed = [];
  for (const c of '4255') { await page.type('#lv-final', c); typed.push(await page.inputValue('#lv-final')); }
  assert.deepEqual(typed, ['4', '42', '4:25', '42:55'], 'minutes, puis « : », puis secondes');
  await page.click('#lv-after button[onclick="liveSetFinal()"]'); await page.waitForTimeout(600);
  const FN = await page.evaluate(() => { const L = window.__DB.live; return { fin: L.race.final, el: L.finishedAt - L.startedAt, st: L.status, txt: document.getElementById('lv-after').textContent, res: suiviResult(L, L.race).ms }; });
  assert.equal(FN.fin, 2575); assert.equal(FN.el, 2575000, 'heure d\'arrivée recalée'); assert.equal(FN.st, 'finished');
  assert.match(FN.txt, /42:55/); assert.match(FN.txt, /Corriger/); assert.equal(FN.res, 2575000, 'page des amis : temps saisi');
  assert.deepEqual(dialogs.filter((m) => !/^Supprimer/.test(m)), [], 'aucune alerte');
  // course déjà validée (cas réel) : la correction met aussi à jour le temps officiel de la séance et le résultat de la prépa
  await page.evaluate((k) => { state[k + '_done'] = true; state[k + '_perf'] = JSON.stringify({ dist: 10, official: '43:20' }); save(); _liveAfterRender(); }, rk);
  await page.fill('#lv-final', ''); await page.type('#lv-final', '4250'); assert.equal(await page.inputValue('#lv-final'), '42:50');
  await page.click('#lv-after button[onclick="liveSetFinal()"]'); await page.waitForTimeout(1200);
  const FV = await page.evaluate((k) => ({ off: JSON.parse(state[k + '_perf']).official, res: state._race_result && prepTimeSec(state._race_result.time), fin: window.__DB.live.race.final }), rk);
  assert.equal(FV.off, '42:50'); assert.equal(FV.res, 2570, 'résultat de la prépa corrigé'); assert.equal(FV.fin, 2570);
  await page.evaluate((k) => { delete state[k + '_done']; delete state[k + '_perf']; delete state._race_result; save(); }, rk);
  await page.evaluate(() => { _liveRef.update({ status: 'idle', test: null, rid: null, startedAt: null, finishedAt: null, 'race/final': null, passages: null }); }); await page.waitForTimeout(300);
  const saved = await db(page); await ctx.close();
  // page publique des amis : même course, même tracé ; avant le départ : compte à rebours et programme
  {
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', serviceWorkers: 'block' });
    await ctx2.addInitScript((t) => { const real = Date.now.bind(Date), off = t - real(), D = Date; class FD extends D { constructor(...a) { if (a.length === 0) super(real() + off); else super(...a); } static now() { return real() + off; } } window.Date = FD; }, new Date('2026-11-22T08:47:55+01:00').getTime());
    const cheers = [];
    await ctx2.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => /\/liveCheer$/.test(r.request().url()) ? (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' } })
      : (cheers.push(JSON.parse(r.request().postData() || '{}')), r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(cheers.length > 1 ? { error: 'Doucement : un message toutes les 20 secondes.' } : { ok: true, pushed: true, count: 1 }), status: cheers.length > 1 ? 429 : 200 })))
      : /firebase-app-compat/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', path: MOCK }) : /firebase-(auth|database)-compat/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: '' }) : r.abort());
    await ctx2.addInitScript((j) => { window.__DB = JSON.parse(j); }, saved);
    const p2 = await ctx2.newPage(); const err2 = []; p2.on('pageerror', (e) => err2.push(e.message));
    await p2.goto(base + 'suivi-guillaume.html'); await p2.waitForTimeout(2500);
    const V = await p2.evaluate(() => ({ name: typeof SuiviRace !== 'undefined' ? SuiviRace.name : '', has: typeof SuiviGeo !== 'undefined' && SuiviGeo.has, off: typeof suiviOff === 'function' ? suiviOff() : 0 }));
    assert.match(V.name, /Novemb/, 'la page des amis suit la Novemb\'Run'); assert.ok(V.has, 'tracé affiché'); assert.equal(V.off, 10000);
    // avant le départ : « Quand part-il ? »
    const VIS = "(id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.offsetParent !== null; }";
    const Pre = await p2.evaluate((v) => { const vis = eval(v); return { title: document.getElementById('v-title').textContent, k: document.getElementById('c-k').textContent,
      t: document.getElementById('c-time').textContent, obj: document.getElementById('t-obj').textContent, eta: document.getElementById('t-eta').textContent,
      pass: document.getElementById('pass-list').textContent, count: vis('b-count'), live: vis('b-live'), res: vis('b-res'), bg: getComputedStyle(document.body).backgroundColor }; }, VIS);
    assert.equal(Pre.title, 'Guillaume court aujourd\'hui'); assert.equal(Pre.k, 'Départ dans'); assert.match(Pre.t, /^1:12:0\d$/, 'compte à rebours : ' + Pre.t);
    assert.equal(Pre.obj, "42'00"); assert.match(Pre.eta, /^≈10h4\d$/); assert.match(Pre.pass, /10h00Départ/); assert.match(Pre.pass, /Arrivée/);
    assert.ok(Pre.count && !Pre.live && !Pre.res); assert.equal(Pre.bg, 'rgb(7, 11, 22)', 'univers Piste de nuit');
    const mapTop = await p2.evaluate(() => document.getElementById('map').getBoundingClientRect().top);
    assert.ok(mapTop < 844 - 120, 'compte à rebours compact : la carte se voit sans faire défiler (haut à ' + Math.round(mapTop) + ' px)');
    if (process.env.SHOTS) await p2.screenshot({ path: process.env.SHOTS + '/suivi-avant.png', fullPage: true });
    // encourager : un mot tout prêt, son prénom, envoyé à la fonction liveCheer ; refus expliqué
    assert.equal(await p2.textContent('#ch-title'), 'Encourage-le');
    await p2.click('#ch-sug button:nth-child(2)'); await p2.fill('#ch-name', 'Marie'); await p2.click('#ch-send');
    await p2.waitForFunction(() => /Envoyé/.test(document.getElementById('ch-msg').textContent), null, { timeout: 5000 });
    assert.equal(cheers[0].text, 'Tu vas tout casser 🔥'); assert.equal(cheers[0].name, 'Marie'); assert.ok(cheers[0].dev, 'appareil anonyme pour les limites');
    assert.equal(await p2.inputValue('#ch-text'), '', 'champ vidé'); assert.equal(await p2.evaluate(() => localStorage.getItem('sv_name')), 'Marie');
    await p2.fill('#ch-text', 'Encore un !'); await p2.click('#ch-send');
    await p2.waitForFunction(() => /20 secondes/.test(document.getElementById('ch-msg').textContent), null, { timeout: 5000 });
    await p2.fill('#ch-text', '');
    await p2.evaluate(() => firebase.database().ref('live').update({ cheers: 3 })); await p2.waitForTimeout(1200);
    assert.equal(await p2.textContent('#ch-n'), '3 messages envoyés');
    // après l'arrivée : temps, allure, écart à l'objectif
    const R = await p2.evaluate(() => { const r = suiviResult({ startedAt: 1, finishedAt: 1 + 2512000 }, SuiviRace); return { ms: r.ms, diff: r.diff, off: r.official, cd: suiviCountdown(2 * 86400000 + 3 * 3600000) }; });
    assert.equal(R.ms, 2512000); assert.equal(R.diff, -8, '41\'52 = 8 s sous 42\'00'); assert.equal(R.off, false); assert.equal(R.cd, '2 j 03 h');
    // pendant : « Où est-il ? » — carte en tête, km, prochain passage, ses passages
    await p2.evaluate(() => firebase.database().ref('live').update({ status: 'running', startedAt: Date.now() - 600000 })); await p2.waitForTimeout(1500);
    const Run = await p2.evaluate((v) => { const vis = eval(v); return { title: document.getElementById('v-title').textContent, live: vis('b-live'), next: vis('b-next'),
      nk: document.getElementById('n-k').textContent, pt: document.getElementById('pass-title').textContent, mapFirst: document.getElementById('b-map').getBoundingClientRect().top < document.getElementById('b-live').getBoundingClientRect().top,
      count: vis('b-count'), of: document.getElementById('l-of').textContent }; }, VIS);
    assert.equal(Run.title, 'Guillaume en course'); assert.ok(Run.live && Run.next && !Run.count); assert.match(Run.nk, /^Prochain passage/); assert.equal(Run.pt, 'Ses passages');
    assert.ok(Run.mapFirst, 'la carte passe en tête'); assert.equal(Run.of, 'km sur 10');
    assert.equal(await p2.evaluate(() => !document.getElementById('b-cheer').hidden && document.getElementById('b-cheer').getBoundingClientRect().top < document.getElementById('b-pass').getBoundingClientRect().top), true, 'encourager avant ses passages pendant la course');
    if (process.env.SHOTS) await p2.screenshot({ path: process.env.SHOTS + '/suivi-pendant.png', fullPage: true });
    // après : « Comment ça s'est passé ? » — temps, écart à l'objectif, km par km
    await p2.evaluate(() => { const s = Date.now() - 2600000; return firebase.database().ref('live').update({ status: 'finished', startedAt: s, finishedAt: s + 2512000 }); }); await p2.waitForTimeout(1200);
    await p2.evaluate(() => { SuiviRace.replay = { official: 2512, watchKm: 10, splits: [254, 252, 251, 253, 252, 250, 251, 252, 249, 248], last: null }; }); await p2.waitForTimeout(1300);
    const Fin = await p2.evaluate((v) => { const vis = eval(v); return { title: document.getElementById('v-title').textContent, t: document.getElementById('r-t').textContent,
      gap: document.getElementById('r-gap').textContent, share: vis('b-share'), kms: document.querySelectorAll('#b-kms .kms > div').length, best: document.querySelectorAll('#b-kms .kms .best').length,
      sum: (document.querySelector('#b-kms .kmn') || {}).textContent || '', pass: vis('b-pass') }; }, VIS);
    assert.equal(Fin.title, 'Guillaume est arrivé'); assert.equal(Fin.t, "41'52"); assert.match(Fin.gap, /^8 s sous l'objectif de 42'00$/);
    assert.equal(await p2.textContent('#ch-title'), 'Félicite-le');
    assert.ok(Fin.share); assert.equal(Fin.kms, 10); assert.equal(Fin.best, 1); assert.match(Fin.sum, /2e moitié plus rapide/); assert.equal(Fin.pass, false);
    if (process.env.SHOTS) await p2.screenshot({ path: process.env.SHOTS + '/suivi-apres2.png', fullPage: true });
    assert.deepEqual(err2, []);
    await ctx2.close();
  }
  // fiche préparée avant la correction (9h00, sans lieu) : remise au lieu et à l'heure officiels dès l'ouverture de l'app
  const D2 = JSON.parse(saved); Object.assign(D2.live.race, { start: '09:00' }); delete D2.live.race.place; delete D2.live.race._info;
  const o3 = await open('2026-11-21T08:00:00+01:00', JSON.stringify(D2));
  await o3.page.waitForFunction(() => window.__DB.live.race.start === '10:00' && /avenue Foch/.test(window.__DB.live.race.place || ''), null, { timeout: 8000 });
  await o3.page.evaluate(() => openLivePanel()); await o3.page.waitForSelector('#lv-race .lv-note', { timeout: 8000 });
  assert.match(await o3.page.textContent('#lv-race'), /départ 10h00/);
  assert.equal(await o3.page.evaluate(() => !!document.querySelector('#lv-race .lv-go[onclick^="liveUsePresetRoute"]')), false, 'plus de bouton : tout est en place');
  await o3.page.evaluate(() => closeLivePanel());
  assert.equal(await o3.page.evaluate(() => getComputedStyle(document.getElementById('home-live-btn')).display), 'none', 'la veille : pas de bouton sur l\'accueil');
  // mode course (J-3 au jour J) : une ligne sur l'accueil → tout au même endroit, liste cochée gardée
  await o3.page.evaluate(() => showScreen('home'));
  await o3.page.waitForSelector('#home-form-card .pd-raceb[onclick="openRaceMode()"]', { timeout: 8000 });
  assert.match(await o3.page.textContent('#home-form-card .pd-raceb'), /Mode course.*demain/s);
  await o3.page.click('#home-form-card .pd-raceb'); await o3.page.waitForSelector('#rm-ov .rm-check button', { timeout: 8000 });
  const RM = await o3.page.textContent('#rm-ov');
  assert.match(RM, /Demain/); assert.match(RM, /Départ 10h00/); assert.match(RM, /Temps visé/); assert.match(RM, /Dossard/); assert.match(RM, /Réveil/); assert.match(RM, /Tes passages/);
  if (process.env.SHOTS) await o3.page.screenshot({ path: process.env.SHOTS + '/mode-course.png' });
  await o3.page.click('#rm-ov .rm-check button >> nth=0'); await o3.page.waitForTimeout(200);
  assert.match(await o3.page.textContent('#rm-ov .rm-sec'), /1 sur \d+/);
  assert.equal(await o3.page.evaluate(() => Object.keys(state._race_check.done).length), 1);
  await o3.page.evaluate(() => document.getElementById('rm-ov').remove());
  assert.deepEqual(o3.errors, []); await o3.ctx.close();
  // jour de la course, avant le départ (Piste de nuit) : bouton « Course en direct » sur l'accueil pour démarrer le suivi des amis
  const o4 = await open('2026-11-22T08:30:00+01:00', saved, { init: () => { localStorage.setItem('pm_theme', 'piste'); } });
  await o4.page.waitForFunction(() => { const b = document.getElementById('home-live-btn'); return b && getComputedStyle(b).display !== 'none' && b.offsetParent !== null; }, null, { timeout: 8000 });
  assert.match(await o4.page.textContent('#home-live-sub'), /^Départ 10h00 · Démarrer le suivi de tes amis/);
  if (process.env.SHOTS) await o4.page.screenshot({ path: process.env.SHOTS + '/jourj-accueil.png' });
  await o4.page.click('#home-live-btn'); await o4.page.waitForSelector('#live-panel #lv-check', { timeout: 8000 });
  assert.equal(await o4.page.evaluate(() => document.querySelector('#live-panel .lv-tabs button.on').textContent), 'Avant', 'le bouton ouvre le panneau sur « Avant » (Démarrer)');
  assert.ok(await o4.page.evaluate(() => !!document.querySelector('#lv-act-avant .lv-go')), 'bouton Démarrer présent');
  // après l'arrivée : toujours là (saisir le temps officiel), puis plus le lendemain
  const V = await o4.page.evaluate(() => { const n = Date.now(), D = 86400000, R = { id: 'novembrun-2026', date: '2026-11-22', start: '10:00' }; return [
    liveHomeView({ status: 'finished', finishedAt: n - 3600000, race: R }, n, '2026-11-22'),
    liveHomeView({ status: 'idle', race: R }, n + D, '2026-11-22'),
    liveHomeView({ status: 'idle' }, n, '2026-11-22'),
    liveHomeView({ status: 'finished', startedAt: n + 5400000, finishedAt: n + 8000000, race: R }, n + D, '2026-11-22'),
    liveHomeView({ status: 'running', startedAt: n + 5400000, race: R }, n + D, '2026-11-22'),
    liveHomeView({ status: 'finished', finishedAt: n + 8000000, race: R }, n + 29 * D, '2026-12-21'),
    liveHomeView({ status: 'finished', finishedAt: n + 8000000, race: R }, n + 28 * D, '2026-12-21')]; });
  assert.equal(V[0].show, true); assert.match(V[0].sub, /saisis ton temps officiel/); assert.equal(V[1].show, false); assert.equal(V[2].show, true, 'course pas encore préparée : bouton quand même'); assert.match(V[2].sub, /Prépare le suivi/);
  assert.equal(V[3].show, false, 'lundi : plus de bouton après l\'arrivée'); assert.equal(V[4].show, false, 'lundi : plus de bouton même si « Je suis arrivé » a été oublié');
  assert.equal(V[5].show, true, 'jour de la course suivante, pas encore préparée pour le suivi : bouton de retour'); assert.match(V[5].sub, /Prépare le suivi/); assert.equal(V[6].show, false, 'la veille de la course suivante : rien');
  assert.deepEqual(o4.errors, []); await o4.ctx.close();
  // le soir de la course, course validée : la prépa du semi s'ouvre tout de suite, le 10 km est gardé dans Mes prépas avec « Revoir »
  {
    const D5 = JSON.parse(saved), S5 = D5.users.ADMINUID.state;
    assert.ok(D5.users.ADMINUID.prep_next && D5.users.ADMINUID.prep_next.meta.id === 'semi-paris-2027', 'semi prévu');
    S5[rk + '_done'] = true; S5[rk + '_perf'] = JSON.stringify({ dist: 10, dur: '43:20', official: '43:20', date: '2026-11-22' });
    S5._race_result = { time: '43:20', date: '2026-11-22', dist: '10km' };
    Object.values(D5.users.ADMINUID.prep_index || {}).forEach((P) => { if (P.date === '2026-11-22') delete P.result; });   // temps de l'essai précédent retiré
    Object.assign(D5.live, { status: 'finished', startedAt: new Date('2026-11-22T10:00:00+01:00').getTime(), finishedAt: new Date('2026-11-22T10:43:20+01:00').getTime() });
    const o5 = await open('2026-11-22T15:00:00+01:00', JSON.stringify(D5), { init: () => { localStorage.setItem('pm_theme', 'piste'); } });
    await o5.page.waitForFunction(() => { const U = window.__DB.users.ADMINUID; return !U.prep_next && U.state.plan_start_date === '2026-11-23'; }, null, { timeout: 10000 });
    semiDb = await db(o5.page);   // prépa du semi ouverte : reprise par le test VMA (demi-Cooper)
    const B = await o5.page.evaluate(() => { const U = window.__DB.users.ADMINUID, id = Object.keys(U.prep_index).find((k) => U.prep_index[k].date === '2026-11-22'), P = U.prep_index[id] || {};
      const snap = (U.preps || {})[id] || {}; return { id, res: P.result, replay: P.replay, raceDone: Object.keys(snap).some((k) => /_done$/.test(k) && /^extra/.test(k) && JSON.parse(snap[k.replace(/_done$/, '')]).type === 'race'),
        cw: wsCurrentWeek(), mode: wsModeFor(wsCurrentWeek()), n: wsWeekList().length, race: (state.onboarding || {}).race_name || '' }; });
    assert.equal(B.res, '43:20'); assert.equal(B.replay, 'https://prepa-marathon.web.app/suivi-guillaume?course=novembrun-2026'); assert.ok(B.raceDone, 'copie figée avec la course validée');
    assert.equal(B.cw, 1, 'la semaine prochaine (S1 du semi) s\'ouvre en image'); assert.equal(B.mode, 'plan'); assert.ok(B.n >= 14, B.n + ' semaines');
    for (const sc of ['plan', 'home']) { await o5.page.evaluate((x) => showScreen(x), sc); await o5.page.waitForTimeout(500); }
    const H5 = await o5.page.evaluate(() => document.getElementById('sc-home').innerText.replace(/\s+/g, ' '));
    assert.match(H5, /Semi Paris 2027/); assert.match(H5, /23 – 29 nov/, 'semaine prochaine du semi sur l\'accueil'); assert.match(H5, /Mer\.? 25/);
    assert.doesNotMatch(H5, /Aujourd'hui 🏃 Dim/, 'le dimanche de la semaine prochaine n\'est pas « aujourd\'hui »');
    // flèche › de l'accueil : semaine suivante du semi
    assert.equal(await o5.page.evaluate(() => { const b = document.getElementById('home-week-next'); return !!b && b.offsetParent !== null; }), true, 'flèche › visible');
    await o5.page.click('#home-week-next'); await o5.page.waitForTimeout(400);
    assert.match(await o5.page.evaluate(() => document.getElementById('sc-home').innerText.replace(/\s+/g, ' ')), /30 nov\.? – 6 déc/, 'semaine 2 du semi');
    await o5.page.click('#home-week-prev'); await o5.page.waitForTimeout(300);
    await o5.page.evaluate(() => openWeekShare()); await o5.page.waitForSelector('#ws-share .ws-nav', { timeout: 8000 });
    assert.match(await o5.page.textContent('#ws-share .ws-nav'), /Semaine 1/, 'flèches : semaine prochaine du semi');
    await o5.page.evaluate(async () => { document.getElementById('ws-share').remove(); showScreen('compte'); await openPrepsPanel(); }); await o5.page.waitForTimeout(800);
    const PP = await o5.page.textContent('#preps-body');
    assert.match(PP, /43:20/); assert.match(PP, /Revoir/); assert.match(PP, /Bilan/);
    // temps final corrigé après coup : la fiche de la prépa terminée suit
    await o5.page.evaluate(() => { const p = document.getElementById('preps-panel'); if (p) p.remove(); openLivePanel(); });
    await o5.page.waitForSelector('#lv-final', { timeout: 8000 }); await o5.page.evaluate(() => liveTab('apres'));
    await o5.page.fill('#lv-final', ''); await o5.page.type('#lv-final', '4021');
    await o5.page.click('#lv-after button[onclick="liveSetFinal()"]');
    await o5.page.waitForFunction((id) => window.__DB.users.ADMINUID.prep_index[id].result === '40:21', B.id, { timeout: 8000 });
    assert.equal(JSON.parse(await o5.page.evaluate((id) => { const sn = window.__DB.users.ADMINUID.preps[id]; const k = Object.keys(sn).find((x) => /^extra_w\d+_s\d+$/.test(x) && JSON.parse(sn[x]).type === 'race'); return sn[k + '_perf']; }, B.id)).official, '40:21');
    const RA = await o5.page.evaluate((id) => ({ fiche: (window.__DB.users.ADMINUID.prep_index[id].ra || {}).time, home: (state._race_analysis || {}).time, rec: state.record_10km }), B.id);
    assert.equal(RA.fiche, '40:21', 'analyse de la course refaite'); if (RA.home) assert.equal(RA.home, '40:21', 'carte de l\'accueil à jour');
    await o5.page.waitForFunction(() => /^0?40:21/.test(String(state.record_10km || '')), null, { timeout: 5000 }).catch(() => {});
    assert.match(String(await o5.page.evaluate(() => state.record_10km)), /40:21|40'21/, 'record 10 km');
    // Compte › Suivi de course : une ligne pour le 10 km, comme le Marathon Seine-Eure (temps + suivi)
    await o5.page.evaluate(async () => { closeLivePanel(); showScreen('compte'); renderCompteScreen(); await renderPrepsRow(); }); await o5.page.waitForTimeout(400);
    const ROW = await o5.page.evaluate(() => { const r = document.querySelector('#sc-compte .lv-past-row'); return r ? { t: r.textContent, before: r.nextElementSibling && r.nextElementSibling.id } : null; });
    assert.ok(ROW, 'ligne de la course suivie'); assert.match(ROW.t, /Novemb/); assert.match(ROW.t, /40:21/); assert.equal(ROW.before, 'se-org-row', 'au-dessus du Marathon Seine-Eure');
    await o5.page.click('#sc-compte .lv-past-row'); await o5.page.waitForFunction(() => /Allure/.test((document.getElementById('lvp-body') || {}).textContent || ''), null, { timeout: 5000 });
    const SH = await o5.page.evaluate(() => ({ body: document.getElementById('lvp-body').textContent, href: document.querySelector('#lv-past-sheet .ros-acts a').getAttribute('href') }));
    assert.match(SH.body, /40:21/); assert.match(SH.body, /4'02\/km/); assert.match(SH.href, /suivi-guillaume\?course=novembrun-2026$/);
    if (process.env.SHOTS) { await o5.page.waitForTimeout(500); await o5.page.screenshot({ path: process.env.SHOTS + '/course-suivie.png' }); }
    await o5.page.evaluate(() => closeLivePastRace()); await o5.page.waitForTimeout(300);
    // MAJ du plan tout de suite après la course : allures de qualité recalées sur le 10 km, plus de 10 s/km d'un coup
    const MA = await o5.page.evaluate(() => { const a = prAnalyze(); return { last: a.opt.lastRace, q: a.proposals.filter((p) => p.intent === 'T' || p.intent === 'I').map((p) => p.delta) }; });
    assert.equal(MA.last.date, '2026-11-22'); assert.ok(MA.q.length && MA.q.some((d) => d < -10), 'rattrapage en une fois : ' + MA.q.join(','));
    assert.deepEqual(o5.errors, []); await o5.ctx.close();
  }
  assert.deepEqual(errors, []);
});

test('prépa en cours : accueil (forme du jour), plan, stats, compte sans erreur', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  for (const s of ['home', 'plan', 'stats', 'compte']) { await page.evaluate((x) => showScreen(x), s); await page.waitForTimeout(400); }
  await page.evaluate(() => { showScreen('home'); renderHome(); });
  assert.ok(await page.evaluate(() => !!document.getElementById('home-form-card')));
  // total de la semaine = somme des séances du programme, chacune comptée une fois (« Nouvelle prépa » marque _plan_migrated)
  const wk = await page.evaluate(() => { let s = 0; for (let ei = 0; state['extra_w1_s' + ei] !== undefined; ei++) s += parseFloat(JSON.parse(state['extra_w1_s' + ei]).km) || 0; return { mig: !!state._plan_migrated, tot: getWeekTotalKm(1), sum: Math.round(s * 10) / 10, txt: document.getElementById('week-total-km').textContent }; });
  assert.ok(wk.mig, 'marque posée par Nouvelle prépa'); assert.equal(wk.tot, wk.sum, JSON.stringify(wk)); assert.ok(new RegExp(String(wk.sum).replace('.', '[.,]') + ' km$').test(wk.txt), wk.txt);
  // Compte rangé par thème : sections dans l'ordre, 5 lignes visibles au plus par section, rien de vide
  await page.evaluate(() => showScreen('compte')); await page.waitForTimeout(300);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/compte.png', fullPage: true });
  const cp = await page.evaluate(() => [...document.querySelectorAll('#sc-compte .cp-sec')].filter((p) => p.offsetParent).map((p) => {
    const g = p.nextElementSibling; return { t: p.textContent, n: [...g.querySelectorAll('.cp-row')].filter((r) => r.offsetParent).length };
  }));
  assert.deepEqual(cp.map((x) => x.t), ['Mes courses', 'Mon entraînement', 'Applis connectées', 'Suivi de course', 'Réglages', 'Aide et outils', 'Administration']);
  assert.ok(cp.every((x) => x.n >= 1 && x.n <= 5), JSON.stringify(cp));
  assert.ok(await page.evaluate(() => !!document.querySelector('#season-row').offsetParent && !!document.querySelector('#health-row').offsetParent && !!document.querySelector('#fcmax-row').offsetParent));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach à la voix : écoute → réponse lue phrase par phrase → écoute relancée, échange gardé dans le fil', async () => {
  let body = null;
  const sse = ['Très bonne question. ', 'Ce soir, fais ton footing à 5\'40/km', ' sans forcer, FC sous 145 bpm. ', 'Ça te va ?'];
  // 2e réponse trop longue (comme sur iPhone) : seules les 2 premières phrases sont lues et affichées
  const sseLong = ['Vise 42\'00, soit 4\'12/km. ', 'Pars prudent sur les 3 premiers km. ', 'Le modèle donne 43\'47 avec une confiance de 80 % parce que tu sors d\'un marathon. ', 'Ton objectif de 41\'50 reste ambitieux.'];
  let calls = 0, warm = 0;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, {
    functions: async (r) => {
      if (/coachChat/.test(r.request().url()) && /"warm":true/.test(r.request().postData() || '')) { warm++; return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"warm":true}' }); }
      if (/coachChat/.test(r.request().url())) { body = JSON.parse(r.request().postData() || '{}'); calls++; return r.fulfill({ contentType: 'text/event-stream', body: (calls > 1 ? sseLong : sse).map((t) => 'data: ' + JSON.stringify({ token: t }) + '\n\n').join('') + 'data: [DONE]\n\n' }); }
      return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    },
    init: () => {
      window.__said = []; window.__recStarts = 0;
      class FakeRec { start() { window.__recStarts++; const me = this; if (window.__recStarts === 1) setTimeout(() => { const r = [{ transcript: 'Comment je cours ce soir' }]; r.isFinal = true; me.onresult && me.onresult({ results: [r] }); me.onend && me.onend(); }, 150); } stop() {} abort() {} }
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, getVoices() { return [{ lang: 'fr-FR', name: 'Amélie', localService: true }]; } } });
    } });
  await page.evaluate(() => showScreen('coach')); await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => !!document.querySelector('#coach-voice-btn').offsetParent), 'bouton micro dans le Coach');
  await page.click('#coach-voice-btn');
  await page.waitForSelector('#cv-ov');
  await page.waitForFunction(() => window.__recStarts >= 2, null, { timeout: 8000 });   // réponse lue puis écoute relancée
  const r = await page.evaluate(() => ({ said: window.__said.filter((t) => t.trim()), st: document.getElementById('cv-ov').className, you: document.querySelector('#cv-ov .cv-you').textContent,
    thread: document.getElementById('coach-messages').textContent }));
  assert.equal(body && body.responseMode, 'voix', 'réponse courte faite pour être écoutée');
  assert.equal(r.you, 'Comment je cours ce soir');
  assert.ok(r.said.length >= 2, 'lue phrase par phrase : ' + JSON.stringify(r.said));
  assert.ok(r.said.some((t) => /5 minutes 40 au kilomètre/.test(t) && /145 pulsations/.test(t)), JSON.stringify(r.said));
  assert.match(r.st, /listen/);
  assert.match(r.thread, /Comment je cours ce soir/); assert.match(r.thread, /Ça te va \?/);
  // toucher la réponse = la relire
  const n0 = await page.evaluate(() => window.__said.length);
  await page.click('#cv-ov .cv-co'); await page.waitForTimeout(400);
  assert.ok(await page.evaluate((n) => window.__said.length > n, n0), 'réponse relue');
  // réglages : vitesse rapide gardée sur le téléphone
  await page.click('#cv-ov .cv-gear');
  await page.click('#cv-ov .cv-set button:has-text("Rapide")');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('pm_cv')).rate), 1.2);
  assert.equal(await page.evaluate(() => _cv.prefs.rate), 1.2);
  // 2e question écrite : l'échange précédent passe dans le fil de l'écran vocal
  await page.click('#cv-ov .cv-gear');
  await page.fill('#cv-in', 'Et demain ?'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => document.querySelector('#cv-ov .cv-log').textContent.includes('Comment je cours ce soir'), null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => document.querySelector('#cv-ov .cv-you').textContent), 'Et demain ?');
  await page.waitForFunction(() => _cv && _cv.streamDone && !_cv.speaking && !_cv.q.length, null, { timeout: 8000 });
  const L = await page.evaluate(() => ({ co: document.querySelector('#cv-ov .cv-co').textContent, said: window.__said.join(' | ') }));
  assert.equal(L.co, "Vise 42'00, soit 4'12/km. Pars prudent sur les 3 premiers km. Tu veux le détail ?", 'réponse coupée à 2 phrases (+ proposition du détail), chiffres en chiffres');
  assert.equal(body.responseMode, 'voix');
  // « oui » → le détail complet (mode voix_long), rien de coupé
  await page.fill('#cv-in', 'Oui vas-y'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => document.querySelector('#cv-ov .cv-you').textContent === 'Oui vas-y' && _cv.streamDone && !_cv.speaking && !_cv.q.length, null, { timeout: 8000 });
  assert.equal(body.responseMode, 'voix_long', 'détail demandé');
  assert.match(await page.evaluate(() => document.querySelector('#cv-ov .cv-co').textContent), /ambitieux\.$/, 'réponse complète');
  assert.match(L.said, /Vise 42 minutes, soit 4 minutes 12 au kilomètre/); assert.doesNotMatch(L.said, /43 minutes 47|ambitieux/, 'la suite n\'est pas lue');
  await page.click('#cv-ov .cv-x');
  assert.equal(await page.evaluate(() => !!document.getElementById('cv-ov')), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach à la voix : 🎧 du brief dans « Ma journée », commandes vocales sans le Coach (alcool, au revoir)', async () => {
  let aiCalls = 0;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, {
    functions: async (r) => { if (/coachChat/.test(r.request().url()) && !/"warm":true/.test(r.request().postData() || '')) aiCalls++; return r.fulfill({ contentType: 'application/json', body: '{"success":true}' }); },   // préchauffage : pas d'IA
    init: () => {
      window.__said = []; window.__recStarts = 0;
      class FakeRec { start() { window.__recStarts++; } stop() {} abort() {} }
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, getVoices() { return []; } } });
    } });
  await page.evaluate(() => { state['_wakeup_2026-10-29'] = true; state._alcohol = Object.assign({}, state._alcohol, { '2026-10-29': { l: 2, t: [], at: '2026-10-29T07:00:00Z' } }); state._brief_pending = { date: '2026-10-29', type: 'morning_brief', content: '## ❤️ FC REPOS & RÉCUPÉRATION\nRécup à 72 %, belle nuit.\n## 🎯 SÉANCE DU JOUR\nFooting de 8 km à 5\'40/km ce soir.' }; showScreen('home'); renderHome(); });
  await page.waitForSelector('#home-day-card .mj-mic');
  await page.click('#home-day-card .mj-ear');
  await page.waitForSelector('#cv-ov');
  await page.waitForFunction(() => window.__said.some((t) => /5 minutes 40 au kilomètre/.test(t)), null, { timeout: 5000 });
  assert.ok(await page.evaluate(() => state._brief_matin_2026_10_29 === true || state['_brief_matin_2026-10-29'] === true), 'brief marqué comme lu');
  // commande vocale : enregistrée tout de suite, sans appeler le Coach
  await page.fill('#cv-in', 'Pas d\'alcool hier soir'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /pas d'alcool hier soir/i.test(t)), null, { timeout: 5000 });
  const alc = await page.evaluate(() => { const A = state._alcohol || {}; return A[Object.keys(A).sort().pop()]; });
  assert.equal(alc && alc.l, 0);
  await page.fill('#cv-in', 'Merci, c\'est tout'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => !document.getElementById('cv-ov'), null, { timeout: 5000 });
  assert.equal(aiCalls, 0, 'aucune de ces commandes n\'appelle l\'IA');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach à la voix : il parle en premier, montre une carte, modifie le plan à la voix (oui → appliqué, annule), note un mémo', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  let target = null, warm = 0, memoNote = null; const planAsks = [];
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, {
    functions: async (r) => {
      const url = r.request().url(), pd = r.request().postData() || '';
      if (/coachChat/.test(url) && /"warm":true/.test(pd)) { warm++; return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"warm":true}' }); }
      // demande de modification dite autrement (« peux-tu utiliser… ») : le Coach appelle modifier_plan → l'app reçoit planAsk
      if (/coachChat/.test(url) && /utiliser/.test(pd)) return r.fulfill({ contentType: 'text/event-stream', body: [{ tool: 'modifier_plan', say: 'Je prépare le changement.' }, { planAsk: 'Séance de demain : 2 km de moins' }, { token: 'Je te prépare le changement à valider.' }].map((e) => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]\n\n' });
      if (/coachChat/.test(url)) return r.fulfill({ contentType: 'text/event-stream', body: ['Vise 42\'00, soit 4\'12/km. ', 'Pars prudent.'].map((t) => 'data: ' + JSON.stringify({ token: t }) + '\n\n').join('') + 'data: [DONE]\n\n' });
      if (/planChat/.test(url)) { planAsks.push(JSON.parse(pd).message); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, reply: 'OK, on allège un peu.', changes: [{ ref: target.key, km: target.km - 2, reason: 'fatigue' }], auto: [] }) }); }
      if (/addMemo/.test(url)) { memoNote = JSON.parse(pd).note; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ memos: '- Mal au mollet gauche (29/10)' }) }); }
      return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    },
    init: () => {
      window.__said = []; window.__recStarts = 0;
      class FakeRec { start() { window.__recStarts++; } stop() {} abort() {} }
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, getVoices() { return []; } } });
    } });
  target = await page.evaluate(() => { const s = prSessions(state).filter((x) => !x.done && x.type !== 'race' && x.date > prTodayIso() && x.kmPlan >= 5).shift(); return { key: s.key, title: s.title, km: s.kmPlan }; });
  await page.evaluate(() => { delete state._brief_pending; });
  await page.click('#nav-coach');                                   // l'onglet Coach ouvre le Coach à la voix
  await page.waitForSelector('#cv-ov');
  // 5 · il ouvre la conversation, puis écoute ; le serveur est préchauffé
  await page.waitForFunction(() => window.__recStarts >= 1, null, { timeout: 5000 });
  assert.match(await page.evaluate(() => window.__said.filter((t) => t.trim()).slice(0, 4).join(' ')), /^(Salut|Bonsoir)\b[\s\S]*Une question \?/);
  assert.equal(warm, 1, 'préchauffage à l\'ouverture');
  // 4 · plan de course : carte km par km sous la réponse, temps lu dans la réponse ; 1 · délai mesuré
  await page.fill('#cv-in', 'Fais-moi mon plan de course km par km'); await page.click('#cv-ov .cv-bot button');
  await page.waitForSelector('#cv-ov .cv-card .cv-sp');
  const card = await page.evaluate(() => ({ h: document.querySelector('#cv-ov .cv-cdh').textContent, n: document.querySelectorAll('#cv-ov .cv-sp').length, lat: JSON.parse(localStorage.getItem('pm_cv_lat') || '[]').length }));
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/voix-plan.png' }); }
  assert.match(card.h, /42'00 · 4'12\/km/); assert.ok(card.n >= 5, 'lignes km par km : ' + card.n); assert.equal(card.lat, 1);
  // 3 · modifier le plan à la voix : proposition dite + carte, « oui » → appliqué, « annule » → rétabli
  await page.waitForFunction(() => _cv && _cv.streamDone && !_cv.speaking && !_cv.q.length, null, { timeout: 5000 });
  await page.fill('#cv-in', 'Allège ma séance de demain, je suis fatigué'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /Je valide \?/.test(t)), null, { timeout: 8000 });
  assert.match(await page.textContent('#cv-ov .cv-card'), new RegExp((target.km - 2) + ' km au lieu de ' + target.km + ' km'));
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/voix-action.png' });
  assert.equal(await page.evaluate(() => document.getElementById('cv-ov').classList.contains('ask')), true, 'à valider : orange');
  await page.fill('#cv-in', 'Oui vas-y'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /C'est fait/.test(t)), null, { timeout: 5000 });
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).km, target.key), target.km - 2, 'plan modifié');
  assert.equal(await page.evaluate(() => state._plan_reviews.slice(-1)[0].kind), 'chat');
  await page.fill('#cv-in', 'Annule'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /C'est annulé/.test(t)), null, { timeout: 5000 });
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).km, target.key), target.km, 'annulé');
  // demande dite autrement : c'est le Coach qui décide de modifier le plan (outil modifier_plan) → mêmes changements à valider
  await page.waitForFunction(() => _cv && _cv.streamDone && !_cv.speaking && !_cv.q.length, null, { timeout: 5000 });
  await page.evaluate(() => { window.__said = []; });
  await page.fill('#cv-in', 'Peux-tu utiliser demain la séance pour en faire un peu moins'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /Je valide \?/.test(t)), null, { timeout: 8000 });
  assert.deepEqual(planAsks.slice(-1), ['Séance de demain : 2 km de moins'], 'demande du Coach transmise à « Mon plan »');
  const said = await page.evaluate(() => window.__said.join(' '));
  assert.ok(said.indexOf('Je te prépare le changement') < said.indexOf('Je valide'), 'sa phrase d\'abord, puis les changements à valider');
  assert.match(await page.textContent('#cv-ov .cv-card'), new RegExp((target.km - 2) + ' km au lieu de ' + target.km + ' km'));
  await page.fill('#cv-in', 'Oui'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /C'est fait/.test(t)), null, { timeout: 5000 });
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).km, target.key), target.km - 2, 'plan modifié après validation');
  await page.fill('#cv-in', 'Annule'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /C'est annulé/.test(t)), null, { timeout: 5000 });
  // « note que… » → mémo du Coach
  await page.fill('#cv-in', "Note que j'ai mal au mollet gauche"); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /C'est noté, je m'en souviendrai/.test(t)), null, { timeout: 5000 });
  assert.equal(memoNote, "j'ai mal au mollet gauche");
  // 7 · toucher sa phrase = la corriger dans le champ
  await page.waitForFunction(() => _cv && _cv.st === 'listen', null, { timeout: 5000 });   // le micro s'est rouvert : toucher sa phrase l'arrête
  await page.click('#cv-ov .cv-you');
  assert.equal(await page.inputValue('#cv-in'), "Note que j'ai mal au mollet gauche");
  assert.equal(await page.evaluate(() => _cv.st), 'idle');
  // la réécoute automatique prévue juste avant (350 ms) ne rouvre pas le micro pendant la correction
  await page.evaluate(() => cvListen(true)); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => _cv.st), 'idle', 'micro gardé fermé pendant la correction');
  // 💬 = fil écrit (briefs, Mon plan) ; réglage « l'onglet Coach ouvre le fil écrit »
  await page.click('#cv-ov .cv-txt');
  assert.equal(await page.evaluate(() => !document.getElementById('cv-ov') && getComputedStyle(document.getElementById('sc-coach')).display !== 'none'), true, 'fil écrit ouvert');
  await page.evaluate(() => showScreen('home')); await page.click('#nav-coach'); await page.waitForSelector('#cv-ov');
  await page.click('#cv-ov .cv-gear'); await page.click('#cv-ov .cv-set button:has-text("Le fil écrit")');
  assert.equal(await page.evaluate(() => localStorage.getItem('pm_coach_tab')), 'text');
  await page.click('#cv-ov .cv-x'); await page.evaluate(() => showScreen('home'));
  await page.click('#nav-coach');
  assert.equal(await page.evaluate(() => !document.getElementById('cv-ov') && getComputedStyle(document.getElementById('sc-coach')).display !== 'none'), true, 'onglet Coach → fil écrit');
  await page.evaluate(() => { localStorage.removeItem('pm_coach_tab'); showScreen('home'); }); await page.click('#nav-coach'); await page.waitForSelector('#cv-ov');
  await page.click('#cv-ov .cv-x');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach à la voix : voix Google (naturelle) lue phrase par phrase, repli sur la voix de l\'iPhone si le service ne répond pas', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  // 50 ms de silence en WAV : ce que renvoie la fonction coachTts (MP3 en vrai)
  const n = 400, wav = Buffer.alloc(44 + n * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
  const tts = []; let down = false;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, {
    functions: async (r) => {
      const url = r.request().url(), pd = r.request().postData() || '';
      if (/coachTts/.test(url)) { const b = JSON.parse(pd || '{}'); if (b.list) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ voices: [{ name: 'fr-FR-Neural2-B', gender: 'MALE', kind: 'Neural2' }, { name: 'fr-FR-Neural2-A', gender: 'FEMALE', kind: 'Neural2' }], def: 'fr-FR-Neural2-B' }) });
        tts.push(b); return down ? r.fulfill({ status: 503, contentType: 'application/json', body: '{"fallback":true}' }) : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ audio: wav.toString('base64'), voice: 'fr-FR-Neural2-B' }) }); }
      if (/coachChat/.test(url) && !/"warm":true/.test(pd)) return r.fulfill({ contentType: 'text/event-stream', body: ['Vise 42\'00. ', 'Pars prudent.'].map((t) => 'data: ' + JSON.stringify({ token: t }) + '\n\n').join('') + 'data: [DONE]\n\n' });
      return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    },
    init: () => {
      window.__said = []; window.__recStarts = 0;
      class FakeRec { start() { window.__recStarts++; } stop() {} abort() {} }
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, getVoices() { return []; } } });
    } });
  await page.evaluate(() => { delete state._brief_pending; openCoachVoice(); });
  await page.waitForFunction(() => window.__recStarts >= 1, null, { timeout: 8000 });   // accueil lu puis écoute
  assert.ok(tts.length >= 1 && /^(Salut|Bonsoir)/.test(tts[0].text), 'accueil lu par la voix Google : ' + JSON.stringify(tts[0]));
  assert.equal(tts[0].rate, 1.05);
  assert.deepEqual(await page.evaluate(() => window.__said.filter((t) => t.trim())), [], 'la voix de l\'iPhone ne parle pas');
  // question : réponse lue par Google, phrase par phrase
  await page.fill('#cv-in', 'Quel temps dimanche ?'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => _cv && _cv.streamDone && !_cv.speaking && !_cv.q.length, null, { timeout: 8000 });
  assert.ok(tts.some((b) => /42 minutes/.test(b.text)), 'texte prononçable envoyé : ' + JSON.stringify(tts.map((b) => b.text)));
  // réglages : voix Google listées, choix gardé ; puis service en panne → voix de l'iPhone
  await page.click('#cv-ov .cv-gear'); await page.waitForSelector('#cv-ov .cv-set select');
  assert.match(await page.textContent('#cv-ov .cv-set select'), /Femme A · Neural2/);
  await page.selectOption('#cv-ov .cv-set select', 'fr-FR-Neural2-A');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('pm_cv')).gvoice), 'fr-FR-Neural2-A');
  await page.click('#cv-ov .cv-gear');
  down = true;
  await page.fill('#cv-in', 'Et demain ?'); await page.click('#cv-ov .cv-bot button');
  await page.waitForFunction(() => window.__said.some((t) => /Pars prudent/.test(t)), null, { timeout: 8000 });
  assert.equal(tts[tts.length - 1].voice, 'fr-FR-Neural2-A');
  // réglage « iPhone » : plus d'appel à la voix Google
  await page.click('#cv-ov .cv-gear'); await page.click('#cv-ov .cv-set button:has-text("iPhone")');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('pm_cv')).engine), 'native');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach · fil écrit en relief : recherche annoncée, chiffres vérifiés, carte, note 👎 avec raison, points suivis, qualité du Coach', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  let n = 0, pcAsk = null, tgt = null;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, {
    functions: async (r) => {
      const url = r.request().url();
      if (/coachChat/.test(url)) { n++;
        const ev = n === 1 ? [{ tool: 'niveau_et_records', say: 'Je regarde ton niveau.' }, { token: "Ton record sur 10 km est 41'00." }, { threads: { t1: { t: 'Mollet gauche qui tire', k: 'douleur', at: Date.now(), due: '2026-10-30', src: 'coach' } } }]
          : n === 3 ? [{ tool: 'modifier_plan', say: 'Je prépare le changement.' }, { planAsk: 'Séance de demain : 2 km de moins' }, { token: 'Je te prépare le changement à valider.' }]
          : [{ token: "Vise 42'00, soit 4'12/km." }];
        return r.fulfill({ contentType: 'text/event-stream', body: ev.map((e) => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]\n\n' }); }
      if (/planChat/.test(url)) { pcAsk = JSON.parse(r.request().postData()).message;
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, reply: 'OK, on allège un peu.', changes: [{ ref: tgt.key, km: tgt.km - 2, reason: 'demande' }], auto: [] }) }); }
      return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    } });
  await page.evaluate(() => { state.record_10km = '45:00'; save(); localStorage.setItem('pm_coach_tab', 'text'); showScreen('coach'); }); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('sc-coach')).backgroundColor), 'rgb(7, 11, 22)', 'page sombre en relief, comme la voix');
  await page.fill('#coach-input', 'Quel est mon record sur 10 km ?'); await page.click('#coach-send-btn');
  await page.waitForSelector('#coach-messages .cc-c .cf-v');
  const R = await page.evaluate(() => { const b = [...document.querySelectorAll('#coach-messages .cc-c .cc-b')].pop(); return { t: b.querySelector('.cc-tx').textContent, fix: (b.querySelector('.cf-fix') || {}).title || '' }; });
  assert.match(R.t, /Ton record sur 10 km est 45'00\./, 'chiffre corrigé par l\'app : ' + R.t);
  assert.match(R.fix, /le Coach avait dit 41'00/);
  // point à suivre ouvert par le Coach : gardé par l'app sans être réécrit (le serveur l'a déjà enregistré)
  const th = await page.evaluate(() => { save(); const u = window.__DB.users, st = u[Object.keys(u).find((k) => u[k].state)].state; return { app: !!(state._coach_threads && state._coach_threads.t1), db: !!st._coach_threads }; });
  assert.deepEqual(th, { app: true, db: false });
  // 👎 + raison → enregistré pour le Coach ; relevé local
  await page.click('#coach-messages .cc-c .cf-v button[aria-label="Réponse à revoir"]');
  await page.click('#coach-messages .cf-v button:has-text("Trop long")');
  const fb = await page.evaluate(() => { const u = window.__DB.users, st = u[Object.keys(u).find((k) => u[k].state)].state; return Object.values(st._coach_fb || {}); });
  assert.equal(fb.length, 1); assert.equal(fb[0].v, -1); assert.equal(fb[0].why, 'long'); assert.match(fb[0].q, /record sur 10 km/);
  // carte sous la réponse (plan de course), comme à la voix
  await page.fill('#coach-input', 'Fais-moi mon plan de course km par km'); await page.click('#coach-send-btn');
  await page.waitForSelector('#coach-messages .cc-card .cv-sp', { timeout: 8000 });
  assert.match(await page.textContent('#coach-messages .cc-card .cv-cdh'), /42'00 · 4'12\/km/);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/coach-fil.png' });
  // le Coach modifie le plan (outil modifier_plan) : « Mon plan » prépare le changement, à appliquer d'un geste
  tgt = await page.evaluate(() => { const s = prSessions(state).filter((x) => !x.done && x.type !== 'race' && x.date > prTodayIso() && x.kmPlan >= 5).shift(); return { key: s.key, km: s.kmPlan }; });
  await page.fill('#coach-input', 'Peux-tu utiliser demain la séance pour en faire un peu moins ?'); await page.click('#coach-send-btn');
  await page.waitForSelector('#pc-panel [onclick^="pcApply"]', { timeout: 10000 });
  assert.equal(pcAsk, 'Séance de demain : 2 km de moins', 'demande du Coach préparée dans « Mon plan »');
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).km, tgt.key), tgt.km, 'rien de modifié avant validation');
  await page.evaluate(() => { const b = document.querySelector('#pc-panel [onclick^="pcApply"]'); b.click(); }); await page.waitForTimeout(300);
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).km, tgt.key), tgt.km - 2, 'appliqué après validation');
  await page.evaluate(() => coachMode('chat'));
  // Mes mémos : ce que le Coach suit, « Réglé »
  await page.evaluate(() => openMemosModal()); await page.waitForSelector('#follow-t1');
  await page.click('#follow-t1 button');
  assert.ok(await page.evaluate(() => !!state._coach_threads.t1.done));
  await page.evaluate(() => closeModal());
  // qualité du Coach (à la demande)
  await page.evaluate(() => openCoachQuality()); await page.waitForSelector('#cq-modal');
  const q = await page.textContent('#cq-modal');
  assert.match(q, /👍 0 · 👎 1/); assert.match(q, /Trop long/); assert.match(q, /chiffres corrigés/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach à la voix : débrief de séance (relances, ressenti enregistré), point suivi relancé, reconnaissance Google', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const chat = [], stt = []; let sttDown = false, journal = null;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, {
    functions: async (r) => {
      const url = r.request().url(), pd = r.request().postData() || '';
      if (/coachChat/.test(url) && /"warm":true/.test(pd)) return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"warm":true}' });
      if (/coachChat/.test(url)) { chat.push(JSON.parse(pd)); return r.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ token: 'Bien joué, on surveille ce mollet.' }) + '\n\ndata: [DONE]\n\n' }); }
      if (/sessionJournal/.test(url)) { journal = JSON.parse(pd); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, rpe: 5, pain: { level: 1, zone: 'Mollet' }, note: 'Correct, le mollet tire un peu' }) }); }
      if (/coachStt/.test(url)) { stt.push(JSON.parse(pd)); return sttDown ? r.fulfill({ status: 503, contentType: 'application/json', body: '{"fallback":true}' }) : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: 'Mon allure EF cette semaine ?', sec: 2 }) }); }
      return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    },
    init: () => {
      window.__said = []; window.__recStarts = 0;
      class FakeRec { start() { window.__recStarts++; window.__rec = this; } stop() {} abort() {} }
      window.__speak = (t) => { const me = window.__rec, r = [{ transcript: t }]; r.isFinal = true; me.onresult && me.onresult({ results: [r] }); me.onend && me.onend(); };
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, getVoices() { return []; } } });
    } });
  // une séance du jour validée automatiquement, sans ressenti
  const key = await page.evaluate(() => { const s = prSessions(state).filter((x) => !x.done && x.type !== 'race' && x.kmPlan >= 5)[0];
    state[s.key + '_done'] = true; state[s.key + '_km'] = 8; state[s.key + '_perf'] = JSON.stringify({ date: prTodayIso(), pace: '5:30', hr: 140, dur: '44:00', auto: { at: Date.now(), src: 'test' } });
    delete state._brief_pending; save(); localStorage.setItem('pm_cv', JSON.stringify({ engine: 'native', stt: 'native' })); return s.key; });
  await page.evaluate(() => openCoachVoice());
  await page.waitForFunction(() => window.__recStarts >= 1, null, { timeout: 8000 });
  assert.match(await page.evaluate(() => window.__said.join(' ')), /Raconte-moi : comment c'était \?/, 'il ouvre sur le débrief');
  await page.evaluate(() => window.__speak('Bof, rien de spécial'));
  await page.waitForFunction(() => window.__said.some((t) => /l'effort, sur 10/.test(t)) && window.__recStarts >= 2, null, { timeout: 8000 });
  await page.evaluate(() => window.__speak('cinq'));
  await page.waitForFunction(() => window.__said.some((t) => /douleur ou une gêne/.test(t)) && window.__recStarts >= 3, null, { timeout: 8000 });
  await page.evaluate(() => window.__speak('Le mollet tire un peu'));
  await page.waitForFunction(() => window.__said.some((t) => /on surveille ce mollet/.test(t)), null, { timeout: 8000 });
  const P = await page.evaluate((k) => JSON.parse(state[k + '_perf']), key);
  assert.equal(P.rpe, 5); assert.equal(P.pain.zone, 'Mollet'); assert.match(P.journal, /Bof, rien de spécial cinq Le mollet tire un peu/); assert.equal(P.note, 'Correct, le mollet tire un peu');
  assert.match(journal.text, /mollet/); assert.match(chat[chat.length - 1].message, /^Débrief de ma séance/);
  // douleur notée → point suivi par le Coach (écrit seul, sans écraser le reste)
  await page.waitForFunction(() => state._coach_threads && Object.keys(state._coach_threads).some((k) => /Mollet/.test(k)), null, { timeout: 5000 });
  const tid = await page.evaluate(() => Object.keys(state._coach_threads).find((k) => /Mollet/.test(k)));
  await page.evaluate(() => closeCoachVoice());
  // le lendemain matin : relance du point à l'ouverture, marquée « demandée »
  await page.evaluate(() => { window.__said = []; window.__recStarts = 0; openCoachVoice(); });
  await page.waitForFunction(() => window.__recStarts >= 1, null, { timeout: 8000 });
  assert.equal(await page.evaluate(() => /Au fait, douleur mollet/.test(window.__said.join(' '))), false, 'relance prévue demain seulement');
  await page.evaluate((id) => { closeCoachVoice(); state._coach_threads[id].due = prTodayIso(); window.__said = []; window.__recStarts = 0; openCoachVoice(); }, tid);
  await page.waitForFunction(() => window.__recStarts >= 1, null, { timeout: 8000 });
  assert.match(await page.evaluate(() => window.__said.join(' ')), /Au fait, douleur mollet légère après .*: ça va mieux \?/);
  assert.equal(await page.evaluate((id) => { const u = window.__DB.users; return u[Object.keys(u).find((k) => u[k].state)].state._coach_threads[id].asked; }, tid), '2026-10-29');
  // reconnaissance Google : ta phrase enregistrée est transcrite par coachStt (vocabulaire course) ; en panne → dictée de l'iPhone
  await page.waitForFunction(() => _cv && _cv.st === 'listen', null, { timeout: 8000 });
  const r0 = await page.evaluate(() => { _cvPrefsSet('stt', 'google'); window._cvMicStart = function(){ const M = { ok: true, voice: true, chunks: [new Blob(['x'.repeat(600)], { type: 'audio/webm' })], mime: 'audio/webm', t0: Date.now() - 2000, stopped: false }; _cv.mic = M; return M; };
    const n = window.__recStarts; cvListen(); return n; });
  await page.waitForFunction((n) => window.__recStarts > n, r0, { timeout: 5000 });
  await page.evaluate(() => window.__speak('mon allure e f cette semaine'));
  await page.waitForFunction(() => document.querySelector('#cv-ov .cv-you') && /Mon allure EF cette semaine \?/.test(document.querySelector('#cv-ov .cv-you').textContent + ' ' + document.querySelector('#cv-ov .cv-log').textContent), null, { timeout: 8000 });
  assert.equal(stt.length, 1); assert.ok(stt[0].audio.length > 500); assert.ok(Array.isArray(stt[0].hints));
  for (let i = 0; i < 50 && !/^Mon allure EF/.test(chat[chat.length - 1].message); i++) await page.waitForTimeout(100);   // question envoyée au Coach
  assert.equal(chat[chat.length - 1].message.split('\n')[0], 'Mon allure EF cette semaine ?');
  await page.waitForFunction(() => _cv && _cv.st === 'listen' && window.__rec === _cv.rec, null, { timeout: 8000 });   // micro rouvert (écoute démarrée)
  sttDown = true;
  await page.evaluate(() => window.__speak('Et demain ?'));
  await page.waitForFunction(() => window.__said.filter((t) => /on surveille/.test(t)).length >= 2, null, { timeout: 8000 });   // 2 réponses depuis la réouverture
  assert.equal(chat[chat.length - 1].message.split('\n')[0], 'Et demain ?', 'repli : texte de la dictée');
  // 👍 sur la réponse vocale
  await page.click('#cv-ov .cv-vote button[aria-label="Bonne réponse"]');
  assert.equal(await page.evaluate(() => { const u = window.__DB.users; return Object.values(u[Object.keys(u).find((k) => u[k].state)].state._coach_fb || {}).filter((x) => x.v > 0 && x.m === 'voix').length; }), 1);
  await page.evaluate(() => closeCoachVoice());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach à la voix : la dernière phrase est lue sans attendre la fin de la réponse (recherche ou note en cours côté serveur)', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, {
    init: () => {
      window.__said = []; window.__recStarts = 0;
      class FakeRec { start() { window.__recStarts++; } stop() {} abort() {} }
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 20); }, cancel() {}, getVoices() { return []; } } });
    } });
  await page.evaluate(() => { delete state._brief_pending; localStorage.setItem('pm_cv', JSON.stringify({ engine: 'native', stt: 'native', greet: false })); openCoachVoice(); });
  await page.waitForSelector('#cv-ov');
  // réponse qui s'arrête (le serveur note un point à suivre) : tout ce qui est écrit est lu tout de suite
  await page.evaluate(() => { window.sendCoachMessage = function(t, o){ window.__o = o; o.onToken("Récup à 59 %, c'est moyen. "); o.onToken('Sans ça tu serais à 72 %.'); o.onTool({ tool: 'suivi_ouvrir', say: null }); }; cvAsk("Qu'as-tu pensé de ma nuit ?"); });
  await page.waitForFunction(() => window.__said.some((t) => /72 pour cent/.test(t)), null, { timeout: 4000 });
  await page.evaluate(() => window.__o.onDone("Récup à 59 %, c'est moyen. Sans ça tu serais à 72 %.", { tools: 1 }));
  assert.equal(await page.evaluate(() => window.__said.filter((t) => /72 pour cent/.test(t)).length), 1, 'lue une seule fois');
  // flux qui marque une pause sans recherche annoncée : lue au bout d'un court silence
  await page.waitForFunction(() => _cv && !_cv.speaking && !_cv.q.length, null, { timeout: 4000 });
  await page.evaluate(() => { window.sendCoachMessage = function(t, o){ window.__o = o; o.onToken('Bonne nuit dans l\'ensemble. '); o.onToken('Ta VFC remonte.'); }; cvAsk('Et ma VFC ?'); });
  await page.waitForFunction(() => window.__said.some((t) => /VFC remonte|variabilité cardiaque remonte/.test(t)), null, { timeout: 4000 });
  await page.evaluate(() => { window.__o.onDone("Bonne nuit dans l'ensemble. Ta VFC remonte.", {}); closeCoachVoice(); });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('écrans rares chargés à la demande : chaque point d\'entrée charge son fichier et ouvre l\'écran, sans erreur', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  const lazy = await page.evaluate(() => Object.keys(window.LAZY_BUNDLES || {}));
  ['predict', 'review', 'share', 'charts', 'alcui', 'raui'].forEach((g) => assert.ok(lazy.includes(g), g));
  // rien de chargé au démarrage
  assert.equal(await page.evaluate(() => [...document.scripts].filter((s) => /lazy-(predict|review|share|charts|alcui|raui)/.test(s.src)).length), 0);
  await page.evaluate(() => { window.__stubs = {}; ['openDistancePredModal', 'openMarathonPredModal', 'openPlanReview', 'openRecordsModal', 'openWeekShare', 'openSleepPlan', 'openDataQuality', 'openLevelChart', 'openPaceChart', 'openAlcoholInsights', 'openRaceAnalysis'].forEach((f) => { window.__stubs[f] = window[f]; }); });
  const screens = [['openDistancePredModal', '10 km'], ['openMarathonPredModal'], ['openPlanReview'], ['openRecordsModal'], ['openWeekShare'], ['openSleepPlan'], ['openDataQuality'], ['openLevelChart'], ['openPaceChart', 'ef'], ['openAlcoholInsights'], ['openRaceAnalysis']];
  for (const [fn, arg] of screens) {
    const r = await page.evaluate(async ([f, a]) => {
      const stub = window.__stubs[f], before = document.querySelectorAll('#modal-container > *, body > *').length;
      try { await (a ? window[f](a) : window[f]()); } catch (e) { return { err: e.message }; }
      await new Promise((ok) => setTimeout(ok, 350));
      const out = { loaded: window[f] !== stub, grew: document.querySelectorAll('#modal-container > *, body > *').length > before };
      document.querySelectorAll('#modal-container > *').forEach((x) => x.remove());
      ['plan-review', 'lc-ov', 'pa-ov', 'sl-ov', 'ws-ov', 'ra-ov'].forEach((id) => { const x = document.getElementById(id); if (x) x.remove(); });
      return out;
    }, [fn, arg]);
    assert.ok(!r.err, fn + ' : ' + r.err);
    assert.ok(r.loaded, fn + ' : vraie fonction chargée');
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Diagnostic : Tester l\'app (base, copie hors ligne, son…), envoi du diagnostic, fonctions utilisées comptées', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  // compteur d'usage : onglet + toucher d'un bouton à onclick
  await page.evaluate(() => { localStorage.removeItem('pm_use'); showScreen('stats'); showScreen('compte'); });
  await page.evaluate(() => { const b = document.createElement('button'); b.id = 'use-t'; b.setAttribute('onclick', 'openGlossary()'); document.body.appendChild(b); b.click(); b.remove(); document.querySelectorAll('#modal-container > *').forEach((x) => x.remove()); });
  const use = await page.evaluate(() => JSON.parse(localStorage.getItem('pm_use')));
  assert.ok(use.c['screen:stats'][0] >= 1 && use.c.openGlossary[0] === 1, JSON.stringify(use));
  // Tester l'app et « Fonctions utilisées » : chargés à la demande
  assert.equal(await page.evaluate(() => [...document.scripts].filter((s) => /lazy-selftest/.test(s.src)).length), 0, 'rien de chargé au démarrage');
  await page.evaluate(() => usageOpen()); await page.waitForSelector('#use-modal', { timeout: 8000 });
  assert.ok(await page.isVisible('#use-modal'), 'fenêtre « Fonctions utilisées »');
  const UT = await page.textContent('#use-modal');
  assert.ok(/Jamais ouvertes/.test(UT)); assert.ok(/Écrans du plan/.test(UT) && /MAJ le plan/.test(UT), 'écrans du plan en tête');
  await page.evaluate(() => document.getElementById('use-modal').remove());
  await page.evaluate(() => { diagOpen(); });
  await page.click('#dg-modal >> text=Tester l\'app');
  await page.waitForSelector('#st-modal .st-sum[data-s]', { timeout: 30000 });
  const txt = await page.textContent('#st-modal');
  assert.ok(/Base de données/.test(txt) && /Copie hors ligne/.test(txt) && /Son de l'app/.test(txt), txt);
  assert.equal(await page.evaluate(() => (_stLast.results.find((r) => r.k === 'db') || {}).s), 'ok', 'aller-retour avec la base');
  // envoi : sans feuille de partage → copié
  await page.evaluate(() => { window.__copied = null; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } }, configurable: true }); });
  await page.click('#st-modal >> text=Envoyer le diagnostic'); await page.waitForTimeout(300);
  const rep = await page.evaluate(() => window.__copied);
  assert.ok(rep && /Plan Marathon · diagnostic/.test(rep) && /Test : /.test(rep) && /Données : \d+ Ko/.test(rep), rep);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('« Ce que le Coach sait de moi » : fiche créée une fois, modifiable, lue par le contexte du Coach', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await page.evaluate(async () => { await prepDailyTasks(); });
  const seed = await page.evaluate(() => state._coach_profile);
  assert.ok(seed && seed.seed === 1 && seed.fixed[0].n === 'Bodyhit' && seed.fixed[0].day === 1, 'fiche créée à partir de ce que le Coach savait');
  await page.evaluate(() => showScreen('compte')); await page.waitForTimeout(200);
  assert.ok(await page.evaluate(() => !!document.querySelector('#coachprofile-row').offsetParent));
  await page.click('#coachprofile-row'); await page.waitForSelector('#cp-ov');
  await page.fill('#cp-ov [data-f="injuries"]', 'Tendon d\'Achille droit à surveiller');
  await page.click('#cp-ov .cp-fx button');                    // retirer le bodyhit
  await page.click('#cp-ov .cp-add');
  await page.fill('#cp-ov .cp-fx [data-k="n"]', 'Natation');
  await page.selectOption('#cp-ov .cp-fx [data-k="day"]', '4');
  await page.fill('#cp-ov .cp-fx [data-k="t"]', '07:00');
  await page.fill('#cp-ov .cp-fx [data-k="gap"]', '6');
  await page.click('#cp-ov .cp-save'); await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({ p: state._coach_profile, db: window.__DB.users[Object.keys(window.__DB.users)[0]].state._coach_profile, open: !!document.getElementById('cp-ov') }));
  assert.equal(st.open, false);
  assert.equal(st.p.injuries, 'Tendon d\'Achille droit à surveiller');
  assert.deepEqual(st.p.fixed, [{ n: 'Natation', d: '', day: 4, t: '07:00', gap: 6 }]);
  assert.equal(st.db && st.db.fixed[0].n, 'Natation', 'enregistrée dans la base');
  // contexte du Coach : activités fixes de la fiche, plus de bodyhit écrit en dur
  const c = await page.evaluate(() => JSON.stringify(typeof cpFixedWeek === 'function' ? cpFixedWeek(state) : null));
  assert.match(c, /Natation/); assert.doesNotMatch(c, /Bodyhit/);
  // recherche
  assert.ok(await page.evaluate(() => searchFind('blessure', true).some((x) => x.id === 'coachprofile')));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('historique complet : la prépa Seine-Eure enregistrée nourrit les analyses de la nouvelle prépa', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await page.evaluate(async () => { await prPrefetch(); });
  const h = await page.evaluate(() => { const all = prAllDone(); return { n: all.length, old: all.filter((s) => !s.cur).length, cur: all.filter((s) => s.cur).length }; });
  assert.ok(h.old > 0, 'séances de la prépa Seine-Eure dans l\'historique : ' + JSON.stringify(h));
  // Statistiques : historique des séances et tableau des performances, toutes prépas confondues
  await page.evaluate(() => { showScreen('stats'); renderStats(); }); await page.waitForTimeout(500);
  assert.match(await page.textContent('#perf-rows'), / avr /, 'séances d\'avril (Seine-Eure) listées avec celles de la nouvelle prépa');
  // prédiction et contexte du Coach construits sur l'historique, sans erreur
  const r = await page.evaluate(() => { const p = buildMarathonPrediction(); const c = typeof buildCompactContext === 'function' ? buildCompactContext(null, [], 'jeudi', '09:00') : null;
    return { nb: p.nbSeances || 0, months: c && c.historique_complet_par_mois ? c.historique_complet_par_mois.length : (c ? -1 : -2) }; });
  assert.ok(r.nb > 0, 'prédiction : séances de la prépa précédente prises en compte');
  assert.ok(r.months >= 2, 'Coach : historique mois par mois depuis la 1re séance (' + r.months + ' mois)');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('bilan de la prépa terminée et recette appliquée à la mise à jour du plan', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await page.evaluate(async () => { await openPrepsPanel(); }); await page.waitForTimeout(500);
  await page.waitForFunction(() => Object.values(_prepIndex || {}).some((p) => p.debrief), null, { timeout: 15000 });
  const d = await page.evaluate(() => Object.values(_prepIndex).find((p) => p.debrief).debrief);
  assert.ok(d.sessions.planned > 50 && d.sessions.done > 0 && d.volume.peak > 0 && d.lessons.length > 0, JSON.stringify(d).slice(0, 300));
  const id = await page.evaluate(() => Object.keys(_prepIndex).find((k) => _prepIndex[k].debrief));
  assert.ok(JSON.parse(await db(page)).users.ADMINUID.prep_index[id].debrief, 'bilan enregistré');
  // base de test : prépa peu validée → pas de recette ; puis recette d'une prépa complète
  assert.ok(d.completion < 0.6 && !(await page.evaluate(() => state._recette)), 'prépa incomplète ignorée');
  await page.evaluate(async (x) => { Object.assign(_prepIndex[x].debrief, { completion: 0.95, rises: { maxOk: 1.1, risky: 1.2 }, taperOk: true }); await prepDebriefAll(); await openPrepsPanel(); }, id);
  assert.equal(await page.evaluate(() => state._recette.progression), 1.12);
  await page.waitForSelector('text=Ta recette');
  await page.evaluate((x) => openPrepDebrief(x), id); await page.waitForTimeout(500);
  assert.ok(await page.evaluate(() => /Ce que tu en retiens/.test(document.getElementById('prep-debrief').textContent)));
  await page.evaluate(() => { document.getElementById('prep-debrief').remove(); });
  await openReview(page);
  await page.click('#pr-content .pr-evo-b'); await page.waitForSelector('#pe-ov .ros-body', { timeout: 8000 });
  assert.ok(await page.evaluate(() => /Ta recette/.test(document.getElementById('pe-ov').textContent)), 'recette dans « Comprendre ton plan »');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('accueil : carte « Ton plan » avec les propositions en clair, ouvre MAJ le plan ; aussi en Piste de nuit', async () => {
  // en semaine, sans urgence : une ligne (le rendez-vous est le week-end)
  let o = await open('2026-10-27T09:00:00+01:00', savedDb), page = o.page;
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-plan-card .hp', { timeout: 8000 });
  const W = await page.evaluate(() => ({ calm: !!document.querySelector('#home-plan-card .hp-calm'), t: document.getElementById('home-plan-card').textContent, N: _hpCache && _hpCache.n }));
  if (W.calm) { assert.match(W.t, /rien d'urgent aujourd'hui|à ton niveau/); assert.doesNotMatch(W.t, /Nouveau/); assert.equal(await page.locator('#home-plan-card .hp-r').count(), 0); }
  else assert.ok(W.N.coach || W.N.goal || W.N.lines.some((x) => x.date <= '2026-10-28') || /Douleur|Récup basse/.test(W.N.lead.t), 'carte complète en semaine seulement si urgence');
  // pastilles : chaque séance concernée de l'accueil porte son changement
  const chips = await page.evaluate(() => [...document.querySelectorAll('#sc-home .pa-chg:not([hidden])')].map((e) => ({ k: e.dataset.k, t: e.textContent })));
  const keys = await page.evaluate(() => Object.keys(_hpCache.n.chg));
  chips.forEach((c) => { assert.ok(keys.includes(c.k)); assert.match(c.t, /^[↑↓⇄✦•] /); });
  if (process.env.SHOTS) { await page.locator('#home-sessions').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.locator('#home-sessions').screenshot({ path: process.env.SHOTS + '/home-chips.png' }); await page.locator('#home-plan-card').screenshot({ path: process.env.SHOTS + '/home-calm.png' }); console.log('CHIPS', JSON.stringify(chips), W.calm); }
  await o.ctx.close();
  o = await open('2026-10-31T09:00:00+01:00', savedDb); page = o.page;   // samedi : la carte complète
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-plan-card .hp', { timeout: 8000 });
  const t = await page.evaluate(() => document.getElementById('home-plan-card').textContent);
  assert.match(t, /Ton plan s'adapte/); assert.match(t, /Nouveau/); assert.match(t, /Valider (les \d+|le changement|ma semaine)/); assert.ok(await page.locator('#home-plan-card .hp-r').count() <= 3, '3 lignes au plus');
  assert.ok(await page.locator('#home-plan-card .hp-r').count() >= 1, 'les changements en une ligne');
  if (process.env.SHOTS) { await page.locator('#home-plan-card').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.locator('#home-plan-card').screenshot({ path: process.env.SHOTS + '/home-plan.png' }); }
  // « Voir » : MAJ le plan, barre du bas « Plus tard » + « Valider · N »
  await page.click('#home-plan-card .hp-a .hp-b:not(.pri)');
  await page.waitForFunction(() => typeof _prReview !== 'undefined' && _prReview && document.querySelector('#pr-content .pr-lead'), null, { timeout: 15000 });
  assert.match(await page.evaluate(() => document.getElementById('pr-apply').textContent), /Valider \d+ changements?|Valider ma semaine/);
  assert.equal(await page.locator('#plan-review .pr-later').count(), 1);
  if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/maj-groupes.png' }); }
  await page.click('#plan-review .pr-later'); await page.waitForTimeout(300);
  assert.equal(await page.locator('#plan-review').count(), 0, 'Plus tard ferme');
  assert.doesNotMatch(await page.evaluate(() => document.getElementById('home-plan-card').textContent), /Nouveau/, 'vu une fois ouvert');
  // « Valider » depuis l'accueil, puis « Annuler » dans le bandeau
  const before = await page.evaluate(() => (state._plan_reviews || []).length);
  await page.click('#home-plan-card .hp-b.pri');
  await page.waitForSelector('#pr-snack', { timeout: 5000 });
  const S = await page.evaluate(() => ({ t: document.getElementById('pr-snack').textContent, h: state._plan_reviews.slice(-1)[0], n: state._plan_reviews.length }));
  assert.match(S.t, /mises? à jour|Semaine validée/);
  if (S.n > before) {
    assert.equal(S.h.kind, 'home');
    await page.click('#pr-snack button'); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => !!state._plan_reviews.slice(-1)[0].undone), 'annulé depuis le bandeau');
  }
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
  o = await open('2026-10-29T09:00:00+01:00', savedDb, { init: () => { localStorage.setItem('pm_theme', 'piste'); } }); page = o.page;
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-plan-card .hp', { timeout: 8000 });
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('ph-sec-plan')).display !== 'none'), true, 'titre « Ton plan » en piste');
  if (process.env.SHOTS) { await page.locator('#home-plan-card').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.locator('#home-plan-card').screenshot({ path: process.env.SHOTS + '/home-plan-piste.png' }); }
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('plan recalé une fois sur tout l\'historique rejoué : annulable, expliqué dans « Comment ton plan évolue »', async () => {
  const o = await open('2026-11-28T09:00:00+01:00', savedDb), page = o.page;
  await page.waitForFunction(() => state._hist_cal_v === 1, null, { timeout: 15000 });
  const H = await page.evaluate(() => { const t0 = performance.now(), h = paHist(prTodayIso()); _paHistCache = null; const t1 = performance.now(); paHist(prTodayIso()); return { n: h.n, first: h.first, ms: Math.round(performance.now() - t1), rc: state._hist_recal, db: window.__DB.users.ADMINUID.state._hist_cal_v }; });
  assert.ok(H.n >= 15, 'toutes les prépas rejouées : ' + H.n); assert.ok(H.first < '2026-06-01', 'depuis la 1re séance : ' + H.first);
  assert.ok(H.ms < 3000, 'rejeu en ' + H.ms + ' ms');
  assert.equal(H.db, 1, 'fait une seule fois (enregistré)');
  if (H.rc.n) {
    await page.evaluate(() => showScreen('home'));
    await page.waitForSelector('#home-plan-card .hp-rc', { timeout: 8000 });
    assert.match(await page.evaluate(() => document.querySelector('#home-plan-card .hp-rc').textContent), /Recalé sur tout ton historique/);
    const before = await page.evaluate(() => state._plan_reviews.filter((h) => h.kind === 'hist' && !h.undone).length);
    assert.equal(before, 1);
    await page.click('#home-plan-card .hp-rc button'); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => state._plan_reviews.filter((h) => h.kind === 'hist' && !h.undone).length), 0, 'annulé');
    assert.equal(await page.locator('#home-plan-card .hp-rc').count(), 0);
  }
  await page.evaluate(() => openPlanEvolution()); await page.waitForSelector('#pe-ov .ros-body', { timeout: 8000 });
  assert.match(await page.evaluate(() => document.querySelector('#pe-ov .ros-body').textContent), /Ce que ton historique lui apprend/);
  if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOTS + '/evo-hist.png', fullPage: false }); }
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('choisir une autre séance : Modifier → catalogue par thème → une séance prise à la place, sans rien changer d\'autre', async () => {
  const o = await open('2026-10-29T09:00:00+01:00', savedDb), page = o.page;
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-plan-card .hp', { timeout: 10000 });
  const k = await page.evaluate(() => { const t = prTodayIso(); const s = prSessions(state).filter((x) => !x.done && !x.skip && x.date > t && x.type === 'ef').sort((a, b) => a.date.localeCompare(b.date))[0]; window.__k = s.key; window.__w = [s.w, s.ei]; return s.key; });
  const before = await page.evaluate(() => { const o = {}; Object.keys(state).filter((x) => /^extra_w\d+_s\d+$/.test(x)).forEach((x) => { o[x] = state[x]; }); return o; });
  await page.evaluate(() => openEditExtraModal(window.__w[0], window.__w[1]));
  await page.click('#modal-container button:has-text("Choisir une autre séance")');
  await page.waitForSelector('#sl-pk-tabs button.on', { timeout: 10000 });
  assert.match(await page.textContent('#sl-pk-tabs button.on'), /Recommandées/, 'recommandées ouvertes d\'abord');
  assert.equal(await page.locator('#sl-pk-tabs button').count(), 10, 'Recommandées + Mes séances + 8 thèmes');
  assert.ok(await page.locator('#sl-pk-list .sl-reco').count() >= 3, 'séances recommandées');
  assert.match(await page.textContent('#sl-pk-list .sl-reco.top'), /La meilleure pour ce créneau/);
  assert.match(await page.textContent('#sl-pk-list .sl-rctx'), /phase|semaine|forme/);
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/reco.png' }); }
  // rien n'a changé en ouvrant le catalogue
  assert.deepEqual(await page.evaluate(() => { const o = {}; Object.keys(state).filter((x) => /^extra_w\d+_s\d+$/.test(x)).forEach((x) => { o[x] = state[x]; }); return o; }), before);
  await page.click('#sl-pk-tabs button:has-text("Seuil")');
  await page.waitForSelector('#sl-pk-tabs button.on:has-text("Seuil")', { timeout: 5000 });
  assert.ok(await page.locator('#sl-pick details.sl-cat').count() >= 5, 'séances de seuil');
  assert.match(await page.textContent('#sl-pk-list details.sl-cat >> nth=0'), /Seuil en minutes.*Classique du plan.*2 × 8 min/s, 'classiques en variantes en tête');
  await page.click('#sl-pk-list details.sl-cat summary >> nth=0');
  assert.ok(await page.locator('#sl-pk-list details.sl-cat[open] .sl-alt button:has-text("Seuil 3 × 10 min")').count() === 1, '3 × 10 min');
  assert.ok(await page.locator('#sl-pk-list details.sl-cat[open] .sl-alt button:has-text("Personnaliser")').count() === 1, 'personnaliser');
  await page.click('#sl-pk-list details.sl-cat summary >> nth=0');
  if (process.env.SHOTS) { await page.click('#sl-pk-list details.sl-cat summary >> nth=0'); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/pick.png' }); await page.click('#sl-pk-list details.sl-cat summary >> nth=0'); }
  await page.click('#sl-pk-list details.sl-cat:not(:has(em.pre)) summary >> nth=0');
  await page.click('#sl-pk-list details.sl-cat[open] .sl-alt button >> nth=0');
  // aperçu : rien ne change avant « Prendre cette séance »
  await page.waitForSelector('#sl-pv .sl-gm .sl-gs', { timeout: 10000 });
  assert.match(await page.textContent('#sl-pv .sl-imp'), /Ta semaine avec cette séance.*km/s, 'impact sur la semaine');
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/preview.png' }); }
  assert.equal(await page.evaluate((k) => state[k], k), before[k], 'aperçu sans changement');
  // comparer deux séances
  await page.click('#sl-pv button:has-text("Comparer")');
  await page.click('#sl-pk-list details.sl-cat[open] .sl-alt button >> nth=1');
  await page.waitForSelector('#sl-pv .sl-gm', { timeout: 10000 });
  await page.click('#sl-pv button:has-text("Comparer avec")');
  await page.waitForSelector('#sl-cmpo .sl-cmp table', { timeout: 10000 });
  assert.match(await page.textContent('#sl-cmpo'), /Allure de travail.*Ta semaine/s);
  assert.equal(await page.locator('#sl-cmpo button:has-text("Prendre celle-ci")').count(), 2);
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/compare.png' }); }
  await page.click('#sl-cmpo button:has-text("Fermer et vider")');
  await page.click('#sl-pk-list details.sl-cat[open] .sl-alt button >> nth=0');
  await page.waitForSelector('#sl-pv .sl-gm .sl-gs', { timeout: 10000 });
  // distance ajustée : seul le retour au calme bouge
  const kmOf = async () => parseFloat((await page.textContent('#sl-pv .sl-kmst b')).replace(',', '.'));
  const km0 = await kmOf();
  await page.click('#sl-pv .sl-kmst button[aria-label="Un km de plus"]'); await page.waitForTimeout(150);
  await page.click('#sl-pv .sl-kmst button[aria-label="Un km de plus"]'); await page.waitForTimeout(150);
  const km2 = await kmOf();
  assert.ok(Math.abs(km2 - (Math.floor(km0) + 2)) <= 0.3, km0 + ' → ' + km2);
  assert.match(await page.textContent('#sl-pv .sl-kmst'), /Retour au calme \d/);
  await page.click('#sl-pv button:has-text("Prendre cette séance")');
  await page.waitForSelector('#sl-ov', { timeout: 10000 });
  assert.equal(await page.locator('#sl-pv').count(), 0, 'aperçu fermé');
  assert.equal(await page.locator('#sl-pick').count(), 0, 'catalogue fermé');
  const kmT = await page.evaluate((k) => JSON.parse(state[k]).km, k);
  assert.ok(Math.abs(kmT - km2) <= 0.3, 'prise aux km choisis : ' + kmT + ' vs ' + km2);
  // de retour sur la fiche, avec « Annuler » ; la distance se règle dans « Ajuster »
  await page.waitForSelector('#sl-ov .sl-undo', { timeout: 10000 });
  assert.match(await page.textContent('#sl-ov .sl-undo'), /Séance changée.*Annuler/s);
  assert.equal(await page.locator('#sl-ov .sl-adj .sl-kmst').count(), 1, 'distance dans « Ajuster »');
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/km.png' }); }
  const after = await page.evaluate((k) => { const x = JSON.parse(state[k]); return { lib: x.lib && x.lib.id, type: x.type, kind: state._plan_reviews.slice(-1)[0].kind }; }, k);
  assert.ok(after.lib, 'séance de seuil prise'); assert.equal(after.type, 'tempo'); assert.equal(after.kind, 'lib');
  const others = await page.evaluate((k) => Object.keys(state).filter((x) => /^extra_w\d+_s\d+$/.test(x) && x !== k), k);
  for (const x of others) assert.equal(await page.evaluate((x) => state[x], x), before[x], 'les autres séances ne bougent pas : ' + x);
  // favori, recherche, filtre de durée, séance créée
  await page.evaluate((k) => openSessionPicker(k), k);
  await page.waitForSelector('#sl-pick details.sl-cat', { timeout: 10000 });
  await page.click('#sl-pk-list details.sl-cat .sl-fav >> nth=0');
  assert.equal(await page.evaluate(() => Object.keys(state._lib_fav || {}).length), 1, 'favori enregistré');
  await page.click('#sl-pk-tabs button:has-text("Mes séances")');
  assert.equal(await page.locator('#sl-pk-list details.sl-cat').count(), 1, 'favori dans « Mes séances »');
  await page.fill('#sl-pk-q', '30/30');
  assert.ok(await page.locator('#sl-pk-list details.sl-cat').count() >= 1, 'recherche « 30/30 »');
  await page.fill('#sl-pk-q', '');
  await page.click('#sl-pk-tabs button:has-text("Seuil")');
  const nAll = await page.locator('#sl-pk-list .sl-alt button').count();
  await page.click('#sl-pk-dur button:has-text("45 min")');
  assert.ok(await page.locator('#sl-pk-list .sl-alt button').count() < nAll, 'filtre de durée');
  await page.click('#sl-pk-tabs button:has-text("Mes séances")');
  await page.click('#sl-pk-list button:has-text("Créer ma séance")');
  await page.waitForSelector('#sl-new #sl-nw-pv b', { timeout: 5000 });
  await page.selectOption('#sl-nw-z', 'I'); await page.fill('#sl-nw-n', '6'); await page.fill('#sl-nw-v', '800'); await page.selectOption('#sl-nw-u', 'm');
  assert.match(await page.textContent('#sl-nw-pv'), /VMA 6 × 800 m/);
  if (process.env.SHOTS) { await page.waitForTimeout(200); await page.screenshot({ path: process.env.SHOTS + '/builder.png' }); }
  await page.click('#sl-new button:has-text("Enregistrer dans mes séances")');
  assert.equal(await page.evaluate(() => state._my_sess.length), 1);
  assert.ok(await page.locator('#sl-pk-list button:has-text("VMA 6 × 800 m")').count() === 1, 'séance créée dans « Mes séances »');
  await page.click('#sl-pk-list button:has-text("VMA 6 × 800 m")');
  await page.click('#sl-pv button:has-text("Prendre cette séance")');
  await page.waitForSelector('#sl-ov', { timeout: 10000 });
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).d.split('|')[0], k), 'VMA 6 × 800 m');
  // retour à la séance du plan depuis le catalogue
  await page.evaluate((k) => openSessionPicker(k), k);
  await page.click('#sl-pick button:has-text("Revenir à la séance")'); await page.waitForTimeout(400);
  assert.equal(await page.evaluate((k) => state[k], k).then((v) => JSON.parse(v).lib ? 'lib' : JSON.parse(v).type), 'lib', 'séance d\'avant (seuil de la bibliothèque) remise');
  await page.evaluate((k) => openSessionPicker(k), k);
  await page.click('#sl-pick button:has-text("Revenir à la séance du plan")'); await page.waitForTimeout(400);
  assert.equal(await page.evaluate((k) => state[k], k).then((v) => JSON.parse(v).type), 'ef');
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('séances de pro : deux versions par séance (classique ou pro) dans le détail et la liste, choix enregistré ; tout en pro ; détail, profil, bibliothèque', async () => {
  const o = await open('2026-10-29T09:00:00+01:00', savedDb), page = o.page;
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-plan-card .hp', { timeout: 10000 });
  assert.equal(await page.locator('#home-plan-card .hp-r.lib').count(), 0, 'plus d\'offre « version pro » sur la carte : la pro n\'est conseillée que séance par séance');
  // séance à faire de l'accueil : pastille « Classique · ⇄ Pro »
  assert.ok(await page.locator('#sc-home .sl-vchip').count() > 0, 'pastille de version sur les séances à faire');
  // deux versions dans le détail d'une séance classique : voir la version pro, la prendre
  const k0 = await page.evaluate(() => { const t = prTodayIso(); return prSessions(state).filter((s) => slChoosable(s, t) && (s.type === 'tempo' || s.type === 'frac')).sort((a, b) => a.date.localeCompare(b.date))[0].key; });
  await page.evaluate((k) => openSessionDetail(k), k0);
  // la version en une ligne ; la toucher = voir l'autre version en détail
  await page.waitForSelector('#sl-ov .sl-ver', { timeout: 10000 });
  assert.match(await page.textContent('#sl-ov .sl-ver'), /Version classique.*Voir la pro/s);
  // conseil : « Pro conseillée » ou « La classique suffit », avec sa raison
  assert.match(await page.evaluate(() => document.querySelector('#sl-ov .sl-adv').textContent), /Pro conseillée|La classique suffit/);
  await page.click('#sl-ov .sl-ver'); await page.waitForSelector('#sl-ov .sl-cv.pro.view', { timeout: 10000 });
  assert.equal(await page.locator('#sl-ov .sl-cv').count(), 2);
  assert.match(await page.evaluate(() => document.getElementById('sl-ov').textContent), /Prendre la version pro/);
  if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/lib-choice.png' }); }
  await page.click('#sl-ov .sl-acts button.pro'); await page.waitForTimeout(500);
  const p1 = await page.evaluate((k) => ({ lib: !!JSON.parse(state[k]).lib, cl: (JSON.parse(state[k]).lib || {}).cl, pick: slPicks(state)[k], kind: state._plan_reviews.slice(-1)[0].kind, db: JSON.parse(window.__DB.users.ADMINUID.state[k]).lib }), k0);
  assert.ok(p1.lib && p1.cl && p1.cl.t && p1.db, 'version pro prise, classique gardée, enregistrée'); assert.equal(p1.pick, 'pro'); assert.equal(p1.kind, 'pick');
  assert.match(await page.textContent('#sl-ov .sl-ver.pro'), /Version pro/);
  assert.match(await page.textContent('#sl-ov .sl-undo'), /Version pro/);
  // retour à la classique depuis la fiche
  await page.click('#sl-ov .sl-ver'); await page.waitForSelector('#sl-ov .sl-cv:not(.pro).view', { timeout: 10000 });
  await page.click('#sl-ov .sl-acts button.pri'); await page.waitForTimeout(500);
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).d.split('|')[0], k0), p1.cl.t, 'séance classique rétablie');
  await page.evaluate(() => document.getElementById('sl-ov').remove());
  // liste « Classique ou pro » : chaque séance avec ses deux versions
  await page.evaluate(() => openLibPreview());
  await page.waitForSelector('#sl-prev .sl-pk', { timeout: 10000 });
  const prev = await page.evaluate(() => document.getElementById('sl-prev').textContent);
  assert.match(prev, /Classique/); assert.match(prev, /Pro/); assert.match(prev, /Base|Développement|Spécifique|Affûtage/);
  assert.ok(await page.locator('#sl-prev .sl-pk-2 button.pro').count() >= 5);
  assert.match(prev, /pilote de nuit/);
  if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/lib-preview.png' }); }
  // « Non merci » sur une séance où la pro est conseillée : classique gardée, refus retenu
  const kAdv = await page.evaluate(() => { const A = prAnalyze().advice || {}; return Object.keys(A).find((k) => A[k].rec === 'pro' && A[k].cur === 'classic') || null; });
  if (kAdv) {
    await page.evaluate((k) => { document.getElementById('sl-prev').remove(); openSessionDetail(k); }, kAdv);
    await page.waitForSelector('#sl-ov .sl-adv.pro', { timeout: 10000 });
    if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/lib-advice.png' }); }
    await page.click('#sl-ov .sl-adv-b button:not(.pri)'); await page.waitForTimeout(400);
    const no = await page.evaluate((k) => ({ pick: slPicks(state)[k], ref: state._lib_refuse }), kAdv);
    assert.equal(no.pick, 'classic'); assert.ok(Object.values(no.ref || {}).some((n) => n >= 1));
    await page.evaluate(() => { document.getElementById('sl-ov').remove(); openLibPreview(); });
    await page.waitForSelector('#sl-prev .sl-pk', { timeout: 10000 });
  }
  const k1 = await page.evaluate(() => document.querySelectorAll('#sl-prev .sl-pk')[1].dataset.k);
  await page.click('#sl-prev .sl-pk >> nth=1 >> button.pro'); await page.waitForTimeout(500);
  assert.ok(await page.evaluate((k) => !!JSON.parse(state[k]).lib, k1), 'choisie pro depuis la liste');
  assert.equal(await page.locator('#sl-prev .sl-pk >> nth=1 >> button.pro.on').count(), 1);
  await page.click('#sl-prev .sl-acts button.pro'); await page.waitForTimeout(500);
  const on = await page.evaluate(() => ({ on: !!state._lib_on, n: prSessions(state).filter((s) => s.x && s.x.lib && !s.done).length, db: !!window.__DB.users.ADMINUID.state._lib_on }));
  assert.ok(on.on && on.db, 'adoptée et enregistrée'); assert.ok(on.n >= 5, on.n + ' séances de la bibliothèque');
  // détail de la prochaine séance clé
  const key = await page.evaluate(() => prSessions(state).filter((s) => s.x && s.x.lib && !s.done && (s.type === 'tempo' || s.type === 'frac')).sort((a, b) => a.date.localeCompare(b.date))[0].key);
  await page.evaluate((k) => openSessionDetail(k), key);
  await page.waitForSelector('#sl-ov .sl-gm .sl-gs', { timeout: 10000 });
  const det = await page.evaluate(() => document.getElementById('sl-ov').textContent);
  assert.match(det, /Échauffement/); assert.match(det, /étape par étape/); assert.match(det, /Réussie si/); assert.match(det, /\/km/); assert.doesNotMatch(det, /Gammes|Ligne droite/, 'ni gammes ni lignes droites dans l\'échauffement');
  if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/lib-detail.png' }); }
  // changer de séance pour une autre du même effet recherché (annulable)
  const alt = await page.locator('#sl-ov .sl-alt button').count();
  if (alt) { await page.click('#sl-ov .sl-alt button >> nth=0'); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => state._plan_reviews.slice(-1)[0].kind), 'lib'); }
  await page.evaluate(() => document.getElementById('sl-ov').remove());
  // séance faite : prévu vs fait bloc par bloc
  const kd = await page.evaluate(() => {
    for (const s of prSessions(state).filter((x) => (x.type === 'tempo' || x.type === 'frac') && !x.done && !/^Test/.test(x.title))) {
      state[s.key + '_done'] = true; state[s.key + '_perf'] = JSON.stringify({ date: s.date, blocsAllure: ["4'00", "4'00", "4'00"] });
      const C = slCheck(prSessions(state).find((x) => x.key === s.key), state);                  // cibles de la séance (pro ou classique)
      if (!C) { delete state[s.key + '_done']; delete state[s.key + '_perf']; continue; }
      const R = C.rows; state[s.key + '_perf'] = JSON.stringify({ date: s.date, blocsAllure: [prPace(R[0].lo + 1), prPace(R[1].lo + 2), prPace(R[2].hi + 12)] }); return s.key;
    } return null; });
  assert.ok(kd, 'une séance de qualité contrôlable');
  await page.evaluate((k) => openSessionDetail(k), kd);
  await page.waitForSelector('#sl-ov .sl-ck', { timeout: 10000 });
  const ck = await page.evaluate(() => document.querySelector('#sl-ov .sl-ck').textContent);
  assert.match(ck, /Presque|À revoir/); assert.match(ck, /\+12 s/); assert.equal(await page.locator('#sl-ov .sl-ckt tr').count(), 4, 'en-tête + 3 blocs');
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/lib-check.png' }); }
  // blocs corrigeables depuis la fiche (valeurs de la montre plus justes que les tours Strava)
  await page.click('#sl-ov .sl-ckx button');
  await page.waitForSelector('#pedit-blocs #val-blocs-container', { timeout: 10000 });
  assert.ok(await page.evaluate(() => (document.getElementById('val-bloc-0') || {}).value), 'blocs préremplis');
  await page.evaluate(() => { if (typeof prBlocMode === 'function') prBlocMode('p'); });
  await page.fill('#val-bloc-2', ''); await page.type('#val-bloc-2', '420');
  await page.evaluate(() => document.querySelector('[onclick^="_savePerfExtra"]').click());
  const bl = await page.evaluate((k) => JSON.parse(state[k + '_perf']).blocsAllure, kd);
  assert.match(String(bl[2]), /^4.20$/, 'bloc 3 corrigé : ' + JSON.stringify(bl)); assert.equal(bl.length, 3);
  // séance faite déjà validée : la fiche montre « Face à tes séances » (même allure, FC plus basse = progrès)
  const kf = await page.evaluate(() => {
    const T = prTodayIso(), E = prSessions(state).filter((x) => x.type === 'ef' && !x.done).slice(0, 4);
    if (E.length < 4) return null;
    [[63, 147], [42, 147], [28, 148], [0, 139]].forEach((d, i) => { const k = E[i].key; state[k + '_done'] = true; state[k + '_km'] = '8';
      state[k + '_perf'] = JSON.stringify({ date: prAddDays(T, -d[0]), dur: '45:20', pace: "5'40", hr: d[1] }); });
    if (typeof prHistoryChanged === 'function') prHistoryChanged(); return E[3].key; });
  assert.ok(kf, '4 footings à valider');
  await page.evaluate((k) => openSessionDetail(k), kf);
  await page.waitForSelector('#sl-ov .sl-cmp-slot .cmp-box', { timeout: 10000 });
  const cmp = await page.textContent('#sl-ov .cmp-box');
  assert.match(cmp, /Face à tes séances/); assert.match(cmp, /Tu progresses/); assert.match(cmp, /→ 139 bpm \(−\d+\)/, 'la séance de la prépa en cours (même clé dans une prépa archivée)');
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/cmp-fiche.png' }); }
  await page.evaluate(() => document.getElementById('sl-ov').remove());
  // profil et bibliothèque
  await page.evaluate(() => openRunnerProfile()); await page.waitForSelector('#sl-prof .ros-body', { timeout: 10000 });
  assert.match(await page.evaluate(() => document.getElementById('sl-prof').textContent), /Tes forces et tes points faibles/);
  await page.evaluate(() => { document.getElementById('sl-prof').remove(); openLibCatalog(); }); await page.waitForSelector('#sl-cat .sl-cat', { timeout: 10000 });
  assert.ok(await page.locator('#sl-cat details.sl-cat').count() >= 45);
  // MAJ le plan : l'offre a disparu, les séances de la bibliothèque ne reçoivent plus d'allures « classiques »
  await page.evaluate(() => document.getElementById('sl-cat').remove());
  await openReview(page);
  assert.equal(await page.locator('#pr-lib').count(), 0);
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('mise à jour du plan : analyse, application, historique, annulation', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await openReview(page);
  const n = await page.evaluate(() => _prReview.items.length);
  assert.ok(n > 0, 'des propositions');
  // écran clair : où tu en es (une carte), puis les changements semaine par semaine, une ligne chacun ; le détail est dans « Comprendre ton plan »
  const order = await page.evaluate(() => [...document.querySelectorAll('#pr-content > *')].filter((e) => e.offsetParent).map((e) => e.className.split(' ')[0]));
  assert.equal(order[0], 'pr-sum', 'où tu en es d\'abord : ' + order.join(','));
  assert.equal(order[1], 'pr-top', 'puis les changements : ' + order.join(','));
  assert.ok(order.slice(2).filter((c) => c !== 'pr-goal')[0] === 'pr-tabs', 'onglets de semaines : ' + order.join(','));
  assert.ok(order.includes('pr-panel'));
  assert.equal(await page.locator('#pr-content .pr-panel:not([hidden])').count(), 1, 'une semaine à la fois');
  // fil des jours : séances qui ne bougent pas en gris, changements en avant ; chaque onglet s'ouvre
  for (const t of ['now', 'next', 'later']) { await page.click(`#pr-content .pr-tabs button[onclick="_prTab('${t}')"]`); assert.equal(await page.evaluate(() => document.querySelector('#pr-content .pr-panel:not([hidden])').dataset.tab), t); }
  assert.ok(await page.locator('#pr-content .pr-dc.chg').count() >= 1);
  if (process.env.SHOTS) { await page.click(`#pr-content .pr-tabs button[onclick="_prTab('now')"]`); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/maj-now.png', fullPage: false }); await page.click(`#pr-content .pr-tabs button[onclick="_prTab('later')"]`); }
  assert.ok(await page.locator('#pr-content .pr-sum .pr-key').count() <= 4, '4 repères au plus');
  assert.ok(await page.locator('#pr-content .pr-sum .pr-alerts p').count() <= 2, '2 alertes au plus');
  assert.equal(await page.locator('#pr-content details.pr-more').count(), 0, 'aucun détail dans la mise à jour : tout est dans « Comprendre ton plan »');
  assert.equal(await page.locator('#pr-content .pr-evo-b').count(), 1);
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/maj-new.png' }); }
  assert.equal(await page.locator('#pr-content .pr-hl').count(), n, 'chaque changement dit en une phrase');
  assert.equal(await page.locator('#pr-content .pr-chg').count(), n);
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('#pr-content .pr-why-t')].every((e) => e.textContent.length <= 72)), 'raisons courtes');
  if (process.env.SHOT_PR) { await page.setViewportSize({ width: 390, height: 2000 }); await page.waitForTimeout(300); await page.locator('#plan-review .modal-box').screenshot({ path: process.env.SHOT_PR }); }
  const before = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(state).filter((k) => /^extra_w\d+_s\d+$/.test(k)).map((k) => [k, state[k]]))));
  await page.click('#pr-apply'); await page.waitForTimeout(800);
  const hist = await page.evaluate(() => state._plan_reviews.slice(-1)[0]);
  assert.equal(hist.changes.length, hist.n);
  const changed = await page.evaluate((b) => { const o = JSON.parse(b); return Object.keys(o).filter((k) => o[k] !== state[k]).length; }, before);
  assert.ok(changed > 0);
  await page.evaluate(() => prUndoReview(state._plan_reviews.length - 1)); await page.waitForTimeout(500);
  const left = await page.evaluate((b) => { const o = JSON.parse(b); return Object.keys(o).filter((k) => JSON.parse(o[k]).d !== JSON.parse(state[k]).d || +JSON.parse(o[k]).km !== +JSON.parse(state[k]).km).length; }, before);
  assert.equal(left, 0, 'annulation complète');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('avis du Coach (simulé) : fusion, application, avis réaffiché tant qu\'il n\'est pas appliqué', async () => {
  let calls = 0;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { functions: async (r) => {
    if (!/planReview/.test(r.request().url())) return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    calls++;
    const b = JSON.parse(r.request().postData()), s = [].concat(...b.plan.map((w) => w.sessions)).find((x) => !x.done && x.type === 'ef' && x.date >= b.today);
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, assessment: 'Avis test.', changes: [{ ref: s.ref, km: s.km + 1, reason: 'test' }], rejected: [] }) });
  } });
  await openReview(page);
  assert.equal(await page.locator('#pr-coach-btn').count(), 0, 'plus de bouton « Avis du Coach » : il relit seul le week-end');
  await page.evaluate(() => askCoachPlanReview()); await page.waitForFunction(() => _prReview && _prReview.coach === 'Avis test.', null, { timeout: 10000 });
  await page.evaluate(() => closePlanReview());
  await openReview(page);
  assert.equal(await page.evaluate(() => _prReview.coach), 'Avis test.', 'avis réaffiché');
  assert.ok(await page.evaluate(() => _prReview.items.some((x) => x.src === 'coach')));
  await page.evaluate(() => { _prReview.items.forEach((x) => { x.on = x.src === 'coach'; }); });
  await page.click('#pr-apply'); await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => state._coach_review.applied), true);
  assert.equal(calls, 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('relecture du Coach le week-end, toute seule : pas d\'accord → carte « Ton plan » ; une seule fois par week-end', async () => {
  let calls = 0;
  const fn = async (r) => {
    if (!/planReview/.test(r.request().url())) return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    calls++;
    const b = JSON.parse(r.request().postData()), s = [].concat(...b.plan.map((w) => w.sessions)).find((x) => !x.done && x.type === 'ef' && x.date >= b.today);
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, assessment: 'Mardi est trop chargé après ton foot. Le reste est bon.', changes: [{ ref: s.ref, km: s.km + 2, reason: 'test' }], rejected: [] }) });
  };
  let o = await open('2026-11-07T15:00:00+01:00', savedDb, { functions: fn }), page = o.page;   // samedi
  await page.waitForFunction(() => state._coach_review && state._coach_review.auto, null, { timeout: 15000 });
  const C = await page.evaluate(() => ({ agree: state._coach_review.agree, n: state._coach_review.diff, week: state._coach_auto_week }));
  assert.equal(C.agree, false); assert.equal(C.n, 1); assert.equal(C.week, '2026-11-09');
  await page.evaluate(() => { showScreen('home'); planCardRender(); });
  await page.waitForSelector('#home-plan-card .hp-r.coach', { timeout: 8000 });
  assert.match(await page.evaluate(() => document.querySelector('#home-plan-card .hp-r.coach').textContent), /Le Coach propose autre chose/);
  await page.click('#home-plan-card .hp-r.coach');
  await page.waitForFunction(() => typeof _prReview !== 'undefined' && _prReview && document.querySelector('#pr-content .pr-lead'), null, { timeout: 15000 });
  assert.ok(await page.evaluate(() => _prReview.items.some((x) => x.src === 'coach')), 'ses changements prêts dans MAJ le plan');
  assert.match(await page.evaluate(() => document.getElementById('pr-content').textContent), /Relu par le Coach aujourd'hui · 1 changement à lui/);
  assert.equal(await page.locator('#pr-coach-btn').count(), 0);
  assert.deepEqual(o.errors, []);
  const db1 = await db(page);
  await o.ctx.close();
  assert.equal(calls, 1);
  // relancement le dimanche : pas de 2e relecture ce week-end
  o = await open('2026-11-08T10:00:00+01:00', db1, { functions: fn });
  await o.page.waitForTimeout(2500);
  assert.equal(calls, 1, 'une seule relecture par week-end');
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('imprévu : séance clé déplacée, annulable', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await page.evaluate(async () => { showScreen('plan'); await openImprevu(); _pdImpSet('from', '2026-11-17'); _pdImpSet('to', '2026-11-17'); });
  const ch = await page.evaluate(() => _pdImp.changes.map((c) => c.field));
  assert.ok(ch.length >= 1 && ch.every((f) => f === 'date' || f === 'skip'));
  const before = await page.evaluate(() => JSON.stringify(_pdImp.changes.map((c) => [c.key, state[c.key], state[c.key + '_skip'] || null])));
  await page.evaluate(() => applyImprevu()); await page.waitForTimeout(400);
  await page.evaluate(() => prUndoReview(state._plan_reviews.length - 1)); await page.waitForTimeout(400);
  const left = await page.evaluate((b) => JSON.parse(b).filter(([k, v, sk]) => JSON.parse(state[k]).sched_date !== JSON.parse(v).sched_date || (state[k + '_skip'] || null) !== sk).length, before);
  assert.equal(left, 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('validation : effort ressenti et douleur enregistrés, effacés à la revalidation', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  const save = async (rpe, pain) => {
    await page.evaluate(() => { document.querySelectorAll('#modal-container .modal-overlay').forEach((x) => x.remove()); showScreen('home'); openValidationModalExtra(2, 0); });
    await page.waitForTimeout(300);
    await page.evaluate(([r, p]) => { avManualOpen(); if (r) prRpePick(r); prPainPick(p); }, [rpe, pain]);   // toucher la valeur déjà choisie la désélectionne
    await page.evaluate(() => saveValidationExtra(2, 0)); await page.waitForTimeout(1200);
    return page.evaluate(() => JSON.parse(state.extra_w2_s0_perf));
  };
  let perf = await save(7, 2);
  assert.equal(perf.rpe, 7); assert.equal(perf.pain.level, 2); assert.ok(perf.validatedAt);
  assert.equal(await page.evaluate(() => { document.querySelectorAll('#modal-container .modal-overlay').forEach((x) => x.remove()); openValidationModalExtra(2, 0); return document.getElementById('pd-rpe').dataset.rpe; }), '7', 'effort précédent repris à la revalidation');
  perf = await save(7, 0);
  assert.ok(!perf.rpe && !perf.pain, 'effort désélectionné et douleur « Aucune » : plus enregistrés');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('journal dicté, signaux du corps, chaussure du jour, carte de la semaine, « Et si… »', async () => {
  const { ctx, page, errors } = await open('2026-11-01T15:00:00+01:00', savedDb);
  // journal : le texte remplit l'effort et la douleur, enregistrés avec la note
  await page.evaluate(() => { showScreen('home'); openValidationModalExtra(1, 0); });
  await page.waitForSelector('#jv-text', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('.jv-fold').forEach((d) => { d.open = true; }));
  await page.waitForSelector('#jv-text');
  assert.equal(await page.$('.jv-go'), null, 'plus de bouton : rempli tout seul');
  await page.fill('#jv-text', 'Dur sur la fin, mollet un peu tendu'); await page.waitForTimeout(1000);
  assert.deepEqual(await page.evaluate(() => { const b = document.getElementById('pd-rpe').dataset; return [b.rpe, b.pain, b.zone]; }), ['7', '1', 'Mollet']);
  assert.match(await page.textContent('#jv-out'), /effort 7\/10 · douleur légère \(mollet\) — rempli ci-dessous/);
  // effort corrigé à la main : la suite du texte ne l'écrase plus
  await page.evaluate(() => prRpePick(6));
  await page.fill('#jv-text', 'Très dur sur la fin, mollet un peu tendu'); await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(() => document.getElementById('pd-rpe').dataset.rpe), '6');
  assert.match(await page.textContent('#jv-out'), /choix fait à la main est gardé \(effort\)/);
  await page.evaluate(() => prRpePick(7));
  await page.evaluate(() => saveValidationExtra(1, 0)); await page.waitForTimeout(1200);
  const perf = await page.evaluate(() => JSON.parse(state.extra_w1_s0_perf));
  assert.equal(perf.journal, 'Très dur sur la fin, mollet un peu tendu'); assert.equal(perf.rpe, 7); assert.equal(perf.pain.zone, 'Mollet'); assert.ok(perf.note);
  // Statistiques : carte « Signaux du corps » (zones FC, foulée)
  await page.evaluate(() => { document.querySelectorAll('#modal-container .modal-overlay').forEach((x) => x.remove()); showScreen('stats'); });
  await page.waitForTimeout(600);
  assert.ok(await page.evaluate(() => /Signaux du corps/.test(document.getElementById('bs-stats-card').textContent) && /EF ≤ 148/.test(document.getElementById('bs-stats-card').textContent)));
  // niveau du moment : la carte ouvre le graphique détaillé (périodes, détail d'une date, temps équivalents)
  await page.click('.bs-hero'); await page.waitForSelector('#bs-lc .lc-svg');
  for (const r of ['3 mois', 'Tout', '6 mois']) { await page.click('#bs-lc .lc-seg >> text=' + r); await page.waitForSelector('#bs-lc #lc-detail .lc-card'); }
  assert.match(await page.textContent('#bs-lc #lc-detail'), /Temps équivalents à ce niveau.*10 km/s);
  await page.evaluate(() => document.getElementById('bs-lc').remove());
  // accueil du dimanche : bouton « ta semaine en image » → aperçu PNG
  await page.evaluate(() => { showScreen('home'); renderHome(); });
  await page.waitForSelector('#home-share-btn', { state: 'visible' });
  assert.equal(await page.locator('#home-form-card .ws-home').count(), 0, 'plus de bandeau dans la forme du jour');
  assert.match(await page.textContent('#home-share-btn'), /^📸\s*Partager$/);
  await page.click('#home-share-btn'); await page.waitForSelector('#ws-share .ws-img');
  assert.ok(await page.evaluate(() => document.querySelector('#ws-share .ws-img').src.startsWith('data:image/png') && document.querySelector('#ws-share .ws-img').naturalWidth === 1080 && document.querySelector('#ws-share .ws-img').naturalHeight === 1920));
  if (process.env.SHOT_WS) fs.writeFileSync(process.env.SHOT_WS, Buffer.from((await page.evaluate(() => document.querySelector('#ws-share .ws-img').src)).split(',')[1], 'base64'));
  // Télécharger (ordinateur) : un vrai fichier semaine-N.png
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ws-share .ws-b:has-text("Télécharger")')]);
  assert.match(dl.suggestedFilename(), /^semaine-\d+\.png$/);
  await page.evaluate(() => document.getElementById('ws-share').remove());
  assert.equal(await page.evaluate(() => planBrand()), 'Plan 10 km', 'signature de l\'image : la course préparée');
  // dans la fenêtre : la semaine EN COURS d'abord, ‹ › vers les semaines passées et à venir, retour à la semaine en cours
  await page.click('#home-share-btn'); await page.waitForSelector('#ws-share .ws-nav');
  assert.equal(await page.textContent('#ws-share .ws-lbl b'), 'Semaine 1');
  assert.match(await page.textContent('#ws-share .ws-lbl span'), /^en cours · /);
  assert.equal(await page.isDisabled('#ws-share .ws-arr[data-d="-1"]'), true, '1re semaine : pas de précédente');
  assert.equal(await page.isVisible('#ws-share .ws-today'), false);
  const srcCur = await page.getAttribute('#ws-share .ws-img', 'src');
  await page.click('#ws-share .ws-arr[data-d="1"]');
  assert.equal(await page.textContent('#ws-share .ws-lbl b'), 'Semaine 2');
  assert.match(await page.textContent('#ws-share .ws-lbl span'), /^à venir · /);
  assert.notEqual(await page.getAttribute('#ws-share .ws-img', 'src'), srcCur);
  assert.match(await page.getAttribute('#ws-share .ws-img', 'alt'), /Semaine 2 à venir : [\d.]+ km prévus/);
  assert.equal(await page.isVisible('#ws-share .ws-today'), true);
  if (process.env.SHOT_WS) await page.locator('#ws-share .modal-box').screenshot({ path: process.env.SHOT_WS.replace(/\.png$/, '-modal.png') });
  if (process.env.SHOT_WS) fs.writeFileSync(process.env.SHOT_WS.replace(/\.png$/, '-plan.png'), Buffer.from((await page.evaluate(() => document.querySelector('#ws-share .ws-img').src)).split(',')[1], 'base64'));
  await page.click('#ws-share .ws-today');
  assert.equal(await page.textContent('#ws-share .ws-lbl b'), 'Semaine 1');
  assert.equal(await page.getAttribute('#ws-share .ws-img', 'src'), srcCur);
  await page.evaluate(() => document.getElementById('ws-share').remove());
  // Partager (téléphone) : la feuille de partage reçoit le fichier PNG directement depuis le toucher (exigé par iOS)
  await page.evaluate(() => { window.__shared = null; navigator.canShare = (d) => !!(d && d.files && d.files.length); navigator.share = (d) => { window.__shared = { sync: true, type: d.files[0].type, size: d.files[0].size, name: d.files[0].name }; return Promise.resolve(); }; });
  await page.click('#home-share-btn'); await page.waitForSelector('#ws-share .ws-b.main');
  assert.equal(await page.textContent('#ws-share .ws-b.main'), 'Partager');
  await page.click('#ws-share .ws-b.main');
  const sh = await page.evaluate(() => window.__shared);
  assert.ok(sh && sh.type === 'image/png' && sh.size > 10000 && /^semaine-\d+\.png$/.test(sh.name), JSON.stringify(sh));
  await page.evaluate(() => document.getElementById('ws-share').remove());
  // chaussure du jour : conseil affiché sans erreur, « Prendre » change la paire de la séance
  const shoe = await page.evaluate(() => { const st = Object.keys(state).filter((k) => /^extra_w\d+_s\d+$/.test(k)).map((k) => [k, JSON.parse(state[k])]).find(([, x]) => x.type === 'ef' && x.sched_date >= '2026-11-02');
    if (!st) return null; const A = shoeDayAdvice(st[1], st[1].sched_date); return A && A.name; });
  if (shoe) assert.ok(await page.evaluate((n) => getShoes().some((s) => s.name === n && !s.retired), shoe), 'paire conseillée active');
  // « Et si… » depuis la trajectoire de la mise à jour du plan
  await openReview(page);
  const hasTj = await page.evaluate(() => !!(_prReview.a.trajectory && _prReview.a.trajectory.race));
  if (hasTj) {
    await page.click('#pr-content .pr-evo-b'); await page.waitForSelector('#pe-ov #pr-more-tj', { timeout: 8000 });
    await page.click('#pe-ov #pr-more-tj > summary'); await page.click('#pe-ov .pr-whatif-b'); await page.waitForSelector('#wi-res .wi-big');
    const t0 = await page.textContent('#wi-res .wi-big');
    await page.click('#pr-whatif .wi-seg[data-k="skipWeeks"] button:nth-child(3)'); await page.waitForTimeout(200);
    assert.notEqual(await page.textContent('#wi-res .wi-big'), t0, 'scénario « 2 semaines sautées » recalculé');
    assert.ok(await page.evaluate(() => /Après l'arrêt/.test(document.getElementById('wi-res').textContent)));
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('validation express (?action=validate) : la dernière sortie Strava ouvre la bonne séance, déjà remplie', async () => {
  const act = { activityId: 42, date: '2026-10-29', nom: 'Morning Run', distanceKm: 7.1, duree: '40:12', allure: '5:40', fcMoyenne: 141 };
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb, { query: '?action=validate', functions: async (r) => {
    const u = r.request().url();
    if (/stravaFetchDetail/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, detail: { splits: [{ km: 1, distanceKm: 1, allure: '5:41', fc: 138 }] } }) });
    if (/stravaFetch/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, activities: [act] }) });
    return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  } });
  await page.waitForSelector('#val-km', { timeout: 15000 }); await page.waitForTimeout(800);
  const v = await page.evaluate(() => ({ km: document.getElementById('val-km').value, date: document.getElementById('val-date').value, hr: document.getElementById('val-hr').value }));
  assert.equal(v.km, '7.1'); assert.equal(v.date, '2026-10-29'); assert.equal(v.hr, '141');
  assert.equal(await page.evaluate(() => location.search), '', 'lien retiré de l\'adresse');
  // Compte › Validation express : mode d'emploi du raccourci
  await page.evaluate(() => { document.querySelectorAll('#modal-container .modal-overlay').forEach((x) => x.remove()); openQuickValidateHelp(); });
  assert.match(await page.textContent('#qv-help'), /Raccourcis.*Ouvrir les URL/s);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('démarrage allégé : carte, comparaison des prépas et simulateur chargés à la demande', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  const loaded = () => page.evaluate(() => [...document.querySelectorAll('script[src*="/src/lazy-"]')].map((s) => s.src.replace(/.*lazy-(\w+)-.*/, '$1')).sort());
  assert.deepEqual(await loaded(), [], 'rien de chargé au démarrage');
  assert.ok(await page.evaluate(() => window.LAZY_BUNDLES && typeof _wiPick === 'undefined' && typeof PROG_COLORS === 'undefined' && typeof RaceNav === 'undefined'));
  assert.ok(await page.evaluate(() => typeof nrOptions === 'undefined' && typeof pcRender === 'undefined' && typeof seasonRender === 'undefined' && typeof rgParse === 'undefined'), 'prochaine course, « Mon plan », saison et renfo guidé pas chargés au démarrage');
  // Mes prépas › Comparer mes prépas
  await page.evaluate(() => openProgress()); await page.waitForSelector('#prog-panel');
  await page.evaluate(() => document.getElementById('prog-panel').remove());
  // carte « Organisation course » (Leaflet bloqué dans les tests : l'écran s'ouvre quand même)
  await page.evaluate(() => { if (typeof openRaceOrgSheet === 'function' && document.getElementById('race-org-panel')) openRaceOrgSheet(); else initRaceOrgMap(); });
  await page.waitForFunction(() => typeof RaceNav !== 'undefined', null, { timeout: 10000 });
  assert.deepEqual(await loaded(), ['course', 'progress']);
  // un 2e appel ne recharge rien
  await page.evaluate(() => openProgress()); await page.waitForSelector('#prog-panel');
  assert.equal((await loaded()).length, 2);
  assert.deepEqual(errors.filter((e) => !/Leaflet|L is not defined|leaflet/i.test(e)), []);
  await ctx.close();
});

test('plan de course et prépa à venir', async () => {
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await page.evaluate(() => openRacePlan()); await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({ n: _pdRace.splits.length, last: _pdRace.splits[_pdRace.splits.length - 1].cum, target: _pdRace.target }));
  assert.equal(r.n, 10); assert.ok(Math.abs(r.last - r.target) < 1);
  await page.evaluate(() => document.getElementById('pd-race').remove());
  await page.evaluate(async () => { await openPrepsPanel(); }); await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('[data-prep-open="#next"]').click()); await page.waitForTimeout(1500);
  await openReview(page);
  assert.ok(await page.evaluate(() => _prReview.items.length > 0), 'propositions sur la prépa à venir');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('pilote automatique : ajustements de la nuit expliqués sur l\'accueil, annulables en un geste, réglage', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  // la nuit : même moteur que la fonction serveur autopilotNightly
  await page.evaluate(async () => { await prPrefetch(); });
  const r = await page.evaluate(() => { const r = apRun(prTodayIso()); state._autopilot_last = r; save(); showScreen('home'); renderHome(); return JSON.parse(JSON.stringify(r)); });
  assert.ok(r && r.applied && r.changes.length, JSON.stringify(r));
  const c = r.changes[0];
  const before = await page.evaluate((k) => state[k], c.key);
  await page.waitForSelector('#home-form-card .ap-card .ap-undo');
  assert.match(await page.textContent('#home-form-card .ap-card'), /Ajusté cette nuit/);
  await page.click('#home-form-card .ap-card .ap-undo');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ L: state._autopilot_last, h: state._plan_reviews.slice(-1)[0] }));
  assert.ok(after.L.undone && after.h.undone, 'annulé et marqué');
  assert.notEqual(await page.evaluate((k) => state[k], c.key), before, 'séance rétablie');
  assert.match(await page.textContent('#home-form-card .ap-card'), /plan d'origine est rétabli/);
  await page.evaluate(() => { showScreen('compte'); openAutopilotSettings(); });
  await page.click('#ap-set .ap-opt:nth-of-type(2)');
  assert.equal(JSON.parse(await db(page)).users.ADMINUID.state._autopilot, 'suggest');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Statistiques en onglets (Forme / Entraînement / Historique), chaussures dans Compte, gels dans le plan de course', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await page.evaluate(() => showScreen('stats')); await page.waitForTimeout(700);
  const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }, sel);
  assert.ok(await vis('#fm-card') && !(await vis('#chart-km')) && !(await vis('#perf-rows')), 'Forme par défaut');
  await page.click('#st-tabs button[data-st="train"]');
  assert.ok(await vis('#chart-km') && await vis('#bs-stats-card') && !(await vis('#fm-card')));
  await page.click('#st-tabs button[data-st="hist"]');
  assert.ok(await vis('#perf-rows'));
  // une seule liste : ligne compacte par séance, détail au toucher
  assert.ok(await vis('#perf-rows .ph-row'), 'mois le plus récent ouvert');
  const row = page.locator('#perf-rows .ph-row').first();
  await row.click();
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('[id^="prd_"]')].some((e) => e.style.display === 'block')), 'détail ouvert');
  assert.equal(await page.evaluate(() => !!document.getElementById('stats-sessions-section') || !!document.getElementById('stats-gels-section') || !!document.getElementById('shoes-bars')), false);
  // onglet mémorisé
  await page.evaluate(() => { showScreen('home'); showScreen('stats'); }); await page.waitForTimeout(300);
  assert.ok(await vis('#perf-rows'), 'dernier onglet rouvert');
  // chaussures : Compte › Mes chaussures
  await page.evaluate(() => { showScreen('compte'); openShoesPanel(); }); await page.waitForTimeout(300);
  assert.match(await page.textContent('#shoes-panel'), /Ajouter une paire/);
  await page.evaluate(() => closeShoesPanel());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('enregistrement ciblé : une écriture du serveur n\'est pas écrasée ; hors ligne, rien n\'est perdu (rejoué au lancement suivant)', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  // la nuit, le serveur écrit une clé que l'app ouverte ne connaît pas encore
  await page.evaluate(() => { window.__DB.users.ADMINUID.state._autopilot_last = { date: 'serveur' }; state.extra_note_test = 'app'; save(); });
  await page.waitForTimeout(200);
  let S = JSON.parse(await db(page)).users.ADMINUID.state;
  assert.equal(S._autopilot_last.date, 'serveur', 'écriture du serveur conservée');
  assert.equal(S.extra_note_test, 'app');
  // sans réseau : modification gardée sur le téléphone, pas encore dans la base
  await page.evaluate(() => { window.__HOLD = true; state.extra_offline_test = 'hors-ligne'; delete state.extra_note_test; save(); });
  await page.waitForTimeout(200);
  S = JSON.parse(await db(page)).users.ADMINUID.state;
  assert.equal(S.extra_offline_test, undefined); assert.equal(S.extra_note_test, 'app');
  const pending = await page.evaluate(() => localStorage.getItem('pm_pending_ADMINUID'));
  assert.ok(pending && /hors-ligne/.test(pending), 'en attente sur le téléphone');
  const dbNow = await db(page);
  await ctx.close();   // app fermée avant le retour du réseau
  // lancement suivant : écritures en attente rejouées
  const b = await open('2026-10-29T10:00:00+01:00', dbNow, { init: (p) => localStorage.setItem('pm_pending_ADMINUID', p), initArg: pending });
  await b.page.waitForTimeout(300);
  S = JSON.parse(await db(b.page)).users.ADMINUID.state;
  assert.equal(S.extra_offline_test, 'hors-ligne', 'rejouée'); assert.equal(S.extra_note_test, undefined, 'suppression rejouée');
  assert.equal(S._autopilot_last.date, 'serveur');
  assert.equal(await b.page.evaluate(() => localStorage.getItem('pm_pending_ADMINUID')), null, 'plus rien en attente');
  assert.deepEqual(errors.concat(b.errors), []);
  await b.ctx.close();
});

test('démarrage sans réseau : l\'app s\'ouvre sur la copie du téléphone, bandeau « Hors connexion »', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const st = JSON.stringify(JSON.parse(savedDb).users.ADMINUID.state);
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { init: (s) => { localStorage.setItem('pm_state_ADMINUID', s); localStorage.setItem('pm_role_ADMINUID', 'admin'); window.__NO_NET = true; Object.defineProperty(navigator, 'onLine', { get: () => false }); }, initArg: st });
  assert.ok(await page.evaluate(() => !!state.plan_start_date && !!document.getElementById('sync-banner')));
  assert.match(await page.textContent('#sync-banner'), /Hors connexion/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('analyse de course : après la validation, carte sur l\'accueil, écran détaillé, leçon dans la recette et le plan de course', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-11-23T09:00:00+01:00', savedDb);
  const r = await page.evaluate(() => {
    const race = prSessions(state).filter((s) => s.type === 'race').pop(); if(!race) return 'pas de course';
    const mmss = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const pac = [238, 240, 246, 250, 252, 255, 268, 270, 272, 266];
    state[race.key + '_done'] = true; state[race.key + '_km'] = 10;
    state[race.key + '_perf'] = JSON.stringify({ date: race.date, official: '42:37', strava: { splits: pac.map((p, i) => ({ km: i + 1, distanceKm: 1, allure: mmss(p), fc: 160 + i * 3 })) } });
    state._race_result = { time: '42:37', date: race.date, dist: '10 km' };
    const A = raStore(); showScreen('home'); renderHome();
    return A ? A.verdict.t + '|' + A.startAdvice : 'null';
  });
  assert.match(r, /\|slower$/, r);
  await page.waitForSelector('#home-form-card .ra-home');
  await page.click('#home-form-card .ra-home');
  await page.waitForSelector('#ra-modal .ra-svg');
  assert.match(await page.textContent('#ra-modal'), /Départ trop rapide/);
  assert.equal(JSON.parse(await db(page)).users.ADMINUID.state._race_analysis.time, '42:37', 'enregistrée');
  await page.evaluate(() => { document.getElementById('ra-modal').remove(); state._recette = prepRecette([], state._race_analysis); });
  assert.equal(await page.evaluate(() => state._recette.pacing.start), 1.02);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('prochaine course : options, conseil, création de la prépa à venir (remplace celle déjà prévue après confirmation)', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-30T09:00:00+01:00', savedDb);
  await page.evaluate(async () => { showScreen('compte'); await openPrepsPanel(); });
  await page.waitForTimeout(400);
  await page.click('text=Choisir ma prochaine course');
  await page.waitForSelector('#nr-modal .nr-card.on .nr-form');
  assert.equal(await page.locator('#nr-modal .nr-card').count(), 4);
  assert.match(await page.textContent('#nr-modal .nr-card.on'), /Conseillé/);
  const best = await page.evaluate(() => _nr.sel);
  await page.fill('#nr-name', 'Ma course test');
  assert.ok(await page.locator('#nr-modal .nr-tg button').count() === 2, 'temps visés réaliste / ambitieux');
  await page.click('#nr-modal .nr-tg button:nth-child(2)');
  const hadNext = await page.evaluate(() => !!_nr.O.next);
  await page.click('#nr-modal .nr-go');
  if (hadNext) { await page.waitForSelector('#confirm-modal-overlay'); await page.click('#confirm-modal-overlay button:has-text("Remplacer")'); }
  await page.waitForFunction(() => !document.getElementById('nr-modal'), null, { timeout: 5000 });
  const N = JSON.parse(await db(page)).users.ADMINUID.prep_next;
  assert.equal(N.meta.title, 'Ma course test'); assert.equal(N.meta.dist, best);
  assert.ok(N.meta.target && N.meta.weeks >= 6 && Object.keys(N.state).some((k) => /^extra_w1_s0$/.test(k)));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('analyse du Coach après validation : ton ressenti et l\'écart à la consigne lui sont envoyés', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  let body = null;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { functions: (r) => {
    if (/analyzeSession/.test(r.request().url())) body = JSON.parse(r.request().postData() || '{}');
    return r.fulfill({ contentType: 'application/json', body: '{"success":true,"analysis":"[FEU:🟢]\\n⭐ ÉVALUATION\\n●●●●●●●●○○ **8/10**","reply":"ok","text":"ok"}' });
  } });
  await page.evaluate(() => { showScreen('home'); openValidationModalExtra(2, 0); });
  await page.waitForTimeout(300);
  const det = await page.evaluate(() => JSON.parse(state.extra_w2_s0).d);
  await page.click('#avf-man');   // champs cachés tant que rien n'est importé : « Remplir à la main »
  await page.fill('#val-km', '8'); await page.fill('#val-pace', '4:53'); await page.fill('#val-hr', '157');
  await page.waitForSelector('#jv-text', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('.jv-fold').forEach((d) => { d.open = true; }));
  await page.fill('#jv-text', 'Super séance, après le premier km je me sentais bien alors j\'ai accéléré, très content');
  await page.evaluate(() => { prRpePick(6); saveValidationExtra(2, 0); });
  await page.waitForFunction(() => true); await page.waitForTimeout(2500);
  assert.ok(body, 'analyse demandée');
  const S = body.sessionData;
  assert.match(S.ressenti_athlete.ce_que_l_athlete_a_dit, /je me sentais bien/);
  assert.equal(S.ressenti_athlete.effort_ressenti_sur_10, 6); assert.equal(S.ressenti_athlete.douleur, 'aucune');
  if (/\d['’:]\d{2}/.test(det.split('|').slice(1).join('|'))) assert.equal(S.ecart_consigne.sens, 'plus rapide que prévu');
  // en-tête du Coach : objectif de la prépa en cours (plus « avant le marathon » ni l'allure du marathon Seine-Eure)
  const hdr = await page.evaluate(() => { const r = []; for (let m = 0; m < 60; m += 15) { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else { super(); this.setMinutes(m); } } static now() { return D.now(); } }; updateCoachHeader(); r.push(document.getElementById('coach-header-status').textContent); window.Date = D; } return r; });
  assert.ok(!hdr.some((t) => /avant le marathon/.test(t)), hdr.join(' | '));
  assert.ok(hdr.some((t) => /Objectif : \d/.test(t)), hdr.join(' | '));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach › « Mon plan » : je parle de ma semaine, le Coach propose, j\'applique puis j\'annule', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  let target = null, body = null;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { functions: (r) => {
    if (/planChat/.test(r.request().url())) {
      body = JSON.parse(r.request().postData() || '{}');
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, reply: 'Belle semaine ! Je te propose de passer **' + target.title + '** de ' + target.km + ' à ' + (target.km + 2) + ' km.', changes: [{ ref: target.key, km: target.km + 2, reason: 'Semaine bien encaissée' }], auto: [] }) });
    }
    return r.fulfill({ contentType: 'application/json', body: '{"success":true,"reply":"ok","text":"ok"}' });
  } });
  target = await page.evaluate(() => { const s = prSessions(state).filter((x) => !x.done && x.type !== 'race' && x.date > prTodayIso()).shift(); return { key: s.key, title: s.title, km: s.kmPlan }; });
  await page.evaluate(() => showScreen('coach')); await page.waitForTimeout(300);
  await page.click('#coach-mode button[data-m="plan"]');
  await page.waitForSelector('#pc-panel .pc-sum');
  assert.ok(await page.evaluate(() => document.getElementById('coach-messages').style.display === 'none' && document.getElementById('coach-chat-foot').style.display === 'none'), 'discussion libre masquée');
  await page.fill('#pc-input', 'Cette semaine ça s\'est bien passé, j\'aurais bien vu un peu plus de volume la semaine prochaine, qu\'en penses-tu ?');
  await page.click('#pc-send');
  await page.waitForSelector('#pc-messages .pc-card.pending .pc-go');
  assert.match(body.message, /un peu plus de volume/); assert.ok(Array.isArray(body.plan) && body.plan.length && body.race, 'tout le plan et les données envoyés');
  assert.match(await page.textContent('#pc-messages .pc-card'), new RegExp('km : ' + target.km + ' km → ' + (target.km + 2) + ' km'));
  await page.click('#pc-messages .pc-go');
  await page.waitForSelector('#pc-messages .pc-card.applied');
  let S = await page.evaluate((k) => ({ km: JSON.parse(state[k]).km, h: state._plan_reviews.slice(-1)[0] }), target.key);
  assert.equal(S.km, target.km + 2); assert.equal(S.h.kind, 'chat'); assert.ok(S.h.coach);
  assert.equal(JSON.parse(JSON.parse(await db(page)).users.ADMINUID.state[target.key]).km, target.km + 2, 'enregistré');
  await page.click('#pc-messages .pc-done button');
  await page.waitForSelector('#pc-messages .pc-card.undone');
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).km, target.key), target.km, 'annulé');
  // mode mémorisé ; « En parler avec le Coach » depuis MAJ le plan ouvre ce fil
  await page.evaluate(() => { showScreen('home'); showScreen('coach'); }); await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => document.getElementById('pc-panel').style.display !== 'none'));
  assert.equal(await page.evaluate(() => state._plan_chat.msgs.length >= 4), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Coach › « Mon plan » : plusieurs changements sur la même séance (consigne, km, type) appliqués ensemble', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  let T = null;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { functions: (r) => {
    if (/planChat/.test(r.request().url())) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, reply: 'On allège.', auto: [], changes: [
      { ref: T[0].key, detail: 'Footing EF tranquille, sans accélérations', km: Math.max(3, T[0].km - 3), reason: 'fatigue' },
      { ref: T[1].key, detail: 'Footing EF à la place du fractionné', km: Math.max(3, T[1].km - 2), type: T[1].type === 'ef' ? 'tempo' : 'ef', reason: 'fatigue' },
      { ref: T[2].key, detail: 'Sortie longue en EF', km: T[2].km + 2, reason: 'volume' }] }) });
    return r.fulfill({ contentType: 'application/json', body: '{"success":true,"reply":"ok","text":"ok"}' });
  } });
  T = await page.evaluate(() => prSessions(state).filter((x) => !x.done && x.type !== 'race' && x.date > prTodayIso()).slice(0, 3).map((s) => ({ key: s.key, km: s.kmPlan, type: s.type, d: s.detail })));
  await page.evaluate(() => showScreen('coach')); await page.waitForTimeout(300);
  await page.click('#coach-mode button[data-m="plan"]');
  await page.waitForSelector('#pc-panel .pc-sum');
  await page.fill('#pc-input', 'Je suis fatigué, on allège ?');
  await page.click('#pc-send');
  await page.waitForSelector('#pc-messages .pc-card.pending .pc-go');
  const n = await page.evaluate(() => state._plan_chat.msgs.slice(-1)[0].ch.length);
  assert.ok(n >= 6, 'changements proposés : ' + n);
  await page.click('#pc-messages .pc-go');
  await page.waitForSelector('#pc-messages .pc-card.applied', { timeout: 3000 });
  const S = await page.evaluate((T) => T.map((t) => JSON.parse(state[t.key])), T);
  assert.equal(S[0].km, Math.max(3, T[0].km - 3)); assert.match(S[0].d, /sans accélérations/);
  assert.equal(S[1].km, Math.max(3, T[1].km - 2)); assert.equal(S[1].type, T[1].type === 'ef' ? 'tempo' : 'ef'); assert.match(S[1].d, /à la place du fractionné/);
  assert.equal(S[2].km, T[2].km + 2); assert.match(S[2].d, /Sortie longue en EF/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Compte › Calendrier : adresse + abonnement iPhone, contenu comparé au plan (identique, puis séance manquante signalée)', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  let drop = false, ev = [];
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { functions: async (r) => {
    const u = r.request().url();
    if (/calendarToken/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ url: 'https://us-central1-prepa-marathon.cloudfunctions.net/calendar?token=abc' }) });
    if (/\/calendar\?debug=1/.test(u)) {
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ count: ev.length, events: drop ? ev.slice(1) : ev, dups: [] }) });
    }
    return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  } });
  ev = await page.evaluate(() => prSessions(state).filter((s) => s.type !== 'rest' && !s.skip && s.date).map((s) => ({ key: s.key, date: s.date, time: s.x.sched_time || '09:00', title: s.title })));
  assert.ok(ev.length > 3);
  await page.evaluate(() => showCalendarUrl());
  await page.waitForSelector('#cal-check :text("Identique à ton plan")', { timeout: 8000 });
  assert.equal(await page.getAttribute('#cal-link a', 'href'), 'webcal://us-central1-prepa-marathon.cloudfunctions.net/calendar?token=abc');
  assert.match(await page.textContent('#cal-check'), /À venir dans le calendrier/);
  drop = true;
  await page.evaluate(() => showCalendarUrl());
  await page.waitForSelector('#cal-check :text("Écarts avec ton plan")', { timeout: 8000 });
  assert.match(await page.textContent('#cal-check'), /Manquante : /);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Plan : séance faite un autre jour que prévu → jour réel affiché et rangée à ce jour', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-29T20:00:00+01:00', savedDb);
  const r = await page.evaluate(() => {
    const s = prSessions(state).filter((x) => !x.done && x.type !== 'race' && x.type !== 'rest' && x.w === CW)[0];
    const x = JSON.parse(state[s.key]);
    x.sched_day = 5; x.sched_date = '2026-10-30'; x.sched_time = '12:00';   // prévue vendredi
    state[s.key] = JSON.stringify(x); state[s.key + '_done'] = true; state[s.key + '_km'] = 6;
    state[s.key + '_perf'] = JSON.stringify({ date: '2026-10-29', dur: '34:00', pace: "5'40" });     // faite jeudi
    save(); openWeeks.add(CW); rendered.plan = false; showScreen('plan'); renderPlan();
    const el = [...document.querySelectorAll('#plan-list *')].filter((e) => e.children.length === 0 && /34:00/.test(e.textContent))[0];
    let card = el; for (let i = 0; i < 8 && card && !/12:00/.test(card.textContent); i++) card = card.parentElement;
    return { txt: card ? card.textContent.replace(/\s+/g, ' ') : '', day: _sessDayOf(s.w, s.ei, x) };
  });
  assert.equal(r.day, 4, 'rangée au jeudi');
  assert.match(r.txt, /Jeu 12:00/); assert.doesNotMatch(r.txt, /Ven 12:00/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('forme du jour à l\'ouverture : chargement pendant la synchro WHOOP, jamais la valeur de la veille', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const D = JSON.parse(savedDb), st = D.users.ADMINUID.state;
  st.whoop_token = { access_token: 'x' };
  st.whoop_data = { updatedAt: '2026-10-28T20:00:00Z', recoveries: [{ date: '2026-10-29', score: 30, rhr: 60, hrv: 40 }], sleeps: [{ date: '2026-10-29', performance_pct: 50, duration_hours: '5h30' }] };
  let release = null; const gate = new Promise((r) => { release = r; });
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', JSON.stringify(D), { functions: async (r) => {
    if (/whoopSync/.test(r.request().url())) { await gate; return r.fulfill({ contentType: 'application/json', body: '{"success":true}' }); }
    return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  } });
  await page.evaluate(() => { showScreen('home'); renderHome(); });
  let txt = await page.textContent('#home-form-card');
  assert.match(txt, /Mise à jour de ta nuit WHOOP…/); assert.doesNotMatch(txt, /récup\s*30 %/i, 'pas de valeur périmée');
  // la synchro a ramené la nuit : nouvelle valeur affichée
  await page.evaluate(() => { window.__DB.users.ADMINUID.state.whoop_data = { updatedAt: new Date().toISOString(), recoveries: [{ date: '2026-10-29', score: 82, rhr: 49, hrv: 70 }], sleeps: [{ date: '2026-10-29', performance_pct: 90, duration_hours: '7h50' }] }; });
  release();
  await page.waitForFunction(() => /récup\s*82 %/i.test(document.getElementById('home-form-card').textContent), null, { timeout: 5000 });
  txt = await page.textContent('#home-form-card');
  assert.doesNotMatch(txt, /Mise à jour/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Piste de nuit · ouverture : forme du jour jamais dessinée avant la fin du démarrage, chargement au même gabarit que la carte finale', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), st = D.users.ADMINUID.state;
  st.whoop_token = { access_token: 'x' };
  st.whoop_data = { updatedAt: '2026-10-28T20:00:00Z', recoveries: [{ date: '2026-10-29', score: 70, rhr: 50, hrv: 60 }], sleeps: [{ date: '2026-10-29', performance_pct: 80, duration_hours: '7h30' }] };
  let release = null; const gate = new Promise((r) => { release = r; });
  const { ctx, page, errors } = await open('2026-10-29T10:00:00+01:00', JSON.stringify(D), {
    functions: async (r) => { if (/whoopSync/.test(r.request().url())) await gate; return r.fulfill({ contentType: 'application/json', body: '{"success":true}' }); },
    init: () => {
      try { localStorage.setItem('pm_theme', 'piste'); } catch (e) {}
      window.__FORM = [];
      const hook = () => { if (typeof prRenderHomeCard !== 'function') return setTimeout(hook, 2); const o = prRenderHomeCard; window.prRenderHomeCard = function () { window.__FORM.push(typeof firebaseReady !== 'undefined' && firebaseReady); return o.apply(this, arguments); }; };
      document.addEventListener('DOMContentLoaded', hook);
    } });
  assert.deepEqual((await page.evaluate(() => window.__FORM)).filter((x) => !x), [], 'aucun rendu de la forme du jour avant la fin du démarrage (valeur d\'hier)');
  // accueil apaisé : la forme du jour est une ligne de « Aujourd'hui » (#ph-fr) ; la grande carte est retirée
  const box = () => page.evaluate(() => { const f = document.querySelector('#ph-fr .ph-fr'), c = document.querySelector('#home-form-card .pd-form'); return { cls: f.className, h: Math.round(f.getBoundingClientRect().height), txt: f.textContent, card: c ? getComputedStyle(c).display : 'none' }; });
  const L = await box();
  assert.match(L.cls, /load/); assert.match(L.txt, /Mise à jour de ta nuit/); assert.equal(L.card, 'none');
  release();
  await page.waitForFunction(() => document.querySelector('#ph-fr .ph-fr') && !document.querySelector('#ph-fr .ph-fr.load'), null, { timeout: 8000 });
  const F = await box();
  assert.match(F.cls, /ok|mid|low/); assert.match(F.txt, /forme|Récupération/i); assert.equal(F.card, 'none');
  assert.ok(Math.abs(F.h - L.h) <= 4, 'même hauteur : ' + L.h + ' → ' + F.h);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('ouverture : tout l\'historique est chargé avant le 1er affichage (forme du jour, série justes d\'emblée)', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { init: () => {
    const t = setInterval(() => { try { if (typeof firebaseReady !== 'undefined' && firebaseReady) { window.__atReady = { pre: !!window._prPrefetchDone }; clearInterval(t); } } catch (e) {} }, 2);
  } });
  const r = await page.evaluate(() => ({ at: window.__atReady, old: prAllDone().filter((s) => !s.cur).length, form: document.getElementById('home-form-card').textContent, streak: prStreak() }));
  assert.ok(r.at && r.at.pre, 'historique chargé avant que l\'app soit prête');
  assert.ok(r.old > 0, 'séances des prépas précédentes dans les analyses');
  await page.evaluate(async () => { await prPrefetch(); renderHome(); });
  assert.equal(await page.evaluate(() => document.getElementById('home-form-card').textContent), r.form, 'aucune valeur provisoire : identique après rechargement de l\'historique');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('forme du jour sécurisée : synchro WHOOP en échec ou nuit absente → message clair et « Réessayer », jamais les chiffres de la veille', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const D = JSON.parse(savedDb), st = D.users.ADMINUID.state;
  st.whoop_token = { access_token: 'x' }; st['_wakeup_2026-10-29'] = true;            // « Je suis réveillé » ce matin
  st.whoop_data = { updatedAt: '2026-10-28T20:00:00Z', recoveries: [{ date: '2026-10-28', score: 30, rhr: 60, hrv: 40 }], sleeps: [{ date: '2026-10-28', performance_pct: 50, duration_hours: '5h30' }] };
  let mode = 'fail';
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', JSON.stringify(D), { functions: (r) => {
    if (/whoopSync/.test(r.request().url())) {
      if (mode === 'fail') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false,"error":"WHOOP indisponible"}' });
      if (mode === 'auth') return r.fulfill({ contentType: 'application/json', body: '{"needsAuth":true}' });
      return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    }
    return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  } });
  const card = () => page.textContent('#home-form-card');
  await page.waitForFunction(() => /Échec de la récupération WHOOP/.test(document.getElementById('home-form-card').textContent), null, { timeout: 5000 });
  let t = await card();
  assert.doesNotMatch(t, /récup\s*30 %|sommeil\s*50 %|\b3[0-9]\b.*Récupération insuffisante/i, 'aucun chiffre de la veille');
  assert.ok(await page.locator('#home-form-card button:has-text("Réessayer")').count());
  // WHOOP déconnecté
  mode = 'auth'; await page.click('#home-form-card button:has-text("Réessayer")');
  await page.waitForFunction(() => /WHOOP déconnecté/.test(document.getElementById('home-form-card').textContent), null, { timeout: 5000 });
  // synchro réussie mais la nuit n'est pas encore calculée par WHOOP
  mode = 'ok'; await page.evaluate(() => whoopRetry());
  await page.waitForFunction(() => /Nuit pas encore disponible/.test(document.getElementById('home-form-card').textContent), null, { timeout: 5000 });
  assert.doesNotMatch(await card(), /récup\s*30 %/i);
  // la nuit arrive : vraie valeur du jour
  await page.evaluate(() => { window.__DB.users.ADMINUID.state.whoop_data = { updatedAt: new Date().toISOString(), recoveries: [{ date: '2026-10-29', score: 82, rhr: 49, hrv: 70 }], sleeps: [{ date: '2026-10-29', performance_pct: 90, duration_hours: '7h50' }] }; whoopRetry(); });
  await page.waitForFunction(() => /récup\s*82 %/i.test(document.getElementById('home-form-card').textContent), null, { timeout: 5000 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('alcool : étape plein écran du réveil (même fond), puis l\'accueil avec la forme du jour ; 3 dernières nuits ; réinitialiser ce matin', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const D = JSON.parse(savedDb), st = D.users.ADMINUID.state;
  const rec = [], sl = [];
  for (let i = 0; i < 20; i++) { const d = new Date('2026-10-29T12:00:00Z'); d.setUTCDate(d.getUTCDate() - i); const k = d.toISOString().slice(0, 10); rec.push({ date: k, score: i === 0 ? 41 : 70, rhr: i === 0 ? 57 : 50, hrv: i === 0 ? 52 : 68 }); sl.push({ date: k, performance_pct: i === 0 ? 66 : 86 }); }
  st.whoop_data = { updatedAt: new Date('2026-10-29T08:00:00Z').toISOString(), recoveries: rec, sleeps: sl };
  delete st.whoop_token;
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', JSON.stringify(D), { keepWakeup: true });
  // « Je suis réveillé » (accueil) → écran plein, étape alcool sur le fond du réveil (rien de l'accueil visible)
  await page.evaluate(() => { showScreen('home'); wakeupStart(); });
  await page.waitForSelector('#wakeup-banner .alc-fs .alc-fs-none');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('wakeup-banner')).position), 'fixed');
  assert.equal(await page.evaluate(() => !!document.getElementById('alc-modal')), false, 'pas de fenêtre par-dessus l\'accueil');
  // l'accueil se rafraîchit pendant l'étape (fin de synchro WHOOP…) : l'écran reste, la question aussi
  await page.evaluate(() => { renderHome(); checkWakeupBanner(); renderHome(); });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.getElementById('wakeup-banner').style.display), 'flex');
  assert.ok(await page.locator('#wakeup-banner .alc-fs-none').isVisible(), 'question toujours là');
  await page.click('#wakeup-banner .alc-n:nth-child(6)');
  await page.click('#wakeup-banner .alc-ty:nth-child(1)'); await page.click('#wakeup-banner .alc-ty:nth-child(2)');
  assert.match(await page.textContent('#alc-go'), /Enregistrer 6\/10 · bière, vin/);
  await page.click('#alc-go');
  await page.waitForFunction(() => /Réveil enregistré/.test(document.getElementById('wakeup-banner').textContent));
  await page.waitForFunction(() => document.getElementById('wakeup-banner').style.display === 'none', null, { timeout: 6000 });
  let S = JSON.parse(await db(page)).users.ADMINUID.state;
  assert.deepEqual(S._alcohol['2026-10-29'].t, ['beer', 'wine']); assert.equal(S._alcohol['2026-10-29'].l, 6); assert.ok(S['_wakeup_2026-10-29']);
  const line = await page.textContent('#home-form-card');
  // pastille compacte dans la carte « Forme du jour » : niveau, points perdus, forme sans alcool — pas de grande carte à part
  const chip = await page.textContent('#home-form-card .pd-form .alc-chip');
  assert.match(chip, /6\/10 hier soir 🍺🍷/); assert.doesNotMatch(chip, /avant-hier/); assert.match(chip, /−\d+ pts · ~\d+ sans alcool/);
  assert.equal(await page.locator('#home-form-card .alc-split').count(), 0);
  assert.ok(await page.locator('#home-form-card .g-alc').count(), 'arc « sans alcool » sur la jauge');
  await page.evaluate(() => { alcSave('2026-10-26', 0); alcSave('2026-10-27', 8); });
  // Statistiques › Forme
  await page.evaluate(() => { showScreen('stats'); statsTab('forme'); }); await page.waitForTimeout(500);
  assert.match(await page.textContent('#alc-stats-card'), /Alcool et récupération/);
  // Préférences › Réinitialiser ce matin : réveil, alcool d'hier soir et brief effacés ; « Je suis réveillé » revient
  await page.evaluate(() => { window._wakeReload = () => {}; });
  await page.evaluate(async () => { await wakeResetMorning(); });
  S = JSON.parse(await db(page)).users.ADMINUID.state;
  assert.equal(S['_wakeup_2026-10-29'], undefined); assert.equal(S._alcohol['2026-10-29'], undefined); assert.equal(S._alcohol['2026-10-27'].l, 8, 'les autres nuits gardées');
  assert.equal(await page.evaluate(() => localStorage.getItem('pm_force_wakeup')), '1');
  await page.evaluate(() => { showScreen('home'); checkWakeupBanner(); });
  assert.equal(await page.evaluate(() => document.getElementById('wakeup-banner').style.display), 'flex');
  assert.match(await page.textContent('#wakeup-banner'), /Je suis réveillé|réveill/i, 'écran d\'origine « Je suis réveillé »');
  // bannière forcée : un rafraîchissement de l'accueil ne la ferme pas ; « Je suis réveillé » → question alcool qui reste
  await page.evaluate(() => { renderHome(); checkWakeupBanner(); });
  assert.equal(await page.evaluate(() => document.getElementById('wakeup-banner').style.display), 'flex');
  await page.evaluate(() => { onWakeupFromBanner(); });   // sans attendre : le parcours attend un clic
  await page.waitForSelector('#wakeup-banner .alc-fs-none');
  await page.evaluate(() => { renderHome(); renderHome(); }); await page.waitForTimeout(400);
  assert.ok(await page.locator('#wakeup-banner .alc-fs-none').isVisible(), 'la question ne disparaît pas toute seule');
  await page.click('#wakeup-banner .alc-fs-none');
  await page.waitForFunction(() => document.getElementById('wakeup-banner').style.display === 'none', null, { timeout: 6000 });
  assert.deepEqual(errors, []);
  await ctx.close();
  // ouverture : réveil déclaré, alcool pas encore renseigné → même écran plein
  const D2 = JSON.parse(savedDb); D2.users.ADMINUID.state['_wakeup_2026-10-29'] = true;
  const b2 = await open('2026-10-29T09:30:00+01:00', JSON.stringify(D2), { keepWakeup: true });
  await b2.page.waitForSelector('#wakeup-banner .alc-fs .alc-fs-none', { timeout: 8000 });
  await b2.page.click('#wakeup-banner .alc-later');
  await b2.page.waitForFunction(() => document.getElementById('wakeup-banner').style.display === 'none');
  // la question reste posée dans « Ma journée » (une seule fois sur l'accueil, plus dans la carte Forme)
  assert.match(await b2.page.textContent('#home-day-card'), /Alcool hier soir \?/);
  assert.doesNotMatch(await b2.page.textContent('#home-form-card'), /Alcool hier soir \?/);
  assert.deepEqual(b2.errors, []);
  await b2.ctx.close();
});

test('alcool : une nuit passée non renseignée se complète depuis l\'historique', async () => {
  assert.ok(savedDb, 'dépend du test précédent');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { keepWakeup: true });
  await page.evaluate(() => openAlcoholInsights());
  await page.waitForSelector('#alc-ins .alc-row');
  const rows = page.locator('#alc-ins .alc-row.ev:not(.hd)');
  assert.equal(await rows.count() >= 7, true);
  // chaque ligne porte la date de la SOIRÉE (la veille du réveil), pas celle du matin
  assert.match(await rows.nth(0).textContent(), /^mer 28 oct/);
  assert.match(await rows.nth(2).textContent(), /^lun 26 oct/);
  // détail sans paragraphes : pas de texte long
  const longest = await page.evaluate(() => Math.max(...[...document.querySelectorAll('#alc-ins p, #alc-ins td, #alc-ins small')].map((e) => e.textContent.trim().length)));
  assert.ok(longest <= 70, 'texte le plus long : ' + longest);
  await rows.nth(2).click();                                              // réveil d'avant-hier (soirée du 26)
  await page.waitForSelector('#alc-modal');
  assert.match(await page.textContent('#alc-modal'), /Nuit passée/);
  await page.click('#alc-modal .alc-n:nth-child(8)'); await page.click('#alc-go');
  assert.equal(await page.evaluate(() => state._alcohol['2026-10-27'].l), 8);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Statistiques › Forme : « Aujourd\'hui » en tête (forme du jour, à retenir, 4 mesures), alcool sur une ligne', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  const N = [['10-31', 3, 35, 57, 63, 67], ['10-30', 8, 26, 52, 65, 57], ['10-29', 0, 56, 74, 52, 82], ['10-28', 7, 38, 65, 57, 74], ['10-27', null, 48, 72, 50, 83], ['10-26', null, 60, 79, 48, 82], ['10-25', 8, 21, 55, 63, 65],
    ['10-24', null, 77, 88, 53, 80], ['10-23', null, 88, 91, 49, 83], ['10-22', null, 90, 91, 49, 82], ['10-21', null, 77, 88, 55, 82], ['10-20', null, 74, 83, 45, 76], ['10-19', null, 56, 81, 51, 77], ['10-18', null, 90, 89, 49, 77]];
  S.whoop_data = { recoveries: N.map((n) => ({ date: '2026-' + n[0], score: n[2], hrv: n[3], rhr: n[4] })), sleeps: N.map((n) => ({ date: '2026-' + n[0], performance_pct: n[5], duration_hours: '7h02' })) };
  S._alcohol = {}; N.forEach((n) => { if (n[1] != null) S._alcohol['2026-' + n[0]] = { l: n[1], t: n[1] ? ['beer', 'wine'] : [] }; });
  N.forEach((n) => { S['fc_repos_2026-' + n[0]] = String(n[4]); });
  S['_wakeup_2026-10-31'] = true;
  const { ctx, page, errors } = await open('2026-10-31T19:00:00+01:00', JSON.stringify(D));
  await page.evaluate(() => { showScreen('stats'); statsTab('forme'); });
  await page.waitForSelector('#st-today .st-td-h');
  const order = await page.evaluate(() => [...document.querySelectorAll('#sc-stats .st-pane[data-st="forme"] > div')].filter((e) => e.innerHTML.trim()).map((e) => e.id));
  assert.equal(order[0], 'st-today', 'Aujourd\'hui en premier : ' + order.join(', '));
  const t = await page.textContent('#st-today');
  assert.match(t, /Forme du jour/); assert.match(t, /sans alcool/); assert.match(t, /dus à l'alcool/);
  assert.equal(await page.locator('#st-today .st-td-t > *').count(), 4);
  assert.ok(await page.locator('#st-today .st-td-m > *').count() <= 4, '4 messages au plus');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('whoop-synthetic-score')).display), 'none', 'ancien score WHOOP masqué');
  assert.match(await page.textContent('#alc-stats-card .alc-line'), /Alcool et récupération/);
  // ta nuit : toujours visible (Statistiques et accueil), détail au toucher
  const ready = await page.evaluate(() => bsBedtimeStatus().ready);
  assert.match(await page.textContent('#st-today .bs-sleep'), ready ? /Ce soir : couche-toi vers \d+h\d{2}/ : /heure de coucher à venir/);
  await page.evaluate(() => showScreen('home'));
  // accueil : pastille compacte dans l'en-tête ; série et badges sous les séances
  await page.waitForSelector('#home-sleep-btn', { state: 'visible' });
  assert.match(await page.textContent('#home-sleep-btn'), ready ? /🌙\s*\d+h\d{2}/ : /🌙\s*à venir/);
  assert.equal(await page.locator('#home-form-card .bs-sleep').count(), 0, 'plus de grande ligne sur l\'accueil');
  assert.equal(await page.locator('#home-form-extra .pd-strip').count(), 1);
  assert.equal(await page.locator('#home-form-card .pd-strip').count(), 0);
  // plan de course : seulement dans la semaine de la course (J-6 au jour J)
  const dRace = await page.evaluate(() => { const R = prepRace(); return R && R.date ? prDays(prTodayIso(), R.date) : null; });
  assert.equal(await page.locator('#home-form-card .pd-raceb').count(), dRace != null && dRace >= 0 && dRace <= 6 ? 1 : 0, 'J-' + dRace);
  await page.click('#home-sleep-btn');
  await page.waitForSelector('#bs-sleep-m .bs-sl-big');
  assert.match(await page.textContent('#bs-sleep-m'), ready ? /Coucher.*Sommeil.*Réveil/s : /Heure de coucher à venir/);
  if (process.env.SHOT) await page.locator('#bs-sleep-m .modal-box').screenshot({ path: process.env.SHOT + '-sleep.png' });
  const need0 = await page.evaluate(() => bsSleepNeed().min);
  await page.locator('#bs-sleep-m .bs-sl-set').first().locator('button').last().click();
  assert.equal(await page.evaluate(() => state._sleep_target_h), Math.round((need0 + 15) / 60 * 100) / 100, 'besoin réglable (+15 min), passe en manuel');
  assert.equal(await page.evaluate(() => bsSleepNeed().src), 'manual');
  await page.click('#bs-sleep-m .bs-sl-auto');
  assert.equal(await page.evaluate(() => bsSleepNeed().min), need0, 'retour en auto');
  await page.evaluate(() => { document.getElementById('bs-sleep-m').remove(); showScreen('stats'); });
  if (process.env.SHOT) { await page.setViewportSize({ width: 390, height: 1800 }); await page.locator('.st-pane[data-st="forme"]').screenshot({ path: process.env.SHOT }); }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('accueil compact : objectif sur une ligne, en-tête sans débordement, prochaine séance, séance faite repliée, forme en 4 valeurs', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  const N = [['11-03', 2, 58, 66, 54, 79], ['11-02', 0, 70, 75, 50, 85], ['11-01', 0, 62, 70, 52, 82], ['10-31', 3, 35, 57, 63, 67], ['10-30', 8, 26, 52, 65, 57], ['10-29', 0, 56, 74, 52, 82], ['10-28', 7, 38, 65, 57, 74]];
  S.whoop_data = { recoveries: N.map((n) => ({ date: '2026-' + n[0], score: n[2], hrv: n[3], rhr: n[4] })), sleeps: N.map((n) => ({ date: '2026-' + n[0], performance_pct: n[5], duration_hours: '7h02' })) };
  S._alcohol = {}; N.forEach((n) => { S._alcohol['2026-' + n[0]] = { l: n[1], t: [] }; });
  N.forEach((n) => { S['fc_repos_2026-' + n[0]] = String(n[4]); });
  S['_wakeup_2026-11-03'] = true;
  S.extra_w2_s0_done = true; S.extra_w2_s0_km = '8.1'; S.extra_w2_s0_perf = JSON.stringify({ pace: "5'43", dur: "46'20", date: '2026-11-03' });
  const { ctx, page, errors } = await open('2026-11-03T15:00:00+01:00', JSON.stringify(D));
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-day-card .mj');
  // objectif sur une ligne avec J-x ; date de course plus répétée à droite
  assert.match(await page.textContent('#home-goal-label'), /^🎯 10 km · .*22 nov\. · J-19$/);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('home-race-date')).display), 'none');
  // rien ne dépasse du bord droit de l'écran
  const over = await page.evaluate(() => [...document.querySelectorAll('#home-header-main-row *, #home-progression-block *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.id || e.className || e.tagName));
  assert.deepEqual(over, []);
  // « Partager ma semaine » : dans l'en-tête, sous la météo, visible tous les jours (ici un mardi)
  assert.equal(await page.locator('#home-share-btn').isVisible(), true);
  // une seule barre de progression, plus de doublon « séances de la semaine »
  assert.equal(await page.locator('#home-progression-block #h-week-row').isVisible(), false);
  // « Ma journée » : la séance faite repliée (✓) et la prochaine (jeudi), pas de carte « Prochaine séance » en double
  assert.match(await page.textContent('#home-day-card .mj-done'), /Footing EF.*8,1 km/s);
  assert.match(await page.textContent('#home-day-card'), /Jeu 5 6h30 · Footing EF.*9 km/s);
  assert.equal((await page.innerHTML('#home-next-card')).trim(), '');
  // séance faite : une ligne compacte, sa fiche au toucher (chiffres, ressenti, Corriger, Partager)
  const row = page.locator('#home-sessions .hs-row').first();
  assert.match(await row.textContent(), /✓\s*Footing EF · 8,1 km · 5'43\/km/);
  assert.equal(await page.locator('#hs-2-0').isVisible(), false);
  await row.click();
  await page.waitForSelector('#sl-ov .sl-rpe', { timeout: 10000 });
  assert.match(await page.textContent('#sl-ov .sl-tiles'), /8,1.*5'43/s);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/fiche-faite.png' });
  await page.evaluate(() => document.getElementById('sl-ov').remove());
  // forme du jour : 4 mini-valeurs colorées
  assert.equal(await page.locator('#home-form-card .pd-mini > span').count(), 4);
  assert.match(await page.textContent('#home-form-card .pd-mini'), /Récup\s*58 %.*Sommeil\s*79 %.*FC repos\s*54.*VFC\s*66 ms/s);
  // séance à faire : 3 lignes (jour + titre, consigne, km), Éditer en icône
  const card = page.locator('#hs-2-1');
  assert.match(await card.locator('.hs-h').textContent(), /^Jeu 06:30\s*Footing EF$/);
  assert.match(await card.locator('.hs-km').textContent(), /9 km/);
  assert.equal(await card.locator('.hs-ed').count(), 1);
  assert.match(await page.textContent('#week-total-km'), /^8,1 \/ \d+ km$/);
  // semaine sur une ligne
  assert.equal(await page.textContent('#home-week-label'), 'Semaine 2');
  assert.match(await page.textContent('#home-week-dates'), /^· 2 – 8 nov\.$/);
  if (process.env.SHOT_HOME) await page.evaluate(() => { const s = document.getElementById('home-weather-strip'); s.style.display = 'flex'; document.getElementById('home-weather-icon').textContent = '🌙'; document.getElementById('home-weather-temp').textContent = '12°'; });
  if (process.env.SHOT_HOME) { await page.setViewportSize({ width: 390, height: 2200 }); await page.locator('#sc-home').screenshot({ path: process.env.SHOT_HOME }); }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('validation automatique : pastille « ressenti ? » sur l\'accueil, ressenti enregistré, réglage dans Compte', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  S.extra_w2_s0_done = true; S.extra_w2_s0_km = 8.1;
  S.extra_w2_s0_perf = JSON.stringify({ date: '2026-11-03', pace: '5:43', dur: '46:20', hr: 141, strava_id: '9001', auto: { at: '2026-11-03T13:00:00Z', src: ['strava', 'whoop', 'meteo'] },
    whoop: { workout_strain: 9.4 }, meteo: { temperature: 12.4, date: '2026-11-03', heure_cible: '12h00' } });
  S._autoval_log = { 9001: { st: 'ok', date: '2026-11-03', km: 8.1, title: 'Footing EF', at: '2026-11-03T13:00:00Z' } };
  const { ctx, page, errors } = await open('2026-11-03T15:00:00+01:00', JSON.stringify(D), { query: '?action=feel&k=extra_w2_s0' });
  // la notification ouvre directement le ressenti de la séance
  await page.waitForSelector('#av-feel .av-chips', { timeout: 6000 });
  assert.match(await page.textContent('#av-feel .av-chips'), /8,1 km · 5'43\/km.*WHOOP 9,4.*12°/s);
  await page.evaluate(() => { prRpePick(4); });
  await page.click('#av-feel .av-save'); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => JSON.parse(state.extra_w2_s0_perf).rpe), 4);
  assert.equal(await page.evaluate(() => JSON.parse(state.extra_w2_s0_perf).strava_id), '9001', 'données de la validation automatique gardées');
  await page.evaluate(() => document.querySelectorAll('#modal-container .modal-overlay').forEach((x) => x.remove()));
  assert.equal(await page.locator('#home-sessions .hs-feel').count(), 0, 'plus de pastille une fois le ressenti donné');
  // réglage : les 3 sources expliquées, désactivation
  await page.evaluate(() => { showScreen('compte'); avOpenSettings(); });
  await page.waitForSelector('#av-set .av-rules');
  assert.match(await page.textContent('#av-set'), /Strava.*WHOOP.*Météo/s);
  await page.click('#av-set .av-opt:not(.on)');
  assert.equal(await page.evaluate(() => state._autoval), 'off');
  assert.deepEqual(errors, []);
  await ctx.close();
});


test('MAJ le plan le week-end : semaine prochaine à valider, objectif à revoir', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const o = await open('2026-11-07T15:00:00+01:00', savedDb), page = o.page;   // samedi
  await openReview(page);
  await page.waitForSelector('#pr-nw', { timeout: 5000 });
  const t = await page.evaluate(() => document.getElementById('pr-nw').textContent);
  assert.match(t, /Ta semaine prochaine/); assert.match(t, /\d+ km/);
  if (process.env.SHOTS) { await page.evaluate(() => { _prReview.a.goalCheck = { dir: 'up', from: 2520, to: 2460, mid: 2450, cat: '10 km' }; _prRender(); }); await page.waitForTimeout(500); await page.screenshot({ path: process.env.SHOTS + '/maj-weekend.png' }); }
  await page.click('#pr-nw .pr-btn');
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__DB.users.ADMINUID.state._week_ok), '2026-11-09', 'semaine marquée validée');
  await openReview(page);
  assert.equal(await page.locator('#pr-nw').count(), 0, 'plus proposée une fois validée');
  // objectif relevé depuis la carte : enregistré, plus redemandé avant 4 semaines
  await page.evaluate(() => { _prReview.a.goalCheck = { dir: 'up', from: 2520, to: 2460, mid: 2450, cat: '10 km' }; _prRender(); });
  await page.click('#pr-goal .pr-btn.pri');
  await page.waitForTimeout(400);
  const g = await page.evaluate(() => ({ t: state.target_time, c: state._goal_check && state._goal_check.answer, ob: (state.onboarding || {}).target_time }));
  assert.equal(g.t, '00:41:00'); assert.equal(g.c, 'changed');
  assert.equal(await page.evaluate(() => prAnalyze().goalCheck || null), null);
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('thème sombre : fonds sombres, textes clairs, en-tête coloré et coches intacts ; clair par défaut inchangé', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
  let o = await open('2026-11-03T15:00:00+01:00', savedDb, { init: () => { localStorage.setItem('pm_theme', 'dark'); } });
  let page = o.page;
  await page.evaluate(() => showScreen('home')); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  const C = await page.evaluate(() => { const g = (sel, p) => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[p] : null; };
    return { body: g('body', 'backgroundColor'), card: g('#home-day-card .mj', 'backgroundColor'), title: g('#home-day-card .mj-l b', 'color'), head: g('#home-hero', 'backgroundImage') }; });
  assert.ok(lum(C.body) < 0.2, 'page sombre ' + C.body);
  if (C.card) { assert.ok(lum(C.card) < 0.25, 'carte sombre ' + C.card); assert.ok(lum(C.title) > 0.7, 'titre clair ' + C.title); }
  assert.match(C.head, /linear-gradient/, 'en-tête en dégradé gardé');
  // contraste : texte du Compte lisible
  await page.evaluate(() => showScreen('compte')); await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => { const r = document.querySelector('.cp-row b'); return r && getComputedStyle(r).color; }).then((c) => lum(c) > 0.7));
  // coche cochée de « MAJ le plan » : reste bleue avec la coche blanche
  await page.evaluate(() => { showScreen('plan'); openPlanReview(); });
  await page.waitForFunction(() => typeof _prReview !== 'undefined' && _prReview && document.querySelector('#pr-content .pr-card, #pr-content .pr-top'), null, { timeout: 15000 });
  const tick = await page.evaluate(() => { const t = document.querySelector('.pr-tick[aria-pressed=true]'); return t ? getComputedStyle(t).backgroundColor : null; });
  if (tick) assert.match(tick, /rgb\(27, 79, 216\)/, 'coche bleue');
  // « Comment ton plan évolue » : ouvert depuis MAJ le plan, tendance, volume, changements
  await page.click('#pr-content .pr-evo-b'); await page.waitForSelector('#pe-ov .ros-body', { timeout: 5000 });
  const PE = await page.evaluate(() => document.querySelector('#pe-ov .ros-body').textContent);
  assert.match(PE, /Niveau/); assert.match(PE, /Tes séances/); assert.match(PE, /Volume visé/); assert.match(PE, /Le plan s'évalue/);
  if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOTS + '/plan-evolue.png' }); }
  assert.equal(await page.locator('#pe-ov details.pr-more').count() >= 4, true, 'le détail rangé en sections repliées');
  await page.evaluate(() => closePlanEvolution()); assert.equal(await page.locator('#pe-ov').count(), 0);
  // réglage
  await page.evaluate(() => { closePlanReview(); themeOpen(); });
  assert.equal(await page.locator('#th-set .th-opt').count(), 4);
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
  // clair par défaut : couleurs d'origine
  o = await open('2026-11-03T15:00:00+01:00', savedDb); page = o.page;
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(237, 242, 251)');
  assert.equal(await page.locator('style[data-th]:not(#cc-css)').count(), 0, 'aucune règle sombre en mode clair (hors fil du Coach, en relief dans tous les thèmes)');
  await o.ctx.close();
});

test('thème « Piste de nuit » : accueil apaisé — Ta course, Outils repliés, Aujourd\'hui, Ensuite, semaine repliée, 5 onglets, détail de la forme', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-11-03T19:12:00+01:00', savedDb, { init: () => { localStorage.setItem('pm_theme', 'piste'); } });
  await page.evaluate(() => { showScreen('home'); renderHome(); }); await page.waitForTimeout(600);
  const H = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme, piste: document.documentElement.dataset.piste,
    body: getComputedStyle(document.body).backgroundColor,
    hero: getComputedStyle(document.getElementById('home-hero')).display, ph: getComputedStyle(document.getElementById('home-piste')).display,
    eb: (document.querySelector('#home-piste .ph-eb') || {}).textContent,
    big: (document.querySelector('#home-piste .ph-big') || {}).textContent, race: (document.querySelector('#home-piste .ph-race') || {}).textContent,
    prog: (document.querySelector('#home-piste .ph-pgt') || {}).textContent, line: (document.querySelector('#home-piste .ph-pl') || {}).textContent || '',
    greet: (document.querySelector('#home-piste .ph-hi') || {}).textContent,
    chips: [...document.querySelectorAll('#ph-chips > [id]')].map((e) => e.id), chipsHidden: document.getElementById('ph-chips').hidden,
    tiles: document.querySelectorAll('#home-piste .ph-tile').length,
    fr: !!document.querySelector('#home-day-card #ph-fr'), calm: document.getElementById('sc-home').classList.contains('ph-calm'),
    card: [...document.querySelectorAll('#home-form-card .pd-form')].filter((e) => getComputedStyle(e).display !== 'none').length,
    now: !!document.querySelector('#home-day-card .ph-now'), dayFirst: !!(document.getElementById('home-day-card').compareDocumentPosition(document.getElementById('home-form-card')) & 4),
    nav: getComputedStyle(document.querySelector('#nav-home')).color, font: getComputedStyle(document.body).fontFamily,
    renfoTab: getComputedStyle(document.getElementById('nav-renfo')).display, stats: document.querySelector('#nav-stats .nav-btn-label').textContent,
    tabs: [...document.querySelectorAll('#nav-bar .nav-btn')].filter((e) => getComputedStyle(e).display !== 'none').length
  }));
  assert.equal(H.theme, 'dark'); assert.equal(H.piste, '1');
  assert.equal(H.body, 'rgb(7, 11, 22)', 'page bleu nuit');
  assert.equal(H.hero, 'none', 'ancien en-tête masqué'); assert.equal(H.ph, 'flex');
  assert.match(H.eb, /^Mardi 3 nov\.?$/, 'la date, sans l\'heure');
  assert.match(H.big, /^(J-\d+|Jour J)$/); assert.match(H.race, /Novemb/);
  assert.match(H.prog, /^Prépa faite à \d+ %$/); assert.match(H.line, /prévu|objectif/);
  assert.equal(H.tiles, 0, 'plus de tuiles chiffrées');
  assert.match(H.greet, /^Bonsoir/);
  assert.ok(H.chips.includes('home-search-btn') && H.chips.includes('home-ef-pill') && H.chips.includes('notif-btn'), H.chips.join(','));
  assert.equal(H.chipsHidden, true, 'pastilles rangées dans « Outils »');
  assert.ok(H.fr && H.calm, 'forme du jour dans « Aujourd\'hui »'); assert.equal(H.card, 0, 'grande carte Forme retirée');
  assert.ok(H.now, 'étape du moment'); assert.ok(H.dayFirst, 'la journée avant la carte Forme');
  assert.equal(H.nav, 'rgb(224, 96, 58)', 'onglet actif orange');
  assert.equal(H.renfoTab, 'none'); assert.equal(H.stats, 'Progrès'); assert.equal(H.tabs, 5, '5 onglets');
  assert.match(H.font, /Manrope/);
  // Outils : un toucher ouvre les pastilles, un autre les range
  await page.click('#ph-top .ph-tools');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('ph-chips')).display !== 'none' && document.querySelector('#ph-top .ph-tools').getAttribute('aria-expanded')), 'true');
  await page.click('#ph-top .ph-tools');
  assert.equal(await page.evaluate(() => document.getElementById('ph-chips').hidden), true);
  // titres, semaine (bilan + séances faites repliées), lignes Renfo / Régularité / Partager
  const R = await page.evaluate(() => ({
    secs: [...document.querySelectorAll('#sc-home .ph-sec h2')].filter((e) => e.offsetParent).map((e) => e.textContent),
    wb: (document.querySelector('#ph-weekbar .ph-wbk') || {}).textContent || '', wst: (document.querySelector('#ph-weekbar .ph-wst') || {}).textContent || '',
    segs: document.querySelectorAll('#ph-weekbar .ph-wsg i').length, cards: document.querySelectorAll('#home-sessions .hs-card').length,
    rows: document.querySelectorAll('#home-sessions .hs-row').length, rowsShown: [...document.querySelectorAll('#home-sessions .hs-row')].filter((e) => e.offsetParent).length,
    fold: !!document.getElementById('ph-fold'),
    next: document.querySelectorAll('#home-sessions .hs-card.ph-next').length,
    more: [...document.querySelectorAll('#ph-more .ph-mr b')].map((e) => e.textContent),
    extra: getComputedStyle(document.getElementById('home-form-extra')).display, renfo: getComputedStyle(document.getElementById('home-renfo-section')).display,
    wl: document.getElementById('home-week-label').textContent,
    head: getComputedStyle(document.getElementById('home-sess-head')).display }));
  assert.deepEqual(R.secs.filter((x) => x !== 'Ton plan'), ['Aujourd\'hui'], 'Forme du jour dans Aujourd\'hui ; « Ton plan » selon les propositions');
  assert.match(R.wb, /^\d/); assert.match(R.wst, /séances? faites? sur \d/); assert.equal(R.segs, R.cards, 'une barre par séance');
  assert.equal(R.head, 'none'); assert.ok(R.next <= 1); assert.equal(R.wl, 'Cette semaine');
  if (R.rows) { assert.ok(R.fold, 'ligne « séances faites »'); assert.equal(R.rowsShown, 0, 'séances faites repliées');
    await page.click('#ph-fold'); assert.ok(await page.evaluate(() => [...document.querySelectorAll('#home-sessions .hs-row')].some((e) => e.offsetParent)), 'dépliées au toucher'); }
  assert.ok(R.more.includes('Partager ta semaine'), R.more.join(','));
  assert.equal(R.extra, 'none', 'série et badges : une ligne « Ta régularité »');
  if (R.more.includes('Renfo de la semaine')) {
    assert.equal(R.renfo, 'none', 'renfo replié');
    await page.click('#ph-more .ph-mr:first-child');
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.getElementById('home-renfo-section')).display), 'none', 'renfo ouvert au toucher');
  }
  // le bleu de l'app devient l'orange de piste, les fonds blancs deviennent bleu nuit
  const M = await page.evaluate(() => ({ sw: typeof thMap === 'function' ? thMap('#1B4FD8', 'bg') : '', w: thMap('#FFFFFF', 'bg'), g: thMapValue('linear-gradient(150deg,#0C347A 0%,#1B4FD8 80%)', 'bg') }));
  assert.equal(M.sw, 'rgb(224,96,58)'); assert.match(M.w, /^rgb\((2[0-9]|1[0-9]),/); assert.doesNotMatch(M.g, /224,96,58/, 'dégradés bleus → bleu nuit, pas orange');
  // détail de la forme : chargé seulement au toucher, feuille du bas avec ses mesures expliquées, fermée par ×
  assert.equal(await page.evaluate(() => [...document.scripts].filter((s) => /lazy-pisteui|piste-ui\.js/.test(s.src)).length), 0, 'rien de chargé au démarrage');
  await page.evaluate(() => phFormOpen()); await page.waitForSelector('#ph-fo .pfo-sh');
  const S = await page.evaluate(() => ({ t: document.getElementById('pfo-t').textContent, go: (document.querySelector('#ph-fo .pfo-go') || {}).textContent || '' }));
  assert.ok(S.t.length > 3); assert.match(S.go, /Voir/);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/piste-forme.png' });
  await page.click('#ph-fo .pfo-x'); assert.equal(await page.evaluate(() => !!document.getElementById('ph-fo')), false);
  // tout tient sur un écran d'iPhone : la course et « Aujourd'hui » (forme du jour + étape du moment) sans défiler
  await page.evaluate(() => { showScreen('home'); window.scrollTo(0, 0); }); await page.waitForTimeout(300);
  const Y = await page.evaluate(() => ({ nav: Math.round(document.getElementById('nav-bar').getBoundingClientRect().top), fr: Math.round(document.getElementById('ph-fr').getBoundingClientRect().bottom) }));
  if (process.env.SHOTS) console.log('[mesure] forme du jour jusqu\'à', Y.fr, 'px, onglets à', Y.nav);
  assert.ok(Y.fr <= Y.nav, 'forme du jour visible sans défiler : ' + Y.fr + ' px (onglets à ' + Y.nav + ')');
  if (process.env.SHOTS) { await page.screenshot({ path: process.env.SHOTS + '/piste-home.png' }); await page.screenshot({ path: process.env.SHOTS + '/piste-home-full.png', fullPage: true }); }
  if (process.env.SHOTS) for (const sc of ['plan', 'stats', 'compte']) { await page.evaluate((n) => showScreen(n), sc); await page.waitForTimeout(500); await page.screenshot({ path: process.env.SHOTS + '/piste-' + sc + '.png' }); }
  // Plan : le renfo de la semaine y est accessible (onglet retiré)
  await page.evaluate(() => showScreen('plan')); await page.waitForTimeout(400);
  await page.click('#plan-piste .ps-rf'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('sc-renfo')).display !== 'none'), true, 'Plan › Renforcement de la semaine');
  // réglage : 4 choix, Piste coché
  await page.evaluate(() => themeOpen());
  assert.match(await page.textContent('#th-set .th-opt.on'), /Piste de nuit/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Progrès en 3 cartes : niveau, volume, allure EF en tête des Statistiques, tout le détail replié', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-11-03T19:12:00+01:00', savedDb, { statsFold: true, init: () => { localStorage.setItem('pm_theme', 'piste'); } });
  await page.evaluate(() => showScreen('stats'));
  await page.waitForSelector('#st-prog .sp-card', { timeout: 10000 });
  assert.equal(await page.locator('#st-prog .sp-card[data-k="level"], #st-prog .sp-card[data-k="volume"], #st-prog .sp-card[data-k="ef"]').count(), 3);
  // risque de blessure : 4e carte → détail (facteurs, conseil), gardé pour l'accueil et le Coach
  if (await page.locator('#st-prog .sp-card[data-k="inj"]').count()) {
    await page.click('#st-prog .sp-card[data-k="inj"]'); await page.waitForSelector('#ir-ov .ir-top', { timeout: 10000 });
    assert.match(await page.textContent('#ir-ov'), /Risque de blessure.*\/ 100.*Appris sur/s);
    assert.ok(await page.evaluate(() => !!state._inj_risk && !!state._inj_risk.level));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/risque.png' });
    await page.evaluate(() => document.getElementById('ir-ov').remove());
  }
  const t = await page.textContent('#st-prog');
  assert.match(t, /Niveau/); assert.match(t, /Volume.*km \/ semaine/s); assert.match(t, /Allure EF/);
  assert.equal(await page.isVisible('#st-detail'), false, 'détail replié');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/progres.png' });
  await page.click('#st-more-t'); assert.equal(await page.isVisible('#st-detail'), true);
  assert.equal(await page.evaluate(() => localStorage.getItem('pm_st_more')), '1', 'choix gardé');
  await page.click('#st-more-t'); assert.equal(await page.isVisible('#st-detail'), false);
  // toucher la carte Volume : le détail s'ouvre sur l'onglet Entraînement
  await page.click('#st-prog .sp-card[data-k="volume"]'); await page.waitForTimeout(300);
  assert.equal(await page.isVisible('#st-detail'), true);
  assert.equal(await page.evaluate(() => document.querySelector('#st-tabs button.on').dataset.st), 'train');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Ce qui te fait courir vite, Ta carrière de coureur et Ton année en story (écrans à la demande)', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-12-20T10:12:00+01:00', savedDb, { statsFold: true });
  // Progrès : la carte des lois perso ouvre l'écran (chargé à la demande)
  await page.evaluate(() => showScreen('stats'));
  await page.waitForSelector('#st-prog .sp-card[data-k="laws"]', { timeout: 10000 });
  assert.equal(await page.evaluate(() => typeof lwLaws), 'undefined', 'module pas encore chargé');
  await page.click('#st-prog .sp-card[data-k="laws"]'); await page.waitForSelector('#lw-ov .ros-body', { timeout: 10000 });
  const lw = await page.textContent('#lw-ov');
  assert.match(lw, /Ce qui te fait courir vite/); assert.match(lw, /Comment c'est calculé/);
  assert.ok(/Tes lois|Il me faut encore/.test(lw), lw.slice(0, 200));
  if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/lois.png' }); }
  await page.click('#lw-ov .ros-x');
  // Compte › Mes courses › Ta carrière : totaux, années, story d'une année
  await page.evaluate(() => showScreen('compte')); await page.click('#career-row');
  await page.waitForSelector('#cr-ov .cr-tiles', { timeout: 10000 });
  const cr = await page.textContent('#cr-ov');
  assert.match(cr, /km courus.*sorties.*heures/s); assert.match(cr, /Année par année/); assert.match(cr, /1re sortie enregistrée/);
  if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/carriere.png' }); }
  const y = await page.evaluate(() => { const b = document.querySelector('#cr-ov .cr-st'); return b ? b.getAttribute('onclick') : null; });
  assert.ok(y, 'une année avec sa story');
  await page.click('#cr-ov .cr-st'); await page.waitForSelector('#yr-ov .yr-big', { timeout: 10000 });
  assert.match(await page.textContent('#yr-ov .yr-big'), /^20\d\d$/);
  const n = await page.locator('#yr-ov .yr-seg').count(); assert.ok(n >= 5, 'écrans ' + n);
  // toucher à droite : écran suivant (km), à gauche : retour
  const box = await page.evaluate(() => [window.innerWidth, window.innerHeight]);
  await page.mouse.click(box[0] * 0.8, box[1] * 0.5); await page.waitForTimeout(800);
  assert.match(await page.textContent('#yr-ov .yr-eb'), /Tu as couru/);
  assert.equal(await page.locator('#yr-ov .yr-seg.done').count(), 1);
  await page.mouse.click(box[0] * 0.1, box[1] * 0.5); await page.waitForTimeout(300);
  assert.match(await page.textContent('#yr-ov .yr-eb'), /Ton année de course/);
  assert.ok(await page.evaluate(() => !!_yr && !!_yr.file), 'image de l\'écran prête à partager');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/annee.png' });
  // l'année vue n'est plus proposée sur l'accueil
  const yy = await page.evaluate(() => _yr.D.year);
  assert.ok(await page.evaluate((yr) => !!(state._yr_seen && state._yr_seen[yr]), yy));
  await page.click('#yr-ov .yr-x'); assert.equal(await page.locator('#yr-ov').count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Notifications : un seul écran (heure, exemple, interrupteur), mode calme', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-11-03T19:12:00+01:00', savedDb);
  await page.evaluate(() => showScreen('compte'));
  await page.click('#notif-row'); await page.waitForSelector('#ns-ov .ns-row', { timeout: 10000 });
  assert.equal(await page.locator('#ns-ov .ns-row').count(), 11);
  assert.match(await page.textContent('#ns-ov'), /Heure de coucher.*Tous les soirs à 21h.*Couche-toi vers/s);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/notifs.png' });
  // un interrupteur
  await page.click('#ns-ov .ns-row:has-text("Shaker") .ns-sw'); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => JSON.parse(state._prefs).notif_shaker), false);
  // mode calme : seulement brief, séance, coucher
  await page.click('#ns-ov .ns-calm .ns-sw'); await page.waitForTimeout(200);
  const P = await page.evaluate(() => JSON.parse(window.__DB.users.ADMINUID.state._prefs));
  assert.equal(P._calm, true); assert.equal(P.notif_missed, false); assert.notEqual(P.notif_bedtime, false);
  assert.match(await page.textContent('#ns-ov .ns-sec'), /3 sur 11/);
  await page.click('#ns-ov .ns-calm .ns-sw'); await page.waitForTimeout(200);
  const Q = await page.evaluate(() => JSON.parse(state._prefs));
  assert.equal(Q._calm, undefined); assert.equal(Q.notif_missed, true); assert.equal(Q.notif_shaker, false, 'réglage d\'avant gardé');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Plan plus fluide : le jour montre la séance et ses étapes, une fiche avec Valider · Changer · Ajuster, gestes', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const SH = process.env.SHOTS;
  const { ctx, page, errors } = await open('2026-11-03T19:12:00+01:00', savedDb, { init: () => { localStorage.setItem('pm_theme', 'piste'); } });
  // gestes tactiles simulés sans le constructeur Touch (absent de WebKit sur ordinateur)
  const swipe = (sel, x0, y0, x1, y1) => page.evaluate(([q, a, b, c, d]) => {
    const el = document.querySelector(q);
    const ev = (type, x, y) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: x == null ? [] : [{ identifier: 1, target: el, clientX: x, clientY: y }] }); return e; };
    el.dispatchEvent(ev('touchstart', a, b));
    for (let i = 1; i <= 6; i++) el.dispatchEvent(ev('touchmove', a + (c - a) * i / 6, b + (d - b) * i / 6));
    el.dispatchEvent(ev('touchend', null));
  }, [sel, x0, y0, x1, y1]);
  await page.evaluate(() => showScreen('plan')); await page.waitForTimeout(500);
  // un jour de la semaine avec une séance à faire : ses étapes s'affichent tout de suite, sans bouton « Détail »
  const i = await page.evaluate(() => { const L = psWeekLanes(state, getEffectiveCW(), prTodayIso()); return L.days.findIndex((D) => D.date > prTodayIso() && D.items.some((x) => !x.done && !x.skip && x.kind !== 'race')); });
  assert.ok(i >= 0, 'une séance à faire cette semaine');
  await page.click('#plan-piste .ps-lane:nth-child(' + (i + 1) + ')');
  await page.waitForSelector('#plan-piste .ps-gs .sl-gmini li', { timeout: 10000 });
  const card = await page.textContent('#plan-piste .ps-card');
  assert.match(card, /\d'\d\d/); assert.match(card, /Changer/); assert.match(card, /Ajuster/); assert.doesNotMatch(card, /Détail|Modifier/);
  if (SH) await page.screenshot({ path: SH + '/fluid-day.png' });
  // toucher la séance = la fiche : étapes, version, Ajuster replié, infos repliées, trois boutons en bas
  await page.click('#plan-piste .ps-go');
  await page.waitForSelector('#sl-ov .sl-dock', { timeout: 10000 });
  const key = await page.evaluate(() => document.querySelector('#plan-piste .ps-gs').dataset.k);
  const dock = await page.textContent('#sl-ov .sl-dockb');
  assert.match(dock, /Changer/); assert.match(dock, /Ajuster/); assert.match(dock, /⋯/);
  assert.ok(await page.locator('#sl-ov .sl-gm .sl-gs').count() > 0, 'étapes');
  assert.equal(await page.evaluate(() => document.querySelector('#sl-ov .sl-more').open), false, 'infos repliées');
  assert.equal(await page.evaluate(() => document.querySelector('#sl-ov .sl-adj').open), false, 'Ajuster replié');
  if (SH) await page.screenshot({ path: SH + '/fluid-fiche.png' });
  // ⋯ : les actions rares
  await page.click('#sl-ov .sl-mb'); assert.match(await page.textContent('#sl-ov .sl-menu'), /Modifier la consigne/);
  // Ajuster : jour, heure, chaussures, dans la fiche (annulable)
  await page.click('#sl-ov .sl-dockb button:has-text("Ajuster")');
  assert.equal(await page.evaluate(() => document.querySelector('#sl-ov .sl-adj').open), true);
  if (SH) await page.screenshot({ path: SH + '/fluid-adj.png' });
  const d0 = await page.evaluate((k) => prSessions(state).find((s) => s.key === k).date, key);
  const nb = await page.evaluate(() => [...document.querySelectorAll('#sl-ov .sl-days button')].findIndex((b) => !b.disabled && !b.classList.contains('on')));
  await page.click('#sl-ov .sl-days button >> nth=' + nb); await page.waitForTimeout(300);
  const d1 = await page.evaluate((k) => prSessions(state).find((s) => s.key === k).date, key);
  assert.notEqual(d1, d0, 'séance déplacée'); assert.equal(await page.evaluate(() => state._plan_reviews.slice(-1)[0].kind), 'ask');
  assert.match(await page.textContent('#sl-ov .sl-undo'), /Déplacée/);
  assert.equal(await page.evaluate(() => document.querySelector('#sl-ov .sl-adj').open), true, 'Ajuster reste ouvert');
  await page.click('#sl-ov .sl-undo button'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate((k) => prSessions(state).find((s) => s.key === k).date, key), d0, 'annulé');
  await page.fill('#sl-ov .sl-adj input[type=time]', '07:15'); await page.dispatchEvent('#sl-ov .sl-adj input[type=time]', 'change'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate((k) => JSON.parse(state[k]).sched_time, key), '07:15');
  // glisser à gauche : séance suivante de la semaine ; vers le bas : fermer
  const t0 = await page.evaluate(() => document.querySelector('#sl-ov .ros-title').textContent);
  const nav = await page.textContent('#sl-ov .sl-nav');
  assert.match(nav, /Séance \d sur \d de la semaine/);
  const hasNext = await page.locator('#sl-ov .sl-nav button[aria-label="Séance suivante"]').count();
  const hasPrev = await page.locator('#sl-ov .sl-nav button[aria-label="Séance précédente"]').count();
  await swipe('#sl-ov .ros-body', hasNext ? 300 : 100, 400, hasNext ? 100 : 300, 405); await page.waitForTimeout(400);
  if (hasNext || hasPrev) assert.notEqual(await page.evaluate(() => document.querySelector('#sl-ov .ros-title').textContent + document.querySelector('#sl-ov .sl-nav small').textContent), t0 + nav.replace(/^.*?(Séance)/, '$1'), 'autre séance');
  await page.evaluate(() => { document.querySelector('#sl-ov .ros-body').scrollTop = 0; });
  await swipe('#sl-ov .ros-body', 200, 200, 205, 420); await page.waitForTimeout(300);
  assert.equal(await page.locator('#sl-ov').count(), 0, 'fermée en glissant vers le bas');
  // glisser sur les couloirs : semaine suivante
  const w0 = await page.textContent('#plan-piste .ps-eb');
  await swipe('#plan-piste .ps-lane:nth-child(3)', 300, 300, 120, 305); await page.waitForTimeout(300);
  assert.notEqual(await page.textContent('#plan-piste .ps-eb'), w0, 'autre semaine');
  // bandeau des semaines : jamais recréé en changeant de semaine, la semaine choisie au centre (ou au bord atteignable)
  const centered = () => page.evaluate(() => { const s = document.querySelector('#plan-piste .ps-weeks'), on = s.querySelector('.ps-wk.on');
    const r = on.getBoundingClientRect(), r0 = s.getBoundingClientRect(), c = r.left + r.width / 2 - (r0.left + r0.width / 2), max = s.scrollWidth - s.clientWidth, edge = (c > 0 && s.scrollLeft >= max - 2) || (c < 0 && s.scrollLeft <= 2);   // au bord : aussi centrée que possible
    return { ok: Math.abs(c) < 3 || edge, vis: r.left >= r0.left - 1 && r.right <= r0.right + 1, keep: s.dataset.keep, over: s.scrollWidth > s.clientWidth, w: on.dataset.w, c: Math.round(c), sl: s.scrollLeft }; });
  assert.ok((await centered()).ok, 'semaine suivante centrée après le glissé');
  // bandeau rétréci : les semaines du jeu de test débordent comme sur une vraie prépa
  await page.evaluate(() => { const s = document.querySelector('#plan-piste .ps-weeks'); s.dataset.keep = '1'; s.style.maxWidth = '150px'; s.style.margin = '0'; });
  await page.click('#plan-piste .ps-wk:last-child'); await page.waitForTimeout(700);
  let C = await centered(); assert.ok(C.ok && C.over && C.vis, 'dernière semaine au centre ' + JSON.stringify(C)); assert.equal(C.keep, '1', 'bandeau gardé');
  await page.click('#plan-piste .ps-wk:nth-child(2)'); await page.waitForTimeout(700);
  C = await centered(); assert.ok(C.ok && C.vis && Math.abs(C.c) < 3, 'S2 au centre ' + JSON.stringify(C)); assert.equal(C.w, '2'); assert.equal(C.keep, '1');
  // un nouveau rendu du Plan (enregistrement) ne bouge ni la semaine choisie ni le bandeau
  const sl0 = await page.evaluate(() => document.querySelector('#plan-piste .ps-weeks').scrollLeft);
  await page.evaluate(() => renderPlan()); await page.waitForTimeout(200);
  assert.match(await page.textContent('#plan-piste .ps-eb'), /^Semaine 2 /);
  assert.equal(await page.evaluate(() => document.querySelector('#plan-piste .ps-weeks').scrollLeft), sl0);
  // glisser sur la carte du jour : semaine suivante aussi ; petit glissé = retour en place ; rien au-delà de la 1re semaine
  await swipe('#plan-piste .ps-cardw', 300, 500, 120, 505); await page.waitForTimeout(400);
  assert.match(await page.textContent('#plan-piste .ps-eb'), /^Semaine 3 /);
  await swipe('#plan-piste .ps-cardw', 300, 500, 270, 502); await page.waitForTimeout(400);
  assert.match(await page.textContent('#plan-piste .ps-eb'), /^Semaine 3 /);
  assert.equal(await page.evaluate(() => document.querySelector('#plan-piste .ps-body').style.transform), '', 'revenue en place');
  await page.evaluate(() => psPlanGo(1)); await page.waitForTimeout(300);
  await swipe('#plan-piste .ps-lane:nth-child(3)', 120, 300, 320, 305); await page.waitForTimeout(400);
  assert.match(await page.textContent('#plan-piste .ps-eb'), /^Semaine 1 /, 'pas avant la 1re semaine');
  assert.equal(await page.evaluate(() => document.querySelector('#plan-piste .ps-body').style.transform), '');
  // Changer depuis la carte du jour : le catalogue s'ouvre directement
  await page.evaluate(() => psPlanGo(getEffectiveCW())); await page.click('#plan-piste .ps-lane:nth-child(' + (i + 1) + ')');
  await page.click('#plan-piste .ps-btns button:has-text("Changer")');
  await page.waitForSelector('#sl-pick', { timeout: 10000 });
  await page.evaluate(() => document.getElementById('sl-pick').remove());
  // thème clair : la ligne d'une séance à faire du Plan ouvre la même fiche
  await page.evaluate(() => { localStorage.setItem('pm_theme', 'light'); document.documentElement.removeAttribute('data-piste'); });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Piste de nuit · plan en couloirs, séance faite (ressenti), Progrès, plan de course, renfo et voix aux couleurs de la piste', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const SH = process.env.SHOTS;
  const { ctx, page, errors } = await open('2026-11-03T19:12:00+01:00', savedDb, { init: () => { localStorage.setItem('pm_theme', 'piste'); } });
  // Plan : 7 couloirs, détail du jour, autre semaine
  await page.evaluate(() => showScreen('plan')); await page.waitForTimeout(500);
  const P = await page.evaluate(() => ({ vis: getComputedStyle(document.getElementById('plan-piste')).display, hero: getComputedStyle(document.getElementById('plan-hero')).display,
    lanes: document.querySelectorAll('#plan-piste .ps-lane').length, weeks: document.querySelectorAll('#plan-piste .ps-wk').length, on: (document.querySelector('#plan-piste .ps-lane.on .ps-day small') || {}).textContent,
    card: (document.querySelector('#plan-piste .ps-card') || {}).textContent || '' }));
  assert.equal(P.vis, 'flex'); assert.equal(P.hero, 'none'); assert.equal(P.lanes, 7); assert.ok(P.weeks >= 3, 'semaines ' + P.weeks);
  assert.equal(P.on, 'Mar', 'aujourd\'hui sélectionné');
  if (SH) await page.screenshot({ path: SH + '/piste-plan.png' });
  await page.click('#plan-piste .ps-lane:nth-child(7)'); await page.waitForTimeout(150);
  assert.match(await page.textContent('#plan-piste .ps-card'), /Dim/);
  await page.click('#plan-piste .ps-wk:nth-child(3)'); await page.waitForTimeout(150);
  assert.match(await page.textContent('#plan-piste .ps-eb'), /^Semaine 3/);
  // séance faite : sa fiche (même fiche partout), ressenti enregistré
  const key = await page.evaluate(() => (prSessions(state).find((s) => s.done && !s.skip) || {}).key);
  assert.ok(key, 'une séance faite');
  await page.evaluate((k) => openSessionPiste(k), key); await page.waitForSelector('#sl-ov .sl-rpe button');
  assert.match(await page.textContent('#sl-ov .sl-dockb'), /Ressenti.*Corriger.*Partager/s);
  await page.click('#sl-ov .sl-rpe button:nth-child(7)'); await page.waitForTimeout(400);
  assert.equal(await page.evaluate((k) => JSON.parse(state[k + '_perf'] || '{}').rpe, key), 7);
  assert.match(await page.textContent('#sl-ov .sl-rpel'), /7\/10 · Soutenu/);
  if (SH) await page.screenshot({ path: SH + '/piste-seance.png' });
  await page.click('#sl-ov .ros-x'); assert.equal(await page.locator('#sl-ov').count(), 0);
  // Progrès
  await page.evaluate(() => showScreen('stats')); await page.waitForTimeout(700); await page.evaluate(() => window.scrollTo(0, 0));
  const S = await page.evaluate(() => ({ vis: getComputedStyle(document.getElementById('stats-piste')).display, lvl: getComputedStyle(document.getElementById('bs-level-card')).display,
    tiles: [...document.querySelectorAll('#stats-piste .ps-rt small')].map((e) => e.textContent), big: (document.querySelector('#stats-piste .ps-lv b') || {}).textContent }));
  assert.equal(S.vis, 'flex'); assert.equal(S.lvl, 'none'); assert.deepEqual(S.tiles, ['5 km', '10 km', 'Semi', 'Marathon']); assert.match(S.big, /^\d{2},\d$/);
  if (SH) await page.screenshot({ path: SH + '/piste-progres.png' });
  await page.click('#stats-piste .ps-seg button:first-child'); await page.waitForTimeout(150);
  assert.match(await page.textContent('#stats-piste .ps-lv span'), /3 mois/);
  // plan de course du jour J
  await page.evaluate(() => openRacePlan()); await page.waitForSelector('#pd-race .ps-race');
  assert.match(await page.textContent('#pd-race .ps-rh b'), /^\d{2}'\d{2}$/);
  assert.equal(await page.locator('#pd-race .ps-sr').count(), 10, 'un 10 km : tous les km');
  if (SH) { await page.waitForTimeout(700); await page.screenshot({ path: SH + '/piste-jourj.png' }); }
  await page.click('#pd-race .ps-ch:last-child'); await page.waitForSelector('#pd-custom');
  await page.evaluate(() => document.getElementById('pd-race').remove());
  // renfo guidé et Coach à la voix : couleurs de la piste
  await page.evaluate(() => { showScreen('renfo', 1); openRenfoGuide(); }); await page.waitForSelector('#rg-ov');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('rg-ov')).backgroundColor), 'rgb(7, 11, 22)');
  if (SH) await page.screenshot({ path: SH + '/piste-renfo.png' });
  await page.evaluate(() => rgClose());
  // Coach à la voix : écran « relief » (fil de discussion), une couleur par état — parle = ambre, à valider = orange
  const orb = await page.evaluate(async () => { await lazyLoad('voice'); _cvCss(); const o = document.createElement('div'); o.id = 'cv-ov'; o.className = 'speak'; o.innerHTML = '<button class="cv-orb"></button>'; document.body.appendChild(o);
    const g = (el) => getComputedStyle(el).getPropertyValue('--o').trim(); const sp = g(o.querySelector('.cv-orb')); o.className = 'speak ask'; const ask = g(o.querySelector('.cv-orb'));
    const bg = getComputedStyle(o).backgroundColor; o.remove(); return { sp, ask, bg }; });
  assert.equal(orb.sp, '#F2B544', 'le Coach parle : ambre'); assert.equal(orb.ask, '#E0603A', 'à valider : orange de piste'); assert.equal(orb.bg, 'rgb(7, 11, 22)');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('validation : les blocs d\'un fractionné / tempo toujours proposés (temps + allure), même sans Strava ni « Remplir à la main »', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-11-03T19:12:00+01:00', savedDb);
  const S = await page.evaluate(() => { const s = prSessions(state).find((x) => (x.type === 'frac' || x.type === 'tempo') && !x.done); return s && { w: s.w, ei: s.ei, key: s.key, title: s.title, detail: s.detail }; });
  assert.ok(S, 'une séance de qualité à valider');
  await page.evaluate((x) => openValidationModalExtra(x.w, x.ei), S); await page.waitForSelector('#val-blocs-container');
  const V = await page.evaluate(() => ({ manual: getComputedStyle(document.getElementById('val-manual')).display, blocs: !!document.getElementById('val-blocs-container').offsetParent,
    n: document.querySelectorAll('#val-blocs-rows .val-bloc-row').length, t: !!document.getElementById('val-bloc-t-0'), p: !!document.getElementById('val-bloc-0'), spec: window._valBlocSpec }));
  if (process.env.SHOTS) { await page.evaluate(() => document.getElementById('val-blocs-container').scrollIntoView({ block: 'center' })); await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/blocs.png' }); }
  assert.equal(V.manual, 'none', 'champs km / durée encore cachés');
  assert.ok(V.blocs, 'blocs visibles quand même'); assert.ok(V.n >= 2); assert.ok(V.t && V.p, 'temps et allure');
  // un bloc de plus, puis saisie : temps du bloc 1, allure du bloc 2
  await page.click('#val-blocs-container button[aria-label="Ajouter un bloc"]');
  assert.equal(await page.locator('#val-blocs-rows .val-bloc-row').count(), V.n + 1);
  // un seul champ visible par bloc ; saisie au pavé numérique, sans « : »
  const mode = await page.evaluate(() => window._valBlocMode);
  if (mode === 't') await page.click('#val-blocs-container .vb-seg[data-m="p"]');
  assert.equal(await page.evaluate(() => [getComputedStyle(document.getElementById('val-bloc-0')).display, getComputedStyle(document.getElementById('val-bloc-t-0')).display].join()), 'inline-block,none');
  await page.locator('#val-bloc-0').pressSequentially('408');
  assert.equal(await page.inputValue('#val-bloc-0'), '4:08', '« 408 » tapé = 4:08');
  if (V.spec.dist) assert.notEqual(await page.inputValue('#val-bloc-t-0'), '', 'temps calculé');
  await page.locator('#val-bloc-1').pressSequentially('405');
  await page.evaluate((x) => { avManualOpen(); document.getElementById('val-km').value = '9'; document.getElementById('val-dur').value = '45:00'; return saveValidationExtra(x.w, x.ei); }, S);
  await page.waitForTimeout(600);
  const perf = await page.evaluate((k) => JSON.parse(state[k + '_perf'] || '{}'), S.key);
  assert.equal(perf.blocsAllure[0], '4:08'); assert.equal(perf.blocsAllure[1], '4:05');
  if (V.spec.dist === 1000) assert.equal(perf.blocsTemps[0], '4:08', '1 km : temps = allure');
  assert.equal(perf.blocsAllure.length, V.n + 1);
  // re-validation : les blocs saisis reviennent
  await page.evaluate(() => { const m = document.querySelector('#modal-container .modal-overlay'); if (m) m.remove(); });
  await page.evaluate((x) => openValidationModalExtra(x.w, x.ei), S); await page.waitForSelector('#val-blocs-container');
  assert.equal(await page.inputValue('#val-bloc-1'), '4:05');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('« Mon ressenti » après « J\'ai fini » : les blocs du fractionné saisis à la main, jamais repris des tours Strava', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  const k = Object.keys(S).find((x) => /^extra_w\d+_s\d+$/.test(x) && /"type":"(frac|tempo)"/.test(S[x]) && !S[x + '_done']);
  assert.ok(k, 'une séance de qualité');
  const x = JSON.parse(S[k]);
  // validée automatiquement aujourd'hui, sans ressenti, avec des blocs lus dans les tours Strava
  S[k + '_done'] = true; S[k + '_km'] = 9; S[k + '_perf'] = JSON.stringify({ date: '2026-11-03', dur: '45:00', pace: '5:00', auto: { at: '2026-11-03T18:00:00Z', src: 'scan' }, blocsAllure: ['4:10', '4:12', '4:08'], blocsAuto: true });
  const { ctx, page, errors } = await open('2026-11-03T19:12:00+01:00', JSON.stringify(D));
  await page.evaluate((key) => avFeelOpen(key), k);
  // 3 touchers : effort et douleur d'abord, blocs / récit / voix repliés
  await page.waitForSelector('#av-feel #pd-rpe'); assert.equal(await page.isVisible('#av-feel #val-blocs-container'), false, 'blocs repliés');
  await page.click('#av-feel .jv-fold summary'); await page.waitForSelector('#av-feel #val-blocs-container');
  assert.equal(await page.inputValue('#av-feel #val-bloc-1'), '', 'blocs des tours Strava jamais repris');
  // « Plus tard » sans rien toucher : les blocs restent ceux de Strava
  await page.click('#av-feel .av-skip'); await page.waitForTimeout(300);
  let p = await page.evaluate((key) => JSON.parse(state[key + '_perf']), k);
  assert.equal(p.blocsAuto, true); assert.equal(p.blocsTemps, undefined);
  // reprise : correction du bloc 2 + temps du bloc 1, puis ressenti
  await page.evaluate((key) => { const st = JSON.parse(state[key + '_perf']); delete st.feelSkip; state[key + '_perf'] = JSON.stringify(st); avFeelOpen(key); }, k);
  await page.click('#av-feel .jv-fold summary'); await page.waitForSelector('#av-feel #val-blocs-container');
  if (await page.evaluate(() => window._valBlocMode) === 't') await page.click('#av-feel .vb-seg[data-m="p"]');
  await page.fill('#av-feel #val-bloc-1', '');
  await page.locator('#av-feel #val-bloc-1').pressSequentially('405');
  await page.fill('#av-feel #val-bloc-0', '');
  await page.locator('#av-feel #val-bloc-0').pressSequentially('410');
  await page.evaluate(() => { if (typeof prRpePick === 'function') prRpePick(6); });
  await page.click('#av-feel .av-save'); await page.waitForTimeout(500);
  p = await page.evaluate((key) => JSON.parse(state[key + '_perf']), k);
  assert.equal(p.rpe, 6);
  assert.equal(p.blocsAllure[1], '4:05', 'bloc corrigé'); assert.equal(p.blocsAllure[0], '4:10', '« 410 » tapé = 4:10');
  assert.equal(p.blocsAuto, undefined, 'blocs maintenant saisis à la main');
  assert.equal(x.type === 'frac' || x.type === 'tempo', true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('rapidité et solidité : poids du bundle, démarrage mesuré, aucun débordement (clair et sombre), diagnostic', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  // poids : budget du bundle de démarrage (gzip)
  const zlib = require('zlib');
  const bundle = fs.readdirSync(path.join(DIST, 'src')).find((f) => /^bundle-\d+\.js$/.test(f));
  const gz = zlib.gzipSync(fs.readFileSync(path.join(DIST, 'src', bundle))).length;
  assert.ok(gz < 440 * 1024, 'bundle ' + Math.round(gz / 1024) + ' Ko gzip (budget 440 Ko)');
  for (const theme of ['light', 'dark', 'piste']) {
    const { ctx, page, errors } = await open('2026-11-03T15:00:00+01:00', savedDb, { init: (t) => { localStorage.setItem('pm_theme', t); }, initArg: theme });
    // démarrage mesuré jusqu'au 1er affichage de l'accueil
    const boot = await page.evaluate(() => window._bootMs);
    assert.ok(boot > 0 && boot < 8000, 'démarrage ' + boot + ' ms');
    // aucun débordement horizontal sur les écrans principaux
    const over = async (name) => page.evaluate((n) => {
      const W = window.innerWidth, bad = [];
      if (document.documentElement.scrollWidth > W + 1) bad.push(n + ' : page ' + document.documentElement.scrollWidth);
      document.querySelectorAll('#sc-' + n + ' *').forEach((e) => {
        if (!e.offsetParent || e.closest('[style*="overflow-x"],[style*="overflow:auto"],[style*="overflow:hidden"],.pr-strip,.lv-scroll,.ph-chips,.ps-weeks,svg')) return;
        const r = e.getBoundingClientRect(); if (r.width && r.right > W + 1) bad.push(n + ' : ' + (e.id || e.className || e.tagName) + ' → ' + Math.round(r.right));
      });
      return bad.slice(0, 5);
    }, name);
    for (const sc of ['home', 'plan', 'stats', 'compte']) {
      await page.evaluate((n) => showScreen(n), sc); await page.waitForTimeout(350);
      assert.deepEqual(await over(sc), [], theme + ' / ' + sc);
    }
    // Diagnostic : démarrage enregistré, une erreur journalisée une seule fois avec son compteur
    await page.evaluate(() => { diagLog('test erreur', 'x.js:1'); diagLog('test erreur', 'x.js:1'); diagOpen(); });
    await page.waitForSelector('#dg-modal .dg-tiles');
    assert.match(await page.textContent('#dg-modal'), /démarrage.*test erreur.*×2/s);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});


test('bouton « 🏁 J\'ai fini » : recherche Strava + WHOOP + météo, état de chaque source, puis ressenti', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  S.whoop_token = { access_token: 'x', refresh_token: 'y', expires_at: 9999999999 };
  let calls = 0; const finBodies = [];
  const { ctx, page, errors } = await open('2026-11-03T15:00:00+01:00', JSON.stringify(D), { functions: (r) => {
    if (/autoValidateNow/.test(r.request().url())) {
      calls++; finBodies.push(JSON.parse(r.request().postData() || '{}'));
      const body = calls === 1 ? { success: true, out: [] }
        : { success: true, out: [{ st: 'ok', key: 'extra_w2_s0', title: 'Footing EF', km: 8.1, pace: '5:43', temp: 12.4, strain: 9.4, date: '2026-11-03' }] };
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    }
    return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  } });
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-day-card .mj-go:has-text("J\'ai fini")');
  await page.click('#home-day-card .mj-go:has-text("J\'ai fini")');
  // 1er essai : la sortie n'est pas encore sur Strava → nouvel essai programmé
  await page.waitForSelector('#av-fin .av-msg');
  assert.match(await page.textContent('#av-fin'), /pas encore sur Strava.*Nouvel essai dans/s);
  // essai suivant (accéléré) : validée, les 3 sources cochées
  await page.evaluate(() => _avFinRun());
  await page.waitForSelector('#av-fin .av-msg.ok');
  assert.equal(await page.locator('#av-fin .av-src.ok').count(), 3);
  assert.match(await page.textContent('#av-fin'), /Footing EF validée.*Mon ressenti|Footing EF validée.*Fermer/s);
  assert.equal(calls, 2);
  assert.deepEqual(finBodies.map((b) => [b.lat, b.lng]), [[48.84, 2.29], [48.84, 2.29]], 'position du téléphone envoyée, demandée une seule fois');
  await page.evaluate(() => avFinishClose());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('fenêtre « Valider la séance » : un appui importe tout ; ce qui manque est dit, « Réessayer » ; champs cachés tant qu\'ils sont vides', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  S.whoop_token = { access_token: 'x', refresh_token: 'y', expires_at: 9999999999 };
  const sent = [];
  const activity = { activityId: '9001', date: '2026-11-03', nom: 'Footing', distanceKm: 8.1, duree: '46:20', allure: '5:43', fcMoyenne: 141, fcMax: 158, laps: [{ index: 1, distanceKm: 8.1, duree_sec: 2780, allure: '5:43', fc: 141 }] };
  const meteo = { date: '2026-11-03', heure_cible: '12h00', temperature: 12.4, ressenti: 11, humidite: 76, vent_kmh: 11, conditions: 'Partiellement nuageux ⛅', source: 'auto', actId: '9001' };
  const whoop = { workout_strain: 9.4, workout_calories: 610, avg_hr: 142, overlap: 96, actId: '9001' };
  const answers = [
    { activity, whoop: null, meteo, missing: ['whoop'], why: { whoop: 'effort WHOOP en cours de calcul' } },   // 1er essai : WHOOP pas encore prêt
    { activity, whoop, meteo, missing: [], why: {} },                                                         // « Réessayer » : tout est là
  ];
  const { ctx, page, errors } = await open('2026-11-03T13:30:00+01:00', JSON.stringify(D), { functions: (r) => {
    if (/autoValidateNow/.test(r.request().url())) { sent.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, fill: answers[Math.min(sent.length - 1, answers.length - 1)] }) }); }
    return r.fulfill({ contentType: 'application/json', body: '{"success":true,"analysis":"ok"}' });
  } });
  await page.evaluate(() => { showScreen('home'); openValidationModalExtra(2, 0); });
  // un seul bouton ; champs km / durée / allure / FC cachés tant qu'ils sont vides ; ressenti visible
  assert.equal(await page.locator('text=Remplis automatiquement').count(), 0);
  assert.equal(await page.locator('#avf-btn').count(), 1);
  assert.equal(await page.isVisible('#val-km'), false); assert.equal(await page.isVisible('#val-hr'), false);
  assert.equal(await page.isVisible('.jv-fold'), true); assert.equal(await page.isVisible('.jv'), false, 'récit replié'); assert.equal(await page.isVisible('#pd-rpe'), true);
  // Valider sans rien importer : rien n'est enregistré, les champs s'ouvrent
  await page.evaluate(() => saveValidationExtra(2, 0)); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => !!state.extra_w2_s0_done), false);
  assert.equal(await page.isVisible('#val-km'), true, 'panneau ouvert pour remplir à la main');
  await page.evaluate(() => { document.getElementById('val-manual').style.display = 'none'; document.getElementById('val-manual-imp').style.display = 'none'; });
  // 1er essai : Strava et météo importés, WHOOP manquant → dit clairement, « Réessayer »
  await page.click('#avf-btn');
  await page.waitForSelector('#avf-msg.ko');
  assert.equal(sent[0].fill, true); assert.equal(sent[0].key, 'extra_w2_s0'); assert.equal(sent[0].date, '2026-11-03');
  const t1 = await page.textContent('#avf-msg');
  assert.match(t1, /✓ Strava et météo importés/); assert.match(t1, /Il manque encore : WHOOP \(effort WHOOP en cours de calcul\)/);
  assert.equal(await page.isVisible('.avf-retry'), true);
  assert.equal(await page.isVisible('#val-km'), true, 'champs affichés une fois remplis par Strava');
  assert.equal(await page.inputValue('#val-km'), '8.1'); assert.equal(await page.inputValue('#val-dur'), '46:20'); assert.equal(await page.inputValue('#val-hr'), '141');
  assert.equal(await page.isVisible('#strava-val-btn'), false, 'imports à la main seulement via « Remplir à la main »');
  // je corrige les km à la main : « Réessayer » ne les réécrit pas (même sortie)
  await page.fill('#val-km', '8.2');
  await page.click('.avf-retry');
  await page.waitForSelector('#avf-msg.ok');
  assert.match(await page.textContent('#avf-msg'), /✓ Strava, WHOOP et météo importés/);
  assert.equal(await page.locator('.avf-src.ok').count(), 3);
  assert.equal(await page.inputValue('#val-km'), '8.2');
  // tout est importé : les chiffres se replient, il ne reste que l'effort, la douleur et Valider
  assert.equal(await page.isVisible('#val-km'), false, 'chiffres repliés'); assert.match(await page.textContent('#avf-man'), /Voir ou corriger les chiffres/);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/valider-3.png' });
  // il ne reste que le ressenti
  await page.waitForSelector('#jv-text', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('.jv-fold').forEach((d) => { d.open = true; }));
  await page.fill('#jv-text', 'Bonnes jambes, facile');
  await page.evaluate(async () => { prRpePick(4); await saveValidationExtra(2, 0); });
  await page.waitForTimeout(600);
  const p = await page.evaluate(() => JSON.parse(state.extra_w2_s0_perf));
  assert.equal(p.strava_id, '9001'); assert.equal(p.whoop.workout_strain, 9.4); assert.equal(p.meteo.temperature, 12.4); assert.ok(p.strava.laps);
  assert.equal(p.rpe, 4); assert.match(p.journal, /Bonnes jambes/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('fenêtre « Valider la séance » : WHOOP ou météo d\'une autre sortie refusés ; « Remplir à la main » rouvre le panneau', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  S.whoop_token = { access_token: 'x', refresh_token: 'y', expires_at: 9999999999 };
  const fill = { activity: { activityId: '9001', date: '2026-11-03', distanceKm: 8.1, duree: '46:20', allure: '5:43' },
    whoop: { workout_strain: 12, actId: '7777' }, meteo: { date: '2026-11-03', heure_cible: '12h00', temperature: 30, actId: '7777' }, missing: [], why: {} };
  let n = 0;
  const { ctx, page, errors } = await open('2026-11-03T13:30:00+01:00', JSON.stringify(D), { functions: (r) => {
    if (/autoValidateNow/.test(r.request().url())) { n++; return r.fulfill({ contentType: 'application/json', body: JSON.stringify(n === 1 ? { success: true, fill } : { success: true, fill: { missing: ['strava'], reason: 'aucune sortie Strava le mar. 3 nov.' } }) }); }
    return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  } });
  await page.evaluate(() => { showScreen('home'); openValidationModalExtra(2, 0); });
  await page.click('#avf-btn'); await page.waitForSelector('#avf-msg.ko');
  assert.equal(await page.evaluate(() => window._whoopChargeData), null, 'WHOOP d\'une autre sortie jamais gardé');
  assert.equal(await page.evaluate(() => window._meteoValidationData), null);
  assert.match(await page.textContent('#avf-msg'), /Il manque encore : WHOOP \(donnée d'une autre sortie refusée\) · météo/);
  // aucune sortie ce jour-là : message + date à changer, rien d'importé
  await page.evaluate(() => { _stravaActivityData = null; window._stravaActivityData = null; });
  await page.click('.avf-retry');
  await page.waitForFunction(() => /aucune sortie Strava/.test(document.getElementById('avf-msg').textContent), null, { timeout: 10000 });   // la nouvelle réponse, pas le message du 1er essai
  assert.match(await page.textContent('#avf-msg'), /aucune sortie Strava le mar\. 3 nov\..*Change la date/s);
  // date changée après un import : données retirées
  await page.evaluate(() => { window._stravaActivityData = { activityId: '9001', date: '2026-11-03' }; window._whoopChargeData = { workout_strain: 9 }; const d = document.getElementById('val-date'); d.value = '2026-11-02'; d.dispatchEvent(new Event('change')); });
  assert.deepEqual(await page.evaluate(() => [window._stravaActivityData, window._whoopChargeData]), [null, null]);
  assert.match(await page.textContent('#avf-msg'), /Date changée/);
  // « Remplir à la main » : panneau et imports à la main
  await page.click('#avf-man');
  assert.equal(await page.isVisible('#val-km'), true); assert.equal(await page.isVisible('#strava-val-btn'), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('notification du brief : ouvre le fil du Coach même si « Mon plan » était affiché ; autres notifications : leur écran', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  S._brief_pending = { content: '😴 NUIT & RÉCUPÉRATION\nScore du jour : **79%**\n📅 DEMAIN — Footing EF 8 km', date: '2026-11-02', type: 'morning_brief' };
  S._open_coach = true;
  const { ctx, page, errors } = await open('2026-11-02T08:10:00+01:00', JSON.stringify(D), { query: '?action=brief', init: () => { try { localStorage.setItem('coach_mode', 'plan'); } catch (e) {} } });
  await page.waitForFunction(() => /NUIT & RÉCUPÉRATION/.test((document.getElementById('coach-messages') || {}).textContent || ''), null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => document.getElementById('sc-coach').style.display), 'flex');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('coach-messages')).display), 'flex', 'le brief est visible, pas caché derrière « Mon plan »');
  assert.equal(await page.evaluate(() => localStorage.getItem('coach_mode')), 'chat');
  // en revenant sur l'onglet Coach : toujours le fil
  await page.evaluate(() => { showScreen('home'); showScreen('coach'); });
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('coach-messages')).display), 'flex');
  // app déjà ouverte : l'adresse de la notification ouvre son écran (ici « Ta nuit »)
  assert.equal(await page.evaluate(() => { window.openSleepPlan = () => { window.__sleep = true; }; window.avFeelOpen = (k) => { window.__feel = k; }; return notifRunAction('/?action=sleep', 0) && notifRunAction('/?action=feel&k=extra_w2_s0', 0); }), true);
  await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => [window.__sleep, window.__feel]), [true, 'extra_w2_s0'], 'écran « Ta nuit », ressenti de la bonne séance');
  assert.equal(await page.evaluate(() => notifRunAction('/?action=brief', 0)), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('brief du matin ouvert l\'après-midi (12h en semaine, 13h le week-end) : ne s\'ouvre plus, reporté au lendemain ; bilan du dimanche toujours ouvert', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const run = async (when, pending) => {
    const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
    S._brief_pending = pending; S._open_coach = true;
    const o = await open(when, JSON.stringify(D));
    await o.page.waitForTimeout(3500);
    const r = await o.page.evaluate(() => ({ coach: document.getElementById('sc-coach').style.display, txt: (document.getElementById('coach-messages') || {}).textContent || '',
      db: JSON.parse(JSON.stringify(window.__DB.users.ADMINUID.state)) }));
    return Object.assign(r, o);
  };
  const brief = (d) => ({ content: '😴 NUIT & RÉCUPÉRATION — brief du matin', date: d, type: 'morning_brief' });
  // mardi 15h : rien ne s'ouvre, le brief est abandonné
  let r = await run('2026-11-03T15:00:00+01:00', brief('2026-11-03'));
  assert.notEqual(r.coach, 'flex', 'le Coach ne s\'ouvre pas');
  assert.ok(!r.db._brief_pending && !r.db._open_coach, 'brief abandonné');
  await r.page.evaluate(() => showScreen('coach')); await r.page.waitForTimeout(1500);
  assert.doesNotMatch(await r.page.evaluate(() => document.getElementById('coach-messages').textContent), /NUIT & RÉCUPÉRATION/, 'ni en ouvrant le Coach');
  assert.equal(await r.page.evaluate(() => briefTooLate(new Date('2026-11-03T11:59:00+01:00'))), false);
  assert.deepEqual(r.errors, []); await r.ctx.close();
  // samedi 12h30 : encore le matin le week-end
  r = await run('2026-11-07T12:30:00+01:00', brief('2026-11-07'));
  await r.page.waitForFunction(() => /NUIT & RÉCUPÉRATION/.test((document.getElementById('coach-messages') || {}).textContent || ''), null, { timeout: 8000 });
  assert.deepEqual(r.errors, []); await r.ctx.close();
  // dimanche 18h : le bilan de la semaine s'ouvre toujours
  r = await run('2026-11-08T18:00:00+01:00', { content: '📊 BILAN DE LA SEMAINE S2', date: '2026-11-08', type: 'weekly_bilan' });
  await r.page.waitForFunction(() => /BILAN DE LA SEMAINE/.test((document.getElementById('coach-messages') || {}).textContent || ''), null, { timeout: 8000 });
  assert.deepEqual(r.errors, []); await r.ctx.close();
});

test('compte admin : Compte › « Ma FC max » → saisie, zones et plafond d\'endurance recalculés, enregistrés, « Mettre à jour mon plan »', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  await page.evaluate(() => showScreen('compte')); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('fcmax-row')).display), 'flex', 'ligne visible pour l\'admin');
  await page.click('#fcmax-row');
  await page.fill('#fcmax-edit-val', '192');
  await page.click('#fcmax-overlay button:has-text("Enregistrer")');
  await page.waitForSelector('#fcmax-res');
  const txt = (await page.textContent('#fcmax-res')).replace(/\s+/g, ' ');
  assert.match(txt, /FC max 192 bpm/); assert.match(txt, /Endurance jusqu'à 145 bpm/); assert.match(txt, /Z5 · VMA/);
  const S = await page.evaluate(() => { const s = window.__DB.users.ADMINUID.state; return { fc: s.fc_max, man: s._fc_max_manual, z: s._hr_zones, ef: hrEfMax() }; });
  assert.equal(S.fc, '192'); assert.equal(S.man.v, 192); assert.equal(S.z.efMax, 145); assert.equal(S.ef, 145);
  await page.click('#fcmax-res button:has-text("Mettre à jour mon plan")');
  await page.waitForTimeout(800);
  assert.notEqual(await page.evaluate(() => document.getElementById('sc-plan').style.display), 'none', 'écran Plan + MAJ du plan ouverts');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('compte admin : Compte › « Santé de l\'app » (pannes en tête, réparer), ouverte aussi par la notification (?action=health)', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const items = [
    { key: 'strava', icon: '🟠', label: 'Strava', status: 'ok', detail: 'Dernier accès il y a 1 h' },
    { key: 'whoop', icon: '⌚', label: 'WHOOP', status: 'bad', detail: 'Données il y a 30 h', fix: 'whoop' },
    { key: 'calendar', icon: '📅', label: 'Calendrier', status: 'warn', detail: 'Lu par ton agenda il y a 40 h' }];
  const fn = (r) => /appHealth/.test(r.request().url()) ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, items }) }) : r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  let { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { functions: fn });
  await page.evaluate(() => { localStorage.setItem('pm_sync_err', JSON.stringify([{ at: new Date().toISOString(), m: 'Reference.update failed: contains undefined', keys: ['_plan_reviews'] }])); showScreen('compte'); });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('health-row')).display), 'flex');
  await page.click('#health-row');
  await page.waitForSelector('#hl-body .hl-sum');
  const keys = await page.evaluate(() => [...document.querySelectorAll('#hl-body .hl-it')].map((e) => e.dataset.k));
  assert.deepEqual(keys.slice(0, 2).sort(), ['save', 'whoop'], 'pannes en tête : ' + keys.join(','));
  const txt = (await page.textContent('#hl-body')).replace(/\s+/g, ' ');
  assert.match(txt, /2 pannes · 1 à surveiller/); assert.match(txt, /Enregistrement ?1 refusé en 7 j/); assert.match(txt, /Données il y a 30 h/);
  assert.equal(await page.evaluate(() => !!document.querySelector('#hl-body .hl-it[data-k="whoop"] .hl-fx')), true, 'bouton « Reconnecter »');
  assert.equal(await page.textContent('#health-sub'), '2 pannes · 1 à surveiller');
  assert.deepEqual(errors, []); await ctx.close();
  ({ ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb, { functions: fn, query: '?action=health' }));
  await page.waitForSelector('#hl-modal #hl-body .hl-sum', { timeout: 8000 });
  assert.deepEqual(errors, []); await ctx.close();
});

test('Ma saison : frise, étape « à fond » ajoutée et intégrée au plan, puis retirée (plan rétabli)', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T09:00:00+01:00', savedDb);
  const before = await page.evaluate(() => JSON.stringify(Object.keys(state).filter((k) => /^extra_w/.test(k)).sort().map((k) => [k, state[k]])));
  const date = await page.evaluate(() => { const s = prSessions(state).filter((x) => !x.done && x.date > '2026-11-03' && x.type !== 'race')[0]; return s.date; });
  await page.evaluate(() => showScreen('compte')); await page.waitForTimeout(300);
  await page.click('#season-row');
  await page.waitForSelector('#se-body .se-tl');
  await page.fill('#se-name', 'Corrida test'); await page.fill('#se-date', date);
  await page.click('#se-body .se-go');
  await page.waitForSelector('#se-body .se-notes, #se-body .se-al');
  const S = await page.evaluate((d) => { const r = state._season.races[0]; const k = Object.keys(state).find((x) => /^extra_w\d+_s\d+$/.test(x) && JSON.parse(state[x])._season === r.id);
    return { prio: r.prio, applied: !!r.applied, key: k, sess: k ? JSON.parse(state[k]) : null, db: !!window.__DB.users.ADMINUID.state[k] }; }, date);
  assert.equal(S.prio, 'B'); assert.ok(S.applied); assert.equal(S.sess.type, 'race'); assert.equal(S.sess.sched_date, date); assert.ok(S.db, 'enregistré');
  assert.match(await page.textContent('#se-body'), /Corrida test/);
  await page.click('#se-body .se-x');   // confirmation acceptée par open()
  await page.waitForFunction(() => !(state._season.races || []).length);
  const after = await page.evaluate(() => JSON.stringify(Object.keys(state).filter((k) => /^extra_w/.test(k)).sort().map((k) => [k, state[k]])));
  assert.equal(after, before, 'plan rétabli à l\'identique');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Renfo : séance guidée (séries, repos, côtés), séries cochées, ressenti → niveaux et séance validée', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  await page.evaluate(() => showScreen('renfo')); await page.waitForTimeout(400);
  await page.click('#renfo-guide-btn');
  await page.waitForSelector('#rg-ov .rg-list');
  const n = await page.evaluate(() => _rg.P.items.length);
  assert.ok(n >= 4);
  await page.click('#rg-ov .rg-go');
  await page.waitForSelector('#rg-ov .rg-big');
  assert.match(await page.textContent('#rg-ov'), /Exercice 1\/\d+ · série 1\//);
  await page.evaluate(() => { let g = 0; while (_rg && _rg.phase !== 'end' && g++ < 400) rgNext(); });
  await page.waitForSelector('#rg-ov .rg-feel');
  await page.click('#rg-ov .rg-feel button:nth-child(1)');
  await page.waitForFunction(() => !document.getElementById('rg-ov'));
  const R = await page.evaluate(() => { const dk = rfk(CW, curRenfo); return { done: !!state[dk + 'done'], guided: state[dk + 'guided'], lvl: state._renfo_lvl, s0: state[dk + 'e1_series'], nb: getNbSeries(getRenfoData(curRenfo).exos[1].series) }; });
  assert.ok(R.done, 'séance validée'); assert.equal(R.guided.feel, 'facile'); assert.equal(R.s0, R.nb, 'séries cochées dans l\'écran Renfo');
  assert.ok(Object.values(R.lvl).every((x) => x.lvl === 1), 'niveaux +1 après « facile »');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('localisation du téléphone prise à chaque validation (auto et manuelle) : météo à cet endroit, à l\'heure de la séance', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  const NOW = Date.parse('2026-11-03T13:30:00+01:00');
  S._last_location = { lat: 48.85, lng: 2.35, ts: NOW - 2 * 3600000 };
  const fillMeteo = { date: '2026-11-03', heure_cible: '12h00', temperature: 12.4, ressenti: 11, humidite: 76, vent_kmh: 11, conditions: 'Partiellement nuageux ⛅', actId: '9001', source: 'telephone' };
  const fills = [];
  const { ctx, page, errors } = await open('2026-11-03T13:30:00+01:00', JSON.stringify(D), {
    init: () => { window.__geo = 0; window.__geoDeny = false; try { Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (ok, ko) => { window.__geo++; if (window.__geoDeny) ko({ code: 1 }); else ok({ coords: { latitude: 48.86, longitude: 2.34 } }); } }, configurable: true }); } catch (e) {} },
    functions: (r) => {
      if (/autoValidateNow/.test(r.request().url())) { const b = JSON.parse(r.request().postData() || '{}'); fills.push(b); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, fill: { activity: { activityId: '9001', date: '2026-11-03', distanceKm: 8.1, duree: '46:20', allure: '5:43', start: '12:00' }, meteo: Object.assign({}, fillMeteo, { source: b.lat != null ? 'telephone' : 'strava_gps' }), whoop: null, missing: ['whoop'], why: {} } }) }); }
      return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
    } });
  const hours = Array.from({ length: 24 }, (_, h) => '2026-11-03T' + String(h).padStart(2, '0') + ':00');
  const meteoAsked = [];
  await page.route(/open-meteo\.com/, (r) => { meteoAsked.push(r.request().url()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ hourly: { time: hours, temperature_2m: hours.map((_, h) => (h === 12 ? 9.5 : 5)), relative_humidity_2m: hours.map(() => 70), apparent_temperature: hours.map(() => 8), weather_code: hours.map(() => 3), wind_speed_10m: hours.map(() => 10) } }) }); });
  await page.route(/nominatim|bigdatacloud/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  const geo = () => page.evaluate(() => window.__geo);
  await page.evaluate(() => { showScreen('home'); openValidationModalExtra(2, 0); });
  // 1. « Validation automatique » : la position du téléphone est prise et envoyée (météo relevée à cet endroit par le serveur)
  await page.click('#avf-btn'); await page.waitForSelector('#avf-msg.ok, #avf-msg.ko');
  assert.equal(await geo(), 1);
  assert.equal(fills[0].lat, 48.86); assert.equal(fills[0].lng, 2.34);
  assert.equal(await page.evaluate(() => window._meteoValidationData.source), 'telephone');
  // 2. bouton Météo à la main : position reprise de nouveau, relevé à l'heure de la séance (pas maintenant)
  await page.click('#avf-man'); await page.evaluate(() => { window._meteoValidationData = null; });
  await page.evaluate(() => importMeteoValidation()); await page.waitForTimeout(700);
  assert.equal(await geo(), 2);
  const m = await page.evaluate(() => window._meteoValidationData);
  assert.equal(m.source, 'telephone'); assert.equal(m.date, '2026-11-03'); assert.equal(m.temperature, 9.5, 'relevé de 12h, heure de la sortie Strava'); assert.equal(m.heure_cible, '12h00');
  assert.ok(meteoAsked.some((u) => /latitude=48\.86&longitude=2\.34/.test(u)), 'relevé à la position du téléphone');
  // 3. localisation refusée : météo au point de départ Strava (serveur), jamais rien d'inventé
  await page.evaluate(() => { window.__geoDeny = true; window._meteoValidationData = null; });
  await page.evaluate(() => importMeteoValidation()); await page.waitForTimeout(700);
  assert.equal(await geo(), 3);
  assert.equal(fills[fills.length - 1].activityId, '9001');
  assert.equal(await page.evaluate(() => window._meteoValidationData.source), 'strava_gps');
  // 4. enregistrement : météo déjà là, pas de nouvelle demande
  await page.evaluate(() => { window.__geoDeny = false; });
  await page.evaluate(async () => { prRpePick(5); await saveValidationExtra(2, 0); }); await page.waitForTimeout(600);
  assert.equal(await geo(), 3);
  assert.equal(await page.evaluate(() => JSON.parse(state.extra_w2_s0_perf).meteo.source), 'strava_gps');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('pas de sortie Strava : la météo est quand même relevée à la position du téléphone, à l\'heure de la séance', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  S.whoop_token = { access_token: 'x', refresh_token: 'y', expires_at: 9999999999 };
  const { ctx, page, errors } = await open('2026-11-03T13:48:00+01:00', JSON.stringify(D), { functions: (r) => {
    if (/autoValidateNow/.test(r.request().url())) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, fill: { missing: ['strava'], reason: 'aucune sortie Strava le mar. 3 nov.' } }) });
    return r.fulfill({ contentType: 'application/json', body: '{"success":true}' });
  } });
  const hours = Array.from({ length: 24 }, (_, h) => '2026-11-03T' + String(h).padStart(2, '0') + ':00');
  const asked = [];   // toutes les requêtes (au démarrage, l'app complète aussi la météo des anciennes séances)
  await page.route(/open-meteo\.com/, (r) => { asked.push(r.request().url()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ hourly: { time: hours, temperature_2m: hours.map((_, h) => h), relative_humidity_2m: hours.map(() => 70), apparent_temperature: hours.map(() => 8), weather_code: hours.map(() => 3), wind_speed_10m: hours.map(() => 10) } }) }); });
  await page.route(/nominatim|bigdatacloud/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await page.evaluate(() => { showScreen('home'); openValidationModalExtra(2, 0); });
  await page.click('#avf-btn');
  await page.waitForFunction(() => /Météo importée/.test(document.getElementById('avf-msg').textContent), null, { timeout: 10000 });
  const txt = await page.textContent('#avf-msg');
  assert.match(txt, /✓ Météo importée/); assert.match(txt, /Il manque encore : Strava \(aucune sortie Strava le mar\. 3 nov\.\) · WHOOP \(après Strava\)/);
  assert.equal(await page.locator('#avf-s-meteo.ok').count(), 1);
  assert.ok(asked.some((u) => /latitude=48\.84&longitude=2\.29&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto/.test(u)), 'relevé à la position du téléphone');
  const m = await page.evaluate(() => window._meteoValidationData);
  const sched = await page.evaluate(() => JSON.parse(state.extra_w2_s0).sched_time || '');
  assert.equal(m.source, 'telephone'); assert.equal(m.date, '2026-11-03');
  if (sched) assert.equal(m.heure_cible, parseInt(sched, 10) + 'h00', 'heure prévue de la séance');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('image carrée de la séance : bouton 📸 sur la séance faite de l\'accueil, proposée après la validation, seulement si validée', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = D.users.ADMINUID.state;
  const { ctx, page, errors } = await open('2026-11-03T15:00:00+01:00', JSON.stringify(D));
  await page.evaluate(() => { showScreen('home'); renderHome(); });
  // séance pas encore validée : pas d'image
  assert.equal(await page.evaluate(() => sessionShareData('extra_w2_s0')), null);
  // validation (Strava importé) → proposition « 📸 Image de ta séance »
  await page.evaluate(() => { openValidationModalExtra(2, 0); _applyStravaToValidation({ activityId: '9001', date: '2026-11-03', distanceKm: 8.1, duree: '46:20', allure: '5:43', fcMoyenne: 141, fcMax: 158, splits: Array.from({ length: 8 }, (_, i) => ({ km: i + 1, distanceKm: 1, allure: '5:' + String(35 + (i * 3) % 14).padStart(2, '0'), fc: 135 + i })) }); window._meteoValidationData = { temperature: 12.4, date: '2026-11-03' }; });
  await page.evaluate(async () => { prRpePick(4); await saveValidationExtra(2, 0); });
  // compte admin : l'image s'affiche dans la carte d'analyse du Coach, dès le chargement, et y reste
  await page.waitForSelector('#coach-analysis-card .cf-ssimg img', { timeout: 6000 });
  assert.equal(await page.locator('#ss-offer').count(), 0, 'plus de bandeau en double pour le compte admin');
  await page.waitForTimeout(1500);
  assert.ok(await page.evaluate(() => { const i = document.querySelector('#coach-analysis-card .cf-ssimg img'); return !!i && i.naturalWidth === 1080 && i.getBoundingClientRect().width > 200; }), 'image visible dans la carte, après l\'analyse aussi');
  // titre et description pour Strava sous l'image, sans allure dans le titre ; « Copier » met le titre dans le presse-papiers
  const sv = await page.evaluate(() => ({ t: (document.querySelector('#coach-analysis-card .sv-t') || {}).textContent, d: (document.querySelector('#coach-analysis-card .sv-d') || {}).textContent }));
  assert.ok(sv.t && !/\d'\d\d/.test(sv.t) && !/\bkm\b/.test(sv.t), 'titre Strava : ' + sv.t); assert.match(sv.t, / · \d\/\d$/, 'place dans la semaine');
  assert.ok(sv.d && (sv.d.split('\n').length <= 2 || /\nBlocs .* :\n/.test(sv.d)) && !/Objectif|Prépa/.test(sv.d), 'description courte : ' + sv.d);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.click('#coach-analysis-card .sv-c'); await page.waitForTimeout(200);
  assert.match(await page.textContent('#coach-analysis-card .sv-c'), /Copié/);
  await page.evaluate(() => document.querySelectorAll('#modal-container .modal-overlay').forEach((x) => x.remove()));
  await page.click('#coach-analysis-card .cf-ss-btn');
  await page.waitForSelector('#ss-share .ss-img');
  assert.ok(await page.evaluate(() => { const i = document.querySelector('#ss-share .ss-img'); return i.src.startsWith('data:image/png') && i.naturalWidth === 1080 && i.naturalHeight === 1080; }), 'image carrée 1080 × 1080');
  assert.match(await page.getAttribute('#ss-share .ss-img', 'alt'), /8,1 km à 5'43 \/km/);
  if (process.env.SHOT_SS) { fs.writeFileSync(process.env.SHOT_SS, Buffer.from((await page.evaluate(() => document.querySelector('#ss-share .ss-img').src)).split(',')[1], 'base64')); await page.locator('#ss-share .modal-box').screenshot({ path: process.env.SHOT_SS.replace(/\.png$/, '-modal.png') }); }
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ss-share .ws-b:has-text("Télécharger")')]);
  assert.equal(dl.suggestedFilename(), 'seance-2026-11-03.png');
  await page.evaluate(() => document.getElementById('ss-share').remove());
  // accueil : bouton 📸 sur la ligne de la séance faite
  await page.evaluate(() => { showScreen('home'); renderHome(); });
  await page.waitForSelector('.hs-row .hs-share');
  if (process.env.SHOT_SS) await page.locator('.hs-row:has(.hs-share)').first().screenshot({ path: process.env.SHOT_SS.replace(/\.png$/, '-row.png') });
  await page.click('.hs-row .hs-share');
  await page.waitForSelector('#ss-share .ss-img');
  assert.equal(await page.locator('.hs-row.open').count(), 0, 'le bouton n\'ouvre pas la carte de la séance');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('session perdue par le téléphone (iPhone, après un changement de thème) : nouvel essai avant l\'écran de connexion', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  // session introuvable au 1er chargement seulement (base locale de Safari perdue un instant) : l'app se recharge et reste connectée
  let o = await open('2026-11-03T19:12:00+01:00', savedDb, { init: () => { localStorage.setItem('pm_last_uid', 'ADMINUID'); localStorage.setItem('pm_theme', 'piste'); window.__AUTH_LOST_LOADS = 1; } });
  const A = await o.page.evaluate(() => ({ lost: sessionStorage.getItem('__auth_lost'), retry: sessionStorage.getItem('pm_auth_retry'), login: !!document.getElementById('login-form'), piste: document.documentElement.dataset.piste }));
  assert.equal(A.lost, '1', 'session perdue au 1er chargement'); assert.equal(A.login, false, 'toujours connecté après le nouvel essai'); assert.equal(A.retry, null); assert.equal(A.piste, '1');
  assert.deepEqual(o.errors, []); await o.ctx.close();
  // session vraiment absente : 2 nouveaux essais au plus, puis l'écran de connexion
  o = await open('2026-11-03T19:12:00+01:00', savedDb, { noWait: true, init: () => { localStorage.setItem('pm_last_uid', 'ADMINUID'); window.__NO_USER = true; } });
  await o.page.waitForSelector('#login-form', { timeout: 15000 });
  assert.equal(await o.page.evaluate(() => sessionStorage.getItem('pm_auth_retry')), '2');
  await o.ctx.close();
  // jamais connecté sur ce téléphone (ou déconnexion voulue) : écran de connexion tout de suite, sans rechargement
  o = await open('2026-11-03T19:12:00+01:00', savedDb, { noWait: true, init: () => { window.__NO_USER = true; } });
  await o.page.waitForSelector('#login-form', { timeout: 8000 });
  assert.equal(await o.page.evaluate(() => sessionStorage.getItem('pm_auth_retry')), null);
  await o.ctx.close();
});

test('compte athlète : pas de Coach IA ni de brief du matin, débrief automatique sans IA après la validation', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const D = JSON.parse(savedDb), S = JSON.parse(JSON.stringify(D.users.ADMINUID.state));
  delete S.whoop_token; S.onboarding = S.onboarding || { done: true };
  D.users.ATH1 = { role: 'athlete', state: S };
  const ai = [];
  const AI = /(analyzeSession|coachChat|quickBrief|morningBrief|addMemo|extractMemos|planReview|planChat|sessionJournal|adminTestNotif|adminTriggerBrief)/;
  const { ctx, page, errors } = await open('2026-11-03T15:00:00+01:00', JSON.stringify(D), {
    init: () => { window.__UID = 'ATH1'; window.__EMAIL = 'athlete@test'; },
    functions: (r) => { if (AI.test(r.request().url())) ai.push(r.request().url()); return r.fulfill({ contentType: 'application/json', body: '{"success":true}' }); } });
  assert.equal(await page.evaluate(() => isAdmin()), false);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('nav-coach')).display), 'none', 'onglet Coach masqué');
  // les fonctions du Coach ne partent jamais, même appelées directement
  await page.evaluate(async () => { try { await checkMorningBrief([], true); } catch (e) {} try { await sendCoachMessage('test'); } catch (e) {} try { await askCoachPlanReview(); } catch (e) {} try { await fetchCoachAnalysis({ type: 'ef' }, 8, '5:43', 141, {}, null); } catch (e) {} });
  // validation : débrief automatique (règles de l'app), aucun appel à l'IA
  await page.evaluate(() => { showScreen('home'); openValidationModalExtra(2, 0); avManualOpen(); });
  await page.fill('#val-km', '8'); await page.fill('#val-dur', '46:00'); await page.fill('#val-hr', '140');
  await page.evaluate(async () => { prRpePick(4); await saveValidationExtra(2, 0); });
  await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => state.extra_w2_s0_done), 'séance validée');
  assert.ok(await page.evaluate(() => !!document.querySelector('#modal-container .modal-overlay')), 'débrief affiché');
  // météo de l'accueil : pas de « Conseils Coach IA »
  await page.evaluate(() => { document.querySelectorAll('#modal-container .modal-overlay').forEach((x) => x.remove()); state._last_location = { lat: 48.85, lng: 2.35, ts: Date.now() }; });
  await page.route(/open-meteo\.com/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ current: { temperature_2m: 12, relative_humidity_2m: 70, apparent_temperature: 11, weather_code: 3, wind_speed_10m: 10, is_day: 1 } }) }));
  await page.evaluate(() => openHomeWeatherModal()); await page.waitForTimeout(800);
  assert.equal(await page.locator('#weather-coach-section').count(), 0, 'pas de conseil du Coach IA');
  assert.deepEqual(ai, [], 'aucun appel à une fonction d\'IA');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Signaux du corps : valeur suspecte confirmée → bandeau retiré ; évolution des allures (EF, filtres 12 / 6 / 3 / 1 mois)', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  // un footing validé avec une FC moyenne impossible pour une sortie facile
  await page.evaluate(() => { const s = prSessions(state).filter((x) => !x.done && x.type === 'ef' && x.date <= '2026-10-29')[0] || prSessions(state).filter((x) => x.type === 'ef')[0];
    state[s.key + '_done'] = true; state[s.key + '_km'] = s.kmPlan || 8; state[s.key + '_perf'] = JSON.stringify({ date: '2026-10-28', pace: '5:45', hr: 188, dur: '46:00' }); save(); });
  await page.evaluate(() => { showScreen('stats'); statsTab('train'); }); await page.waitForTimeout(500);
  await page.waitForSelector('#bs-stats-card .bs-dq');
  assert.match(await page.textContent('#bs-stats-card .bs-dq'), /1 valeur suspecte\s*à vérifier/);
  await page.click('#bs-stats-card .bs-dq');
  await page.waitForSelector('#bs-dq .dq-st.todo');
  await page.click('#bs-dq .dq-b.ok');
  await page.waitForSelector('#bs-dq .dq-st.out');
  assert.match(await page.textContent('#bs-dq .dq-st.out'), /erreur confirmée/);
  await page.click('#bs-dq .lc-x');
  assert.equal(await page.$('#bs-stats-card .bs-dq'), null, 'bandeau retiré une fois traité');
  assert.match(await page.textContent('#bs-stats-card'), /Données vérifiées \(1\)/);
  assert.ok(await page.evaluate(() => Object.keys(window.__DB.users.ADMINUID.state._data_ack || {}).length === 1), 'enregistré');
  // évolution des allures
  await page.click('text=📈 Évolution de mes allures');
  await page.waitForSelector('#bs-pa #pa-chart');
  for (const r of ['6 mois', '3 mois', '1 mois', '12 mois']) { await page.click('#bs-pa .lc-seg >> text=' + r); await page.waitForSelector('#bs-pa #pa-chart'); }
  assert.ok(await page.$('#bs-pa #pa-chart svg polyline'), 'courbe EF');
  assert.match(await page.textContent('#bs-pa .pa-sum'), /\d'\d\d/);
  for (const z of ['Tempo', 'Seuil', 'VMA', '5 km', '10 km', 'Semi', 'Marathon']) { await page.click('#bs-pa .pa-z >> text="' + z + '"'); await page.waitForSelector('#bs-pa #pa-chart'); }
  // allure marathon : projection + record et vraie course (Seine-Eure 3:37:05) en losange
  assert.match(await page.textContent('#bs-pa .pa-sum'), /Marathon · projection/);
  assert.match(await page.textContent('#bs-pa .pa-rec'), /Record 3:37:05/);
  assert.ok(await page.$('#bs-pa #pa-chart svg rect'), 'course réelle en losange');
  if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: process.env.SHOTS + '/pace3.png' }); }
  await page.click('#bs-pa .pa-z >> text="EF"'); await page.waitForSelector('#bs-pa #pa-chart');
  if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: process.env.SHOTS + '/pace.png' }); await page.click('#bs-pa .pa-z >> text=Seuil'); await page.waitForTimeout(900); await page.screenshot({ path: process.env.SHOTS + '/pace2.png' }); }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Ma journée : le matin le réveil d\'abord ; l\'après-midi la séance « à valider » ; pas de doublon avec « Prochaine séance »', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  let { ctx, page, errors } = await open('2026-10-29T07:40:00+01:00', savedDb);
  await page.waitForSelector('#home-day-card .mj-now');
  assert.match(await page.textContent('#home-day-card .mj-hd'), /Ce matin/);
  assert.match(await page.textContent('#home-day-card .mj-now'), /Je suis réveillé/);
  assert.match(await page.textContent('#home-day-card .mj-later'), /Footing EF/);
  assert.equal((await page.innerHTML('#home-next-card')).trim(), '', 'pas de doublon');
  // réveil : une seule action sur l'accueil (« Ma journée »), ni pastille d'en-tête ni bouton dans la carte Forme
  assert.equal(await page.evaluate(() => document.getElementById('wakeup-btn').style.display), 'none');
  assert.equal(await page.locator('#home-form-card .pd-wake:has-text("Je suis réveillé")').count(), 0);
  // course en direct lancée : le bouton reste après un rafraîchissement de l'accueil
  const live = await page.evaluate(() => { window._liveHomeListen = true; _liveVal = { status: 'running', test: true }; _liveRenderHomeBtn(); renderHome(); return document.getElementById('home-live-btn').style.display; });
  assert.equal(live, 'flex');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/mj-matin.png', clip: { x: 0, y: 200, width: 390, height: 420 } });
  assert.deepEqual(errors, []);
  await ctx.close();
  ({ ctx, page, errors } = await open('2026-10-29T15:00:00+01:00', savedDb));
  await page.waitForSelector('#home-day-card .mj-now');
  assert.match(await page.textContent('#home-day-card .mj-hd'), /Aujourd'hui/);
  assert.match(await page.textContent('#home-day-card .mj-now'), /À valider[\s\S]*Footing EF/);
  assert.match(await page.textContent('#home-day-card .mj-go'), /Valider/);
  // toucher la ligne « plus tard » de demain : la séance dans la liste de la semaine
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Navigation : adresse de l\'onglet, retour = ferme la fenêtre du dessus puis revient à l\'Accueil, glisser depuis le bord', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  await page.click('#nav-stats'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => location.hash), '#/stats');
  await page.evaluate(() => openShoesPanel()); await page.waitForSelector('#shoes-panel');
  await page.goBack(); await page.waitForTimeout(400);
  assert.equal(await page.$('#shoes-panel'), null, 'retour : fenêtre fermée');
  assert.equal(await page.evaluate(() => document.getElementById('sc-stats').style.display), 'block', 'toujours sur Statistiques');
  await page.goBack(); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => document.getElementById('sc-home').style.display), 'block', 'retour : Accueil');
  assert.equal(await page.evaluate(() => location.hash), '');
  // deux fenêtres empilées : le retour ferme celle du dessus seulement
  await page.evaluate(() => { showScreen('compte'); openShoesPanel(); openRecordsModal(); }); await page.waitForSelector('#records-modal');
  await page.goBack(); await page.waitForTimeout(400);
  assert.equal(await page.$('#records-modal'), null); assert.ok(await page.$('#shoes-panel'), 'celle du dessous reste');
  // glisser depuis le bord gauche (app installée)
  const swipe = (x0, x1) => page.evaluate(([a, b]) => {
    window._navSwipeForce = true;
    // évènements tactiles simulés sans le constructeur Touch (absent de WebKit sur ordinateur)
    const ev = (type, x) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: x == null ? [] : [{ identifier: 1, target: document.body, clientX: x, clientY: 400 }] }); return e; };
    document.dispatchEvent(ev('touchstart', a));
    for (let x = a; x <= b; x += 20) document.dispatchEvent(ev('touchmove', x));
    document.dispatchEvent(ev('touchend', null));
  }, [x0, x1]);
  await swipe(8, 60); await page.waitForTimeout(500);
  assert.ok(await page.$('#shoes-panel'), 'geste trop court : rien');
  await swipe(8, 230); await page.waitForTimeout(600);
  assert.equal(await page.$('#shoes-panel'), null, 'glisser : fenêtre fermée');
  await swipe(8, 230); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.getElementById('sc-home').style.display), 'block', 'glisser sans fenêtre : Accueil');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Recherche : loupe de l\'accueil, « chaussures » → Mes chaussures ; récents ; adresse #/go/records', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  let { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  await page.click('#home-search-btn'); await page.waitForSelector('#sr-ov #sr-q');
  assert.match(await page.textContent('#sr-res'), /Suggestions/);
  await page.fill('#sr-q', 'chaussures');
  assert.match(await page.textContent('#sr-res .sr-r'), /Mes chaussures/);
  await page.press('#sr-q', 'Enter');
  await page.waitForSelector('#shoes-panel');
  assert.equal(await page.$('#sr-ov'), null, 'recherche fermée');
  await page.evaluate(() => closeShoesPanel());
  await page.fill('#sr-q', '').catch(() => {});
  await page.click('#home-search-btn'); await page.waitForSelector('#sr-ov');
  assert.match(await page.textContent('#sr-res'), /Récents[\s\S]*Mes chaussures/);
  await page.fill('#sr-q', 'malade');
  assert.match(await page.textContent('#sr-res .sr-r'), /Imprévu/);
  await page.fill('#sr-q', 'zzzz');
  assert.match(await page.textContent('#sr-res'), /Rien trouvé/);
  await page.goBack(); await page.waitForTimeout(300);
  assert.equal(await page.$('#sr-ov'), null, 'retour : recherche fermée');
  // champ du Compte
  await page.evaluate(() => showScreen('compte')); await page.click('#compte-search'); await page.waitForSelector('#sr-ov');
  if (process.env.SHOTS) { await page.fill('#sr-q', 'allure'); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/search.png' }); }
  assert.deepEqual(errors, []);
  await ctx.close();
  ({ ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb, { query: '#/go/records' }));
  await page.waitForSelector('#records-modal', { timeout: 5000 });
  assert.deepEqual(errors, []);
  await ctx.close();
});



test('Circulation de la donnée : un changement de séance met à jour l\'allure EF du brief, les records, l\'écran ouvert et les km réalisés', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  // une course datée plus rapide que le record enregistré (fiche d'une prépa) devient le record
  await page.evaluate(() => { state.record_10km = '45:00'; _prepIndex = Object.assign({}, _prepIndex || {}, { t10: { title: 'Prépa 10 km', race: '10 km de test', dist: '10 km', date: '2026-09-13', result: '41:30' } }); });
  // séance validée (comme par le serveur) puis circulation
  await page.evaluate(() => { const s = prSessions(state).filter((x) => !x.done && x.type === 'ef')[0];
    state[s.key + '_done'] = true; state[s.key + '_km'] = 8; state[s.key + '_perf'] = JSON.stringify({ date: '2026-10-28', pace: '5:40', hr: 140, dur: '45:20' });
    showScreen('stats'); statsTab('train'); window._rp = 0; const o = renderStats; renderStats = function(){ window._rp++; return o.apply(this, arguments); }; sessionChanged({ now: true }); });
  await page.waitForTimeout(1200);
  const R = await page.evaluate(() => { const D = window.__DB.users.ADMINUID.state; return { rec: state.record_10km, recDb: D.record_10km, recMeta: (state._records || {})['10 km'], ef: D._ef_ref, rp: window._rp, badge: (document.getElementById('chart-km-badge') || {}).textContent }; });
  assert.equal(R.rec, '41:30'); assert.equal(R.recDb, '41:30', 'record enregistré'); assert.equal(R.recMeta.date, '2026-09-13');
  assert.ok(R.ef && R.ef.at === '2026-10-29' && /^\d'\d\d$/.test(R.ef.pace), 'allure EF de référence pour le brief : ' + JSON.stringify(R.ef));
  assert.ok(R.rp >= 1, 'Statistiques (écran ouvert) redessiné');
  assert.match(R.badge || '', /^[\d,]+ \/ \d+ km$/, 'pastille km faits / prévus : ' + R.badge);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Prédiction unique : en-tête de l\'accueil et fenêtre de prédiction = niveau du moment (même temps que MAJ le plan)', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  const R = await page.evaluate(() => { const c = predRaceCat(prepRace()); const P = predRace(c); return { c, P, head: document.getElementById('kpi-marathon-time').textContent.trim(), pace: document.getElementById('h-am-pred').textContent.trim() }; });
  assert.ok(R.P, 'niveau connu (prépa Seine-Eure enregistrée avec son temps)');
  const fT = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h > 0 ? h + 'h' + String(m).padStart(2, '0') : m + "'" + String(x).padStart(2, '0'); };
  assert.equal(R.head, fT(R.P.sec), 'en-tête = prédiction unique');
  await page.evaluate((c) => openDistancePredModal(c), R.c); await page.waitForTimeout(400);
  const txt = await page.evaluate(() => document.body.innerText);
  assert.ok(txt.indexOf(fT(R.P.sec)) >= 0, 'fenêtre : même temps');
  assert.match(txt, /Même calcul que Statistiques › Niveau et « MAJ le plan »/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Allègement après une séance écourtée : passé dans l\'historique du plan, « ↩ Annuler » sur le bandeau rétablit les séances', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  const before = await page.evaluate(async () => {
    state.plan_version = 'v-test';   // prépa importée (« import-… ») : jamais allégée automatiquement
    const L = prSessions(state).filter((x) => !x.done && x.w === getEffectiveCW() && x.kmPlan > 0), s = L[0];
    const snap = {}; Object.keys(state).filter((k) => /^extra_w\d+_s\d+$/.test(k)).forEach((k) => { snap[k] = JSON.parse(state[k]).km; });
    state[s.key + '_done'] = true; state[s.key + '_km'] = 2;
    await adaptPlanAfterSession(s.w, s.ei, 2, s.kmPlan); renderHome();
    return { snap, key: s.key };
  });
  const A = await page.evaluate(() => { const h = state._plan_reviews[state._plan_reviews.length - 1]; return { kind: h.kind, n: h.n, banner: document.getElementById('home-adapted-msg').textContent }; });
  assert.equal(A.kind, 'adapt'); assert.ok(A.n >= 1); assert.match(A.banner, /Annuler/);
  await page.click('#home-adapted-msg button');
  await page.waitForTimeout(300);
  const after = await page.evaluate((k) => { const o = {}; Object.keys(state).filter((x) => /^extra_w\d+_s\d+$/.test(x) && x !== k).forEach((x) => { o[x] = JSON.parse(state[x]).km; }); return { o, adapted: state._plan_adapted || null }; }, before.key);
  Object.keys(after.o).forEach((k) => assert.equal(after.o[k], before.snap[k], 'km rétablis : ' + k));
  assert.equal(after.adapted, null);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Course annulée : résultat, record et analyse retirés ; test 5 km plus rapide → record 5 km', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-29T18:00:00+01:00', savedDb);
  const R = await page.evaluate(async () => {
    const cat = prepRaceCategory(prepRace().km, prepRace().course), key = PREP_RECORD_KEYS[cat];
    state[key] = '40:30'; state._race_record_prev = '42:00'; state._race_result = { time: '40:30', date: '2026-10-28', dist: cat };
    state._race_analysis = { date: '2026-10-28' }; state._records = { [cat]: { date: '2026-10-28' } };
    await prepUndoRaceResult();
    return { cat, rec: state[key], rr: state._race_result || null, ra: state._race_analysis || null, meta: (state._records || {})[cat] || null, db: window.__DB.users.ADMINUID.state[key] };
  });
  assert.equal(R.rec, '42:00', 'record d\'avant rétabli'); assert.equal(R.db, '42:00');
  assert.equal(R.rr, null); assert.equal(R.ra, null); assert.equal(R.meta, null);
  // test 5 km validé, plus rapide que le record 5 km
  const T = await page.evaluate(() => {
    state.record_5km = '21:30';
    const s = prAllDone().filter((x) => x.cur && x.done && x.type !== 'race')[0];   // une séance faite de la prépa en cours, transformée en test 5 km
    const x = JSON.parse(state[s.key]); x.d = 'Test 5 km|5 km à fond'; x.km = 5; state[s.key] = JSON.stringify(x);
    state[s.key + '_done'] = true; state[s.key + '_km'] = 5; state[s.key + '_perf'] = JSON.stringify({ date: '2026-10-27', dur: '28:00', pace: "4'08", blocsAllure: ['20:40'] });
    prHistoryChanged(); const out = sfSyncRecords();
    return { out, rec: state.record_5km };
  });
  assert.equal(T.rec, '20:40', 'test 5 km = nouveau record'); assert.equal(T.out[0].src, 'Test 5 km');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('test VMA demi-Cooper : posé une fois à la meilleure place de la semaine qui vient, résultat saisi à la validation, niveau et allures, « Ma VMA »', async () => {
  assert.ok(semiDb, 'dépend du test du suivi en direct (prépa du semi ouverte)');
  let o = await open('2026-11-29T09:00:00+01:00', semiDb), page = o.page;
  await page.waitForFunction(() => window._prPrefetchDone, null, { timeout: 15000 });
  await page.evaluate(() => { const a = prAnalyze(), p = vmaTestProposal(state, a) || vmaTestProposal(state, a, true); prApplyChanges([p], { kind: 'vmatest', at: 'x' }); save(); });
  const S = await page.evaluate(() => { const s = prSessions(state).find((x) => vmaIsTest(x) && !x.done);
    return s ? { w: s.w, ei: s.ei, key: s.key, date: s.date, type: s.type, d: s.detail, hist: (state._plan_reviews || []).some((h) => h.kind === 'vmatest' && !h.undone), race: prepRace().date } : null; });
  if (process.env.SHOTS) console.log('VMA', JSON.stringify(S));
  assert.ok(S, 'test posé');
  assert.ok(S.date >= '2026-11-30' && S.date <= '2026-12-12', 'dans les 2 semaines qui viennent : ' + S.date);
  assert.equal(S.hist, true, 'annulable (historique des changements)');
  assert.match(S.d, /6 min à fond/);
  const nb = await page.evaluate(() => { const by = {}; prSessions(state).forEach((s) => { if(s.date) (by[s.date] = by[s.date] || []).push(s.type); }); return by; });
  const next = new Date(S.date + 'T12:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
  assert.ok(!(nb[next.toISOString().slice(0, 10)] || []).includes('long'), 'pas la veille de la sortie longue');
  assert.equal(await page.evaluate(() => prAnalyze().proposals.filter((p) => p.kind === 'vmatest' || p.kind === 'test').length), 0, 'un seul test');
  // avant le test : temps de passage autour de la cible dans « Ma VMA »
  await page.evaluate(() => openVma()); await page.waitForSelector('#vma-ov .vm-sp');
  assert.match(await page.textContent('#vma-ov .vm-sp'), /400 m.*\d{2} s/s);
  await page.evaluate(() => document.getElementById('vma-ov').remove());
  // validation : distance en 6 min (pas de blocs), VMA calculée en direct
  await page.evaluate((x) => openValidationModalExtra(x.w, x.ei), S); await page.waitForSelector('#val-vma-box');
  assert.equal(await page.locator('#val-blocs-container').count(), 0);
  await page.fill('#val-vma-m', '1650'); await page.dispatchEvent('#val-vma-m', 'input');
  assert.match(await page.evaluate(() => document.getElementById('val-vma-out').textContent), /VMA 16,5 km\/h · 3'38\/km/);
  if (process.env.SHOTS) { await page.evaluate(() => document.getElementById('val-vma-box').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/vma-saisie.png' }); }
  await page.fill('#val-vma-hr', '188');
  await page.evaluate((x) => { avManualOpen(); document.getElementById('val-km').value = '8'; document.getElementById('val-dur').value = '42:00'; document.getElementById('val-date').value = '2026-11-29'; return saveValidationExtra(x.w, x.ei); }, S);
  // résultat juste après la validation : fiabilité, ce que ça change, allures mises à jour en un geste
  await page.waitForSelector('#vma-res .vm-cmp', { timeout: 8000 });
  const RT = await page.textContent('#vma-res');
  assert.match(RT, /16,5 km\/h/); assert.match(RT, /Test fiable|Test à confirmer/); assert.match(RT, /Ce que ça change/); assert.match(RT, /VMA longue/);
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/vma-resultat.png' }); }
  if (await page.locator('#vma-res button:has-text("Mettre mes allures à jour")').count()) {
    await page.click('#vma-res button:has-text("Mettre mes allures à jour")'); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => state._plan_reviews.slice(-1)[0].kind), 'vma', 'allures recalées sur la VMA, annulables');
    assert.equal(await page.locator('#vma-res').count(), 0);
  } else await page.evaluate(() => document.getElementById('vma-res').remove());
  assert.deepEqual(await page.evaluate((k) => JSON.parse(state[k + '_perf']).vma, S.key), { m: 1650, vma: 16.5, hr: 188 });
  const d2 = await db(page);
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
  // le soir du test : repère du niveau, envoyé au Coach, « Ma VMA » (allures, conseils, test fait ailleurs)
  o = await open(S.date + 'T20:00:00+01:00', d2); page = o.page;
  const F = await page.evaluate(() => { const f = prFitness(state); return { src: f.sources.filter((x) => x.cat === 'VMA').map((x) => x.label), coach: vmaCoach(state) }; });
  assert.deepEqual(F.src, ['Demi-Cooper 1 650 m']); assert.equal(F.coach.vma_kmh, 16.5);
  // VMA = référence unique : zones de Statistiques et allure EF d'après la VMA, allures du plan recalées une fois (annulable)
  await page.waitForFunction(() => !!state._vma_apply, null, { timeout: 10000 });
  assert.deepEqual(await page.evaluate(() => { const z = bsZonePaces(); return [z.vma, z.z[1].lo, z.z[1].hi, getBestEfPace()]; }), [16.5, 312, 336, "5'24"]);
  await page.evaluate(() => openVma()); await page.waitForSelector('#vma-ov .vm-t');
  const T = await page.evaluate(() => document.getElementById('vma-ov').textContent);
  assert.match(T, /16,5 km\/h/); assert.match(T, /Allure semi/); assert.match(T, /Réussir ton test/);
  assert.match(T, /Record 10 km/); assert.match(T, /Ton niveau/); assert.match(T, /Le test seul donnerait \d+:\d\d au 10 km/);
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/vma-ecran.png' }); }
  await page.fill('#vm-m', '1600'); await page.fill('#vm-d', '2026-11-20'); await page.click('#vma-ov button:has-text("Ajouter")');
  await page.waitForFunction(() => (state._vma_manual || []).length === 1);
  assert.equal(await page.evaluate(() => vmaTests(state).length), 2);
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('MAJ le plan : refuser un changement (décoché → « refuser 1 »), plus reproposé ni sur l\'accueil ; « Les remettre »', async () => {
  assert.ok(savedDb, 'dépend du premier test');
  const { ctx, page, errors } = await open('2026-10-31T09:00:00+01:00', savedDb);
  await openReview(page);
  const n = await page.evaluate(() => _prReview.items.length);
  assert.ok(n >= 2, n + ' changements');
  const k = await page.evaluate(() => { const it = _prReview.items.find((x) => !x.pair); return it.key + '|' + it.field; });
  // décocher un changement : la barre dit « refuser 1 » et l'étiquette « Refusé » apparaît
  await page.evaluate((key) => { const i = _prReview.items.findIndex((x) => x.key + '|' + x.field === key); document.querySelector('#pr-it-' + i + ' .pr-tick').click(); }, k);
  assert.match(await page.textContent('#pr-apply'), /Valider \d+ · refuser 1/);
  if (process.env.SHOTS) { await page.evaluate((key) => { const i = _prReview.items.findIndex((x) => x.key + '|' + x.field === key); document.getElementById('pr-it-' + i).scrollIntoView({ block: 'center' }); }, k); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/maj-refus.png' }); }
  // tout décocher : un seul bouton « Refuser les N changements »
  await page.evaluate(() => { _prReview.items.forEach((x) => { x.on = false; }); _prFoot(); });
  assert.match(await page.textContent('#pr-apply'), /Refuser les \d+ changements|Refuser le changement/);
  await page.evaluate(() => { _prReview.items.forEach((x, i) => { x.on = i > 0 || !!x.pair; }); const it = _prReview.items.find((x) => !x.pair); _prReview.items.forEach((x) => { if(x === it) x.on = false; }); _prFoot(); });
  await page.click('#pr-apply'); await page.waitForTimeout(800);
  const R = await page.evaluate((key) => { const a = prAnalyze(); return { refused: Object.keys(state._plan_refused || {}), still: a.proposals.some((p) => p.key + '|' + p.field === key), n: a.refused.length, chip: (_hpCache && _hpCache.n && _hpCache.n.chg) || {} }; }, k);
  assert.equal(R.refused.length, 1); assert.equal(R.still, false, 'plus reproposé'); assert.equal(R.n, 1);
  assert.equal(R.chip[k.split('|')[0]], undefined, 'plus de pastille sur la séance');
  // rouvrir : la ligne des refus, « Les remettre »
  await openReview(page);
  assert.match(await page.textContent('#pr-content .pr-refd'), /1 changement refusé/);
  await page.click('#pr-content .pr-refd button'); await page.waitForTimeout(400);
  assert.equal(await page.evaluate((key) => _prReview.items.some((p) => p.key + '|' + p.field === key), k), true, 'remis');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('test VMA de jeudi en 3 séances : échauffement, demi-Cooper seul (saisie de la distance), retour au calme, chacun à valider', async () => {
  assert.ok(semiDb, 'dépend du test du suivi en direct (prépa du semi ouverte)');
  const o = await open('2026-11-30T09:00:00+01:00', semiDb), page = o.page;
  await page.waitForFunction(() => window._prPrefetchDone, null, { timeout: 15000 });
  await page.evaluate(() => { const a = prAnalyze(), p = vmaTestProposal(state, a) || vmaTestProposal(state, a, true); prApplyChanges([p], { kind: 'vmatest', at: 'x' });
    const s = prSessions(state).find((x) => vmaIsTest(x) && !x.done); prApplyChanges(vmaSplitChanges(state, s, '2026-12-03'), { kind: 'vmasplit', at: 'y' }); save(); });
  const D = await page.evaluate(() => prSessions(state).filter((s) => s.date === '2026-12-03' && !s.skip).map((s) => ({ t: s.title, k: s.key, w: s.w, ei: s.ei, km: s.kmPlan })));
  assert.deepEqual(D.map((s) => s.t), ['Échauffement · test VMA', 'VMA · test demi-Cooper', 'Retour au calme · test VMA']);
  assert.equal(await page.evaluate(() => state._plan_reviews.slice(-1)[0].kind), 'vmasplit');
  await page.evaluate((x) => openValidationModalExtra(x.w, x.ei), D[0]); await page.waitForSelector('#val-date');
  assert.equal(await page.locator('#val-vma-box').count(), 0, 'pas de saisie de distance sur l\'échauffement');
  await page.evaluate(() => document.querySelectorAll('#modal-container > *, .modal-overlay').forEach((e) => e.remove()));
  await page.evaluate((x) => openValidationModalExtra(x.w, x.ei), D[1]); await page.waitForSelector('#val-vma-box');
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('objectif en probabilité : carte « Ton plan », carte « Ta course » en piste, détail (temps voisins, ce qui compte, leviers)', async () => {
  assert.ok(semiDb, 'dépend du test du suivi en direct (prépa du semi ouverte)');
  let o = await open('2026-11-30T09:00:00+01:00', semiDb), page = o.page;
  await page.evaluate(() => showScreen('home'));
  await page.waitForSelector('#home-plan-card .hp-gp', { timeout: 10000 });
  assert.match(await page.textContent('#home-plan-card .hp-gp'), /\d+ %de chances d'atteindre ton objectif1h\d\d'\d\d · prévu 1h\d\d'\d\d/);
  assert.ok(await page.evaluate(() => Object.keys(state._goal_prob || {}).includes('2026-11-30')), 'relevé du jour gardé');
  await page.click('#home-plan-card .hp-gp'); await page.waitForSelector('#gp-ov .gp-t', { timeout: 8000 });
  const T = await page.textContent('#gp-ov');
  assert.match(T, /Tes chances/); assert.match(T, /Et avec un autre objectif/); assert.match(T, /le tien/); assert.match(T, /Ce qui compte/); assert.match(T, /8 fois sur 10 entre/);
  assert.equal(await page.locator('#gp-ov .gp-t tr').count(), 4);
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOTS + '/objectif-proba.png' }); }
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
  o = await open('2026-11-30T09:00:00+01:00', semiDb, { init: () => { localStorage.setItem('pm_theme', 'piste'); } }); page = o.page;
  await page.evaluate(() => showScreen('home'));
  await page.waitForFunction(() => /de chances d'atteindre ton objectif/.test((document.getElementById('ph-gp') || {}).textContent || ''), null, { timeout: 10000 });
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});

test('connexion : la vraie raison d\'un échec (trop d\'essais, réseau), nouvel essai tout seul après une coupure, mot de passe oublié', async () => {
  const o = await open('2026-12-08T11:00:00+01:00'), page = o.page;
  await page.evaluate(() => { showLoginScreen(); window.__AUTH_ERR = { code: 'auth/too-many-requests' }; });
  await page.fill('#login-email', 'athlete@example.com'); await page.fill('#login-password', 'secret1');
  await page.click('#login-form button[type=submit]');
  await page.waitForFunction(() => /Trop d'essais/.test(document.getElementById('login-error').textContent));
  assert.equal(await page.textContent('#login-form button[type=submit]'), 'Se connecter');
  await page.evaluate(() => { window.__AUTH_ERR = { code: 'auth/network-request-failed' }; window.__AUTH_TRIES = 0; });
  await page.click('#login-form button[type=submit]');
  await page.waitForFunction(() => /serveur ne répond pas/.test(document.getElementById('login-error').textContent), null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => window.__AUTH_TRIES), 2, 'un nouvel essai tout seul');
  await page.evaluate(() => { window.__AUTH_ERR = { code: 'auth/weird' }; });
  await page.click('#login-form button[type=submit]');
  await page.waitForFunction(() => /\(weird\)/.test(document.getElementById('login-error').textContent));
  await page.click('#login-form button:has-text("Mot de passe oublié")');
  await page.waitForFunction(() => /E-mail envoyé à athlete@example\.com/.test(document.getElementById('login-error').textContent));
  assert.equal(await page.evaluate(() => window.__AUTH_RESET), 'athlete@example.com');
  await o.ctx.close();
});

test('prépa du semi de Paris → marathon de Paris (4 avril) : une fois au lancement, semi en étape B, allures recalées', async () => {
  assert.ok(semiDb, 'dépend du test du suivi en direct (prépa du semi ouverte)');
  const o = await open('2026-12-18T09:00:00+01:00', semiDb), page = o.page;
  await page.waitForFunction(() => !!state._mara_v1 && !!state._long30_v1 && !!state._mara_fix_v1 && !!state._long_fix_v1 && !!state._tenk_v1, null, { timeout: 15000 });
  const R = await page.evaluate(() => { const S = prSessions(state);
    return { name: prepRace().name, date: prepRace().date, mara: S.filter((s) => s.type === 'race' && s.date === '2027-04-04').length,
      semi: S.filter((s) => s.type === 'race' && s.date === '2027-03-07').map((s) => s.x._season), long: Math.max(...S.filter((s) => s.type === 'long' && !s.skip).map((s) => s.kmPlan)),
      raceWeek: S.filter((s) => !s.skip && s.date >= '2027-03-29' && s.date <= '2027-04-04').length, l32: (S.filter((s) => s.kmPlan === 30 && s.type === 'long').pop() || {}).detail || '', fix: !!state._long_fix_v1, tenk: S.some((s) => s.type === 'race' && s.date === '2027-02-07' && /Champs/.test(s.title)) }; });
  assert.equal(R.name, 'Marathon de Paris'); assert.equal(R.date, '2027-04-04'); assert.equal(R.mara, 1);
  assert.deepEqual(R.semi, ['se-semi-paris-2027']); assert.equal(R.long, 30, 'plus longue sortie : 30 km (audit des sorties longues) : ' + R.long);
  assert.equal(R.raceWeek, 5, 'semaine du marathon : 4 séances + la course'); assert.match(R.l32, /8 km à 4'30 \/km \(allure marathon\)/); assert.ok(R.fix, 'audit des sorties longues marqué fait'); assert.ok(R.tenk, '10 km des Champs-Élysées dans le plan');
  await page.waitForFunction(() => /Marathon/.test((document.getElementById('sc-home') || document.body).textContent) && !/Semi Paris 2027/.test(document.getElementById('sc-home').textContent), null, { timeout: 8000 })
    .catch(async () => { throw new Error('accueil : ' + (await page.evaluate(() => document.getElementById('sc-home').textContent.slice(0, 300)))); });
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});
