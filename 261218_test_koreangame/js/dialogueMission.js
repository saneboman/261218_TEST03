// NPC Dialogue Mission Engine (Mission card -> Choice/Input turns -> Stars -> Word review)
import { isAcceptedAnswer } from './hangul.js';
import { speech } from './speech.js';

export class DialogueMission {
  constructor(rootEl, gameData, { onFocusNpc, onResetCamera, onNpcTalk, onOpenPronunciation, onMissionFinish, onExit }) {
    this.rootEl = rootEl;
    this.gameData = gameData;
    this.onFocusNpc = onFocusNpc;
    this.onResetCamera = onResetCamera;
    this.onNpcTalk = onNpcTalk;
    this.onOpenPronunciation = onOpenPronunciation;
    this.onMissionFinish = onMissionFinish;
    this.onExit = onExit;

    this.place = null;
    this.scenarios = [];
    this.currentScenario = null;
    this.turnIdx = 0;
    this.wrongAttempts = 0;
    this.firstTryCorrectCount = 0;
    this.showTranslation = false;
    this.history = [];
    this.turnLocked = false;
    this.stateRef = null;
  }

  openForPlace(place, state) {
    this.place = place;
    this.stateRef = state;
    this.scenarios = (place.scenarioIds || [])
      .map((id) => this.gameData.scenariosById[id])
      .filter(Boolean);

    if (this.scenarios.length === 0) return;

    this.rootEl.classList.remove('hidden');
    if (this.onFocusNpc) this.onFocusNpc(place.id);

    // Show Mission Card (first uncompleted scenario selected by default)
    const firstUnfinished = this.scenarios.find((s) => !state.completedScenarios.includes(s.id)) || this.scenarios[0];
    this.currentScenario = firstUnfinished;
    this.renderMissionCard();
  }

  close() {
    speech.stopSpeech();
    if (this.onNpcTalk) this.onNpcTalk(this.place?.id, false);
    if (this.onResetCamera) this.onResetCamera();
    this.rootEl.classList.add('hidden');
    if (this.onExit) this.onExit();
  }

