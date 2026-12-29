import { genitive, isPlural, locate, mapFor, nominative } from '../countries.js';
import { drawMap } from '../map.js';
import { $, esc, range } from '../util.js';
import { isTypo, normalize } from './text.js';

// Länderfrage: alle Nachbarn nennen. Antwort: Liste der Eingaben, die Reihenfolge ist egal.
const spellings = (c) => [c.name, ...(c.aliases ?? [])];
const nameOf = (id, q) => q.countries.get(id).name;

// Gesuchte Länder, die zur Eingabe passen. Bis zu zwei falsche Buchstaben (Lybien) sind
// erlaubt, außer wenn sie ein anderes Land ergeben (Gambia, Sambia).
function candidates(q, text) {
  const exact = (c) => spellings(c).some((x) => normalize(x) === normalize(text));
  const wanted = q.answers.map((id) => q.countries.get(id));
  if (wanted.some(exact)) return wanted.filter(exact);
  if ([...q.countries.values()].some(exact)) return [];
  return wanted.filter((c) => spellings(c).some((x) => isTypo(x, text, x.length > 5 ? 2 : 1)));
}

// Je Eingabe das genannte Nachbarland oder undefined. Mehrdeutiges („Kongo“) kommt zuletzt dran.
function named(q, a) {
  const found = a.map((text) => candidates(q, text).map((c) => c.id));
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
  isReady: (q, a) => Boolean(a?.some((text) => normalize(text ?? ''))),
  isCorrect: (q, a) => named(q, a.map((text) => text ?? '')).filter(Boolean).length === q.answers.length,
  solution: (q) => q.answers.map((id) => nameOf(id, q)).join(', '),
  describe: (q, a) => a.filter((text) => text?.trim()).join(', '),
  note(q, a, correct) {
    const ids = named(q, a);
    const typos = ids.filter((id, i) => id && !spellings(q.countries.get(id)).some((x) => normalize(x) === normalize(a[i])));
    return correct && typos.length ? `Achte auf die Schreibweise: ${typos.map((id) => nameOf(id, q)).join(', ')}.` : '';
  },

  mount({ q, map, work, control, done, answer, setDraft, check, focusCheck }) {
    const fields = range(q.answers.length);
    const texts = () => fields.map((i) => answer()?.[i] ?? '');
    if (!done || answer()) {
      const ids = done ? named(q, texts()) : [];
      control.innerHTML = `<div class="names">${fields
        .map((i) => {
          const state = !done ? '' : ids[i] ? 'ok' : 'no';
          return `<input id="n${i}" class="typed ${state}" aria-label="Nachbarland ${i + 1}" placeholder="${done ? '–' : `Land ${i + 1}`}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${i === fields.length - 1 ? 'done' : 'next'}" maxlength="40" value="${esc(texts()[i])}" ${done ? 'disabled' : ''}>`;
        })
        .join('')}</div>`;
    }
    if (!done) {
      for (const i of fields) {
        $(`n${i}`).oninput = () => setDraft(fields.map((j) => $(`n${j}`).value));
        $(`n${i}`).onkeydown = (event) => {
          if (event.key !== 'Enter' || event.isComposing) return;
          event.preventDefault();
          if (i < fields.length - 1) $(`n${i + 1}`).focus();
          else if (texts().every((text) => text.trim())) check();
          else focusCheck();
        };
      }
    }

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
