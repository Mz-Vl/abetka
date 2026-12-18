import { speechManager } from '../audio/speech.js';
import { SIMILAR_LETTERS_MAP, shownCase, spokenCase } from '../data/alphabet.js';
import { ALPHABET_DATA } from '../data/letters.js';
import { createSvgElement, renderCalligraphyGrid } from '../render/svg.js';
import { ProgressStore } from '../state/progress.js';

/**
 * "Compare" step (4 forms of a letter) and the "Find the pair" game
 */
export class ComparisonAndGameController {
  constructor(letterKey) {
    this.letterKey = letterKey;
    this.data = ALPHABET_DATA[letterKey];
    this.refGrid = document.getElementById('reference-grid');
    this.refBanner = document.getElementById('ref-banner-3');
    this.refDesc = document.getElementById('ref-active-desc');
    this.speakRefBtn = document.getElementById('btn-speak-ref');
    this.scoreEl = document.getElementById('game-score');
    this.questionEl = document.getElementById('game-question');
    this.speakQuestionBtn = document.getElementById('btn-speak-question');
    this.targetCardEl = document.getElementById('game-target-card');
    this.optionsGridEl = document.getElementById('game-options-grid');
    this.feedbackEl = document.getElementById('game-feedback');
    this.nextBtn = document.getElementById('btn-next-question');

    this.currentRefSpeech = '';
    this.currentQuestionSpeech = '';
    this.score = 0;
    this.currentTaskIndex = 0;
    this.isAnswered = false;

    this.speakRefBtn.addEventListener('click', () => speechManager.speak(this.currentRefSpeech, this.speakRefBtn));
    this.speakQuestionBtn.addEventListener('click', () => speechManager.speak(this.currentQuestionSpeech, this.speakQuestionBtn));
    this.nextBtn.addEventListener('click', () => {
      speechManager.stop();
      this.currentTaskIndex = (this.currentTaskIndex + 1) % this.tasks.length;
      this.loadTask();
    });

    this.setLetter(letterKey);
  }

  setLetter(newLetterKey) {
    if (!ALPHABET_DATA[newLetterKey]) return;
    this.letterKey = newLetterKey;
    this.data = ALPHABET_DATA[newLetterKey];
    const phon = this.data.phonetic;

    const headingSpan = document.getElementById('ref-section-heading');
    if (headingSpan) headingSpan.textContent = this.data.letter === 'Ь' ? 'Усі 4 форми знака «Ь»' : `Усі 4 форми літери «${this.data.letter}${this.data.lowerLetter}»`;

    const intro = (name) => `Натисни на будь-яку картку з динаміком, щоб почути розповідь про ${name}.`;
    this.refDesc.textContent = intro(shownCase(this.data.letter, 'acc'));
    this.currentRefSpeech = intro(spokenCase(phon, 'acc'));
    this.currentTaskIndex = 0;

    this.rebuildTasks();
    this.renderReferenceCards();
    this.loadTask();
  }

  rebuildTasks() {
    const ch = this.data.letter;
    const low = this.data.lowerLetter;
    const phon = this.data.phonetic;
    const [sim1, sim2] = SIMILAR_LETTERS_MAP[ch] || ['О', 'Л'];

    this.tasks = [
      {
        question: `Знайди велику писану пару для «${ch}»:`,
        speech: `Знайди велику писану пару для ${spokenCase(phon, 'gen')}.`,
        target: { letter: ch, formId: 'print-upper' },
        correctKey: `${ch}:script-upper`,
        options: [
          { key: `${ch}:script-upper`, letter: ch, formId: 'script-upper' },
          { key: `${ch}:script-lower`, letter: ch, formId: 'script-lower' },
          { key: `${sim1}:script-upper`, letter: sim1, formId: 'script-upper' }
        ]
      },
      {
        question: `Знайди маленьку писану пару для «${low}»:`,
        speech: `Знайди маленьку писану пару для маленької ${spokenCase(phon, 'gen')}.`,
        target: { letter: ch, formId: 'print-lower' },
        correctKey: `${ch}:script-lower`,
        options: [
          { key: `${ch}:script-lower`, letter: ch, formId: 'script-lower' },
          { key: `${sim1}:script-lower`, letter: sim1, formId: 'script-lower' },
          { key: `${sim2}:script-lower`, letter: sim2, formId: 'script-lower' }
        ]
      },
      {
        question: `Яка друкована літера відповідає цій великій писаній «${ch}»?`,
        speech: `Яка друкована літера відповідає цій великій писаній ${spokenCase(phon, 'dat')}?`,
        target: { letter: ch, formId: 'script-upper' },
        correctKey: `${ch}:print-upper`,
        options: [
          { key: `${ch}:print-upper`, letter: ch, formId: 'print-upper' },
          { key: `${ch}:print-lower`, letter: ch, formId: 'print-lower' },
          { key: `${sim2}:print-upper`, letter: sim2, formId: 'print-upper' }
        ]
      },
      {
        question: `Яка друкована літера відповідає цій маленькій писаній «${low}»?`,
        speech: `Яка друкована літера відповідає цій маленькій писаній ${spokenCase(phon, 'dat')}?`,
        target: { letter: ch, formId: 'script-lower' },
        correctKey: `${ch}:print-lower`,
        options: [
          { key: `${ch}:print-lower`, letter: ch, formId: 'print-lower' },
          { key: `${sim1}:print-lower`, letter: sim1, formId: 'print-lower' },
          { key: `${sim2}:print-lower`, letter: sim2, formId: 'print-lower' }
        ]
      }
    ];
  }

