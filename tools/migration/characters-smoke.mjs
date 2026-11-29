import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createStaticServer } from '../../GameStarter/web-demo/serve.mjs';
import { dialogueFixtures } from '../ai/dialogue-fixtures.mjs';
const output = resolve('outputs/characters-20261025'); mkdirSync(output, { recursive: true });
const server = createStaticServer(); await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const errors = [], requests = [];
async function pageFor(key, state) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', r => { if (/\/api\//.test(r.url())) requests.push(r.url()); });
    await page.route('http://127.0.0.1:8787/health', route => route.fulfill({ json: { configured: false } }));
    await page.addInitScript(({ key, state }) => { localStorage.setItem('wuzhang-runtime-mode-v1', 'offline'); if (!sessionStorage.getItem('seeded')) { localStorage.setItem(key, state); sessionStorage.setItem('seeded', '1'); } }, { key, state });
    return page;
}
try {
    const f = await dialogueFixtures(resolve('GameStarter/web-demo/.build'));
    const first = f.first();
    const page = await pageFor('wuzhang-chapter-session-v1', first.serialize());
    await page.goto(base); await page.locator('[data-action=continue]').click();
    await page.locator('[data-character-open]').first().click();
    await page.locator('[data-character-select=weiyan]').click();
    await page.locator('.character-biography h2').filter({ hasText: '魏延' }).waitFor();
    assert.equal(await page.locator('[data-character-select=jiangwei]').count(), 0);
    assert.equal(await page.locator('[data-character-select=gouan]').count(), 0);
    await page.screenshot({ path: resolve(output, '01-weiyan-desktop.png') });
    const saved = await page.evaluate(() => localStorage.getItem('wuzhang-chapter-session-v1'));
    await page.keyboard.press('Space'); await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('wuzhang-chapter-session-v1')), saved);
    await page.reload(); await page.locator('[data-action=continue]').click();
    await page.locator('[data-character-open]').first().click();
    assert.equal(await page.locator('[data-character-select=weiyan]').count(), 1);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: resolve(output, '02-mobile.png') }); await page.close();
    assert.deepEqual(errors, []); assert.deepEqual(requests, []);
    writeFileSync(resolve(output, 'browser.json'), JSON.stringify({ passed: true, errors, requests, checks: ['chapter one unlocks and reload', 'unseen characters hidden', 'no story mutation from dossier or keyboard', '390px layout'] }, null, 2));
    console.log('Character module browser checks passed');
} finally { await browser.close(); await new Promise(ok => server.close(ok)); }
