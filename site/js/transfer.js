// Überträgt den Stand als Link auf ein anderes Gerät, ohne Server.
import { loadProgress, saveProgress } from './progress.js';
import { shuffle } from './util.js';

const LINK = '#/stand/';
const VERSION = '1'; // erstes Zeichen im Code, erhöhen, wenn sich das Format ändert

const checksum = (bytes) => bytes.reduce((sum, x) => (sum + x) % 256, 0);

// Je Frage eine Ziffer in der Reihenfolge ihrer Nummern: 0 neu, 1 gesehen, 2 schon richtig beantwortet.
// Fünf Ziffern passen in ein Byte (3⁵ = 243). Das letzte Byte ist eine Prüfsumme.
export function encodeProgress({ seen, correct }, numbers) {
  const [asked, solved] = [new Set(seen), new Set(correct)];
  const digits = numbers.map((id) => (solved.has(id) ? 2 : asked.has(id) ? 1 : 0));
  const bytes = [];
  for (let i = 0; i < digits.length; i += 5) {
    bytes.push(digits.slice(i, i + 5).reduceRight((sum, digit) => sum * 3 + digit, 0));
  }
  while (bytes.at(-1) === 0) bytes.pop();
  const code = btoa(String.fromCharCode(...bytes, checksum(bytes)));
  return VERSION + code.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

// Gibt null zurück, wenn der Code beschädigt ist
export function decodeProgress(code, numbers) {
  if (!/^1[\w-]+$/.test(code)) return null;
  let bytes;
  try {
    bytes = [...atob(code.slice(1).replaceAll('-', '+').replaceAll('_', '/'))].map((c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  const sum = bytes.pop();
  if (sum !== checksum(bytes) || bytes.some((x) => x >= 243)) return null;
  const digits = bytes.flatMap((x) => [1, 3, 9, 27, 81].map((power) => Math.floor(x / power) % 3));
  // Nummern jenseits der Liste kennt nur eine neuere Fassung der App
  const withDigit = (min) => numbers.filter((_, i) => digits[i] >= min);
  return { seen: withDigit(1), correct: withDigit(2) };
}

// Vereinigt beide Stände. Derselbe Link ändert beim zweiten Mal nichts.
export function mergeProgress(own, other) {
  const known = new Set(own.seen);
  // Der Link sagt nicht, wann eine Frage dran war. Neue gelten als älter als die eigenen.
  const added = shuffle(other.seen.filter((id) => !known.has(id)));
  return { seen: [...added, ...own.seen], correct: [...new Set([...own.correct, ...other.correct])] };
}

export const progressLink = (numbers) =>
  location.href.split('#')[0] + LINK + encodeProgress(loadProgress(), numbers);

// Übernimmt den Stand aus der Adresse und gibt die Meldung dazu zurück
export function receiveProgress(numbers) {
  if (!location.hash.startsWith(LINK)) return '';
  const other = decodeProgress(location.hash.slice(LINK.length), numbers);
  history.replaceState(null, '', '#/');
  if (!other) return 'Der Link ist beschädigt oder unvollständig. Übertrage deinen Stand noch einmal.';
  const own = loadProgress();
  const merged = mergeProgress(own, other);
  if (!saveProgress(merged)) return 'Dein Browser kann den Stand nicht speichern. Vielleicht surfst du im privaten Modus.';
  const seen = merged.seen.length - own.seen.length;
  const correct = merged.correct.length - own.correct.length;
  return seen || correct
    ? `Stand übernommen! Neu dabei: ${seen} gesehene und ${correct} richtig beantwortete Aufgaben.`
    : 'Diesen Stand hast du schon, es hat sich nichts geändert.';
}
