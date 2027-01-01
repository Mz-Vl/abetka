# Abetka (Першачок) — Ukrainian alphabet and maths for first graders

A web app for first graders (Ukrainian NUSH curriculum, Hrybchuk & Tkachuk): see how a printed letter
turns into a handwritten one, trace it with a finger or stylus, play "Find the pair" and practise joined
letters in words. The «Математика» section teaches writing digits 0–9 the same way, in a squared notebook, and adding and
subtracting within 10 on a number line («числовий промінь»). Runs in the browser with no build step and no runtime dependencies; published on GitHub Pages.
The user interface is in Ukrainian. The app is called «Першачок». Four tabs group it: «Літери», «Читання» and
«Математика» for the child, and «Батькам» (`#/parents`) for the grown-up — the progress, the own syllables and words, the lessons, the settings and
the voice check. The header shows the section the child is in under the same name as its tab (with «Першачок» under it
on wide screens), and the page title reads «what is open · section · Першачок». `js/ui/sections.js` maps every screen
to its section and tab (`sectionOf`, `tabOf`, `pageTitle`).

## How it is organized

| Screen | Route | What is there |
|---|---|---|
| Home («Літери») | `#/` | «Продовжити: літера «М»» (or «Почати з літери А»), the current lesson, the letter picker (folded to the current stage), the tiles in two groups: «Вчимо літери» (Писані літери, Схожі літери, Письмо) and «Говоримо» (Чистомовки, Вимова) |
| Letter | `#/letter/А/<step>` | 5 steps: `upper` → `lower` → `forms` → `game` → `words` |
| Чистомовки | `#/say`, `#/say/<letter>`, `#/say/<letter>/<n>` | short rhymes on one sound («Ма-ма-ма — в нас іде зима.»): the voice says a line, the child says it after it |
| Script letters | `#/script` | the whole script alphabet in a table: hear a letter, see it printed, find its script form |
| Writing | `#/write` | «Письмо»: write a printed letter, a syllable or a word by hand on a clean lined sheet; the app checks every letter |
| Similar letters | `#/similar`, `#/similar/<pair>` | «Схожі літери»: two letters a child mixes up (и/н, б/д…), told apart in a short round |
| Speech | `#/speech` | «Вимова»: the exercises for the sounds a child finds hard to say, and which sounds they are |
| Speech: there and back | `#/speech/mirror`, `#/speech/mirror/<sound>` | «Туди й назад»: a syllable one way and the other — «ка → ак», chains, the sound between vowels |
| Speech: a word from its end | `#/speech/word` | «Слово з кінця»: «тан → пі-тан → ка-пі-тан», then the syllables put in order |
| Speech: the sound in a word | `#/speech/sound`, `#/speech/sound/<sound>` | «Не губимо звук»: words with the sound at the start, in the middle, at the end; «Де живе звук?» |
| Speech: consonants together | `#/speech/cluster`, `#/speech/cluster/<cluster>` | «Будуємо збіг»: «с · та → ссс-та → ста → ста-сто-сту-сти → стіл, місто, міст» |
| Writing in a lesson | `#/write/lesson` | «📝 Напиши»: the active lesson's letters (capital and small) and its words |
| Maths | `#/math` | «Продовжити: Лічба» / «…: цифра 3» (or «Почати з цифри 1») and nine tiles in three groups: «Числа» (Цифри, Лічба, Сусіди числа, Порівняння), «Рахуємо» (Числовий промінь, Приклади, Склад числа) and «Фігури й увага» (Фігури, Таблиця Шульте) |
| Digits | `#/math/digits` | digits 0–9 in the school order (1 … 9, 0) with how many times each was written |
| Digit | `#/math/<0–9>` | how to write the digit: morph → strokes → trace, then the next digit |
| Counting | `#/math/count` | how many objects: 1–10 (or 11–20) in rows of five, pick the number on a pad |
| Neighbours | `#/math/neighbors` | «? 7 ?»: the number before, then the one after, picked on a pad |
| Shapes | `#/math/shapes` | «Знайди всі трикутники» among eight shapes: «Прості», «Більше» (all flat ones) or «Об’ємні» (solids) |
| Number line | `#/math/line` | adding and subtracting within 10 or 20 by jumps of a frog: watch → try → a new example |
| Examples | `#/math/examples` | examples within 10 or 20: pick the answer on a pad 0–10 (0–20); «На промені» shows the example on the number line |
| Comparing | `#/math/compare` | comparing two numbers within 10 or 20 with objects: pick «>», «<» or «=» |
| Number bonds | `#/math/bonds` | number bonds within 10 («будиночок»): 7 is 5 and ? — pick the missing part |
| Number bonds on the scales | `#/math/scales` | the number on one pan, drag weights onto the other until the scales balance |
| Schulte table | `#/math/schulte` | 1–9 or 1–16 scattered over a 3×3 / 4×4 grid — tap them in order (or backwards, by tens or hundreds) against the clock |
| Reading | `#/reading` | blending sounds into a syllable («м» + «а» → «ма», then «ам», «ля», «мак», «ама», «сто»): slide a finger under it and stretch the sound aloud; the letters and the kind of syllables can be picked |
| Word ladder | `#/reading/ladder` | a word built up one letter per rung («м → ма → мам → мама»), with a picture at the end |
| Word by syllables | `#/reading/words` | a word under syllable arcs («со‿ва»): read syllable by syllable, then the whole word, and check yourself |
| Find the picture | `#/reading/pictures` | read a word on your own (the voice does not say it first) and tap its picture among three look-alikes («кіт» 🐱 / «кит» 🐳); a miss shows the word by syllables |
| Dictation | `#/reading/dictation` | the voice says a word («Склади слово: сова.»), the child builds it from magnet letters, sound by sound |
| For parents | `#/parents` | «Батькам»: links to the progress, the own syllables and words, the sounds of «Вимова», the lessons, the settings and the voice check; each of them leads back here. The lead says the rest is set right in the exercises («Що читаємо», ⚙️) |
| Sounds of «Вимова» | `#/sounds` | «Звуки для «Вимови»»: the grown-up picks the child's sounds (at most 8) and whether «Читання» and «Письмо» give them more often; «🗣 До вправ «Вимови»» |
| Own syllables and words | `#/own` | «Свої склади й слова»: the parent's own syllables, words and sentences for «Мої» in the reading exercises |
| Lessons | `#/lessons` | lessons of steps — letters, words, reading, the dictation, a чистомовка — managed by a parent or teacher |
| Settings | `#/settings` | only what is set once: sound, animation speed, letter order, theme, offline, progress reset |
| For parents | `#/stats` | the child's progress: tips on what to do next, letters learned and started, syllables, words and sentences read, script letters mixed up, maths solved (and how many at the first try), Schulte records, the child's own answers after reading rounds; from «Батькам» and «Твої успіхи» |
| Voice check | `#/voice-check` | from «Батькам»: a parent listens how the device voice says single sounds, stretched syllables and slow words before the reading trainer is built |

### Section homes

«Літери» and «Математика» open on one template (`.section-home` in `index.html`, `css/styles.css`):

- **«Продовжити» on top:** where the child stopped — the letter and its step (`lastLetter`, `lastStep`), the maths
  exercise or digit (`lastMath`). A new pupil sees «Почати з літери А» / «Почати з цифри 1». With a lesson on, the lesson
  card has its own «▶ Продовжити урок» and the letters' one is hidden.
- **The day's session and the lesson in every section:** «Заняття на 5 хвилин» (it has maths too) and the current
  lesson are for the day, not for one section. Their cards (one of each in the page) go to the home shown, «Літери» or
  «Математика», under its «Продовжити» (`placeToday` in `js/app.js`); on «Математика» the lesson card stands beside
  «Продовжити», which stays (a lesson is not about maths). «Читання», whose tab opens an exercise and not a home, has two
  small buttons in the colours of the cards next to «Що читаємо»: «☀️ Заняття на 5 хвилин» (or «☀️ Продовжити
  заняття · 1 з 2»; none while a step of the session is open — its bar is there) and «📚 Урок «…»», which goes on with
  the lesson as its card does.
- **One big button on a home:** while today's «Заняття на 5 хвилин» is not done, its card goes first and
  «Продовжити» / «Почати з…» under it is a quiet grey button (`.daily-first`, set in `index.html` for a new pupil and
  kept by `js/features/daily-session.js` on the home the card stands on); once the session is done, «Продовжити» is
  the big one on top again.
- **One «up» button:** every link from a screen to its section's home has the same tiles icon ⊞ (the arrow ‹ only
  goes back to the exercise a picker was opened from; on a letter ‹ › turn the letters).
- **The exercises as tiles:** a picture, one or two words and a «⭐ N» count (hidden while there is nothing to count),
  three in a row on a phone, all in one row on a wide screen. Records, runs without mistakes and the letters mixed up are
  for the grown-up, in «Успіхи дитини». Each picture says what the exercise is: «Числовий промінь» shows the ray with
  a hop from 3 to 5 (it had «3 + 1» magnets, like «2 + 3» of «Приклади» next to it).
- **The tiles in groups, each with a small title** (`.tile-groups` / `.tile-group`): what is learned together stands
  together — on «Літери» the letters and writing apart from speaking («Вимова» is about sounds, not letters), on
  «Математика» the numbers, the sums and the shapes with Schulte's table (attention). On a phone the groups stand one
  under another; on a wide screen side by side, each as wide as its tiles (`--tiles` on the group).
- **The letters folded to where the child is:** the «Обери літеру» card shows one stage — the one with the last letter
  (`lastLetter`; stage 1 for a new pupil) — or, «А–Я», 8 letters from the last one. «Усі літери (33) ▾» unfolds the
  whole alphabet with the legend in place, «Згорнути» folds it; the choice is kept (`homeLettersOpen`). On a phone
  the home page got from ~1430 px to ~890 px, and the exercise tiles are on its first screen.
- **One mark on a letter** (UX review П11): the colour says vowel, consonant or sign, and one mark how far the child
  is — none, a dot (started), ✓ (done: both forms and the game). How many times a letter was written is for the
  grown-up: the number is only on the letters of «Успіхи дитини» (`letterChip(ch, { count: true })`), in the bottom
  corner under the mark. Digits keep their frame and count: written or not is all they have.
- **«ℹ️ Для батьків: що тут є»** at the bottom, folded: what each exercise is for.
- **«Читання»** has no home of its own — its exercises are the tiles on top of each of them — so its tab continues: it
  opens the exercise read last (`lastReading`). «Склади» is one centred column on a wide screen, like the others.

**The letters are in `index.html`**, as the script draws them for a new pupil (by NUSH stages, nothing learned yet).
They are seen before the ~90 modules load, so the largest content of the page is painted early and nothing under the
letters jumps down when they are drawn (Lighthouse: LCP and CLS). `renderHome` keeps them when it would draw the same,
and draws anew with progress or «А–Я». When the letter chips or groups change, copy what the script draws into
`#letter-groups-container` — `tests/e2e/home-static-letters.spec.js` fails until the two are the same.

Tests: `tests/e2e/section-homes.spec.js`, `tests/e2e/wide-layout.spec.js`, `tests/e2e/home-static-letters.spec.js`.

### «Що читаємо»

Each reading exercise has one place to change what is read: **«Що читаємо: вивчені літери ▾»** next to the exercise
tiles. It says what is read now («вивчені літери», «усі літери», «вибрані літери», «мої склади / слова / речення»,
«літера Г») and opens a panel under the bar:

- **«З чого читати»:** «Вивчені літери · Усі літери · Вибрані літери · Мої …» (`readingLetters`, shared by the exercises).
- **On «Склади»:** the letters to pick by a tap (that is «Вибрані») and the kind of syllables.
- **«✏️ Додати своє»** (the dictation: «✏️ Додати своє слово»): a field to add a syllable, word or sentence that is read
  first, and «📋 Вибрати зі списку». The own lists as a whole are edited in «Батькам» → «Свої склади й слова».
- **«✔ Готово»**, a second tap on the button or Esc closes it; another exercise opens with it closed.

