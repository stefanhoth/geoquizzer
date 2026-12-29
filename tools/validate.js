// Prüft Katalog, Fragen und Karten gegen die Schemas und untereinander: npm run validate
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { buildQuestions, MAP_OF, shortestRoute } from '../site/js/countries.js';
import { focusView } from '../site/js/map.js';
import { createProjection } from '../site/js/projection.js';
import { TYPES } from '../site/js/types/index.js';
import { normalize } from '../site/js/types/text.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DATA = join(ROOT, 'site/data');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const jsonFiles = (dir) => readdirSync(join(DATA, dir)).filter((f) => f.endsWith('.json'));

export function readData() {
  const load = (dir) => new Map(jsonFiles(dir).map((f) => [basename(f, '.json'), readJson(join(DATA, dir, f))]));
  return { catalog: readJson(join(DATA, 'catalog.json')), countries: readJson(join(DATA, 'countries.json')), files: load('questions'), maps: load('maps') };
}

// Fragen so, wie die App sie sieht, samt erzeugten Länderfragen
export const resolveQuestions = ({ catalog, countries, files }) =>
  buildQuestions({
    categories: catalog.categories,
    files: catalog.categories.map((c) => files.get(c.id)),
    countries: countries.countries,
  });

export function validate(data) {
  const { catalog, countries, files, maps } = data;
  const errors = [];
  const ajv = new Ajv({ allErrors: true, strict: false });
  const schema = (name) => ajv.compile(readJson(join(ROOT, `schema/${name}.schema.json`)));
  const check = (test, data, where) => {
    if (test(data)) return true;
    // „if/then“ meldet Ajv zusätzlich zum eigentlichen Fehler
    for (const e of test.errors.filter((e) => e.keyword !== 'if')) {
      const detail = e.params.unevaluatedProperty ?? e.params.additionalProperty ?? e.params.allowedValues?.join(', ');
      errors.push(`${where}${e.instancePath}: ${e.message}${detail ? ` (${detail})` : ''}`);
    }
    return false;
  };
  const duplicates = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

  if (!check(schema('catalog'), catalog, 'catalog.json')) return errors;
  if (!check(schema('countries'), countries, 'countries.json')) return errors;
  const testMap = schema('map');
  for (const [id, map] of maps) {
    if (!check(testMap, map, `maps/${id}.json`)) return errors;
    for (const x of duplicates(map.regions.map((r) => r.id))) errors.push(`maps/${id}.json: Gebiet ${x} doppelt`);
  }

  const categories = catalog.categories.map((c) => c.id);
  for (const id of duplicates(categories)) errors.push(`catalog.json: Kategorie ${id} doppelt`);
  for (const id of categories) if (!files.has(id)) errors.push(`questions/${id}.json fehlt`);
  for (const id of files.keys()) {
    if (!categories.includes(id)) errors.push(`questions/${id}.json: Kategorie fehlt in catalog.json`);
  }

  const byId = new Map(countries.countries.map((c) => [c.id, c]));
  checkCountries(countries.countries, byId, categories, maps, errors);
  if (errors.length) return errors;

  const seen = new Set();
  const testFile = schema('questions');
  for (const [name, file] of files) {
    const where = `questions/${name}.json`;
    if (!check(testFile, file, where)) continue;
    if (file.category !== name) errors.push(`${where}: category muss „${name}“ heißen`);
    for (const q of file.questions) {
      const fail = (text) => errors.push(`${where} ${q.id}: ${text}`);
      if (seen.has(q.id)) fail('ID gibt es schon');
      seen.add(q.id);
      if (!q.id.startsWith(`${name}-`)) fail(`ID muss mit „${name}-“ beginnen`);
      if (!TYPES[q.type]) fail(`Typ ${q.type} ist nicht in js/types/index.js eingetragen`);
      if (q.country && !byId.get(q.country)?.grade) fail(`Land ${q.country} fehlt in countries.json oder hat keine Klassenstufe`);
      if (q.type === 'route') checkRoute(q, name, byId, maps, fail);
      if (q.type === 'choice' && q.distractors.includes(q.answer)) fail('richtige Antwort steht auch bei den falschen');
      if (q.type === 'text' && q.answers.some((a) => !normalize(a))) fail('Antwort ohne Buchstaben oder Ziffern');
      if (q.type === 'match') {
        for (const side of [0, 1]) {
          if (duplicates(q.pairs.map((p) => p[side])).length) fail('Begriff kommt in mehreren Paaren vor');
        }
      }
    }
  }

  if (errors.length) return errors;
  const questions = resolveQuestions(data);
  for (const q of questions.values()) {
    const fail = (text) => errors.push(`${q.id}: ${text}`);
    if (q.distractors && new Set([q.answer, ...q.distractors]).size < 2 + (q.country ? 2 : 0)) fail('zu wenig verschiedene Antworten');
    if (q.map) checkMap(q, maps.get(q.map.id), fail);
  }

  for (const id of duplicates(catalog.quizzes.map((q) => q.id))) errors.push(`catalog.json: Runde ${id} doppelt`);
  for (const quiz of catalog.quizzes) {
    for (const id of quiz.questions) {
      if (!questions.has(id)) errors.push(`catalog.json ${quiz.id}: Frage ${id} gibt es nicht`);
    }
  }
  return errors;
}

