/** Minimaler Supabase-Client über fetch (GoTrue + PostgREST). Nur der öffentliche anon-Schlüssel wird verwendet; Passwörter gehen ausschließlich per HTTPS an Supabase und werden nie gespeichert. */
const LS = (k: string, v?: string | null) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* kein Speicher */ } return null; };
export interface CloudConfig { url: string; key: string }
const b64 = (s: string) => { try { return JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))); } catch { return null; } };
/** Verweigert privilegierte Schlüssel (service_role) und unsichere Adressen. */
export function checkConfig(url: string, key: string): string | null {
  let u: URL; try { u = new URL(url); } catch { return 'Ungültige Cloud-Adresse'; }
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) return 'Die Cloud-Adresse muss mit https:// beginnen';
  if (u.username || u.password || u.search || u.hash) return 'Ungültige Cloud-Adresse';
  const claims = key.split('.').length === 3 ? b64(key.split('.')[1]) : null;
  if (claims?.role === 'service_role') return 'Dies ist ein privilegierter Schlüssel (service_role) und wird nicht akzeptiert. Verwende ausschließlich den öffentlichen anon-Schlüssel.';
  if (key.length < 20 || /\s/.test(key)) return 'Ungültiger Schlüssel';
  return null;
}
export function cloudConfig(): CloudConfig | null {
  const url = ((import.meta as any).env?.VITE_SUPABASE_URL as string | undefined) || LS('nam.cloud.url') || '';
  const key = ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined) || LS('nam.cloud.key') || '';
  return url && key && !checkConfig(url, key) ? { url: url.replace(/\/$/, ''), key } : null;
}
export const saveCloudConfig = (url: string, key: string) => { const e = checkConfig(url.trim(), key.trim()); if (e) return e; LS('nam.cloud.url', url.trim()); LS('nam.cloud.key', key.trim()); return null; };
export interface Session { access: string; refresh: string; exp: number; uid: string; email: string }
export const loadSession = (): Session | null => { try { const s = JSON.parse(LS('nam.cloud.session') || 'null'); return s?.access && s?.refresh && s?.uid ? s : null; } catch { return null; } };
export const storeSession = (s: Session | null) => LS('nam.cloud.session', s ? JSON.stringify(s) : null);
const GERMAN: Record<string, string> = {
  invalid_credentials: 'E-Mail oder Passwort ist falsch.', email_not_confirmed: 'Bitte bestätige zuerst deine E-Mail-Adresse (Link in der Bestätigungsmail).', user_already_exists: 'Für diese E-Mail gibt es bereits ein Konto.',
  weak_password: 'Das Passwort ist zu schwach (mindestens 8 Zeichen).', over_email_send_rate_limit: 'Zu viele E-Mails angefordert. Bitte später erneut versuchen.', over_request_rate_limit: 'Zu viele Anfragen. Bitte kurz warten.',
  validation_failed: 'Bitte eine gültige E-Mail-Adresse eingeben.', same_password: 'Das neue Passwort muss sich vom alten unterscheiden.', signup_disabled: 'Registrierung ist derzeit deaktiviert.', session_not_found: 'Sitzung abgelaufen. Bitte erneut anmelden.',
  email_address_invalid: 'Diese E-Mail-Adresse wird nicht akzeptiert.',
};
export class CloudError extends Error { constructor(msg: string, readonly code = '', readonly status = 0, readonly offline = false) { super(msg); } }
async function raw(cfg: CloudConfig, path: string, init: RequestInit & { token?: string } = {}) {
  const headers: Record<string, string> = { apikey: cfg.key, 'content-type': 'application/json', ...(init.headers as Record<string, string> | undefined) };
  if (init.token) headers.authorization = 'Bearer ' + init.token;
  let res: Response; try { res = await fetch(cfg.url + path, { ...init, headers, signal: AbortSignal.timeout(15000) }); } catch { throw new CloudError('Keine Verbindung zur Cloud. Dein Spielstand bleibt lokal gespeichert.', 'offline', 0, true); }
  const text = await res.text(); let body: any = null; try { body = text ? JSON.parse(text) : null; } catch { /* kein JSON */ }
  if (!res.ok) { const code = String(body?.error_code ?? body?.code ?? ''); throw new CloudError(GERMAN[code] ?? (res.status === 401 ? 'Sitzung abgelaufen. Bitte erneut anmelden.' : res.status === 429 ? GERMAN.over_request_rate_limit : 'Cloud-Fehler (' + res.status + ')' + (body?.msg || body?.message ? ': ' + String(body.msg || body.message).slice(0, 120) : '')), code, res.status); }
  return body;
}
const toSession = (b: any): Session => ({ access: b.access_token, refresh: b.refresh_token, exp: Date.now() + (Number(b.expires_in) || 3600) * 1000, uid: b.user?.id, email: b.user?.email });
export const auth = {
  async signUp(cfg: CloudConfig, email: string, password: string) { const b = await raw(cfg, '/auth/v1/signup?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { method: 'POST', body: JSON.stringify({ email, password }) }); return { session: b?.access_token ? toSession(b) : null, needsConfirm: !b?.access_token }; },
  async signIn(cfg: CloudConfig, email: string, password: string) { return toSession(await raw(cfg, '/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) })); },
  async refresh(cfg: CloudConfig, s: Session) { return toSession(await raw(cfg, '/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh }) })); },
  async signOut(cfg: CloudConfig, s: Session) { try { await raw(cfg, '/auth/v1/logout', { method: 'POST', token: s.access }); } catch { /* lokal trotzdem abmelden */ } },
  async recover(cfg: CloudConfig, email: string) { await raw(cfg, '/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { method: 'POST', body: JSON.stringify({ email }) }); },
  async resend(cfg: CloudConfig, email: string) { await raw(cfg, '/auth/v1/resend', { method: 'POST', body: JSON.stringify({ type: 'signup', email }) }); },
  async setPassword(cfg: CloudConfig, token: string, password: string) { await raw(cfg, '/auth/v1/user', { method: 'PUT', token, body: JSON.stringify({ password }) }); },
};
export const db = {
  list: (cfg: CloudConfig, s: Session) => raw(cfg, '/rest/v1/cloud_characters?select=char_id,rev,checksum,schema_ver,payload,device_id,updated_at&order=updated_at.desc', { token: s.access }) as Promise<{ char_id: string; rev: number; checksum: string; schema_ver: number; payload: any; device_id: string; updated_at: string }[]>,
  push: (cfg: CloudConfig, s: Session, a: { id: string; base: number; payload: unknown; sum: string; device: string; schema: number }) =>
    raw(cfg, '/rest/v1/rpc/cloud_push_character', { method: 'POST', token: s.access, body: JSON.stringify({ p_char_id: a.id, p_base_rev: a.base, p_payload: a.payload, p_checksum: a.sum, p_device: a.device, p_schema: a.schema }) }) as Promise<{ ok: boolean; conflict?: boolean; unchanged?: boolean; rev: number }>,
  remove: (cfg: CloudConfig, s: Session, id: string) => raw(cfg, '/rest/v1/cloud_characters?char_id=eq.' + encodeURIComponent(id), { method: 'DELETE', token: s.access }),
};
/** Auswertung von Bestätigungs-/Wiederherstellungslinks (#access_token=…&type=…). */
export function consumeAuthHash(): { type: string; token: string; refresh: string } | null {
  const h = location.hash.replace(/^#/, ''); if (!h.includes('access_token=')) return null;
  const q = new URLSearchParams(h); history.replaceState(null, '', location.pathname + location.search);
  return { type: q.get('type') || '', token: q.get('access_token') || '', refresh: q.get('refresh_token') || '' };
}
export const deviceId = () => { let d = LS('nam.cloud.device'); if (!d) { d = 'dev-' + crypto.getRandomValues(new Uint32Array(3)).join('').slice(0, 20); LS('nam.cloud.device', d); } return d; };
export { LS };
