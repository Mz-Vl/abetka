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
|  |  | `zh.mp3` | ж |  |  |

File names are Latin letters only (г → `h`, ґ → `g`, и → `y`, і → `i`, х → `kh`), with no spaces: they are
loaded by URL on GitHub Pages, and Cyrillic or decomposed letters (й, ї) in a file name break that.
