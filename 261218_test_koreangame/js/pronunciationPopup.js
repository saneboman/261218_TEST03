// Pronunciation Popup with dual SVG mouth diagrams (side cross-section + front lips) & 3x Web Speech playback
import { decomposeHangul } from './hangul.js';
import { speech } from './speech.js';

export class PronunciationPopup {
  constructor(rootEl, phoneticsData) {
    this.rootEl = rootEl;
    this.phonetics = phoneticsData;
    this.currentWord = null;
    this.onClose = null;
    this.activeSyllableIdx = 0;
  }

  open(wordObj, { onClose, nextLabel = '다음 ▶ / Next' } = {}) {
    this.currentWord = wordObj;
    this.onClose = onClose;
    this.activeSyllableIdx = 0;
    this.nextLabel = nextLabel;

    this.render();
    this.rootEl.classList.remove('hidden');
    this.startThreeRepeat();
  }

  close() {
    speech.stopSpeech();
    this.rootEl.classList.add('hidden');
    const cb = this.onClose;
    this.onClose = null;
    if (cb) cb();
  }

  getPhonemeParams(syllableChar) {
    const dec = decomposeHangul(syllableChar);
    const defaultVowel = this.phonetics.vowels['ㅏ'];
    const vowel = (dec && this.phonetics.vowels[dec.jung]) || defaultVowel;
    const cons = (dec && this.phonetics.consonants[dec.cho]) || this.phonetics.consonants['ㅇ'];
    const jongCons = dec && dec.jong && this.phonetics.consonants[dec.jong] ? this.phonetics.consonants[dec.jong] : null;
    return { dec, vowel, cons, jongCons };
  }

  renderSideSvg({ vowel, cons }) {
    const s = vowel.side;
    const jawDrop = 16 + s.jawOpen * 30;
    const lipOut = s.lipProtrude * 10;
    const tongueX = 68 + ((s.tongueX * 0.65 + (cons.tongueX || 0.5) * 0.35) * 44);
    const tongueY = 74 + s.tongueY * 26;
    const isNasal = cons.airflow === 'nasal';
    const isAspirated = cons.airflow === 'aspirated';

    return `
      <svg viewBox="0 0 180 150" class="mouth-svg" role="img" aria-label="옆모습 입모양 단면도">
        <!-- Soft face silhouette -->
        <rect x="0" y="0" width="180" height="150" rx="18" fill="#FFF8F0" />
        <!-- Nasal cavity -->
        <path d="M 55 40 Q 92 26 128 45 L 128 60 Q 92 50 58 56 Z" fill="${isNasal ? '#FFE1A8' : '#F4D5C6'}" stroke="#D9A894" stroke-width="2" />
        <!-- Upper profile (nose & upper lip) -->
        <path d="M 38 18 L 42 46 Q 28 62 42 70 L ${46 - lipOut} 79 Q ${52 - lipOut} 84 62 80 L 118 66 Q 134 65 138 82" fill="none" stroke="#C98A74" stroke-width="4" stroke-linecap="round" />
        <!-- Oral cavity dark interior -->
        <path d="M ${54 - lipOut * 0.5} 78 Q 92 66 132 76 L 132 ${92 + jawDrop * 0.55} Q 92 ${95 + jawDrop} ${54 - lipOut * 0.5} ${84 + jawDrop * 0.72} Z" fill="#8C3B4A" />
        <!-- Upper teeth -->
        <rect x="${56 - lipOut * 0.4}" y="76" width="8" height="9" rx="2" fill="#FFFFFF" />
        <!-- Lower teeth -->
        <rect x="${56 - lipOut * 0.4}" y="${78 + jawDrop * 0.66}" width="8" height="8" rx="2" fill="#FFFFFF" />
        <!-- Tongue (dynamic position) -->
        <path d="M 130 ${95 + jawDrop * 0.45} Q ${tongueX} ${tongueY - 12} ${Math.max(58, tongueX - 24)} ${Math.min(118, tongueY + jawDrop * 0.25)} Q 94 ${98 + jawDrop * 0.55} 130 ${106 + jawDrop * 0.35} Z" fill="#FF8599" stroke="#E06277" stroke-width="2" />
        <!-- Lower lip & chin -->
        <path d="M ${46 - lipOut} ${82 + jawDrop * 0.72} Q ${38 - lipOut} ${94 + jawDrop * 0.8} 48 ${112 + jawDrop * 0.45} Q 68 ${132 + jawDrop * 0.25} 114 134" fill="none" stroke="#C98A74" stroke-width="4" stroke-linecap="round" />
        <!-- Upper & Lower Lip dots -->
        <ellipse cx="${48 - lipOut}" cy="79" rx="${6 + s.lipRound * 3}" ry="4.5" fill="#F27D8D" />
        <ellipse cx="${48 - lipOut}" cy="${82 + jawDrop * 0.72}" rx="${6 + s.lipRound * 3}" ry="4.5" fill="#F27D8D" />
        <!-- Airflow cues -->
        ${isAspirated ? `<path d="M 36 82 L 16 78 M 36 87 L 14 89 M 36 92 L 18 98" stroke="#4DA3FF" stroke-width="2.5" stroke-linecap="round" />` : ''}
        ${isNasal ? `<path d="M 96 42 Q 70 36 48 47" stroke="#F59E0B" stroke-width="2.5" stroke-dasharray="4 3" fill="none" />` : ''}
      </svg>
    `;
  }

