// Lädt den Fragenkatalog und bei Bedarf die Karten.
import { buildQuestions } from './countries.js';

const DATA = new URL('../data/', import.meta.url);

async function getJson(path) {
  // GitHub Pages lässt Browser Dateien 10 Minuten lang ungeprüft wiederverwenden. Nach einem Update
  // passten Katalog, Fragen und Karten sonst nicht zusammen. „no-cache“ fragt nach, ob sie noch aktuell sind.
  const response = await fetch(new URL(path, DATA), { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

export async function loadCatalog() {
  const { categories, quizzes } = await getJson('catalog.json');
  const [{ countries }, ...files] = await Promise.all([
    getJson('countries.json'),
    ...categories.map((c) => getJson(`questions/${c.id}.json`)),
  ]);
  return { categories, quizzes, questions: buildQuestions({ categories, files, countries }) };
}

const maps = new Map();

export function loadMap(id) {
  if (!maps.has(id)) {
    const request = getJson(`maps/${id}.json`);
    request.catch(() => maps.delete(id));
    maps.set(id, request);
  }
  return maps.get(id);
}
