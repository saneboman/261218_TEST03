// Full-screen Hangul Jamo Assembly Learning Mission Mode
import {
  composePartial,
  decomposeWord,
  buildJamoTilePool,
  JONGSEONG
} from './hangul.js';
import { speech } from './speech.js';

export class LearningMission {
  constructor(rootEl, pronunciationPopup, gameData) {
    this.rootEl = rootEl;
    this.pronPopup = pronunciationPopup;
    this.gameData = gameData;

    this.place = null;
    this.queue = [];
    this.reviewQueue = [];
    this.isReviewPhase = false;
    this.currentIndex = 0;
    this.currentWord = null;
    this.targetSyllables = [];
    this.inputs = []; // [{ cho: '', jung: '', jong: '' }]
    this.activeSyl = 0;
    this.activeSlot = 'cho'; // 'cho' | 'jung' | 'jong'
    this.hadMistakeOnCurrent = false;
    this.learnedWordIds = new Set();
    this.onComplete = null;
    this.onCancel = null;
  }

  start(place, { onComplete, onCancel }) {
    this.place = place;
    this.onComplete = onComplete;
    this.onCancel = onCancel;
    this.learnedWordIds = new Set();

    const ids = place.wordIds && place.wordIds.length > 0 ? place.wordIds : ['w-pyo', 'w-pyeondo', 'w-chulbal'];
    this.queue = ids.map((id) => this.gameData.wordsById[id]).filter(Boolean);
    this.reviewQueue = [];
    this.isReviewPhase = false;
    this.currentIndex = 0;

    this.rootEl.classList.remove('hidden');
    this.loadWord(this.queue[0]);
  }

  close() {
    speech.stopSpeech();
    this.rootEl.classList.add('hidden');
  }

  loadWord(wordObj) {
    this.currentWord = wordObj;
    this.targetSyllables = decomposeWord(wordObj.word);
    this.inputs = this.targetSyllables.map(() => ({ cho: '', jung: '', jong: '' }));
    this.activeSyl = 0;
    this.activeSlot = 'cho';
    this.hadMistakeOnCurrent = false;
    this.tilePool = buildJamoTilePool(wordObj.word);
    this.feedbackMsg = '';
    this.wrongSlots = new Set();
    this.render();
  }

