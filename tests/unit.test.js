import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createProjection, distanceKm } from '../site/js/projection.js';
import { TYPES } from '../site/js/types/index.js';
import { canCross, shortestRoute } from '../site/js/countries.js';
import { pickMix } from '../site/js/mix.js';
import { decodeProgress, encodeProgress, mergeProgress } from '../site/js/transfer.js';
import { readData, resolveQuestions, validate } from '../tools/validate.js';

const near = (actual, expected, tolerance) =>
  actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) <= tolerance, `${actual} statt ${expected}`));

test('Katalog ist gültig', () => assert.deepEqual(validate(readData()), []));

test('Prüfung findet typische Fehler', () => {
  const broken = (change) => {
    const data = readData();
    const find = (file, type) => data.files.get(file).questions.find((q) => q.type === type);
    change(data, find);
    return validate(data).join('\n');
  };
  assert.match(broken((d, f) => (f('deutschland', 'choice').answr = 'x')), /answr/);
  assert.match(broken((d) => (d.catalog.categories[1].map = 'atlantis')), /atlantis .* gibt es nicht/);
  assert.match(broken((d, f) => delete f('deutschland', 'text').answers), /answers/);
  assert.match(broken((d, f) => (f('afrika', 'map-region').answers = ['XX'])), /XX fehlt/);
  assert.match(broken((d, f) => (f('afrika', 'map-pin').target.position = [-100, 60])), /außerhalb/);
  assert.match(broken((d, f) => (f('afrika', 'map-pin').target.line = [[10, 0], [20, 0]])), /nicht an der Linie/);
  assert.match(broken((d) => d.countries.countries[0].neighbors.pop()), /nicht auf beiden Seiten/);
  assert.match(broken((d, f) => (f('europa', 'route').to = 'IS')), /mindestens ein Land/);
  assert.match(broken((d) => d.files.get('asien').questions.push(d.files.get('asien').questions[0])), /ID gibt es schon/);
  assert.match(broken((d) => d.numbers.pop()), /hat noch keine Nummer/);
  assert.match(broken((d) => d.numbers.push(d.numbers[0])), /doppelt/);
});

test('Vergebene Fragennummern ändern sich nie', () => {
  // Schlägt das fehl, wurde question-numbers.json umsortiert oder gekürzt. Bitte rückgängig machen, nicht den Wert anpassen.
  const first = readData().numbers.slice(0, 1098);
  assert.equal(createHash('sha256').update(first.join()).digest('hex'), 'cbbe8460b94a6b5ec084c611fa69f7804cfacae93ee1f6e2f445c35ee0015280');
});

test('Projektionen rechnen hin und zurück', () => {
  for (const [definition, points] of [
    [{ type: 'lambert', center: [10.5, 51] }, [[8.68, 50.11], [2.17, 41.39], [30.5, 50.4]]],
    [{ type: 'lambert', center: [-95, 42] }, [[-74, 40.71], [-99, 19.4]]],
    [{ type: 'naturalEarth', scale: 360 }, [[151.2, -33.9], [-70, 10], [0, 0]]],
  ]) {
    const projection = createProjection(definition);
    for (const point of points) near(projection.toGeo(projection.toMap(point)), point, 0.001);
  }
  near(createProjection({ type: 'lambert', center: [10.5, 51] }).toMap([8.68, 50.11]), [-130, 97], 1);
});

test('Entfernung Berlin–München', () => near([distanceKm([13.4, 52.52], [11.58, 48.14])], [504], 3));

test('Eintippen: Schreibweisen und Tippfehler', () => {
  const { isCorrect } = TYPES.text;
  const groenland = { answers: ['Grönland'] };
  for (const a of ['Grönland', 'groenland', ' GRÖNLAND ', 'das Grönland', 'Grönlnd']) assert.ok(isCorrect(groenland, a), a);
  assert.ok(!isCorrect(groenland, 'Island'));
  assert.ok(!isCorrect({ answers: ['Main'], exact: true }, 'Mein'));
  assert.ok(isCorrect({ answers: ['Nil'] }, 'der Nil'));
  assert.ok(isCorrect({ answers: ['16'] }, '16'));
});

