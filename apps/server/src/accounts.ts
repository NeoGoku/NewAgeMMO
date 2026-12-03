import crypto from 'node:crypto';

/** Benutzername/Passwort-Konten auf Supabase Auth. Der Spielserver verwaltet die Zuordnung Benutzername → Auth-Konto selbst;
 * Supabase erhält eine unzustellbare Platzhalteradresse (`.invalid`), E-Mail wird nie verwendet. */
export const USERNAME_RE = /^[A-Za-z0-9_.-]{3,20}$/;
export const PASSWORD_MIN = 6;       // Kleinster von GoTrue unterstützter Wert.
export const PASSWORD_MAX = 72;      // bcrypt-Grenze.
export const CODE_COUNT = 6;
export const SYNTHETIC_DOMAIN = 'nam-account.invalid';

export class AccountError extends Error { constructor(message: string, readonly status = 400) { super(message); } }
export class AuthUnavailable extends Error {}

export interface AccountRow { userId: string; username: string; loginEmail: string }
/** Datenbankzugriff; Produktion: PgStore, Test: gleiche Implementierung gegen PostgreSQL mit Auth-Schema-Attrappe. */
export interface AccountDb {
  findByKey(key: string): Promise<AccountRow | null>;
  findByLegacyEmail(email: string): Promise<AccountRow | null>;
  findByUserId(userId: string): Promise<AccountRow | null>;
  createAccount(row: { userId: string; username: string; key: string; email: string; password: string }): Promise<'ok' | 'taken'>;
  replaceCodes(userId: string, hashes: string[]): Promise<void>;
  consumeCode(userId: string, hash: string): Promise<boolean>;
  setPassword(userId: string, password: string): Promise<void>;
  countCodes(userId: string): Promise<number>;
}

export const usernameKey = (name: string) => name.toLowerCase();
export const syntheticEmail = (key: string) => `${key}@${SYNTHETIC_DOMAIN}`;
export const hashCode = (code: string) => crypto.createHash('sha256').update('nam-recovery:' + normalizeCode(code)).digest('hex');
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCodes(): string[] {
  return Array.from({ length: CODE_COUNT }, () => {
    const bytes = crypto.randomBytes(16);
    const raw = Array.from(bytes, b => ALPHABET[b % 32]).join('');
    return raw.match(/.{4}/g)!.join('-');
  });
}

/** Gleitendes Zeitfenster je Schlüssel (Einzelinstanz-Spielserver). */
export class RateLimit {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number, private now = Date.now) {}
  take(key: string): boolean {
    const t = this.now(); const list = (this.hits.get(key) ?? []).filter(x => x > t - this.windowMs);
    if (list.length >= this.max) { this.hits.set(key, list); return false; }
    list.push(t); this.hits.set(key, list);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (!v.some(x => x > t - this.windowMs)) this.hits.delete(k);
    return true;
  }
}

export interface Session { access_token: string; refresh_token: string; expires_in?: number; expires_at?: number; token_type?: string; user?: unknown }

