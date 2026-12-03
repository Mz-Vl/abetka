import { createHash } from 'node:crypto';

const sha = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);

/** Перетворює знімок на компактний набір хешів: окремо для кожної літери й кожного слова. */
export function hashSnapshot(snap) {
  const out = { letters: {}, words: {} };
  for (const [k, v] of Object.entries(snap.letters)) out.letters[k] = sha(v);
  for (const [k, v] of Object.entries(snap.words)) out.words[k] = sha(v);
  return out;
}