test('Übrige Fragetypen', () => {
  assert.ok(TYPES.choice.isCorrect({}, 0) && !TYPES.choice.isCorrect({}, 1));
  const region = { answers: ['DK', 'PL'] };
  assert.ok(TYPES['map-region'].isCorrect(region, ['PL', 'DK']));
  assert.ok(!TYPES['map-region'].isCorrect(region, ['PL', 'FR']));
  assert.ok(!TYPES['map-region'].isReady(region, ['PL']));
  const pin = { target: { name: 'Leipzig', position: [12.37, 51.34] }, toleranceKm: 80 };
  assert.ok(TYPES['map-pin'].isCorrect(pin, [12, 51]) && !TYPES['map-pin'].isCorrect(pin, [8, 51]));
  const range = { target: { name: 'Anden', position: [-70, -20], line: [[-72, 5], [-70, -20], [-72, -50]] }, toleranceKm: 300 };
  for (const a of [[-72, 5], [-71, -35], [-69, -10]]) assert.ok(TYPES['map-pin'].isCorrect(range, a), `${a}`);
  assert.ok(!TYPES['map-pin'].isCorrect(range, [-60, -20]) && !TYPES['map-pin'].isCorrect(range, [-72, 10]));
  const order = { items: ['a', 'b', 'c'] };
  assert.ok(TYPES.order.isCorrect(order, [0, 1, 2]) && !TYPES.order.isCorrect(order, [0, 2, 1]));
  const match = { pairs: [['a', '1'], ['b', '2']] };
  assert.ok(TYPES.match.isCorrect(match, [0, 1]) && !TYPES.match.isCorrect(match, [1, 0]));
  assert.ok(!TYPES.match.isReady(match, [0, null]));
});

test('Landweg', () => {
  const data = readData();
  const questions = resolveQuestions(data);
  const { isCorrect, note } = TYPES.route;
  const q = questions.get('europa-landweg-estland-deutschland');
  assert.ok(isCorrect(q, ['Lettland', 'Litauen', 'Polen']));
  assert.ok(isCorrect(q, ['Polen', 'Letland', 'Littauen', '']), 'andere Reihenfolge, Tippfehler');
  assert.match(note(q, ['Polen', 'Letland', 'Littauen']), /Schreibweise: Lettland, Litauen\.$/);
  assert.ok(isCorrect(q, ['Estland', 'Lettland', 'Weißrussland', 'Polen', 'Deutschland']), 'mit Start und Ziel');
  assert.ok(isCorrect(q, ['Tschechien', 'Ukraine', 'Lettland', 'Slowakei', 'Belarus']), 'Umwege zählen auch');
  assert.ok(!isCorrect(q, ['Lettland', 'Polen']) && !isCorrect(q, ['Lettland', 'Litauen']) && !isCorrect(q, ['Deutschland']));
  assert.match(note(q, ['Lettland', 'Polen']), /Nach Lettland fehlt die Verbindung nach Deutschland/);
  assert.match(note(q, ['Lettland', 'Litauen', 'Polen', 'Spanien']), /Nicht auf deinem Weg: Spanien/);
  assert.match(note(q, ['Lettland', 'Quatsch']), /„Quatsch“ kenne ich nicht/);
  // Kaliningrad hat keine Landverbindung zum übrigen Russland
  assert.ok(!isCorrect(q, ['Russland', 'Polen']));
  assert.match(note(q, ['Russland', 'Polen']), /Kaliningrad/);
  // „Kongo“ steht für beide Staaten, hier passt nur einer
  assert.ok(isCorrect(questions.get('afrika-landweg-kenia-namibia'), ['Uganda', 'Kongo', 'Angola']));
  // Jeder mögliche Weg zählt, auch mit Umwegen und in anderer Reihenfolge
  for (const r of questions.values()) {
    if (r.type !== 'route') continue;
    let ways = 0;
    const walk = (path) => {
      const country = r.countries.get(path.at(-1));
      for (const next of country.neighbors) {
        if (path.includes(next) || (path.length > 1 && !canCross(country, path.at(-2), next))) continue;
        if (next !== r.to) {
          if (path.length < r.solutionPath.length + 3) walk([...path, next]);
          continue;
        }
        const names = path.slice(1).map((id) => r.countries.get(id).name);
        assert.ok(isCorrect(r, names.reverse()), `${r.id}: ${names}`);
        ways++;
      }
    };
    walk([r.from]);
    assert.ok(ways > 1, r.id);
  }
  const { countries } = q;
  assert.ok(canCross(countries.get('RU'), 'PL', 'LT') && !canCross(countries.get('RU'), 'PL', 'LV'));
  assert.deepEqual(shortestRoute('FR', 'DK', countries), ['FR', 'DE', 'DK']);
  assert.deepEqual(shortestRoute('FR', 'IS', countries), []);
});

test('Erzeugte Länderfragen', () => {
  const questions = resolveQuestions(readData());
  assert.equal(questions.get('capital:CH').prompt, 'Wie heißt die Hauptstadt der Schweiz?');
  assert.equal(questions.get('capital:IQ').prompt, 'Wie heißt die Hauptstadt des Irak?');
  assert.equal(questions.get('flag:NL:reverse').prompt, 'Welche Flagge gehört zu den Niederlanden?');
  assert.deepEqual([...questions.get('neighbors:CH').answers].sort(), ['AT', 'DE', 'FR', 'IT']);
  assert.ok(TYPES.capital.isCorrect(questions.get('capital:UA:text'), 'Kiew'));
});

