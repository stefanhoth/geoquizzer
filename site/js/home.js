// Startseite: fertige Runden und die eigene Mischung.
import { loadRun } from './quiz.js';
import { showScene } from './scene.js';
import { load, save } from './store.js';
import { TYPES } from './types/index.js';
import { $, esc, shuffle } from './util.js';

const SIZES = [10, 20, 40];

function progress(key, questions) {
  const run = loadRun(key, questions);
  if (run && run.at < run.ids.length && (run.at > 0 || run.results.length)) {
    return `Weiter bei ${run.at + 1} von ${run.ids.length}`;
  }
  const best = load(`${key}:best`);
  return best ? `Bestes Ergebnis: ${best.right} von ${best.total}` : '';
}

export const quizKey = (id) => `quiz:${id}`;

export function matchingQuestions(questions, { categories, types }) {
  return [...questions.values()].filter(
    (q) => categories.includes(q.category.id) && types.includes(q.type),
  );
}

export function showHome({ categories, quizzes, questions }) {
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
  const mixProgress = progress('mix', questions);

  const box = (name, value, label, on, type = 'checkbox') =>
    `<label class="toggle"><input type="${type}" name="${name}" value="${value}" ${on ? 'checked' : ''}><span>${esc(label)}</span></label>`;

  $('main').innerHTML = `<h2 id="heading" tabindex="-1">Fertige Runden</h2>
<ul class="rounds">${quizzes
    .map(
      (quiz) =>
        `<li><a class="round" data-theme="${quiz.theme}" href="#/quiz/${quiz.id}"><strong>${esc(quiz.title)}</strong><span>${esc(quiz.description)}</span><small>${[`Klasse ${quiz.grade}`, `${quiz.questions.length} Fragen`, progress(quizKey(quiz.id), questions)].filter(Boolean).join(' · ')}</small></a></li>`,
    )
    .join('')}</ul>
<h2>Eigene Mischung</h2>
${mixProgress.startsWith('Weiter') ? `<p class="tip"><a href="#/mix">Angefangene Mischung fortsetzen</a> (${mixProgress})</p>` : ''}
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
  const update = () => {
    const count = Math.min(settings().size, matchingQuestions(questions, settings()).length);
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
    const ids = shuffle(matchingQuestions(questions, settings()).map((q) => q.id));
    if (!ids.length) return;
    save('mix-questions', ids.slice(0, settings().size));
    save('mix', null);
    save('mix:best', null);
    location.hash = '#/mix';
  };
  update();
}

// Die gespeicherte Mischung als Quiz, oder null
export function mixQuiz(questions) {
  const ids = load('mix-questions')?.filter?.((id) => questions.has(id));
  if (!ids?.length) return null;
  const nearby = ids.some((id) => ['deutschland', 'europa'].includes(questions.get(id).category.id));
  return {
    key: 'mix',
    title: 'Eigene Mischung',
    theme: nearby ? 'atlas' : 'neon',
    landscape: nearby ? 'europa' : 'welt',
    questions: ids,
    shuffled: true,
  };
}
