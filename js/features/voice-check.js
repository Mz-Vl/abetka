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
}