test('Nachbarländer eintippen', () => {
  const questions = resolveQuestions(readData());
  const { isCorrect, isReady, note } = TYPES.neighbors;
  const egypt = questions.get('neighbors:EG');
  assert.ok(isCorrect(egypt, ['sudan', 'Gazastreifen', 'Lybien', 'Israel']), 'Reihenfolge, anderer Name, Tippfehler');
  assert.match(note(egypt, ['sudan', 'Gazastreifen', 'Lybien', 'Israel'], true), /Schreibweise: Libyen\.$/);
  assert.ok(!isCorrect(egypt, ['Sudan', 'Sudan', 'Libyen', 'Israel']), 'doppelt');
  assert.ok(!isCorrect(egypt, ['Sudan', '', 'Libyen', 'Israel']));
  assert.ok(isReady(egypt, ['', 'Sudan', '', '']) && !isReady(egypt, ['', ' ', '', '']) && !isReady(egypt, null));
  // Sambia und Gambia trennt nur ein Buchstabe
  assert.ok(!isCorrect(questions.get('neighbors:BW'), ['Namibia', 'Südafrika', 'Gambia', 'Simbabwe']));
  // Beide Kongos in beliebiger Reihenfolge, einer davon mit Kurznamen
  for (const pair of [['Kongo', 'DR Kongo'], ['Republik Kongo', 'Kongo']]) {
    assert.ok(isCorrect(questions.get('neighbors:AO'), [...pair, 'Namibia', 'Sambia']), pair.join());
  }
  assert.match(egypt.explanation, /Landesteil von Palästina heißt Gazastreifen/);
  // Jede Musterlösung zählt
  for (const q of questions.values()) {
    if (q.type === 'neighbors') assert.ok(isCorrect(q, q.answers.map((id) => q.countries.get(id).name)), q.id);
  }
});

test('Mischung verteilt die Aufgabenarten und wiederholt kein Land', () => {
  const questions = resolveQuestions(readData());
  const mix = pickMix([...questions.values()], 40).map((id) => questions.get(id));
  assert.equal(mix.length, 40);
  for (const type of Object.keys(TYPES)) assert.equal(mix.filter((q) => q.type === type).length, 4, type);
  const countries = mix.filter((q) => q.country).map((q) => `${q.type}:${q.country}`);
  assert.equal(new Set(countries).size, countries.length);
});

test('Mischung nimmt erst neue Fragen, dann die ältesten', () => {
  const list = [...resolveQuestions(readData()).values()].filter((q) => q.category.id === 'afrika');
  const topic = (id) => id.replace(/:(reverse|text)$/, '');
  const topics = new Set(list.map((q) => topic(q.id)));
  const seen = [];
  while (seen.length + 20 <= topics.size) seen.push(...pickMix(list, 20, seen));
  assert.equal(new Set(seen.map(topic)).size, seen.length, 'auch keine Varianten derselben Frage');

  const pins = list.filter((q) => q.type === 'map-pin');
  const ids = pins.map((q) => q.id);
  assert.deepEqual(pickMix(pins, 2, ids).sort(), ids.slice(0, 2).sort(), 'alles gestellt: die ältesten zuerst');
  assert.ok(pickMix(pins, 1, ids.slice(1)).includes(ids[0]));
  assert.equal(pickMix(pins, 40, ids).length, pins.length);
});

test('Stand als Code: hin und zurück, Beschädigtes fällt auf', () => {
  const { numbers } = readData();
  for (const seen of [[], numbers.slice(0, 1), numbers.filter((_, i) => i % 7 === 0), numbers]) {
    const progress = { seen, correct: seen.filter((_, i) => i % 2) };
    const code = encodeProgress(progress, numbers);
    assert.deepEqual(decodeProgress(code, numbers), progress);
    // Später angehängte Fragen ändern an alten Links nichts
    assert.deepEqual(decodeProgress(code, [...numbers, 'neu-1', 'neu-2']), progress);
  }
  const full = encodeProgress({ seen: numbers, correct: numbers }, numbers);
  assert.ok(full.length < 350, `${full.length} Zeichen`);
  assert.equal(decodeProgress(encodeProgress({ seen: numbers, correct: [] }, numbers), numbers.slice(0, 9)).seen.length, 9);
  for (const broken of ['', '1', 'x', full.slice(0, -40), `2${full.slice(1)}`, `${full}.`]) {
    assert.equal(decodeProgress(broken, numbers), null, broken);
  }
});

test('Stände zusammenführen', () => {
  const own = { seen: ['a', 'b'], correct: ['a'] };
  const merged = mergeProgress(own, { seen: ['b', 'c'], correct: ['b'] });
  assert.deepEqual(merged, { seen: ['c', 'a', 'b'], correct: ['a', 'b'] });
  assert.deepEqual(mergeProgress(merged, { seen: ['b', 'c'], correct: ['b'] }), merged, 'zweimal derselbe Link');
});
