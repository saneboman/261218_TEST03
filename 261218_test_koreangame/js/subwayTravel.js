// Subway Fast Travel Modal + Train Ride & Korean Announcement Learning Scene
import { speech } from './speech.js';

export class SubwayTravel {
  constructor(rootEl, gameData, { onArrive }) {
    this.rootEl = rootEl;
    this.gameData = gameData;
    this.onArrive = onArrive;
    this.currentStationId = null;
  }

  open(currentStationId) {
    this.currentStationId = currentStationId;
    const current = this.gameData.stationsById[currentStationId];
    const stations = [...this.gameData.stations].sort((a, b) => a.order - b.order);

    this.rootEl.classList.remove('hidden');
    this.rootEl.innerHTML = `
      <div class="modal-card train-modal" role="dialog" aria-modal="true" aria-label="지하철 1호선 빠른 이동">
        <div class="mission-card-top">
          <span class="badge badge-mint">🚇 ${this.gameData.line.name} · Fast Travel</span>
          <button type="button" class="btn-icon-close" id="btn-train-close" aria-label="닫기">✕</button>
        </div>

        <h2 class="train-title">어느 역으로 갈까요?</h2>
        <p class="en-sub">Choose a destination on Gwangju Metro Line 1 (Current: ${current?.name || ''})</p>

        <div class="station-line-list">
          ${stations
            .map((st) => {
              const isHere = st.id === currentStationId;
              return `
                <button type="button" class="station-pick-btn ${isHere ? 'here' : ''}" data-st-id="${st.id}" ${isHere ? 'disabled' : ''}>
                  <span class="st-code">${st.stationCode}</span>
                  <span class="st-info">
                    <strong>${st.name}</strong>
                    <small>${st.nameEn}</small>
                  </span>
                  <span class="st-tag">${isHere ? '현재 위치 · Here' : '타기 ▶'}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    this.rootEl.querySelector('#btn-train-close').addEventListener('click', () => this.close());
    this.rootEl.querySelectorAll('.station-pick-btn:not([disabled])').forEach((btn) => {
      btn.addEventListener('click', () => {
        const destId = btn.dataset.stId;
        this.playTrainRide(destId);
      });
    });
  }

  playTrainRide(destStationId) {
    const dest = this.gameData.stationsById[destStationId];
    if (!dest) return;

    speech.sfxTrainBell();
    const announcementKo = dest.announcementNextKo || `다음 역은 ${dest.shortName || dest.name}입니다.`;
    const announcementEn = dest.announcementNextEn || `The next station is ${dest.nameEn}.`;

    this.rootEl.innerHTML = `
      <div class="modal-card train-ride-card" role="dialog" aria-modal="true" aria-label="열차 이동 안내방송">
        <span class="badge badge-mint">🚇 열차 이동 중 · Riding Line 1</span>

        <div class="train-track-anim">
          <div class="train-rail"></div>
          <div class="train-sprite">🚇</div>
          <div class="train-dest-flag">🏁 ${dest.shortName || dest.name}</div>
        </div>

        <div class="announcement-box">
          <div class="announcement-tag">📢 차내 안내방송 · Train Announcement</div>
          <div class="announcement-ko">"${announcementKo}"</div>
          <div class="announcement-en">${announcementEn}</div>
          <div class="announcement-meta">${dest.romanization} · ${dest.exits?.[0] || ''}</div>
        </div>

        <div class="train-ride-actions">
          <button type="button" class="btn btn-soft" id="btn-announce-replay">🔊 다시 듣기<small>Replay</small></button>
          <button type="button" class="btn btn-primary" id="btn-train-arrive">내리기 · Arrive at ${dest.shortName || dest.name}</button>
        </div>
      </div>
    `;

    speech.speak(announcementKo, { rate: 0.88 });

    this.rootEl.querySelector('#btn-announce-replay').addEventListener('click', () => {
      speech.speak(announcementKo, { rate: 0.85 });
    });

    this.rootEl.querySelector('#btn-train-arrive').addEventListener('click', () => {
      speech.sfxTap();
      this.close();
      if (this.onArrive) this.onArrive(dest.placeId);
    });
  }

  close() {
    speech.stopSpeech();
    this.rootEl.classList.add('hidden');
  }
}
