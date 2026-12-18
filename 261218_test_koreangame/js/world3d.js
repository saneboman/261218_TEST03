// Three.js Pastel Low-Poly 3D World for Gwangju Korean Explorer
import * as THREE from '../vendor/three.module.min.js';
import { resolvePlacePosition, WORLD_CONFIG } from './config.js';

function createTextSprite(primaryText, subText = '', { bg = 'rgba(255,255,255,0.94)', border = '#4FA99B', textColor = '#253238', subColor = '#5F737D', locked = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = subText ? 150 : 112;
  const ctx = canvas.getContext('2d');

  // Rounded pill background
  const pad = 12;
  const r = 30;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;

  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  ctx.lineTo(pad + w, pad + h - r);
  ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
  ctx.lineTo(pad + r, pad + h);
  ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = locked ? '#606B72' : textColor;
  ctx.font = 'bold 42px "Pretendard", "Noto Sans KR", "Malgun Gothic", sans-serif';
  ctx.fillText(primaryText, canvas.width / 2, subText ? canvas.height * 0.39 : canvas.height * 0.52);

  if (subText) {
    ctx.fillStyle = subColor;
    ctx.font = '600 26px "Pretendard", "Noto Sans KR", "Malgun Gothic", sans-serif';
    ctx.fillText(subText, canvas.width / 2, canvas.height * 0.72);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(5.6, subText ? 1.65 : 1.24, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function createCuteCharacter({ shirtColor = '#66B8FF', skinColor = '#FFE1C6', hairColor = '#4A3B32', prop = 'backpack', scale = 1.0 } = {}) {
  const group = new THREE.Group();
  const matShirt = new THREE.MeshLambertMaterial({ color: shirtColor });
  const matSkin = new THREE.MeshLambertMaterial({ color: skinColor });
  const matHair = new THREE.MeshLambertMaterial({ color: hairColor });
  const matPants = new THREE.MeshLambertMaterial({ color: '#586A7D' });
  const matEye = new THREE.MeshBasicMaterial({ color: '#222831' });
  const matBlush = new THREE.MeshBasicMaterial({ color: '#FF9EAA' });

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.48, 8);
  const leftLeg = new THREE.Mesh(legGeo, matPants);
  leftLeg.position.set(-0.18, 0.24, 0);
  const rightLeg = new THREE.Mesh(legGeo, matPants);
  rightLeg.position.set(0.18, 0.24, 0);
  group.add(leftLeg, rightLeg);

  // Round Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.72, 12), matShirt);
  torso.position.y = 0.76;
  torso.castShadow = true;
  group.add(torso);

  // Big cute head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), matSkin);
  head.position.y = 1.48;
  head.castShadow = true;
  group.add(head);

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.475, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    matHair
  );
  hair.position.y = 1.52;
  group.add(hair);

  // Simple eyes & blush on +Z face
  const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, matEye);
  eyeL.position.set(-0.15, 1.47, 0.42);
  const eyeR = new THREE.Mesh(eyeGeo, matEye);
  eyeR.position.set(0.15, 1.47, 0.42);
  const blushGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const blushL = new THREE.Mesh(blushGeo, matBlush);
  blushL.scale.set(1.2, 0.6, 0.5);
  blushL.position.set(-0.24, 1.38, 0.39);
  const blushR = blushL.clone();
  blushR.position.x = 0.24;
  group.add(eyeL, eyeR, blushL, blushR);

  // Role-specific simple props
  if (prop === 'backpack') {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.52, 0.26),
      new THREE.MeshLambertMaterial({ color: '#FFCB6B' })
    );
    pack.position.set(0, 0.8, -0.4);
    group.add(pack);
  } else if (prop === 'cap-orange' || prop === 'cap-teal') {
    const capColor = prop === 'cap-orange' ? '#FF7B54' : '#1E9E8C';
    const capMat = new THREE.MeshLambertMaterial({ color: capColor });
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.18, 12), capMat);
    capTop.position.set(0, 1.92, 0);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.32), capMat);
    capBrim.position.set(0, 1.84, 0.34);
    // Vest badge
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: '#FFF6CC' })
    );
    badge.position.set(0.16, 0.88, 0.39);
    group.add(capTop, capBrim, badge);
  } else if (prop === 'bag-yellow') {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.36, 0.16),
      new THREE.MeshLambertMaterial({ color: '#FF9E7D' })
    );
    bag.position.set(0.45, 0.62, 0.05);
    group.add(bag);
  }

  group.scale.setScalar(scale);
  group.userData = { leftLeg, rightLeg, head, torso };
  return group;
}

