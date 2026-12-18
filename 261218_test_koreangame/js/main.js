// Main application coordinator for Gwangju Korean Explorer
import { UNLOCK_RULES } from './config.js';
import { loadGameData } from './dataLoader.js';
import { loadState, saveState, resetState, getTotalStars, evaluateUnlocks } from './storage.js';
import { speech } from './speech.js';
import { World3D } from './world3d.js';
import { World2D } from './world2d.js';
import { Minimap } from './minimap.js';
import { PronunciationPopup } from './pronunciationPopup.js';
import { LearningMission } from './learningMission.js';
import { DialogueMission } from './dialogueMission.js';
import { SubwayTravel } from './subwayTravel.js';

class GwangjuExplorerApp {
  constructor() {
    this.gameData = null;
    this.state = loadState();
    this.world = null;
    this.renderMode = '3d';
    this.minimap = null;
    this.pronPopup = null;
    this.learningMission = null;
    this.dialogueMission = null;
    this.subwayTravel = null;
    this.nearbyPlace = null;
    this.pendingUnlockQueue = [];
    this.toastTimer = null;
    this.lastPosSaveTs = 0;

    // DOM refs
    this.el = {
      worldContainer: document.getElementById('world-container'),
      hudStars: document.getElementById('hud-stars'),
      hudMissions: document.getElementById('hud-missions'),
      hudWords: document.getElementById('hud-words'),
      hudModeBadge: document.getElementById('hud-mode-badge'),
      btnHomeProgress: document.getElementById('btn-home-progress'),
      btnSettings: document.getElementById('btn-settings'),
      toast: document.getElementById('toast-banner'),
      minimapCanvas: document.getElementById('minimap-canvas'),
      actionDock: document.getElementById('action-dock'),
      actionIcon: document.getElementById('action-place-icon'),
      actionName: document.getElementById('action-place-name'),
      actionSub: document.getElementById('action-place-sub'),
      actionButtons: document.getElementById('action-buttons'),
      moveHint: document.getElementById('move-hint-pill'),
      homeOverlay: document.getElementById('home-overlay'),
      homeStatStars: document.getElementById('home-stat-stars'),
      homeStatMissions: document.getElementById('home-stat-missions'),
      homeStatWords: document.getElementById('home-stat-words'),
      homeNextUnlock: document.getElementById('home-next-unlock'),
      btnStartExplore: document.getElementById('btn-start-explore'),
      btnResetProgress: document.getElementById('btn-reset-progress'),
      settingsOverlay: document.getElementById('settings-overlay'),
      btnSettingsClose: document.getElementById('btn-settings-close'),
      btnSettingsHome: document.getElementById('btn-settings-home'),
      btnSettingsDone: document.getElementById('btn-settings-done'),
      toggleSound: document.getElementById('toggle-sound'),
      toggleLowSpec: document.getElementById('toggle-lowspec'),
      toggleMode2D: document.getElementById('toggle-mode2d'),
      settingsPerfInfo: document.getElementById('settings-perf-info'),
      learningOverlay: document.getElementById('learning-overlay'),
      pronOverlay: document.getElementById('pronunciation-overlay'),
      dialogueOverlay: document.getElementById('dialogue-overlay'),
      trainOverlay: document.getElementById('train-overlay'),
      infoOverlay: document.getElementById('info-overlay')
    };
  }

