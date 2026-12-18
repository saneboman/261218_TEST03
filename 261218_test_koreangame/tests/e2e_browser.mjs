// End-to-End Browser Verification using Headless Chrome + CDP (Node.js 24 built-ins only)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function findChrome() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge executable found');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(async () => { ${expression} })()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Page eval error: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
    }
    return res.result?.value;
  }

  close() {
    try { this.ws.close(); } catch (_) {}
  }
}

async function launchBrowser(chromePath, debugPort, userDataDir) {
  const proc = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--window-size=1280,800',
    'about:blank'
  ], { stdio: 'ignore' });

  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return { proc, wsUrl: page.webSocketDebuggerUrl };
    } catch (_) {}
    await sleep(250);
  }
  proc.kill();
  throw new Error('Timed out waiting for Chrome DevTools endpoint');
}

async function waitForGameReady(cdp, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ready = await cdp.eval(`return Boolean(window.__GAME__);`);
    if (ready) return true;
    await sleep(150);
  }
  throw new Error('Timeout waiting for window.__GAME__ initialization');
}

async function waitForSelector(cdp, selector, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await cdp.eval(`
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).visibility !== 'hidden';
    `);
    if (found) return true;
    await sleep(120);
  }
  throw new Error(`Timeout waiting for visible selector: ${selector}`);
}

async function click(cdp, selector) {
  await waitForSelector(cdp, selector);
  await cdp.eval(`document.querySelector(${JSON.stringify(selector)}).click();`);
}

async function assembleWordInUI(cdp, syllables) {
  // syllables: array of [cho, jung, jong]
  for (let i = 0; i < syllables.length; i++) {
    const [cho, jung, jong] = syllables[i];
    await cdp.eval(`
      document.querySelector('.jamo-slot[data-syl="${i}"][data-slot="cho"]').click();
      document.querySelector('.jamo-tile[data-kind="consonant"][data-val="${cho}"]').click();
      document.querySelector('.jamo-slot[data-syl="${i}"][data-slot="jung"]').click();
      document.querySelector('.jamo-tile[data-kind="vowel"][data-val="${jung}"]').click();
      ${jong ? `
      document.querySelector('.jamo-slot[data-syl="${i}"][data-slot="jong"]').click();
      document.querySelector('.jamo-tile[data-kind="consonant"][data-val="${jong}"]').click();
      ` : ''}
    `);
  }
  await click(cdp, '#btn-learn-check');
}

async function tapAt(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(60);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(80);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

async function saveShot(cdp, name) {
  const outDir = path.join(ROOT, 'tests', 'shots');
  fs.mkdirSync(outDir, { recursive: true });
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, name), Buffer.from(data, 'base64'));
}

