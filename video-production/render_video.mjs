/**
 * High-Speed Deterministic 30fps Chrome CDP + FFmpeg Cinema Renderer
 * - Supports `qa` mode (captures all 12 QA frames in ~8s for visual inspection)
 * - Supports `16x9`, `9x16`, or `both` (runs parallel CDP tabs + MJPEG q=96 pipe to H.264 CRF 18!)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, 'assets');
const WORK_DIR = path.join(__dirname, 'work');
const RENDERS_DIR = path.join(__dirname, 'renders');
const QA_DIR = path.join(WORK_DIR, 'qa');

fs.mkdirSync(RENDERS_DIR, { recursive: true });
fs.mkdirSync(QA_DIR, { recursive: true });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TIMELINE = JSON.parse(fs.readFileSync(path.join(WORK_DIR, 'timeline.json'), 'utf8'));
const MASTER_AUDIO = path.join(WORK_DIR, 'master_audio.wav');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.js': 'text/javascript; charset=utf-8',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let target = null;
      if (cleanUrl === '/' || cleanUrl === '/stage.html') {
        target = path.join(__dirname, 'stage.html');
      } else if (cleanUrl.startsWith('/assets/')) {
        target = path.join(ASSETS_DIR, path.basename(cleanUrl));
      } else if (cleanUrl.startsWith('/work/')) {
        target = path.join(WORK_DIR, path.basename(cleanUrl));
      }
      if (!target || !fs.existsSync(target)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

async function launchChrome(width, height, port) {
  const userDataDir = path.join(WORK_DIR, `chrome_prof_${port}_${Date.now()}`);
  fs.mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      `--window-size=${width},${height}`,
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 200));
    try {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
      if (Array.isArray(list) && list.length > 0) return { proc, userDataDir };
    } catch {}
  }
  proc.kill();
  throw new Error('Chrome CDP failed to start.');
}

async function createReadyPage(port, url, width, height) {
  const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!page) throw new Error('No active Chrome page target found.');

  const cdp = new CDPClient(page.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send('Page.navigate', { url });

  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 120));
    const check = await cdp.send('Runtime.evaluate', {
      expression: 'Boolean(window.__READY && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0))',
      returnByValue: true,
    });
    if (check?.result?.value === true) break;
  }
  await new Promise((r) => setTimeout(r, 180));
  return cdp;
}

async function captureQaFrames(serverPort) {
  for (const cfg of [
    { mode: '16x9', width: 1920, height: 1080, port: 9331 },
    { mode: '9x16', width: 1080, height: 1920, port: 9332 },
  ]) {
    const { proc, userDataDir } = await launchChrome(cfg.width, cfg.height, cfg.port);
    const url = `http://127.0.0.1:${serverPort}/stage.html?mode=${cfg.mode}`;
    const cdp = await createReadyPage(cfg.port, url, cfg.width, cfg.height);
    for (const s of TIMELINE.shots) {
      const tSec =
        s.index === 4 ? Math.min(s.end - 0.5, TIMELINE.cues.one_time + 0.55)
        : s.index === 5 ? Math.min(s.end - 0.5, TIMELINE.cues.unforgettable + 0.85)
        : s.index === 6 ? s.end - 1.2
        : (s.start + s.end) * 0.52;
      await cdp.send('Runtime.evaluate', { expression: `window.__seek(${tSec.toFixed(4)})` });
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, fromSurface: true });
      fs.writeFileSync(path.join(QA_DIR, `qa_${cfg.mode}_shot${s.index}.jpg`), Buffer.from(data, 'base64'));
    }
    cdp.close();
    proc.kill();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    console.log(`QA frames saved for ${cfg.mode}`);
  }
}

async function renderVariant({ mode, width, height, outFile, cdpPort, serverPort }) {
  const fps = TIMELINE.fps || 30;
  const totalFrames = Math.ceil(TIMELINE.duration * fps);
  console.log(`\n=== Rendering ${mode} (${width}x${height}, ${totalFrames} frames @ ${fps}fps) ===`);

  const { proc: chromeProc, userDataDir } = await launchChrome(width, height, cdpPort);
  const url = `http://127.0.0.1:${serverPort}/stage.html?mode=${mode}`;
  const tab = await createReadyPage(cdpPort, url, width, height);

  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-r', String(fps),
      '-i', '-',
      '-i', MASTER_AUDIO,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-profile:v', 'high',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-movflags', '+faststart',
      '-shortest',
      outFile,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );

  const t0 = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const tSec = f / fps;
    await tab.send('Runtime.evaluate', { expression: `window.__seek(${tSec.toFixed(4)})` });
    const { data } = await tab.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 96,
      fromSurface: true,
    });
    const buf = Buffer.from(data, 'base64');

    if (!ffmpeg.stdin.write(buf)) {
      await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
    }

    if (f === 0 || (f + 1) % 60 === 0 || f === totalFrames - 1) {
      const pct = (((f + 1) / totalFrames) * 100).toFixed(0);
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`  [${mode}] frame ${f + 1}/${totalFrames} (${pct}%) — ${elapsed}s`);
    }
  }

  ffmpeg.stdin.end();
  await new Promise((resolve, reject) => {
    ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });

  // Extract crisp hero poster from Shot 6!
  const posterPath = path.join(RENDERS_DIR, `24k-biz-card-unforgettable-${mode}-poster.jpg`);
  const posterSeek = Math.max(0, TIMELINE.duration - 1.2).toFixed(2);
  await new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-ss', posterSeek, '-i', outFile, '-frames:v', '1', '-q:v', '2', posterPath,
    ]);
    p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`poster ffmpeg exited ${c}`))));
  });

  tab.close();
  chromeProc.kill();
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}

  console.log(`  DONE -> ${outFile} (+ poster ${posterPath})`);
}

async function main() {
  const { server, port: serverPort } = await startStaticServer();
  const modeArg = process.argv[2] || 'both';
  try {
    if (modeArg === 'qa') {
      await captureQaFrames(serverPort);
      return;
    }
    const jobs = [];
    if (modeArg === 'both' || modeArg === '16x9') {
      jobs.push(renderVariant({
        mode: '16x9',
        width: 1920,
        height: 1080,
        outFile: path.join(RENDERS_DIR, '24k-biz-card-unforgettable-16x9.mp4'),
        cdpPort: 9321,
        serverPort,
      }));
    }
    if (modeArg === 'both' || modeArg === '9x16') {
      jobs.push(renderVariant({
        mode: '9x16',
        width: 1080,
        height: 1920,
        outFile: path.join(RENDERS_DIR, '24k-biz-card-unforgettable-9x16.mp4'),
        cdpPort: 9322,
        serverPort,
      }));
    }
    await Promise.all(jobs);
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