  async init() {
    this.gameData = await loadGameData();
    speech.setEnabled(this.state.settings.sound);

    // URL query override for testing 2D fallback (e.g. ?mode=2d)
    const params = new URLSearchParams(window.location.search);
    const force2D = params.get('mode') === '2d' || params.get('force2d') === '1';

    this.initSubModules();
    this.bindUI();
    this.syncProgressUI();

    this.mountWorld(this.state.settings.mode2D || force2D ? '2d' : '3d', force2D);

    // Expose read-only diagnostics handle for testing/verification
    window.__GAME__ = {
      getState: () => JSON.parse(JSON.stringify(this.state)),
      getRenderMode: () => this.renderMode,
      getFps: () => (this.world ? this.world.getFps() : 0),
      getAvatarPos: () => (this.world ? this.world.getAvatarPosition() : null),
      walkToPlace: (id) => this.world?.walkToPlace(id),
      teleportToPlace: (id) => this.world?.teleportToPlace(id)
    };

    if (!speech.supported) {
      this.showToast('이 브라우저는 음성 안내(Web Speech)를 지원하지 않아요. 텍스트와 입모양으로 학습해요.', 5000);
    }
  }

  initSubModules() {
    this.minimap = new Minimap(this.el.minimapCanvas, this.gameData, this.state, {
      onSelectPlace: (placeId) => {
        speech.sfxTap();
        this.world?.walkToPlace(placeId);
        const p = this.gameData.placesById[placeId];
        if (p) this.showToast(`${p.icon} ${p.name}(으)로 이동해요! / Walking to ${p.nameEn}`, 2200);
      }
    });

    this.pronPopup = new PronunciationPopup(this.el.pronOverlay, this.gameData.phonetics);
    this.learningMission = new LearningMission(this.el.learningOverlay, this.pronPopup, this.gameData);

    this.dialogueMission = new DialogueMission(this.el.dialogueOverlay, this.gameData, {
      onFocusNpc: (placeId) => this.world?.focusOnPlaceNpc(placeId),
      onResetCamera: () => this.world?.resetCameraFocus(),
      onNpcTalk: (placeId, talking) => this.world?.setNpcTalking(placeId, talking),
      onOpenPronunciation: (wordObj) => {
        this.pronPopup.open(wordObj, { nextLabel: '닫기 · Close' });
      },
      onMissionFinish: (result) => this.handleDialogueFinish(result),
      onExit: () => {
        this.world?.setPaused(false);
        this.processPendingUnlocks();
      }
    });

    this.subwayTravel = new SubwayTravel(this.el.trainOverlay, this.gameData, {
      onArrive: (destPlaceId) => {
        this.world?.teleportToPlace(destPlaceId);
        const dest = this.gameData.placesById[destPlaceId];
        if (dest) this.showToast(`🚇 ${dest.name}에 도착했어요! / Arrived at ${dest.nameEn}`, 2600);
      }
    });
  }

  mountWorld(preferredMode = '3d', silentFallback = false) {
    if (this.world) {
      this.world.dispose();
      this.world = null;
    }

    const callbacks = {
      onPositionChange: (pos, immediateSave) => {
        this.minimap.updateAvatar(pos);
        const now = performance.now();
        if (immediateSave || now - this.lastPosSaveTs > 1200) {
          this.lastPosSaveTs = now;
          this.state.lastPosition = { x: Number(pos.x.toFixed(2)), z: Number(pos.z.toFixed(2)) };
          saveState(this.state);
        }
      },
      onNearbyChange: (place) => {
        this.nearbyPlace = place;
        this.updateActionDock();
      },
      onFpsUpdate: (fps) => {
        this.el.settingsPerfInfo.textContent = `렌더 모드: ${this.renderMode === '3d' ? '3D (WebGL)' : '2D 도식 지도'} · FPS: ${fps}`;
      },
      onAutoLowSpec: (fps) => {
        this.state.settings.lowSpec = true;
        this.el.toggleLowSpec.checked = true;
        saveState(this.state);
        this.showToast(`FPS가 낮아(${fps}) 저사양 모드로 자동 전환했어요. / Auto switched to Low-Spec mode.`, 4200);
      },
      onWebGLFailure: () => {
        this.mountWorld('2d', false);
        this.showToast('WebGL 연결이 끊어져 2D 지도 모드로 전환했어요! / Switched to 2D Map mode.', 4500);
      }
    };

    if (preferredMode === '3d') {
      try {
        const w3d = new World3D(this.el.worldContainer, this.gameData, this.state, callbacks);
        w3d.init();
        this.world = w3d;
        this.renderMode = '3d';
        this.el.hudModeBadge.classList.add('hidden');
      } catch (err) {
        console.warn('WebGL unavailable, automatically switching to 2D fallback:', err);
        this.mountWorld('2d', false);
        if (!silentFallback) {
          this.showToast('3D(WebGL)를 사용할 수 없어 2D 도식 지도 모드로 실행해요! / Running in 2D Fallback Mode.', 4500);
        }
        return;
      }
    } else {
      const w2d = new World2D(this.el.worldContainer, this.gameData, this.state, callbacks);
      w2d.init();
      this.world = w2d;
      this.renderMode = '2d';
      this.el.hudModeBadge.classList.remove('hidden');
    }

    this.el.toggleSound.checked = this.state.settings.sound;
    this.el.toggleLowSpec.checked = this.state.settings.lowSpec;
    this.el.toggleMode2D.checked = this.renderMode === '2d';
    this.minimap.updateAvatar(this.world.getAvatarPosition());
    this.world.checkNearbyPlace();
  }

