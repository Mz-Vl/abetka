/** Ukrainian plural form: pluralUk(1, ['раз', 'рази', 'разів']) → 'раз', 3 → 'рази', 5 → 'разів', 21 → 'раз' */
export function pluralUk(n, [one, few, many]) {
  const d = Math.abs(n) % 10, h = Math.abs(n) % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

/**
 * A whole number as Ukrainian writes it, the thousands apart: numberUk(12345) → '12 345' (a no-break space), as
 * n.toLocaleString('uk-UA') does — without it: its first call loads the locale data (≈40 ms on a slow phone).
 */
export function numberUk(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
}