  render() {
    const w = this.currentWord;
    const total = this.queue.length;
    const num = this.currentIndex + 1;
    const phaseLabel = this.isReviewPhase
      ? `복습 라운드 · Review (${num}/${total})`
      : `${this.place.name} 핵심 단어 · Core Words (${num}/${total})`;

    const previewWord = this.inputs
      .map((inp) => composePartial(inp.cho, inp.jung, inp.jong) || '▢')
      .join('');

    this.rootEl.innerHTML = `
      <div class="learning-shell" role="dialog" aria-modal="true" aria-label="한글 자모 조립 학습 미션">
        <div class="learning-top">
          <div>
            <span class="badge ${this.isReviewPhase ? 'badge-peach' : 'badge-sky'}">${phaseLabel}</span>
            <h2 class="learning-title">자음과 모음으로 단어를 조립해요</h2>
            <p class="en-sub">Assemble the Korean word using consonants &amp; vowels</p>
          </div>
          <button type="button" class="btn-icon-close" id="btn-learn-exit" aria-label="나가기">✕</button>
        </div>

        <div class="word-prompt-card">
          <div class="word-emoji">${w.emoji}</div>
          <div class="word-prompt-text">
            <div class="word-meaning-ko">${w.meaningKo}</div>
            <div class="word-meaning-en">${w.meaningEn}</div>
            <div class="word-live-preview" aria-live="polite">완성 미리보기: <strong>${previewWord}</strong></div>
          </div>
        </div>

        <div class="syllable-builder" id="syllable-builder">
          ${this.inputs
            .map((inp, sIdx) => {
              const composed = composePartial(inp.cho, inp.jung, inp.jong);
              return `
                <div class="syllable-col ${sIdx === this.activeSyl ? 'current-syl' : ''}" data-syl="${sIdx}">
                  <div class="composed-box ${composed ? 'filled' : ''}">${composed || '?'}</div>
                  <div class="slot-row">
                    <button type="button" class="jamo-slot slot-cho ${this.isSlotActive(sIdx, 'cho') ? 'active' : ''} ${this.wrongSlots.has(`${sIdx}-cho`) ? 'shake-wrong' : ''}" data-syl="${sIdx}" data-slot="cho" aria-label="${sIdx + 1}번째 글자 초성">
                      <span class="slot-label">초성</span>
                      <span class="slot-val">${inp.cho || '·'}</span>
                    </button>
                    <button type="button" class="jamo-slot slot-jung ${this.isSlotActive(sIdx, 'jung') ? 'active' : ''} ${this.wrongSlots.has(`${sIdx}-jung`) ? 'shake-wrong' : ''}" data-syl="${sIdx}" data-slot="jung" aria-label="${sIdx + 1}번째 글자 중성">
                      <span class="slot-label">중성</span>
                      <span class="slot-val">${inp.jung || '·'}</span>
                    </button>
                    <button type="button" class="jamo-slot slot-jong ${this.isSlotActive(sIdx, 'jong') ? 'active' : ''} ${this.wrongSlots.has(`${sIdx}-jong`) ? 'shake-wrong' : ''}" data-syl="${sIdx}" data-slot="jong" aria-label="${sIdx + 1}번째 글자 받침">
                      <span class="slot-label">받침</span>
                      <span class="slot-val">${inp.jong || '∅'}</span>
                    </button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="learn-feedback ${this.feedbackMsg ? 'show' : ''}" id="learn-feedback" aria-live="polite">
          ${this.feedbackMsg || '파란 자음과 주황 모음 타일을 눌러 빈칸을 채워 보세요! / Tap blue consonants & orange vowels.'}
        </div>

        <div class="tile-section">
          <div class="tile-group-label consonant-label">자음 · Consonants (초성 / 받침)</div>
          <div class="tile-grid">
            ${this.tilePool.consonants
              .map(
                (c) => `<button type="button" class="jamo-tile tile-consonant" data-kind="consonant" data-val="${c}">${c}</button>`
              )
              .join('')}
          </div>

          <div class="tile-group-label vowel-label">모음 · Vowels (중성)</div>
          <div class="tile-grid">
            ${this.tilePool.vowels
              .map(
                (v) => `<button type="button" class="jamo-tile tile-vowel" data-kind="vowel" data-val="${v}">${v}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="learning-actions">
          <button type="button" class="btn btn-soft" id="btn-learn-clear">⌫ 지우기<small>Clear slot</small></button>
          <button type="button" class="btn btn-warn" id="btn-learn-hint">💡 힌트<small>Hint</small></button>
          <button type="button" class="btn btn-primary" id="btn-learn-check">확인 · Check</button>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  isSlotActive(sIdx, slot) {
    return this.activeSyl === sIdx && this.activeSlot === slot;
  }

  bindEvents() {
    this.rootEl.querySelector('#btn-learn-exit').addEventListener('click', () => {
      this.close();
      if (this.onCancel) this.onCancel();
    });

    this.rootEl.querySelectorAll('.jamo-slot').forEach((btn) => {
      btn.addEventListener('click', () => {
        speech.sfxTap();
        this.activeSyl = Number(btn.dataset.syl);
        this.activeSlot = btn.dataset.slot;
        this.wrongSlots.clear();
        this.render();
      });
    });

    this.rootEl.querySelectorAll('.jamo-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        speech.sfxTap();
        this.handleTilePress(btn.dataset.kind, btn.dataset.val);
      });
    });

    this.rootEl.querySelector('#btn-learn-clear').addEventListener('click', () => {
      speech.sfxTap();
      const inp = this.inputs[this.activeSyl];
      if (inp[this.activeSlot]) {
        inp[this.activeSlot] = '';
      } else if (this.activeSlot === 'jong') {
        this.activeSlot = 'jung';
        inp.jung = '';
      } else if (this.activeSlot === 'jung') {
        this.activeSlot = 'cho';
        inp.cho = '';
      } else if (this.activeSyl > 0) {
        this.activeSyl -= 1;
        this.activeSlot = 'jong';
        this.inputs[this.activeSyl].jong = '';
      }
      this.wrongSlots.clear();
      this.render();
    });

    this.rootEl.querySelector('#btn-learn-hint').addEventListener('click', () => {
      speech.sfxTap();
      this.applyHint();
    });

    this.rootEl.querySelector('#btn-learn-check').addEventListener('click', () => {
      this.checkAnswer();
    });
  }

  handleTilePress(kind, val) {
    this.wrongSlots.clear();
    const inp = this.inputs[this.activeSyl];

    if (kind === 'consonant') {
      if (this.activeSlot === 'jung') {
        // Smart redirect: if jung already filled, place consonant in jong (if valid jongseong)
        if (inp.jung && JONGSEONG.includes(val)) {
          inp.jong = val;
          if (this.activeSyl < this.inputs.length - 1) {
            this.activeSyl += 1;
            this.activeSlot = 'cho';
          }
        } else {
          inp.cho = val;
          this.activeSlot = 'jung';
        }
      } else if (this.activeSlot === 'cho') {
        inp.cho = val;
        this.activeSlot = 'jung';
      } else {
        // activeSlot === 'jong'
        if (JONGSEONG.includes(val)) {
          inp.jong = val;
          if (this.activeSyl < this.inputs.length - 1) {
            this.activeSyl += 1;
            this.activeSlot = 'cho';
          }
        } else {
          this.feedbackMsg = `'${val}'은(는) 받침으로 쓰기 어려워요. / '${val}' cannot be used as final 받침.`;
        }
      }
    } else if (kind === 'vowel') {
      inp.jung = val;
      // After vowel, if target has another syllable and user can optionally fill jong, stay ready on jong or next
      const target = this.targetSyllables[this.activeSyl];
      if (!target.hasJong && this.activeSyl < this.inputs.length - 1 && !inp.jong) {
        // Move to jong slot anyway so we don't give away whether 받침 exists, or let user tap next!
        this.activeSlot = 'jong';
      } else {
        this.activeSlot = 'jong';
      }
    }

    this.render();
  }

  applyHint() {
    // Reveal the first consonant (초성) of the first incomplete/incorrect syllable (or 1st syllable)
    let targetIdx = 0;
    for (let i = 0; i < this.targetSyllables.length; i++) {
      if (this.inputs[i].cho !== this.targetSyllables[i].cho) {
        targetIdx = i;
        break;
      }
    }
    const cho = this.targetSyllables[targetIdx].cho;
    this.inputs[targetIdx].cho = cho;
    this.activeSyl = targetIdx;
    this.activeSlot = 'jung';
    this.feedbackMsg = `💡 힌트: ${targetIdx + 1}번째 글자의 첫 자음은 '${cho}'예요! / Hint: First consonant is '${cho}'.`;
    this.render();
  }

  checkAnswer() {
    const wrongKeys = new Set();
    let reasonKo = '';
    let reasonEn = '';

    for (let i = 0; i < this.targetSyllables.length; i++) {
      const target = this.targetSyllables[i];
      const inp = this.inputs[i];

      if (inp.cho !== target.cho) {
        wrongKeys.add(`${i}-cho`);
        if (!reasonKo) {
          reasonKo = `${i + 1}번째 글자의 첫 자음(초성)을 다시 확인해 보세요.`;
          reasonEn = `Check the initial consonant of syllable ${i + 1}.`;
        }
      }
      if (inp.jung !== target.jung) {
        wrongKeys.add(`${i}-jung`);
        if (!reasonKo) {
          reasonKo = `${i + 1}번째 글자의 모음(중성)을 다시 확인해 보세요.`;
          reasonEn = `Check the vowel of syllable ${i + 1}.`;
        }
      }
      if ((inp.jong || '') !== (target.jong || '')) {
        wrongKeys.add(`${i}-jong`);
        if (!reasonKo) {
          if (target.hasJong && !inp.jong) {
            reasonKo = `${i + 1}번째 글자는 받침이 필요해요!`;
            reasonEn = `Syllable ${i + 1} needs a final consonant (받침)!`;
          } else if (!target.hasJong && inp.jong) {
            reasonKo = `${i + 1}번째 글자는 받침이 없어요!`;
            reasonEn = `Syllable ${i + 1} does not have a final consonant (받침).`;
          } else {
            reasonKo = `${i + 1}번째 글자의 받침(종성)을 다시 확인해 보세요.`;
            reasonEn = `Check the final consonant (받침) of syllable ${i + 1}.`;
          }
        }
      }
    }

    if (wrongKeys.size > 0) {
      speech.sfxWrong();
      this.hadMistakeOnCurrent = true;
      this.wrongSlots = wrongKeys;
      this.feedbackMsg = `❌ ${reasonKo} (${reasonEn})`;
      // Focus first wrong slot
      const firstKey = Array.from(wrongKeys)[0];
      const [sIdxStr, slot] = firstKey.split('-');
      this.activeSyl = Number(sIdxStr);
      this.activeSlot = slot;
      this.render();
      return;
    }

    // Correct!
    speech.sfxCorrect();
    this.learnedWordIds.add(this.currentWord.id);

    if (this.hadMistakeOnCurrent && !this.isReviewPhase) {
      if (!this.reviewQueue.some((w) => w.id === this.currentWord.id)) {
        this.reviewQueue.push(this.currentWord);
      }
    }

    const isLastWordInCurrentQueue = this.currentIndex >= this.queue.length - 1;
    const willHaveReview = !this.isReviewPhase && isLastWordInCurrentQueue && this.reviewQueue.length > 0;
    const nextLabel = isLastWordInCurrentQueue
      ? (willHaveReview ? '복습 시작 ▶ / Start Review' : '대화 미션으로 ▶ / To Dialogue')
      : '다음 단어 ▶ / Next Word';

    this.pronPopup.open(this.currentWord, {
      nextLabel,
      onClose: () => this.advanceWord()
    });
  }

  advanceWord() {
    this.currentIndex += 1;
    if (this.currentIndex < this.queue.length) {
      this.loadWord(this.queue[this.currentIndex]);
      return;
    }

    // Start review round if any words were missed in the first pass
    if (!this.isReviewPhase && this.reviewQueue.length > 0) {
      this.isReviewPhase = true;
      this.queue = [...this.reviewQueue];
      this.reviewQueue = [];
      this.currentIndex = 0;
      this.loadWord(this.queue[0]);
      return;
    }

    // All words completed!
    this.close();
    if (this.onComplete) {
      this.onComplete({
        placeId: this.place.id,
        learnedWordIds: Array.from(this.learnedWordIds)
      });
    }
  }
}