  bindUI() {
    this.el.btnStartExplore.addEventListener('click', () => {
      speech.sfxTap();
      this.el.homeOverlay.classList.add('hidden');
      this.world?.setPaused(false);
    });

    this.el.btnHomeProgress.addEventListener('click', () => {
      speech.sfxTap();
      this.syncProgressUI();
      this.el.homeOverlay.classList.remove('hidden');
      this.world?.setPaused(true);
    });

    this.el.btnResetProgress.addEventListener('click', () => {
      if (!window.confirm('모든 진행도(별, 해금, 배운 단어)를 초기화할까요?\nReset all progress?')) return;
      this.state = resetState();
      speech.setEnabled(this.state.settings.sound);
      this.syncProgressUI();
      this.minimap.state = this.state;
      this.mountWorld(this.state.settings.mode2D ? '2d' : '3d', true);
      this.showToast('진행도를 처음 상태로 초기화했어요! / Progress reset.', 2600);
    });

    // Settings
    this.el.btnSettings.addEventListener('click', () => {
      speech.sfxTap();
      this.el.settingsPerfInfo.textContent = `렌더 모드: ${this.renderMode === '3d' ? '3D (WebGL)' : '2D 도식 지도'} · FPS: ${this.world?.getFps() || '--'}`;
      this.el.settingsOverlay.classList.remove('hidden');
    });

    const closeSettings = () => this.el.settingsOverlay.classList.add('hidden');
    this.el.btnSettingsClose.addEventListener('click', closeSettings);
    this.el.btnSettingsDone.addEventListener('click', closeSettings);
    this.el.btnSettingsHome.addEventListener('click', () => {
      closeSettings();
      this.syncProgressUI();
      this.el.homeOverlay.classList.remove('hidden');
    });

    this.el.toggleSound.addEventListener('change', (e) => {
      this.state.settings.sound = e.target.checked;
      speech.setEnabled(this.state.settings.sound);
      saveState(this.state);
    });

    this.el.toggleLowSpec.addEventListener('change', (e) => {
      this.state.settings.lowSpec = e.target.checked;
      this.world?.setLowSpec(this.state.settings.lowSpec);
      saveState(this.state);
    });

    this.el.toggleMode2D.addEventListener('change', (e) => {
      this.state.settings.mode2D = e.target.checked;
      saveState(this.state);
      this.mountWorld(this.state.settings.mode2D ? '2d' : '3d', false);
    });
  }

