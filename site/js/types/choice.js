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
  check(q, { fail }) {
    if (q.distractors.includes(q.answer)) fail('richtige Antwort steht auch bei den falschen');
  },

  mount({ q, order, work, done, answer, submit }) {
    const all = options(q);
    const content = (o, i) =>
      q.optionImages
        ? `<img class="flag" src="${q.optionImages[o]}" alt="Flagge ${'ABCDEFGH'[i]}">${done ? `<span>${esc(all[o])}</span>` : ''}`
        : esc(all[o]);
    const picture = q.image ? `<img class="flag big-flag" src="${q.image}" alt="Gesuchte Flagge">` : '';
    work.innerHTML = `${picture}<div class="list ${q.optionImages ? 'pictures' : ''}">${order
      .map((o, i) => {
        const state = !done ? '' : o === 0 ? 'ok' : o === answer() ? 'no' : '';
        const badge = { ok: '✓', no: '✗' }[state] ?? 'ABCDEFGH'[i];
        return `<button class="item ${state}" id="i${o}" ${done ? 'disabled' : ''}><b>${badge}</b>${content(o, i)}</button>`;
      })
      .join('')}</div>`;
    for (const o of range(all.length)) $(`i${o}`).onclick = () => submit(o);
  },

  onKey(key, { order }) {
    const i = 'abcdefgh'.includes(key) ? 'abcdefgh'.indexOf(key) : Number(key) - 1;
    if (i in order) $(`i${order[i]}`)?.click();
  },
};