async function main() {
  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const chromePath = findChrome();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gwangju-e2e-'));
  const debugPort = 9220 + Math.floor(Math.random() * 500);

  const { proc, wsUrl } = await launchBrowser(chromePath, debugPort, tmpDir);
  const cdp = new CDPClient(wsUrl);
  await cdp.ready;

  const consoleErrors = [];
  const pageErrors = [];
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 800, deviceScaleFactor: 1, mobile: false
  });

  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      consoleErrors.push(p.args.map((a) => a.value || a.description).join(' '));
    }
  });
  cdp.on('Runtime.exceptionThrown', (p) => {
    pageErrors.push(p.exceptionDetails.text + ' ' + (p.exceptionDetails.exception?.description || ''));
  });

  try {
    console.log('1. Loading game at', baseUrl);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitForGameReady(cdp, 15000);
    await waitForSelector(cdp, '#btn-start-explore', 10000);
    await sleep(600);

    const renderMode3D = await cdp.eval(`return window.__GAME__.getRenderMode();`);
    assert.equal(renderMode3D, '3d', `Expected 3D WebGL mode, got ${renderMode3D}`);
    console.log('  [PASS] 3D WebGL mode initialized cleanly');

    // Start exploring
    await click(cdp, '#btn-start-explore');
    await sleep(400);

    // Sample FPS over 3.8 seconds
    await sleep(3900);
    const fps3D = await cdp.eval(`return window.__GAME__.getFps();`);
    console.log(`  [PASS] Measured 3D FPS: ${fps3D} FPS`);
    await saveShot(cdp, '01_desktop_3d.png');

    // 2. Test tap-to-move on ground canvas
    const posBefore = await cdp.eval(`return window.__GAME__.getAvatarPos();`);
    await tapAt(cdp, 420, 460);
    await sleep(900);
    const posAfterTap = await cdp.eval(`return window.__GAME__.getAvatarPos();`);
    const movedDist = Math.hypot(posAfterTap.x - posBefore.x, posAfterTap.z - posBefore.z);
    assert.ok(movedDist > 0.2, `Expected avatar to walk after canvas tap (moved ${movedDist})`);
    console.log(`  [PASS] Tap-to-move verified (walked ${movedDist.toFixed(2)} world units)`);

    // Walk back to U-Square and enter
    await cdp.eval(`window.__GAME__.teleportToPlace('usquare');`);
    await waitForSelector(cdp, '#btn-enter-place');
    await click(cdp, '#btn-enter-place');
    await waitForSelector(cdp, '#btn-learn-check');
    console.log('  [PASS] Entered U-Square -> Learning Mission opened');

    // 3. Learning Mission: Word 1 (표) — intentional wrong check + hint + solve
    await click(cdp, '#btn-learn-check');
    await sleep(250);
    const wrongShakeCount = await cdp.eval(`return document.querySelectorAll('.shake-wrong').length;`);
    const feedbackText = await cdp.eval(`return document.getElementById('learn-feedback').textContent;`);
    assert.ok(wrongShakeCount > 0, 'Expected wrong slots to shake');
    assert.ok(feedbackText.includes('❌'), 'Expected feedback reason on wrong attempt');

    await click(cdp, '#btn-learn-hint');
    await sleep(150);
    const hintText = await cdp.eval(`return document.getElementById('learn-feedback').textContent;`);
    assert.ok(hintText.includes('ㅍ'), 'Expected hint to reveal first consonant ㅍ');

    await assembleWordInUI(cdp, [['ㅍ', 'ㅛ', '']]);
    await waitForSelector(cdp, '#btn-pron-next');

    // 4. Verify Pronunciation Popup (both SVG mouth views + disclaimer + romanization)
    const pronCheck = await cdp.eval(`
      return {
        sideSvg: Boolean(document.querySelector('#mouth-side-slot svg')),
        frontSvg: Boolean(document.querySelector('#mouth-front-slot svg')),
        disclaimer: document.querySelector('.pron-disclaimer')?.textContent?.includes('단순화'),
        roman: document.querySelector('.pill-roman')?.textContent
      };
    `);
    assert.equal(pronCheck.sideSvg, true, 'Missing side cross-section mouth SVG');
    assert.equal(pronCheck.frontSvg, true, 'Missing front lips mouth SVG');
    assert.equal(pronCheck.disclaimer, true, 'Missing simplification disclaimer');
    await saveShot(cdp, '02_pronunciation_popup.png');
    console.log(`  [PASS] Pronunciation Popup verified (side SVG + front SVG + disclaimer, roman='${pronCheck.roman}')`);
    await click(cdp, '#btn-pron-next');

    // Complete words 2, 3, 4: 편도, 왕복, 출발
    await waitForSelector(cdp, '#btn-learn-check');
    await assembleWordInUI(cdp, [['ㅍ', 'ㅕ', 'ㄴ'], ['ㄷ', 'ㅗ', '']]);
    await waitForSelector(cdp, '#btn-pron-next');
    await click(cdp, '#btn-pron-next');

    await waitForSelector(cdp, '#btn-learn-check');
    await assembleWordInUI(cdp, [['ㅇ', 'ㅘ', 'ㅇ'], ['ㅂ', 'ㅗ', 'ㄱ']]);
    await waitForSelector(cdp, '#btn-pron-next');
    await click(cdp, '#btn-pron-next');

    await waitForSelector(cdp, '#btn-learn-check');
    await assembleWordInUI(cdp, [['ㅊ', 'ㅜ', 'ㄹ'], ['ㅂ', 'ㅏ', 'ㄹ']]);
    await waitForSelector(cdp, '#btn-pron-next');
    await click(cdp, '#btn-pron-next');

    // Review Round should re-ask '표' because of intentional mistake!
    await waitForSelector(cdp, '#btn-learn-check');
    const reviewHeader = await cdp.eval(`return document.querySelector('.learning-top .badge')?.textContent;`);
    assert.ok(reviewHeader.includes('복습'), `Expected review round badge, got: ${reviewHeader}`);
    await assembleWordInUI(cdp, [['ㅍ', 'ㅛ', '']]);
    await waitForSelector(cdp, '#btn-pron-next');
    await click(cdp, '#btn-pron-next');
    console.log('  [PASS] All 4 core words + Review Round completed');

    // 5. NPC Dialogue Mission (usquare-01)
    await waitForSelector(cdp, '#btn-start-dialogue');
    await click(cdp, '#btn-start-dialogue');
    await waitForSelector(cdp, '#btn-toggle-en');
    await click(cdp, '#btn-toggle-en');
    const enVisible = await cdp.eval(`return Boolean(document.querySelector('.npc-line-en'));`);
    assert.equal(enVisible, true, 'English translation toggle failed');

    // Turn 1: choice ("목포로 가요.")
    await click(cdp, '.choice-btn[data-opt-idx="0"]');
    await sleep(1100);

    // Turn 2: input — wrong answer first -> verify 1st-word hint -> correct answer
    await waitForSelector(cdp, '#dlg-text-input');
    await cdp.eval(`
      const inp = document.getElementById('dlg-text-input');
      inp.value = '먹어요';
      document.getElementById('btn-dlg-submit').click();
    `);
    await sleep(250);
    const dlgHint = await cdp.eval(`return document.getElementById('dlg-feedback').textContent;`);
    assert.ok(dlgHint.includes('편도'), `Expected 1st hint '편도', got: ${dlgHint}`);

    await cdp.eval(`
      const inp = document.getElementById('dlg-text-input');
      inp.value = '편도예요!';
      document.getElementById('btn-dlg-submit').click();
    `);
    await sleep(1150);

    // Turn 3: input ("표 한 장 주세요")
    await waitForSelector(cdp, '#dlg-text-input');
    await cdp.eval(`
      const inp = document.getElementById('dlg-text-input');
      inp.value = '표 한 장 주세요';
      document.getElementById('btn-dlg-submit').click();
    `);
    await sleep(1150);

    // Turn 4: choice ("감사합니다!")
    await waitForSelector(cdp, '.choice-btn[data-opt-idx="0"]');
    await click(cdp, '.choice-btn[data-opt-idx="0"]');
    await waitForSelector(cdp, '#btn-result-world', 5000);

    const earnedStars = await cdp.eval(`return document.querySelectorAll('.star-icon.earned').length;`);
    assert.equal(earnedStars, 2, `Expected 2 stars (3/4 first-try correct), got ${earnedStars}`);
    console.log(`  [PASS] NPC Dialogue completed with ${earnedStars} stars + EN toggle + 1st-attempt hint`);

    // 6. Return to world -> Verify Unlock Celebration Modal!
    await click(cdp, '#btn-result-world');
    await waitForSelector(cdp, '#btn-unlock-ok', 5000);
    const unlockMsg = await cdp.eval(`return document.getElementById('info-overlay').textContent;`);
    assert.ok(unlockMsg.includes('새 장소가 열렸어요') && unlockMsg.includes('편의점'), 'Unlock celebration missing 편의점');
    await click(cdp, '#btn-unlock-ok');
    console.log('  [PASS] Unlock celebration triggered & animated for 편의점');

    // 7. Refresh Persistence Test
    await cdp.send('Page.reload');
    await waitForGameReady(cdp, 15000);
    await waitForSelector(cdp, '#btn-start-explore', 10000);
    const persisted = await cdp.eval(`return window.__GAME__.getState();`);
    assert.equal(persisted.starsByScenario['usquare-01'], 2);
    assert.ok(persisted.unlockedPlaceIds.includes('locked-convenience'));
    assert.ok(persisted.learnedWords.length >= 4);
    console.log(`  [PASS] Reload persistence verified (stars=2, unlocked=[${persisted.unlockedPlaceIds.join(',')}], words=${persisted.learnedWords.length})`);

    // 8. Subway Fast Travel + Announcement Test
    await click(cdp, '#btn-start-explore');
    await cdp.eval(`window.__GAME__.teleportToPlace('station-sangmu');`);
    await waitForSelector(cdp, '#btn-ride-train');
    await click(cdp, '#btn-ride-train');
    await waitForSelector(cdp, '.station-pick-btn[data-st-id="station-culture"]');
    await click(cdp, '.station-pick-btn[data-st-id="station-culture"]');
    await waitForSelector(cdp, '#btn-train-arrive');
    const announceKo = await cdp.eval(`return document.querySelector('.announcement-ko')?.textContent;`);
    assert.ok(announceKo.includes('다음 역은 문화전당역입니다'), `Unexpected announcement: ${announceKo}`);
    await click(cdp, '#btn-train-arrive');
    await sleep(300);
    const arrivedPlace = await cdp.eval(`return document.getElementById('action-place-name')?.textContent;`);
    assert.equal(arrivedPlace, '문화전당역');
    console.log(`  [PASS] Subway Fast Travel + Announcement verified ("${announceKo}" -> arrived at ${arrivedPlace})`);

    // 9. Mobile 375px Responsive Layout & Touch Tap Check
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 375, height: 812, deviceScaleFactor: 2, mobile: true
    });
    await sleep(400);
    const mobileMetrics = await cdp.eval(`
      const hud = document.querySelector('.hud-top').getBoundingClientRect();
      const map = document.querySelector('.minimap-wrap').getBoundingClientRect();
      const dock = document.querySelector('#action-dock').getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        hudRight: Math.round(hud.right),
        mapRight: Math.round(map.right),
        dockWidth: Math.round(dock.width),
        overlapHudMap: hud.bottom > map.top + 2
      };
    `);
    assert.ok(mobileMetrics.scrollWidth <= 375, `Mobile overflow detected: scrollWidth=${mobileMetrics.scrollWidth}`);
    assert.ok(mobileMetrics.mapRight <= 375, `Minimap clipped on 375px: right=${mobileMetrics.mapRight}`);
    assert.ok(!mobileMetrics.overlapHudMap, 'HUD overlaps minimap on 375px');

    const mobPosBefore = await cdp.eval(`return window.__GAME__.getAvatarPos();`);
    await saveShot(cdp, '03_mobile_375.png');
    // Tap clear ground to the left-bottom on 375x812 screen
    await tapAt(cdp, 55, 470);
    await sleep(900);
    const mobPosAfter = await cdp.eval(`return window.__GAME__.getAvatarPos();`);
    const mobMoved = Math.hypot(mobPosAfter.x - mobPosBefore.x, mobPosAfter.z - mobPosBefore.z);
    assert.ok(mobMoved > 0.25, `Expected mobile tap-to-move to walk (moved ${mobMoved})`);
    console.log(`  [PASS] Mobile 375px layout & tap movement verified (scrollWidth=${mobileMetrics.scrollWidth}, moved=${mobMoved.toFixed(2)})`);

    // 10. Force WebGL Disabled -> Automatic 2D Fallback Mode Verification!
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false
    });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        const origGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...rest) {
          if (String(type).toLowerCase().includes('webgl')) return null;
          return origGetContext.call(this, type, ...rest);
        };
      `
    });
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitForGameReady(cdp, 15000);
    await waitForSelector(cdp, '#btn-start-explore', 10000);
    await click(cdp, '#btn-start-explore');
    await sleep(1800);

    const fallbackCheck = await cdp.eval(`
      return {
        mode: window.__GAME__.getRenderMode(),
        fps2d: window.__GAME__.getFps(),
        badgeVisible: !document.getElementById('hud-mode-badge').classList.contains('hidden'),
        has2DCanvas: Boolean(document.querySelector('.world-2d-canvas'))
      };
    `);
    assert.equal(fallbackCheck.mode, '2d', 'Expected auto 2D fallback when WebGL is disabled');
    assert.equal(fallbackCheck.badgeVisible, true, 'Expected 2D mode HUD badge visible');
    assert.equal(fallbackCheck.has2DCanvas, true, 'Expected 2D schematic map canvas');
    await saveShot(cdp, '04_fallback_2d.png');
    // Confirm entering a place still works in 2D mode
    await cdp.eval(`window.__GAME__.teleportToPlace('station-culture');`);
    await waitForSelector(cdp, '#btn-enter-place');
    await click(cdp, '#btn-enter-place');
    await waitForSelector(cdp, '#btn-learn-check');
    console.log(`  [PASS] Forced WebGL-off auto 2D fallback verified (mode='2d', FPS=${fallbackCheck.fps2d}, lessons functional!)`);

    assert.equal(consoleErrors.length, 0, `Console errors found: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Uncaught page errors found: ${pageErrors.join('; ')}`);
    console.log('  [PASS] Zero console errors & zero uncaught exceptions!');
    console.log('\n=== ALL E2E BROWSER VERIFICATION CHECKS PASSED ===');
  } catch (err) {
    console.error('Console errors captured:', consoleErrors);
    console.error('Page exceptions captured:', pageErrors);
    throw err;
  } finally {
    cdp.close();
    proc.kill();
    server.close();
    await sleep(300);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
}

main().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
