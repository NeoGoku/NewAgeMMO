import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { serverHttpUrl } from './net';

const url = import.meta.env?.VITE_SUPABASE_URL;
const key = import.meta.env?.VITE_SUPABASE_ANON_KEY;
export const accountStorage = 'nam.auth.v2';

export let supabase: SupabaseClient | null = null;

/** Die Sitzung bleibt im Gerätespeicher und wird automatisch erneuert, bis sich die Spielerin ausdrücklich abmeldet. */
export function initializeAccountClient() {
  if (!url || !key || supabase) return;
  supabase = createClient(url, key, {
    auth: { storageKey: accountStorage, flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
}

export const PASSWORD_MIN = 6;
export interface AccountReply { err?: string; codes?: string[]; session?: { access_token: string; refresh_token: string } }
/** Registrierung, Anmeldung, Wiederherstellung und Codes laufen über den Spielserver (kein E-Mail-Versand). */
export async function accountRequest(route: 'register' | 'login' | 'recover' | 'codes', body: Record<string, unknown>, token?: string): Promise<AccountReply> {
  try {
    const response = await fetch(serverHttpUrl() + '/api/account/' + route, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20000),
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    return response.ok ? data : { err: data.err || 'Die Kontoanfrage konnte nicht abgeschlossen werden.' };
  } catch {
    return { err: 'Der Spielserver ist nicht erreichbar. Bitte versuche es gleich erneut.' };
  }
}
