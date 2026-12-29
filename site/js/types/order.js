import { $, esc, range } from '../util.js';

// Antwort: Liste der Indizes aus items in der angetippten Reihenfolge.
export default {
  label: 'Sortieren',
  solutionIn: 'work',
  orderSize: (q) => q.items.length,
  isReady: (q, a) => a?.length === q.items.length,
  isCorrect: (q, a) => a.length === q.items.length && a.every((x, i) => x === i),
  solution: (q) => q.items.join(', '),
  describe: (q, a) => a.map((i) => q.items[i]).join(', '),

  mount({ q, order, work, done, answer, setDraft }) {
    const paint = () => {
      const chosen = answer() ?? [];
      work.innerHTML = `<div class="list">${(done ? range(q.items.length) : order)
        .map((o) => {
          const place = chosen.indexOf(o);
          const state = done ? (place === o ? 'ok' : 'no') : place >= 0 ? 'on' : '';
          const badge = done ? o + 1 : place >= 0 ? place + 1 : '';
          const own = done && place >= 0 && place !== o ? ` <small>(bei dir Platz ${place + 1})</small>` : '';
          return `<button class="item ${state}" id="i${o}" ${done ? 'disabled' : ''}><b>${badge}</b><span>${esc(q.items[o])}${own}</span></button>`;
        })
        .join('')}</div>`;
      if (done) return;
      for (const o of order) {
        $(`i${o}`).onclick = () => {
          const list = answer() ?? [];
          setDraft(list.includes(o) ? list.filter((x) => x !== o) : [...list, o]);
          paint();
          $(`i${o}`).focus({ preventScroll: true });
        };
      }
    };
    paint();
  },
};
