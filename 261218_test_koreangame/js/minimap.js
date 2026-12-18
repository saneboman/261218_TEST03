// Corner 2D Schematic Minimap with tap-to-walk and directional guide arrow
import { resolvePlacePosition, WORLD_CONFIG } from './config.js';
import { isPlaceCompleted } from './storage.js';

export class Minimap {
  constructor(canvas, gameData, state, { onSelectPlace }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameData = gameData;
    this.state = state;
    this.onSelectPlace = onSelectPlace;
    this.avatarPos = { ...state.lastPosition };
    this.hitTargets = [];

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
      for (const hit of this.hitTargets) {
        if (Math.hypot(x - hit.x, y - hit.y) <= hit.r + 12) {
          if (this.onSelectPlace) this.onSelectPlace(hit.placeId);
          return;
        }
      }
    });
  }

  updateAvatar(pos) {
    this.avatarPos = pos;
    this.render();
  }

  mapToCanvas(wx, wz) {
    const b = WORLD_CONFIG.bounds;
    const pad = 18;
    const w = this.canvas.width - pad * 2;
    const h = this.canvas.height - pad * 2;
    const nx = (wx - b.minX) / (b.maxX - b.minX);
    const nz = (wz - b.minZ) / (b.maxZ - b.minZ);
    return {
      x: pad + nx * w,
      y: pad + nz * h
    };
  }

  findGuideTarget() {
    // Prefer nearest open place not yet completed, else nearest open place
    const openPlaces = this.gameData.places.filter((p) => p.status === 'open');
    const unfinished = openPlaces.filter((p) => !isPlaceCompleted(this.state, p));
    const pool = unfinished.length > 0 ? unfinished : openPlaces;

    let best = null;
    let bestDist = Infinity;
    for (const p of pool) {
      const pos = resolvePlacePosition(p);
      const d = Math.hypot(pos.x - this.avatarPos.x, pos.z - this.avatarPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = { place: p, pos, dist: d };
      }
    }
    return best;
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = '#F2FBF2';
    ctx.fillRect(0, 0, w, h);

    // Metro Line 1
    const stations = [...this.gameData.stations].sort((a, b) => a.order - b.order);
    ctx.strokeStyle = this.gameData.line.color || '#2BB5A0';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    stations.forEach((st, i) => {
      const pos = resolvePlacePosition(st);
      const pt = this.mapToCanvas(pos.x, pos.z);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Places
    this.hitTargets = [];
    for (const place of this.gameData.places) {
      const pos = resolvePlacePosition(place);
      const pt = this.mapToCanvas(pos.x, pos.z);
      const isUnlocked = this.state.unlockedPlaceIds.includes(place.id);
      const isOpen = place.status === 'open' || isUnlocked;
      const done = place.status === 'open' && isPlaceCompleted(this.state, place);

      const r = place.type === 'terminal' ? 9 : (isOpen ? 7 : 5);
      ctx.fillStyle = !isOpen ? '#BFC9CF' : (done ? '#FFD166' : (place.accentColor || '#35B39A'));
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (isOpen) {
        ctx.fillStyle = '#253238';
        ctx.font = 'bold 9.5px "Pretendard", "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        const short = place.name.replace('역', '').replace('시장', '').replace('전당', '전당');
        // Stagger close eastern station labels above/below so they never overlap
        const below = place.id === 'station-geumnam4' || place.id === 'station-culture';
        const labelY = below ? pt.y + r + 11 : pt.y - r - 4;
        ctx.fillText(short, pt.x, labelY);
      }

      this.hitTargets.push({ placeId: place.id, x: pt.x, y: pt.y, r });
    }

    // Avatar dot + directional arrow toward target open place
    const av = this.mapToCanvas(this.avatarPos.x, this.avatarPos.z);
    const guide = this.findGuideTarget();
    if (guide && guide.dist > 4.5) {
      const gt = this.mapToCanvas(guide.pos.x, guide.pos.z);
      const angle = Math.atan2(gt.y - av.y, gt.x - av.x);
      ctx.save();
      ctx.translate(av.x, av.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#FF7B54';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(7, -5);
      ctx.lineTo(7, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#3B82F6';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(av.x, av.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
