import { countriesNamed, genitive, isPlural, locate, mapFor, nominative, spellingNote } from '../countries.js';
import { drawMap } from '../map.js';
import { nameFields } from './name-fields.js';
import { normalize } from './text.js';

// Länderfrage: alle Nachbarn nennen. Antwort: Liste der Eingaben, die Reihenfolge ist egal.
const nameOf = (id, q) => q.countries.get(id).name;

// Je Eingabe das genannte Nachbarland oder undefined. Mehrdeutiges („Kongo“) kommt zuletzt dran.
function named(q, a) {
  const found = a.map((text) =>
    countriesNamed(text, q.countries)
      .map((c) => c.id)
      .filter((id) => q.answers.includes(id)),
  );
  const result = [];
  for (const i of [...found.keys()].sort((x, y) => found[x].length - found[y].length)) {
    result[i] = found[i].find((id) => !result.includes(id));
  }
  return result;
}

export default {
  label: 'Nachbarländer',
  variants(country, countries) {
    const large = country.neighbors.filter((id) => !countries.get(id).micro).length;
    return large > 1 && large < 9 && !country.skipNeighbors ? [{}] : [];
  },

  derive(q, { country, countries }) {
    const all = country.neighbors
      .map((id) => countries.get(id))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const large = all.filter((c) => !c.micro);
    const micro = all.filter((c) => c.micro).map((c) => c.name);
    // Sonst sucht man die Grenze auf der Karte vergeblich, etwa zwischen Ägypten und dem Westjordanland
    const parts = large
      .filter((c) => c.exclave?.only.includes(country.id))
      .map((c) => `Der angrenzende Landesteil ${genitive(c)} heißt ${c.exclave.name}.`);
    const hint = [large.length === 2 ? 'Nenne beide.' : `Nenne alle ${large.length}. Die Reihenfolge ist egal.`];
    if (micro.length) hint.push('Sehr kleine Staaten zählen hier nicht.');
    return {
      prompt: `Welche Nachbarländer ${isPlural(country) ? 'haben' : 'hat'} ${nominative(country)}${country.overseas ? ' in Europa' : ''}?`,
      hint: hint.join(' '),
      answers: large.map((c) => c.id),
      countries,
      explanation: [
        `${locate(country)}${country.capital ? `, die Hauptstadt ist ${country.capital}` : ''}.`,
        ...parts,
        micro.length ? `Sehr kleine Nachbarn: ${micro.join(', ')}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      map: { ...mapFor(country.category, countries, [country.id], [country.id]), margin: country.mapMargin },
    };
  },

  ownsMap: true,
  solutionIn: 'headline',
  isReady: (q, a) => Boolean(a?.some((text) => normalize(text))),
  isCorrect: (q, a) => named(q, a).filter(Boolean).length === q.answers.length,
  solution: (q) => q.answers.map((id) => nameOf(id, q)).join(', '),
  describe: (q, a) => a.filter((text) => text.trim()).join(', '),
  note: (q, a, correct) => (correct ? spellingNote(a, named(q, a), q.countries) : ''),

  mount(context) {
    const { q, map, work, done, answer } = context;
    nameFields(context, { count: q.answers.length, states: named(q, answer() ?? []) });

    // Erst die Lösung zeigt auf der Karte, wer die Nachbarn sind
    const view = drawMap(work, map, q, { selectable: done, done });
    const neighbors = view.regions.filter((el) => q.answers.includes(el.dataset.region));
    for (const el of neighbors) {
      el.classList.add('ok');
      view.raise(el);
    }
    const paint = () =>
      view.paint(({ regionLabel, highlightLabels }) => highlightLabels() + neighbors.map(regionLabel).join(''));
    paint();
    return paint;
  },
};
