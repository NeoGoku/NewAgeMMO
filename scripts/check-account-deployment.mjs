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
const [game, auth] = await Promise.all([
  fetch(health, { signal: AbortSignal.timeout(20000) }),
  fetch(new URL('/auth/v1/health', supabase), {
    headers: { apikey: VITE_SUPABASE_ANON_KEY },
    signal: AbortSignal.timeout(10000),
  }),
]);
const status = game.ok ? await game.json() : {};
if (status.accountSystem !== 'supabase' || !auth.ok) {
  throw new Error('Der Spielserver mit Supabase Auth oder Supabase Auth selbst ist nicht erreichbar.');
}
if (!status.cutoverReady) throw new Error('Der Produktionsschnitt in Supabase steht aus.');
