
export const UKRAINIAN_ALPHABET_ORDER = [
  'А', 'Б', 'В', 'Г', 'Ґ', 'Д', 'Е', 'Є', 'Ж', 'З',
  'И', 'І', 'Ї', 'Й', 'К', 'Л', 'М', 'Н', 'О', 'П',
  'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ',
  'Ь', 'Ю', 'Я'
];

export const NUSH_LETTER_GROUPS = [
  {
    id: 'nush-1',
    title: 'Етап 1: Перші голосні та сонорні (А, О, У, И, І, М, Н)',
    accentColor: '#007aff',
    letters: ['А', 'О', 'У', 'И', 'І', 'М', 'Н']
  },
  {
    id: 'nush-2',
    title: 'Етап 2: Приголосні та базові склади (В, Л, С, К, П, Р, Т, Е)',
    accentColor: '#30b0c7',
    letters: ['В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е']
  },
  {
    id: 'nush-3',
    title: 'Етап 3: Дзвінкі, шиплячі та проривні (Д, З, Б, Г, Ґ, Ч, Х, Ж, Ш)',
    accentColor: '#ff9500',
    letters: ['Д', 'З', 'Б', 'Г', 'Ґ', 'Ч', 'Х', 'Ж', 'Ш']
  },
  {
    id: 'nush-4',
    title: 'Етап 4: Йотовані, африкати та знак м’якшення (Ї, Й, Ц, Я, Ю, Є, Щ, Ф, Ь)',
    accentColor: '#af52de',
    letters: ['Ї', 'Й', 'Ц', 'Я', 'Ю', 'Є', 'Щ', 'Ф', 'Ь']
  }
];

// How the voice pronounces each letter name. Vowels are written as ONE letter ("буква А"):
// speech synthesis reads "Аа" as "А-а", i.e. twice.
export const LETTER_PHONETICS = {
  'А': { spoken: 'буква А' },
  'Б': { spoken: 'буква Бе' },
  'В': { spoken: 'буква Ве' },
  'Г': { spoken: 'буква Ге' },
  'Ґ': { spoken: 'буква Ґе' },
  'Д': { spoken: 'буква Де' },
  'Е': { spoken: 'буква Е' },
  'Є': { spoken: 'буква Є' },
  'Ж': { spoken: 'буква Же' },
  'З': { spoken: 'буква Зе' },
  'И': { spoken: 'буква И' },
  'І': { spoken: 'буква І' },
  'Ї': { spoken: 'буква Ї' },
  'Й': { spoken: 'буква Йот' },
  'К': { spoken: 'буква Ка' },
  'Л': { spoken: 'буква Ел' },
  'М': { spoken: 'буква Ем' },
  'Н': { spoken: 'буква Ен' },
  'О': { spoken: 'буква О' },
  'П': { spoken: 'буква Пе' },
  'Р': { spoken: 'буква Ер' },
  'С': { spoken: 'буква Ес' },
  'Т': { spoken: 'буква Те' },
  'У': { spoken: 'буква У' },
  'Ф': { spoken: 'буква Еф' },
  'Х': { spoken: 'буква Ха' },
  'Ц': { spoken: 'буква Це' },
  'Ч': { spoken: 'буква Че' },
  'Ш': { spoken: 'буква Ша' },
  'Щ': { spoken: 'буква Ща' },
  'Ь': { spoken: 'знак м’якшення' },
  'Ю': { spoken: 'буква Ю' },
  'Я': { spoken: 'буква Я' }
};

// Vowels are red, consonants blue, the soft sign grey
export const VOWEL_LETTERS = new Set(['А', 'О', 'У', 'Е', 'И', 'І', 'Я', 'Ю', 'Є', 'Ї']);
export function letterType(ch) {
  const up = ch.toUpperCase();
  if (up === 'Ь') return 'sign';
  return VOWEL_LETTERS.has(up) ? 'vowel' : 'consonant';
}
export const LETTER_TYPE_LABEL = { vowel: 'голосна', consonant: 'приголосна', sign: 'знак' };

// Grammatical case forms for speech: "про букву Ща", "для букви Ща", "писаній букві Ща"
export function spokenCase(phon, grammaticalCase) {
  const s = phon.spoken;
  if (s.startsWith('знак')) {
    return { acc: s, gen: s.replace('знак', 'знака'), dat: s.replace('знак', 'знаку') }[grammaticalCase] || s;
  }
  const forms = { acc: 'букву', gen: 'букви', dat: 'букві' };
  return s.replace(/^буква/, forms[grammaticalCase] || 'буква');
}

/** The same, for the screen: the letter itself, «про букву «Ж»», «про знак «Ь»» (the voice says «про букву Же»). */
export function shownCase(char, grammaticalCase) {
  if (char === 'Ь') return { acc: 'знак «Ь»', gen: 'знака «Ь»', dat: 'знаку «Ь»' }[grammaticalCase] || 'знак «Ь»';
  const forms = { acc: 'букву', gen: 'букви', dat: 'букві' };
  return `${forms[grammaticalCase] || 'буква'} «${char}»`;
}

export const SIMILAR_LETTERS_MAP = {
  'А': ['Л', 'М'], 'Б': ['В', 'Ь'], 'В': ['Б', 'З'], 'Г': ['Ґ', 'Т'],
  'Ґ': ['Г', 'Р'], 'Д': ['Л', 'А'], 'Е': ['Є', 'С'], 'Є': ['Е', 'С'],
  'Ж': ['Х', 'К'], 'З': ['В', 'Е'], 'И': ['Й', 'Н'], 'І': ['Ї', 'Й'],
  'Ї': ['І', 'Й'], 'Й': ['И', 'І'], 'К': ['Х', 'Ж'], 'Л': ['А', 'М'],
  'М': ['Л', 'Ш'], 'Н': ['П', 'И'], 'О': ['С', 'Ю'], 'П': ['Н', 'Т'],
  'Р': ['Ь', 'Б'], 'С': ['О', 'Є'], 'Т': ['П', 'Г'], 'У': ['Ч', 'Ц'],
  'Ф': ['О', 'Ю'], 'Х': ['Ж', 'К'], 'Ц': ['Щ', 'И'], 'Ч': ['У', 'И'],
  'Ш': ['Щ', 'И'], 'Щ': ['Ш', 'Ц'], 'Ь': ['Б', 'Р'], 'Ю': ['О', 'Ф'],
  'Я': ['Л', 'А']
};

