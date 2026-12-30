// Lädt den Fragenkatalog und bei Bedarf die Karten.
import { TYPES } from './types/index.js';

const DATA = new URL('../data/', import.meta.url);

async function getJson(path) {
  // GitHub Pages lässt Browser Dateien 10 Minuten lang ungeprüft wiederverwenden. Nach einem Update
  // passten Katalog, Fragen und Karten sonst nicht zusammen. „no-cache“ fragt nach, ob sie noch aktuell sind.
  const response = await fetch(new URL(path, DATA), { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

export async function loadCatalog() {
  const { categories } = await getJson('catalog.json');
  const [{ countries }, numbers, ...files] = await Promise.all([
    getJson('countries.json'),
    getJson('question-numbers.json'),
    ...categories.map((c) => getJson(`questions/${c.id}.json`)),
  ]);
  return { categories, numbers, questions: buildQuestions({ categories, files, countries }) };
}

// Führt geschriebene und aus den Länderdaten erzeugte Fragen zusammen: Map von ID zu Frage
export function buildQuestions({ categories, files, countries: list }) {
  const category = new Map(categories.map((c) => [c.id, c]));
  const countries = new Map(list.map((c) => [c.id, { ...c, category: category.get(c.category) }]));
  const questions = new Map();
  const add = (q) => {
    const full = { ...q, ...TYPES[q.type].derive?.(q, { country: countries.get(q.country), countries }) };
    // „Washington, D.C.“ am Satzende bekommt keinen zweiten Punkt
    questions.set(q.id, { ...full, explanation: full.explanation.replace(/\.\.( |$)/, '.$1') });
  };
  for (const file of files) for (const q of file.questions) add({ ...q, category: category.get(file.category) });
  for (const [type, { variants }] of Object.entries(TYPES)) {
    if (!variants) continue;
    for (const c of countries.values()) {
      if (!c.grade) continue;
      for (const { suffix = '', ...extra } of variants(c, countries)) {
        add({ id: `${type}:${c.id}${suffix}`, type, grade: c.grade, country: c.id, category: c.category, ...extra });
      }
    }
  }
  return questions;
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