  getFormObject(letterChar, formId) {
    const entry = ALPHABET_DATA[letterChar] || this.data;
    return entry.forms.find(f => f.id === formId) || entry.forms[0];
  }

  buildMiniLetterSvg(formObj) {
    const svg = createSvgElement('svg', {
      viewBox: '45 30 270 265',
      preserveAspectRatio: 'xMidYMid meet'
    });

    renderCalligraphyGrid(svg, true);

    const isScript = formObj.category === 'script';
    const strokeColor = isScript ? '#1d4ed8' : '#334155';

    formObj.paths.forEach(dStr => {
      svg.appendChild(createSvgElement('path', {
        d: dStr,
        fill: 'none',
        stroke: strokeColor,
        'stroke-width': '12',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
    });

    return svg;
  }

  renderReferenceCards() {
    this.refGrid.innerHTML = '';
    this.data.forms.forEach(form => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'form-card';

      const speakerIcon = document.createElement('span');
      speakerIcon.className = 'form-card-speaker';
      speakerIcon.setAttribute('aria-hidden', 'true');
      speakerIcon.textContent = '🔊';

      const svg = this.buildMiniLetterSvg(form);
      const title = document.createElement('div');
      title.className = 'form-label';
      title.textContent = form.title;

      const badge = document.createElement('span');
      badge.className = 'form-sublabel';
      badge.setAttribute('aria-hidden', 'true'); // repeats the title («Велика друкована»): not read twice
      badge.textContent = form.badge;
      // the name is the title the child sees, then what the tap does (Label in Name)
      const action = document.createElement('span');
      action.className = 'visually-hidden';
      action.textContent = ' — послухати';

      card.appendChild(speakerIcon);
      card.appendChild(svg);
      card.appendChild(title);
      card.appendChild(badge);
      card.appendChild(action);

      card.addEventListener('click', () => {
        this.refGrid.querySelectorAll('.form-card').forEach(c => c.classList.remove('highlighted'));
        card.classList.add('highlighted');
        this.refDesc.textContent = form.description;
        this.currentRefSpeech = form.speechText;
        this.refBanner.style.borderColor = '#60a5fa';
        speechManager.speak(form.speechText, card);
      });

      this.refGrid.appendChild(card);
    });
  }

  loadTask() {
    this.isAnswered = false;
    this.feedbackEl.className = 'game-feedback hidden';
    this.nextBtn.style.display = 'none';

    const task = this.tasks[this.currentTaskIndex];
    this.questionEl.textContent = task.question;
    this.currentQuestionSpeech = task.speech;

    const targetFormObj = this.getFormObject(task.target.letter, task.target.formId);
    this.targetCardEl.innerHTML = '';
    this.targetCardEl.appendChild(this.buildMiniLetterSvg(targetFormObj));
    const tag = document.createElement('div');
    tag.className = 'target-tag';
    tag.textContent = targetFormObj.title;
    this.targetCardEl.appendChild(tag);

    const shuffledOptions = [...task.options].sort(() => Math.random() - 0.5);

    this.optionsGridEl.innerHTML = '';
    shuffledOptions.forEach((opt, idx) => {
      const optFormObj = this.getFormObject(opt.letter, opt.formId);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.dataset.optionKey = opt.key;
      btn.setAttribute('aria-label', `Варіант ${idx + 1}`);
      btn.appendChild(this.buildMiniLetterSvg(optFormObj));

      btn.addEventListener('click', () => this.handleOptionClick(btn, opt.key, task.correctKey));
      this.optionsGridEl.appendChild(btn);
    });
  }

  handleOptionClick(btnEl, selectedKey, correctKey) {
    if (this.isAnswered) return;

    if (selectedKey === correctKey) {
      this.isAnswered = true;
      btnEl.classList.add('correct');
      ProgressStore.markGameTask(this.letterKey, this.currentTaskIndex);
      if (typeof this.onProgress === 'function') this.onProgress();
      this.score += 1;
      this.scoreEl.textContent = this.score;

      this.feedbackEl.textContent = '🌟 Молодець! Це правильна пара!';
      this.feedbackEl.className = 'game-feedback is-correct';
      this.nextBtn.style.display = 'inline-flex';
      speechManager.speak('Молодець!', null, true);

      this.optionsGridEl.querySelectorAll('.option-btn').forEach(b => { b.disabled = true; });
    } else {
      btnEl.classList.add('wrong');
      this.feedbackEl.textContent = '💡 Спробуй ще раз! Зверни увагу на форму та нахил літери.';
      this.feedbackEl.className = 'game-feedback is-wrong';
      speechManager.speak('Ні, спробуй ще.', null, true);
      setTimeout(() => btnEl.classList.remove('wrong'), 600);
    }
  }
}


