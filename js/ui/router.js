/**
 * App routes (hash-based — works on GitHub Pages with no server config):
 *   #/                       — home, letter picker
 *   #/letter/<letter>/<step> — letter screen; step: upper | lower | forms | game | words
 *   #/math                   — maths: digits (and later the number line and examples)
 *   #/math/<digit>           — one digit: how to write it (0–9)
 *   #/math/count             — counting objects: how many? (1–10 or 11–20)
 *   #/math/neighbors         — neighbours of a number: ? 7 ?
 *   #/math/shapes            — shapes: find all the triangles
 *   #/math/line              — the number line: adding and subtracting within 10 by jumps
 *   #/math/examples          — examples within 10: pick the answer
 *   #/math/compare           — comparing numbers within 10: >, <, =
 *   #/math/bonds             — number bonds within 10: 7 is 5 and 2
 *   #/math/scales            — number bonds on the scales: weights that balance the number
 *   #/math/schulte           — the Schulte table: find 1…9 or 1…16 in order
 *   #/reading                — reading: blending two sounds into a syllable («м» + «а» → «ма»)
 *   #/reading/ladder         — reading: the word ladder, one letter more on each rung («м → ма → мам → мама»)
 *   #/reading/words          — reading: a word by syllables under arcs («со‿ва»), then the whole word
 *   #/reading/pictures       — reading: read a word on your own and find its picture among three
 *   #/reading/sentences      — reading: a short sentence, word by word
 *   #/reading/dictation      — dictation with magnets: the voice says a word, the child builds it from magnet letters
 *   #/reading/one/<syllable>, #/reading/words/<word>, #/reading/ladder/<word> — read one item of a lesson
 *   #/reading/pick           — reading: pick own syllables by a tap or type them in («Свої склади»)
 *   #/reading/pick/words     — reading: pick own words by a tap or type them in («Свої слова»)
 *   #/reading/pick/sentences — reading: pick own sentences by a tap or type them in («Свої речення»)
 *   #/reading/with/<letter>, #/reading/ladder/with/<letter>, #/reading/words/with/<letter>,
 *   #/reading/pictures/with/<letter>, #/reading/sentences/with/<letter>, #/reading/dictation/with/<letter> — reading with one letter: its syllables and words («Читай з літерою»)
 *   #/script                 — find a script letter among all of them («Знайди писану літеру»)
 *   #/similar, #/similar/ин  — «Схожі літери»: two letters a child mixes up, told apart
 *   #/speech                 — «Вимова»: the child's hard sounds (the grown-up picks them) and the exercises
 *   #/speech/mirror, #/speech/mirror/к — «Туди й назад»: «ка → ак», chains, the sound between vowels
 *   #/speech/word            — «Слово з кінця»: «тан → пі-тан → ка-пі-тан», then the syllables put in order
 *   #/speech/cluster, #/speech/cluster/ст — «Будуємо збіг»: «с · та → ссс-та → ста → стіл»
 *   #/speech/sound, #/speech/sound/ш — «Не губимо звук»: words with the sound at the start, middle, end; «Де живе звук?»
 *   #/write                  — write a printed letter by hand on a clean sheet, the app checks it («Письмо»)
 *   #/say, #/say/<letter>     — чистомовки: the voice says a line, the child says it after it
 *   #/reading/…/lesson, #/say/<letter>/lesson — the same exercise as a step of the active lesson (its letters)
 *   #/speech/mirror/lesson, #/speech/mirror/ш/lesson — «Туди й назад» as the «Вимова» step of the active lesson
 *   #/lessons                — lessons
 *   #/math/digits            — the ten digits to pick one to write
 *   #/parents                — «Батькам»: links to everything for the grown-up
 *   #/own                    — the parent's own syllables, words and sentences for reading
 *   #/settings               — settings
 *   #/stats                  — the child's progress («Успіхи дитини»)
 *   #/voice-check            — a parent checks how the device voice says sounds
 *   #/sounds                 — a parent picks the child's sounds for «Вимова» (and for reading)
 */
export const STEPS = ['upper', 'lower', 'forms', 'game', 'words'];

