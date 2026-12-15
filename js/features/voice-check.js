import { SlideSound, soundUrl } from '../audio/slide-sound.js';
import { speechManager } from '../audio/speech.js';
import { VOICE_CHECK_GROUPS } from '../data/voice-check.js';

/** Fills the voice check page: a table per group, one button per variant. */
export function renderVoiceCheck(container, voiceNameEl) {
  // voices often load a moment after the page opens: show the name again a bit later and after each tap
  const showVoice = () => {
    speechManager.loadVoices();
    const voice = speechManager.ukVoice;
    voiceNameEl.textContent = voice ? `${voice.name} (${voice.lang})` : 'український голос не знайдено — звучить стандартний';
  };
  showVoice();
  setTimeout(showVoice, 1000);
  container.onclick = showVoice;
  if (container.childElementCount) return;
  for (const g of VOICE_CHECK_GROUPS) {
    const section = document.createElement('section');
    section.className = 'voicecheck-group';
    const h = document.createElement('h2');
    h.textContent = `${g.key}. ${g.title}`;
    const q = document.createElement('p');
    q.className = 'voicecheck-question';
    q.textContent = g.question;
    section.append(h, q);
    for (const row of g.rows) {
      const line = document.createElement('div');
      line.className = 'voicecheck-row';
      line.setAttribute('role', 'group');
      line.setAttribute('aria-label', row.name);
      const name = document.createElement('span');
      name.className = 'voicecheck-name';
      name.textContent = row.name;
      name.setAttribute('aria-hidden', 'true');
      line.appendChild(name);
      for (const v of row.variants) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'voicecheck-btn';
        btn.dataset.variant = v.id;
        btn.innerHTML = '<span class="voicecheck-id"></span><span class="voicecheck-label"></span>';
        btn.firstChild.textContent = v.id;
        btn.lastChild.textContent = v.label;
        btn.setAttribute('aria-label', `${v.id}: ${v.label}`);
        btn.addEventListener('click', () => speechManager.speak(v.text, btn, false, { rate: v.rate ?? null }));
        line.appendChild(btn);
      }
      section.appendChild(line);
    }
    container.appendChild(section);
  }
  container.appendChild(recordedSoundCheck());
}

/**
 * The recorded sounds of the reading path («ммм», «ааа»), played the way the reading plays them, with what the
 * device says about them: on iPhone they can be silent for reasons the page cannot see otherwise.
 */
function recordedSoundCheck() {
  const section = document.createElement('section');
  section.className = 'voicecheck-group';
  section.innerHTML = '<h2>Д. Записані звуки (читання)</h2>'
    + '<p class="voicecheck-question">Натисніть першу кнопку: має прозвучати «ммм», потім «ааа». '
    + 'Друга кнопка грає той самий «ммм» іншим способом. Якщо тихо — надішліть рядки «Стан» нижче.</p>';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'voicecheck-btn';
  btn.id = 'voicecheck-recorded';
  btn.textContent = '▶ Зіграти «ммм» і «ааа»';
  const status = document.createElement('p');
  status.className = 'voicecheck-status';
  status.id = 'voicecheck-recorded-status';
  status.setAttribute('aria-live', 'polite');
  const sound = new SlideSound({ target: section });
  let clock = ''; // whether the audio clock moves while «ммм» plays
  const show = (step) => {
    const ctx = sound.ctx;
    const session = typeof navigator !== 'undefined' && navigator.audioSession ? navigator.audioSession.type : 'немає';
    const parts = [
      `Стан: ${step}`,
      `звук сторінки: ${ctx ? `${ctx.state}, ${ctx.sampleRate} Гц` : (window.AudioContext || window.webkitAudioContext ? 'ще не ввімкнено' : 'не підтримується')}`,
      `пробудження: ${sound.lastResume === 'none' ? 'не потрібне' : sound.lastResume}`,
      `режим iPhone: ${session}`,
      `файли: ${sound.isReady('м') && sound.isReady('а') ? 'готові' : 'не завантажені'}`,
    ];
    if (clock) parts.push(`годинник: ${clock}`);
    if (sound.lastError) parts.push(`помилка: ${sound.lastError}`);
    status.textContent = parts.join(' · ');
  };
  btn.addEventListener('click', async () => {
    speechManager.stop();
    sound.unlock();
    sound.resume();
    show('завантаження');
    await Promise.all([sound.load('м', true), sound.load('а', true)]);
    sound.resume();
    sound.play('м');
    const startedAt = sound.ctx ? sound.ctx.currentTime : 0;
    clock = '';
    show('грає «ммм»');
    setTimeout(() => {
      const moved = sound.ctx ? sound.ctx.currentTime - startedAt : 0;
      clock = moved > 0.1 ? `іде (+${moved.toFixed(2)} с)` : 'стоїть';
      show('грає «ммм»');
    }, 600);
    setTimeout(() => { sound.play('а'); show('грає «ааа»'); }, 1200);
    setTimeout(() => { sound.stop(); show('готово'); }, 2400);
  });
  section.append(btn, status, plainSoundCheck());
  show('ще не грали');
  return section;
}

/** The same «ммм» file played by a plain audio element, without Web Audio: tells the two ways apart. */
function plainSoundCheck() {
  const wrap = document.createElement('div');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'voicecheck-btn';
  btn.id = 'voicecheck-plain';
  btn.textContent = '▶ Зіграти «ммм» звичайним способом';
  const status = document.createElement('p');
  status.className = 'voicecheck-status';
  status.id = 'voicecheck-plain-status';
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Стан: ще не грали';
  btn.addEventListener('click', () => {
    speechManager.stop();
    let audio;
    try { audio = new Audio(soundUrl('м')); } catch (e) {
      status.textContent = `Стан: не підтримується · ${e && e.message ? e.message : e}`;
      return;
    }
    status.textContent = 'Стан: запуск';
    audio.addEventListener('ended', () => { status.textContent = 'Стан: дограв до кінця'; });
    audio.addEventListener('error', () => { status.textContent = 'Стан: файл не завантажився'; });
    Promise.resolve(audio.play()).then(
      () => { status.textContent = 'Стан: грає'; },
      (err) => { status.textContent = `Стан: не грає · ${err && err.name ? err.name : ''} ${err && err.message ? err.message : err}`; },
    );
  });
  wrap.append(btn, status);
  return wrap;
}
