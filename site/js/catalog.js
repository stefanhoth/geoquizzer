// Lädt den Fragenkatalog und bei Bedarf die Karten.
const DATA = new URL('../data/', import.meta.url);

async function getJson(path) {
  const response = await fetch(new URL(path, DATA));
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

export async function loadCatalog() {
  const { categories, quizzes } = await getJson('catalog.json');
  const files = await Promise.all(categories.map((c) => getJson(`questions/${c.id}.json`)));
  const questions = new Map();
  files.forEach((file, i) => {
    for (const q of file.questions) questions.set(q.id, { ...q, category: categories[i] });
  });
  return { categories, quizzes, questions };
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
