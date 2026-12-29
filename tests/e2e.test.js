// Spielt alle Runden im Browser durch: am Handy richtig, am Desktop falsch.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { createProjection } from '../site/js/projection.js';
import { serve } from '../tools/serve.js';
import { readData, resolveQuestions } from '../tools/validate.js';

const data = readData();
const { catalog, files, maps } = data;
const questions = resolveQuestions(data);
const PHONE = { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true };
const DESKTOP = { viewport: { width: 1280, height: 800 } };
const SHOTS = process.env.SHOTS; // Ordner für Bildschirmfotos
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let server;
let browser;
let base;
before(async () => {
  server = await serve(0);
  base = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open(options, hash = '') {
  const page = await (await browser.newContext(options)).newPage();
  page.setDefaultTimeout(8000);
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()));
  page.on('request', (r) => r.url().startsWith(base) || page.problems.push(`fremde Adresse: ${r.url()}`));
  await page.goto(base + hash);
  await page.waitForSelector('#heading'); // Die App baut die Seite erst auf, wenn die Fragen geladen sind
  return page;
}

// Bildschirmposition eines Punkts der Karte
const mapPoint = (page, x, y) =>
  page.evaluate(
    ([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(document.getElementById('map').getScreenCTM());
      return [p.x, p.y];
    },
    [x, y],
  );

// Sucht im Gebiet eine Stelle, die wirklich antippbar ist
const regionPoint = (page, id) =>
  page.evaluate((id) => {
    const el = document.querySelector(`[data-region="${id}"]`);
    const box = el.getBoundingClientRect();
    const map = document.getElementById('map').getBoundingClientRect();
    for (let n = 2; n < 60; n++) {
      for (let i = 1; i < n; i++) {
        for (let j = 1; j < n; j++) {
          const x = box.x + (box.width * i) / n;
          const y = box.y + (box.height * j) / n;
          if (x < map.x || x > map.right || y < map.y || y > map.bottom) continue;
          // Rand meiden, ein Klick landet nur auf ganzen Pixeln
          const near = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]];
          if (near.every(([a, b]) => document.elementFromPoint(x + a, y + b) === el)) return [x, y];
        }
      }
    }
    return null;
  }, id);

async function answer(page, q, right) {
  const tap = (selector) => page.locator(selector).click();
  const typed = q.type === 'text' || q.input === 'text';
  if (q.answer) return tap(right ? '#i0' : '#i1');
  if (typed) await page.fill('#answer', right ? q.answers[0].toLowerCase() : 'Quatsch');
  if (q.type === 'order') {
    for (const i of right ? q.items.keys() : [...q.items.keys()].reverse()) await tap(`#i${i}`);
  }
  if (q.type === 'match') {
    for (const i of right ? q.pairs.keys() : [...q.pairs.keys()].reverse()) await tap(`#k${i}`);
  }
  if (['map-region', 'map-pin', 'neighbors', 'route'].includes(q.type)) await page.locator('#map').scrollIntoViewIfNeeded();
  if (['map-region', 'neighbors', 'route'].includes(q.type)) {
    const wanted = q.answers ?? q.map.focus.slice(1, -1);
    let ids = wanted;
    if (!right) {
      const all = await page.locator('[data-region]').evaluateAll((els) => els.map((e) => e.dataset.region));
      ids = [];
      for (const id of all) {
        if (!ids.length && !wanted.includes(id) && (await regionPoint(page, id))) ids.push(id);
      }
      // Ein falsches Gebiet genügt, die übrigen stimmen
      if (q.answers) ids.push(...wanted.slice(1));
    }
    for (const id of ids) {
      const point = await regionPoint(page, id);
      assert.ok(point, `${q.id}: ${id} ist nicht antippbar`);
      await page.mouse.click(...point);
    }
  }
  if (q.type === 'map-pin') {
    const [x, y] = createProjection(maps.get(q.map.id).projection).toMap(q.target.position);
    const view = maps.get(q.map.id).views[q.map.view].split(' ').map(Number);
    const point = right ? [x, y] : [view[0] + view[2] * (x > view[0] + view[2] / 2 ? 0.1 : 0.9), y];
    await page.mouse.click(...(await mapPoint(page, ...point)));
  }
  assert.ok(await page.isEnabled('#check'), `${q.id}: Antwort unvollständig`);
  await tap('#check');
}

async function noSideways(page, where) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(extra <= 0, `${where}: Seite ist ${extra}px zu breit`);
}

async function play(page, ids, right, name) {
  for (const [i, id] of ids.entries()) {
    const q = questions.get(id);
    await page.waitForSelector(`[data-question="${id}"]`);
    assert.equal(await page.textContent('#count'), `${i + 1} von ${ids.length}`);
    await noSideways(page, id);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${String(i + 1).padStart(2, '0')}a.png` });
    await answer(page, q, right);
    const verdict = await page.textContent('#foot strong');
    assert.ok(verdict.startsWith(right ? 'Richtig!' : 'Nicht ganz.'), `${id}: ${verdict}`);
    await noSideways(page, id);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${String(i + 1).padStart(2, '0')}b.png` });
    await page.click('#next');
  }
}

