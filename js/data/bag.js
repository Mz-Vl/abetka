/**
 * A «bag» of items to draw from: every item comes out once before any comes out again, so a child does not see the
 * same words round after round. Pure: the caller keeps `seen` (the keys drawn in the current pass).
 *
 * keys  — the keys of the items that can be drawn now (other keys in `seen` are kept for another letter set);
 * n     — how many to draw (fewer when there are fewer keys);
 * avoid — a key not to draw when there is another one (the last item shown);
 * returns { picked: keys in the order drawn, seen: the new `seen` }.
 */
export function drawFromBag(keys, seen = [], n = 1, rnd = Math.random, avoid = null) {
  const now = [...new Set(keys)];
  const inPass = new Set(seen.filter((k) => now.includes(k)));
  const picked = [];
  const take = (from) => {
    let pool = from.filter((k) => !picked.includes(k));
    while (picked.length < n && pool.length) {
      const choices = pool.length > 1 ? pool.filter((k) => k !== avoid) : pool;
      const k = choices[Math.floor(rnd() * choices.length)];
      picked.push(k);
      pool = pool.filter((x) => x !== k);
    }
  };
  take(now.filter((k) => !inPass.has(k)));
  let kept = seen.filter((k) => !picked.includes(k));
  if (picked.length < n) {
    // the bag is empty: a new pass over all the keys (those just drawn are not drawn again in this round),
    // first those that came out earliest in the last pass — the last ones were seen a moment ago.
    // The whole round counts in the new pass: what was just shown does not come back first.
    const recent = seen.filter((k) => now.includes(k)).slice(-n);
    kept = seen.filter((k) => !now.includes(k));
    take(now.filter((k) => !recent.includes(k)));
    take(now);
    return { picked, seen: [...kept, ...picked] };
  }
  return { picked, seen: [...kept, ...picked] };
}

/** The share of a round given to favoured items (the child's hard sounds, see «Вимова»), when there are enough. */
export const FAVOR_SHARE = 0.5;

/**
 * n items drawn so that about FAVOR_SHARE of them are favoured ones (isFav), the rest from the others, in a random
 * order. One item: favoured with that chance. With no favoured items, or only those, just n drawn.
 * draw — (list, k, avoid) → k of the list (the bag); it is asked for the favoured ones, then the others, then (when
 * there were too few others) the favoured ones again.
 */
export function drawFavored(items, n, isFav, draw, rnd = Math.random, avoid = null) {
  const fav = items.filter(isFav);
  if (!fav.length || fav.length === items.length || n <= 0) return draw(items, n, avoid);
  const want = n === 1 ? (rnd() < FAVOR_SHARE ? 1 : 0) : Math.min(fav.length, Math.ceil(n * FAVOR_SHARE));
  const picked = want ? draw(fav, want, avoid) : [];
  const others = items.filter((it) => !fav.includes(it));
  picked.push(...draw(others, Math.min(n - picked.length, others.length), avoid));
  if (picked.length < n) picked.push(...draw(fav.filter((it) => !picked.includes(it)), n - picked.length, avoid));
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  return picked;
}

/** Is this text (a syllable, word or sentence) made with one of the sounds: «шапка» for ['ш']. */
export const hasSound = (text, sounds) => [...String(text).toLowerCase()].some((ch) => sounds.includes(ch));