With one letter («Читай з Г») only «Склади» keeps it, for the kind of syllables; in a lesson step it is not shown.
Tests: `tests/e2e/blend-source.spec.js`, `tests/e2e/own-add.spec.js`.

### Learning flow

- **Letter steps (capital / small):** every time a letter form is opened it is shown in order:
  morph (printed → script) → strokes → trace; later modes are locked and "Next" leads through them.
  Once traced in this visit, every mode is open and "Next" goes to the next step.
- **Tracing is checked strictly** (`judgeStroke` in `js/features/tracing.js`, `tests/unit/trace-judge.test.js`):
  the line is drawn, so a stroke must start at the red dot, go the right way to the end (85 % of the guide, 80 %
  covered), keep 85 % of the ink within 1.25 × the tolerance of the dotted line, and be no longer than 1.6 × the part
  of the guide it went along (plus a little): a zigzag, a loop or a scribble over the line is «Веди одну рівну лінію,
  без карлючок.». A neat stroke not finished yet is kept to be continued.
- **Scrolling:** a new step, letter or word scrolls its task into view (modes → canvas → "Next"); the canvas gives
  way to the screen height, so the whole task fits on one screen on common phones.
- **The letter screen is kept light** (UX review П5, П6):
  - the tools under the canvas are an icon with a caption — «⏸ Пауза / ▶️ Продовжити / 🔄 Ще раз», «🔄 Спочатку»,
    «🐢 Повільно» (a toggle, `aria-pressed`, the same setting as «Швидкість анімації»), «👀 Покажи» and «🎨 Кольори»
    on the words step. The caption is the button's name: no `aria-label` that says something else
    (`setButtonLabel` writes the caption; WCAG 2.5.3 «Label in Name»). On a phone they and «Далі» stay one row
    (`tests/e2e/tool-captions.spec.js`).
  - «🗣 Чистомовка» and «📖 Читай з М» are not over the steps any more, where they pulled the child away from the
    letter: they close the last step, «Слова» («Ще з літерою М:»).
- **Swipe tip:** under the task on the letter screen stands «💡 Проведи пальцем ліворуч або праворуч (або натисни ← →)…»
  until «Зрозуміло» or the first swipe or arrow key to a neighbour letter (`swipeTipSeen` in the settings store;
  `tests/e2e/swipe-tip.spec.js`). It used to sit at the bottom of the settings, where nobody looked for it.
- **Words step:** each word is guided too: watch how it is written → «Обведи» (locked until the animation ends) →
  «Наступне слово: …» — the letter's words one after another (as in a lesson); after the last one, «Наступна літера: …».
  A word can still be picked by hand from the row above.
- **Words:** about 20% of suggested words and syllables start with a capital letter (names are always
  capitalized); lesson syllables mix consonant-first («на») and some vowel-first («ан») ones.
  Capitals in words use the script capital shape; after Г, Ґ, Р, Ф the next letter is written separately.
- **Apostrophe:** a typed word gets a missing apostrophe where the spelling rule is unambiguous
  (мята → м’ята, звязок → зв’язок, зїв → з’їв, піря → пір’я; see `js/data/apostrophe.js`); after «р» it is
  added for known stems only, since a soft р looks the same (буря, моряк, вірю). Words saved earlier are fixed on load. In the written word the letters around it are not joined, and the
  apostrophe is a separate short stroke at the top, traced after the letters (like the dots of «ї»).
- **Speech is short:** a child wants to tap on, not to listen to the end. What is said on its own is just the main
  thing — the question («Три плюс чотири?»), «Правильно!» with the answer, or «Ні» with the slip in two to four words
  («Ні. Тут плюс.», «Ні, забагато.», «Спершу додивись.»); the screen keeps the whole hint, and a new phrase (after the next tap) cuts off
  what is being said. The 🔊 button repeats the short version.
- **Digits (maths):** a digit is written in one cell of a squared notebook — the full cell high, about half a cell
  wide, with the same slant as letters; the strokes follow first-grade copybooks (4: the corner, then the long stick;
  5: the stick and the belly, then the flag on top). The same guided order as for letters; dots next to the heading
  show the quantity (five, then the rest). Digit progress is kept apart from letters (`abetka-math-v1`).
- **Number line:** a ray 0–10; the frog stands on the first number and jumps one step at a time — right to add,
  left to subtract, each jump a small arc whose arrowhead travels with the frog. After the last jump the small arcs
  fade and one big arc from the first number to the frog shows the whole move («+3», «−2»). The child solves first:
  every example opens in «🐸 Спробуй» with only the example said («Шість мінус один.») and «Жабка стоїть на числі 6.
  Натискай на числа, куди вона стрибне…» — which way and how many jumps are the child's to work out (a right jump is
  just «Так! Стрибай далі.», the jumps are counted aloud). Skipping a step or the wrong way gets a hint; after two wrong
  taps (`DEMO_AFTER`) «👀 Дивись» opens (outlined) with «Не виходить? Натисни «👀 Дивись» — жабка покаже.». «Дивись»:
  the frog jumps by itself, the jumps are counted aloud and the answer is said («Два плюс три — буде п’ять!»); then
  «Далі: Спробуй» — the child does the same example. Before that «Дивись» is locked («Спершу спробуй сам…»); it is
  open once solved, and for an example brought from «Приклади» (there it is the hint). Examples are random within 10 (b ≥ 1,
  never the same twice in a row); «+», «−» or both. Solved examples are counted on the «Числовий промінь» tile.
  «10 / 20» picks the range (kept in the settings, `mathMax`, shared with «Приклади»). Within 20 the examples are in the second ten (the sum,
  or the first number when subtracting, is 11–20; at most 10 jumps), so going over ten (8 + 5, 13 − 6) comes up
  often. The line still shows 11 numbers — the stretch the example sits in the middle of (8 + 5 → 6–16), with the
  line running on to the left edge — so the numbers stay big enough to tap; 10 is drawn in green.
- **Counting («Лічба»):** 1–10 objects of one kind (an apple, a fish, a star…) stand in rows of five, as in a school
  «рамка», the last row from the left; the question is asked aloud («Скільки яблук? Порахуй.») and the child picks the
  number on a pad 1–10. A tap on an object marks it as counted (✓; a tap again takes the mark away) — silently: the
  voice does not count for the child. A wrong number is red for a moment and stays a button; the hint never tells the
  number, nor whether there are more or fewer: count again touching each one, and from the second mistake (more than a
  row) «У повному рядку — 5. Рахуй рядками». The right number: «Правильно! Сім.». Counted in `abetka-math-v1`
  (`count`) like the examples, shown on the «Лічба» tile and to the parent («Лічба»; a tip after 5 solved with fewer
  than 60 % at the first try). «10 / 20» is the same setting as in the other maths: within 20 there are 11–20 objects
  and the pad is 1–20 (`js/data/count.js`, `js/features/count-trainer.js`). Tests: `tests/unit/count.test.js`,
  `tests/e2e/count.spec.js`.
- **Neighbours of a number («Сусіди числа»):** «? 7 ?» — the number (1–9) between two empty slots; the slot asked
  is lit, first the one before («Яке число стоїть перед числом 7?»), then the one after, both picked on a pad 0–10.
  A right number fills its slot; a wrong one is red for a moment and stays a button. The hint never tells the
  neighbour: first «Порахуй: яке число стоїть перед 7, коли рахуємо по порядку?», from the second mistake on that
  side «на 1 менше» / «на 1 більше»; the number itself is named so («Ні, 7 — це саме число»). Both right: «6, 7, 8»
  and «Сусіди числа сім — шість і вісім». A task without a mistake counts as at the first try (`abetka-math-v1`,
  `neighbors`). Within 20 the number is 11–19 and the pad 0–20 (`mathMax`, shared). `js/data/neighbors.js`,
  `js/features/neighbors-trainer.js`.
- **Shapes («Фігури»):** «Знайди всі трикутники» (circles, squares, triangles or rectangles; never the same kind
  twice in a row) among eight shapes, 2–4 of them of that kind. Each shape has its own colour, size and turn
  (triangles of three forms, rectangles at least 1.7 times as long as high, squares turned at most 10°), so only the
  shape tells them apart; a button is labelled «Фігура 3», not by its kind. How many there are is not shown. A right
  tap marks the shape (✓); a wrong one is red for a moment and names it («Ні, це квадрат.»). A square is a rectangle
  too, so rectangles are never asked among squares, while squares are asked among rectangles. The last one found:
  «Молодець! Усі трикутники знайдено.» Counted in `abetka-math-v1` (`shapes`), shown on the card and to the parent
  (a tip: look for the shapes at home). Three sets («Прості · Більше · Об’ємні», kept in the settings, `shapesSet`):
  the four above; all the flat ones (also an oval at least 1.5 times as long as high, a rhombus at most 0.75 as wide
  as high and turned at most 10°, a trapezoid of three forms, a parallelogram, a regular pentagon and hexagon); the
  solids — a cube, a parallelepiped (three forms), a ball, a cylinder, a cone and a pyramid, upright, drawn as faces
  (the top lighter, the right side darker, the ball with a shine and a shadow). What a shape is as well never shows
  as a wrong one (`IS_ALSO`): a square is a rectangle, a rhombus and a parallelogram, a rectangle and a rhombus are
  parallelograms, a cube is a parallelepiped. `js/data/shapes.js`, `js/features/shapes-trainer.js`. Tests:
  `tests/unit/neighbors-shapes.test.js`, `tests/e2e/neighbors.spec.js`, `tests/e2e/shapes.spec.js`.
- **Examples:** a random example within 10 («+», «−» or both) is shown and asked aloud («Скільки буде три плюс
  чотири?»); the child picks the answer on a pad 0–10. A wrong answer shakes and goes red for a moment, then stays
  a button like the others (no guessing by crossing the answers out), and the hint names the slip: the other operation
  («Тут мінус — віднімаємо») or the wrong side of the first number. A miss by one is not named: «Майже» would give
  the answer away. After a mistake «🐸 На промені» lights up: it opens the number line with this very example, and
  «← До прикладу» brings the child back to it. Solved examples, the ones without a mistake and the longest run
  without mistakes are kept in `abetka-math-v1` (`examples`); the «Приклади» tile shows the solved ones, the parent page all three.
  «10 / 20» is the same setting as on the number line (`mathMax`): within 20 the examples are those of the number line
  and the pad is 0–20. For an example that goes over ten (8 + 5, 13 − 6) the second mistake shows the way through
  ten instead of the usual hint, without the answer: «Доповни до 10: 8 + 2 = 10, потім додай ще 3.»
- **Comparing:** two numbers 0–10 (about one task in four is equal), asked aloud («Порівняй: сім і три.»); the child
  compares them in the head and picks «>», «<» or «=». The rows of objects under the numbers (lined up from the left so
  the pairs stand one under another) come only after a wrong sign, or with the right one — shown first, they would be
  counted instead. A wrong sign shakes and is not crossed out, and the objects without a pair light up — there are
  more on that side; from the
  second mistake the hint adds that the sign opens towards the bigger number. The right sign goes into the slot and
  the whole sentence is said («Сім більше, ніж три.»). Counted in `abetka-math-v1` (`compare`) like the examples.
  «10 / 20» is the same setting as on the number line and in «Приклади». Within 20 the bigger number is in the second
  ten; the objects go ten to a line, so the first line of each row is a ten and the pairs still stand one under
  another. When both numbers are past ten, the last hint says to compare what comes after the ten («17 і 13 → 7 і 3»).
- **Number bonds:** a «house» with the whole (2–10) on the roof and its two parts in the windows, one of them «?»;
  asked aloud («Сім — це п’ять і скільки?»). The child thinks of the missing part and picks it on a pad 0–10. The
  circles under the house (as many as the whole in rows of five: the known part filled in green, the missing part as
  empty orange circles to count) come only after a wrong answer, or with the right one — shown first, the empty ones
  would just be counted. A wrong answer shakes and is not crossed out, and the hint says what it makes with the known
  part («3 і 2 — це лише 5, а треба 7»); from the second mistake the empty circles pulse and the hint asks to count
  them. Counted in
  `abetka-math-v1` (`bonds`). «🏠 Будиночок / ⚖️ Терези» in the bar switches between the house and the scales.
