import { speechManager } from './audio/speech.js';
import { GRID_MODE } from './config/grid.js';
import { LETTER_TYPE_LABEL, NUSH_LETTER_GROUPS, UKRAINIAN_ALPHABET_ORDER, letterType } from './data/alphabet.js';
import { WORD_BANK, normalizeTrainingWord, parseWordList } from './data/words.js';
import { ComparisonAndGameController } from './features/game.js';
import { LetterTrainerController } from './features/letter-trainer.js';
import { WordTrainer } from './features/word-trainer.js';
import { LessonStore } from './state/lessons.js';
import { ProgressStore } from './state/progress.js';

/**
 * 9. ІНІЦІАЛІЗАЦІЯ ЗАСТОСУНКУ, РОЗУМНА ШАПКА ТА НАВІГАЦІЯ
 */
document.addEventListener('DOMContentLoaded', () => {
  let activeLetter = 'А';
  let currentGrouping = 'nush';

  const headerEl = document.getElementById('app-header');
  let lastScrollY = window.scrollY || 0;
  let isProgrammaticScroll = false;

  // Виміри шапки: повна висота (відступ для сторінки) і на скільки її зсувати при згортанні
  const collapsibleEl = document.getElementById('header-collapsible');
  const measureHeader = () => {
    if (!headerEl || !collapsibleEl) return;
    const full = headerEl.offsetHeight;
    const shift = collapsibleEl.offsetHeight + parseFloat(getComputedStyle(collapsibleEl).marginBottom || '0');
    document.documentElement.style.setProperty('--header-full-h', `${full}px`);
    document.documentElement.style.setProperty('--header-collapse-shift', `${shift}px`);
  };
  measureHeader();
  if (window.ResizeObserver && headerEl) new ResizeObserver(measureHeader).observe(headerEl);
  window.addEventListener('resize', measureHeader);

  // Згортання з «гістерезисом»: реагуємо лише на впевнений рух, ігноруємо пружний відскок iOS
  let scrollTicking = false;
  let travel = 0;
  const onScrollFrame = () => {
    scrollTicking = false;
    if (!headerEl) return;
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const currentY = window.scrollY || 0;
    if (currentY < 0 || currentY > maxY) return; // пружний відскок за межами сторінки
    const delta = currentY - lastScrollY;
    lastScrollY = currentY;
    if (isProgrammaticScroll) { travel = 0; return; }
    if (currentY <= 30) { headerEl.classList.remove('header-collapsed'); travel = 0; return; }
    travel = (Math.sign(delta) === Math.sign(travel)) ? travel + delta : delta;
    if (travel > 40) headerEl.classList.add('header-collapsed');
    else if (travel < -60) headerEl.classList.remove('header-collapsed');
  };
  window.addEventListener('scroll', () => {
    if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(onScrollFrame); }
  }, { passive: true });

  const getCurrentActiveStageId = () => {
    const activeTab = document.querySelector('.stage-tab.active');
    return activeTab ? activeTab.getAttribute('data-stage') : '1';
  };

  const scrollToActiveWorkspace = () => {
    const currentStage = getCurrentActiveStageId();
    const targetPanel = document.getElementById(`panel-stage-${currentStage}`);
    if (!targetPanel) return;

    isProgrammaticScroll = true;
    if (headerEl) headerEl.classList.add('header-collapsed');

    requestAnimationFrame(() => {
      targetPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        lastScrollY = Math.max(0, window.scrollY || 0);
        isProgrammaticScroll = false;
      }, 650);
    });
  };

  const stage1Trainer = new LetterTrainerController(1, activeLetter, 'uppercase');
  const stage2Trainer = new LetterTrainerController(2, activeLetter, 'lowercase');
  const stage3Game = new ComparisonAndGameController(activeLetter);

  const stage4Words = new WordTrainer(activeLetter);
  const trainers = { '1': stage1Trainer, '2': stage2Trainer, '4': stage4Words };

  const updateHeaderTitles = (char) => {
    const lower = char.toLowerCase();
    const badgeEl = document.getElementById('brand-badge');
    const tab1El = document.getElementById('tab-stage-1');
    const tab2El = document.getElementById('tab-stage-2');
    const pillEl = document.getElementById('active-letter-badge');

    if (badgeEl) badgeEl.textContent = `${char}${lower}`;
    if (tab1El) tab1El.innerHTML = `<span>1. Велика ${char}</span>`;
    if (tab2El) tab2El.innerHTML = `<span>2. Маленька ${lower}</span>`;
    if (pillEl) {
      pillEl.textContent = char === 'Ь' ? 'Знак м’якшення «Ь»' : `Літера «${char}${lower}»`;
      pillEl.className = `current-letter-pill type-${letterType(char)}`;
    }
    const typeEl = document.getElementById('letter-type-pill');
    if (typeEl) {
      const t = letterType(char);
      typeEl.textContent = t === 'sign' ? 'не позначає звука' : LETTER_TYPE_LABEL[t];
      typeEl.className = `letter-type-pill type-${t}`;
    }
    const next1 = document.getElementById('text-next-stage-1');
    if (next1) next1.textContent = `Далі: маленька ${lower}`;
    if (typeof updateNextLabels === 'function') updateNextLabels();
  };

  const renderLetterSelector = () => {
    const container = document.getElementById('letter-groups-container');
    if (!container) return;
    container.innerHTML = '';

    const groupsToRender = currentGrouping === 'nush'
      ? NUSH_LETTER_GROUPS.slice()
      : [{
          id: 'alpha-all',
          title: 'Усі 33 літери українського алфавіту (від А до Я)',
          accentColor: '#2563eb',
          letters: UKRAINIAN_ALPHABET_ORDER
        }];

    const counterEl = document.getElementById('progress-counter');
    if (counterEl) counterEl.textContent = `⭐ ${ProgressStore.doneCount()}/33`;
    const activeLesson = LessonStore.active();
    const lessonPill = document.getElementById('lesson-pill');
    if (lessonPill) {
      lessonPill.hidden = !activeLesson;
      lessonPill.textContent = activeLesson ? `📚 ${activeLesson.name}` : '';
    }
    if (activeLesson && activeLesson.letters.length) {
      groupsToRender.unshift({ id: 'lesson', title: `📚 Заняття «${activeLesson.name}»`, accentColor: '#16a34a', letters: activeLesson.letters });
    }

    groupsToRender.forEach(group => {
      const box = document.createElement('div');
      box.className = 'letter-group-box';
      box.style.borderLeftColor = group.accentColor;

      const label = document.createElement('div');
      label.className = 'letter-group-label';
      label.textContent = group.title;

      const chipsRow = document.createElement('div');
      chipsRow.className = 'letter-chips-row';

      group.letters.forEach(char => {
        const chip = document.createElement('button');
        chip.type = 'button';
        const st = ProgressStore.status(char);
        chip.className = `letter-chip-btn type-${letterType(char)}` + (char === activeLetter ? ' active' : '') + (st !== 'none' ? ` progress-${st}` : '');
        chip.title = LETTER_TYPE_LABEL[letterType(char)];
        chip.textContent = char;
        chip.setAttribute('aria-label', `Обрати літеру ${char}`);

        chip.addEventListener('click', () => {
          selectLetter(char);
          setSelectorCollapsed(true);
          scrollToActiveWorkspace();
        });

        chipsRow.appendChild(chip);
      });

      box.appendChild(label);
      box.appendChild(chipsRow);
      container.appendChild(box);
    });
  };

  const selectorCard = document.querySelector('.letter-selector-card');
  const toggleSelectorBtn = document.getElementById('btn-toggle-selector');
  const setSelectorCollapsed = (collapsed) => {
    selectorCard.classList.toggle('collapsed', collapsed);
    toggleSelectorBtn.textContent = collapsed ? 'Усі літери ▾' : 'Сховати ▴';
    toggleSelectorBtn.setAttribute('aria-expanded', String(!collapsed));
  };
  toggleSelectorBtn.addEventListener('click', () => {
    setSelectorCollapsed(!selectorCard.classList.contains('collapsed'));
  });

  const getLetterSequence = () => {
    const lesson = LessonStore.active();
    if (lesson && lesson.letters && lesson.letters.length) return lesson.letters;
    return currentGrouping === 'nush' ? NUSH_LETTER_GROUPS.flatMap(g => g.letters) : UKRAINIAN_ALPHABET_ORDER;
  };
  const getNeighbourLetter = (step) => {
    const seq = getLetterSequence();
    const idx = seq.indexOf(activeLetter);
    return seq[(idx + step + seq.length) % seq.length];
  };

  function selectLetter(char) {
    if (char === activeLetter) return;
    activeLetter = char;
    speechManager.stop();
    updateHeaderTitles(activeLetter);
    stage1Trainer.setLetter(activeLetter);
    stage2Trainer.setLetter(activeLetter);
    stage3Game.setLetter(activeLetter);
    stage4Words.setLetter(activeLetter, false);
    renderLetterSelector();
    if (LessonStore.active() && typeof renderLessonBanner === 'function') renderLessonBanner();
    const currentStage = getCurrentActiveStageId();
    if (trainers[currentStage]) trainers[currentStage].restart();
  }

  const goToStage = (stageKey) => {
    const tab = document.getElementById(`tab-stage-${stageKey}`);
    if (tab) tab.click();
    scrollToActiveWorkspace();
  };

  document.getElementById('btn-prev-letter').addEventListener('click', () => selectLetter(getNeighbourLetter(-1)));
  document.getElementById('btn-next-letter').addEventListener('click', () => selectLetter(getNeighbourLetter(1)));
  stage1Trainer.onNextStage = () => goToStage('2');
  stage2Trainer.onNextStage = () => goToStage('3');
  const inLesson = () => !!LessonStore.active();
  const isLastLessonLetter = () => {
    const l = LessonStore.active();
    return !l || l.letters.indexOf(activeLetter) >= l.letters.length - 1;
  };
  function updateNextLabels() {
    const gameLbl = document.getElementById('text-next-letter-game');
    const wordsLbl = document.getElementById('text-next-letter-words');
    if (inLesson()) {
      if (gameLbl) gameLbl.textContent = isLastLessonLetter() ? 'Далі: слова уроку' : `Наступна літера уроку: ${getNeighbourLetter(1)}`;
      if (wordsLbl) {
        const ws = stage4Words.words || [];
        const next = ws.length > 1 ? ws[(ws.indexOf(stage4Words.word) + 1) % ws.length] : '';
        wordsLbl.textContent = next ? `Наступне слово: ${next}` : 'Ще раз';
      }
    } else {
      if (gameLbl) gameLbl.textContent = 'Далі: слова';
      if (wordsLbl) wordsLbl.textContent = `Наступна літера: ${getNeighbourLetter(1)}`;
    }
  }
  stage4Words.onWordChange = () => updateNextLabels();
  document.getElementById('btn-next-letter-game').addEventListener('click', () => {
    if (inLesson() && !isLastLessonLetter()) { selectLetter(getNeighbourLetter(1)); goToStage('1'); }
    else goToStage('4');
  });
  document.getElementById('btn-next-letter-words').addEventListener('click', () => {
    if (inLesson()) {
      if ((stage4Words.words || []).length > 1) stage4Words.stepWord(1); else stage4Words.restart();
      return;
    }
    selectLetter(getNeighbourLetter(1));
    goToStage('1');
  });
  [stage1Trainer, stage2Trainer, stage3Game].forEach(t => { t.onProgress = () => renderLetterSelector(); });
  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    if (window.confirm('Скинути всі зірочки й прогрес?')) {
      ProgressStore.reset();
      renderLetterSelector();
    }
  });

  // ---------- Підказка-тост ----------
  const toastEl = document.getElementById('swipe-toast');
  let toastTimer = null;
  const showToast = (text) => {
    toastEl.textContent = text;
    toastEl.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 1100);
  };
  // ---------- Уроки ----------
  const lessonSelect = document.getElementById('lesson-select');
  const lessonBanner = document.getElementById('lesson-banner');
  const storageOk = (() => { try { localStorage.setItem('abetka-test', '1'); localStorage.removeItem('abetka-test'); return true; } catch (e) { return false; } })();
  document.getElementById('lesson-storage-note').hidden = storageOk;

  const renderLessonSelect = (preferId = null) => {
    const lessons = LessonStore.all();
    const prev = preferId || lessonSelect.value;
    lessonSelect.innerHTML = '';
    if (!lessons.length) {
      const o = document.createElement('option');
      o.value = '';
      o.textContent = 'Ще немає уроків — створи новий';
      lessonSelect.appendChild(o);
    }
    lessons.forEach(l => {
      const o = document.createElement('option');
      o.value = l.id;
      o.textContent = `${l.name} — ${l.letters.join(' ')}`;
      lessonSelect.appendChild(o);
    });
    if (lessons.some(l => l.id === prev)) lessonSelect.value = prev;
    document.getElementById('btn-lesson-start').disabled = !lessons.length;
    document.getElementById('btn-lesson-edit').hidden = !lessons.length;
  };

  const renderLessonBanner = () => {
    const lesson = LessonStore.active();
    if (!lesson) return;
    document.getElementById('lesson-banner-title').textContent = `📚 Урок «${lesson.name}»`;
    const box = document.getElementById('lesson-banner-letters');
    box.innerHTML = '';
    lesson.letters.forEach(ch => {
      const b = document.createElement('button');
      b.type = 'button';
      const st = ProgressStore.status(ch);
      b.className = `letter-chip-btn type-${letterType(ch)}` + (ch === activeLetter ? ' active' : '') + (st !== 'none' ? ` progress-${st}` : '');
      b.textContent = ch;
      b.setAttribute('aria-label', `Літера ${ch}`);
      b.addEventListener('click', () => { selectLetter(ch); goToStage('1'); });
      box.appendChild(b);
    });
    const ws = lesson.words || [];
    document.getElementById('lesson-banner-info').textContent = ws.length
      ? `Слова уроку: ${ws.slice(0, 8).join(', ')}${ws.length > 8 ? '…' : ''}`
      : 'Слів у цьому уроці ще немає — на етапі «4. Слова» можна додати свої.';
  };

  const enterLessonMode = (goFirst = true) => {
    const lesson = LessonStore.active();
    if (!lesson) return;
    document.body.classList.add('lesson-mode');
    lessonBanner.hidden = false;
    if (goFirst || !lesson.letters.includes(activeLetter)) {
      if (lesson.letters[0] !== activeLetter) selectLetter(lesson.letters[0]);
    }
    stage4Words.setLetter(activeLetter, getCurrentActiveStageId() === '4');
    renderLessonBanner();
    renderLetterSelector();
    updateHeaderTitles(activeLetter);
    if (goFirst) goToStage('1');
  };
  const exitLessonMode = () => {
    LessonStore.setActive(null);
    document.body.classList.remove('lesson-mode');
    lessonBanner.hidden = true;
    stage4Words.setLetter(activeLetter, getCurrentActiveStageId() === '4');
    renderLessonSelect();
    renderLetterSelector();
    updateHeaderTitles(activeLetter);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const startLesson = (id) => {
    if (!LessonStore.get(id)) return;
    LessonStore.setActive(id);
    enterLessonMode(true);
  };
  document.getElementById('btn-lesson-start').addEventListener('click', () => { if (lessonSelect.value) startLesson(lessonSelect.value); });
  document.getElementById('btn-lesson-exit').addEventListener('click', exitLessonMode);

  // слова для уроку з обраних літер: склади + слова з банку
  const suggestWordsFor = (letters, existing = []) => {
    const lows = letters.map(c => c.toLowerCase());
    let found = WORD_BANK.filter(w => [...w].every(c => lows.includes(c)));
    if (found.length < 3) found = found.concat(WORD_BANK.filter(w => lows.some(c => w.includes(c)) && !found.includes(w)).sort((a, b2) => a.length - b2.length).slice(0, 4));
    const vow = lows.filter(c => letterType(c) === 'vowel');
    const cons = lows.filter(c => letterType(c) === 'consonant');
    const syll = [];
    cons.forEach(c => vow.forEach(v => syll.push(c + v)));
    return Array.from(new Set(syll.concat(found))).filter(w => !existing.includes(w)).slice(0, 8);
  };

  // 🔁 Автоматичний урок «Повторення»: літери з найменшою кількістю зірочок
  document.getElementById('btn-lesson-review').addEventListener('click', () => {
    const started = UKRAINIAN_ALPHABET_ORDER.filter(c => ProgressStore.status(c) !== 'none');
    if (!started.length) {
      showToast('Спершу пройди кілька літер — тоді буде що повторювати');
      return;
    }
    const score = (c) => { const e = ProgressStore.get(c); return (e.upper || 0) + (e.lower || 0) + Math.min(4, (e.game || []).length) * 0.75; };
    const sorted = started.slice().sort((a, b2) => score(a) - score(b2));
    const weak = sorted.filter(c => score(c) < 9);
    const letters = (weak.length ? weak : sorted).slice(0, 5)
      .sort((a, b2) => UKRAINIAN_ALPHABET_ORDER.indexOf(a) - UKRAINIAN_ALPHABET_ORDER.indexOf(b2));
    LessonStore.upsert({ id: 'auto-review', name: 'Повторення', letters, words: suggestWordsFor(letters) });
    renderLessonSelect('auto-review');
    startLesson('auto-review');
  });

  const modal = document.getElementById('lesson-modal');
  const nameInput = document.getElementById('lesson-name');
  const lettersBox = document.getElementById('lesson-letters');
  const wordsBox = document.getElementById('lesson-words');
  const lessonWordInput = document.getElementById('lesson-word-input');
  const lessonMsg = document.getElementById('lesson-msg');
  let draft = null;

  const renderDraft = () => {
    lettersBox.innerHTML = '';
    UKRAINIAN_ALPHABET_ORDER.forEach(ch => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `letter-chip-btn type-${letterType(ch)}` + (draft.letters.includes(ch) ? ' picked' : '');
      b.textContent = ch;
      b.setAttribute('aria-pressed', String(draft.letters.includes(ch)));
      b.addEventListener('click', () => {
        draft.letters = draft.letters.includes(ch) ? draft.letters.filter(x => x !== ch) : draft.letters.concat(ch);
        draft.letters.sort((a, b2) => UKRAINIAN_ALPHABET_ORDER.indexOf(a) - UKRAINIAN_ALPHABET_ORDER.indexOf(b2));
        renderDraft();
      });
      lettersBox.appendChild(b);
    });
    wordsBox.innerHTML = '';
    draft.words.forEach(w => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'word-chip own';
      chip.textContent = w;
      const x = document.createElement('span');
      x.className = 'word-chip-remove';
      x.textContent = '×';
      chip.appendChild(x);
      chip.setAttribute('aria-label', `Видалити слово ${w}`);
      chip.addEventListener('click', () => { draft.words = draft.words.filter(v => v !== w); renderDraft(); });
      wordsBox.appendChild(chip);
    });
  };
  const openLessonEditor = (lesson) => {
    draft = lesson
      ? { id: lesson.id, name: lesson.name, letters: lesson.letters.slice(), words: (lesson.words || []).slice(), isNew: false }
      : { id: `lesson-${Date.now()}`, name: '', letters: [], words: [], isNew: true };
    document.getElementById('lesson-modal-title').textContent = draft.isNew ? 'Новий урок' : 'Редагувати урок';
    document.getElementById('lesson-delete').hidden = draft.isNew;
    nameInput.value = draft.name;
    lessonWordInput.value = '';
    lessonMsg.textContent = '';
    renderDraft();
    modal.hidden = false;
    setTimeout(() => nameInput.focus(), 50);
  };
  const closeLessonEditor = () => { modal.hidden = true; draft = null; };
  const addDraftWords = () => {
    const errors = [];
    parseWordList(lessonWordInput.value).forEach(item => {
      const r = normalizeTrainingWord(item);
      if (r.ok) { if (!draft.words.includes(r.word)) draft.words.push(r.word); } else errors.push(r.msg);
    });
    lessonMsg.textContent = errors[0] || '';
    if (!errors.length) lessonWordInput.value = '';
    renderDraft();
  };
  document.getElementById('lesson-word-add').addEventListener('click', addDraftWords);
  lessonWordInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addDraftWords(); } });
  document.getElementById('lesson-word-suggest').addEventListener('click', () => {
    if (!draft.letters.length) { lessonMsg.textContent = 'Спершу обери літери уроку.'; return; }
    const add = suggestWordsFor(draft.letters, draft.words);
    draft.words = draft.words.concat(add);
    lessonMsg.textContent = add.length ? '' : 'Нових слів не знайшлося — додай свої.';
    renderDraft();
  });
  document.getElementById('lesson-cancel').addEventListener('click', closeLessonEditor);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeLessonEditor(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeLessonEditor(); });
  document.getElementById('lesson-delete').addEventListener('click', () => {
    if (draft && window.confirm(`Видалити урок «${draft.name || 'без назви'}»?`)) {
      const wasActive = LessonStore.active() && LessonStore.active().id === draft.id;
      LessonStore.remove(draft.id);
      closeLessonEditor();
      if (wasActive) exitLessonMode(); else renderLessonSelect();
    }
  });
  document.getElementById('lesson-save').addEventListener('click', () => {
    if (lessonWordInput.value.trim()) addDraftWords();
    if (!draft.letters.length) { lessonMsg.textContent = 'Обери хоча б одну літеру.'; return; }
    const name = nameInput.value.trim() || `Літери ${draft.letters.join(', ')}`;
    const savedId = draft.id;
    LessonStore.upsert({ id: savedId, name, letters: draft.letters, words: draft.words });
    closeLessonEditor();
    renderLessonSelect(savedId);
    const wasActive = !!LessonStore.active() && LessonStore.active().id === savedId;
    LessonStore.setActive(savedId);
    enterLessonMode(!wasActive);
  });
  document.getElementById('btn-lesson-new').addEventListener('click', () => openLessonEditor(null));
  document.getElementById('btn-lesson-edit').addEventListener('click', () => openLessonEditor(LessonStore.get(lessonSelect.value)));
  document.getElementById('btn-lesson-edit2').addEventListener('click', () => openLessonEditor(LessonStore.active()));
  renderLessonSelect();

  // ---------- Свайп і клавіші ← → ----------
  const animatePanel = (step) => {
    const panel = document.getElementById(`panel-stage-${getCurrentActiveStageId()}`);
    if (!panel) return;
    panel.classList.remove('swipe-left', 'swipe-right');
    void panel.offsetWidth;
    panel.classList.add(step > 0 ? 'swipe-left' : 'swipe-right');
  };
  const swipeStep = (step) => {
    if (getCurrentActiveStageId() === '4') {
      const w = stage4Words.stepWord(step);
      if (w) showToast(`Слово «${w}»`);
    } else {
      const next = getNeighbourLetter(step);
      selectLetter(next);
      showToast(next === 'Ь' ? 'Знак «Ь»' : `Літера «${next}${next.toLowerCase()}»`);
    }
    animatePanel(step);
  };
  let swipeStart = null;
  const mainEl = document.querySelector('.main-container');
  mainEl.addEventListener('touchstart', (e) => {
    const t = e.target;
    if (e.touches.length !== 1 || t.closest('.is-tracing, input, select, textarea, .letter-selector-card, .word-picker')) { swipeStart = null; return; }
    if (!t.closest('.stage-panel')) { swipeStart = null; return; }
    swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
  }, { passive: true });
  mainEl.addEventListener('touchend', (e) => {
    if (!swipeStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeStart.x, dy = t.clientY - swipeStart.y;
    const dt = Date.now() - swipeStart.time;
    swipeStart = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && dt < 700) swipeStep(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (!modal.hidden || e.target.closest('input, select, textarea')) return;
    if (e.key === 'ArrowRight') swipeStep(1);
    if (e.key === 'ArrowLeft') swipeStep(-1);
  });

  const btnGroupNush = document.getElementById('btn-group-nush');
  const btnGroupAlpha = document.getElementById('btn-group-alpha');

  btnGroupNush.addEventListener('click', () => {
    currentGrouping = 'nush';
    btnGroupNush.classList.add('active');
    btnGroupAlpha.classList.remove('active');
    renderLetterSelector();
    updateHeaderTitles(activeLetter);
  });

  btnGroupAlpha.addEventListener('click', () => {
    currentGrouping = 'alphabet';
    btnGroupAlpha.classList.add('active');
    btnGroupNush.classList.remove('active');
    renderLetterSelector();
    updateHeaderTitles(activeLetter);
  });

  updateHeaderTitles(activeLetter);
  renderLetterSelector();

  document.querySelectorAll('[data-grid]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.grid === GRID_MODE);
    btn.addEventListener('click', () => {
      if (btn.dataset.grid === GRID_MODE) return;
      try { localStorage.setItem('abetka-grid', btn.dataset.grid); } catch (e) { /* ignore */ }
      location.hash = `grid=${btn.dataset.grid}`;
      location.reload();
    });
  });
  if (LessonStore.active()) enterLessonMode(false);

  stage1Trainer.onSpeedChange = (isSlow) => stage2Trainer.setSlowMode(isSlow);
  stage2Trainer.onSpeedChange = (isSlow) => stage1Trainer.setSlowMode(isSlow);

  const stageTabs = document.querySelectorAll('.stage-tab');
  const stagePanels = document.querySelectorAll('.stage-panel');

  stageTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetStage = tab.getAttribute('data-stage');
      speechManager.stop();

      stageTabs.forEach(t => t.classList.remove('active'));
      stagePanels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      document.getElementById(`panel-stage-${targetStage}`).classList.add('active');

      Object.keys(trainers).forEach(key => {
        if (key === targetStage) trainers[key].restart();
        else trainers[key].stopLoop();
      });
    });
  });

  const modeButtons = document.querySelectorAll('.mode-btn');
  modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const stageKey = btn.getAttribute('data-stage');
      const mode = btn.getAttribute('data-mode');

      document.querySelectorAll(`.mode-btn[data-stage="${stageKey}"]`).forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (trainers[stageKey]) trainers[stageKey].setMode(mode);
    });
  });

  stage1Trainer.restart();
});
