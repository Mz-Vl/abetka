import { describe, expect, it } from 'vitest';
import { THEMES, THEME_COLOR, resolveTheme } from '../../js/ui/theme.js';

describe('theme: what is shown', () => {
  it('«as the system» follows the system; light and dark are kept whatever the system says', () => {
    expect(THEMES).toEqual(['auto', 'light', 'dark']);
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    // anything else is «as the system»
    expect(resolveTheme(undefined, true)).toBe('dark');
    expect(resolveTheme('green', false)).toBe('light');
  });

  it('the browser bar takes the colour of the board', () => {
    expect(THEME_COLOR).toEqual({ light: '#f7f8f6', dark: '#1d3b2f' });
  });
});
