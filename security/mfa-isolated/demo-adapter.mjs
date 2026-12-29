// Synthetic only. No Supabase SDK, fetch, passwords, real OTPs, accounts or storage.
export function createDemoAdapter() {
  let actor = null, level = 'aal1', verified = false, pending = null, allowed = false;
  let n = 0;
  return {
    async signIn({ scenario }) { actor = 'synthetic'; allowed = scenario !== 'unauthorized'; verified = scenario === 'existing'; level = 'aal1'; pending = null; },
    async identity() { return actor ? { id: actor } : null; },
    async assurance() { return { current: level, next: verified ? 'aal2' : 'aal1' }; },
    async isEligible() { return allowed; },
    async authorize() { return allowed && level === 'aal2' && verified; },
    async listFactors() { return verified ? [{ id: 'synthetic-verified', type: 'totp', status: 'verified', label: 'Demo TOTP' }] : []; },
    async enroll() { if (!actor || verified || !allowed) throw Error('denied'); pending = 'synthetic-pending-' + ++n; return { id: pending, secret: 'DEMO — NOT A REAL TOTP SECRET' }; },
    async verify(factorId, code) { if (!actor || !allowed || code !== '123456' || !(factorId === pending || (verified && factorId === 'synthetic-verified'))) throw Error('invalid demo code'); verified = true; level = 'aal2'; pending = null; },
    async cancelEnrollment(id) { if (pending !== id) throw Error('not pending'); pending = null; },
    async signOut() { actor = null; level = 'aal1'; pending = null; }
  };
}
