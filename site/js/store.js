// Spielstände im Browser. Ohne Speicherzugriff (z. B. im privaten Modus) läuft das Quiz trotzdem.
const PREFIX = 'geoquizzer:';

export function load(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

// Gibt zurück, ob es geklappt hat
export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false; // Speicher voll oder gesperrt
  }
}
