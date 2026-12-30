// Spielt alle geschriebenen und einen Teil der erzeugten Fragen im Browser durch: am Handy richtig, am Desktop falsch.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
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
  if (q.type === 'neighbors') {
    const names = q.answers.map((id) => q.countries.get(id).name);
    if (!right) names[0] = 'Quatsch';
    for (const [i, name] of names.entries()) await page.fill(`#n${i}`, name);
  }
  if (q.type === 'route') {
    // Jedes ausgefüllte Feld bringt ein weiteres
    for (const [i, name] of (right ? q.solutionPath : ['Quatsch']).entries()) await page.fill(`#n${i}`, name);
  }
  if (q.type === 'order') {
    for (const i of right ? q.items.keys() : [...q.items.keys()].reverse()) await tap(`#i${i}`);
  }
  if (q.type === 'match') {
    for (const i of right ? q.pairs.keys() : [...q.pairs.keys()].reverse()) await tap(`#k${i}`);
  }
  if (['map-region', 'map-pin'].includes(q.type)) await page.locator('#map').scrollIntoViewIfNeeded();
  if (q.type === 'map-region') {
    const wanted = q.answers;
    let ids = wanted;
    if (!right) {
      const all = await page.locator('[data-region]').evaluateAll((els) => els.map((e) => e.dataset.region));
      ids = [];
      for (const id of all) {
        if (!ids.length && !wanted.includes(id) && (await regionPoint(page, id))) ids.push(id);
      }
      // Ein falsches Gebiet genügt, die übrigen stimmen
      ids.push(...wanted.slice(1));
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

// Startet eine Runde mit genau diesen Fragen
async function openRun(options, ids) {
  const page = await open(options);
  await page.evaluate(async (ids) => {
    const { createRun, saveRun } = await import('./js/quiz.js');
    const { loadCatalog } = await import('./js/catalog.js');
    saveRun(createRun(ids, (await loadCatalog()).questions));
    location.hash = '#/mix';
  }, ids);
  return page;
}

const groups = catalog.categories.map((c) => [c.name, c.id, files.get(c.id).questions.map((q) => q.id)]);
// Erzeugte Fragen sind alle gleich gebaut, jede 20. genügt
const generated = [...questions.keys()].filter((id) => id.includes(':'));
groups.push(['Länderfragen', 'laender', generated.filter((_, i) => i % 20 === 0)]);

describe('Alle Fragen', { concurrency: 4 }, () => {
  for (const [name, id, ids] of groups) {
    test(`${name}: alles richtig am Handy`, async () => {
      const page = await openRun(PHONE, ids);
      await play(page, ids, true, `${id}-handy`);
      assert.equal(await page.textContent('.big'), `${ids.length}/${ids.length}`);
      assert.deepEqual(page.problems, []);
    });
    test(`${name}: alles falsch am Desktop`, async () => {
      const page = await openRun(DESKTOP, ids);
      await play(page, ids, false, `${id}-desktop`);
      assert.equal(await page.textContent('.big'), `0/${ids.length}`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${id}-ergebnis.png` });
      await page.click('#again');
      await page.waitForSelector(`[data-question="${ids[0]}"]`);
      assert.deepEqual(page.problems, []);
    });
  }
});

test('Spielstand bleibt erhalten, „Weiß ich nicht“ zählt als falsch', async () => {
  const page = await openRun(PHONE, ['deutschland-thueringen', 'deutschland-schwerin']);
  await page.click('#skip');
  assert.match(await page.textContent('#foot strong'), /^Die Lösung: Thüringen/);
  await page.click('#next');
  await page.fill('#answer', 'Schwe');
  await page.reload();
  assert.equal(await page.inputValue('#answer'), 'Schwe');
  await page.click('#back');
  await page.waitForSelector('#start');
  assert.match(await page.textContent('#main'), /Angefangene Runde fortsetzen \(Aufgabe 2 von 2\)/);
  assert.deepEqual(page.problems, []);
});

test('Nachbarländer: mit der Eingabetaste durch die Felder, Karte verrät nichts', async () => {
  const page = await openRun(PHONE, ['neighbors:EG']);
  await page.waitForSelector('#n0');
  assert.equal(await page.locator('[data-region]').count(), 0);
  await page.focus('#n0');
  for (const name of ['Libyen', 'Sudan', 'Israel']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await page.reload();
  assert.equal(await page.inputValue('#n2'), 'Israel');
  await page.focus('#n3');
  await page.keyboard.type('Palästina');
  await page.keyboard.press('Enter');
  assert.equal(await page.textContent('#foot strong'), 'Richtig!');
  assert.equal(await page.locator('#map .ok').count(), 4);
  assert.deepEqual(page.problems, []);
});

test('Landweg: Felder kommen beim Tippen dazu', async () => {
  const page = await openRun(PHONE, ['europa-landweg-frankreich-ungarn']);
  await page.waitForSelector('#n0');
  assert.equal(await page.locator('.names input').count(), 1);
  assert.equal(await page.locator('[data-region]').count(), 0);
  await page.focus('#n0');
  for (const name of ['Österreich', 'Schweiz']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await page.reload();
  await page.waitForSelector('#n2');
  assert.deepEqual(await page.locator('.names input').evaluateAll((els) => els.map((e) => e.value)), ['Österreich', 'Schweiz', '']);
  // Im leeren Feld schickt auch mehrfaches Enter nichts ab
  await page.focus('#n2');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  assert.equal(await page.locator('#next').count(), 0);
  await page.tap('#check');
  assert.equal(await page.textContent('#foot strong'), 'Richtig!');
  assert.equal(await page.locator('#map .ok').count(), 2);
  assert.deepEqual(page.problems, []);
});

test('Der auffällige Knopf führt zum nächsten Land, bis alle Felder voll sind', async () => {
  const focused = (page) => page.evaluate(() => document.activeElement.id);
  const quiet = (page) => page.evaluate(() => document.getElementById('check').classList.contains('quiet'));

  const route = await openRun(PHONE, ['europa-landweg-frankreich-ungarn']);
  await route.waitForSelector('#n0');
  assert.ok(await route.isDisabled('#more'));
  await route.fill('#n0', 'Schweiz');
  await route.tap('#more');
  assert.equal(await focused(route), 'n1');
  assert.ok(await quiet(route));
  assert.equal(await route.textContent('#check'), 'Fertig, Weg prüfen');
  assert.equal(await route.locator('#next').count(), 0, 'nicht abgeschickt');

  const neighbors = await openRun(PHONE, ['neighbors:NL']);
  await neighbors.waitForSelector('#n1');
  await neighbors.fill('#n1', 'Belgien');
  assert.ok(await quiet(neighbors));
  await neighbors.focus('#n1');
  await neighbors.keyboard.press('Enter');
  assert.equal(await focused(neighbors), 'n0', 'erst das leere Feld');
  await neighbors.fill('#n0', 'Deutschland');
  assert.equal(await neighbors.textContent('#check'), 'Antwort prüfen');
  assert.ok(!(await quiet(neighbors)) && !(await neighbors.isVisible('#more')));
  assert.deepEqual([...route.problems, ...neighbors.problems], []);
});

test('Neue Runden bringen neue Fragen, auch nach dem Neuladen', async () => {
  const page = await open(PHONE);
  const asked = [];
  for (let round = 0; round < 3; round++) {
    await page.goto(base);
    await page.reload();
    const fresh = Number((await page.textContent('#fresh')).split(' ')[0]);
    assert.equal(fresh, questions.size - asked.length);
    await page.click('#start');
    for (let i = 0; i < 10; i++) {
      const old = i ? asked.at(-1) : null;
      await page.waitForFunction((old) => (document.querySelector('.question')?.dataset.question ?? old) !== old, old);
      asked.push(await page.getAttribute('.question', 'data-question'));
      await page.click('#skip');
      await page.click('#next');
    }
    await page.waitForSelector('.big');
  }
  assert.equal(new Set(asked).size, 30);
  assert.deepEqual(page.problems, []);
});

test('Startseite zeigt den Stand, einmal richtig genügt', async () => {
  const ids = ['deutschland-thueringen', 'deutschland-schwerin'];
  const page = await openRun(PHONE, ids);
  await page.waitForSelector(`[data-question="${ids[0]}"]`);
  await answer(page, questions.get(ids[0]), true);
  await page.click('#next');
  await page.click('#skip');
  await page.click('#next');
  await page.click('#all');
  for (const _ of ids) {
    await page.click('#skip');
    await page.click('#next');
  }
  await page.click('#back');
  assert.equal(await page.textContent('#progress'), `Von ${questions.size} Aufgaben hast du 2 gesehen und 1 schon richtig beantwortet.`);
  assert.deepEqual(page.problems, []);
});

test('Stand übertragen: Link führt zusammen, auch zweimal geöffnet', async () => {
  const withProgress = async (seen, correct) => {
    const page = await open({ ...PHONE, permissions: ['clipboard-read', 'clipboard-write'] });
    assert.equal(await page.locator('#transfer').count(), 0, 'ohne Stand gibt es nichts zu übertragen');
    await page.evaluate(async (progress) => (await import('./js/progress.js')).saveProgress(progress), { seen, correct });
    await page.reload();
    await page.waitForSelector('#transfer');
    return page;
  };
  const stand = (seen, correct) =>
    `Von ${questions.size} Aufgaben hast du ${seen} gesehen und ${correct} schon richtig beantwortet.`;
  const from = await withProgress(['flag:FR', 'flag:DE', 'capital:IT'], ['flag:FR', 'capital:IT']);
  await from.click('#transfer summary');
  await from.waitForSelector('#qr svg');
  await noSideways(from, 'Stand übertragen');
  if (SHOTS) await from.locator('#transfer').scrollIntoViewIfNeeded();
  if (SHOTS) await from.screenshot({ path: `${SHOTS}/stand-uebertragen.png`, fullPage: true });
  await from.click('#copy');
  await from.waitForFunction(() => document.getElementById('copy').textContent === 'Kopiert ✓');
  const link = await from.evaluate(() => navigator.clipboard.readText());
  assert.equal(link, await from.inputValue('#link'));

  const to = await withProgress(['flag:DE', 'flag:ES'], ['flag:DE']);
  await to.goto(link);
  await to.waitForSelector('.notice');
  assert.equal(await to.textContent('.notice'), 'Stand übernommen! Neu dabei: 2 gesehene und 2 richtig beantwortete Aufgaben.');
  assert.equal(await to.textContent('#progress'), stand(4, 3));
  if (SHOTS) await to.screenshot({ path: `${SHOTS}/stand-uebernommen.png`, fullPage: true });
  assert.ok(to.url().endsWith('#/'), 'Neuladen übernimmt nicht noch einmal');
  await to.goto(link);
  await to.waitForFunction(() => document.querySelector('.notice').textContent.startsWith('Diesen Stand hast du schon'));
  assert.equal(await to.textContent('#progress'), stand(4, 3));
  await to.goto(link.slice(0, -2));
  await to.waitForFunction(() => document.querySelector('.notice').textContent.startsWith('Der Link ist beschädigt'));
  assert.equal(await to.textContent('#progress'), stand(4, 3));
  assert.deepEqual([...from.problems, ...to.problems], []);
});

test('Runde nach Thema und Aufgabenart', async () => {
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
  await page.waitForSelector('#start');
  assert.equal(await page.locator('[name=category]').count(), catalog.categories.length);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/start-desktop.png`, fullPage: true });
  assert.deepEqual(page.problems, []);
});

test('Alle gesuchten Länder sind auch am Handy antippbar', async () => {
  const page = await open(PHONE);
  await page.waitForSelector('#start');
  const small = [];
  // Sehr schmale Gebiete haben mit tapTolerancePx eine eigene Tipphilfe
  const list = [...questions.values()].filter((q) => q.type === 'map-region' && !q.tapTolerancePx);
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
      const wanted = q.answers;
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
