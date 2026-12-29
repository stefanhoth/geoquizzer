import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjection, distanceKm } from '../site/js/projection.js';
import { TYPES } from '../site/js/types/index.js';
import { readData, validate } from '../tools/validate.js';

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
  assert.match(broken((d, f) => delete f('deutschland', 'text').answers), /answers/);
  assert.match(broken((d, f) => (f('afrika', 'map-region').answers = ['XX'])), /XX fehlt/);
  assert.match(broken((d, f) => (f('afrika', 'map-pin').target.position = [-100, 60])), /außerhalb/);
  assert.match(broken((d) => d.catalog.quizzes[0].questions.push('gibt-es-nicht')), /gibt es nicht/);
  assert.match(broken((d) => d.files.get('asien').questions.push(d.files.get('asien').questions[0])), /ID gibt es schon/);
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
  const order = { items: ['a', 'b', 'c'] };
  assert.ok(TYPES.order.isCorrect(order, [0, 1, 2]) && !TYPES.order.isCorrect(order, [0, 2, 1]));
  const match = { pairs: [['a', '1'], ['b', '2']] };
  assert.ok(TYPES.match.isCorrect(match, [0, 1]) && !TYPES.match.isCorrect(match, [1, 0]));
  assert.ok(!TYPES.match.isReady(match, [0, null]));
});
