import { createHash } from 'node:crypto';

const sha = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);

/** Turns a snapshot into compact hashes: one per letter and one per word. */
export function hashSnapshot(snap) {
  const out = { letters: {}, words: {} };
  for (const [k, v] of Object.entries(snap.letters)) out.letters[k] = sha(v);
  for (const [k, v] of Object.entries(snap.words)) out.words[k] = sha(v);
  return out;
}
