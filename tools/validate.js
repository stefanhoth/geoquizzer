// Prüft Katalog, Fragen und Karten gegen die Schemas und untereinander: npm run validate
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { createProjection } from '../site/js/projection.js';
import { TYPES } from '../site/js/types/index.js';
import { normalize } from '../site/js/types/text.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DATA = join(ROOT, 'site/data');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const jsonFiles = (dir) => readdirSync(join(DATA, dir)).filter((f) => f.endsWith('.json'));

export function readData() {
  const load = (dir) => new Map(jsonFiles(dir).map((f) => [basename(f, '.json'), readJson(join(DATA, dir, f))]));
  return { catalog: readJson(join(DATA, 'catalog.json')), files: load('questions'), maps: load('maps') };
}

export function validate({ catalog, files, maps }) {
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
      if (q.type === 'choice' && q.distractors.includes(q.answer)) fail('richtige Antwort steht auch bei den falschen');
      if (q.type === 'text' && q.answers.some((a) => !normalize(a))) fail('Antwort ohne Buchstaben oder Ziffern');
      if (q.type === 'match') {
        for (const side of [0, 1]) {
          if (duplicates(q.pairs.map((p) => p[side])).length) fail('Begriff kommt in mehreren Paaren vor');
        }
      }
      if (q.map) checkMap(q, maps.get(q.map.id), fail);
    }
  }

  for (const id of duplicates(catalog.quizzes.map((q) => q.id))) errors.push(`catalog.json: Runde ${id} doppelt`);
  for (const quiz of catalog.quizzes) {
    for (const id of quiz.questions) {
      if (!seen.has(id)) errors.push(`catalog.json ${quiz.id}: Frage ${id} gibt es nicht`);
    }
  }
  return errors;
}

function checkMap(q, map, fail) {
  if (!map) return fail(`Karte ${q.map.id} gibt es nicht`);
  const view = map.views[q.map.view];
  if (!view) return fail(`Karte ${q.map.id} hat keinen Ausschnitt ${q.map.view}`);
  const regions = map.regions.map((r) => r.id);
  const { disabled = [], highlightRiver, marker } = q.map;
  for (const id of disabled) if (!regions.includes(id)) fail(`Gebiet ${id} fehlt auf der Karte`);
  if (q.type === 'map-region') {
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
  const count = [...data.files.values()].reduce((n, f) => n + f.questions.length, 0);
  console.log(`${count} Fragen, ${data.catalog.quizzes.length} Runden und ${data.maps.size} Karten sind in Ordnung.`);
}
