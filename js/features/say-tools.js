import { VoiceRecorder } from '../audio/recorder.js';
import { soundUrl } from '../audio/slide-sound.js';
import { speechManager } from '../audio/speech.js';

/**
 * «🎙 Скажи» and «▶️ Мій голос» of a «Вимова» exercise: record the child, play it back at once and again on a tap.
 * No «Скажи» where the browser cannot record; a refused microphone is told with `hint`.
 */
export class SayTools {
  /** @param {{ record: HTMLButtonElement, play: HTMLButtonElement, hint: (text: string) => void }} o */
  constructor({ record, play, hint }) {
    this.recordBtn = record;
    this.playBtn = play;
    this.recorder = new VoiceRecorder();
    record.hidden = !VoiceRecorder.supported;
    this.recorder.onState = () => this.draw();
    this.recorder.onRecorded = () => { this.recorder.play(); };
    this.recorder.onError = (why) => hint(why === 'denied'
      ? 'Мікрофон не дозволено. Дозвольте його в налаштуваннях браузера, щоб записати голос.'
      : 'Не вдалося увімкнути мікрофон.');
    record.addEventListener('click', () => (this.recorder.recording ? this.recorder.stop() : this.recorder.start()));
    play.addEventListener('click', () => this.recorder.play());
  }

  draw() {
    const rec = this.recorder.recording;
    this.recordBtn.classList.toggle('is-recording', rec);
    this.recordBtn.querySelector('.tool-label').textContent = rec ? 'Стоп' : 'Скажи';
    this.recordBtn.querySelector('.tool-icon').textContent = rec ? '⏹' : '🎙';
    this.recordBtn.title = rec ? 'Зупинити запис' : 'Записати свій голос';
    this.playBtn.hidden = !this.recorder.url;
  }

  /** Another syllable or word: the recording is dropped. */
  forget() { this.recorder.forget(); this.draw(); }

  /** Off: no recording, the microphone let go. */
  reset() { this.recorder.reset(); }
}

/** A letter's recorded sound alone (a tap on a magnet). */
export function playLetterSound(ch) {
  const url = soundUrl(ch);
  if (!url || !speechManager.isEnabled) return;
  try { new Audio(url).play()?.catch?.(() => {}); } catch (e) { /* no audio */ }
}
