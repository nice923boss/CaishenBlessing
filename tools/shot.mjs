// Screenshots for checking the visuals:  node tools/shot.mjs <list.json> <out folder>
// list: [{ name, page, width, height, run }]; run is evaluated in the page once window.ready is true.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

const [listPath, out] = process.argv.slice(2);
const list = JSON.parse(readFileSync(listPath, 'utf8'));
mkdirSync(out, { recursive: true });
const server = await serve();
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--hide-scrollbars', '--mute-audio'],
});
const tab = await browser.newPage();
tab.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(`[${m.type()}] ${m.text().slice(0, 1500)}`));
tab.on('pageerror', (e) => console.log('[page]', e.stack?.slice(0, 900) ?? e));
let loaded = '';
try {
  for (const { name, page = '/tools/viewer.html', width = 1280, height = 720, run } of list) {
    const key = `${page}|${width}|${height}`;
    if (key !== loaded) {
      await tab.setViewport({ width, height, deviceScaleFactor: 1, isMobile: false });
      await tab.goto(`http://127.0.0.1:${server.address().port}${page}`);
      await tab.waitForFunction('window.ready === true', { timeout: 90_000 });
      loaded = key;
    }
    const value = run ? await tab.evaluate(`(async () => { return ${run}; })()`) : null;
    if (value !== undefined && value !== null) console.log(name, JSON.stringify(value));
    await tab.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 88 });
  }
} finally {
  await browser.close();
  server.close();
}
