import { drawMap } from '../map.js';
import { distanceKm } from '../projection.js';

// Antwort: [Längengrad, Breitengrad]
const offset = (q, a) => distanceKm(a, q.target.position);

export default {
  label: 'Nadel setzen',
  ownsMap: true,
  solutionIn: 'map',
  hint: (q) => `Setze die Nadel. Bis ${q.toleranceKm} km daneben zählt als richtig.`,
  isReady: (q, a) => a != null,
  isCorrect: (q, a) => offset(q, a) <= q.toleranceKm,
  solution: (q) => q.target.name,
  describe: (q, a) => `${offset(q, a)} km daneben`,
  note: (q, a) => `Deine Nadel war ${offset(q, a)} km entfernt.`,

  mount({ q, map, work, done, correct, answer, setDraft }) {
    const view = drawMap(work, map, q, { done });
    const paint = () =>
      view.paint(({ label, pin, target }) => {
        const [x, y] = view.projection.toMap(q.target.position);
        // Bei der Lambert-Projektion entspricht 1 Einheit 1 km; auf der Weltkarte ist der Kreis eine Näherung.
        const radius = q.toleranceKm * view.unitsPerKm;
        const goal = done ? target(x, y, radius) + label(x, y + 22 * view.unit(), q.target.name) : '';
        const own = answer()
          ? pin(...view.projection.toMap(answer()), done && !correct ? '#d43d2a' : '#ffcf33')
          : '';
        return goal + own;
      });
    if (!done) {
      view.svg.onclick = (event) => {
        const [lon, lat] = view.projection.toGeo(view.pointAt(event));
        if (![lon, lat].every(Number.isFinite) || Math.abs(lon) > 540 || Math.abs(lat) > 90) return;
        setDraft([lon, lat].map((v) => Math.round(v * 1000) / 1000));
        paint();
      };
    }
    paint();
    return paint;
  },
};
