// Independent MFA state machine; no network access, persistence or UI dependency.
// Only an authoritative server authorization callback can mark the panel ready.
export function createMfaFlow(adapter, onState = () => {}) {
  let state = { phase: 'signed-out', factors: [], enrollment: null, busy: false, error: '' };
  let epoch = 0, active = null, actor = null, logout = null, mustReauth = false;
  const clone = () => ({ ...state, factors: state.factors.map(f => ({ ...f })), enrollment: state.enrollment ? { ...state.enrollment } : null });
  const set = (patch = {}) => { state = { ...state, ...patch }; onState(clone()); };
  const stale = Symbol('stale');
  const check = e => { if (e !== epoch) throw stale; };
  const clear = phase => set({ phase, factors: [], enrollment: null, error: '', busy: false });
  const codeOK = code => typeof code === 'string' && /^\d{6}$/.test(code);
  function run(action, errorKey = 'unavailable') {
    if (active || logout) return Promise.resolve(false);
    const e = epoch;
    const op = {}; active = op; set({ busy: true, error: '' });
    op.promise = (async () => {
      try { await action(e); check(e); return true; }
      catch (err) { if (err !== stale && e === epoch) set({ error: errorKey }); return false; }
      finally { if (active === op) { active = null; if (e === epoch) set({ busy: false }); } }
    })();
    return op.promise;
  }
  async function inspect(e) {
    const who = await adapter.identity(); check(e);
    if (!who?.id) { actor = null; clear('signed-out'); return; }
    if (actor && actor !== who.id) { actor = null; clear('signed-out'); return; }
    actor = who.id;
    const levels = await adapter.assurance(); check(e);
    if (!levels || !['aal1','aal2'].includes(levels.current) || !['aal1','aal2'].includes(levels.next)) { clear('blocked'); return; }
    if (levels.current === 'aal2' && levels.next !== 'aal2') { clear('reauth'); return; }
    const eligible = await adapter.isEligible(actor); check(e);
    if (eligible !== true) { clear('denied'); return; }
    if (levels.current === 'aal2') {
      const allowed = await adapter.authorize(actor); check(e);
      if (allowed !== true) { clear('denied'); return; }
      clear('ready'); return;
    }
    const factors = await adapter.listFactors(); check(e);
    if (!Array.isArray(factors)) { clear('blocked'); return; }
    const verified = factors.filter(f => f?.type === 'totp' && f.status === 'verified' && typeof f.id === 'string' && f.id).map(f => ({ id: f.id, label: f.label || 'TOTP' }));
    if (levels.next === 'aal2' && !verified.length) { clear('blocked'); return; }
    if (levels.next === 'aal1' && verified.length) { clear('blocked'); return; }
    set({ phase: verified.length ? 'challenge' : 'enroll', factors: verified, enrollment: null, error: '' });
  }
  const login = credentials => run(async e => { actor = null; clear('checking'); set({ busy: true }); await adapter.signIn(credentials); check(e); mustReauth = false; await inspect(e); }, 'sign-in-failed');
  const restore = () => mustReauth ? Promise.resolve(false) : run(async e => { clear('checking'); set({ busy: true }); await inspect(e); });
  const enroll = () => {
    if (state.phase !== 'enroll') return Promise.resolve(false);
    return run(async e => {
      const result = await adapter.enroll(); check(e);
      if (!result || typeof result.id !== 'string' || !result.id || typeof result.secret !== 'string' || !result.secret) throw Error('invalid enrollment');
      set({ phase: 'enrollment', enrollment: { id: result.id, secret: result.secret }, factors: [] });
    }, 'enroll-failed');
  };
  const verify = (factorId, code) => {
    const allowed = state.phase === 'challenge' ? state.factors.some(f => f.id === factorId) : state.phase === 'enrollment' && state.enrollment?.id === factorId;
    if (!allowed || !codeOK(code)) { set({ error: 'invalid-code' }); return Promise.resolve(false); }
    return run(async e => {
      const originalActor = actor;
      await adapter.verify(factorId, code); check(e);
      // Discard the enrollment secret as soon as verification succeeds.
      clear('checking'); set({ busy: true });
      const who = await adapter.identity(); check(e);
      if (!who?.id || who.id !== originalActor) { actor = null; clear('signed-out'); return; }
      await inspect(e);
      if (state.phase !== 'ready') set({ error: 'verification-not-authorized' });
    }, 'verify-failed');
  };
  const cancelEnrollment = () => {
    if (state.phase !== 'enrollment') return Promise.resolve(false);
    return run(async e => { const id = state.enrollment.id; await adapter.cancelEnrollment(id); check(e); clear('checking'); set({ busy: true }); await inspect(e); }, 'cancel-failed');
  };
  function signOut() {
    if (logout) return logout;
    // Close visible access immediately; wait for the old auth request before signing out.
    // This prevents a late sign-in/verify response from recreating a session after logout.
    epoch++; actor = null; mustReauth = true; const previous = active?.promise;
    clear('signed-out'); set({ busy: true });
    logout = (async () => {
      if (previous) await previous;
      try { await adapter.signOut(); return true; }
      catch { set({ error: 'sign-out-unconfirmed' }); return false; }
      finally { logout = null; set({ busy: false }); }
    })();
    return logout;
  }
  return Object.freeze({ getState: clone, login, restore, enroll, verify, cancelEnrollment, signOut });
}