  renderMissionCard() {
    const s = this.currentScenario;
    const npc = this.place.npc || { name: s.npcName, role: s.npcRole };

    this.rootEl.innerHTML = `
      <div class="dialogue-overlay-center">
        <div class="modal-card mission-card" role="dialog" aria-modal="true" aria-label="NPC 대화 미션 카드">
          <div class="mission-card-top">
            <span class="badge badge-peach">${this.place.icon} ${this.place.name} · NPC 대화</span>
            <button type="button" class="btn-icon-close" id="btn-dlg-close" aria-label="닫기">✕</button>
          </div>

          ${
            this.scenarios.length > 1
              ? `<div class="scenario-tabs">
                  ${this.scenarios
                    .map((sc) => {
                      const stars = this.stateRef?.starsByScenario?.[sc.id] || 0;
                      const starText = stars > 0 ? '★'.repeat(stars) : 'NEW';
                      return `<button type="button" class="scenario-tab ${sc.id === s.id ? 'active' : ''}" data-sc-id="${sc.id}">
                        <span>${sc.title}</span>
                        <span class="tab-stars">${starText}</span>
                      </button>`;
                    })
                    .join('')}
                </div>`
              : ''
          }

          <div class="mission-npc-row">
            <div class="npc-avatar-pill">${this.place.icon}</div>
            <div>
              <div class="npc-name">${npc.name} <span class="npc-role">(${npc.role})</span></div>
              <div class="en-sub">${npc.roleEn || ''}</div>
            </div>
          </div>

          <div class="mission-brief">
            <h3>${s.title}</h3>
            <p class="mission-ko">${s.missionCardKo}</p>
            <p class="mission-en">${s.missionCardEn}</p>
            <div class="grammar-chips">
              ${(s.grammarFocus || []).map((g) => `<span class="grammar-chip">${g}</span>`).join('')}
            </div>
          </div>

          <div class="mission-card-actions">
            <button type="button" class="btn btn-primary btn-wide" id="btn-start-dialogue">💬 대화 시작하기 · Start Dialogue</button>
          </div>
        </div>
      </div>
    `;

    this.rootEl.querySelector('#btn-dlg-close').addEventListener('click', () => this.close());
    this.rootEl.querySelectorAll('.scenario-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        speech.sfxTap();
        const found = this.scenarios.find((sc) => sc.id === btn.dataset.scId);
        if (found) {
          this.currentScenario = found;
          this.renderMissionCard();
        }
      });
    });
    this.rootEl.querySelector('#btn-start-dialogue').addEventListener('click', () => {
      speech.sfxTap();
      this.startScenario(this.currentScenario);
    });
  }

  startScenario(scenario) {
    this.currentScenario = scenario;
    this.turnIdx = 0;
    this.wrongAttempts = 0;
    this.firstTryCorrectCount = 0;
    this.showTranslation = false;
    this.history = [];
    this.turnLocked = false;
    this.renderTurn(true);
  }

  speakNpcLine(text) {
    if (this.onNpcTalk) this.onNpcTalk(this.place.id, true);
    speech.speak(text, {
      rate: 0.9,
      onEnd: () => {
        if (this.onNpcTalk) this.onNpcTalk(this.place.id, false);
      }
    });
  }

  renderTurn(autoSpeak = false) {
    const s = this.currentScenario;
    const turn = s.turns[this.turnIdx];
    const total = s.turns.length;

    const speechWarning = !speech.supported
      ? `<div class="warn-banner compact">음성 미지원 브라우저: 텍스트로 학습해요 / Speech unsupported</div>`
      : '';

    this.rootEl.innerHTML = `
      <div class="dialogue-dock-wrap">
        <div class="dialogue-top-bar">
          <span class="badge badge-peach">${s.title} (${this.turnIdx + 1}/${total})</span>
          <span class="grammar-tag-pill">문법: ${turn.grammarTag}</span>
          <button type="button" class="btn-icon-close small" id="btn-dlg-exit" aria-label="대화 종료">✕</button>
        </div>

        <div class="dialogue-panel" role="dialog" aria-label="NPC 대화창">
          ${speechWarning}

          <div class="npc-bubble">
            <div class="npc-bubble-head">
              <strong>${s.npcName} (${s.npcRole})</strong>
              <div class="bubble-tools">
                <button type="button" class="btn-mini" id="btn-npc-speak" aria-label="NPC 대사 듣기">🔊 듣기</button>
                <button type="button" class="btn-mini ${this.showTranslation ? 'active' : ''}" id="btn-toggle-en" aria-pressed="${this.showTranslation}">🌐 EN 번역</button>
              </div>
            </div>
            <div class="npc-line-ko">${turn.npc}</div>
            ${this.showTranslation ? `<div class="npc-line-en">${turn.npcEn}</div>` : ''}
          </div>

          <div class="dialogue-feedback" id="dlg-feedback" aria-live="polite"></div>

          <div class="player-reply-area">
            ${
              turn.type === 'choice'
                ? this.renderChoiceInput(turn)
                : this.renderTextInput(turn)
            }
          </div>
        </div>
      </div>
    `;

    this.bindTurnEvents(turn);

    if (autoSpeak) {
      this.speakNpcLine(turn.npc);
    }
  }

  renderChoiceInput(turn) {
    return `
      <div class="reply-label">알맞은 대답을 고르세요 · Choose the best reply</div>
      <div class="choice-list">
        ${turn.options
          .map(
            (opt, idx) => `
          <button type="button" class="choice-btn" data-opt-idx="${idx}">
            <span class="choice-num">${idx + 1}</span>
            <span class="choice-text">
              <span class="choice-ko">${opt}</span>
              ${this.showTranslation && turn.optionsEn?.[idx] ? `<span class="choice-en">${turn.optionsEn[idx]}</span>` : ''}
            </span>
          </button>
        `
          )
          .join('')}
      </div>
    `;
  }

  renderTextInput(turn) {
    return `
      <div class="reply-label">${turn.promptKo || '짧은 한국어로 답해 보세요'} <span class="en-inline">/ ${turn.promptEn || 'Type a short Korean reply'}</span></div>
      <form class="input-reply-form" id="dlg-input-form">
        <input
          type="text"
          id="dlg-text-input"
          class="dlg-text-input"
          placeholder="한국어로 입력해 보세요..."
          autocomplete="off"
          aria-label="한국어 답변 입력"
        />
        <button type="submit" class="btn btn-primary" id="btn-dlg-submit">보내기 · Send</button>
      </form>
      <div class="quick-hint-row">
        <span class="hint-caption">팁: 띄어쓰기나 문장부호는 자유롭게 써도 괜찮아요. / Spaces &amp; punctuation are flexible.</span>
      </div>
    `;
  }

  bindTurnEvents(turn) {
    this.rootEl.querySelector('#btn-dlg-exit').addEventListener('click', () => this.close());

    this.rootEl.querySelector('#btn-npc-speak').addEventListener('click', () => {
      this.speakNpcLine(turn.npc);
    });

    this.rootEl.querySelector('#btn-toggle-en').addEventListener('click', () => {
      speech.sfxTap();
      this.showTranslation = !this.showTranslation;
      this.renderTurn(false);
    });

    if (turn.type === 'choice') {
      this.rootEl.querySelectorAll('.choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.turnLocked) return;
          const idx = Number(btn.dataset.optIdx);
          this.handleChoiceAnswer(idx, btn, turn);
        });
      });
    } else {
      const form = this.rootEl.querySelector('#dlg-input-form');
      const inputEl = this.rootEl.querySelector('#dlg-text-input');
      if (inputEl) inputEl.focus();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (this.turnLocked) return;
        this.handleTextAnswer(inputEl.value, turn, inputEl);
      });
    }
  }

  setFeedback(html, kind = 'info') {
    const el = this.rootEl.querySelector('#dlg-feedback');
    if (!el) return;
    el.className = `dialogue-feedback show ${kind}`;
    el.innerHTML = html;
  }

  handleChoiceAnswer(selectedIdx, btnEl, turn) {
    if (selectedIdx === turn.answerIndex) {
      this.turnLocked = true;
      btnEl.classList.add('correct');
      speech.sfxCorrect();
      if (this.wrongAttempts === 0) this.firstTryCorrectCount += 1;
      this.setFeedback(`✅ 잘했어요! <strong>${turn.grammarNote || ''}</strong>`, 'ok');
      setTimeout(() => this.nextTurn(), 950);
    } else {
      speech.sfxWrong();
      this.wrongAttempts += 1;
      btnEl.classList.add('wrong');
      if (this.wrongAttempts === 1) {
        this.setFeedback(`💡 다시 생각해 보세요! 문법 포인트: <strong>${turn.grammarTag}</strong> / Try again!`, 'warn');
      } else {
        this.turnLocked = true;
        const correctOpt = turn.options[turn.answerIndex];
        const correctBtn = this.rootEl.querySelector(`.choice-btn[data-opt-idx="${turn.answerIndex}"]`);
        if (correctBtn) correctBtn.classList.add('correct');
        this.setFeedback(`정답은 <strong>"${correctOpt}"</strong>예요! 다음으로 넘어갈게요. / Answer: "${correctOpt}"`, 'info');
        setTimeout(() => this.nextTurn(), 1450);
      }
    }
  }

  handleTextAnswer(value, turn, inputEl) {
    if (!value || !value.trim()) {
      this.setFeedback('답변을 입력해 주세요! / Please type your answer.', 'warn');
      return;
    }

    if (isAcceptedAnswer(value, turn.acceptedAnswers)) {
      this.turnLocked = true;
      speech.sfxCorrect();
      if (this.wrongAttempts === 0) this.firstTryCorrectCount += 1;
      this.setFeedback(`✅ 정답이에요! ("${value.trim()}") <strong>${turn.grammarNote || ''}</strong>`, 'ok');
      setTimeout(() => this.nextTurn(), 950);
    } else {
      speech.sfxWrong();
      this.wrongAttempts += 1;
      inputEl.classList.add('shake-wrong');
      setTimeout(() => inputEl.classList.remove('shake-wrong'), 450);

      if (this.wrongAttempts === 1) {
        this.setFeedback(
          `💡 1차 힌트: <strong>"${turn.hint}"</strong>(으)로 시작해 보세요! / Hint: try starting with "${turn.hint}"`,
          'warn'
        );
      } else {
        this.turnLocked = true;
        const ans = turn.sampleAnswer || turn.acceptedAnswers[0];
        this.setFeedback(
          `정답 예시: <strong>"${ans}"</strong>예요! 다음 대화로 이어가요. / Example answer: "${ans}"`,
          'info'
        );
        setTimeout(() => this.nextTurn(), 1650);
      }
    }
  }

  nextTurn() {
    this.turnIdx += 1;
    this.wrongAttempts = 0;
    this.turnLocked = false;

    if (this.turnIdx < this.currentScenario.turns.length) {
      this.renderTurn(true);
    } else {
      this.finishScenario();
    }
  }

  finishScenario() {
    const total = this.currentScenario.turns.length;
    const ratio = this.firstTryCorrectCount / Math.max(1, total);
    let stars = 1;
    if (ratio >= 0.99) stars = 3;
    else if (ratio >= 0.55) stars = 2;

    speech.sfxUnlock();
    if (this.onNpcTalk) this.onNpcTalk(this.place.id, false);

    let unlockedNow = [];
    if (this.onMissionFinish) {
      unlockedNow = this.onMissionFinish({
        placeId: this.place.id,
        scenarioId: this.currentScenario.id,
        stars,
        firstTryCorrectCount: this.firstTryCorrectCount,
        totalTurns: total
      }) || [];
    }

    const reviewWords = (this.place.wordIds || [])
      .map((id) => this.gameData.wordsById[id])
      .filter(Boolean);

    this.rootEl.innerHTML = `
      <div class="dialogue-overlay-center">
        <div class="modal-card result-card" role="dialog" aria-modal="true" aria-label="미션 결과">
          <span class="badge badge-mint">미션 완료 · Mission Clear!</span>
          <h2 class="result-title">${this.currentScenario.title}</h2>

          <div class="result-stars" aria-label="획득한 별 ${stars}개">
            ${[1, 2, 3]
              .map((n) => `<span class="star-icon ${n <= stars ? 'earned' : ''}">★</span>`)
              .join('')}
          </div>

          <p class="result-score">
            힌트 없이 한 번에 맞힌 대화: <strong>${this.firstTryCorrectCount} / ${total}</strong>
            <span class="en-sub">First-try correct turns: ${this.firstTryCorrectCount} / ${total}</span>
          </p>

          ${
            unlockedNow.length > 0
              ? `<div class="unlock-inline-banner">🎉 새 장소 해금 준비 완료! 월드로 돌아가면 <strong>${unlockedNow.map((u) => u.labelKo).join(', ')}</strong>이(가) 열려요!</div>`
              : ''
          }

          <div class="review-words-box">
            <div class="review-words-title">📚 새 단어 복습 · Review Words (누르면 발음 듣기)</div>
            <div class="review-words-grid">
              ${reviewWords
                .map(
                  (w) => `
                <button type="button" class="review-word-chip" data-word-id="${w.id}">
                  <span>${w.emoji} <strong>${w.word}</strong></span>
                  <small>${w.meaningEn} · ${w.pronunciation}</small>
                </button>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="result-actions">
            ${
              this.scenarios.length > 1
                ? `<button type="button" class="btn btn-soft" id="btn-other-scenario">다른 대화 미션<small>More Scenarios</small></button>`
                : ''
            }
            <button type="button" class="btn btn-primary" id="btn-result-world">월드로 돌아가기 · Back to World</button>
          </div>
        </div>
      </div>
    `;

    this.rootEl.querySelectorAll('.review-word-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = this.gameData.wordsById[btn.dataset.wordId];
        if (w && this.onOpenPronunciation) {
          this.onOpenPronunciation(w);
        }
      });
    });

    const otherBtn = this.rootEl.querySelector('#btn-other-scenario');
    if (otherBtn) {
      otherBtn.addEventListener('click', () => {
        speech.sfxTap();
        this.renderMissionCard();
      });
    }

    this.rootEl.querySelector('#btn-result-world').addEventListener('click', () => {
      speech.sfxTap();
      this.close();
    });
  }
}
