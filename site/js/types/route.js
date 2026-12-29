import { canCross, fromCountry, mapFor, shortestRoute, toCountry } from '../countries.js';
import { drawMap } from '../map.js';

// Antwort: Länder zwischen Start und Ziel in der angetippten Reihenfolge. Jeder zusammenhängende Weg zählt.
const nameOf = (id, map) => map.regions.find((r) => r.id === id)?.name ?? id;
// Erste Stelle, an der es nicht weitergeht, als Text, oder null
function problem(q, a) {
  const route = [q.from, ...a, q.to].map((id) => q.countries.get(id));
  for (let i = 1; i < route.length; i++) {
    if (!route[i - 1].neighbors.includes(route[i].id)) {
      return `${route[i - 1].name} und ${route[i].name} haben keine gemeinsame Grenze.`;
    }
    if (i > 1 && !canCross(route[i - 1], route[i - 2].id, route[i].id)) {
      const { name, exclave } = route[i - 1];
      return `${exclave.name} gehört zu ${name}, hat aber keine Landverbindung zum Rest des Landes.`;
    }
  }
  return null;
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
      hint: 'Tippe die Länder dazwischen der Reihe nach an. Fähren und Brücken übers Meer zählen nicht.',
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
  isReady: (q, a) => a?.length > 0,
  isCorrect: (q, a) => a.length > 0 && !problem(q, a),
  solution: (q) => q.solutionPath.join(', '),
  describe: (q, a, { map }) => a.map((id) => nameOf(id, map)).join(', '),
  hideSolutionText: true, // steht schon in der Erklärung
  note(q, a) {
    const text = problem(q, a);
    if (text) return text;
    return a.length > q.solutionPath.length ? `Dein Weg mit ${a.length} Ländern stimmt auch.` : '';
  },

  mount({ q, map, work, done, correct, answer, setDraft }) {
    const view = drawMap(work, map, q, { selectable: true, done });
    const shortest = q.map.focus.slice(1, -1);
    const paint = () =>
      view.paint(({ highlightLabels, step }) => {
        const chosen = answer() ?? [];
        const marks = [];
        for (const el of view.regions) {
          const id = el.dataset.region;
          const place = chosen.indexOf(id);
          const solution = done && !correct && shortest.includes(id);
          el.classList.toggle('sel', !done && place >= 0);
          el.classList.toggle('ok', done && (solution || (correct && place >= 0)));
          el.classList.toggle('no', done && !correct && place >= 0 && !solution);
          if (place >= 0 || solution) view.raise(el);
          // Nach einer falschen Antwort zählen die Nummern den kürzesten Weg ab
          const number = done && !correct ? shortest.indexOf(id) : place;
          if (number >= 0) marks.push(step(el, number + 1));
        }
        return highlightLabels() + marks.join('');
      });
    if (!done) {
      view.svg.onclick = (event) => {
        const id = event.target.dataset?.region;
        if (!id) return;
        const chosen = answer() ?? [];
        // Noch einmal antippen nimmt das Land und alles danach zurück
        setDraft(chosen.includes(id) ? chosen.slice(0, chosen.indexOf(id)) : [...chosen, id]);
        paint();
      };
    }
    paint();
    return paint;
  },
};
