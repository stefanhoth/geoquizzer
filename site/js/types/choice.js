import { $, esc, range } from '../util.js';

// Antwort: Index in [answer, ...distractors], 0 ist also immer richtig.
const options = (q) => [q.answer, ...q.distractors];

export default {
  label: 'Auswählen',
  instant: true, // Tippen zählt sofort, ohne „Antwort prüfen“
  solutionIn: 'headline',
  orderSize: (q) => options(q).length,
  isReady: (q, a) => a != null,
  isCorrect: (q, a) => a === 0,
  solution: (q) => q.answer,
  describe: (q, a) => options(q)[a],

  mount({ q, order, work, done, answer, submit }) {
    const all = options(q);
    work.innerHTML = `<div class="list">${order
      .map((o, i) => {
        const state = !done ? '' : o === 0 ? 'ok' : o === answer() ? 'no' : '';
        const badge = { ok: '✓', no: '✗' }[state] ?? 'ABCDEFGH'[i];
        return `<button class="item ${state}" id="i${o}" ${done ? 'disabled' : ''}><b>${badge}</b>${esc(all[o])}</button>`;
      })
      .join('')}</div>`;
    for (const o of range(all.length)) $(`i${o}`).onclick = () => submit(o);
  },

  onKey(key, { order }) {
    const i = 'abcdefgh'.includes(key) ? 'abcdefgh'.indexOf(key) : Number(key) - 1;
    if (i in order) $(`i${order[i]}`)?.click();
  },
};
