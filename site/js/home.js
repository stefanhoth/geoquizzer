// Startseite: Themen, Aufgabenarten und Länge der Runde wählen.
import { matchingQuestions, pickMix } from './mix.js';
import { loadProgress } from './progress.js';
import { createRun, loadRun, saveRun } from './quiz.js';
import { showScene } from './scene.js';
import { load, save } from './store.js';
import { TYPES } from './types/index.js';
import { $, esc } from './util.js';

const SIZES = [10, 20, 40];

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
  const { seen, correct } = loadProgress();
  const known = (ids) => ids.filter((id) => questions.has(id)).length; // gelöschte Fragen zählen nicht mit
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
<p class="tip" id="fresh"></p>
<button class="go" id="start"></button></form>
${seen.length ? `<section><h2>Dein Stand</h2><p class="tip" id="progress">Von ${questions.size} Aufgaben hast du ${known(seen)} gesehen und ${known(correct)} schon richtig beantwortet.</p></section>` : ''}`;

  const form = $('mix');
  const values = (name) => [...form.querySelectorAll(`[name=${name}]:checked`)].map((el) => el.value);
  const settings = () => ({
    categories: values('category'),
    types: values('type'),
    size: Number(values('size')[0]),
  });
  const pick = () => pickMix(matchingQuestions(questions, settings()), settings().size, seen);
  const update = () => {
    const matching = matchingQuestions(questions, settings());
    const fresh = matching.filter((q) => !seen.includes(q.id)).length;
    const count = pick().length;
    $('fresh').textContent = !count
      ? ''
      : fresh
        ? `${fresh} von ${matching.length} Aufgaben sind noch neu für dich. Sie kommen zuerst dran.`
        : `Du kennst schon alle ${matching.length} Aufgaben dieser Auswahl. Die ältesten kommen zuerst wieder dran.`;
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
