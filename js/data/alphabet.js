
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
    accentColor: '#2563eb',
    letters: ['А', 'О', 'У', 'И', 'І', 'М', 'Н']
  },
  {
    id: 'nush-2',
    title: 'Етап 2: Приголосні та базові склади (В, Л, С, К, П, Р, Т, Е)',
    accentColor: '#0d9488',
    letters: ['В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е']
  },
  {
    id: 'nush-3',
    title: 'Етап 3: Дзвінкі, шиплячі та проривні (Д, З, Б, Г, Ґ, Ч, Х, Ж, Ш)',
    accentColor: '#d97706',
    letters: ['Д', 'З', 'Б', 'Г', 'Ґ', 'Ч', 'Х', 'Ж', 'Ш']
  },
  {
    id: 'nush-4',
    title: 'Етап 4: Йотовані, африкати та знак м’якшення (Ї, Й, Ц, Я, Ю, Є, Щ, Ф, Ь)',
    accentColor: '#7c3aed',
    letters: ['Ї', 'Й', 'Ц', 'Я', 'Ю', 'Є', 'Щ', 'Ф', 'Ь']
  }
];

export const LETTER_PHONETICS = {
  'А': { spoken: 'буква Аа', short: 'Аа' },
  'Б': { spoken: 'буква Бе', short: 'Бе' },
  'В': { spoken: 'буква Ве', short: 'Ве' },
  'Г': { spoken: 'буква Ге', short: 'Ге' },
  'Ґ': { spoken: 'буква Ґе', short: 'Ґе' },
  'Д': { spoken: 'буква Де', short: 'Де' },
  'Е': { spoken: 'буква Ее', short: 'Ее' },
  'Є': { spoken: 'буква Єє', short: 'Єє' },
  'Ж': { spoken: 'буква Же', short: 'Же' },
  'З': { spoken: 'буква Зе', short: 'Зе' },
  'И': { spoken: 'буква Ии', short: 'Ии' },
  'І': { spoken: 'буква Іі', short: 'Іі' },
  'Ї': { spoken: 'буква Її', short: 'Її' },
  'Й': { spoken: 'буква Йот', short: 'Йот' },
  'К': { spoken: 'буква Ка', short: 'Ка' },
  'Л': { spoken: 'буква Ел', short: 'Ел' },
  'М': { spoken: 'буква Ем', short: 'Ем' },
  'Н': { spoken: 'буква Ен', short: 'Ен' },
  'О': { spoken: 'буква Оо', short: 'Оо' },
  'П': { spoken: 'буква Пе', short: 'Пе' },
  'Р': { spoken: 'буква Ер', short: 'Ер' },
  'С': { spoken: 'буква Ес', short: 'Ес' },
  'Т': { spoken: 'буква Те', short: 'Те' },
  'У': { spoken: 'буква Уу', short: 'Уу' },
  'Ф': { spoken: 'буква Еф', short: 'Еф' },
  'Х': { spoken: 'буква Ха', short: 'Ха' },
  'Ц': { spoken: 'буква Це', short: 'Це' },
  'Ч': { spoken: 'буква Че', short: 'Че' },
  'Ш': { spoken: 'буква Ша', short: 'Ша' },
  'Щ': { spoken: 'буква Ща', short: 'Ща' },
  'Ь': { spoken: 'знак м’якшення', short: 'знак м’якшення' },
  'Ю': { spoken: 'буква Юю', short: 'Юю' },
  'Я': { spoken: 'буква Яя', short: 'Яя' }
};

// Голосні та приголосні: голосні — червоні, приголосні — сині, знак м’якшення — сірий
export const VOWEL_LETTERS = new Set(['А', 'О', 'У', 'Е', 'И', 'І', 'Я', 'Ю', 'Є', 'Ї']);
export function letterType(ch) {
  const up = ch.toUpperCase();
  if (up === 'Ь') return 'sign';
  return VOWEL_LETTERS.has(up) ? 'vowel' : 'consonant';
}
export const LETTER_TYPE_LABEL = { vowel: 'голосна', consonant: 'приголосна', sign: 'знак' };

// Відмінкові форми для озвучення: «про букву Ща», «для букви Ща», «писаній букві Ща»
export function spokenCase(phon, grammaticalCase) {
  const s = phon.spoken;
  if (s.startsWith('знак')) {
    return { acc: s, gen: s.replace('знак', 'знака'), dat: s.replace('знак', 'знаку') }[grammaticalCase] || s;
  }
  const forms = { acc: 'букву', gen: 'букви', dat: 'букві' };
  return s.replace(/^буква/, forms[grammaticalCase] || 'буква');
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

