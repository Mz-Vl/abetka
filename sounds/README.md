# Sounds

Recorded sounds for the reading trainer: one steady sound per file, so the app can play it while the child slides a
finger under a letter (the device voice cannot say a single sound — it says the letter name, «ем» instead of «м»).

Generated with [ElevenLabs](https://elevenlabs.io) (free plan: non-commercial use with attribution).
The «Склади» trainer plays them under the finger (`js/audio/slide-sound.js`); the deploy copies the mp3 files only.

| File | Sound | File | Sound | File | Sound |
|---|---|---|---|---|---|
| `a.mp3` | а | `m.mp3` | м | `kh.mp3` | х |
| `o.mp3` | о | `n.mp3` | н | `h.mp3` | г |
| `u.mp3` | у | `l.mp3` | л | `g.mp3` | ґ |
| `y.mp3` | и | `r.mp3` | р | `b.mp3` | б |
| `i.mp3` | і | `v.mp3` | в | `d.mp3` | д |
| `e.mp3` | е | `f.mp3` | ф | `k.mp3` | к |
| `ya.mp3` | я | `s.mp3` | с | `p.mp3` | п |
| `yu.mp3` | ю | `z.mp3` | з | `t.mp3` | т |
| `yi.mp3` | ї | `sh.mp3` | ш | `j.mp3` | й |
| `ye.mp3` | є | `zh.mp3` | ж | `ch.mp3` | ч |
|  |  |  |  | `ts.mp3` | ц |
|  |  |  |  | `shch.mp3` | щ |

`ya.mp3`, `yu.mp3`, `ye.mp3`, `yi.mp3` are the two sounds of the letter ([йа], [йу], [йе], [йі]): they are heard under
the letter at the start of a syllable («ям») and after a consonant too («ля»). There are no soft consonants recorded
yet, so «л» in «ля» is the hard `l.mp3`, and the [й] start of `ya.mp3` after it is what makes the syllable heard as
«ля»: a plain `a.mp3` there was heard as «ла». The device voice says the whole soft syllable after the slide.

These four recordings are long, «йааааа» (about 1.6 s, recorded again in December 2026): [й] in the first 0.15–0.25 s,
then the vowel held steady for 0.6 s or more, then it fades. They are held like the other vowels (`sustainData` in
`js/audio/slide-sound.js`): the first quarter of the sound is played once — that is where [й] is — and a finger that
stays goes back and forth over the steady vowel in the middle. On these files the hold starts at 0.32–0.37 s, after [й].
The first recordings were short (the vowel lasted about a tenth of a second); held, they were heard as «я-я-я», so they
were played once and a longer finger heard silence. A new recording of я, ю, є, ї must keep [й] short and at the
start, within the first quarter of the sound: otherwise [й] comes back in the hold. `tests/unit/slide-sound.test.js`
checks that the files are the long ones and that the hold of such a sound has no [й] in it.

File names are Latin letters only (г → `h`, ґ → `g`, и → `y`, і → `i`, х → `kh`, ц → `ts`, ч → `ch`, щ → `shch`), with no spaces: they are
loaded by URL on GitHub Pages, and Cyrillic or decomposed letters (й, ї) in a file name break that.

`ch.mp3`, `ts.mp3` and `shch.mp3` were generated with a vowel after the consonant (alone, «щ» came out as «ш»;
«що» gave a right «щ»). They were trimmed where the vowel starts: the first 5 ms frame after 0.1 s where less than
45% of the level is above 2.5 kHz (a voiced vowel is low, «ч», «ц», «щ» are hiss), 2 ms earlier, with a 10 ms fade
out; mono, 44.1 kHz, 128 kbit/s. A recording for a short consonant must not have a vowel after it: the app takes the
loudest moment of a short sound, and that would be the vowel.