function checkCountries(list, byId, categories, maps, errors) {
  if (byId.size !== list.length) errors.push('countries.json: Land doppelt');
  for (const c of list) {
    const fail = (text) => errors.push(`countries.json ${c.id}: ${text}`);
    if (!categories.includes(c.category) || !MAP_OF[c.category]) {
      fail(`Kategorie ${c.category} gibt es nicht oder sie hat keine Karte`);
      continue;
    }
    for (const id of c.neighbors) {
      if (!byId.get(id)?.neighbors.includes(c.id)) fail(`Grenze zu ${id} ist nicht auf beiden Seiten eingetragen`);
    }
    if (!c.grade) continue;
    if (!existsSync(join(ROOT, `site/flags/${c.id.toLowerCase()}.svg`))) fail('Flagge fehlt in site/flags');
    if (!maps.get(MAP_OF[c.category]).regions.some((r) => r.id === c.id)) fail('fehlt auf der Karte');
  }
}

function checkRoute(q, category, byId, maps, fail) {
  if (!MAP_OF[category]) return fail(`Kategorie ${category} hat keine Karte`);
  for (const id of [q.from, q.to]) if (!byId.has(id)) return fail(`Land ${id} fehlt in countries.json`);
  const path = shortestRoute(q.from, q.to, byId);
  if (path.length < 3) return fail('Zwischen Start und Ziel muss mindestens ein Land liegen');
  const regions = maps.get(MAP_OF[category]).regions.map((r) => r.id);
  for (const id of path) if (!regions.includes(id)) fail(`Land ${id} fehlt auf der Karte`);
}

function checkMap(q, map, fail) {
  if (!map) return fail(`Karte ${q.map.id} gibt es nicht`);
  const view = q.map.focus ? focusView(map, q.map.focus, q.map.margin) : map.views[q.map.view];
  if (!view) return fail(`Karte ${q.map.id} hat keinen Ausschnitt ${q.map.view}`);
  const regions = map.regions.map((r) => r.id);
  const { disabled = [], highlightRiver, marker } = q.map;
  // Kleinststaaten sind bei Länderfragen pauschal gesperrt, auch wenn die Karte sie nicht zeigt
  if (!q.map.focus) for (const id of disabled) if (!regions.includes(id)) fail(`Gebiet ${id} fehlt auf der Karte`);
  if (['map-region', 'neighbors'].includes(q.type)) {
    for (const id of q.answers) {
      if (!regions.includes(id)) fail(`Gebiet ${id} fehlt auf der Karte`);
      if (disabled.includes(id)) fail(`Gebiet ${id} ist Lösung, aber gesperrt`);
    }
  }
  if (highlightRiver && !map.rivers.some((r) => r.name === highlightRiver)) fail(`Fluss ${highlightRiver} fehlt auf der Karte`);
  const [x0, y0, width, height] = view.split(' ').map(Number);
  for (const position of [marker, q.target?.position].filter(Boolean)) {
    const [x, y] = createProjection(map.projection).toMap(position);
    if (x < x0 || x > x0 + width || y < y0 || y > y0 + height) fail(`Punkt ${position} liegt außerhalb des Ausschnitts`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = readData();
  const errors = validate(data);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  const written = [...data.files.values()].reduce((n, f) => n + f.questions.length, 0);
  const all = resolveQuestions(data).size;
  console.log(`${written} geschriebene und ${all - written} erzeugte Fragen, ${data.catalog.quizzes.length} Runden und ${data.maps.size} Karten sind in Ordnung.`);
}
