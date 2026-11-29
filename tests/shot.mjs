import fs0 from 'node:fs';
// usage: node tests/shot.mjs <script.mjs>  — runs a playwright script against a local static server
// Playwright: use the sandbox copy if present, else the one installed with `npm i playwright`.
const pwPath = process.env.PLAYWRIGHT_PATH || (fs0.existsSync('/opt/npm-tools/node_modules/playwright/index.mjs') ? '/opt/npm-tools/node_modules/playwright/index.mjs' : 'playwright');
const { chromium } = await import(pwPath);
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.zip': 'application/zip' };
export const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); } });
}).listen(0);
export const url = `http://localhost:${server.address().port}/`;
export async function open({ width = 1400, height = 860 } = {}) {
  const browser = await chromium.launch({ ...(process.env.CHROME_PATH || fs.existsSync('/usr/bin/google-chrome') ? { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  // Keep tests hermetic: analytics is irrelevant to them and is blocked in offline sandboxes / CI.
  await page.route(/googletagmanager\.com|google-analytics\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(url);
  return { browser, page, errors };
}
