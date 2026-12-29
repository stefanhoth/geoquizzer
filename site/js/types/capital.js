import { genitive, locate, otherCountries } from '../countries.js';
import choice from './choice.js';
import text from './text.js';

// Länderfrage: auswählen oder, mit input: "text", eintippen.
const by =
  (method) =>
  (q, ...rest) =>
    (q.input === 'text' ? text : choice)[method]?.(q, ...rest);

export default {
  label: 'Hauptstädte',
  // „Mexiko-Stadt“ verrät das Land schon
  variants: ({ name, capital }) =>
    capital && !capital.includes(name)
      ? [{}, { suffix: ':reverse', ask: 'country' }, { suffix: ':text', input: 'text' }]
      : [],

  derive(q, { country, countries }) {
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

  solutionIn: 'headline',
  isInstant: (q) => q.input !== 'text',
  orderSize: by('orderSize'),
  isReady: by('isReady'),
  isCorrect: by('isCorrect'),
  solution: by('solution'),
  describe: by('describe'),
  note: by('note'),
  mount: (context) => (context.q.input === 'text' ? text : choice).mount(context),
  onKey(key, context) {
    if (context.q.input !== 'text') choice.onKey(key, context);
  },
};