- **Number bonds on the scales («Терези»):** the number (2–10) stands on the left pan as a big dark kettlebell; the
  child drags weights from the tray onto the right pan, or taps them (a tap on the pan takes one back to its place in
  the tray; Enter and Space too). Weights of 1 only — one to three more than needed — or «1, 2, 3»: the number split
  into two or more weights of 1–3 and two more weights, shuffled; never the same number twice in a row. The heavier,
  the bigger: 1 blue, 2 green, 3 purple. The beam tilts 4° for each unit of difference (16° at most) with a springy
  swing, the pans stay upright; the dish lights up while a weight is dragged over it. The hint says what is on the pan
  («На шальці 4, а треба 6. Додай ще.»). Too much on the pan says «Забагато! Зніми якусь гирю.» and counts as a
  mistake (only possible with «1, 2, 3»: with weights of 1 the scales balance first). Balanced: the beam goes level
  and green, a star pops up over the pivot, the bond is shown and said («6 = 3 + 2 + 1», «Шість — це три, два і
  один.»; with weights of 1: «Шість гир — це шість.»), and the weights are locked until «Далі». Counted in
  `abetka-math-v1` (`scales`) — on the «Склад числа» tile of the maths home (with the houses) and on the parent page («Склад числа:
  терези»); the choice of weights is kept (`scalesWeights`). With reduced motion the beam moves without the swing.
  The page stays put while the weights move: the screen cuts what a tilted pan reaches beyond its edge (`overflow-x:
  clip` — else a phone zoomed the wider page out, then back at the first tap), the hint is kept two lines high and
  the tray as high as with all its weights (`holdTrayHeight`), so the page does not get shorter under a child
  scrolled to its end.
- **Schulte table:** the numbers scattered over a square grid, never in order (forwards or backwards) and never
  the same table twice in a row. Three switches, kept in the settings: the size «3×3 / 4×4», the way «Вперед /
  Назад» (1, 2, 3… or 16, 15, 14…) and what is counted «по 1 / по 10 / по 100» (1–16, 10–160, 100–1600; long
  numbers get a smaller font). Only the task names the first number («Почни з 1»): the next one is never shown or said
  — the child keeps it in mind instead of looking for its shape — and no cell shows itself. A found number stays
  green. A wrong tap shakes and says only which number it was («Ні, це 7.» — words up to 20, digits after); the next
  right tap brings the task back, silently. The task is said with the right forms («від шістнадцяти до одного», «почни зі
  ста»). The clock starts with the first tap and stops on the last number; the result is said aloud and compared
  with the record of that kind of table («Новий рекорд: 20 с! 🏆»). Leaving the screen or «Нова таблиця» mid-way
  starts a fresh table. Kept in `abetka-math-v1` (`schulte`: tables done and the best time of each kind — `4`,
  `3-down`, `4-x10`, `4-down-x100`…; the card lists the records as «1–16», «16–1», «10–90»…).
- **Tracing:** touching the canvas stops an auto-scroll that is still running, and the page never auto-scrolls
  while a finger is on the canvas, so the canvas does not slide under the finger.
- **Чистомовки («Повторюй за мною»):** 90 short rhymes of our own, five for each of 18 consonants from М to Щ, the
  letters in the order they are learned. Each is a chant of three syllables and a line that rhymes with it («Ги-ги-ги — ми ліпили
  пироги.»); the sound is marked in colour. The voice says the line a little slower (the chant syllable by syllable:
  «Ма, ма, ма — …»); when it has finished, the hint says «Тепер ти! Повтори вголос» and «✅ Повторив» lights up. Then
  the next line is said on its own; after the last one — the whole rhyme together. A tap on a line says it again.
  The letter chips choose the sound, the round number buttons 1–5 under them — the rhyme of it (`#/say/р/3`). A rhyme
  said to the end is counted (`abetka-tongue-v1`, by rhyme: `{ done: { "Р3": 1 } }`; a key saved with the letter
  alone, from the time of one rhyme a letter, counts as its first rhyme): its number turns green with ✓, the letter
  chip gets a green dot, and ✓ once all five are said. «Далі» opens the next rhyme not said — the rest of the same
  sound first, then the next sound; with everything said, simply the next one. `#/say/р` opens the first rhyme of Р
  not said yet, `#/say` — the rhyme left last. On a letter screen «🗣 Чистомовка» (at the end of its «Слова» step) opens the
  rhymes of the letter.
  The «Чистомовки» tile («⭐ 1 з 90») and the parent page count the rhymes said out of 90. The speech
  manager got an `onEnd` callback for this: called when the text is said to the end (or at once with the sound off).
- **Script letters («Знайди писану літеру»):** all 33 script letters in one table — as pairs «Аа», only capitals or
  only small ones («Аа / А / а»), in alphabet order or shuffled («А–Я / 🔀 Перемішати»; every press shuffles again,
  never in alphabet order and never the layout before, so the child does not learn where a letter stands). Both
  choices are kept in the settings. The voice asks for a letter by its name («Знайди маленьку букву Пе.») and the
  printed letter is shown in a bar that stays in sight while the table scrolls — right under the header (its height
  in `--app-bar-h`), on the card colour, with the answer to a tap in it («Це «Ьь». Шукай «Щщ».»): a child tapping
  low in the table sees it there. While it would only repeat the question, the answer line is hidden (UX review П9). A right tap: the tile turns green,
  changes into the printed letter and back (the same morph as in the lesson), and the next letter comes on its own.
  A wrong tap: the tapped tile changes into its printed form — «it is П, not Н» — said aloud, and changes back; after
  two wrong taps the asked letter pulses, and it is asked again three questions later. The tiles are labelled by
  their place, not by the letter, so a screen reader does not give the answer. A round asks every letter once
  (shuffled); then «🔁 Ще раз». Kept in `abetka-script-find-v1`: for each letter asked — found at the first try or
  not, and the rounds; the «Писані літери» tile shows the letters found at the first try («⭐ N»), the parent page also the ones mixed up.
- **Letters — «Схожі літери» (similar letters):** two letters a child mixes up, printed or in script — И and Н above
  all. The pairs (`js/data/similar.js`): и·н, и·й, н·п, б·д, р·ь, ш·щ, л·п, е·є, і·ї, г·ґ, ж·х, у·ч — the ones
  nearest to each other among the app's own printed forms (the recognizer's $P distance) and the ones children are
  known to confuse in script. A round of 10: the letter shown printed or in script — «Яка це буква?»; heard — «Покажи
  букву И.»; a word with a gap — «Якої букви не вистачає?» (к_т); then a table of 12 letters of both, printed and
  script, capital and small — «Знайди всі И». Each letter has a tip (И — «риска йде навскіс угору, як гірка»,
  Н — «риска рівна посередині, як сходинка»); a mistake tells both tips and never which letter is on the screen.
  - **The pairs** are one row of chips that scrolls sideways, brought to the pair being learned (13+ pairs took four
    rows on a phone).
  - **«👀 Чим відрізняються»** (open the first time a pair is met): the morph (below) in one row, the two tips, and
    «🔤 Обидві букви в усіх формах» folded; a pair with no morph shows both letters in all four forms with their tips.
    On a 390×844 phone the letter to name and the answers stay above the tab bar even the first time.
  - **«Перетворення»** — for the pairs where one letter is the other with one part changed (и·н, и·й, н·п, ш·щ,
    і·ї, г·ґ, ж·х): the part that tells them apart is orange (the button's title says so), and «▶ И → Н» turns one into the other (И's slanted bar
    lies level; Щ grows a tail; Й gets its breve), «▶ Н → И» back. `js/data/similar-morph.js` compares the ink
    point by point (the letters are not drawn with the same strokes): ink near the other letter's is shared and
    stays, the rest is paired part to part and flows; a part with no partner grows out of the letter or shrinks into
    it. Script letters are joined differently even where they look alike, so they are compared looser, and only the
    forms where the morph reads clearly have it. With reduced motion the letter changes at once.
  - **«➕ Свої пари (для дорослого)»:** up to 8 pairs of one's own («вд, тш»).
  - **🔎 Pairs noticed in other exercises** (`js/state/confusions.js`, `abetka-confusions-v1`): «Писані літери» keeps
    the letter tapped instead of the asked one, «Письмо» the letter a written one came out like (the recognizer's
    «looks like another letter»), once a task. A pair met at least twice is marked 🔎 on its chip («Плутає в інших
    вправах»); one not built in is added after the grown-up's (at most 4, most mixed up first).
  - Kept in `abetka-similar-v1`: per pair — right and wrong answers, rounds; a pair still mixed up (3+ mistakes, more than
    one for every three right) is marked ⚠️ on its chip. The home tile shows the right answers.
- **Letters — «Письмо» (writing):** school asks for printed letters written by hand, so a child who can read script
  letters can also write the printed ones. A printed letter is shown and said («Напиши велику букву Бе.»); the child
  writes it with a finger on a clean sheet with the four notebook lines — nothing to trace — and presses «✅ Готово».
  «↶ Відмінити» takes back the last stroke (it was «Назад», read as leaving the screen), «🧽 Стерти» the sheet. Modes (kept in the settings): capitals, small letters
  or both by turns; А–Я or shuffled; «👀 Бачу» or «👂 На слух» — by ear the letter is only said (a «?» in its
  place, the loudspeaker says it again), the child recalls how it looks; «💡 Підказка» shows it, and then the letter
  no longer counts as written at the first try. Written well: the ink turns green, «Так! Це «Б» ⭐», the next letter
  comes on its own. Not yet: what is wrong, never how the letter goes — «Не схоже на «Б»», «Чогось не вистачає»,
  «Тут є щось зайве», «Літера дивиться в інший бік», «Напиши більшою» / «меншою» (by ear the words never name the
  letter); a new try starts on a clean sheet, and after two wrong tries the model shows faintly on the sheet (by ear,
  the letter too). Kept in `abetka-write-v1`, by the letter as written («Б» and «б» apart): written well at the first
  try, a first try gone wrong, written mirrored; the tile shows «⭐ N», the parent page the hard and the mirrored
  letters, with a tip.
  **Syllables and words** («Літери · Склади · Слова»): five syllables (open «ма», closed «ам», «мак») or five
  words of 3–5 letters (as in the dictation), from the letters the child has started (the first NUSH ones while they
  make too few); in small letters, the sheet cut into a cell for each letter (120 sheet units wide; a stroke belongs
  to the cell of the middle of its box). Every cell is checked by the same recognizer. Not all right: the cells
  are marked — green the right ones, red the others — the right ones keep their ink and only the marked ones are
  cleared for a new try; «Не всі клітинки заповнені», «Одна літера не вийшла — вона позначена», «Позначена літера
  дивиться в інший бік»…; after two wrong tries the model shows in the marked cells only. By ear: «Напиши слово:
  лампа.» and a «?»; the cells tell how many letters. Kept apart in `abetka-write-v1` (`items`): syllables and words
  written at the first try or not (a hint counts as not); the parent page shows both.
  **«▦ Клітинки» or «➖ Рядок»** (settings `writeLine`, for syllables and words): on a free line there are no cells —
  the app finds the letters in the ink (`js/recognize/segment.js`). Strokes that overlap side by side are one piece
  (the bar and the stem of «т», the breve of «й»); the pieces, left to right, are cut into as many letters as the
  word has, so that each reads best as its own letter (`distanceTo`: the $P distance to that letter's templates only,
  cheap), at most 4 pieces a letter; then each letter is checked by the recognizer as in a cell. The letters are
  marked where they were found, the right ones keep their ink, the model shows where the wrong one was. Fewer pieces
  than letters: «Не видно, де яка літера. Пиши кожну окремо, з проміжком.»; letters closer than 3 sheet units and
  something wrong: «Літери злиплися. Залиш між ними проміжок…». On synthetic writing with gaps of 6+ units 27–28 of
  28 words are read right; touching letters are not (hence the hint).
  **«Свої»** — the grown-up's own words for writing (settings `writeOwnWords`): typed under the toggle, by spaces,
  commas or lines, small Ukrainian letters only (no apostrophe), 1–6 letters each (the cells must fit), at most 60;
  «Зберегти» tells what was not taken and why. A round is 5 of them at random (all, if fewer), written like the words
  (`parseWriteWords`, `makeOwnTasks` in `js/data/write.js`). With no own words yet the usual words are written.
  **Samples and the child's own letters** (settings «Зразки письма», off by default; `js/state/write-samples.js`,
  `abetka-write-samples-v1`, in this browser only): every check of «Готово» is kept (strokes, the letters asked, the
  verdict per cell; the newest 400), and under the sheet «Для дорослого — написано правильно?» «✅ Так, правильна» /
  «❌ Ні, неправильна» (a check the app took stays open until the next check). «Right» on a writing the app did not
  take: the task counts as done (not at the first try), and those letters become the child's own models
  (`setOwnTemplates`, the newest 5 per letter and case) — the same way of writing is taken from then on. In the
  settings: «⬇️ Завантажити файл» (JSON: `{ app, kind: 'write-samples', version, samples, own }`, to send to the
  developer for tuning) and «Стерти зразки». «Перевірка письма»: «Звичайна» (default) or «Строга».
