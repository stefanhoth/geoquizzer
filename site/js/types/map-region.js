import { drawMap } from '../map.js';

// Antwort: Liste der angetippten Gebiete (IDs aus der Kartendatei).
const names = (ids, map) => ids.map((id) => map.regions.find((r) => r.id === id)?.name ?? id).join(', ');

// Sehr schmale Länder: eine Fingerbreite rund um den Tipp mitzählen.
function regionAt(event, q) {
  const at = (x, y) => document.elementFromPoint(x, y)?.dataset?.region;
  if (q.tapTolerancePx) {
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const id = at(
        event.clientX + q.tapTolerancePx * Math.cos(angle),
        event.clientY + q.tapTolerancePx * Math.sin(angle),
      );
      if (q.answers.includes(id)) return id;
    }
  }
  return event.target.dataset?.region;
}

export default {
  label: 'Auf der Karte antippen',
  ownsMap: true,
  solutionIn: 'headline',
  isReady: (q, a) => a?.length === q.answers.length,
  isCorrect: (q, a) => a.length === q.answers.length && a.every((x) => q.answers.includes(x)),
  solution: (q, { map }) => names(q.answers, map),
  describe: (q, a, { map }) => names(a, map),

  mount({ q, map, work, done, answer, setDraft }) {
    const view = drawMap(work, map, q, { selectable: true, done });
    const paint = () =>
      view.paint(({ regionLabel, highlightLabels }) => {
        const chosen = answer() ?? [];
        const labels = view.regions
          .map((el) => {
            const id = el.dataset.region;
            const on = chosen.includes(id);
            const good = q.answers.includes(id);
            el.classList.toggle('sel', !done && on);
            el.classList.toggle('ok', done && good);
            el.classList.toggle('no', done && on && !good);
            if (on || (done && good)) view.raise(el);
            return done && good ? regionLabel(el) : '';
          })
          .join('');
        return highlightLabels() + labels;
      });
    if (!done) {
      view.svg.onclick = (event) => {
        const id = regionAt(event, q);
        if (!id) return;
        const chosen = answer() ?? [];
        if (chosen.includes(id)) setDraft(chosen.filter((x) => x !== id));
        else if (q.answers.length === 1) setDraft([id]);
        else if (chosen.length < q.answers.length) setDraft([...chosen, id]);
        paint();
      };
    }
    paint();
    return paint;
  },
};
