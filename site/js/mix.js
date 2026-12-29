// Stellt eine Runde zusammen und merkt sich, was schon gestellt wurde.
import { load, save } from './store.js';
import { shuffle } from './util.js';

// Fragen, die dasselbe Wissen prüfen: Flagge → Land und Land → Flagge
const topic = (q) => (q.country ? `${q.type}:${q.country}` : q.id);

// Gestellte Fragen (IDs), die älteste zuerst
export const loadSeen = () => {
  const seen = load('seen');
  return Array.isArray(seen) ? seen : [];
};
export const markSeen = (id) => save('seen', [...loadSeen().filter((x) => x !== id), id]);

export const matchingQuestions = (questions, { categories, types }) =>
  [...questions.values()].filter((q) => categories.includes(q.category.id) && types.includes(q.type));

// Nimmt zuerst neue Fragen, dann andere Varianten schon gestellter, zuletzt Wiederholungen, die älteste zuerst.
// Verteilt gleichmäßig über die Aufgabenarten, sonst gäbe es fast nur Länderfragen.
// Jedes Land kommt je Aufgabenart höchstens einmal vor.
export function pickMix(list, size, seen = []) {
  const askedAt = new Map(seen.map((id, i) => [id, i]));
  const seenTopics = new Set(list.filter((q) => askedAt.has(q.id)).map(topic));
  const tiers = [[], [], []];
  for (const q of shuffle(list)) tiers[askedAt.has(q.id) ? 2 : seenTopics.has(topic(q)) ? 1 : 0].push(q);
  tiers[2].sort((a, b) => askedAt.get(a.id) - askedAt.get(b.id));

  const picked = new Map(); // Thema → ID
  for (const tier of tiers) {
    let queues = shuffle([...Map.groupBy(tier, (q) => q.type).values()]);
    while (queues.length && picked.size < size) {
      for (const queue of queues) {
        let q = queue.shift();
        while (q && picked.has(topic(q))) q = queue.shift();
        if (q && picked.size < size) picked.set(topic(q), q.id);
      }
      queues = queues.filter((queue) => queue.length);
    }
  }
  return shuffle([...picked.values()]);
}
