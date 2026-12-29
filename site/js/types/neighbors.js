import { isPlural, locate, mapFor, nominative } from '../countries.js';
import mapRegion from './map-region.js';

// Länderfrage: alle Nachbarn auf der Karte antippen.
export default {
  ...mapRegion,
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
};
