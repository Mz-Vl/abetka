import { prepareSpeechText } from './speech-text.js';

/** Set once the "no Ukrainian voice" hint has been shown on this device, so it is not repeated. */
export const VOICE_HINT_KEY = 'abetka-voice-hint-v1';
/** The voice list loads in parts on some devices: it counts as settled after this long without changes. */
export const VOICE_SETTLE_MS = 4000;
/** The browser lets the voice speak only after the first tap on the page. */
export const TAP_FOR_SOUND = '🔊 Торкніться будь-якої кнопки 🔊 — браузер дозволяє звук лише після дотику.';
export const NO_UK_VOICE_HINT = 'ℹ️ На цьому пристрої немає українського голосу, тому звучить стандартний. Щоб додати: Налаштування → Мова → Синтез мовлення → рушій Google → голос «Українська».';

/**
 * Offline Ukrainian speech (Web Speech API)
 */
export class UkrainianSpeechManager {
  constructor() {
    this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    this.isEnabled = true;
    this.ukVoice = null;
    this.activeTriggerEl = null;
    this.noticeEl = document.getElementById('voice-notice');
    this.globalBtn = document.getElementById('btn-global-sound');
    this.iconSoundOn = document.getElementById('icon-sound-on');
    this.iconSoundOff = document.getElementById('icon-sound-off');
    this.onToggle = null; // app.js persists the choice and updates the settings screen
    this.speechSessionId = 0;
    this.phraseTimer = null;

    if (this.supported) {
      this.loadVoices();
      this.scheduleVoiceCheck();
      if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
        window.speechSynthesis.onvoiceschanged = () => { this.loadVoices(); this.scheduleVoiceCheck(); };
      }
    }

    if (this.globalBtn) {
      this.globalBtn.addEventListener('click', () => this.toggleGlobalSound());
    }