- **The printed letter recognizer** (`js/recognize/printed.js`, strict on purpose): the writing and every template
  (the app's own printed letters, with lines the data draws twice taken once — `untraced`) become point clouds,
  moved to their centroid and scaled to size 1; the $P greedy cloud distance ranks the letters (a dot is a short
  stroke; a different number of dots costs ×1.6). The asked letter must be among the nearest (within ×1.25 of the
  best) and near enough (≤ 0.11; the ordinary check, `GENTLE`, ≤ 0.13 with a bit looser coverage and size — the
  strict one is `THRESHOLDS`). Then by parts, on a denser cloud cut into runs of 6 points: the writing must cover
  every run of the template and the template every run of the writing (else «missing» / «extra»; the ordinary check
  forgives one run at the tip of a long stroke, if begun — `TIPS`: a child ends the hook of «а» or the end of «с»
  early; a breve, a dot or a short tail is not a long stroke). Tuned on real samples
  (`tests/unit/fixtures/write-samples.json`, one child, 53 checks; `tests/unit/write-real-samples.test.js`: the
  writing the grown-up called right taken more often, no letter taken for one of its nearest); a close letter
  that is this one without a part (Ш for Щ, Г for Ґ, И for Й) must not do as well — the part the asked letter has
  beyond it must be drawn at its place (the writing laid over the template and moved a little to fit). Mirrored: the
  writing lies on the letter flipped and clearly not on the letter itself (letters that are their own mirror image,
  О, Н, Т…, never). Size against the lines: from 0.55 to 1.7 of the letter's height. Tested in
  `tests/unit/printed-recognizer.test.js` on synthetic handwriting (`tests/unit/support/handwriting.js`: seeded size,
  slant, turn, shake, dropped points, any stroke order and direction): neat writing is taken at least 97 % of the
  time, a usual child's at least 90 %, and the same writing as another letter almost never (only Л and П, the closest
  pair of this font, and under 1 %).
- **Reading — blending:** a syllable «consonant + vowel» from the letters the child has started (or the first NUSH
  stage while they make no syllable; «Усі» — the whole alphabet). The child slides a finger along the path under it in
  one go and stretches the sound aloud («мммааа»); the letters fill with colour as the finger passes them. A slide that
  stops halfway, jumps ahead or is too fast to stretch the sound starts again. Syllables with a long consonant
  (м, н, л, с…) come first; a short one (т, к, п…) is said once and straight into the vowel. At the end the voice says
  the syllable as a whole — never a single or stretched sound: device voices say «ем» or «мммеа» instead (checked on a
  real phone with `#/voice-check`); the single sounds under the finger are recordings (see «Sounds»). A round is 5
  syllables. The kinds: open «ма», «vowel + consonant» «ам» (the vowel is stretched first, a short final consonant is
  said once — «ааат»), three letters «мак», «vowel + consonant + vowel» «ама» (never starting with «и») and two
  consonants together «сто», «кра» (only pairs that start Ukrainian syllables, `ONSETS`). A short list of syllables
  that would read as rude words is never made. «Мікс» (the default) is open ones first, then one of each other kind
  the letters make — «ам» always, at most 3 others, so at least 2 open ones; one kind makes the whole round of it (when
  the letters make none of it: a mix, and the note says so; when they make only one or two, `FEW_OF_KIND`, those take
  every other place and open ones fill the rest — «ля, ло, ля, ло, ля» from Л, О, Я instead of «ля» five times — and
  the note says «лише 1 — чергуємо їх з іншими»; with own syllables the others are the other own syllables). Each letter's part of the path is as long as its sound: a
  vowel or a long consonant 3 units, a short consonant 1; a longer syllable needs a slower slide.
- **Reading — я, ю, є, ї in syllables:** once the letter is learned (or picked), «ля» is a kind of its own — «М’який
  приголосний» (`soft`): one of `SOFT_CONSONANTS` (л, н, с, з, т, д, ц, р) + я, ю, є. Its consonant is green, as in the
  sound schemes of a primer, and under «я» the slide plays the recording of «я» itself (`parts[i].sound`): after the
  hard «ллл» its [й] start is what makes «ля» heard — a plain «ааа» there was heard as «ла» on a real phone. The recording is long
  («йааааа»): its [й] is heard once, then the vowel is held like any other while the finger stays (`sounds/README.md`); the task
  says «я» робить «л» м’яким. At the start of a syllable я, ю, є, ї are their two sounds:
  closed «ям», «юн», «їж» play the recording of the letter ([йа]). ї never follows a consonant; after б, п, в, м, ф
  (an apostrophe first) and ж, ш, ч, щ, г, к, х soft syllables are not made. Own syllables follow the same rules
  («ля», «ям», «юла», «ряд» are taken, «мя», «лї» are refused with the reason), the «Свої склади» grid has «ля лю лє»
  in the rows of the soft consonants, and «📖 Читай з Я» reads its soft syllables («ля», «ня»), «Читай з Ї» — «їм».
  There are no soft consonant recordings yet: «л» in «ля» is the hard one (see `sounds/README.md`).
- **Reading — where the syllables come from:** over the task there is just the round («мо ми ом ім іні»); what is
  read is in «Що читаємо». Its panel starts with the letters read with, vowels red and consonants blue («Склади з
  вивчених літер: А М Н О У»), or «Мої склади: N», or «Склади з літерою Г». With too few learned (or picked) letters
  the button of every reading exercise says «перші літери» and the panel says why («Вивчених літер поки замало, тому
  читаємо з А, О, У…», `.reading-source-why`) — it used to be a line over the task, for the grown-up, on every screen
  of a new child. Then every letter the slide reads, a tap adds or takes one away —
  the reading switches to «Вибрані» (`readingChosen`) —
  and the kind of syllables (`blendKind`): each button has a name over an example — «Мікс / усі види», «Злиття / ма»,
  «М’які / ля», «З голосної / ам», «Закриті / мак», «Два склади / ама», «Збіг / сто». With «Мої» there are no letters
  to pick: «✏️ Додати своє» in the panel adds one or leads to «Свої склади», and a kind none of
  the own syllables is cannot be picked (when it was picked before, the note says «серед моїх складів немає» and the
  round is a mix). The round is a row under it: read ✓, the one now, those to come.
- **Reading — word ladder:** a word from the learned letters (or NUSH stages 1–2 while they make fewer than 3 words)
  is built up rung by rung, one letter more each time; the new letter is underlined. The first rung is the known first
  letter; the child reads each next rung aloud, then taps it to hear it — a check, not a model. The whole word shows
  its picture. A round is 3 words, shorter ones first. «Склади / Драбинка / По складах» switch between the reading
  exercises; «Успіхи дитини» count both syllables and words.
- **Reading — a word by syllables:** a word of two or three syllables with an arc under each, as in school books
  («со‿ва», «мо‿ло‿ко»). Syllables are split the way a first grader reads: a single consonant between vowels starts
  the next syllable, a sonorant before a noisy consonant stays behind («сум‿ка»), other clusters go on («ка‿чка»). The
  child reads the marked syllable aloud and taps it to hear it; the syllables go in order. Then the whole word appears,
  is read at once and checked with «🔊 Перевір себе»; its picture appears. Words come from the learned letters (or NUSH
  stages 1–2 while they make fewer than 3 words); a round is 3 words, fewer syllables first. A double consonant is
  split between the syllables («го‿дин‿ник»), and «ь» stays with its consonant («по‿віль‿но»).
- **Reading — own syllables and words («Мої»):** in «Батькам» → «Свої склади й слова» (`#/own`) a parent types their own syllables («ла, ло, ал,
  лак») and words, one per line, with an emoji picture if they like («лампа 💡»). Each entry is checked
  (`js/data/own-reading.js`): syllables are 2–3 letters with one vowel, made only of the letters the slide can read
  (no й, ь or apostrophe yet; я, ю, є, ї — see above); words are one Ukrainian word of 2–12 letters, and a picture must be an emoji.
  What is not taken is listed with the reason. The lists are stored in `abetka-reading-own-v1` (at most 100 of each)
  and checked again on load. Own syllables are 2–4 letters with one vowel («ма», «сто», «стра») or «ама».
  «Що читаємо» in the reading exercises: «Вибрані» — the letters picked on «Склади»; with «Мої» each
  exercise takes its share — «Склади» the syllables (open first, then the other kinds), the ladder all the words, «По складах» those
  of two syllables or more, «Картинки» those with a picture (the other two pictures come from the own and built-in
  words). An exercise with nothing of its own reads the learned letters and links to «Свої склади й слова».
