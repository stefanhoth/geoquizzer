import { canCross, countriesNamed, fromCountry, mapFor, shortestRoute, spellingNote, toCountry } from '../countries.js';
import { drawMap } from '../map.js';
import { nameFields } from './name-fields.js';
import { normalize } from './text.js';

// Antwort: Liste der Eingaben. Die Reihenfolge ist egal, solange alle zusammen Start und Ziel verbinden.

// Sucht mit den eingegebenen Ländern den Weg vom Start zum Ziel, sonst den, der am weitesten reicht.
// Start, Ziel und Wiederholungen dürfen mit dastehen.
function travel(q, a) {
  const texts = a.filter((text) => normalize(text));
  const found = texts.map((text) => countriesNamed(text, q.countries).map((c) => c.id));
  const first = (i) => texts.findIndex((text) => normalize(text) === normalize(texts[i])) === i;
  const entries = [...texts.keys()].filter((i) => first(i) && ![q.from, q.to].includes(found[i][0]));

  let best = { reached: false, path: [] };
  const complete = () => best.reached && best.path.length === entries.length;
  const walk = (before, here, path) => {
    const country = q.countries.get(here);
    const open = (id) => country.neighbors.includes(id) && (!before || canCross(country, before, id));
    const reached = open(q.to);
    if (reached === best.reached ? path.length > best.path.length : reached) best = { reached, path };
    for (const i of entries) {
      if (path.some((step) => step.i === i)) continue;
      for (const id of found[i]) {
        if (complete()) return;
        if (open(id) && !path.some((step) => step.id === id)) walk(here, id, [...path, { i, id }]);
      }
    }
  };
  walk(null, q.from, []);

  const { reached, path } = best;
  const unused = entries.filter((i) => !path.some((step) => step.i === i));
  const ids = found.map((list, i) => path.find((step) => step.i === i)?.id ?? list[0]);
  return { texts, ids, reached, unused, path: path.map((step) => step.id), ok: complete() };
}

// Sagt, warum die Länder keinen Weg ergeben
function problem(q, { texts, ids, reached, unused, path }) {
  const name = (id) => q.countries.get(id).name;
  const unknown = unused.find((i) => !ids[i]);
  if (unknown != null) return `„${texts[unknown].trim()}“ kenne ich nicht.`;
  if (reached) return `Nicht auf deinem Weg: ${unused.map((i) => name(ids[i])).join(', ')}.`;
  const last = q.countries.get(path.at(-1) ?? q.from);
  if (path.length && [q.to, ...unused.map((i) => ids[i])].some((id) => last.neighbors.includes(id))) {
    return `${last.exclave.name} gehört zu ${last.name}, hat aber keine Landverbindung zum Rest des Landes.`;
  }
  return `Nach ${last.name} fehlt die Verbindung ${toCountry(q.countries.get(q.to))}.`;
}

export default {
  label: 'Landweg',
  derive(q, { countries }) {
    const from = countries.get(q.from);
    const to = countries.get(q.to);
    const path = shortestRoute(q.from, q.to, countries);
    const between = path.slice(1, -1).map((id) => countries.get(id).name);
    return {
      prompt: `Reise auf dem Landweg ${fromCountry(from)} ${toCountry(to)}. Durch welche Länder kommst du?`,
      hint: 'Nenne alle Länder dazwischen, die Reihenfolge ist egal. Fähren und Brücken übers Meer zählen nicht.',
      solutionPath: between,
      explanation:
        q.explanation ??
        (between.length === 1
          ? `Der kürzeste Weg führt nur durch ein Land: ${between[0]}.`
          : `Der kürzeste Weg führt durch ${between.length} Länder, zum Beispiel: ${between.join(', ')}.`),
      countries,
      map: mapFor(q.category, countries, path, [q.from, q.to]),
    };
  },
  check(q, { countries, maps, fail }) {
    const map = maps.get(q.category.map);
    if (!map) return fail(`Kategorie ${q.category.id} hat keine Karte`);
    for (const id of [q.from, q.to]) if (!countries.has(id)) return fail(`Land ${id} fehlt in countries.json`);
    const path = shortestRoute(q.from, q.to, countries);
    if (path.length < 3) return fail('Zwischen Start und Ziel muss mindestens ein Land liegen');
    for (const id of path) if (!map.regions.some((r) => r.id === id)) fail(`Land ${id} fehlt auf der Karte`);
  },

  solutionIn: 'text',
  ownsMap: true,
  checkLabel: 'Fertig, Weg prüfen',
  isReady: (q, a) => Boolean(a?.some((text) => normalize(text))),
  isCorrect: (q, a) => travel(q, a).ok,
  solution: (q) => q.solutionPath.join(', '),
  describe: (q, a) => a.filter((text) => text.trim()).join(', '),
  hideSolutionText: true, // steht schon in der Erklärung
  note(q, a) {
    const trip = travel(q, a);
    if (!trip.ok) return problem(q, trip);
    const { texts, ids, path } = trip;
    const longer = path.length > q.solutionPath.length ? `Dein Weg mit ${path.length} Ländern stimmt auch.` : '';
    return [longer, spellingNote(texts, ids, q.countries)].filter(Boolean).join(' ');
  },

  mount(context) {
    const { q, map, work, done, correct, answer } = context;
    const { texts, ids, reached, unused, path } = travel(q, answer() ?? []);
    const chosen = correct ? path : ids;
    const states = texts.map((_, i) => !unused.includes(i));
    // Alles passt, aber der Weg endet zu früh: ein leeres Feld zeigt die Lücke
    if (!reached && !unused.length) states.push(false);
    nameFields(done && answer() ? { ...context, answer: () => texts } : context, { states });

    const view = drawMap(work, map, q, { selectable: done, done });
    const shortest = q.map.focus.slice(1, -1);
    const paint = () =>
      view.paint(({ highlightLabels, step }) => {
        const marks = [];
        for (const el of view.regions) {
          const id = el.dataset.region;
          const place = chosen.indexOf(id);
          const solution = !correct && shortest.includes(id);
          el.classList.toggle('ok', solution || (correct && place >= 0));
          el.classList.toggle('no', !solution && unused.some((i) => ids[i] === id));
          if (place >= 0 || solution) view.raise(el);
          // Nach einer falschen Antwort zählen die Nummern den kürzesten Weg ab
          const number = correct ? place : shortest.indexOf(id);
          if (number >= 0) marks.push(step(el, number + 1));
        }
        return highlightLabels() + marks.join('');
      });
    paint();
    return paint;
  },
};
