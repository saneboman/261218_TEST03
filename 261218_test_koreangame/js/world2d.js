// 2D Schematic Map Fallback Mode (Full gameplay parity when WebGL is unavailable or disabled)
import { resolvePlacePosition, WORLD_CONFIG } from './config.js';

export class World2D {
  constructor(container, gameData, state, callbacks = {}) {
    this.container = container;
    this.gameData = gameData;
    this.state = state;
    this.callbacks = callbacks;

    this.canvas = null;
    this.ctx = null;
    this.avatarPos = { x: state.lastPosition.x, z: state.lastPosition.z };
    this.targetPos = null;
    this.keys = new Set();
    this.zoom = 1.0;
    this.paused = false;
    this.disposed = false;
    this.animId = null;
    this.lastTime = performance.now();
    this.lastNearbyId = null;
    this.unlockFlash = new Map();
    this.currentFps = 60;
    this.fpsFrames = 0;
    this.fpsLast = performance.now();
  }

  init() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'world-canvas world-2d-canvas';
    this.container.innerHTML = '';
    this.container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    this.handleResize();
    this.bindEvents();
    this.startLoop();
    this.checkNearbyPlace();
    return true;
  }

  handleResize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  worldToScreen(wx, wz) {
    const scale = Math.min(this.viewW / 108, this.viewH / 58) * this.zoom;
    const cx = this.viewW / 2;
    const cy = this.viewH / 2;
    return {
      sx: cx + (wx - this.avatarPos.x * 0.35) * scale,
      sy: cy + (wz - this.avatarPos.z * 0.35) * scale,
      scale
    };
  }

  screenToWorld(sx, sy) {
    const scale = Math.min(this.viewW / 108, this.viewH / 58) * this.zoom;
    const cx = this.viewW / 2;
    const cy = this.viewH / 2;
    return {
      x: (sx - cx) / scale + this.avatarPos.x * 0.35,
      z: (sy - cy) / scale + this.avatarPos.z * 0.35
    };
  }

  bindEvents() {
    this._onResize = () => this.handleResize();
    window.addEventListener('resize', this._onResize);

    this._onClick = (e) => {
      if (this.paused) return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Check place hit first
      for (const place of this.gameData.places) {
        const pos = resolvePlacePosition(place);
        const pt = this.worldToScreen(pos.x, pos.z);
        if (Math.hypot(sx - pt.sx, sy - pt.sy) < 34) {
          this.walkToPlace(place.id);
          return;
        }
      }

      const wPos = this.screenToWorld(sx, sy);
      this.setWalkTarget(wPos.x, wPos.z);
    };
    this.canvas.addEventListener('click', this._onClick);

    this._onWheel = (e) => {
      e.preventDefault();
      this.zoom = Math.max(0.75, Math.min(2.0, this.zoom - Math.sign(e.deltaY) * 0.1));
    };
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });

    this._onKeyDown = (e) => {
      if (this.paused) return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.targetPos = null;
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  setWalkTarget(x, z) {
    const b = WORLD_CONFIG.bounds;
    this.targetPos = {
      x: Math.max(b.minX, Math.min(b.maxX, x)),
      z: Math.max(b.minZ, Math.min(b.maxZ, z))
    };
  }

  walkToPlace(placeId) {
    const place = this.gameData.placesById[placeId];
    if (!place) return;
    const pos = resolvePlacePosition(place);
    this.setWalkTarget(pos.x, pos.z + 2.8);
  }

  teleportToPlace(placeId) {
    const place = this.gameData.placesById[placeId];
    if (!place) return;
    const pos = resolvePlacePosition(place);
    this.avatarPos = { x: pos.x, z: pos.z + 2.8 };
    this.targetPos = null;
    if (this.callbacks.onPositionChange) this.callbacks.onPositionChange({ ...this.avatarPos }, true);
    this.checkNearbyPlace();
  }

  focusOnPlaceNpc() {}
  resetCameraFocus() {}
  setNpcTalking() {}
  setLowSpec() {}
  setPaused(p) { this.paused = Boolean(p); if (this.paused) this.keys.clear(); }
  getAvatarPosition() { return { ...this.avatarPos }; }
  getFps() { return this.currentFps; }

  playUnlockAnimation(placeId) {
    this.unlockFlash.set(placeId, performance.now());
  }

  checkNearbyPlace() {
    let closest = null;
    let closestDist = Infinity;
    for (const place of this.gameData.places) {
      const pos = resolvePlacePosition(place);
      const d = Math.hypot(this.avatarPos.x - pos.x, this.avatarPos.z - pos.z);
      const radius = place.type === 'terminal' ? WORLD_CONFIG.enterRadius + 1.4 : WORLD_CONFIG.enterRadius;
      if (d <= radius && d < closestDist) {
        closest = place;
        closestDist = d;
      }
    }
    const id = closest ? closest.id : null;
    if (id !== this.lastNearbyId) {
      this.lastNearbyId = id;
      if (this.callbacks.onNearbyChange) this.callbacks.onNearbyChange(closest);
    }
  }

  startLoop() {
    const tick = (now) => {
      if (this.disposed) return;
      this.animId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      this.updateAvatar(dt);
      this.draw(now);

      this.fpsFrames += 1;
      if (now - this.fpsLast >= 1500) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLast));
        this.fpsFrames = 0;
        this.fpsLast = now;
        if (this.callbacks.onFpsUpdate) this.callbacks.onFpsUpdate(this.currentFps);
      }
    };
    this.animId = requestAnimationFrame(tick);
  }

  updateAvatar(dt) {
    if (this.paused) return;
    let mx = 0;
    let mz = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) mz -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) mz += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

    if (mx !== 0 || mz !== 0) {
      const len = Math.hypot(mx, mz);
      this.avatarPos.x = Math.max(WORLD_CONFIG.bounds.minX, Math.min(WORLD_CONFIG.bounds.maxX, this.avatarPos.x + (mx / len) * WORLD_CONFIG.avatarSpeed * dt));
      this.avatarPos.z = Math.max(WORLD_CONFIG.bounds.minZ, Math.min(WORLD_CONFIG.bounds.maxZ, this.avatarPos.z + (mz / len) * WORLD_CONFIG.avatarSpeed * dt));
      if (this.callbacks.onPositionChange) this.callbacks.onPositionChange({ ...this.avatarPos }, false);
    } else if (this.targetPos) {
      const dx = this.targetPos.x - this.avatarPos.x;
      const dz = this.targetPos.z - this.avatarPos.z;
      const dist = Math.hypot(dx, dz);
      const step = WORLD_CONFIG.avatarSpeed * dt;
      if (dist <= step + 0.15) {
        this.avatarPos = { ...this.targetPos };
        this.targetPos = null;
        if (this.callbacks.onPositionChange) this.callbacks.onPositionChange({ ...this.avatarPos }, true);
      } else {
        this.avatarPos.x += (dx / dist) * step;
        this.avatarPos.z += (dz / dist) * step;
        if (this.callbacks.onPositionChange) this.callbacks.onPositionChange({ ...this.avatarPos }, false);
      }
    }
    this.checkNearbyPlace();
  }

  draw(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    // Soft pastel map backdrop
    ctx.fillStyle = '#E8F7E6';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle map grid
    ctx.strokeStyle = 'rgba(130, 175, 145, 0.16)';
    ctx.lineWidth = 1;
    for (let gx = -60; gx <= 60; gx += 15) {
      const a = this.worldToScreen(gx, -30);
      const b = this.worldToScreen(gx, 30);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }

    // Metro Line 1 thick band
    const stations = [...this.gameData.stations].sort((a, b) => a.order - b.order);
    ctx.strokeStyle = this.gameData.line.color || '#2BB5A0';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    stations.forEach((st, idx) => {
      const pos = resolvePlacePosition(st);
      const pt = this.worldToScreen(pos.x, pos.z);
      if (idx === 0) ctx.moveTo(pt.sx, pt.sy);
      else ctx.lineTo(pt.sx, pt.sy);
    });
    ctx.stroke();

    // Places
    for (const place of this.gameData.places) {
      const pos = resolvePlacePosition(place);
      const pt = this.worldToScreen(pos.x, pos.z);
      const isUnlockedDynamic = this.state.unlockedPlaceIds.includes(place.id);
      const isOpen = place.status === 'open' || isUnlockedDynamic;

      // Unlock flash ring
      if (this.unlockFlash.has(place.id)) {
        const age = (now - this.unlockFlash.get(place.id)) / 1000;
        if (age < 1.5) {
          ctx.strokeStyle = `rgba(255, 196, 61, ${1 - age / 1.5})`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 22 + age * 28, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      const r = place.type === 'terminal' ? 24 : 18;
      ctx.fillStyle = isOpen ? (place.color || '#7FD6C2') : '#CFD6DC';
      ctx.strokeStyle = isOpen ? (place.accentColor || '#2BB5A0') : '#9BA6AE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isOpen ? place.icon : '🔒', pt.sx, pt.sy + 1);

      // Label pill
      ctx.font = 'bold 12px "Pretendard", "Noto Sans KR", sans-serif';
      const label = isOpen ? place.name : `${place.name} (곧 열려요)`;
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = isOpen ? 'rgba(255,255,255,0.92)' : 'rgba(240,243,245,0.88)';
      ctx.beginPath();
      ctx.roundRect(pt.sx - tw / 2, pt.sy - r - 24, tw, 20, 8);
      ctx.fill();
      ctx.fillStyle = isOpen ? '#1E2D34' : '#6A7780';
      ctx.fillText(label, pt.sx, pt.sy - r - 14);
    }

    // Target walk marker
    if (this.targetPos) {
      const tpt = this.worldToScreen(this.targetPos.x, this.targetPos.z);
      ctx.strokeStyle = '#FF8559';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tpt.sx, tpt.sy, 8 + Math.sin(now * 0.01) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Avatar pin
    const apt = this.worldToScreen(this.avatarPos.x, this.avatarPos.z);
    ctx.fillStyle = '#4B8BF5';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(apt.sx, apt.sy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  dispose() {
    this.disposed = true;
    if (this.animId) cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this.canvas) {
      this.canvas.removeEventListener('click', this._onClick);
      this.canvas.removeEventListener('wheel', this._onWheel);
    }
  }
}