    this.isAndroid = /Android/i.test(navigator.userAgent || '');
    this.isWebView = this.isAndroid && /; wv\)|Version\/[\d.]+ Chrome/i.test(navigator.userAgent || '');
    this.unlocked = false;
    this.langFallback = false;
    // Android Chrome enables speech synthesis only after the first touch — wake it up with a silent utterance
    const unlock = () => {
      if (this.unlocked || !this.supported) return;
      this.unlocked = true;
      try {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        window.speechSynthesis.speak(u);
      } catch (e) { /* ignore */ }
      document.removeEventListener('pointerdown', unlock, true);
    };
    document.addEventListener('pointerdown', unlock, true);

    if (!this.supported || this.isWebView) {
      setTimeout(() => this.showNotice('🔇 Тут озвучення не працює: файл відкрито у вбудованому переглядачі. Відкрийте його в Chrome — «Відкрити за допомогою» → Chrome.'), 1200);
    }
  }

  toggleGlobalSound() {
    this.setEnabled(!this.isEnabled, { announce: true });
  }

  /** Turns sound on or off. announce — say "Звук увімкнено!" (only after a user action). */
  setEnabled(enabled, { announce = false } = {}) {
    this.isEnabled = !!enabled;
    if (!this.isEnabled) this.stop();
    document.body.classList.toggle('audio-muted', !this.isEnabled);
    if (this.globalBtn) {
      this.globalBtn.classList.toggle('sound-muted', !this.isEnabled);
      this.globalBtn.setAttribute('aria-pressed', String(this.isEnabled));
      const label = this.isEnabled ? 'Вимкнути звук' : 'Увімкнути звук';
      this.globalBtn.setAttribute('aria-label', label);
      this.globalBtn.setAttribute('title', label);
    }
    if (this.iconSoundOn) this.iconSoundOn.hidden = !this.isEnabled;
    if (this.iconSoundOff) this.iconSoundOff.hidden = this.isEnabled;
    if (typeof this.onToggle === 'function') this.onToggle(this.isEnabled);
    if (this.isEnabled && announce) this.speak('Звук увімкнено!', this.globalBtn);
  }

  highlightMutedToggle() {
    if (!this.globalBtn) return;
    this.globalBtn.classList.remove('attention-pulse');
    void this.globalBtn.offsetWidth;
    this.globalBtn.classList.add('attention-pulse');
    this.showNotice('🔇 Звук зараз вимкнено. Натисни кнопку з динаміком угорі, щоб увімкнути озвучення.');
  }

  loadVoices() {
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      const ukVoices = voices.filter(v => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('uk'));
      if (ukVoices.length === 0) {
        this.ukVoice = null;
        return;
      }
      const scoreVoice = (voice) => {
        const name = (voice.name || '').toLowerCase();
        let score = 0;
        if (voice.lang.toLowerCase().replace('_', '-') === 'uk-ua') score += 20;
        if (name.includes('lesya') || name.includes('леся')) score += 45;
        if (name.includes('enhanced') || name.includes('premium') || name.includes('natural') || name.includes('neural')) score += 40;
        if (name.includes('google')) score += 30;
        if (name.includes('microsoft') || name.includes('ostap') || name.includes('polina')) score += 25;
        if (!voice.localService) score += 10;
        return score;
      };
      ukVoices.sort((a, b) => scoreVoice(b) - scoreVoice(a));
      this.ukVoice = ukVoices[0];
    } catch (err) {
      this.ukVoice = null;
    }
  }

  /** Checks for a Ukrainian voice once the voice list has stopped changing (see VOICE_SETTLE_MS). */
  scheduleVoiceCheck() {
    clearTimeout(this.voiceCheckTimer);
    this.voiceCheckTimer = setTimeout(() => this.checkVoices(), VOICE_SETTLE_MS);
  }

  /**
   * Shows the "no Ukrainian voice" hint only when the device has really loaded its voices and none of them is
   * Ukrainian, and only once per device. An empty list means the voices are not loaded yet: say nothing.
   */
  checkVoices() {
    let voices = [];
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { return; }
    if (voices.length === 0) return;
    this.loadVoices();
    try {
      if (this.ukVoice) { localStorage.removeItem(VOICE_HINT_KEY); return; }
      if (localStorage.getItem(VOICE_HINT_KEY)) return;
      localStorage.setItem(VOICE_HINT_KEY, '1');
    } catch (e) { /* no storage: still show it, once per visit */ }
    this.showNotice(NO_UK_VOICE_HINT);
  }

  showNotice(msg) {
    if (!this.noticeEl) return;
    this.noticeEl.textContent = msg;
    this.noticeEl.classList.add('visible');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => this.noticeEl.classList.remove('visible'), msg.length > 90 ? 11000 : 6000);
  }

  clearActiveVisuals() {
    if (this.activeTriggerEl) {
      this.activeTriggerEl.classList.remove('speaking', 'speaking-card');
      this.activeTriggerEl = null;
    }
  }

  stop() {
    this.speechSessionId += 1;
    clearTimeout(this.phraseTimer);
    this.clearActiveVisuals();
    if (!this.supported) return;
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }

  splitIntoIntonationPhrases(text) {
    const rawSegments = text.match(/[^.!?…,;—–]+[.!?…,;—–]*/g) || [text];
    return rawSegments
      .map(seg => seg.trim())
      .filter(Boolean)
      .map((phrase, idx, arr) => {
        const isExclamation = phrase.endsWith('!');
        const isQuestion = phrase.endsWith('?');
        const isCommaOrDash = /[,;—–]$/.test(phrase);
        const isLast = idx === arr.length - 1;

        let pitch = 1.12;
        let rate = 0.93;
        let pauseAfterMs = 170;

        if (isExclamation) {
          pitch = 1.22; rate = 0.95; pauseAfterMs = 230;
        } else if (isQuestion) {
          pitch = 1.20; rate = 0.92; pauseAfterMs = 250;
        } else if (isCommaOrDash) {
          pitch = 1.14; rate = 0.94; pauseAfterMs = 120;
        } else if (isLast) {
          pitch = 1.06; rate = 0.91; pauseAfterMs = 0;
        }
        return { text: phrase, pitch, rate, pauseAfterMs };
      });
  }

  /**
   * rate — a fixed speech rate for every phrase (slow reading); by default each phrase gets its own.
   * onEnd — called once the text is said to the end (or at once when the voice is off or missing); not when the
   * speech is stopped or replaced by another one.
   */
  speak(rawText, triggerEl = null, isAuto = false, { rate = null, onEnd = null } = {}) {
    const text = prepareSpeechText(rawText);
    if (!text) return;
    if (!this.isEnabled) {
      if (!isAuto && triggerEl) this.highlightMutedToggle();
      onEnd?.();
      return;
    }

    const wasSameTrigger = triggerEl && this.activeTriggerEl === triggerEl &&
      (triggerEl.classList.contains('speaking') || triggerEl.classList.contains('speaking-card'));

    this.stop();
    if (wasSameTrigger) return;

    if (!this.supported) {
      this.showNotice('🔇 На цьому пристрої голосове озвучення не підтримується браузером.');
      onEnd?.();
      return;
    }

    // Before the first tap on the page (a page opened by a link or reloaded) the browser refuses the voice, and Chrome
    // warns that such a call is deprecated: say what to do instead of trying
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      this.showNotice(TAP_FOR_SOUND);
      onEnd?.();
      return;
    }

    try {
      if (!this.ukVoice) this.loadVoices();

      if (triggerEl) {
        this.activeTriggerEl = triggerEl;
        if (triggerEl.classList.contains('form-card')) {
          triggerEl.classList.add('speaking-card');
        } else {
          triggerEl.classList.add('speaking');
        }
      }

      const phrases = this.splitIntoIntonationPhrases(text);
      const currentSession = this.speechSessionId;

      const speakPhraseAt = (index) => {
        if (currentSession !== this.speechSessionId || index >= phrases.length) {
          if (currentSession === this.speechSessionId) this.clearActiveVisuals();
          return;
        }

        const item = phrases[index];
        const utterance = new SpeechSynthesisUtterance(item.text);
        // Without a Ukrainian voice, lang 'uk-UA' is often silent on Android — fall back to the system voice
        if (!this.langFallback) utterance.lang = 'uk-UA';
        utterance.rate = rate ?? item.rate;
        utterance.pitch = item.pitch;
        if (this.ukVoice) utterance.voice = this.ukVoice;
        let started = false;
        utterance.onstart = () => { started = true; };

        utterance.onend = () => {
          if (currentSession !== this.speechSessionId) return;
          if (index + 1 < phrases.length) {
            this.phraseTimer = setTimeout(() => speakPhraseAt(index + 1), item.pauseAfterMs);
          } else {
            this.clearActiveVisuals();
            onEnd?.();
          }
        };

        utterance.onerror = (ev) => {
          if (currentSession !== this.speechSessionId) return;
          const code = ev && ev.error;
          if (!started && !this.ukVoice && !this.langFallback && (code === 'language-unavailable' || code === 'voice-unavailable' || code === 'synthesis-failed' || code === 'synthesis-unavailable')) {
            // quietly retry with the system voice; the hint about a missing voice comes from checkVoices()
            this.langFallback = true;
            speakPhraseAt(index);
            return;
          }
          if (code === 'not-allowed') this.showNotice(TAP_FOR_SOUND);
          this.clearActiveVisuals();
          onEnd?.();
        };

        try { if (window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch (e) { /* ignore */ }
        window.speechSynthesis.speak(utterance);

        if (index === 0) {
          // watchdog: if speech has not started within 2.5 s, tell the user what to check
          setTimeout(() => {
            if (currentSession !== this.speechSessionId || started) return;
            // some engines never fire onstart: if the voice is already talking, all is well
            try { if (window.speechSynthesis.speaking) return; } catch (e) { /* ignore */ }
            if (!this.ukVoice && !this.langFallback) {
              this.langFallback = true;
              try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
              speakPhraseAt(0);
              return;
            }
            this.showNotice('🔇 Озвучення не запустилося. Перевірте гучність планшета, відкрийте файл у Chrome і переконайтеся, що в налаштуваннях Android увімкнено «Синтез мовлення» (рушій Google).');
            this.clearActiveVisuals();
            onEnd?.();
          }, 2500);
        }
      };

      // Android Chrome drops an utterance started right after cancel() — add a short delay
      const busy = (() => { try { return window.speechSynthesis.speaking || window.speechSynthesis.pending; } catch (e) { return false; } })();
      if (this.isAndroid || busy) {
        this.phraseTimer = setTimeout(() => speakPhraseAt(0), 140);
      } else {
        speakPhraseAt(0);
      }
    } catch (err) {
      this.clearActiveVisuals();
    }
  }
}

export const speechManager = new UkrainianSpeechManager();