function createCuteBus(bodyColor = '#7BCBFF', stripeColor = '#FFF3B0') {
  const bus = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.15, 1.15),
    new THREE.MeshLambertMaterial({ color: bodyColor })
  );
  body.position.y = 0.78;
  body.castShadow = true;
  bus.add(body);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.54, 0.22, 1.17),
    new THREE.MeshLambertMaterial({ color: stripeColor })
  );
  stripe.position.y = 0.56;
  bus.add(stripe);

  const winMat = new THREE.MeshLambertMaterial({ color: '#DDF4FF' });
  const winFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.92), winMat);
  winFront.position.set(1.25, 0.96, 0);
  const winSide = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 1.18), winMat);
  winSide.position.set(0, 0.98, 0);
  bus.add(winFront, winSide);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.22, 10);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelMat = new THREE.MeshLambertMaterial({ color: '#3E4A52' });
  [
    [-0.75, 0.24, 0.54],
    [0.75, 0.24, 0.54],
    [-0.75, 0.24, -0.54],
    [0.75, 0.24, -0.54]
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    bus.add(w);
  });

  return bus;
}

function createPastelTree(x, z, scale = 1.0) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 1.1, 7),
    new THREE.MeshLambertMaterial({ color: '#C9A482' })
  );
  trunk.position.y = 0.55;
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 10, 8),
    new THREE.MeshLambertMaterial({ color: '#A8E0B9' })
  );
  crown.position.y = 1.5;
  crown.castShadow = true;
  tree.add(trunk, crown);
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  return tree;
}

export class World3D {
  constructor(container, gameData, state, callbacks = {}) {
    this.container = container;
    this.gameData = gameData;
    this.state = state;
    this.callbacks = callbacks;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.dirLight = null;
    this.groundMesh = null;

    this.avatar = null;
    this.avatarPos = new THREE.Vector3(state.lastPosition.x, 0, state.lastPosition.z);
    this.targetPos = null;
    this.tapMarker = null;
    this.walkTime = 0;

    this.zoom = WORLD_CONFIG.camera.defaultZoom;
    this.dialogueFocusTarget = null;
    this.talkingNpcId = null;

    this.placeNodes = new Map(); // placeId -> { group, place, pos, npc, fenceGroup, lockSprite, buildingMeshes, labelSprite, padRing }
    this.clickableMeshes = [];
    this.particles = [];
    this.keys = new Set();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pinchStartDist = null;
    this.pinchStartZoom = 1;
    this.pointerDownPos = null;

    this.animId = null;
    this.lastFrameTime = performance.now();
    this.fpsFrames = 0;
    this.fpsLastSample = performance.now();
    this.currentFps = 60;
    this.lowSpec = Boolean(state.settings.lowSpec);
    this.paused = false;
    this.disposed = false;
    this.lastNearbyId = null;
  }

