// Spielstände im Browser. Ohne Speicherzugriff (z. B. im privaten Modus) läuft das Quiz trotzdem.
const PREFIX = 'geoquizzer:';

export function load(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Speicher voll oder gesperrt
  }
}
