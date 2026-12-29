import { isPlural, locate, otherCountries } from '../countries.js';
import choice from './choice.js';

const image = (c) => `flags/${c.id.toLowerCase()}.svg`;
const belongsTo = (c) => {
  if (isPlural(c)) return `zu den ${c.name}${c.name.endsWith('e') ? 'n' : ''}`;
  return `${{ der: 'zum', die: 'zur' }[c.article] ?? 'zu'} ${c.name}`;
};

// Länderfrage: „ask“ bestimmt, ob das Land oder die Flagge gesucht ist.
export default {
  ...choice,
  label: 'Flaggen',
  variants: () => [{}, { suffix: ':reverse', ask: 'flag' }],

  derive(q, { country, countries }) {
    const others = otherCountries(q, country, countries);
    const capital = country.capital ? `, die Hauptstadt ist ${country.capital}` : '';
    return {
      answer: country.name,
      distractors: others.map((c) => c.name),
      explanation: `${locate(country)}${capital}.`,
      ...(q.ask === 'flag'
        ? { prompt: `Welche Flagge gehört ${belongsTo(country)}?`, optionImages: [country, ...others].map(image) }
        : { prompt: 'Zu welchem Land gehört diese Flagge?', image: image(country) }),
    };
  },
};
