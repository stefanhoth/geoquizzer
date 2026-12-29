import choice from './choice.js';
import text from './text.js';

// Länderfrage: auswählen oder, mit input: "text", eintippen.
const by =
  (method) =>
  (q, ...rest) =>
    (q.input === 'text' ? text : choice)[method]?.(q, ...rest);

export default {
  label: 'Hauptstädte',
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
