import { startGameServer } from './http-server';
import { makeAccountStore } from './store-node';
import { createSessionVerifier } from './supabase-auth';

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase-Authentifizierung ist nicht konfiguriert.');
  const store = makeAccountStore();
  const verifySession = createSessionVerifier(url, key, (userId, sessionId) => store.sessionExists(userId, sessionId));
  await startGameServer(store, { verifySession }, () => store.legacyStorageRetired());
}

main().catch(error => { console.error(error); process.exit(1); });
