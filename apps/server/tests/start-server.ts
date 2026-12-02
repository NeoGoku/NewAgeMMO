import { startGameServer } from '../src/http-server';
import { makeStore } from '../src/store-node';
import { testAuth } from './legacy-auth';

await startGameServer(makeStore(), { testAuth });