  renderFrontSvg({ vowel, cons }) {
    const f = vowel.front;
    const rx = 14 + f.mouthWidth * 36;
    const ry = cons.lipClose ? 4 : 6 + f.mouthHeight * 24;
    const cy = 76;
    const cx = 90;

    return `
      <svg viewBox="0 0 180 150" class="mouth-svg" role="img" aria-label="정면 입술 모양">
        <rect x="0" y="0" width="180" height="150" rx="18" fill="#FFF8F0" />
        <!-- Soft face cheeks -->
        <ellipse cx="90" cy="75" rx="68" ry="60" fill="#FFE8D6" />
        <ellipse cx="44" cy="70" rx="11" ry="6" fill="#FFB8C2" opacity="0.6" />
        <ellipse cx="136" cy="70" rx="11" ry="6" fill="#FFB8C2" opacity="0.6" />
        <!-- Nose hint -->
        <path d="M 85 38 Q 90 44 95 38" fill="none" stroke="#D19A84" stroke-width="2.5" stroke-linecap="round" />
        <!-- Outer lips -->
        <ellipse cx="${cx}" cy="${cy}" rx="${rx + 8}" ry="${ry + 9}" fill="#F27D8D" />
        <!-- Inner mouth cavity -->
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#8C3B4A" />
        <!-- Upper teeth when visible -->
        ${f.teethVisible && ry > 8 ? `<rect x="${cx - rx * 0.62}" y="${cy - ry + 1}" width="${rx * 1.24}" height="${Math.min(9, ry * 0.55)}" rx="3" fill="#FFFFFF" />` : ''}
        <!-- Tongue hint -->
        ${ry > 10 ? `<ellipse cx="${cx}" cy="${cy + ry * 0.52}" rx="${rx * 0.58}" ry="${ry * 0.36}" fill="#FF8599" />` : ''}
      </svg>
    `;
  }