for (const quiz of catalog.quizzes) {
  test(`${quiz.title}: alles richtig am Handy`, async () => {
    const page = await open(PHONE, `#/quiz/${quiz.id}`);
    await play(page, quiz.questions, true, `${quiz.id}-handy`);
    assert.equal(await page.textContent('.big'), `${quiz.questions.length}/${quiz.questions.length}`);
    assert.deepEqual(page.problems, []);
  });
  test(`${quiz.title}: alles falsch am Desktop`, async () => {
    const page = await open(DESKTOP, `#/quiz/${quiz.id}`);
    await play(page, quiz.questions, false, `${quiz.id}-desktop`);
    assert.equal(await page.textContent('.big'), `0/${quiz.questions.length}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${quiz.id}-ergebnis.png` });
    await page.click('#again');
    await page.waitForSelector(`[data-question="${quiz.questions[0]}"]`);
    assert.deepEqual(page.problems, []);
  });
}

test('Spielstand bleibt erhalten, „Weiß ich nicht“ zählt als falsch', async () => {
  const quiz = catalog.quizzes[1];
  const page = await open(PHONE, `#/quiz/${quiz.id}`);
  await page.click('#skip');
  assert.match(await page.textContent('#foot strong'), /^Die Lösung: Thüringen/);
  await page.click('#next');
  await page.fill('#answer', 'Schwe');
  await page.reload();
  assert.equal(await page.inputValue('#answer'), 'Schwe');
  await page.click('#back');
  assert.match(await page.textContent(`a[href="#/quiz/${quiz.id}"]`), /Weiter bei 2 von 20/);
  assert.deepEqual(page.problems, []);
});

test('Eigene Mischung nach Thema und Aufgabenart', async () => {
  const page = await open(PHONE);
  await noSideways(page, 'Startseite');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/start-handy.png`, fullPage: true });
  for (const box of await page.locator('[name=category]:not([value=afrika])').all()) await box.uncheck();
  for (const box of await page.locator('[name=type]:not([value=map-region])').all()) await box.uncheck();
  await page.check('[name=size][value="20"]');
  const count = files.get('afrika').questions.filter((q) => q.type === 'map-region').length;
  assert.equal(await page.textContent('#start'), `${count} Aufgaben starten`);
  await page.click('#start');
  for (let i = 0; i < count; i++) {
    const id = await page.getAttribute('.question', 'data-question');
    assert.equal(questions.get(id).type, 'map-region');
    await answer(page, questions.get(id), true);
    await page.click('#next');
    await page.waitForFunction((old) => document.querySelector('.question')?.dataset.question !== old, id);
  }
  assert.equal(await page.textContent('.big'), `${count}/${count}`);
  assert.deepEqual(page.problems, []);
});

test('Startseite am Desktop', async () => {
  const page = await open(DESKTOP);
  await page.waitForSelector('.round');
  assert.equal(await page.locator('.round').count(), catalog.quizzes.length);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/start-desktop.png`, fullPage: true });
  assert.deepEqual(page.problems, []);
});

test('Alle gesuchten Länder sind auch am Handy antippbar', async () => {
  const page = await open(PHONE);
  await page.waitForSelector('.round');
  const list = [...questions.values()].filter((q) => ['neighbors', 'route'].includes(q.type));
  const small = [];
  // Sehr schmale Gebiete haben mit tapTolerancePx eine eigene Tipphilfe
  list.push(...[...questions.values()].filter((q) => q.type === 'map-region' && !q.tapTolerancePx));
  for (const q of list) {
    const { areas, others } = await page.evaluate(async (id) => {
      const { drawMap } = await import('./js/map.js');
      const { loadCatalog, loadMap } = await import('./js/catalog.js');
      window.catalog ??= await loadCatalog();
      const q = window.catalog.questions.get(id);
      const main = document.getElementById('main');
      main.innerHTML = '<div id="work"></div>';
      scrollTo(0, 0);
      drawMap(document.getElementById('work'), await loadMap(q.map.id), q, { selectable: true });
      const map = document.getElementById('map').getBoundingClientRect();
      const count = {};
      for (let x = map.x + 1; x < map.right; x += 3) {
        for (let y = map.y + 1; y < map.bottom; y += 3) {
          const region = document.elementFromPoint(x, y)?.dataset?.region;
          if (region) count[region] = (count[region] ?? 0) + 9;
        }
      }
      const wanted = q.answers ?? q.map.focus.slice(1, -1);
      return {
        areas: wanted.map((r) => [r, count[r] ?? 0]),
        others: Object.entries(count).filter(([r, area]) => !wanted.includes(r) && area > 40).length,
      };
    }, q.id);
    // Es muss auch falsche Länder zu sehen geben, sonst verrät die Karte die Lösung
    if (!others) small.push(`${q.id}: nur Lösungen sichtbar`);
    // 80 Quadratpixel sind etwa 9 mal 9 Pixel
    for (const [region, area] of areas) if (area < 80) small.push(`${q.id}: ${region} ${area}`);
  }
  assert.deepEqual(small, []);
});