- **Reading — sentences (`#/reading/sentences`):** a short sentence with a picture («Кіт на килимі.», `js/data/sentences.js`,
  about 70 of them) is read word by word (`js/features/sentence-trainer.js`): the word to read now is marked, the child
  reads it aloud and taps it — it is said (a check) and turns green; a later word is not taken out of turn. After the
  last word that word is said, then the whole sentence, and its picture appears. A round is 3 sentences, from the reading «bag». Only
  sentences of the learned letters (of NUSH stages 1–2 while they make fewer than 3); with one letter — those with it.
  Sentences read are counted in «Успіхи дитини». A round does not roll into the next one by itself: after its last
  sentence «Далі» gives way to «Що далі?» — «🔁 Ще речення» (a new round; «🔁 Прочитати ще раз» when the round
  had all the sentences there are, such as a parent's three), «✏️ Вибрати інші речення» (the own sentences picker)
  and «✔ Завершити» (home, or back to the letter with «Читай з літерою»).
- **Reading — the end of a round («Що далі?», `js/ui/round-end.js`):** in every reading exercise — «Склади», the
  ladder, «По складах», «Картинки», sentences and the dictation — the round does not roll into the next one by itself:
  after its last item «Далі» gives way to «Що далі?» — «🔁 Ще склади / Ще слова / Ще речення» (a new round;
  «🔁 Прочитати ще раз» when the round had all the own items there are), «✏️ Вибрати свої…» (the own syllables,
  words or sentences picker; in the dictation «✏️ Додати своє слово» opens the form for a word of one's own) and
  «✔ Завершити» (home, or back to the letter with «Читай з літерою»). A single item (`#/reading/one/…`) and lesson
  steps have no such choice. Tests: `tests/e2e/round-end.spec.js`.
- **Reading — the child's own answer («Як тобі було?»):** above «Що далі?» the child answers «😊 Легко» or
  «💪 Ще тренуюся» (the voice says «Молодець!» or «Добре! Потренуємося ще.»). It is not needed to go on. One answer
  a round, which can be changed; the next round asks afresh. The answers are counted by exercise
  (`abetka-self-check-v1`: `{ ladder: { easy: 3, practice: 1 } }`, `js/data/self-check.js`, `js/state/self-check.js`),
  shown to the parent and cleared with the rest of the progress. Tests: `tests/unit/self-check.test.js`.
- **Reading — add your own right there («✏️ Додати своє», `js/ui/own-add.js`):** «✏️ Додати своє» in «Що читаємо» of «Склади», the ladder,
  «По складах», «Картинки» and «Речення» opens a field: a syllable, word or sentence typed there
  («сом», «лампа 💡», «Кіт спить.») is checked as in «Свої склади й слова» and for the exercise (`addOwnEntry`: «По складах» takes
  words of two syllables or more, «Картинки» words with a picture — a built-in word gets its own), saved to the own
  lists, the exercise switches to «Мої» and reads it first (`startWith`); one already there is read first too. What
  does not fit is said with the reason, and nothing is saved. «📋 Вибрати зі списку» under the field opens the picker.
  There is no «✏️ Додати своє» on a lesson step, with one letter or for one item. Tests: `tests/e2e/own-add.spec.js`.
- **Reading — own words picked by a tap («Свої слова», `#/reading/pick/words`):** «📋 Вибрати зі списку» under «✏️ Додати своє» on the ladder and
  «По складах» (and the «Склади / Слова / Речення» tabs of the pickers) open a screen with all the built-in words, each
  with its drawing, in groups — one syllable, two, three or more, and «Без картинки» for the plain words
  (`pickWordGroups`). A tap picks a word (with
  its picture) or takes it away; words can be typed in too («лото, море 🌊»): a built-in word typed without a
  picture gets its own, what is not taken is listed with the reason. The list is the own words of «Свої склади й слова»
  (`abetka-reading-own-v1`, at most 100), saved at every change. «Читати» switches to «Мої» and opens «По складах»
  (the ladder when all the words are of one syllable). «Показувати картинку, коли слово прочитано» (`wordPictures`)
  turns the picture after a word on the ladder and in «По складах» on or off — to read without the hint of a
  picture. «Свої склади», «Свої слова» and «Свої речення» share one picker (`js/features/own-picker.js`).
- **Reading — own sentences («Свої речення», `#/reading/pick/sentences`):** «📋 Вибрати зі списку» under «✏️ Додати своє» on «Речення» opens a screen with
  all the built-in sentences, each with its picture, in three groups by the letters they need — the first ones (NUSH
  stages 1–2), then with Д З Б Г Ґ Ч Х Ж Ш, then all (`pickSentenceGroups`). A tap picks one or takes it away; own
  ones are typed in, one per line (Enter adds them, Shift+Enter starts a new line), with a picture-emoji if you like
  («Кіт спить. 😺»), or in the «Речення» field of «Свої склади й слова». `parseOwnSentences` takes 2–8 Ukrainian words
  (a hyphen and «, : ;» inside are fine, digits, quotes and dashes are not), puts in the capital letter and the full
  stop when missing and keeps «!», «?», «…»; several sentences on one line are split after «.», «!», «?» or a picture.
  A built-in sentence typed without a picture gets its own; one without a picture shows none when read. They are kept
  with the own syllables and words (`sentences` in `abetka-reading-own-v1`, at most 100, checked again on load);
  «Читати» switches to «Мої» and reads them, shorter first, in rounds of 3.
- **Reading — dictation with magnets (`#/reading/dictation`):** the other way round from reading: the voice says a
  word («Склади слово: сова.», again with 🔊) and the child builds it from magnets (`js/features/dictation-trainer.js`,
  `js/data/dictation.js`). Words of 3–5 letters with a picture, from the same letters as «Картинки» (and «Мої» — every
  own word that fits, a picture or not; with one letter — its short words with a picture, widened to more letters as
  the other exercises do), shorter first, 5 a round, from the reading «bag». A round with fewer words of its own (two
  own words, a few chosen letters) has all of them and is topped up to 5 from the learned and the starter letters; the
  note says so («Твоїх слів для диктанту: 2, ще 3 — з вивчених літер.»). «Читай з літерою» is not topped up.
  **«✏️ Додати своє слово»** in «Що читаємо» (and in «Що далі?» at the end of a round) opens a field: the typed word («кіт 🐱») is checked as in «Свої склади й слова» and for
  3–5 letters, joins the own words (the same list as «Свої склади й слова» and «Свої слова»), the dictation switches to «Мої»
  and the round starts with it. **«Друковані / Писані»** — the magnets (and the letters already placed) show the
  printed letters or the copybook script ones, drawn from the same strokes as the letter trainer; the choice is kept
  (`dictationScript`).
  The magnets are the word's letters (twice when it has a letter twice) and four it does not have — vowels and
  consonants by turns — mixed (with only two, the word could be half guessed from what is left); vowels are red, consonants blue. A tap on the next letter makes the magnet fly to its place (its
  spot in the bank stays empty); a wrong one shakes and stays, and the voice says the word slowly by syllables
  («Послухай ще раз: со, ва.»); after 2 wrong ones for a place the right magnet lights up. The built word counts with
  the words read. The reading tabs are six now (see «the reading exercises are a switcher» below).
- **Reading — pictures:** every word of the reading exercises has its own drawing (`img/words/`, 164 SVG files named
  by the word in Latin letters: «кіт» → `kit.svg`; one style — flat colours, a dark outline, 256×256). The ladder,
  «По складах», «Картинки», «Речення» and «Чистомовки» show the drawing of the item's emoji (`js/data/word-pictures.js`,
  `js/ui/picture.js`), so a sentence or an own word with the same emoji gets the same drawing; an emoji with no drawing
  (or a drawing that does not load) is shown as the emoji. The drawings are decorative (`alt=""`): the picture options
  stay «Картинка 1–3», so a screen reader does not give the word away. The emoji stays in `data-picture`.
- **Reading — «Читай з літерою» (`#/reading/with/г`):** «📖 Читай з Г» at the end of a letter's «Слова» step opens the reading
  of that letter, as on a page of a primer (`js/data/letter-reading.js`, `letterSource`): «Склади» of its syllables
  only — open («га»), closed («аг») and of three letters («гам»), a round like the usual one — made of the learned
  letters and it (with the first NUSH letters while they make fewer than 3); the ladder, «По складах» and «Картинки»
  of words with it, «Речення» of sentences with it — first those of the learned letters, then of NUSH stages 1–2, then any. The reading tabs keep
  the letter (`#/reading/ladder/with/г`…), an exercise with nothing of it is not offered, «Що читаємо» is
  hidden (on «Склади» it keeps only the kind of syllables), and «↩ До літери Г» leads back to the step it was opened from. A letter with no syllables of its own
  (й, ь) opens «По складах» instead («📖 Читай з Й», `readWithScreen`).
- **Reading — «Свої склади» (`#/reading/pick`):** «📋 Вибрати зі списку» under «✏️ Додати своє» on «Склади» opens a screen to pick the syllables to read:
  a tap on the grid (the open syllables of every consonant, a row each: «ма мо му ми мі ме») picks one, a second tap
  or its × above the grid takes it away; others («сом», «ал») are typed in and checked as in «Свої склади й слова». It is the
  same list as the own syllables of «Свої склади й слова», saved at every change (`js/features/syllable-picker.js`).
  «Читати» switches the reading to «Мої» and reads them; «Очистити» asks first.
- **Reading — «📖 Прочитай» on the «Слова» step:** the word or syllable being written opens in the reading exercise
  that suits it (`readingRouteFor`): a syllable the slide can read («ма», «сом») in «Склади», a word of two syllables
  or more in «По складах» (with its picture when a built-in word has one), any other word («мій», «м’яч») on the
  ladder. Just that one item is read (`#/reading/one/ма`, `#/reading/words/мама`, `#/reading/ladder/мій`), and
  «↩ Назад до слова» leads back to it; the reading tabs lead to the usual exercises.
- **Reading — words and variety:** about 160 words with pictures (`LADDER_WORDS`; the ladder takes those of up to
  6 letters), and 54 plain words without one («добро», «швидко», «читає» — `PLAIN_WORDS`). Plain words go to the
  ladder and «По складах» only (`READING_WORDS`), with no picture after them, never to «Картинки» or the dictation,
  which need a picture to check by. Every exercise draws from a «bag» (`js/data/bag.js`, stored in `abetka-reading-seen-v1`): all its words
  or syllables come out once before any comes back, also across visits, and what was just shown never opens the next
  pass. With the bag, a syllable round takes short consonants too (long ones still first). Only the open exercise makes
  a round, so only what the child sees counts as shown.
- **Lessons:** the last word of a lesson offers "Finish", "Words again" or "Restart the lesson" instead of starting over.
- **A lesson of steps (`js/data/lesson-plan.js`):** besides its letters, a lesson has parts, picked in its editor
  («Що буде в уроці»): «✍️ Літери» (writing the letters, as before), «✏️ Слова уроку», «📝 Напиши», «🧲 Склади», «🪜 Драбинка»,
  «📖 По складах», «🖼️ Картинки», «💬 Речення», «🔊 Диктант» and «🗣 Чистомовка». A new lesson has letters, words,
  «Напиши», syllables, pictures and the dictation; one saved before the parts is its letters and words, as it always was. Each
  part is one step — one round of the exercise — and they go in that order: when a round is over its «Далі» says
  «Далі в уроці: Диктант» and opens the next step; after the last one — «Завершити урок» and the end of the lesson
  («3 кроки: Картинки, Диктант, Чистомовка. Молодець!»). A step with nothing to do is left out: the words without
  words, the чистомовка when no letter has one. The reading steps open the usual screens as a lesson step
  (`#/reading/pictures/lesson`, `#/say/м/lesson`): they read the syllables, words and sentences of every lesson
  letter (`lessonSource`, as «Читай з літерою», the lesson letters counted as learned). Above the exercise the
  lesson strip «📚 Урок: 2 з 5» has a chip for every step — done ones ticked (for this run, in the browser tab), the
  open one outlined — and any of them opens with a tap; on a reading step it takes the place of the reading tabs,
  and «✕» leaves the lesson (the same exercise, the usual way). «▶ Продовжити урок» on the home screen opens the first
  step not done.
- **«📝 Напиши» in a lesson (`#/write/lesson`):** «Письмо» as a lesson step — each lesson letter written by hand as a
  capital and as a small one, then up to 3 of its words that fit the cells (`makeLessonTasks`: small letters, no
  apostrophe, at most 6 letters). The modes («Що пишемо», the letter modes, «Свої») are hidden: the lesson decides.
  Out of the lesson `#/write` is the child's own choice again.
- **Lesson word order:** each run of a lesson (start, "Words again", "Restart") mixes its words, so the list is not learned by heart; syllables still come before words, the previous first item does not open the next run, and a reload keeps the current order.
- **Progress:** each letter chip shows how many times the letter was written in both forms (at most «99+»;
  the exact number is in the hint and in the letter's info sheet — tap the letter title on the letter screen,
  it shows each form and the game separately). The ring in the
img/words/            drawings of the reading words (SVG, one per word)
  header counts learned letters (both forms traced and all 4 pairs found in the game); tapping it opens a sheet
  that explains the marks on the chips and leads to the next started or new letter.

```
index.html            markup of all screens
css/styles.css        styles (tokens → components → screens → responsive)
css/fonts/            self-hosted fonts of the «magnetic board» look: Nunito (text), Pangolin (headings), Rubik (magnet letters); OFL
js/app.js             entry point: routing, steps, lessons, settings, swipes
js/config/grid.js     handwriting grid (line positions and slant)
js/data/              alphabet and pronunciation, shapes of all 33 letters, word bank, digits 0–9 and the squared grid, number-line examples, examples within 10 and the hints after a wrong answer, comparing numbers, number bonds and the scales, the Schulte table
js/geometry/          splines and slant, copybook building blocks, joining letters in a word
js/render/            SVG grid and paths
js/audio/             speech (Web Speech API) and text preparation for speech
js/state/             progress, maths progress, lessons, settings (localStorage)
js/features/          exercises: letter trainer (letters and digits), tracing, forms & game, words, number line, examples, comparing, number bonds, the scales, Schulte table, finding script letters, чистомовки, the dictation, lesson editor
js/ui/                router, header sections and DOM helpers
js/utils/             small helpers (Ukrainian plural forms)
tests/unit/           Vitest: geometry baseline, «Вимова» (the sounds, the rounds of «Туди й назад», the words of «Слово з кінця» and their syllables, the clusters and their steps, the words of «Не губимо звук» and the place of the sound), the lesson plan (parts, steps, the lesson reading source), words and syllables (their kinds and rounds), digits (cell, stroke order), number-line examples and arrowheads, examples and their hints, comparing, number bonds and the scales, the Schulte table, finding script letters, чистомовки, the dictation (words, magnets, topping up a short round), word pictures (a drawing for every word), speech text, router, the theme choice, site build, CI config
tests/e2e/            Playwright: navigation, exercises, guided order, lessons and lesson end, lessons of steps (the editor's parts, one step after another, the strip, ✕, old lessons), reading (where the syllables come from, picked letters, kinds), counters, progress sheet, auto-scroll, apostrophe, maths (digits, number line, examples, comparing, number bonds, the scales: tap, drag, keyboard, too much, balanced, the look, Schulte table), script letters, чистомовки, «Вимова» (the child's sounds, «Туди й назад», «Слово з кінця» with own words, «Будуємо збіг» with the recordings in order, «Не губимо звук» in both modes, recording with a fake microphone), word pictures (load, fall back to the emoji), own words (pick, type, read, the picture switch), the dictation (magnets, wrong ones, the lit magnet, rounds, keyboard, one letter, «Мої» topped up, own word right on the card, script magnets), settings, the dark theme (the system choice and the setting, no white flash, the green board, the paper stays light, the light board unchanged), the board look (self-hosted fonts, colours, magnet letters, section tiles, reading exercises, maths and the letter bar, settings, lessons and the «Свої» pickers, the reading tiles and the last old colours), accessibility (axe, in both themes)
tests/golden/         geometry baseline captured from the old single-file version
```

## «Вимова» (speech)

Practice between a speech therapist's sessions for the sounds a child swallows, swaps or finds hard to blend. The app
does not hear the child (speech recognition of a child's Ukrainian is not reliable, and it needs the internet): the
voice says the sample, the child says it, can record it and hear it back, and the grown-up marks how it went.

The recording («🎙 Скажи», `js/audio/recorder.js`) stays in the tab: never saved or sent. On iPhone (Safari 17+) the
page's audio session is «playback», so the letters' sounds play with the silent switch on; in «playback» Safari gives
no microphone at all — getUserMedia fails at once, without asking. So the recorder switches the session to
«play-and-record» for the recording and back to «playback» after it. A microphone that will not start says why for the
grown-up («Не вдалося увімкнути мікрофон (NotReadableError).»); a refused one tells where to allow it.

- **The child's sounds** (`#/sounds`, «Батькам» → «Звуки для «Вимови»», `js/data/speech-sounds.js`; the «Вимова»
  home only says which they are, with «✏️ Змінити (для дорослого)»): the grown-up ticks them, in the groups a therapist names —
  свистячі (с, з, ц), шиплячі (ш, ж, ч, щ), р and л, задньоязикові (к, г, х, ґ), губні та інші (в, ф, п, б, т, д, м,
  н). At most 8 at once. A child new to «Вимова» starts with в, л, ш, ж, ч, щ — the sounds most often swallowed
  inside a word. Kept in the settings (`speechSounds`); every exercise of «Вимова» starts from them.
- **«Туди й назад»** (`#/speech/mirror/<sound>`, `js/features/speech-mirror.js`): what a therapist asks for —
  syllables both ways. «Пари»: «ка», then the same magnets swap places and it is «ак», for each of а, о, у, и, е, і.
  «Ланцюжок»: «ка-ко-ку» → «ак-ок-ук», the other three vowels, then all six. «Між голосними»: «ака», «око»…, then
  two different vowels «ако», «ока». The voice says each (a chain syllable by syllable); a tap on a magnet plays its
  sound alone (the recordings in `sounds/`). The sound and the mode are in the settings line; the sound is in the
  address.
- **«Слово з кінця»** (`#/speech/word`, `js/features/speech-backchain.js`): for a child who swaps syllables across a
  word («пакітан» for «капітан», «бебемка» for «проблемка») or drops sounds in it. The word is built from its end —
  «тан», «пі-тан», «ка-пі-тан»: the syllables not said yet are empty slots, the new one is lit, and the voice says
  the step by syllables and then whole. The end is already said right, so only one new syllable comes at a time
  (backward chaining, as speech therapists do with long words). Then «Склади по порядку»: the syllables shuffled
  (never in their right order), the voice says the word whole, the child taps them into the slots; a wrong one
  shakes and the hint says to listen again — the order is never shown. A round is 5 words.
  - **The words**: 43 words of 3–4 syllables (`BACKCHAIN_WORDS`), those with the most of the child's sounds first;
    at least two for each of в, л, ш, ж, ч, щ, р, с, з, ц, к, г, х. Or **«Свої слова»**: the words the child says
    wrong, typed by the grown-up — split with «-» as the child should say them («про-блем-ка»), or split by the app
    (`autoSyllables`: a vowel ends a syllable; of two or more consonants a first й, р, л, м, н, в stays before,
    an obstruent before р or л goes on with it, else the first stays). Kept in the settings (`speechOwnWords`).
  - The marks are kept by word.
- **«Будуємо збіг»** (`#/speech/cluster/<cluster>`, `js/features/speech-cluster.js`): two or three consonants
  together, built up step by step — «Окремо» «с · та» (the consonant alone is its recording, then a pause, then the
  voice says «та»; the device voice would say the letter's name), «Протягни» «ССС-та» (the first sound that can be
  held: с, з, ш, ж, в, ф, л, м, н, р, х — «тр» holds р after a short т; the recordings, then the whole «ста»),
  «Разом» «ста», «Разом з голосними» «ста-сто-сту-сти», then «У слові» — words with the cluster at the start, in the
  middle and at the end («стіл», «місто», «міст»), the cluster lit and its place named. 23 clusters (`CLUSTERS`):
  ст, ск, сп, сл, см, сн, св, стр, скр, шк, шп, чк, зв, тр, кр, пр, бр, гр, др, кл, пл, бл, гл; those with the
  child's sounds first, in the order of the sounds. The cluster is in the settings line and the address; the marks
  are kept by cluster.
- **«Не губимо звук»** (`#/speech/sound/<sound>`, `js/features/speech-sound.js`): for a child who drops в, л, ш, ж…
  inside a word. Words with the sound at the start, in the middle and at the end (`SOUND_WORDS`: every sound of
  «Вимова», three words for each place for the sounds most often dropped; each word has the sound once).
  - **«Скажи слово»**: the word in magnets, the sound's letter lit (a gentle glow, none with reduced motion). Two
    start words first (the easy place), then two in the middle and two at the end, where the sound gets lost. The
    round starts with the sound alone (its recording), then the voice says each word slowly; the grown-up marks.
  - **«Де живе звук?»**: the word is only heard (👂), the child taps «Початок», «Середина» or «Кінець». A wrong
    place shakes, the voice says the word again slowly, and the hint says to listen — the place is never shown; the
    right one shows the word with the letter lit and names the place. A right answer at the first try counts as
    clean («Почув: 5 з 6»). The six words are shuffled.
  - The sound (in the address) and the mode are in the settings line; the marks are kept by sound.
- **🎙 «Скажи» / ▶️ «Мій голос»** (`js/audio/recorder.js`, the buttons in `js/features/say-tools.js`): the child says it, the app records (up to 5 s) and plays
  it back at once, so the child hears their own voice next to the sample. The recording stays in the tab: never
  saved, never sent; the next syllable drops it and the microphone is let go. No button where the browser cannot
  record; a refused microphone says how to allow it.
- **«✓ Чисто» / «✗ Ще раз»** — the grown-up's mark. «Ще раз» stays on the syllable and the voice says it slowly;
  the end of a round counts the syllables said clean at the first try. The marks are kept by exercise and sound
  (`abetka-speech-v1`, `js/state/speech-progress.js`).
- **Outside its screens** «Вимова» is used once the grown-up picked the child's sounds (or the child practised):
  - **a lesson part «👄 Вимова»** (the last part, `js/data/lesson-plan.js`): one round of «Туди й назад» with the
    child's sounds, `#/speech/mirror/lesson` (a sound picked there stays in the lesson: `#/speech/mirror/ш/lesson`).
    The round done is the step done; «Далі в уроці: …» or «Завершити урок» leads on, as in the reading steps.
  - **a step of «Заняття на 5 хвилин»** (see below);
  - **«Читання»** (syllables, «Драбинка», «По складах», «Картинки», sentences, the dictation): about half of each round
    has one of the child's sounds, when the letters make such items (`drawFavored` in `js/data/bag.js`, through the
    reading bag: `ReadingBag.favor`). One item (a syllable of another kind in a mixed round) has one with that chance.
    Nothing new is shown, only which of the readable items come out; with too few such items the rest are as before.
  - **«Письмо»**: the same in its rounds of syllables and words (`makeItemTasks` in `js/data/write.js`): about half of
    the five has one of the child's sounds. Single letters (the whole alphabet), own words and a lesson's words are as
    they were.
    A switch under the sounds on `#/speech` («Частіше давати ці звуки в «Читанні» й «Письмі»», on by default) turns
    both off;
  - **a section «Вимова» in «Успіхи дитини»**: the child's sounds (when picked) and, for each exercise, every sound,
    word or cluster said, the most said first: «Ш ✓1 ✗5 ⚠️». ⚠️ — at least 3 «✗ Ще раз» and more of them than clean
    ones; such sounds get a tip («Тренуйте потроху щодня і розкажіть про це логопеду»). The app does not hear the
    child: these are the grown-up's marks.

