import { speechManager } from '../audio/speech.js';
import { CLUSTER_IDS, clusterSteps, clustersFor, mirrorRoundDone, sayable } from '../data/speech.js';
import { SpeechProgress } from '../state/speech-progress.js';
import { SayTools, playLetterSound, playLetterSounds } from './say-tools.js';

const VOWELS = 'аоуиеіяюєї';
/** The pause between the sound and the syllable in «с · та». */
export const CLUSTER_APART_MS = 500;

const STEP_NAME = {
  apart: 'Окремо', stretch: 'Протягни', together: 'Разом', chain: 'Разом з голосними', word: 'У слові',
};
const PLACE_NAME = { start: 'на початку', middle: 'в середині', end: 'в кінці' };

/**
 * «Будуємо збіг»: consonants that come together, built step by step — «с · та» apart, «ссс-та» with the long sound
 * held, «ста», «ста-сто-сту-сти», then words with the cluster at the start, the middle and the end. The voice (and the
 * recorded sounds, for a consonant alone) says each step; the child says it and can record it; the grown-up marks.
 */
export class SpeechClusterTrainer {
  constructor({ sounds, cluster = null }) {
    this.soundsOf = sounds;
    this.cluster = cluster;
    this.onChange = () => {};
    this.token = 0;
    const $ = (id) => document.getElementById(id);
    this.clustersEl = $('cl-clusters');
    this.stage = $('cl-stage');
    this.dirEl = $('cl-dir');
    this.countEl = $('cl-count');
    this.hintEl = $('hint-cl');
    this.hintText = $('hint-text-cl');
    this.listenBtn = $('btn-cl-listen');
    this.markRow = $('cl-mark');
    this.nextBtn = $('btn-cl-next');
    this.tools = new SayTools({ record: $('btn-cl-record'), play: $('btn-cl-play'), hint: (t) => this.hint(t) });

    this.listenBtn.addEventListener('click', () => this.say());
    $('btn-cl-clean').addEventListener('click', () => this.mark(true));
    $('btn-cl-again').addEventListener('click', () => this.mark(false));
    this.nextBtn.addEventListener('click', () => (this.over ? this.start() : this.next()));
    this.stage.addEventListener('click', (e) => {
      const m = e.target.closest('.cl-magnet');
      if (m) playLetterSound(m.dataset.letter);
    });
    this.clustersEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cluster]');
      if (b && b.dataset.cluster !== this.cluster) { this.cluster = b.dataset.cluster; this.onChange(); this.start(); }
    });
  }

  /** The clusters: those with the child's sounds first. */
  drawClusters() {
    const list = clustersFor(this.soundsOf());
    if (!CLUSTER_IDS.includes(this.cluster)) this.cluster = list[0];
    this.clustersEl.replaceChildren(...list.map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'segmented-btn cl-chip';
      b.dataset.cluster = id;
      b.textContent = id.toUpperCase();
      b.setAttribute('aria-label', `Збіг ${id.toUpperCase()}`);
      b.setAttribute('aria-pressed', String(id === this.cluster));
      return b;
    }));
    this.clustersEl.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }

  start() {
    this.drawClusters();
    this.steps = clusterSteps(this.cluster);
    this.index = 0;
    this.clean = 0;
    this.said = 0;
    this.over = false;
    this.show({ auto: true });
  }

  get step() { return this.steps[this.index]; }

  magnet(ch, cls = '') {
    const m = document.createElement('button');
    m.type = 'button';
    m.className = `magnet cl-magnet ${VOWELS.includes(ch) ? 'm-red' : 'm-blue'} ${cls}`.trim();
    m.dataset.letter = ch;
    m.textContent = ch.toUpperCase();
    m.setAttribute('aria-label', `Звук ${ch.toUpperCase()}`);
    return m;
  }

  group(text, cls = '') {
    const g = document.createElement('span');
    g.className = `cl-group ${cls}`.trim();
    for (const ch of text) g.append(this.magnet(ch));
    return g;
  }

  draw() {
    const s = this.step;
    const row = document.createElement('div');
    row.className = 'cl-row';
    if (s.kind === 'apart') {
      row.append(this.group(s.first), Object.assign(document.createElement('span'), { className: 'cl-gap', textContent: '·' }), this.group(s.rest));
    } else if (s.kind === 'stretch') {
      const long = this.magnet(s.long, 'is-stretched');
      long.textContent = s.long.toUpperCase().repeat(3);
      row.append(...[s.before && this.group(s.before), long, this.group(s.after)].filter(Boolean));
    } else if (s.kind === 'chain') {
      s.text.split('-').forEach((syl, i) => {
        if (i) row.append(Object.assign(document.createElement('span'), { className: 'sm-dash', textContent: '-' }));
        row.append(this.group(syl));
      });
    } else if (s.kind === 'word') {
      const at = s.text.indexOf(this.cluster);
      const g = document.createElement('span');
      g.className = 'cl-group';
      [...s.text].forEach((ch, i) => g.append(this.magnet(ch, i >= at && i < at + this.cluster.length ? 'is-cluster' : '')));
      row.append(g);
    } else {
      row.append(this.group(s.text));
    }
    return row;
  }

  show({ auto = false } = {}) {
    this.tools.forget();
    this.marked = false;
    this.hint('');
    const s = this.step;
    this.stage.replaceChildren(this.draw());
    this.stage.dataset.kind = s.kind;
    this.stage.dataset.text = s.text;
    this.stage.classList.toggle('is-long', s.kind === 'chain');
    this.stage.setAttribute('aria-label', `Скажи: ${sayable(s.text)}`);
    this.dirEl.textContent = s.kind === 'word' ? `${STEP_NAME.word} · ${this.cluster.toUpperCase()} ${PLACE_NAME[s.place]}` : STEP_NAME[s.kind];
    this.countEl.textContent = `${this.index + 1} / ${this.steps.length}`;
    this.markRow.hidden = false;
    this.nextBtn.querySelector('span').textContent = 'Далі ➡️';
    if (auto) this.say(true);
  }

  /**
   * What the step sounds like. A consonant alone is its recording (the device voice says its name, «ес»):
   * apart — «с», a pause, «та»; held — «т», the long «ррр», then the whole «тра».
   */
  async say(auto = false) {
    if (this.over) return;
    const token = ++this.token;
    const s = this.step;
    const voice = (text, rate = 0.8) => { if (token === this.token) speechManager.speak(text, null, auto, { rate }); };
    speechManager.stop();
    if (s.kind === 'apart') {
      await playLetterSounds(s.first);
      await new Promise((r) => setTimeout(r, CLUSTER_APART_MS));
      voice(s.rest);
    } else if (s.kind === 'stretch') {
      await playLetterSounds(s.before + s.long);
      voice(s.text);
    } else {
      voice(sayable(s.text));
    }
  }

  next() {
    this.index += 1;
    if (this.index >= this.steps.length) { this.finish(); return; }
    this.show({ auto: true });
  }

  mark(clean) {
    if (this.over) return;
    if (clean) {
      SpeechProgress.clean('cluster', this.cluster);
      if (!this.marked) { this.clean += 1; this.said += 1; }
      this.next();
      return;
    }
    SpeechProgress.again('cluster', this.cluster);
    if (!this.marked) this.said += 1;
    this.marked = true;
    this.hint(this.step.kind === 'word' ? 'Ще раз — повільно, звук за звуком.' : 'Ще раз — повільніше. Можна спершу окремо, потім разом.');
    speechManager.speak(sayable(this.step.text), null, true, { rate: 0.6 });
  }

  finish() {
    this.over = true;
    this.token += 1;
    SpeechProgress.roundDone('cluster', this.cluster);
    this.tools.forget();
    const text = mirrorRoundDone(this.clean, this.said);
    this.hint(text, true);
    this.markRow.hidden = true;
    this.nextBtn.querySelector('span').textContent = '🔁 Ще раз';
    speechManager.speak(text.replace(' ⭐', ''), null, true);
  }

  hint(text, success = false) {
    this.hintText.textContent = text;
    this.hintEl.hidden = !text;
    this.hintEl.classList.toggle('success-banner', success);
  }

  stop() {
    this.token += 1;
    speechManager.stop();
    this.tools.reset();
  }
}
