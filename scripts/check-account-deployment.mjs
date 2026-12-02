const { VITE_DEFAULT_SERVER, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = process.env;
if (!VITE_DEFAULT_SERVER || !VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
  throw new Error('NAM_SERVER_URL, NAM_SUPABASE_URL und NAM_SUPABASE_ANON_KEY müssen gesetzt sein.');
}
const key = VITE_SUPABASE_ANON_KEY;
let publicKey = key.startsWith('sb_publishable_');
if (!publicKey) {
  try { publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role === 'anon'; }
  catch { /* Kein gültiger öffentlicher Schlüssel. */ }
}
if (!publicKey) throw new Error('NAM_SUPABASE_ANON_KEY muss ein öffentlicher Supabase-Schlüssel sein.');

const server = new URL(VITE_DEFAULT_SERVER);
const supabase = new URL(VITE_SUPABASE_URL);
if (server.protocol !== 'wss:' || supabase.protocol !== 'https:') {
  throw new Error('Für die Veröffentlichung sind WSS und HTTPS erforderlich.');
}
const health = new URL('/health', server);
health.protocol = 'https:';
const auth = await fetch(new URL('/auth/v1/settings', supabase), {
  headers: { apikey: key },
  signal: AbortSignal.timeout(10000),
});
if (!auth.ok) throw new Error('Supabase Auth antwortet mit HTTP ' + auth.status + '.');
const settings = await auth.json();
if (!settings.external?.email || settings.disable_signup || settings.mailer_autoconfirm) {
  throw new Error('Supabase Auth benötigt E-Mail-Anmeldung, Registrierung und Bestätigung.');
}
const probe = await fetch(new URL('/auth/v1/token?grant_type=password', supabase), {
  method: 'POST',
  headers: { apikey: key, 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'deployment-check@example.invalid', password: crypto.randomUUID() }),
  signal: AbortSignal.timeout(10000),
});
const denial = await probe.json();
if (probe.status !== 400 || denial.error_code !== 'invalid_credentials') {
  throw new Error('Supabase Auth: unerwartete Antwort auf ungültige Anmeldung (HTTP ' + probe.status + ').');
}
console.log('Supabase Auth: E-Mail-Konfiguration und Ablehnung ungültiger Anmeldedaten geprüft.');

const deadline = Date.now() + 120_000;
let detail = '';
do {
  try {
    const game = await fetch(health, { signal: AbortSignal.timeout(25_000) });
    const status = game.ok ? await game.json() : {};
    if (status.ok && status.accountSystem === 'supabase' && status.store === 'postgres' && status.cutoverReady) {
      console.log('Render: Supabase-Spielserver und private PostgreSQL-Speicherung bereit.');
      break;
    }
    detail = game.ok ? 'Supabase-Spielserver oder Produktionsschnitt noch nicht bereit' : 'HTTP ' + game.status;
  } catch (error) {
    detail = error.message;
  }
  if (Date.now() >= deadline) throw new Error('Render /health: ' + detail);
  await new Promise(resolve => setTimeout(resolve, 5_000));
} while (true);
