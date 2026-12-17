import { describe, expect, it, vi } from 'vitest';
import { OFFLINE_TEXT, initialOfflineState, isPublished, setupOffline } from '../../js/ui/offline.js';

describe('isPublished', () => {
  it.each([
    ['https://mz-vl.github.io/abetka/js/ui/offline.js?v=905a032abcde', true],
    ['http://localhost:8080/js/ui/offline.js', false],
    ['http://localhost:8080/js/ui/offline.js?v=', false],
    ['http://localhost:8080/js/ui/offline.js?x=1&v=abc', true],
  ])('%s → %s', (url, published) => {
    expect(isPublished(url)).toBe(published);
  });
});

describe('initialOfflineState', () => {
  it('a browser without service workers', () => {
    expect(initialOfflineState({ hasServiceWorker: false, published: true })).toBe('unsupported');
  });
  it('development', () => {
    expect(initialOfflineState({ hasServiceWorker: true, published: false })).toBe('dev');
  });
  it('the published site starts saving', () => {
    expect(initialOfflineState({ hasServiceWorker: true, published: true })).toBe('saving');
  });
});

describe('setupOffline', () => {
  const el = () => ({ textContent: '', dataset: {} });

  it('registers sw.js on the published site and says "ready" when the worker is active', async () => {
    let activate;
    const nav = { serviceWorker: { register: vi.fn(() => Promise.resolve()), ready: new Promise((r) => { activate = r; }) } };
    const status = el();
    setupOffline(status, { moduleUrl: 'https://x/js/ui/offline.js?v=1', nav });
    expect(nav.serviceWorker.register).toHaveBeenCalledWith('sw.js');
    expect(status).toEqual({ textContent: OFFLINE_TEXT.saving, dataset: { state: 'saving' } });
    activate();
    await Promise.resolve();
    expect(status.dataset.state).toBe('ready');
  });

  it('says so when it could not register', async () => {
    const nav = { serviceWorker: { register: () => Promise.reject(new Error('no')), ready: new Promise(() => {}) } };
    const status = el();
    setupOffline(status, { moduleUrl: 'https://x/a.js?v=1', nav });
    await new Promise((r) => setTimeout(r, 0));
    expect(status).toEqual({ textContent: OFFLINE_TEXT.error, dataset: { state: 'error' } });
  });

  it('registers nothing in development or without service workers', () => {
    const register = vi.fn();
    const dev = el();
    setupOffline(dev, { moduleUrl: 'http://localhost/a.js', nav: { serviceWorker: { register } } });
    expect(dev.dataset.state).toBe('dev');
    const old = el();
    setupOffline(old, { moduleUrl: 'https://x/a.js?v=1', nav: {} });
    expect(old.dataset.state).toBe('unsupported');
    expect(register).not.toHaveBeenCalled();
  });

  it('works without the status element', () => {
    expect(() => setupOffline(null, { moduleUrl: 'http://localhost/a.js', nav: {} })).not.toThrow();
  });
});
