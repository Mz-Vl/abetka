import { LETTER_SPECS } from './letter-specs.js';
import { letterType } from './alphabet.js';

/**
 * 7c. З'ЄДНАННЯ БУКВ У СЛОВІ (наступний рівень)
 * Букви ставляться поруч, а між виходом попередньої та входом наступної будується плавна лінія з'єднання.
 */
export const WORD_BANK = [
  'ма', 'на', 'ну', 'мама', 'ми', 'сон', 'сом', 'ніс', 'сир', 'рак', 'рука', 'вода', 'сова', 'липа', 'лис', 'ліс',
  'коза', 'кіт', 'дім', 'сад', 'зима', 'тато', 'дуб', 'гора', 'гуси', 'ґава', 'жук', 'жаба', 'шапка', 'хата', 'муха',
  'чай', 'ніч', 'цибуля', 'щука', 'фарба', 'юла', 'яма', 'ялинка', 'їжак', 'єнот', 'мій', 'кінь', 'сіль', 'день', 'пень',
  'вікно', 'бобер', 'булка'
];


export function wordsForLetter(ch) {
  const low = ch.toLowerCase();
  const list = WORD_BANK.filter(w => w.includes(low)).sort((a, b) => a.length - b.length);
  return list.length ? list.slice(0, 6) : ['мама'];
}


// Перевірка слова для конструктора: лише українські літери, до 10 букв
export function normalizeTrainingWord(raw) {
  const word = String(raw || '').toLowerCase().replace(/[’'ʼ`\s-]/g, '');
  if (!word) return { ok: false, msg: 'Введи слово або склад.' };
  const bad = [...word].filter(c => !LETTER_SPECS[c.toUpperCase()]);
  if (bad.length) return { ok: false, msg: `Не можу написати «${bad.join('')}» — використовуй лише українські літери.` };
  if (word.length > 10) return { ok: false, msg: 'Слово задовге: до 10 букв, щоб воно вмістилося в рядок.' };
  return { ok: true, word };
}

export function parseWordList(raw) {
  return String(raw || '').split(/[,;\n]+|\s+/).map(x => x.trim()).filter(Boolean);
}


// Слова для уроку з обраних літер: склади (приголосна + голосна) + слова з банку
export function suggestWordsFor(letters, existing = []) {
  const lows = letters.map((c) => c.toLowerCase());
  let found = WORD_BANK.filter((w) => [...w].every((c) => lows.includes(c)));
  if (found.length < 3) {
    found = found.concat(
      WORD_BANK.filter((w) => lows.some((c) => w.includes(c)) && !found.includes(w))
        .sort((a, b) => a.length - b.length)
        .slice(0, 4),
    );
  }
  const vow = lows.filter((c) => letterType(c) === 'vowel');
  const cons = lows.filter((c) => letterType(c) === 'consonant');
  const syll = [];
  cons.forEach((c) => vow.forEach((v) => syll.push(c + v)));
  return Array.from(new Set(syll.concat(found))).filter((w) => !existing.includes(w)).slice(0, 8);
}