## «Заняття на 5 хвилин»

A short session for each day, on the home screen: a card «☀️ Заняття на 5 хвилин» with up to four steps (five with «Вимова»), each with
why it is there, and «▶ Почати заняття». The steps, in this order:

1. **Two letters the child mixes up** («Схожі літери»): a pair mixed up in «Писані літери» or «Письмо» (and not
   practised today), else a pair still mixed up in «Схожі літери» (at least 3 mistakes, a third of the answers or more).
2. **A letter**: one started and not finished; else the learned letter not practised for the longest (3 days or more);
   else the next new one.
3. **Reading**, once two letters are learned: syllables (under 50 read), then «Драбинка» (under 30 words), then sentences.
4. **Maths**: a task that is hard (5+ solved, under 60 % at the first try); else the one not practised for the longest;
   a child new to maths starts with «Лічба».

With «Вимова» in use (the child's sounds picked on `#/speech`, or something said there), one step more, right after
the pair: **«Вимова: …»** — the exercise not practised for the longest, in the order «Туди й назад», «Не губимо звук»,
«Будуємо збіг», «Слово з кінця» (the same day: the one said least). It is done after 4 marks (✓ or ✗). The plan is
made once a day: sounds picked today show up in tomorrow's session.

While the session runs, an exercise that is one of its steps has a bar under the header, «☀️ Заняття 1 з 4 · …»
(a letter's step: on all its screens). When the step is done the bar offers «Далі: …», after the last one
«🎉 На сьогодні все!»; «✕» leaves the session (the plan of the day stays).

**No hooks in the exercises.** Each store already counts what was done; `js/data/daily-session.js` (pure,
unit-tested) turns a snapshot of them into one number per thing (`letter:О` — traces of both forms,
`pair:ин` — answers, `read:syllables`, `math:examples` — solved, `speech:mirror` — marks…). The day a number grew is the day that thing was
practised (that is how «not practised for a while» is known), and a step is done when its number grew by enough since
the session began: 5 answers in «Схожі літери», 2 traces of a letter, 5 syllables, 3 words, 2 sentences, 5 maths tasks.
`js/state/daily-session.js` keeps the numbers, those days and today's plan (`abetka-daily-v1`); a new day makes a new
plan. «Скинути прогрес» clears it too.

## For parents: the child's progress

`#/stats` («Успіхи дитини», from «Батькам» → «📊 Відкрити» or «Твої успіхи» → «📊 Для батьків») shows what the
app already keeps in this browser — nothing leaves the device. `js/data/parent-stats.js`
(pure, unit-tested) turns a snapshot of the stores into numbers and tips; `js/features/parent-stats.js` draws them.

- **Що варто зробити** comes first, most useful first: letters started but not finished (six named, «та інші»);
  script letters missed at least twice and more often than found (at most five, most missed first); a maths task with
  at least 5 solved and fewer than 60 % right at the first try; the next reading step (syllables once 5 letters are
  learned, words after 50 syllables, sentences after 30 words); чистомовки once 10 letters are learned and none was
  said; an exercise where the child said «💪 Ще тренуюся» at least 3 times and more often than «😊 Легко»; two letters
  mixed up in «Писані літери» or «Письмо» and not yet trained in «Схожі літери»; a pair still mixed up there. With
  nothing to suggest: «Усе йде добре!». With nothing done yet: a note and a link to the first letter.
- Then four big numbers (letters learned, syllables and words read, maths tasks solved), the 33 letters as on the home
  screen (status and count; a tap opens the letter), and lists for reading, the child's own answers («Як дитина
  оцінює себе»: «😊 4 · 💪 1» by exercise, only those answered), script letters, «Схожі літери» (each pair practised:
  right, mistakes, rounds, ⚠️ when still mixed up; «В інших вправах»: the pairs mixed up elsewhere, with how often),
  «Вимова» (only once it is in use; see «Вимова») and maths.
- **No rows of «—» or «0»:** an exercise not tried yet is named once under its list («Ще не пробували: Речення,
  Чистомовки.»); a row with nothing to tell (no letter mixed up, no round finished) is left out; a section with
  nothing done is not drawn and is named in «Ще не пробували» at the end. «Письмо» tells tried from not tried: words
  written but never at the first try show «0 слів», not «not tried».

## Look: the magnetic board

The site looks like a classroom whiteboard: a light board (`--bg-app`) in a grey frame (`--board-frame`),
dark marker ink (`--ink`) and magnets — consonants blue (`--consonant`), vowels red (`--vowel`),
soft consonants and success green (`--soft`, `--success`). Headings are written in Pangolin
(`--font-hand`), text in Nunito (`--font-sans`), magnet letters in Rubik (`--font-magnet`).
All colours are tokens in `:root` of `css/styles.css`; the red and green there are a shade darker
than the magnets in the design so text on them stays at WCAG AA. The fonts live in `css/fonts/`,
so the site works offline and never calls a font service.

**The exercise's settings are folded** («Письмо», «Писані літери», «Таблиця Шульте»): one dashed line names them,
«⚙️ Літери · А · А–Я · 👀 Бачу ▾», and a tap opens the switches. The line names the pressed button of each group
shown for this mode and follows every change (`js/ui/settings-fold.js`), so the task and the sheet come first on a
child's screen.

In «Склади» the syllable is a row of magnets: white tiles with a dark letter that fill with the
letter's colour under the finger (the letter on the colour turns white). The letters the syllables
come from are small magnets too; in the letter picker a letter that is off the board is a dashed tile.
The round strip shows the syllable being read in dark ink, read ones with a green outline, the rest dashed.

On «Літери» and «Математика» every exercise is a tile outlined in marker ink: magnets on top
(«Р А» for «Чистомовки», «2 + 3» for «Приклади»…, a picture only — `aria-hidden`), the title in
Pangolin, the text and a blue magnet button. Wide screens put the tiles side by side; on phones the
magnets stand beside the title. The letter chips are magnets with an edge in their colour, and the
current tab's icon sits in a pill.

Every exercise card is outlined in marker ink. In «Драбинка», «По складах», «Картинки» and «Речення»
the words are in the magnet font: the rung or word to read is a white tile outlined in blue with a dark
edge, a read word gets a green outline, the words still to read are dashed, and the pictures are white
cards pinned to the board. On wide landscape screens these four exercises use one centred column, and so do
«Диктант», «Лічба», «Сусіди числа», «Фігури» (the shapes only as wide as lets both rows, the hint and «Далі» fit above the tab bar), «Приклади» and
«Порівняй» (its rows of objects, shown after a mistake, go under the numbers, so the card does not jump to two
columns). The two-column layout is kept for exercises with something on the left: the canvas, «Склади», «Склад
числа», «Терези», Schulte. `tests/e2e/wide-layout.spec.js` checks it: the work is in the middle of the card and the
hint takes its whole width.

In maths the answer buttons, the comparison signs and the Schulte cells are number magnets: white
tiles outlined in ink, digits in the magnet font. A wrong answer shakes red for a moment, the right
one turns green; a found Schulte number leaves a green outline. The letter
or digit being learned is a magnet in its colour in the bar on top (smaller on narrow phones, so the
bar stays on one line).

Settings, lessons and the «Свої» pickers are cards outlined in ink too. In «Свої склади / слова / речення»
the places to fill are dashed white tiles: a picked syllable becomes a blue magnet, a picked word or
sentence gets a blue outline with an edge, and the chosen syllables are blue magnets above. The
«Чистомовки» letter chips are white magnets (the open one blue), in «Писані літери» the asked letter is
a blue magnet and the table is white tiles on the board, and the lesson on now is green, with its name
in Pangolin like the other lessons.

The reading exercises («Склади», «Драбинка», «По складах», «Картинки», «Речення», «Диктант») are a switcher, not
tiles: they are one section with one exercise open, while tiles on «Літери» and «Математика» lead away. A grey
track (`.reading-modes`), each exercise with a small picture of what it is (magnets «М А», a little ladder, «со‿ва»
under arcs, a cat, «Ми тут.», «🔊 К»; `zoom: 0.75`); the open one is a raised white segment with blue text and a blue
edge. On a wide screen it stands in one row beside «Що читаємо»; up to 960 px in its own row under it; up to 760 px
the picture goes over the name, like the tab bar, in one row of six (two rows of three under 375 px). It is 52–61 px
high instead of 183 (the square tiles), so the page opens with it in sight: `revealWork` starts from the switcher when
the task fits under it too (all six exercises on a 412×915 phone), otherwise from the task, with the switcher scrolled
away whole rather than cut in half. A letter's screen does the same with its bar (‹ Мм ›) and the steps («1 Велика …
5 Слова»): it opens from the highest of them with which the task still fits («Порівняй» on a laptop: the whole
screen). When the bar is scrolled away or under the header (a phone; the canvas of «Велика» on a laptop), the header
shows it in short — ‹ Мм ⑤ Слова › (`#bar-letter-nav`, only the step's number under 360 px), so the child always sees
which letter and step they are on and can go to the next letter; a tap on it scrolls back to the top. The bar under the
header is hidden then (`visibility`, unless a button of it has the focus): one set of ‹ ›, and no button a finger or a
screen reader finds under the header (Lighthouse counted those as too small targets). The header's «0/33» (letters learned) is shown on the home of «Літери» and on a
letter's screens only: on «Письмо» it stood next to the task counter «0 / 33», which means another thing. The pairs game
cards are white cards outlined in ink (a wrong one red, the right one green), the lesson strip over a letter is green
like the other lesson cards, the steps to come are white dots in the frame colour, and the last iOS colours are gone:
the counting dots, the number line, the crossed-out answers and the picked letters in the lesson dialog use the tokens.

### The green chalkboard (dark theme)

In the evening the white board turns into a green school chalkboard: a deep green board (`--bg-app`) in a wooden frame
(`--wood`, under the header and over the tabs), chalk-white text and outlines (`--ink`, `--text-main`), cards a shade
lighter like a wiped patch of the board. The magnets keep their colours, so white text on them stays AA; text in a
colour uses its `--*-fg` token (the colour itself on the white board, a lighter chalky shade on the green one). The
paper — tracing, the forms, the pairs game, the script letters, the picture cards, the number line — stays a light
sheet with dark ink (`--paper`, `--paper-cool`, `--paper-ink`), so the drawn grid and strokes need no second set of
colours; a drawn word picture outside the paper gets a little sheet of its own.

**Налаштування → Тема**: «🌗 Як у системі» (the default: it follows the phone or computer, also while the app is
open), «☀️ Світла», «🌙 Темна» (`theme` in `abetka-settings-v1`). The theme is `data-theme="light|dark"` on `<html>`:
a tiny script in `<head>` sets it before the first paint (no white flash), then `js/ui/theme.js` keeps it in step
with the setting and the system and sets the browser bar colour (`theme-color`). Every token the dark board changes is
in one block, `:root[data-theme="dark"]`; the light board is exactly as it was. Checked by axe on every page in both
themes (`a11y (dark)`) and by `tests/e2e/dark-theme.spec.js`.

## The page stays put

A page that moves by itself makes a child miss the button they reach for. Checked on every screen on an iPhone SE,
a Pixel 7, an iPad and a desktop (tests/e2e/no-jumps.spec.js keeps the two cases below):
- **Never wider than the screen.** A phone zooms a too wide page out, then back at the first tap — the page jumps.
  Under 360 px a row of switches (`.segmented`: the modes of a letter, «Будиночок / Терези», the theme) shares the
  width and a label may take two lines; «Терези» cut what a tilted pan reaches beyond the edge.
- **Not pulled up when it gets shorter.** A hint of three lines becomes one, «Далі» goes, a panel folds: under a
  child scrolled to the end the browser would pull the page up by as much. `js/ui/keep-scroll.js` sees that pull
  (the page shorter, the scroll gone up to its new end) and puts the scroll back before the paint, holding the height
  with a min-height on `#main` until the next route.

## Sounds

`sounds/` holds recorded single sounds for the reading trainer, generated with [ElevenLabs](https://elevenlabs.io)
(free plan: non-commercial use with attribution). See [sounds/README.md](sounds/README.md) for the file names.
They go with the finger in «Склади»: while it is under «м», «ммм» sounds, then «ааа». A sound plays as recorded up to
its last quarter; if the finger stays longer, it goes back and forth over its steady middle («ping-pong», turning at
peaks of the waveform), with its loudness evened out — a plain loop jumped back in level and pitch every half second and
was heard as waves («м-м-м»). The end of a recording (a possible «мммə») is never played, and every sound is brought to
one level. The sounds of a round are loaded when it
starts — but not before the page is up: at the first tap or key, or a second after the page has loaded
(`js/utils/after-startup.js`); without them (no network) the slide works as before. When no sound plays, the audio is put to sleep, and the
voice speaks only after that: on iPhone the speech voice is silent while Web Audio runs. iPhone also needs a real tap
to allow sound (the first tap or click anywhere unlocks it — a touch that starts a slide may not count), the «playback»
audio session (otherwise the silent switch mutes the sounds but not the voice), and a resume from the «interrupted»
state after the voice has spoken. `#/voice-check` (group Д) plays «ммм» and «ааа» and shows the audio state, to find
why a device is silent.

### Voice notices

The strip at the top (`#voice-notice`) speaks up only when something is really wrong. Voices load in parts on many
phones, so the hint «На цьому пристрої немає українського голосу…» waits until the voice list has not changed for 4 s
(`VOICE_SETTLE_MS`), says nothing while the list is still empty, and shows once per device (`abetka-voice-hint-v1`;
forgotten as soon as a Ukrainian voice turns up). A speech error without a Ukrainian voice quietly retries with the
system voice, and a voice that talks without firing `onstart` is no longer cut off. «Озвучення не запустилося» stays
for speech that really does not start. Tests: `tests/e2e/voice-notice.spec.js` with a fake speech engine.

## Without the internet (PWA)

The published site works offline and can be installed on the home screen (`manifest.webmanifest`, icons in
`img/icons/`, drawn by `scripts/make-icons.mjs` from the «Аа» magnet).

- `sw.js` (the service worker) keeps the whole app on the device, about 3 MB: the page, styles, modules, fonts, word
  pictures and recorded sounds. `scripts/build-site.mjs` fills in its `VERSION` (the commit) and `PRECACHE` (every
  file of `_site`, CSS and JS with the same `?v=` the page asks for; `index.html` as `./`).
- The worker becomes active only when every file is saved; then **Налаштування → Без інтернету** says «✅ Збережено на
  пристрої: працює й без інтернету.»
- The page itself comes from the network first, so an update is seen at once; offline, the saved page (also for
  `index.html` or a link with a query). Everything else comes from the cache first: a new version asks for new
  `?v=` URLs, downloads them all and deletes the old cache.
- In development (no `?v=` on the modules) `js/ui/offline.js` registers nothing, so a cache never hides a change.
- The voice is the device's own: a voice installed on the device speaks offline; a network voice may not.

Tests: `tests/e2e/offline.spec.js` builds the site into a temporary folder, serves it with a server of its own and
then really stops that server (not an emulated offline): everything is cached, the app works without the internet,
a new version replaces the old cache, the manifest icons, nothing registered in development.
`tests/unit/offline.test.js`, `tests/unit/build-site.test.js` (the precache list).

## Running locally

```bash
npm install
npm start            # http://localhost:8080
```

ES modules do not load when `index.html` is opened as a file, so a local server is required (`npm start`).

## Tests

```bash
npm run test:unit    # Vitest
npx playwright test  # Playwright (desktop + mobile)
npm test             # both
npm run test:coverage       # unit tests with coverage (coverage/unit/)
npm run test:e2e:coverage   # e2e tests with coverage (coverage/e2e/)
```

- **Geometry baseline** (`tests/unit/golden.test.js`) compares all 33 letters and the joins in 49 words
  with the baseline of the old version. If a letter shape is changed on purpose,
  re-capture it: `npm run golden:capture -- <path to the index.html to capture from>`.
- **E2E tests** stub `speechSynthesis`, so they assert *what exactly* the voice would say.
- **Accessibility**: axe-core (WCAG 2.1 AA) on every screen; every icon button must have a name — an `aria-label`,
  or, for the tools under a canvas, its visible caption.
- **Label in Name (WCAG 2.5.3)**: a control's name holds the text it shows, so a voice-control user can say what they
  see. axe leaves this rule off (it is experimental), so `tests/e2e/label-in-name.spec.js` checks every visible control
  with an `aria-label` / `aria-labelledby` on 37 screens: its visible text (without `aria-hidden` parts, spaces and
  punctuation) must be inside the name. What it found and how it reads now:
  - the header: «Літери Першачок» was named «Першачок — на головну» → no `aria-label`, the text and a hidden
    « — на головну»;
  - the letters counter «5/33» → «5/33 літер вивчено. Показати успіхи»;
  - the rhyme chips «Мм» → «Мм: чистомовки на М, повторено 1 з 5»;
  - the cards of «Порівняй» → their title and « — послухати» (the badge repeating the title is `aria-hidden`);
  - «Ь» → «Ь — знак м’якшення».
- **Coverage**:
  - `npm run test:coverage` — the unit tests over the pure layers (`js/data`, `js/geometry`, `js/utils`,
    `js/config`, `scripts/build-site.mjs`), with thresholds in `vitest.config.js` (lines 97 %, branches 93 %).
    Report: `coverage/unit/index.html`.
  - `npm run test:e2e:coverage` — the e2e tests with `COVERAGE=1`. Every page records Chromium's V8 coverage of
    the app's own modules (`tests/e2e/fixtures.js`, which the specs import `test` and `expect` from), and
    [monocart-coverage-reports](https://github.com/cenfun/monocart-coverage-reports) writes `coverage/e2e/`.
  - CI measures both. Each e2e shard uploads its raw coverage; the `coverage` job merges them
    (`scripts/merge-coverage.mjs`), puts the table into the job summary, uploads the HTML report, and fails below
    the minimum (`E2E_MINIMUM`: lines 94 %, functions 90 %, branches 78 %).
  - On the day it was added: unit 98 % of lines, e2e 97 % of lines (Istanbul) and 82 % of branches.
- **CI** (`.github/workflows/ci.yml`): unit tests in one job; the e2e suite in three parallel shards
  (`--shard=1/3` … `--shard=3/3`), so none runs into its time limit. Locally: `npx playwright test --shard=1/3`.

### Lighthouse

```bash
npm run lighthouse    # builds _site/ and runs lhci: 5 pages × 3 runs, a phone (needs Chrome or Chromium)
```

- `lighthouserc.json`: the built site (`_site/`, what Pages serves) on a phone, three runs a page —
  `#/`, a letter (`#/letter/М/upper`), `#/reading`, `#/math/shapes`, `#/stats`.
- **Thresholds** (the job fails below them):
  - accessibility, best practices and SEO: **100**;
  - performance: **70** for the median run. Performance moves from run to run, so the threshold is a guard against a
    big step back, not a target. On the day it was added the medians were 84–92.
  - no deprecated browser API and no errors in the console.
- **CI**: the `lighthouse` job puts the table of scores into the job summary and the HTML reports into the
  `lighthouse-report` artifact. The reports stay with the run (`upload.target: filesystem`), not on a public server.
- `@lhci/cli` is pinned in the npm script: a newer Lighthouse can change the scores by itself.
- **What it found on the day it was added:**
  - the voice was called before the first tap on a page opened by a link — Chrome refuses it and warns that it is
    deprecated. Now the app shows «Торкніться будь-якої кнопки» instead (`tests/e2e/voice-activation.spec.js`).
  - the text of a locked mode button («✏️ Штрихи») had a contrast of 2.9:1 (4.2:1 on the dark board). axe in the e2e
    tests skips it (`aria-disabled`), Lighthouse's axe does not. Now 4.7:1 in both themes
    (`tests/e2e/locked-modes.spec.js`).
- **Less work before the first paint** (`#/reading` had fallen to 62–67):
  - the reading screen loaded six letter sounds (~250 KB) and evened them out (~120 ms of CPU on a phone) before its
    text was painted. Lighthouse counts every request that starts before the main content (LCP) in its time, so the
    sounds alone added about 1.5 s. They now wait for `afterStartup` (see Sounds).
  - startup no longer builds what the opening screen does not show: the letter shapes and their data are made on first
    use (`lazy` in `js/data/letters.js`), «Знайди писану» makes its first round when asked, the own-words picker
    builds its grid when opened, and `wordSyllables` remembers its answers.
  - `toLocaleString('uk-UA')` loaded the locale data on the first call (tens of ms); `numberUk` groups the digits
    with a no-break space, as it did (`tests/unit/startup-work.test.js`). «Знайди писану» no longer draws its round at
    startup, so the seeded «random» numbers of the visual tests go to other words: the reading baselines show other
    words, the same layout.
  - locally (5 pages × 3 runs) the medians went from 81 / 70 / 67 / 74 / 75 to 78 / 76 / 74 / 79 / 79; the home page
    moves between 75 and 81 from run to run.
- **Exercises loaded when their screen opens** (`lazyTrainer` in `js/app.js`): the maths exercises (number line,
  examples, counting, neighbours, shapes, comparing, bonds, scales, Schulte), «Писані літери», «Письмо» (with its
  recognizer) and «Схожі літери» are no longer imported with the app; each is made the first time its screen opens. The app starts
  with 71 modules (535 KB) instead of 94 (721 KB). Meanwhile `body[aria-busy="true"]`; the e2e fixture
  (`tests/e2e/fixtures.js`) waits after `page.goto` / `page.reload` until the app has drawn the route
  (`body[data-route]`) and nothing is loading, so the seeded `Math.random` of a test still reaches the exercise.
  Locally (gzip, 5 pages × 3 runs) the medians went from 78 / 70 / 71 / 73 / 72 to 81 / 76 / 75 / 76 / 80; the
  largest content comes ~0.6 s sooner, the blocking time is lower. Tried and dropped: `<link rel="modulepreload">`
  for the whole start graph (it competed with the stylesheet and fonts: 65 / 62) and starting the app after `load`
  (no steady gain: the reading screens are drawn by the script anyway).

- **The «Заняття на 5 хвилин» card in index.html** (the home page had fallen to 66–69 since the card came): the card
  was `hidden` until the script drew it, so its title became the largest content late (LCP ~9 s on a throttled phone)
  and pushed the letters down when it came (CLS 0.24). index.html now has the card as the script draws it for a new
  pupil, as with the letters (`tests/e2e/home-static-letters.spec.js` keeps them the same). Locally (5 pages × 3 runs)
  the medians are 88 / 76 / 74 / 77 / 78, CLS 0.
- **The home page fell to 60 once on `main`** (80–93 on the PRs of the same code; locally 89–90): the runners
  differ a lot from run to run. Still, less is loaded at startup now: «Успіхи дитини» (`js/data/parent-stats.js`,
  `js/features/parent-stats.js`) when it opens, and the word banks of «Вимова» (`js/data/speech.js`) with its
  exercises — the app starts with the small `js/data/speech-sounds.js` (79 modules, 625 KB instead of 81, 666 KB).
  Locally (5 pages × 3 runs) the medians are 89 / 78 / 78 / 79 / 79 (`main` before: 89 / 76 / 76 / 79 / 79).
  Tried and dropped: starting the app after the first paint from a small entry module — the home page went to 92–95,
  but the extra step before `app.js` cost every other page 6–8 (their largest content is drawn by the app); preloading
  the body font (no gain).
- **`import('./x.js')` is versioned too** (`stampModuleImports` in `scripts/build-site.mjs`): the exercises loaded
  when their screen opens were asked for without `?v=`, so they were not among the files kept for offline use (the
  precache has the versioned URLs) and could come from an old version's cache right after an update. Now every
  relative import is versioned (`tests/unit/build-site.test.js`); `tests/e2e/offline.spec.js` opens such an exercise
  without the internet.

### Visual regression

```bash
npm run test:visual:docker   # compare with the baselines, in the same image as CI
npm run test:visual:update   # re-capture the baselines after an intended change of the look
npm run test:visual          # without docker: only inside the CI image (see below)
```

- `tests/visual/screens.visual.js` (config `playwright.visual.config.js`, its own port 4174) takes a screenshot of
  every key screen on desktop and on mobile (Pixel 7) and compares it with
  `tests/visual/__screenshots__/{desktop,mobile}/*.png`: home (empty and with progress), the reading exercises,
  every maths exercise, Schulte, lessons, settings, the parents' stats (empty and filled), the end of a reading
  round («Як тобі було?» / «Що далі?») and two screens in the dark theme. 24 screens × 2 devices.
- **The screens are made deterministic** (`tests/visual/stable.js`): a seeded `Math.random`, a stubbed voice,
  progress and settings seeded into `localStorage`, `uk-UA` and `Europe/Kyiv`, the fonts loaded, animations and the
  caret off. The timer of Schulte is masked.
- **The threshold is in pixels, not a ratio** (`maxDiffPixels: 100`): the same page draws the same pixels, and 0.2 %
  of a desktop screen would already be 1800 pixels — a 3px change of a corner radius (~750 px) would slip through.
  Checked: a changed colour of the «Сусіди числа» cells fails exactly that screen; a 3px corner radius of the answer
  boxes fails exactly the four screens that have them.
- **Fonts render differently on every OS**, so the baselines are made in the CI image
  `mcr.microsoft.com/playwright:v1.63.0-noble` — that is why the scripts run docker. The image tag is the same as in
  the e2e jobs, and `tests/unit/ci-config.test.js` keeps every copy of it in step.
- **CI**: the `visual` job; on a failure it uploads `visual-report` (expected / actual / diff of every screen).
- **Without docker**: the workflow **Update visual screenshots** (`.github/workflows/visual-update.yml`, run by hand
  on a branch, never on `main`) re-captures the baselines in the CI image and commits them to the branch. A push by
  `GITHUB_TOKEN` does not start the checks again: push any commit (or re-run CI) afterwards.

## Deployment

After a merge into `main`, `.github/workflows/pages.yml` publishes the app to GitHub Pages.
One-time setup in the repository: **Settings → Pages → Source: GitHub Actions**.

The workflow runs `node scripts/build-site.mjs`, which copies only the app files into `_site/` and adds
`?v=<commit>` to every CSS/JS URL (including relative ES module imports). Browsers may cache Pages files
for ~10 minutes; versioned URLs keep a new `index.html` from being combined with an old cached
`styles.css` or old modules. With "Deploy from a branch" the files are served without versions, so keep
the source set to **GitHub Actions**.
