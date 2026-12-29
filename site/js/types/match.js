import { $, esc, range } from '../util.js';

// Antwort: je Zeile der Index des zugeordneten Partners oder null.
export default {
  label: 'Zuordnen',
  solutionIn: 'text',
  orderSize: (q) => q.pairs.length,
  isReady: (q, a) => a?.length === q.pairs.length && a.every((x) => x != null),
  isCorrect: (q, a) => a.length === q.pairs.length && a.every((x, i) => x === i),
  solution: (q) => q.pairs.map((p) => p.join(': ')).join(', '),
  describe: (q, a) => a.map((x, i) => `${q.pairs[i][0]}: ${q.pairs[x][1]}`).join(', '),
  check(q, { fail }) {
    for (const side of [0, 1]) {
      if (new Set(q.pairs.map((p) => p[side])).size < q.pairs.length) fail('Begriff kommt in mehreren Paaren vor');
    }
  },

  mount({ q, order, work, done, answer, setDraft, focusCheck }) {
    const rows = range(q.pairs.length);
    const current = () => rows.map((i) => answer()?.[i] ?? null);
    let active = 0;

    const paint = () => {
      const chosen = current();
      if (!done && chosen[active] != null && chosen.includes(null)) active = chosen.indexOf(null);
      const slots = rows
        .map((i) => {
          const value = chosen[i];
          const text = value == null ? null : q.pairs[value][1];
          const ok = value === i;
          const state = done ? (ok ? 'ok' : 'no') : value == null && i === active ? 'sel' : '';
          const shown = done ? `${ok ? '✓' : '✗'} ${text ?? ''}` : (text ?? '…');
          return `<div>${esc(q.pairs[i][0])}<button id="s${i}" class="slot ${text ? 'full' : ''} ${state}" aria-label="${esc(q.pairs[i][0])}: ${esc(text ?? 'noch leer')}" ${done ? 'disabled' : ''}>${esc(shown)}</button></div>`;
        })
        .join('');
      const chips = order
        .filter((o) => !chosen.includes(o))
        .map((o) => `<button class="chip" id="k${o}">${esc(q.pairs[o][1])}</button>`)
        .join('');
      work.innerHTML = `<div class="pair">${slots}</div>${done ? '' : `<div class="chips">${chips}</div>`}`;
      if (done) return;

      for (const i of rows) {
        $(`s${i}`).onclick = () => {
          const next = current();
          next[i] = null;
          active = i;
          setDraft(next);
          paint();
          $(`s${i}`).focus({ preventScroll: true });
        };
      }
      for (const chip of work.querySelectorAll('.chip')) {
        chip.onclick = () => {
          const next = current();
          next[active] = Number(chip.id.slice(1));
          setDraft(next);
          paint();
          const rest = work.querySelector('.chip');
          if (rest) rest.focus({ preventScroll: true });
          else focusCheck();
        };
      }
    };
    paint();
  },
};
