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
    // for the adult: the browser's reason, so a microphone that will not start can be looked into
    this.recorder.onError = (why, name) => hint(why === 'denied'
      ? 'Мікрофон не дозволено. Дозвольте його в налаштуваннях браузера (на iPhone: Налаштування → Safari → Мікрофон), щоб записати голос.'
      : `Не вдалося увімкнути мікрофон${name ? ` (${name})` : ''}.`);
    record.addEventListener('click', () => {
      if (this.recorder.recording) { this.recorder.stop(); return; }
      // the voice of the app is quiet while the child speaks (and on iPhone it would hold the audio session)
      speechManager.stop();
      this.recorder.start();
    });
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

/**
 * Letters' recorded sounds one after another («с», then «т»); resolves when the last ends (at once with the sound off).
 * Each waits for the one before, so «т» is not lost under «с».
 */
export async function playLetterSounds(chars) {
  if (!speechManager.isEnabled) return;
  for (const ch of chars) {
    const url = soundUrl(ch);
    if (!url) continue;
    await new Promise((resolve) => {
      try {
        const a = new Audio(url);
        a.onended = resolve;
        a.onerror = resolve;
        // a sound that never ends (no audio output): go on after a while
        setTimeout(resolve, 2500);
        a.play()?.catch?.(resolve);
      } catch (e) { resolve(); }
    });
  }
}
