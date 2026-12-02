import { startGameServer } from '../src/http-server';
import { makeStore } from './store-fixture';
import { verifySession } from './session-fixture';

await startGameServer(makeStore(), { verifySession });
