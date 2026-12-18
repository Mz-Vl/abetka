import { afterEach, describe, expect, it, vi } from 'vitest';

/** A tiny window + document: listeners by type, and a readyState. */
function fakeBrowser(readyState = 'loading') {
  const listeners = {};
  const target = () => ({
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
  });
  globalThis.window = target();
  globalThis.document = { readyState };
  return { fire: (type) => (listeners[type] || []).splice(0).forEach((fn) => fn()), listeners };
}

async function load() {
  vi.resetModules();
  return import('../../js/utils/after-startup.js');
}

describe('afterStartup', () => {
  afterEach(() => {
    delete globalThis.window;
    delete globalThis.document;
    vi.useRealTimers();
  });

  it('runs at once outside a browser', async () => {
    const { afterStartup } = await load();
    const fn = vi.fn();
    afterStartup(fn);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('waits for the page load and then a moment more', async () => {
    vi.useFakeTimers();
    const page = fakeBrowser('loading');
    const { afterStartup, STARTUP_DELAY_MS } = await load();
    const fn = vi.fn();
    afterStartup(fn);
    vi.advanceTimersByTime(STARTUP_DELAY_MS * 5);
    expect(fn).not.toHaveBeenCalled();
    page.fire('load');
    vi.advanceTimersByTime(STARTUP_DELAY_MS - 1);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a first tap ends the waiting at once, and later work runs at once', async () => {
    vi.useFakeTimers();
    const page = fakeBrowser('complete');
    const { afterStartup } = await load();
    const first = vi.fn();
    const second = vi.fn();
    afterStartup(first);
    afterStartup(second);
    page.fire('pointerdown');
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    const later = vi.fn();
    afterStartup(later);
    expect(later).toHaveBeenCalledTimes(1);
    vi.runAllTimers(); // the load timer finds nothing left to run
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('listens for taps, clicks and keys only once each', async () => {
    const page = fakeBrowser('complete');
    const { afterStartup } = await load();
    afterStartup(() => {});
    afterStartup(() => {});
    expect(Object.keys(page.listeners).sort()).toEqual(['keydown', 'pointerdown', 'touchstart']);
    expect(page.listeners.pointerdown).toHaveLength(1);
  });
});
