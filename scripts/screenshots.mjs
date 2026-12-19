// Capturas del README con Chrome sin interfaz: abre el sitio, busca, recorre un capítulo y abre
// fichas de fracción, en claro y en oscuro. Habla con Chrome por el protocolo DevTools usando el
// WebSocket nativo de Node: no instala nada.
//
// Uso:
//   npm run dev                      # en otra terminal
//   npm run screenshots              # o: node scripts/screenshots.mjs http://localhost:5173/
//   CHROME="/ruta/a/chrome" npm run screenshots

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.argv[2] ?? 'http://localhost:5173/').replace(/\/?$/, '/');
const OUT = fileURLToPath(new URL('../docs/', import.meta.url));
const PORT = 9351;
mkdirSync(OUT, { recursive: true });

const chromePath = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
]
  .filter(Boolean)
  .find((p) => existsSync(p));
if (!chromePath) throw new Error('No encontré Chrome. Indica la ruta con la variable CHROME.');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'fraccion-shots-'));
const chrome = spawn(chromePath, ['--headless=new', '--hide-scrollbars', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank']);

async function listo() {
  for (let i = 0; i < 50; i++) {
    try {
      return await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    } catch {
      await sleep(200); // Chrome todavía está arrancando
    }
  }
  throw new Error('Chrome no respondió en el puerto de depuración.');
}

/** Una pestaña nueva con su propia conexión de DevTools. */
async function pestana({ width, height, mobile = false }) {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pendientes = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pendientes.has(m.id)) {
      const { ok, mal } = pendientes.get(m.id);
      pendientes.delete(m.id);
      m.error ? mal(new Error(m.error.message)) : ok(m.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((ok, mal) => {
      pendientes.set(++id, { ok, mal });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluar = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result?.value;
  };
  await send('Page.enable');
  // El descargo ya aceptado, para que no tape las capturas
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('fraccion:descargo:v1', '2026-12-18') } catch {}" });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 3 : 1.5, mobile });
  const esquema = (oscuro) =>
    send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: oscuro ? 'dark' : 'light' },
        { name: 'prefers-reduced-motion', value: 'reduce' },
      ],
    });
  await esquema(false);
  return {
    evaluar,
    async ir(hash) {
      await send('Page.navigate', { url: `${BASE}${hash}` });
      await sleep(900);
      await evaluar('document.fonts.ready.then(() => true)');
    },
    async esperar(expr, ms = 30_000) {
      const fin = Date.now() + ms;
      while (Date.now() < fin) {
        if (await evaluar(`!!(${expr})`)) return;
        await sleep(200);
      }
      throw new Error(`Se cansó de esperar: ${expr}`);
    },
    async foto(archivo) {
      await sleep(300);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(OUT, archivo), Buffer.from(data, 'base64'));
      console.log(`✓ docs/${archivo}`);
    },
    async fotos(nombre) {
      for (const oscuro of [false, true]) {
        await esquema(oscuro);
        await this.foto(`${nombre}-${oscuro ? 'oscuro' : 'claro'}.png`);
      }
      await esquema(false);
    },
  };
}

try {
  await listo();
  const p = await pestana({ width: 1280, height: 860 });

  await p.ir('#/');
  await p.esperar(`document.querySelector('.seccion')`);
  await p.fotos('inicio');

  await p.ir('#/buscar/tornillos');
  await p.esperar(`document.querySelectorAll('.resultado').length > 5`);
  await p.fotos('busqueda');

  await p.ir('#/fraccion/6403.99.99.01');
  await p.esperar(`document.querySelector('.cifras')`);
  await p.fotos('ficha');

  await p.ir('#/capitulo/84/8471.41');
  await p.esperar(`document.querySelector('.esquema .renglon')`);
  await sleep(1700); // que termine el destello del renglón
  await p.fotos('capitulo');

  const m = await pestana({ width: 390, height: 844, mobile: true });
  await m.ir('#/fraccion/0901.21.02');
  await m.esperar(`document.querySelector('.cifras')`);
  await m.foto('movil.png');
} finally {
  chrome.kill();
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome a veces tarda en soltar el perfil temporal
  }
}
