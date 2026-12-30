import { loadCatalog } from './catalog.js';
import { showHome } from './home.js';
import { loadRun, playQuiz, showLoadError } from './quiz.js';
import { watchScene } from './scene.js';
import { receiveProgress } from './transfer.js';
import { $ } from './util.js';

let catalog = null;
let screen = null; // aktuelle Quizansicht
let visit = 0; // zählt Seitenwechsel, damit späte Ladevorgänge nichts überschreiben

function frame({ title, theme, home }) {
  document.documentElement.dataset.theme = theme;
  document.title = home ? title : `${title} – GeoQuizzer`;
  $('title').textContent = title;
  $('back').hidden = home;
}

// Runden mit überwiegend Fragen aus aller Welt bekommen die neonpinke Weltlandschaft
function isWorldwide({ all }, questions) {
  const far = all.filter((id) => !['deutschland', 'europa'].includes(questions.get(id).category.id));
  return far.length > all.length / 2;
}

function route() {
  const now = ++visit;
  screen = null;
  scrollTo({ top: 0 });
  const { questions, numbers } = catalog;
  const message = receiveProgress(numbers); // stellt die Adresse danach auf die Startseite
  const run = location.hash === '#/mix' && loadRun(questions);
  if (!run) {
    frame({ title: 'GeoQuizzer', theme: 'atlas', home: true });
    showHome(catalog, message);
    return;
  }
  const worldwide = isWorldwide(run, questions);
  frame({ title: 'Deine Runde', theme: worldwide ? 'neon' : 'atlas', home: false });
  screen = playQuiz(run, worldwide ? 'welt' : 'europa', questions, () => now === visit);
}

async function start() {
  try {
    catalog = await loadCatalog();
  } catch {
    showLoadError(start);
    return;
  }
  route();
  addEventListener('hashchange', route);
}

addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.key.length === 1) screen?.onKey(event.key.toLowerCase());
});
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return; // Auf dem Handy ändert schon die Adressleiste die Höhe
  width = innerWidth;
  screen?.onResize();
});

watchScene();
start();