  render() {
    const w = this.currentWord;
    const syllables = Array.from(w.word);
    const activeChar = syllables[this.activeSyllableIdx] || syllables[0];
    const params = this.getPhonemeParams(activeChar);

    const speechWarning = !speech.supported
      ? `<div class="warn-banner">이 브라우저는 음성 재생(Web Speech API)을 지원하지 않아 입모양과 발음 표기로 학습합니다.<br><small>Web Speech API is not supported in this browser.</small></div>`
      : '';

    this.rootEl.innerHTML = `
      <div class="modal-card pron-card" role="dialog" aria-modal="true" aria-label="발음 연습 팝업">
        <div class="pron-header">
          <span class="badge badge-mint">발음 듣기 · Pronunciation</span>
          <span class="pron-round" id="pron-round-badge">1 / 3회 (느리게 · Slow)</span>
        </div>

        ${speechWarning}

        <div class="pron-word-row">
          <span class="pron-emoji">${w.emoji}</span>
          <div class="pron-syllables" id="pron-syllables">
            ${syllables
              .map(
                (ch, idx) =>
                  `<button type="button" class="pron-syl-chip ${idx === this.activeSyllableIdx ? 'active' : ''}" data-syl-idx="${idx}">${ch}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="pron-meta">
          <div class="pron-meaning">${w.meaningKo} <span class="en-inline">/ ${w.meaningEn}</span></div>
          <div class="pron-readings">
            <span class="pill-roman">${w.romanization}</span>
            <span class="pill-actual ${w.hasSoundChange ? 'changed' : ''}">발음 ${w.pronunciation}</span>
          </div>
          ${w.pronunciationNote ? `<div class="pron-note">${w.pronunciationNote}</div>` : ''}
        </div>

        <div class="mouth-grid">
          <div class="mouth-box">
            <div class="mouth-caption">옆모습 단면 · Side View</div>
            <div id="mouth-side-slot">${this.renderSideSvg(params)}</div>
          </div>
          <div class="mouth-box">
            <div class="mouth-caption">정면 입술 · Front Lips</div>
            <div id="mouth-front-slot">${this.renderFrontSvg(params)}</div>
          </div>
        </div>

        <div class="pron-tip" id="pron-articulation-tip">
          <strong>'${activeChar}' 입모양:</strong> ${params.vowel.tipKo}
          <div class="en-sub">${params.vowel.tipEn} (${params.cons.tipEn})</div>
        </div>

        <div class="pron-actions">
          <button type="button" class="btn btn-soft" id="btn-pron-repeat">🔁 다시 듣기<small>Replay 3x</small></button>
          <button type="button" class="btn btn-soft" id="btn-pron-slow">🐢 느리게<small>Slow</small></button>
          <button type="button" class="btn btn-primary" id="btn-pron-next">${this.nextLabel}</button>
        </div>

        <p class="pron-disclaimer">
          ${this.phonetics.disclaimerKo}<br>
          <span>${this.phonetics.disclaimerEn}</span>
        </p>
      </div>
    `;

    // Clicking any syllable chip inspects its mouth shape & speaks it
    this.rootEl.querySelectorAll('.pron-syl-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.sylIdx);
        this.highlightSyllable(idx);
        speech.speak(syllables[idx], { rate: 0.72 });
      });
    });

    this.rootEl.querySelector('#btn-pron-repeat').addEventListener('click', () => {
      this.startThreeRepeat();
    });

    this.rootEl.querySelector('#btn-pron-slow').addEventListener('click', () => {
      speech.stopSpeech();
      this.highlightSyllable(0);
      speech.speak(w.word, { rate: 0.58 });
    });

    this.rootEl.querySelector('#btn-pron-next').addEventListener('click', () => {
      speech.sfxTap();
      this.close();
    });
  }

  highlightSyllable(idx) {
    const syllables = Array.from(this.currentWord.word);
    if (idx < 0 || idx >= syllables.length) return;
    this.activeSyllableIdx = idx;

    this.rootEl.querySelectorAll('.pron-syl-chip').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });

    const activeChar = syllables[idx];
    const params = this.getPhonemeParams(activeChar);
    const sideSlot = this.rootEl.querySelector('#mouth-side-slot');
    const frontSlot = this.rootEl.querySelector('#mouth-front-slot');
    const tipEl = this.rootEl.querySelector('#pron-articulation-tip');

    if (sideSlot) sideSlot.innerHTML = this.renderSideSvg(params);
    if (frontSlot) frontSlot.innerHTML = this.renderFrontSvg(params);
    if (tipEl) {
      tipEl.innerHTML = `
        <strong>'${activeChar}' 입모양:</strong> ${params.vowel.tipKo}
        <div class="en-sub">${params.vowel.tipEn} (${params.cons.tipEn})</div>
      `;
    }
  }

  startThreeRepeat() {
    const badge = this.rootEl.querySelector('#pron-round-badge');
    speech.playWordThreeTimes(this.currentWord.word, {
      onStep: ({ round, totalRounds, syllableIndex, slow }) => {
        if (badge) {
          badge.textContent = `${round} / ${totalRounds}회 (${slow ? '느리게 · Slow' : '보통 · Normal'})`;
        }
        this.highlightSyllable(syllableIndex);
      },
      onComplete: () => {
        if (badge) badge.textContent = '재생 완료 · Done (3/3)';
      }
    });
  }
}