export function createAccountService(db: AccountDb, supabaseUrl: string, anonKey: string, request: typeof fetch = fetch) {
  const tokenUrl = new URL('/auth/v1/token?grant_type=password', supabaseUrl);
  const loginLimit = { ip: new RateLimit(40, 10 * 60e3), name: new RateLimit(8, 10 * 60e3) };
  const registerLimit = new RateLimit(6, 60 * 60e3);
  const recoverLimit = { ip: new RateLimit(10, 60 * 60e3), name: new RateLimit(5, 60 * 60e3) };
  const codeLimit = new RateLimit(5, 10 * 60e3);
  const tooMany = () => new AccountError('Zu viele Versuche. Bitte warte einige Minuten.', 429);
  const badLogin = () => new AccountError('Benutzername oder Passwort ist falsch.', 401);

  const checkPassword = (password: unknown): string => {
    if (typeof password !== 'string' || password.length < PASSWORD_MIN) throw new AccountError(`Das Passwort braucht mindestens ${PASSWORD_MIN} Zeichen.`);
    if (Buffer.byteLength(password) > PASSWORD_MAX) throw new AccountError(`Das Passwort darf höchstens ${PASSWORD_MAX} Zeichen haben.`);
    return password;
  };
  const checkName = (value: unknown): string => {
    const name = typeof value === 'string' ? value.trim() : '';
    if (!USERNAME_RE.test(name)) throw new AccountError('Benutzername: 3–20 Zeichen (Buchstaben, Zahlen, _ . -).');
    return name;
  };
  async function lookup(identifier: unknown): Promise<AccountRow | null> {
    const id = typeof identifier === 'string' ? identifier.trim().slice(0, 200) : '';
    if (!id) return null;
    // Bestehende Konten dürfen sich einmalig weiter mit ihrer früheren E-Mail-Adresse zuordnen lassen.
    return id.includes('@') ? db.findByLegacyEmail(id.toLowerCase()) : db.findByKey(usernameKey(id));
  }
  async function passwordGrant(email: string, password: string): Promise<Session> {
    let response: Response;
    try {
      response = await request(tokenUrl, {
        method: 'POST', headers: { apikey: anonKey, 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(8000),
      });
    } catch { throw new AccountError('Anmeldedienst vorübergehend nicht erreichbar.', 503); }
    if (response.status >= 500 || response.status === 429) throw new AccountError('Anmeldedienst vorübergehend überlastet. Bitte gleich erneut versuchen.', 503);
    if (!response.ok) throw badLogin();
    const session = await response.json() as Session;
    if (!session.access_token || !session.refresh_token) throw new AccountError('Anmeldung fehlgeschlagen.', 502);
    return session;
  }
  async function issueCodes(userId: string): Promise<string[]> {
    const codes = newCodes();
    await db.replaceCodes(userId, codes.map(hashCode));
    return codes;
  }

  return {
    async register(ip: string, body: any) {
      if (!registerLimit.take(ip)) throw tooMany();
      const username = checkName(body?.username); const password = checkPassword(body?.password);
      const key = usernameKey(username);
      const userId = crypto.randomUUID();
      const result = await db.createAccount({ userId, username, key, email: syntheticEmail(key), password });
      if (result === 'taken') throw new AccountError('Dieser Benutzername ist bereits vergeben.', 409);
      const codes = await issueCodes(userId);
      return { session: await passwordGrant(syntheticEmail(key), password), codes };
    },
    async login(ip: string, body: any) {
      const identifier = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
      if (!loginLimit.ip.take(ip) || !loginLimit.name.take(identifier)) throw tooMany();
      const password = typeof body?.password === 'string' && body.password.length <= 200 ? body.password : '';
      const row = await lookup(identifier);
      if (!row || !password) { await new Promise(r => setTimeout(r, 300)); throw badLogin(); }
      return { session: await passwordGrant(row.loginEmail, password) };
    },
    /** Passwort per Wiederherstellungscode zurücksetzen; alle Sitzungen enden, die Codes werden erneuert. */
    async recover(ip: string, body: any) {
      const identifier = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
      if (!recoverLimit.ip.take(ip) || !recoverLimit.name.take(identifier)) throw tooMany();
      const password = checkPassword(body?.password);
      const code = typeof body?.code === 'string' ? body.code : '';
      const row = await lookup(identifier);
      const invalid = new AccountError('Benutzername oder Wiederherstellungscode ist ungültig.', 401);
      if (!row || normalizeCode(code).length !== 16) { await new Promise(r => setTimeout(r, 300)); throw invalid; }
      if (!await db.consumeCode(row.userId, hashCode(code))) throw invalid;
      await db.setPassword(row.userId, password);
      const codes = await issueCodes(row.userId);
      return { session: await passwordGrant(row.loginEmail, password), codes };
    },
    /** Neue Codes für ein angemeldetes Konto; das Passwort wird erneut geprüft. */
    async renewCodes(ip: string, userId: string, body: any) {
      if (!codeLimit.take(userId) || !codeLimit.take(ip)) throw tooMany();
      const row = await db.findByUserId(userId);
      const password = typeof body?.password === 'string' ? body.password.slice(0, 200) : '';
      if (!row || !password) throw badLogin();
      await passwordGrant(row.loginEmail, password);
      return { codes: await issueCodes(userId) };
    },
    countCodes: (userId: string) => db.countCodes(userId),
  };
}
