import { createHash, randomBytes } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32

/** 26-char ULID: 10 chars of ms timestamp + 16 random chars. Sortable by creation time. */
export function ulid(now = Date.now()): string {
  let time = '';
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = ALPHABET[t % 32] + time;
    t = Math.floor(t / 32);
  }
  const bytes = randomBytes(16);
  let rand = '';
  for (let i = 0; i < 16; i++) rand += ALPHABET[bytes[i] % 32];
  return time + rand;
}

export const newScarId = (now?: number) => `scar_${ulid(now)}`;

/** Same input, same id: two racing saves of one scar write the same row instead of two. */
export function stableScarId(key: string): string {
  const h = createHash('sha256').update(key).digest();
  let out = '';
  for (let i = 0; i < 26; i++) out += ALPHABET[h[i] % 32];
  return `scar_${out}`;
}
