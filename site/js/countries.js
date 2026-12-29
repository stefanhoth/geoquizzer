// Länderfragen: Aus data/countries.json entstehen Fragen zu Flaggen, Hauptstädten und Nachbarländern.
// IDs: flag:FR, flag:FR:reverse, capital:FR, capital:FR:reverse, capital:FR:text, neighbors:FR

// Welche Karte zu welcher Kategorie gehört
export const MAP_OF = {
  europa: 'europa',
  asien: 'asien',
  afrika: 'afrika',
  nordamerika: 'nordamerika',
  mittelamerika: 'nordamerika',
  suedamerika: 'suedamerika',
  australien: 'australien',
};
const LOCATION = {
  europa: 'in Europa',
  asien: 'in Asien',
  afrika: 'in Afrika',
  nordamerika: 'in Nordamerika',
  mittelamerika: 'in Mittelamerika',
  suedamerika: 'in Südamerika',
  australien: 'in Ozeanien',
};
// Flaggen, die sich fast gleichen, stehen nie zusammen zur Auswahl
const TOO_SIMILAR = [['NL', 'LU']];

// Ländernamen mit Artikel: die Schweiz, der Iran, die USA
const upper = (text) => text[0].toUpperCase() + text.slice(1);
const isPlural = (c) => c.article === 'plural';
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

const locate = (c) =>
  `${upper(nominative(c))} ${isPlural(c) ? 'liegen' : 'liegt'} ${c.location ?? LOCATION[c.category]}`;

// Immer dieselbe Auswahl je Frage, damit Spielstände gültig bleiben
function hash(text) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.codePointAt(0), 16777619);
  h ^= h >>> 15;
  return Math.imul(h, 2246822507) >>> 0;
}
function otherCountries(q, country, countries, usable) {
  const map = MAP_OF[country.category];
  return [...countries.values()]
    .filter((c) => c.grade && c.id !== country.id && MAP_OF[c.category] === map && usable(c))
    .filter((c) => !TOO_SIMILAR.some((pair) => pair.includes(c.id) && pair.includes(country.id)))
    .sort((a, b) => hash(q.id + a.id) - hash(q.id + b.id))
    .slice(0, 3);
}

const flagImage = (c) => `flags/${c.id.toLowerCase()}.svg`;

const DERIVE = {
  flag(q, country, countries) {
    const others = otherCountries(q, country, countries, () => true);
    const capital = country.capital ? `, die Hauptstadt ist ${country.capital}` : '';
    const base = {
      answer: country.name,
      distractors: others.map((c) => c.name),
      explanation: `${locate(country)}${capital}.`,
    };
    if (q.ask === 'flag') {
      return {
        ...base,
        prompt: `Welche Flagge gehört ${country.article === 'der' ? 'zum' : isPlural(country) ? 'zu den' : country.article ? 'zur' : 'zu'} ${country.name}${isPlural(country) && country.name.endsWith('e') ? 'n' : ''}?`,
        optionImages: [country, ...others].map(flagImage),
      };
    }
    return { ...base, prompt: 'Zu welchem Land gehört diese Flagge?', image: flagImage(country) };
  },

  capital(q, country, countries) {
    const others = otherCountries(q, country, countries, (c) => c.capital);
    const explanation = [`${locate(country)}, die Hauptstadt ist ${country.capital}.`, country.note]
      .filter(Boolean)
      .join(' ');
    if (q.ask === 'country') {
      return {
        prompt: `Zu welchem Land gehört die Hauptstadt ${country.capital}?`,
        answer: country.name,
        distractors: others.map((c) => c.name),
        explanation,
      };
    }
    const prompt = `Wie heißt die Hauptstadt ${genitive(country)}?`;
    if (q.input === 'text') {
      return { prompt, answers: [country.capital, ...(country.capitalAliases ?? [])], explanation };
    }
    return { prompt, answer: country.capital, distractors: others.map((c) => c.capital), explanation };
  },

  neighbors(q, country, countries) {
    const all = country.neighbors
      .map((id) => countries.get(id))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const large = all.filter((c) => !c.micro);
    const micro = all.filter((c) => c.micro).map((c) => c.name);
    const hint = [large.length === 2 ? 'Tippe beide an.' : `Tippe alle ${large.length} an.`];
    if (micro.length) hint.push('Sehr kleine Staaten zählen hier nicht.');
    return {
      prompt: `Welche Nachbarländer ${isPlural(country) ? 'haben' : 'hat'} ${nominative(country)}${country.overseas ? ' in Europa' : ''}?`,
      hint: hint.join(' '),
      answers: large.map((c) => c.id),
      explanation: [
        `${locate(country)}${country.capital ? `, die Hauptstadt ist ${country.capital}` : ''}.`,
        micro.length ? `Sehr kleine Nachbarn: ${micro.join(', ')}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      map: { ...mapFor(country.category, countries, [country.id], [country.id]), margin: country.mapMargin },
    };
  },

  route(q, _, countries) {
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
      map: mapFor(q.category.id, countries, path, [q.from, q.to]),
    };
  },
};

function mapFor(category, countries, focus, highlight) {
  const micro = [...countries.values()].filter((c) => c.micro).map((c) => c.id);
  return { id: MAP_OF[category], focus, highlight, disabled: micro };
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

// Alle Fragen, die sich aus den Länderdaten ergeben
function generate(countries) {
  const list = [];
  for (const c of countries.values()) {
    if (!c.grade) continue;
    const add = (type, suffix, extra = {}) =>
      list.push({ id: `${type}:${c.id}${suffix}`, type, grade: c.grade, country: c.id, ...extra });
    add('flag', '');
    add('flag', ':reverse', { ask: 'flag' });
    // „Mexiko-Stadt“ verrät das Land schon
    if (c.capital && !c.capital.includes(c.name)) {
      add('capital', '');
      add('capital', ':reverse', { ask: 'country' });
      add('capital', ':text', { input: 'text' });
    }
    const large = c.neighbors.filter((id) => !countries.get(id).micro);
    if (large.length > 1 && large.length < 9 && !c.skipNeighbors) add('neighbors', '');
  }
  return list;
}

// Führt geschriebene und erzeugte Fragen zu einem Katalog zusammen: Map von ID zu Frage
export function buildQuestions({ categories, files, countries: countryList }) {
  const countries = new Map(countryList.map((c) => [c.id, c]));
  const category = (id) => categories.find((c) => c.id === id);
  const questions = new Map();
  const add = (q) => {
    const derive = DERIVE[q.type];
    const full = derive ? { ...q, ...derive(q, countries.get(q.country), countries) } : q;
    // „Washington, D.C.“ am Satzende bekommt keinen zweiten Punkt
    questions.set(q.id, { ...full, explanation: full.explanation.replace(/\.\.( |$)/, '.$1') });
  };
  for (const file of files) {
    for (const q of file.questions) add({ ...q, category: category(file.category) });
  }
  for (const q of generate(countries)) add({ ...q, category: category(countries.get(q.country).category) });
  return questions;
}
