// Alle Fragetypen. Ein neuer Typ braucht ein Modul, eine Zeile hier
// und einen Eintrag in schema/questions.schema.json (siehe README).
import choice from './choice.js';
import text from './text.js';
import mapRegion from './map-region.js';
import mapPin from './map-pin.js';
import order from './order.js';
import match from './match.js';

export const TYPES = {
  choice,
  text,
  'map-region': mapRegion,
  'map-pin': mapPin,
  order,
  match,
};

export const typeOf = (question) => TYPES[question.type];