  syncProgressUI() {
    const stars = getTotalStars(this.state);
    const missions = this.state.completedScenarios.length;
    const words = this.state.learnedWords.length;

    this.el.hudStars.textContent = `★ ${stars}`;
    this.el.hudMissions.textContent = `미션 ${missions}`;
    this.el.hudWords.textContent = `단어 ${words}`;

    this.el.homeStatStars.textContent = String(stars);
    this.el.homeStatMissions.textContent = String(missions);
    this.el.homeStatWords.textContent = String(words);

    const nextRule = UNLOCK_RULES.find((r) => !this.state.unlockedPlaceIds.includes(r.placeId));
    if (nextRule) {
      const remain = Math.max(0, nextRule.requiredStars - stars);
      this.el.homeNextUnlock.innerHTML = `🔓 다음 해금: <strong>${nextRule.labelKo} (${nextRule.labelEn})</strong> — 별 ${nextRule.requiredStars}개 필요 (앞으로 ★ ${remain}개)`;
    } else {
      this.el.homeNextUnlock.innerHTML = `🎉 모든 미리보기 장소가 해금되었어요! / All preview places unlocked!`;
    }

    if (this.minimap) this.minimap.render();
  }

  updateActionDock() {
    const place = this.nearbyPlace;
    if (!place) {
      this.el.actionDock.classList.add('hidden');
      this.el.moveHint.classList.remove('hidden');
      return;
    }

    this.el.moveHint.classList.add('hidden');
    this.el.actionDock.classList.remove('hidden');

    const isUnlockedDynamic = this.state.unlockedPlaceIds.includes(place.id);
    this.el.actionIcon.textContent = place.status === 'locked' && !isUnlockedDynamic ? '🔒' : place.icon;
    this.el.actionName.textContent = place.name;
    this.el.actionSub.textContent = `${place.subtitle || ''} · ${place.nameEn}`;

    this.el.actionButtons.innerHTML = '';

    if (place.status === 'open') {
      const passedLearning = this.state.completedLearningPlaces.includes(place.id);

      const enterBtn = document.createElement('button');
      enterBtn.type = 'button';
      enterBtn.className = 'btn btn-primary btn-wide';
      enterBtn.id = 'btn-enter-place';
      enterBtn.innerHTML = passedLearning
        ? `💬 들어가기 (대화/복습) <small>Enter · Dialogue &amp; Practice</small>`
        : `🚪 들어가기 <small>Enter · Word Mission → NPC Dialogue</small>`;
      enterBtn.addEventListener('click', () => {
        speech.sfxTap();
        this.enterOpenPlace(place);
      });
      this.el.actionButtons.appendChild(enterBtn);

      if (place.type === 'station' && place.stationId) {
        const trainBtn = document.createElement('button');
        trainBtn.type = 'button';
        trainBtn.className = 'btn btn-accent';
        trainBtn.id = 'btn-ride-train';
        trainBtn.innerHTML = `🚇 열차 타기 <small>Ride Train</small>`;
        trainBtn.addEventListener('click', () => {
          speech.sfxTap();
          this.subwayTravel.open(place.stationId);
        });
        this.el.actionButtons.appendChild(trainBtn);
      }
    } else if (isUnlockedDynamic) {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'btn btn-warn btn-wide';
      viewBtn.innerHTML = `✨ 열림! 살펴보기 <small>Unlocked · Preview Card</small>`;
      viewBtn.addEventListener('click', () => {
        speech.sfxTap();
        this.showComingSoonCard(place);
      });
      this.el.actionButtons.appendChild(viewBtn);
    } else {
      const rule = UNLOCK_RULES.find((r) => r.placeId === place.id);
      const req = rule ? rule.requiredStars : '?';
      const lockedBtn = document.createElement('button');
      lockedBtn.type = 'button';
      lockedBtn.className = 'btn btn-soft btn-wide';
      lockedBtn.innerHTML = `🔒 곧 열려요 (별 ${req}개 필요) <small>Coming soon · Needs ${req} ★</small>`;
      lockedBtn.addEventListener('click', () => {
        speech.sfxTap();
        this.showToast(`유·스퀘어나 지하철 미션에서 별 ${req}개를 모으면 '${place.name}'이(가) 열려요!`, 3200);
      });
      this.el.actionButtons.appendChild(lockedBtn);
    }
  }

