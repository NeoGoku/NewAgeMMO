import { startGameServer } from '../src/http-server';
import { makeStore } from './store-fixture';

// Browser flow fixture: accepts the unsigned JWTs issued by the stubbed Supabase endpoints in apps/web/tests/game-flow.mjs.
await startGameServer(makeStore(), {
  verifySession: async token => {
    try {
      const c = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
      if (!c.sub || c.exp * 1000 < Date.now()) return;
      return { id: c.sub, name: c.email, created: 0 };
    } catch { return; }
  },
});
