// Web Speech API (ko-KR) wrapper + Web Audio gentle sound effects

class SpeechAndSfx {
  constructor() {
    this.enabled = true;
    this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
    this.koreanVoice = null;
    this.audioCtx = null;
    this.activeSequenceToken = 0;

    if (this.supported) {
      this.pickVoice();
      window.speechSynthesis.onvoiceschanged = () => this.pickVoice();
    }
  }

  pickVoice() {
    if (!this.supported) return;
    const voices = window.speechSynthesis.getVoices() || [];
    this.koreanVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ko-kr')) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ko')) ||
      null;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      this.stopSpeech();
    }
  }

  stopSpeech() {
    this.activeSequenceToken += 1;
    if (this.supported) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  speak(text, { rate = 0.95, pitch = 1.0, onEnd = null } = {}) {
    if (!this.enabled || !this.supported || !text) {
      if (onEnd) setTimeout(onEnd, 350);
      return false;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ko-KR';
      utter.rate = rate;
      utter.pitch = pitch;
      if (this.koreanVoice) utter.voice = this.koreanVoice;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (onEnd) onEnd();
      };
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
      // Safety fallback in case browser speechSynthesis stalls without firing onend
      const estMs = Math.max(1400, Math.round((text.length * 290) / Math.max(0.45, rate)) + 900);
      setTimeout(done, estMs);
      return true;
    } catch (_) {
      if (onEnd) setTimeout(onEnd, 350);
      return false;
    }
  }

  /**
   * Repeat a Korean word 3 times: 1st slow (0.65), 2nd & 3rd normal (0.95).
   * Fires onStep({ round, totalRounds, syllableIndex }) so UI highlights active syllable and updates SVG mouth.
   */
  playWordThreeTimes(word, { onStep, onComplete } = {}) {
    this.stopSpeech();
    const token = ++this.activeSequenceToken;
    const syllables = Array.from(word);
    const rates = [0.62, 0.95, 0.95];

    const runRound = (roundIdx) => {
      if (token !== this.activeSequenceToken) return;
      if (roundIdx >= rates.length) {
        if (onComplete) onComplete();
        return;
      }

      const rate = rates[roundIdx];
      const perSyllableMs = Math.round((rate < 0.8 ? 520 : 340));

      syllables.forEach((_, sIdx) => {
        setTimeout(() => {
          if (token !== this.activeSequenceToken) return;
          if (onStep) onStep({ round: roundIdx + 1, totalRounds: rates.length, syllableIndex: sIdx, slow: rate < 0.8 });
        }, sIdx * perSyllableMs);
      });

      const fallbackDuration = syllables.length * perSyllableMs + 520;
      let advanced = false;
      const next = () => {
        if (advanced || token !== this.activeSequenceToken) return;
        advanced = true;
        setTimeout(() => runRound(roundIdx + 1), 360);
      };

      if (this.enabled && this.supported) {
        this.speak(word, { rate, onEnd: next });
        setTimeout(next, fallbackDuration + 900);
      } else {
        setTimeout(next, fallbackDuration);
      }
    };

    runRound(0);
  }

  // Gentle synthesized Web Audio SFX (no external audio assets needed)
  ensureAudio() {
    if (!this.enabled) return null;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  playTone(freq, duration = 0.14, type = 'sine', gainPeak = 0.08, delay = 0) {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  sfxTap() {
    this.playTone(540, 0.06, 'sine', 0.05);
  }

  sfxCorrect() {
    this.playTone(523.25, 0.12, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.09, 0.09);
    this.playTone(783.99, 0.2, 'triangle', 0.1, 0.18);
  }

  sfxWrong() {
    this.playTone(260, 0.14, 'sine', 0.08, 0);
    this.playTone(215, 0.18, 'sine', 0.08, 0.12);
  }

  sfxUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.22, 'triangle', 0.09, i * 0.11));
  }

  sfxTrainBell() {
    this.playTone(659.25, 0.18, 'sine', 0.08, 0);
    this.playTone(523.25, 0.25, 'sine', 0.08, 0.18);
  }
}

export const speech = new SpeechAndSfx();