  enterOpenPlace(place) {
    this.world?.setPaused(true);
    const passedLearning = this.state.completedLearningPlaces.includes(place.id);

    if (!passedLearning) {
      // Flow: Enter -> Learning Mission (Jamo Assembly + Pronunciation) -> NPC Dialogue
      this.learningMission.start(place, {
        onComplete: ({ placeId, learnedWordIds }) => {
          if (!this.state.completedLearningPlaces.includes(placeId)) {
            this.state.completedLearningPlaces.push(placeId);
          }
          for (const wid of learnedWordIds) {
            if (!this.state.learnedWords.includes(wid)) this.state.learnedWords.push(wid);
          }
          saveState(this.state);
          this.syncProgressUI();
          this.updateActionDock();
          this.dialogueMission.openForPlace(place, this.state);
        },
        onCancel: () => {
          this.world?.setPaused(false);
        }
      });
    } else {
      // Offer quick choice: go straight to NPC Dialogue or replay Word Mission
      this.showPlaceEntryChoice(place);
    }
  }

  showPlaceEntryChoice(place) {
    this.el.infoOverlay.classList.remove('hidden');
    this.el.infoOverlay.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="mission-card-top">
          <span class="badge badge-mint">${place.icon} ${place.name}</span>
          <button type="button" class="btn-icon-close" id="btn-info-close" aria-label="닫기">✕</button>
        </div>
        <h3 style="margin:0 0 6px;">무엇을 연습할까요?</h3>
        <p class="en-sub" style="margin-bottom:14px;">You already passed the core word mission here!</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button type="button" class="btn btn-primary btn-wide" id="btn-go-dialogue">💬 NPC 대화 미션 하기 <small>Start NPC Dialogue</small></button>
          <button type="button" class="btn btn-soft btn-wide" id="btn-redo-words">🧩 단어 조립 다시 연습하기 <small>Replay Word Assembly</small></button>
        </div>
      </div>
    `;
    const closeInfo = () => this.el.infoOverlay.classList.add('hidden');
    this.el.infoOverlay.querySelector('#btn-info-close').addEventListener('click', () => {
      closeInfo();
      this.world?.setPaused(false);
    });
    this.el.infoOverlay.querySelector('#btn-go-dialogue').addEventListener('click', () => {
      speech.sfxTap();
      closeInfo();
      this.dialogueMission.openForPlace(place, this.state);
    });
    this.el.infoOverlay.querySelector('#btn-redo-words').addEventListener('click', () => {
      speech.sfxTap();
      closeInfo();
      this.learningMission.start(place, {
        onComplete: ({ learnedWordIds }) => {
          for (const wid of learnedWordIds) {
            if (!this.state.learnedWords.includes(wid)) this.state.learnedWords.push(wid);
          }
          saveState(this.state);
          this.syncProgressUI();
          this.dialogueMission.openForPlace(place, this.state);
        },
        onCancel: () => this.world?.setPaused(false)
      });
    });
  }

  handleDialogueFinish({ placeId, scenarioId, stars }) {
    const prev = this.state.starsByScenario[scenarioId] || 0;
    this.state.starsByScenario[scenarioId] = Math.max(prev, stars);
    if (!this.state.completedScenarios.includes(scenarioId)) {
      this.state.completedScenarios.push(scenarioId);
    }

    const newlyUnlocked = evaluateUnlocks(this.state);
    saveState(this.state);
    this.syncProgressUI();
    this.updateActionDock();

    if (newlyUnlocked.length > 0) {
      this.pendingUnlockQueue.push(...newlyUnlocked);
    }
    return newlyUnlocked;
  }

  processPendingUnlocks() {
    if (this.pendingUnlockQueue.length === 0) return;
    const unlockedList = [...this.pendingUnlockQueue];
    this.pendingUnlockQueue = [];

    for (const rule of unlockedList) {
      this.world?.playUnlockAnimation(rule.placeId);
    }
    speech.sfxUnlock();
    this.syncProgressUI();

    const first = unlockedList[0];
    this.el.infoOverlay.classList.remove('hidden');
    this.el.infoOverlay.innerHTML = `
      <div class="modal-card result-card" role="dialog" aria-modal="true" aria-label="새 장소 해금 알림">
        <span class="badge badge-peach">🎉 UNLOCKED!</span>
        <h2 style="margin:10px 0 6px;">새 장소가 열렸어요!</h2>
        <p class="en-sub" style="margin-bottom:14px;">New place unlocked on the Gwangju map!</p>
        <div style="font-size:44px;margin:6px 0;">✨ ${this.gameData.placesById[first.placeId]?.icon || '🏠'} ✨</div>
        <p style="font-size:18px;font-weight:800;margin:6px 0;">${unlockedList.map((u) => `${u.labelKo} (${u.labelEn})`).join(', ')}</p>
        <p style="font-size:13.5px;color:#566b75;margin:0 0 16px;">울타리와 자물쇠가 사라지고 장소가 밝아졌어요!<br>이번 버전에서는 준비 중 카드로 미리 둘러볼 수 있어요.</p>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button type="button" class="btn btn-soft" id="btn-unlock-walk">🚶 구경하러 가기</button>
          <button type="button" class="btn btn-primary" id="btn-unlock-ok">확인 · Awesome!</button>
        </div>
      </div>
    `;

    this.el.infoOverlay.querySelector('#btn-unlock-ok').addEventListener('click', () => {
      this.el.infoOverlay.classList.add('hidden');
    });
    this.el.infoOverlay.querySelector('#btn-unlock-walk').addEventListener('click', () => {
      this.el.infoOverlay.classList.add('hidden');
      this.world?.walkToPlace(first.placeId);
    });
  }

  showComingSoonCard(place) {
    this.el.infoOverlay.classList.remove('hidden');
    this.el.infoOverlay.innerHTML = `
      <div class="modal-card result-card" role="dialog" aria-modal="true">
        <span class="badge badge-sky">준비 중 · Coming Soon</span>
        <div style="font-size:46px;margin:12px 0 6px;">${place.icon}</div>
        <h2 style="margin:0 0 4px;">${place.name}</h2>
        <p class="en-sub" style="margin-bottom:12px;">${place.nameEn}</p>
        <p style="font-size:14.5px;line-height:1.55;color:#3b4f58;margin:0 0 16px;">
          별을 모아 이 장소를 해금했어요! 🎉<br>
          <strong>${place.name}</strong>의 한국어 단어·대화 미션은 다음 업데이트에서 준비 중이에요.<br>
          <span class="en-sub">You unlocked this location! Lessons here are coming in the next update.</span>
        </p>
        <button type="button" class="btn btn-primary btn-wide" id="btn-soon-ok">월드로 돌아가기 · Back to World</button>
      </div>
    `;
    this.el.infoOverlay.querySelector('#btn-soon-ok').addEventListener('click', () => {
      this.el.infoOverlay.classList.add('hidden');
    });
  }

  showToast(message, durationMs = 3000) {
    this.el.toast.textContent = message;
    this.el.toast.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, durationMs);
  }
}

const app = new GwangjuExplorerApp();
app.init().catch((err) => {
  console.error('App initialization failed:', err);
  document.body.innerHTML = `<div style="padding:24px;font-family:sans-serif;"><h2>앱을 불러오지 못했어요</h2><p>${err.message}</p><p>로컬 HTTP 서버로 실행해 주세요 (예: python -m http.server).</p></div>`;
});
