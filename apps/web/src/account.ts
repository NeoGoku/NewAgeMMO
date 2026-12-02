import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env?.VITE_SUPABASE_URL;
const key = import.meta.env?.VITE_SUPABASE_ANON_KEY;
export const accountStorage = 'nam.auth.v2';
const hash = new URLSearchParams(globalThis.location?.hash.slice(1));
export const recoveryLink = hash.get('type') === 'recovery' && hash.has('access_token') && hash.has('refresh_token');
export const invalidLink = hash.has('error') || hash.has('error_code');

export let supabase: SupabaseClient | null = null;

export function initializeAccountClient() {
  if (!url || !key || supabase) return;
  supabase = createClient(url, key, {
    auth: {
      storageKey: recoveryLink ? 'nam.auth.recovery' : accountStorage,
      flowType: 'implicit',
      persistSession: !recoveryLink,
      autoRefreshToken: !recoveryLink,
    },
  });
}

export const accountRedirect = () => import.meta.env?.VITE_ACCOUNT_REDIRECT_URL
  || (location.protocol === 'https:' && location.hostname !== 'localhost'
    ? location.origin + location.pathname
    : 'https://neogoku.github.io/NewAgeMMO/');

const errors: Record<string, string> = {
  invalid_credentials: 'E-Mail-Adresse oder Passwort ist falsch.',
  email_not_confirmed: 'Bitte bestätige zuerst deine E-Mail-Adresse.',
  weak_password: 'Das Passwort ist zu schwach.',
  over_email_send_rate_limit: 'Zu viele E-Mails angefordert. Bitte versuche es später erneut.',
  over_request_rate_limit: 'Zu viele Anfragen. Bitte versuche es später erneut.',
  same_password: 'Das neue Passwort muss sich vom bisherigen unterscheiden.',
  otp_expired: 'Der Link ist abgelaufen. Bitte fordere einen neuen an.',
};

export const authError = (error: { code?: string }) => errors[error.code ?? '']
  ?? 'Die Kontoanfrage konnte nicht abgeschlossen werden. Bitte versuche es erneut.';

export function invalidateLegacySaves() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (/^nam\.(token(?:\.|$)|cloud\.|server$)/.test(key)) localStorage.removeItem(key);
    }
  } catch { /* Alte Daten werden auch bei blockiertem Browserspeicher nie gelesen. */ }
}
