// Merkt sich im Browser, welche Fragen gestellt und welche schon einmal richtig beantwortet wurden.
import { load, save } from './store.js';

const ids = (key) => {
  const list = load(key);
  return Array.isArray(list) ? list : [];
};

// seen: gestellte Fragen (IDs), die älteste zuerst. correct: mindestens einmal richtig beantwortet
export const loadProgress = () => ({ seen: ids('seen'), correct: ids('correct') });

export const saveProgress = ({ seen, correct }) => save('seen', seen) && save('correct', correct);
export const markSeen = (id) => save('seen', [...ids('seen').filter((x) => x !== id), id]);
export const markCorrect = (id) => save('correct', [...new Set([...ids('correct'), id])]);
