// Startseite: Themen, Aufgabenarten und Länge der Runde wählen.
import { createRun, loadRun, saveRun } from './quiz.js';
import { showScene } from './scene.js';
import { load, save } from './store.js';
import { TYPES } from './types/index.js';
import { $, esc, shuffle } from './util.js';

const SIZES = [10, 20, 40];

export function matchingQuestions(questions, { categories, types }) {
  return [...questions.values()].filter(
    (q) => categories.includes(q.category.id) && types.includes(q.type),
  );
}

// Mischt gleichmäßig über die Aufgabenarten, sonst gäbe es fast nur Länderfragen.
// Jedes Land kommt je Aufgabenart höchstens einmal vor.
export function pickMix(list, size) {
  const groups = new Map();
  const seen = new Set();
  for (const q of shuffle(list)) {
    const key = q.country ? `${q.type}:${q.country}` : q.id;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!groups.has(q.type)) groups.set(q.type, []);
    groups.get(q.type).push(q.id);
  }
  const picked = [];
  const queues = shuffle([...groups.values()]);
  while (picked.length < size && queues.some((g) => g.length)) {
    for (const group of queues) if (group.length && picked.length < size) picked.push(group.pop());
  }
  return shuffle(picked);
}

export function showHome({ categories, questions }) {
  showScene('europa');
  $('count').textContent = '';
  const used = categories.filter((c) => [...questions.values()].some((q) => q.category.id === c.id));
  const saved = load('mix-settings') ?? {};
  const keep = (wanted, all) => {
    const valid = all.filter((x) => wanted?.includes(x));
    return valid.length ? valid : all;
  };
  const chosen = {
    categories: keep(saved.categories, used.map((c) => c.id)),
    types: keep(saved.types, Object.keys(TYPES)),
    size: SIZES.includes(saved.size) ? saved.size : SIZES[0],
  };
  const run = loadRun(questions);
  const unfinished = run && run.at < run.ids.length && (run.at > 0 || run.results.length > 0);

  const box = (name, value, label, on, type = 'checkbox') =>
    `<label class="toggle"><input type="${type}" name="${name}" value="${value}" ${on ? 'checked' : ''}><span>${esc(label)}</span></label>`;

  $('main').innerHTML = `<h2 id="heading" tabindex="-1">Stell deine Runde zusammen</h2>
${unfinished ? `<p class="tip"><a href="#/mix">Angefangene Runde fortsetzen</a> (Aufgabe ${run.at + 1} von ${run.ids.length})</p>` : ''}
<form id="mix">
<fieldset><legend>Themen</legend>${used.map((c) => box('category', c.id, c.name, chosen.categories.includes(c.id))).join('')}</fieldset>
<fieldset><legend>Aufgabenarten</legend>${Object.entries(TYPES)
    .map(([id, type]) => box('type', id, type.label, chosen.types.includes(id)))
    .join('')}</fieldset>
<fieldset><legend>Wie viele?</legend>${SIZES.map((n) => box('size', n, String(n), n === chosen.size, 'radio')).join('')}</fieldset>
<button class="go" id="start"></button></form>`;

  const form = $('mix');
  const values = (name) => [...form.querySelectorAll(`[name=${name}]:checked`)].map((el) => el.value);
  const settings = () => ({
    categories: values('category'),
    types: values('type'),
    size: Number(values('size')[0]),
  });
  const pick = () => pickMix(matchingQuestions(questions, settings()), settings().size);
  const update = () => {
    const count = pick().length;
    $('start').disabled = !count;
    $('start').textContent = !count
      ? 'Keine passenden Aufgaben'
      : count === 1
        ? '1 Aufgabe starten'
        : `${count} Aufgaben starten`;
  };
  form.onchange = () => {
    save('mix-settings', settings());
    update();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const ids = pick();
    if (!ids.length) return;
    saveRun(createRun(ids, questions));
    location.hash = '#/mix';
  };
  update();
}
