// Gibt neuen Fragen eine feste Nummer: npm run number
// Die Nummer ist der Platz in der Liste. Deshalb wird nur angehängt, nie gelöscht oder umsortiert.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readData, resolveQuestions } from './validate.js';

const data = readData();
const known = new Set(data.numbers);
const added = [...resolveQuestions(data).keys()].filter((id) => !known.has(id));
const path = fileURLToPath(new URL('../site/data/question-numbers.json', import.meta.url));
writeFileSync(path, `${JSON.stringify([...data.numbers, ...added], null, 2)}\n`);
console.log(`${added.length} neue Nummern vergeben.`);
