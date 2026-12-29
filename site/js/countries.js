// Hilfen für Fragen aus data/countries.json: Namen im Satz, falsche Antworten, Kartenausschnitt, Landwege.

import { editDistance, isTypo, normalize } from './types/text.js';

// Flaggen, die sich fast gleichen, stehen nie zusammen zur Auswahl
const TOO_SIMILAR = [['NL', 'LU']];

// Ländernamen mit Artikel: die Schweiz, der Iran, die USA
const upper = (text) => text[0].toUpperCase() + text.slice(1);
export const isPlural = (c) => c.article === 'plural';
export const nominative = (c) => (c.article ? `${c.article === 'der' ? 'der' : 'die'} ${c.name}` : c.name);
export const genitive = (c) => (c.article ? `${c.article === 'der' ? 'des' : 'der'} ${c.name}` : `von ${c.name}`);
export const fromCountry = (c) =>
  !c.article
    ? `von ${c.name}`
    : isPlural(c)
      ? `von den ${c.name}${c.name.endsWith('e') ? 'n' : ''}`
      : `${c.article === 'der' ? 'vom' : 'von der'} ${c.name}`;
export const toCountry = (c) =>
  c.article ? `in ${c.article === 'der' ? 'den' : 'die'} ${c.name}` : `nach ${c.name}`;

export const locate = (c) =>
  `${upper(nominative(c))} ${isPlural(c) ? 'liegen' : 'liegt'} ${c.location ?? c.category.location}`;

// Länder, die zu einem eingetippten Namen passen, das ähnlichste zuerst. Bis zu zwei falsche Buchstaben (Lybien)
// sind erlaubt, außer wenn sie ein anderes Land ergeben (Gambia, Sambia).
const spellings = (c) => [c.name, ...(c.aliases ?? [])];
const isNamed = (c, text) => spellings(c).some((x) => normalize(x) === normalize(text));
export function countriesNamed(text, countries) {
  const all = [...countries.values()];
  const exact = all.filter((c) => isNamed(c, text));
  if (exact.length) return exact;
  const distance = (c) => Math.min(...spellings(c).map((x) => editDistance(normalize(x), normalize(text))));
  return all
    .filter((c) => spellings(c).some((x) => isTypo(x, text, x.length > 5 ? 2 : 1)))
    .sort((a, b) => distance(a) - distance(b));
}
// Hinweis auf Tippfehler. ids: das je Eingabe erkannte Land
export function spellingNote(texts, ids, countries) {
  const wrong = texts.flatMap((text, i) => (ids[i] && !isNamed(countries.get(ids[i]), text) ? countries.get(ids[i]).name : []));
  return wrong.length ? `Achte auf die Schreibweise: ${wrong.join(', ')}.` : '';
}

// Immer dieselbe Auswahl je Frage, damit Spielstände gültig bleiben
function hash(text) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.codePointAt(0), 16777619);
  h ^= h >>> 15;
  return Math.imul(h, 2246822507) >>> 0;
}
// Drei andere Länder derselben Karte als falsche Antworten
export function otherCountries(q, country, countries, usable = () => true) {
  return [...countries.values()]
    .filter((c) => c.grade && c.id !== country.id && c.category.map === country.category.map && usable(c))
    .filter((c) => !TOO_SIMILAR.some((pair) => pair.includes(c.id) && pair.includes(country.id)))
    .sort((a, b) => hash(q.id + a.id) - hash(q.id + b.id))
    .slice(0, 3);
}

// Ausschnitt um die Länder in focus
export function mapFor(category, countries, focus, highlight) {
  const micro = [...countries.values()].filter((c) => c.micro).map((c) => c.id);
  return { id: category.map, focus, highlight, disabled: micro };
}

// Kommt man von a durch das Land nach b? Nicht, wenn a und b an getrennte Landesteile grenzen,
// zum Beispiel Polen an Kaliningrad und Estland an das übrige Russland.
export function canCross(country, a, b) {
  const { only, shared = [] } = country.exclave ?? {};
  if (!only || shared.includes(a) || shared.includes(b)) return true;
  return only.includes(a) === only.includes(b);
}

// Kürzester Weg über gemeinsame Grenzen, Kleinststaaten ausgenommen
export function shortestRoute(from, to, countries) {
  const queue = [[from]];
  const seen = new Set();
  while (queue.length) {
    const path = queue.shift();
    const [before, here] = path.length > 1 ? path.slice(-2) : [null, from];
    if (here === to) return path;
    const country = countries.get(here);
    for (const next of country.neighbors) {
      const step = `${here}-${next}`;
      if (seen.has(step) || path.includes(next) || countries.get(next).micro) continue;
      if (before && !canCross(country, before, next)) continue;
      seen.add(step);
      queue.push([...path, next]);
    }
  }
  return [];
}