  init() {
    // Check WebGL capability safely — throws or returns false if unavailable
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
    if (!gl) {
      throw new Error('WebGL not supported');
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#DFF2FF');
    this.scene.fog = new THREE.Fog('#DFF2FF', 48, 128);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 220);

    this.renderer = new THREE.WebGLRenderer({ antialias: !this.lowSpec, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lowSpec ? 1 : WORLD_CONFIG.performance.maxDpr));
    this.renderer.shadowMap.enabled = !this.lowSpec;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.domElement.className = 'world-canvas';

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Handle WebGL context loss -> trigger fallback
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.callbacks.onWebGLFailure) this.callbacks.onWebGLFailure('WebGL context lost');
    });

    // Low light count for smooth mobile performance (bright cheerful pastel lighting)
    const hemi = new THREE.HemisphereLight('#FFFFFF', '#E2F6E4', 1.65);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight('#FFFBF0', 1.25);
    this.dirLight.position.set(24, 38, 22);
    this.dirLight.castShadow = !this.lowSpec;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -65;
    this.dirLight.shadow.camera.right = 65;
    this.dirLight.shadow.camera.top = 45;
    this.dirLight.shadow.camera.bottom = -45;
    this.scene.add(this.dirLight);

    this.buildTerrain();
    this.buildMetroLine1();
    this.buildPlaces();
    this.buildMinimalDecor();
    this.buildAvatar();
    this.buildTapMarker();

    this.updateCamera(1.0);
    this.bindEvents();
    this.startLoop();
    return true;
  }

  buildTerrain() {
    const geo = new THREE.PlaneGeometry(WORLD_CONFIG.groundWidth, WORLD_CONFIG.groundDepth);
    const mat = new THREE.MeshLambertMaterial({ color: '#E8F7E6' });
    this.groundMesh = new THREE.Mesh(geo, mat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.receiveShadow = true;
    this.groundMesh.userData = { isGround: true };
    this.scene.add(this.groundMesh);

    // Subtle soft grid plaza patch near U-Square (no line connecting U-Square to subway!)
    const usqPos = resolvePlacePosition(this.gameData.placesById['usquare']);
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(5.8, 24),
      new THREE.MeshLambertMaterial({ color: '#FFF2E2' })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(usqPos.x, 0.02, usqPos.z);
    plaza.receiveShadow = true;
    this.scene.add(plaza);
  }

  buildMetroLine1() {
    const stations = [...this.gameData.stations].sort((a, b) => a.order - b.order);
    const points = stations.map((st) => {
      const p = resolvePlacePosition(st);
      return new THREE.Vector3(p.x, 0.06, p.z);
    });

    const lineColor = this.gameData.line.color || '#2BB5A0';
    const trackMat = new THREE.MeshLambertMaterial({ color: lineColor });
    const railInnerMat = new THREE.MeshLambertMaterial({ color: '#A5ECE0' });

    // Thick flat ribbon segments connecting stations in verified Line 1 order
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dist = a.distanceTo(b);
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const angle = Math.atan2(b.x - a.x, b.z - a.z);

      const band = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, dist), trackMat);
      band.position.copy(mid);
      band.rotation.y = angle;
      this.scene.add(band);

      const centerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, dist), railInnerMat);
      centerStripe.position.copy(mid);
      centerStripe.rotation.y = angle;
      this.scene.add(centerStripe);
    }

    // Station dots on track
    const dotGeo = new THREE.CylinderGeometry(1.5, 1.5, 0.12, 16);
    const dotOuterMat = new THREE.MeshLambertMaterial({ color: lineColor });
    const dotInnerGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.15, 16);
    const dotInnerMat = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });

    for (const pt of points) {
      const outer = new THREE.Mesh(dotGeo, dotOuterMat);
      outer.position.set(pt.x, 0.06, pt.z);
      const inner = new THREE.Mesh(dotInnerGeo, dotInnerMat);
      inner.position.set(pt.x, 0.07, pt.z);
      this.scene.add(outer, inner);
    }
  }

  buildPlaces() {
    for (const place of this.gameData.places) {
      const pos = resolvePlacePosition(place);
      const isUnlockedDynamic = this.state.unlockedPlaceIds.includes(place.id);
      const isOpen = place.status === 'open' || isUnlockedDynamic;

      const group = new THREE.Group();
      group.position.set(pos.x, 0, pos.z);
      const buildingMeshes = [];

      if (place.type === 'terminal') {
        this.buildUSquareMesh(group, place, buildingMeshes);
      } else if (place.type === 'station') {
        this.buildStationMesh(group, place, buildingMeshes);
      } else {
        this.buildLockedPlaceMesh(group, place, isOpen, buildingMeshes);
      }

      // Entry zone ring for open places
      let padRing = null;
      if (place.status === 'open') {
        const ringGeo = new THREE.RingGeometry(2.5, 2.95, 24);
        const ringMat = new THREE.MeshBasicMaterial({
          color: place.accentColor || '#4ECDC4',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65
        });
        padRing = new THREE.Mesh(ringGeo, ringMat);
        padRing.rotation.x = -Math.PI / 2;
        padRing.position.set(0, 0.05, 2.6);
        group.add(padRing);
      }

      // Cute NPC for open places
      let npc = null;
      if (place.status === 'open' && place.npc) {
        npc = createCuteCharacter({
          shirtColor: place.npc.shirtColor || '#FF9A76',
          prop: place.npc.prop || 'cap-teal',
          scale: 0.92
        });
        npc.position.set(1.8, 0, 2.35);
        npc.rotation.y = -0.3;
        group.add(npc);
      }

      // Locked fence & padlock signpost
      let fenceGroup = null;
      let lockSprite = null;
      if (place.status === 'locked' && !isUnlockedDynamic) {
        const lockedVisuals = this.buildFenceAndLock();
        fenceGroup = lockedVisuals.fenceGroup;
        lockSprite = lockedVisuals.lockSprite;
        group.add(fenceGroup);
        group.add(lockSprite);
      }

      // Nameplate sprite
      const labelSprite = this.createPlaceLabel(place, isOpen, isUnlockedDynamic);
      labelSprite.position.set(0, place.type === 'terminal' ? 5.2 : 3.9, 0);
      group.add(labelSprite);

      // Clickable hitbox for tap-to-move to place
      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(place.type === 'terminal' ? 7.2 : 4.6, 4.2, place.type === 'terminal' ? 5.6 : 4.2),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = 2.0;
      hitBox.userData = { placeId: place.id };
      group.add(hitBox);
      this.clickableMeshes.push(hitBox);

      this.scene.add(group);
      this.placeNodes.set(place.id, {
        group,
        place,
        pos,
        npc,
        fenceGroup,
        lockSprite,
        buildingMeshes,
        labelSprite,
        padRing,
        isOpen
      });
    }
  }

  createPlaceLabel(place, isOpen, isUnlockedDynamic) {
    if (!isOpen) {
      return createTextSprite(`🔒 ${place.name}`, '곧 열려요 / Coming soon', {
        bg: 'rgba(241, 244, 246, 0.92)',
        border: '#B5C0C7',
        textColor: '#5B6770',
        subColor: '#7B8891',
        locked: true
      });
    }
    if (isUnlockedDynamic) {
      return createTextSprite(`${place.icon} ${place.name}`, '준비 중 / Coming Soon', {
        bg: 'rgba(255, 250, 232, 0.96)',
        border: place.accentColor || '#F4B942',
        textColor: '#2B3A42',
        subColor: '#9C6F19'
      });
    }
    return createTextSprite(`${place.icon} ${place.name}`, place.subtitle || '', {
      bg: 'rgba(255, 255, 255, 0.95)',
      border: place.accentColor || '#35B39A',
      textColor: '#1E2D34',
      subColor: '#556B75'
    });
  }

  buildUSquareMesh(group, place, buildingMeshes) {
    // Main terminal hall (pastel apricot & cream)
    const mainMat = new THREE.MeshLambertMaterial({ color: place.color || '#FFAE8F' });
    const roofMat = new THREE.MeshLambertMaterial({ color: '#FFF3D6' });
    const glassMat = new THREE.MeshLambertMaterial({ color: '#CBEFFF' });

    const body = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 3.4), mainMat);
    body.position.set(0, 1.3, -0.6);
    body.castShadow = true;
    group.add(body);
    buildingMeshes.push(body);

    // Curved canopy roof
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.45, 4.1), roofMat);
    canopy.position.set(0, 2.75, -0.4);
    canopy.castShadow = true;
    group.add(canopy);

    // Glass front entrance
    const glass = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.65, 0.2), glassMat);
    glass.position.set(0, 0.95, 1.12);
    group.add(glass);

    // Iconic orange sign arch
    const signBar = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.55, 0.35),
      new THREE.MeshLambertMaterial({ color: '#FF8559' })
    );
    signBar.position.set(0, 3.22, 1.2);
    group.add(signBar);

    // 3 cute low-poly buses parked at U-Square bays
    const bus1 = createCuteBus('#82CEFF', '#FFF3B0');
    bus1.position.set(-4.3, 0, 1.4);
    bus1.rotation.y = 0.22;

    const bus2 = createCuteBus('#FFB4A2', '#FFFFFF');
    bus2.position.set(-4.6, 0, -1.2);
    bus2.rotation.y = -0.1;

    const bus3 = createCuteBus('#A7E8BD', '#FFF6CC');
    bus3.position.set(4.5, 0, -0.4);
    bus3.rotation.y = Math.PI - 0.18;

    group.add(bus1, bus2, bus3);
  }

  buildStationMesh(group, place, buildingMeshes) {
    const wallMat = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });
    const roofMat = new THREE.MeshLambertMaterial({ color: place.color || '#7FD6C2' });
    const doorMat = new THREE.MeshLambertMaterial({ color: '#BFEAFF' });

    // Cute compact station pavilion offset slightly north of track dot
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.75, 2.2), wallMat);
    base.position.set(0, 0.88, -0.5);
    base.castShadow = true;
    group.add(base);
    buildingMeshes.push(base);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.48, 2.65), roofMat);
    roof.position.set(0, 1.92, -0.5);
    roof.castShadow = true;
    group.add(roof);
    buildingMeshes.push(roof);

    const entrance = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.16), doorMat);
    entrance.position.set(0, 0.6, 0.62);
    group.add(entrance);

    // Small teal subway totem pole
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8),
      new THREE.MeshLambertMaterial({ color: '#2BB5A0' })
    );
    pole.position.set(-1.9, 1.1, 0.7);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshLambertMaterial({ color: '#2BB5A0' })
    );
    orb.position.set(-1.9, 2.25, 0.7);
    group.add(pole, orb);
  }

  buildLockedPlaceMesh(group, place, isOpen, buildingMeshes) {
    const bodyColor = isOpen ? (place.color || '#FFE5A3') : '#CFD6DC';
    const roofColor = isOpen ? (place.accentColor || '#F4B942') : '#AAB4BC';

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.85, 2.4),
      new THREE.MeshLambertMaterial({ color: bodyColor })
    );
    body.position.set(0, 0.92, 0);
    body.userData.targetColor = place.color || '#FFE5A3';
    body.castShadow = true;
    group.add(body);
    buildingMeshes.push(body);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.35, 1.15, 4),
      new THREE.MeshLambertMaterial({ color: roofColor })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 2.4, 0);
    roof.userData.targetColor = place.accentColor || '#F4B942';
    roof.castShadow = true;
    group.add(roof);
    buildingMeshes.push(roof);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 1.1, 0.15),
      new THREE.MeshLambertMaterial({ color: isOpen ? '#FFF7E8' : '#9AA4AC' })
    );
    door.position.set(0, 0.56, 1.22);
    door.userData.targetColor = '#FFF7E8';
    group.add(door);
    buildingMeshes.push(door);
  }

  buildFenceAndLock() {
    const fenceGroup = new THREE.Group();
    const fenceMat = new THREE.MeshLambertMaterial({ color: '#9DA8B0' });
    const postGeo = new THREE.BoxGeometry(0.18, 0.95, 0.18);
    const railGeoH = new THREE.BoxGeometry(4.8, 0.14, 0.1);
    const railGeoV = new THREE.BoxGeometry(0.1, 0.14, 3.8);

    const posts = [
      [-2.4, 1.9], [0, 1.9], [2.4, 1.9],
      [-2.4, -1.9], [0, -1.9], [2.4, -1.9],
      [-2.4, 0], [2.4, 0]
    ];
    for (const [px, pz] of posts) {
      const post = new THREE.Mesh(postGeo, fenceMat);
      post.position.set(px, 0.48, pz);
      fenceGroup.add(post);
    }

    const rFront = new THREE.Mesh(railGeoH, fenceMat);
    rFront.position.set(0, 0.65, 1.9);
    const rBack = rFront.clone();
    rBack.position.z = -1.9;
    const rLeft = new THREE.Mesh(railGeoV, fenceMat);
    rLeft.position.set(-2.4, 0.65, 0);
    const rRight = rLeft.clone();
    rRight.position.x = 2.4;
    fenceGroup.add(rFront, rBack, rLeft, rRight);

    const lockCanvas = document.createElement('canvas');
    lockCanvas.width = 160;
    lockCanvas.height = 160;
    const lctx = lockCanvas.getContext('2d');
    lctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    lctx.strokeStyle = '#9AA5AE';
    lctx.lineWidth = 10;
    lctx.beginPath();
    lctx.arc(80, 80, 68, 0, Math.PI * 2);
    lctx.fill();
    lctx.stroke();
    lctx.font = '78px sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText('🔒', 80, 84);
    const lockTex = new THREE.CanvasTexture(lockCanvas);
    const lockSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: lockTex, transparent: true, depthTest: false }));
    lockSprite.scale.set(1.35, 1.35, 1);
    lockSprite.renderOrder = 22;
    lockSprite.position.set(0, 1.85, 2.25);

    return { fenceGroup, lockSprite };
  }

  buildMinimalDecor() {
    // Minimal pastel trees scattered away from stations & U-Square
    const treeCoords = [
      [-52, -4, 1.1], [-46, 17, 0.95], [-33, -1, 1.05], [-19, -12, 1.1],
      [-4, 12, 0.95], [4, -17, 1.05], [20, 4, 0.9], [33, -12, 1.15],
      [48, -6, 1.0], [22, 16, 0.95], [-2, -2, 0.85], [-60, 4, 1.0]
    ];
    for (const [x, z, s] of treeCoords) {
      this.scene.add(createPastelTree(x, z, s));
    }

    // Gentle pastel pond/river strip far south for visual warmth
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 5.5),
      new THREE.MeshLambertMaterial({ color: '#CBEBFF' })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 0.015, 23.5);
    this.scene.add(river);
  }

  buildAvatar() {
    this.avatar = createCuteCharacter({
      shirtColor: '#6BA8FF',
      prop: 'backpack',
      scale: 0.98
    });
    this.avatar.position.copy(this.avatarPos);
    this.scene.add(this.avatar);
  }

  buildTapMarker() {
    const geo = new THREE.RingGeometry(0.42, 0.68, 20);
    const mat = new THREE.MeshBasicMaterial({
      color: '#FF8559',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });
    this.tapMarker = new THREE.Mesh(geo, mat);
    this.tapMarker.rotation.x = -Math.PI / 2;
    this.tapMarker.position.y = 0.08;
    this.tapMarker.visible = false;
    this.scene.add(this.tapMarker);
  }

  bindEvents() {
    const dom = this.renderer.domElement;

    this._onResize = () => this.handleResize();
    window.addEventListener('resize', this._onResize);

    // Wheel zoom only (camera rotation is intentionally locked)
    this._onWheel = (e) => {
      if (this.paused || this.dialogueFocusTarget) return;
      e.preventDefault();
      this.zoom = THREE.MathUtils.clamp(
        this.zoom + Math.sign(e.deltaY) * 0.09,
        WORLD_CONFIG.camera.minZoom,
        WORLD_CONFIG.camera.maxZoom
      );
    };
    dom.addEventListener('wheel', this._onWheel, { passive: false });

    // Pointer click / tap to move
    this._onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    this._onPointerUp = (e) => {
      if (this.paused || this.dialogueFocusTarget || !this.pointerDownPos) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      this.pointerDownPos = null;
      if (Math.hypot(dx, dy) > 14) return; // Ignore drag/pinch
      this.handleTap(e.clientX, e.clientY);
    };
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);

    // Touch pinch zoom
    this._onTouchStart = (e) => {
      if (e.touches.length === 2) {
        this.pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        this.pinchStartZoom = this.zoom;
        this.pointerDownPos = null;
      }
    };
    this._onTouchMove = (e) => {
      if (e.touches.length === 2 && this.pinchStartDist) {
        e.preventDefault();
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const ratio = this.pinchStartDist / Math.max(10, dist);
        this.zoom = THREE.MathUtils.clamp(
          this.pinchStartZoom * ratio,
          WORLD_CONFIG.camera.minZoom,
          WORLD_CONFIG.camera.maxZoom
        );
      }
    };
    this._onTouchEnd = () => {
      this.pinchStartDist = null;
    };
    dom.addEventListener('touchstart', this._onTouchStart, { passive: true });
    dom.addEventListener('touchmove', this._onTouchMove, { passive: false });
    dom.addEventListener('touchend', this._onTouchEnd, { passive: true });

    // Optional WASD / Arrow movement on PC
    this._onKeyDown = (e) => {
      if (this.paused || this.dialogueFocusTarget) return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.targetPos = null;
        this.tapMarker.visible = false;
      }
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  handleTap(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // Check if user tapped a place first
    const placeHits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    if (placeHits.length > 0) {
      const placeId = placeHits[0].object.userData.placeId;
      this.walkToPlace(placeId);
      return;
    }

    // Otherwise raycast ground
    const groundHits = this.raycaster.intersectObject(this.groundMesh, false);
    if (groundHits.length > 0) {
      const pt = groundHits[0].point;
      this.setWalkTarget(pt.x, pt.z);
    }
  }

  setWalkTarget(x, z) {
    const b = WORLD_CONFIG.bounds;
    const clampedX = THREE.MathUtils.clamp(x, b.minX, b.maxX);
    const clampedZ = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
    this.targetPos = new THREE.Vector3(clampedX, 0, clampedZ);
    this.tapMarker.position.set(clampedX, 0.09, clampedZ);
    this.tapMarker.visible = true;
    this.tapMarker.scale.setScalar(1.0);
  }

  walkToPlace(placeId) {
    const node = this.placeNodes.get(placeId);
    if (!node) return;
    // Walk right up to the front entry pad of the place
    this.setWalkTarget(node.pos.x, node.pos.z + 3.1);
  }

  teleportToPlace(placeId) {
    const node = this.placeNodes.get(placeId);
    if (!node) return;
    this.avatarPos.set(node.pos.x, 0, node.pos.z + 3.2);
    this.avatar.position.copy(this.avatarPos);
    this.targetPos = null;
    this.tapMarker.visible = false;
    this.updateCamera(1.0);
    if (this.callbacks.onPositionChange) {
      this.callbacks.onPositionChange({ x: this.avatarPos.x, z: this.avatarPos.z }, true);
    }
    this.checkNearbyPlace();
  }

  focusOnPlaceNpc(placeId) {
    const node = this.placeNodes.get(placeId);
    if (!node) return;
    const npcWorld = new THREE.Vector3(node.pos.x + 1.8, 1.3, node.pos.z + 2.35);
    this.dialogueFocusTarget = {
      lookAt: npcWorld,
      camPos: new THREE.Vector3(npcWorld.x - 1.4, 3.6, npcWorld.z + 5.8)
    };
    this.targetPos = null;
    this.tapMarker.visible = false;
  }

  resetCameraFocus() {
    this.dialogueFocusTarget = null;
    this.talkingNpcId = null;
  }

  setNpcTalking(placeId, talking) {
    this.talkingNpcId = talking ? placeId : null;
  }

  playUnlockAnimation(placeId) {
    const node = this.placeNodes.get(placeId);
    if (!node) return;
    node.isOpen = true;

    // Brighten building colors
    for (const mesh of node.buildingMeshes) {
      if (mesh.userData.targetColor) {
        mesh.material.color.set(mesh.userData.targetColor);
      }
    }

    // Update nameplate to unlocked "준비 중 / Coming Soon"
    if (node.labelSprite) {
      node.group.remove(node.labelSprite);
      node.labelSprite = this.createPlaceLabel(node.place, true, true);
      node.labelSprite.position.set(0, 3.9, 0);
      node.group.add(node.labelSprite);
    }

    // Animate fence & padlock shrinking away
    const start = performance.now();
    const fadeFence = () => {
      const t = Math.min(1, (performance.now() - start) / 700);
      if (node.fenceGroup) {
        node.fenceGroup.scale.setScalar(Math.max(0.01, 1 - t));
        node.fenceGroup.position.y = -t * 0.8;
      }
      if (node.lockSprite) {
        node.lockSprite.scale.setScalar(Math.max(0.01, 1.5 * (1 - t)));
        node.lockSprite.position.y = 1.8 + t * 1.4;
      }
      if (t < 1) {
        requestAnimationFrame(fadeFence);
      } else {
        if (node.fenceGroup) node.group.remove(node.fenceGroup);
        if (node.lockSprite) node.group.remove(node.lockSprite);
        node.fenceGroup = null;
        node.lockSprite = null;
      }
    };
    requestAnimationFrame(fadeFence);

    // Burst pastel sparkles
    const colors = ['#FFD166', '#FF9A76', '#7FD6C2', '#A0C4FF', '#FFCAD4'];
    for (let i = 0; i < 18; i++) {
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 6, 6),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
      );
      spark.position.set(node.pos.x, 1.6, node.pos.z);
      const angle = (i / 18) * Math.PI * 2;
      spark.userData = {
        vx: Math.cos(angle) * (2.5 + Math.random() * 2.5),
        vy: 4.5 + Math.random() * 3.5,
        vz: Math.sin(angle) * (2.5 + Math.random() * 2.5),
        life: 1.0
      };
      this.scene.add(spark);
      this.particles.push(spark);
    }
  }

  setLowSpec(enabled) {
    this.lowSpec = Boolean(enabled);
    if (!this.renderer) return;
    this.renderer.shadowMap.enabled = !this.lowSpec;
    if (this.dirLight) this.dirLight.castShadow = !this.lowSpec;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lowSpec ? 1 : WORLD_CONFIG.performance.maxDpr));
    this.scene.fog = this.lowSpec ? null : new THREE.Fog('#DFF2FF', 48, 128);
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) this.keys.clear();
  }

  getAvatarPosition() {
    return { x: this.avatarPos.x, z: this.avatarPos.z };
  }

  getFps() {
    return this.currentFps;
  }

  handleResize() {
    if (!this.renderer || !this.camera) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  startLoop() {
    this.lastFrameTime = performance.now();
    this.fpsLastSample = this.lastFrameTime;
    const tick = (now) => {
      if (this.disposed) return;
      this.animId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      this.updateAvatar(dt);
      this.updateAnimations(dt, now * 0.001);
      this.updateCamera(Math.min(1, dt * 6));
      this.renderer.render(this.scene, this.camera);

      // FPS monitoring & auto low-spec switch
      this.fpsFrames += 1;
      const elapsed = now - this.fpsLastSample;
      if (elapsed >= WORLD_CONFIG.performance.lowFpsSampleMs) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / elapsed);
        this.fpsFrames = 0;
        this.fpsLastSample = now;
        if (this.callbacks.onFpsUpdate) this.callbacks.onFpsUpdate(this.currentFps);
        if (!this.lowSpec && this.currentFps > 0 && this.currentFps < WORLD_CONFIG.performance.lowFpsThreshold) {
          this.setLowSpec(true);
          if (this.callbacks.onAutoLowSpec) this.callbacks.onAutoLowSpec(this.currentFps);
        }
      }
    };
    this.animId = requestAnimationFrame(tick);
  }

  updateAvatar(dt) {
    if (this.paused || this.dialogueFocusTarget) return;

    let moveX = 0;
    let moveZ = 0;

    if (this.keys.size > 0) {
      if (this.keys.has('w') || this.keys.has('arrowup')) moveZ -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) moveZ += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;
    }

    let moving = false;
    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      moveX = (moveX / len) * WORLD_CONFIG.avatarSpeed * dt;
      moveZ = (moveZ / len) * WORLD_CONFIG.avatarSpeed * dt;
      this.avatarPos.x = THREE.MathUtils.clamp(this.avatarPos.x + moveX, WORLD_CONFIG.bounds.minX, WORLD_CONFIG.bounds.maxX);
      this.avatarPos.z = THREE.MathUtils.clamp(this.avatarPos.z + moveZ, WORLD_CONFIG.bounds.minZ, WORLD_CONFIG.bounds.maxZ);
      this.avatar.rotation.y = Math.atan2(moveX, moveZ);
      moving = true;
    } else if (this.targetPos) {
      const dx = this.targetPos.x - this.avatarPos.x;
      const dz = this.targetPos.z - this.avatarPos.z;
      const dist = Math.hypot(dx, dz);
      const step = WORLD_CONFIG.avatarSpeed * dt;
      if (dist <= step + 0.15) {
        this.avatarPos.x = this.targetPos.x;
        this.avatarPos.z = this.targetPos.z;
        this.targetPos = null;
        this.tapMarker.visible = false;
        if (this.callbacks.onPositionChange) {
          this.callbacks.onPositionChange({ x: this.avatarPos.x, z: this.avatarPos.z }, true);
        }
      } else {
        this.avatarPos.x += (dx / dist) * step;
        this.avatarPos.z += (dz / dist) * step;
        this.avatar.rotation.y = Math.atan2(dx, dz);
        moving = true;
      }
    }

    if (moving) {
      this.walkTime += dt * 11;
      this.avatar.position.set(this.avatarPos.x, Math.abs(Math.sin(this.walkTime)) * 0.16, this.avatarPos.z);
      const { leftLeg, rightLeg } = this.avatar.userData;
      leftLeg.rotation.x = Math.sin(this.walkTime) * 0.55;
      rightLeg.rotation.x = -Math.sin(this.walkTime) * 0.55;
      if (this.callbacks.onPositionChange) {
        this.callbacks.onPositionChange({ x: this.avatarPos.x, z: this.avatarPos.z }, false);
      }
    } else {
      this.avatar.position.set(this.avatarPos.x, 0, this.avatarPos.z);
      const { leftLeg, rightLeg } = this.avatar.userData;
      leftLeg.rotation.x *= 0.8;
      rightLeg.rotation.x *= 0.8;
    }

    this.checkNearbyPlace();
  }

  checkNearbyPlace() {
    let closest = null;
    let closestDist = Infinity;

    for (const node of this.placeNodes.values()) {
      const d = Math.hypot(this.avatarPos.x - node.pos.x, this.avatarPos.z - node.pos.z);
      const radius = node.place.type === 'terminal' ? WORLD_CONFIG.enterRadius + 1.4 : WORLD_CONFIG.enterRadius;
      if (d <= radius && d < closestDist) {
        closest = node.place;
        closestDist = d;
      }
    }

    const nearbyId = closest ? closest.id : null;
    if (nearbyId !== this.lastNearbyId) {
      this.lastNearbyId = nearbyId;
      if (this.callbacks.onNearbyChange) {
        this.callbacks.onNearbyChange(closest);
      }
    }
  }

  updateAnimations(dt, t) {
    // Tap marker gentle pulse
    if (this.tapMarker && this.tapMarker.visible) {
      const s = 1 + Math.sin(t * 7) * 0.16;
      this.tapMarker.scale.setScalar(s);
    }

    // NPC idle & talking animation
    for (const [id, node] of this.placeNodes.entries()) {
      if (node.npc) {
        if (this.talkingNpcId === id) {
          node.npc.position.y = Math.abs(Math.sin(t * 10)) * 0.24;
          node.npc.rotation.y = -0.25 + Math.sin(t * 6) * 0.15;
        } else {
          node.npc.position.y = Math.sin(t * 2.2 + node.pos.x) * 0.05;
        }
      }
      if (node.padRing) {
        node.padRing.material.opacity = 0.45 + Math.sin(t * 3 + node.pos.x) * 0.2;
      }
    }

    // Unlock sparkle particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.userData.vy -= 9.5 * dt;
      p.position.x += p.userData.vx * dt;
      p.position.y += p.userData.vy * dt;
      p.position.z += p.userData.vz * dt;
      p.userData.life -= dt * 0.9;
      p.scale.setScalar(Math.max(0.01, p.userData.life));
      if (p.userData.life <= 0) {
        this.scene.remove(p);
        this.particles.splice(i, 1);
      }
    }
  }

  updateCamera(lerpFactor) {
    if (!this.camera) return;
    if (this.dialogueFocusTarget) {
      this.camera.position.lerp(this.dialogueFocusTarget.camPos, lerpFactor);
      this.camera.lookAt(this.dialogueFocusTarget.lookAt);
    } else {
      const off = WORLD_CONFIG.camera.baseOffset;
      const desired = new THREE.Vector3(
        this.avatarPos.x + off.x * this.zoom,
        off.y * this.zoom,
        this.avatarPos.z + off.z * this.zoom
      );
      this.camera.position.lerp(desired, lerpFactor);
      this.camera.lookAt(this.avatarPos.x, 0.8, this.avatarPos.z - 0.5);
    }
  }

  dispose() {
    this.disposed = true;
    if (this.animId) cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this.renderer && this.renderer.domElement) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('wheel', this._onWheel);
      dom.removeEventListener('pointerdown', this._onPointerDown);
      dom.removeEventListener('pointerup', this._onPointerUp);
      dom.removeEventListener('touchstart', this._onTouchStart);
      dom.removeEventListener('touchmove', this._onTouchMove);
      dom.removeEventListener('touchend', this._onTouchEnd);
      this.renderer.dispose();
    }
  }
}