export function parseHash(hash, isKnownLetter = () => true) {
  const raw = String(hash || '').replace(/^#/, '');
  let path = raw;
  try { path = decodeURIComponent(raw); } catch { /* keep as is */ }
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'lessons') return { screen: 'lessons' };
  if (parts[0] === 'script') return { screen: 'scriptfind' };
  // «Вимова»: #/speech; «Туди й назад»: #/speech/mirror, #/speech/mirror/к — that sound
  if (parts[0] === 'speech') {
    // «Туди й назад» as a lesson step: #/speech/mirror/lesson, #/speech/mirror/ш/lesson
    if (parts[1] === 'mirror' && parts.length > 2 && parts[parts.length - 1] === 'lesson') {
      return { ...parseHash(`#/${parts.slice(0, -1).map(encodeURIComponent).join('/')}`, isKnownLetter), lesson: true };
    }
    if (parts[1] === 'word') return { screen: 'speechword' };
    if (parts[1] === 'sound') return parts[2] ? { screen: 'speechsound', sound: parts[2].toLowerCase() } : { screen: 'speechsound' };
    if (parts[1] === 'cluster') return parts[2] ? { screen: 'speechcluster', cluster: parts[2].toLowerCase() } : { screen: 'speechcluster' };
    if (parts[1] === 'mirror') return parts[2] ? { screen: 'speechmirror', sound: parts[2].toLowerCase() } : { screen: 'speechmirror' };
    return { screen: 'speech' };
  }
  // «Схожі літери»: #/similar, #/similar/ин — that pair
  if (parts[0] === 'similar') return parts[1] ? { screen: 'similar', pair: parts[1] } : { screen: 'similar' };
  // «Письмо», or its lesson step: #/write/lesson
  if (parts[0] === 'write') return parts[1] === 'lesson' ? { screen: 'write', lesson: true } : { screen: 'write' };
  // a step of the active lesson: #/reading/pictures/lesson, #/say/м/lesson
  if (parts.length > 1 && parts[parts.length - 1] === 'lesson' && ['reading', 'say'].includes(parts[0])) {
    return { ...parseHash(`#/${parts.slice(0, -1).map(encodeURIComponent).join('/')}`, isKnownLetter), lesson: true };
  }
  if (parts[0] === 'say') {
    // #/say/м — a letter's rhyme (the first one not done); #/say/м/3 — its third rhyme
    const letter = (parts[1] || '').toUpperCase();
    if (!([...letter].length === 1 && isKnownLetter(letter))) return { screen: 'tongue' };
    const n = /^[1-9]\d?$/.test(parts[2] || '') ? Number(parts[2]) : null;
    return n ? { screen: 'tongue', letter, n } : { screen: 'tongue', letter };
  }
  if (parts[0] === 'reading') {
    // reading with one letter: #/reading/with/г, #/reading/ladder/with/г…
    const w = parts.indexOf('with');
    if (w === 1 || w === 2) {
      const letter = (parts[w + 1] || '').toUpperCase();
      const screen = { 1: 'reading', 2: { ladder: 'ladder', words: 'sylwords', pictures: 'pictures', sentences: 'sentences', dictation: 'dictation' }[parts[1]] }[w];
      if (screen && [...letter].length === 1 && isKnownLetter(letter)) return { screen, letter };
      return { screen: screen || 'reading' };
    }
    // a word or syllable of a lesson to read: #/reading/one/ма, #/reading/words/мама, #/reading/ladder/вовк
    const item = parts[2] ? { item: parts[2] } : {};
    if (parts[1] === 'ladder') return { screen: 'ladder', ...item };
    if (parts[1] === 'words') return { screen: 'sylwords', ...item };
    if (parts[1] === 'pictures') return { screen: 'pictures' };
    if (parts[1] === 'sentences') return { screen: 'sentences' };
    if (parts[1] === 'dictation') return { screen: 'dictation' };
    if (parts[1] === 'pick') return { screen: { words: 'pickwords', sentences: 'picksentences' }[parts[2]] || 'pick' };
    if (parts[1] === 'one' && parts[2]) return { screen: 'reading', item: parts[2] };
    return { screen: 'reading' };
  }
  if (parts[0] === 'parents') return { screen: 'parents' };
  if (parts[0] === 'own') return { screen: 'own' };
  if (parts[0] === 'settings') return { screen: 'settings' };
  if (parts[0] === 'stats') return { screen: 'stats' };
  if (parts[0] === 'voice-check') return { screen: 'voicecheck' };
  if (parts[0] === 'sounds') return { screen: 'sounds' };
  if (parts[0] === 'math') {
    if (parts[1] === 'digits') return { screen: 'digits' };
    if (parts[1] === 'count') return { screen: 'count' };
    if (parts[1] === 'neighbors') return { screen: 'neighbors' };
    if (parts[1] === 'shapes') return { screen: 'shapes' };
    if (parts[1] === 'line') return { screen: 'numline' };
    if (parts[1] === 'examples') return { screen: 'examples' };
    if (parts[1] === 'compare') return { screen: 'compare' };
    if (parts[1] === 'bonds') return { screen: 'bonds' };
    if (parts[1] === 'scales') return { screen: 'scales' };
    if (parts[1] === 'schulte') return { screen: 'schulte' };
    if (parts[1] !== undefined) return /^\d$/.test(parts[1]) ? { screen: 'digit', digit: parts[1] } : { screen: 'math' };
    return { screen: 'math' };
  }
  if (parts[0] === 'letter' && parts[1]) {
    const letter = parts[1].toUpperCase();
    if (!isKnownLetter(letter)) return { screen: 'home' };
    const step = STEPS.includes(parts[2]) ? parts[2] : 'upper';
    return { screen: 'letter', letter, step };
  }
  return { screen: 'home' };
}

export function letterHref(letter, step = 'upper') {
  return `#/letter/${encodeURIComponent(letter)}/${step}`;
}

export function digitHref(digit) {
  return `#/math/${digit}`;
}

/** Reading with one letter, in the given exercise (reading — «Склади», ladder, sylwords, pictures). */
export function readWithHref(letter, screen = 'reading') {
  const path = { reading: 'reading', ladder: 'reading/ladder', sylwords: 'reading/words', pictures: 'reading/pictures', sentences: 'reading/sentences', dictation: 'reading/dictation' }[screen];
  return `#/${path}/with/${encodeURIComponent(String(letter).toLowerCase())}`;
}

export function screenHref(screen) {
  return screen === 'home' ? '#/' : `#/${screen}`;
}

/** Navigates to href. replace — no new history entry (swipes, arrows). */
export function navigate(href, { replace = false } = {}) {
  if (location.hash === href) return false;
  if (replace) {
    history.replaceState(null, '', href);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = href;
  }
  return true;
}
