import { kvs } from '@forge/kvs';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const SECRET_KEY = 'bridge-secret';

export const getBridgeSecret = () => kvs.getSecret<string>(SECRET_KEY);

export async function rotateBridgeSecret(): Promise<string> {
  const secret = randomBytes(32).toString('base64url');
  await kvs.setSecret(SECRET_KEY, secret);
  return secret;
}

/** Constant-time compare of two strings of any length. */
export function safeEqual(a: string, b: string): boolean {
  const h = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
}
