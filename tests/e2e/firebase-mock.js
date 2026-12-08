// Fausse Firebase (app + auth + Realtime Database) pour les tests de bout en bout : données en mémoire dans window.__DB
(function () {
  const DB = window.__DB || (window.__DB = {});
  const listeners = [];
  const split = (p) => String(p || '').split('/').filter(Boolean);
  const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));
  function get(p) { let o = DB; for (const k of split(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; }
  function setAt(p, v) {
    const ks = split(p);
    if (!ks.length) { Object.keys(DB).forEach((k) => delete DB[k]); Object.assign(DB, clone(v) || {}); return; }
    let o = DB; for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if (v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clone(v);
  }
  // même contrôle que la vraie base (Firebase 9 : validateFirebaseData) : undefined, NaN / Infinity et clés interdites refusés tout de suite
  function check(fn, v, path) {
    if (v === undefined) throw new Error(fn + ' failed: contains undefined in property \'' + path + '\'');
    if (typeof v === 'number' && !isFinite(v)) throw new Error(fn + ' failed: contains ' + v + ' in property \'' + path + '\'');
    if (v && typeof v === 'object') Object.keys(v).forEach((k) => { if (/[.#$\[\]\/]/.test(k) && !(Array.isArray(v))) throw new Error(fn + ' failed: invalid key \'' + k + '\' in \'' + path + '\''); check(fn, v[k], path + '.' + k); });
  }
  window.__DB_ERRORS = [];
  const guard = (fn, v, path) => { try { check(fn, v, path); } catch (e) { window.__DB_ERRORS.push(e.message); throw e; } };
  function snap(p) { const v = clone(get(p)), ks = split(p); return { val: () => v, exists: () => v != null, key: ks[ks.length - 1] || null, forEach(fn) { if (v && typeof v === 'object') Object.keys(v).forEach((k) => fn(snap(p + '/' + k))); }, child: (c) => snap(p + '/' + c) }; }
  // « child_added » : chaque enfant une fois (ceux déjà là à l'écoute, puis chaque nouveau)
  function fireChildren(l) { const v = get(l.path); if (!v || typeof v !== 'object') return; Object.keys(v).forEach((k) => { if (l.seen.has(k)) return; l.seen.add(k); try { l.cb(snap(l.path + '/' + k)); } catch (e) {} }); }
  function notify(p) { listeners.slice().forEach((l) => { if (l.path === p || p.startsWith(l.path + '/') || l.path.startsWith(p + '/')) { if (l.seen) { fireChildren(l); return; } try { l.cb(snap(l.path)); } catch (e) {} } }); }
  let pushN = 0;
  // réseau simulé : window.__HOLD = écritures en attente (envoyées par window.__flush()), window.__NO_NET = lectures sans réponse
  const held = [];
  const write = (fn) => { if (!window.__HOLD) { fn(); return Promise.resolve(); } return new Promise((res) => held.push(() => { fn(); res(); })); };
  window.__flush = () => { window.__HOLD = false; held.splice(0).forEach((f) => f()); };
  function ref(path) {
    const p = split(path).join('/');
    const r = {
      key: split(p).pop() || null,
      toString: () => 'mock://db/' + p,
      child: (c) => ref(p + '/' + c),
      get parent() { const s = split(p); s.pop(); return s.length ? ref(s.join('/')) : null; },
      once: (ev, cb) => { if (window.__NO_NET) return new Promise(() => {}); const s = snap(p); if (typeof cb === 'function') cb(s); return Promise.resolve(s); },
      on: (ev, cb) => { if (ev === 'child_added') { const l = { path: p, cb, seen: new Set() }; listeners.push(l); setTimeout(() => fireChildren(l), 0); return cb; } listeners.push({ path: p, cb }); setTimeout(() => cb(snap(p)), 0); return cb; },
      off: (ev, cb) => { for (let i = listeners.length - 1; i >= 0; i--) if (listeners[i].path === p && (!cb || listeners[i].cb === cb)) listeners.splice(i, 1); },
      set: (v) => { guard('Reference.set', v, p); return write(() => { setAt(p, v); notify(p); }); },
      update: (o) => { Object.keys(o || {}).forEach((k) => guard('Reference.update', o[k], p + '/' + k)); return write(() => { Object.keys(o || {}).forEach((k) => setAt(p + '/' + k, o[k])); notify(p); }); },
      remove: () => { setAt(p, null); notify(p); return Promise.resolve(); },
      push: (v) => { const c = ref(p + '/k' + String(++pushN).padStart(6, '0')); if (v !== undefined) c.set(v); return c; },
      transaction: (fn) => { const nv = fn(clone(get(p))); if (nv !== undefined) setAt(p, nv); notify(p); return Promise.resolve({ committed: true, snapshot: snap(p) }); },
      onDisconnect: () => ({ set: () => Promise.resolve(), remove: () => Promise.resolve(), update: () => Promise.resolve() }),
    };
    ['orderByChild', 'orderByKey', 'orderByValue', 'limitToLast', 'limitToFirst', 'equalTo', 'startAt', 'endAt'].forEach((m) => { r[m] = () => r; });
    return r;
  }
  // session perdue par le téléphone : __NO_USER (toujours) ou __AUTH_LOST_LOADS (les N premiers chargements)
  let noUser = !!window.__NO_USER;
  try { const n = +(sessionStorage.getItem('__auth_lost') || 0); if (window.__AUTH_LOST_LOADS && n < window.__AUTH_LOST_LOADS) { noUser = true; sessionStorage.setItem('__auth_lost', String(n + 1)); } } catch (e) {}
  const user = noUser ? null : { uid: window.__UID || 'ADMINUID', email: window.__EMAIL || 'guillaumelenoir75@gmail.com', getIdToken: () => Promise.resolve('test-token') };
  const authObj = { currentUser: user, onAuthStateChanged(cb) { setTimeout(() => cb(user), 0); return () => {}; }, signOut: () => Promise.resolve(), signInWithEmailAndPassword: () => { window.__AUTH_TRIES = (window.__AUTH_TRIES || 0) + 1; return window.__AUTH_ERR ? Promise.reject(window.__AUTH_ERR) : Promise.resolve({ user }); }, sendPasswordResetEmail: (e) => { window.__AUTH_RESET = e; return Promise.resolve(); }, setPersistence: () => Promise.resolve() };
  const auth = () => authObj; auth.EmailAuthProvider = { credential: () => ({}) }; auth.Auth = { Persistence: { LOCAL: 'local', SESSION: 'session' } };
  const database = () => ({ ref }); database.ServerValue = { TIMESTAMP: 0 };
  window.firebase = { initializeApp: () => ({}), apps: [1], auth, database, messaging: () => ({ getToken: () => Promise.resolve(null), onMessage() {} }) };
})();
