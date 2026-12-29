import { $, esc } from '../util.js';

export const normalize = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/^(der|die|das)\s+/, '')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

export function editDistance(a, b) {
  let previous = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] !== b[j - 1]));
    }
    previous = row;
  }
  return previous[b.length];
}

// Höchstens so viele Buchstaben falsch, bei kurzen Wörtern keiner
export const isTypo = (expected, text, letters = 1) =>
  normalize(expected).length > 4 && editDistance(normalize(expected), normalize(text)) <= letters;

const matches = (q, a) => q.answers.some((x) => normalize(x) === normalize(a));
const almost = (q, a) => !q.exact && q.answers.some((x) => isTypo(x, a));

export default {
  label: 'Eintippen',
  solutionIn: 'headline',
  isReady: (q, a) => a != null && normalize(a).length > 0,
  isCorrect: (q, a) => matches(q, a) || almost(q, a),
  solution: (q) => q.answers[0],
  describe: (q, a) => a,
  note: (q, a, correct) =>
    correct && !matches(q, a) ? `Achte auf die Schreibweise: ${q.answers[0]}.` : '',
  check(q, { fail }) {
    if (q.answers.some((a) => !normalize(a))) fail('Antwort ohne Buchstaben oder Ziffern');
  },

  mount({ control, done, correct, answer, setDraft, check }) {
    if (done && answer() == null) return;
    control.innerHTML = `<form><input id="answer" name="answer" aria-label="Deine Antwort" placeholder="Deine Antwort" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" maxlength="40" value="${esc(answer() ?? '')}" class="typed ${done ? (correct ? 'ok' : 'no') : ''}" ${done ? 'disabled' : ''}></form>`;
    $('answer').oninput = (e) => setDraft(e.target.value);
    control.firstChild.onsubmit = (e) => {
      e.preventDefault();
      check();
    };
  },
};
