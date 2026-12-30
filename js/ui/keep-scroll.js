/**
 * The page does not jump up under a child scrolled to its end when something on it gets shorter (a hint of three lines
 * becomes one, «Далі» goes away, a panel folds): the browser would pull the page up by as much — a jump the child did
 * not ask for, often just as they reach for a button. Then the container keeps the height that holds the page where it
 * was (min-height), until the next route (`release`), when the page starts anew.
 *
 * How: the scroll and the page height are remembered. When the page gets shorter and the scroll has gone up to its new
 * end — the browser pulled it up, the child did not scroll — the container is made taller by the difference and the
 * scroll is put back, before the next paint (from the scroll event of that pull, or the ResizeObserver of the
 * container, whichever comes first): the child sees nothing move.
 */
export function keepScrollOnShrink(root) {
  const doc = document.documentElement;
  let lastY = window.scrollY;
  let lastH = doc.scrollHeight;
  let resting = true; // false from a route change until the new page is laid out and scrolled to its start
  const look = () => {
    const y = window.scrollY;
    const h = doc.scrollHeight;
    const pulled = resting && h < lastH && y < lastY - 0.5 && y >= h - window.innerHeight - 1;
    if (pulled) {
      root.style.minHeight = `${root.offsetHeight + Math.ceil(lastY - y)}px`;
      window.scrollTo({ top: lastY, behavior: 'instant' });
      lastH = doc.scrollHeight;
      return;
    }
    lastY = y;
    lastH = h;
  };
  window.addEventListener('scroll', look, { passive: true });
  new ResizeObserver(look).observe(root);
  return {
    /** A new route: the held height goes, and nothing is held until the new page has been drawn. */
    release() {
      resting = false;
      root.style.minHeight = '';
      requestAnimationFrame(() => requestAnimationFrame(() => { resting = true; lastY = window.scrollY; lastH = doc.scrollHeight; }));
    },
  };
}
