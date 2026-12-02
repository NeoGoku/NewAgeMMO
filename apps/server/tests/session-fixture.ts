import type { Account } from '../src/state';

export async function verifySession(token: string): Promise<Account | undefined> {
  const name = token.split(':')[0];
  if (!/^[a-z0-9_]{3,30}$/i.test(name)) return;
  return { name, id: name.toLowerCase(), created: 0 };
}
