// Staging only. Never imported by the synthetic demo. No credentials included.
const STAGING = 'https://ymxpbkviadypsvahrqwt.supabase.co';
function unwrap(result) { if (!result || result.error) throw Error('auth operation failed'); return result.data; }
export function createStagingMfaAdapter({ client, eligible, authorize }) {
  if (!client || client.supabaseUrl !== STAGING || typeof eligible !== 'function' || typeof authorize !== 'function') throw Error('isolated client and server authorization required');
  const auth = client.auth;
  if (!auth?.mfa) throw Error('MFA API unavailable');
  async function identity() { const data = unwrap(await auth.getUser()); return data?.user?.id ? { id: data.user.id } : null; }
  async function assurance() { const data = unwrap(await auth.mfa.getAuthenticatorAssuranceLevel()); return { current: data?.currentLevel, next: data?.nextLevel }; }
  async function listFactors() {
    const data = unwrap(await auth.mfa.listFactors());
    if (!Array.isArray(data?.all)) throw Error('invalid factor list');
    return data.all.map(f => ({ id: f.id, type: f.factor_type, status: f.status, label: f.friendly_name || 'TOTP' }));
  }
  return Object.freeze({
    identity, assurance, listFactors,
    async signIn({ email, password }) { unwrap(await auth.signInWithPassword({ email, password })); },
    async isEligible(id) { return (await eligible(client, id)) === true; },
    async authorize(id) { return (await authorize(client, id)) === true; },
    async enroll() { const data = unwrap(await auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Echoes admin' })); return { id: data.id, secret: data.totp?.secret }; },
    async verify(factorId, code) { unwrap(await auth.mfa.challengeAndVerify({ factorId, code })); },
    async cancelEnrollment(factorId) {
      // Never remove an existing verified factor as part of a cancelled enrollment.
      const data = unwrap(await auth.mfa.listFactors());
      const factor = data.all?.find(f => f.id === factorId);
      if (!factor || factor.status !== 'unverified' || factor.factor_type !== 'totp') throw Error('not a pending TOTP factor');
      unwrap(await auth.mfa.unenroll({ factorId }));
    },
    async signOut() { unwrap(await auth.signOut({ scope: 'local' })); }
  });
}
