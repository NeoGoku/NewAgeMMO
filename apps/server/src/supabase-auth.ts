import type { Account } from './state';

/** Auth service or session lookup unavailable: the token could not be judged, so it must not be treated as revoked. */
export class AuthUnavailableError extends Error {}

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function createSessionVerifier(
  url: string,
  publicKey: string,
  sessionAccount: (userId: string, sessionId: string) => Promise<{ username: string; legacyEmail?: string } | null>,
  request = fetch,
) {
  const endpoint = new URL('/auth/v1/user', url);
  if (endpoint.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(endpoint.hostname)) {
    throw new Error('Supabase Auth benötigt HTTPS.');
  }
  return async (token: string): Promise<Account | undefined> => {
    if (!token || token.length > 12000) return;
    let claims: { session_id?: string; sub?: string; exp?: number };
    try { claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')); }
    catch { return; }
    if (!claims || !UUID.test(claims.session_id ?? '') || !claims.exp || claims.exp <= Date.now() / 1000) return;
    // The claims become usable only after GoTrue validates the exact bearer token.
    let response: Response;
    try {
      response = await request(endpoint, {
        headers: { apikey: publicKey, authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(6000),
      });
    } catch { throw new AuthUnavailableError('Anmeldedienst nicht erreichbar'); }
    if (response.status >= 500 || response.status === 429 || response.status === 408) throw new AuthUnavailableError('Anmeldedienst überlastet');
    if (!response.ok) return;
    const user = await response.json();
    if (user.id !== claims.sub || !UUID.test(user.id) || user.is_anonymous) return;
    let account: { username: string; legacyEmail?: string } | null;
    try { account = await sessionAccount(user.id, claims.session_id!); }
    catch { throw new AuthUnavailableError('Sitzungsdatenbank nicht erreichbar'); }
    // Nur über den Spielserver registrierte (oder übernommene) Konten mit gültiger Sitzung.
    if (!account) return;
    return { id: user.id, name: account.username, ...(account.legacyEmail ? { email: account.legacyEmail } : {}), created: Date.parse(user.created_at) };
  };
}
