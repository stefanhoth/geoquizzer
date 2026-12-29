import { loadCatalog } from './catalog.js';
import { mixQuiz, quizKey, showHome } from './home.js';
import { playQuiz, showLoadError } from './quiz.js';
import { watchScene } from './scene.js';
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

function route() {
  const now = ++visit;
  screen = null;
  scrollTo({ top: 0 });
  const [, page, id] = location.hash.split('/');
  let quiz = null;
  if (page === 'quiz') {
    const entry = catalog.quizzes.find((q) => q.id === id);
    if (entry) quiz = { ...entry, key: quizKey(entry.id) };
  } else if (page === 'mix') {
    quiz = mixQuiz(catalog.questions);
  }
  if (!quiz) {
    frame({ title: 'GeoQuizzer', theme: 'atlas', home: true });
    showHome(catalog);
    return;
  }
  frame({ ...quiz, home: false });
  screen = playQuiz(quiz, catalog.questions, () => now === visit);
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
