// Alle Fragetypen. Ein neuer Typ braucht ein Modul, zwei Zeilen hier
// und einen Eintrag in schema/questions.schema.json (siehe README).
import choice from './choice.js';
import text from './text.js';
import mapRegion from './map-region.js';
import mapPin from './map-pin.js';
import order from './order.js';
import match from './match.js';
import flag from './flag.js';
import capital from './capital.js';
import neighbors from './neighbors.js';
import route from './route.js';

export const TYPES = {
  choice,
  text,
  'map-region': mapRegion,
  'map-pin': mapPin,
  order,
  match,
  flag,
  capital,
  neighbors,
  route,
};

export const typeOf = (question) => TYPES[question.type];
