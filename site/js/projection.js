// Rechnet Längen- und Breitengrade in Kartenkoordinaten um und zurück.
// Jede Karte nennt in ihrer JSON-Datei die passende Projektion.
const RAD = Math.PI / 180;
const EARTH_KM = 6371;

// Flächentreue Azimutalprojektion nach Lambert, 1 Karteneinheit = 1 km rund um den Mittelpunkt.
function lambert({ center: [lon0, lat0] }) {
  const s0 = Math.sin(lat0 * RAD);
  const c0 = Math.cos(lat0 * RAD);
  return {
    toMap([lon, lat]) {
      const p = lat * RAD;
      const d = (lon - lon0) * RAD;
      const cosC = s0 * Math.sin(p) + c0 * Math.cos(p) * Math.cos(d);
      const k = EARTH_KM * Math.sqrt(2 / (1 + cosC));
      return [
        k * Math.cos(p) * Math.sin(d),
        -k * (c0 * Math.sin(p) - s0 * Math.cos(p) * Math.cos(d)),
      ];
    },
    toGeo([x, y]) {
      const rho = Math.hypot(x, y);
      if (!rho) return [lon0, lat0];
      const c = 2 * Math.asin(Math.min(1, rho / (2 * EARTH_KM)));
      const lat = Math.asin(Math.cos(c) * s0 - (y * Math.sin(c) * c0) / rho);
      const lon = Math.atan2(x * Math.sin(c), rho * c0 * Math.cos(c) + y * s0 * Math.sin(c));
      return [lon0 + lon / RAD, lat / RAD];
    },
  };
}

// Natural-Earth-Projektion für die Weltkarte.
function naturalEarth({ scale }) {
  const width = (p2, p4) =>
    0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4));
  const height = (p) => {
    const p2 = p * p;
    const p4 = p2 * p2;
    return p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
  };
  return {
    toMap([lon, lat]) {
      const p = lat * RAD;
      return [scale * lon * RAD * width(p * p, p ** 4), -scale * height(p)];
    },
    toGeo([x, y]) {
      let low = -Math.PI / 2;
      let high = Math.PI / 2;
      for (let i = 0; i < 40; i++) {
        const mid = (low + high) / 2;
        if (height(mid) < -y / scale) low = mid;
        else high = mid;
      }
      return [x / (scale * width(low * low, low ** 4)) / RAD, low / RAD];
    },
  };
}

const PROJECTIONS = { lambert, naturalEarth };

export function createProjection(definition) {
  const factory = PROJECTIONS[definition.type];
  if (!factory) throw new Error(`Unbekannte Projektion: ${definition.type}`);
  return factory(definition);
}

export function distanceKm([lon1, lat1], [lon2, lat2]) {
  const a =
    Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return Math.round(2 * EARTH_KM * Math.asin(Math.sqrt(a)));
}

// Abstand zum nächsten Punkt einer Linie aus Positionen, ein einzelner Punkt geht auch
export function distanceToLineKm(from, line) {
  const STEPS = 20;
  const distances = line.map((point) => distanceKm(from, point));
  for (let i = 1; i < line.length; i++) {
    for (let s = 1; s < STEPS; s++) {
      distances.push(distanceKm(from, [0, 1].map((k) => line[i - 1][k] + ((line[i][k] - line[i - 1][k]) * s) / STEPS)));
    }
  }
  return Math.min(...distances);
}
