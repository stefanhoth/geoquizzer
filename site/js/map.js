// Zeichnet eine Karte aus data/maps und alles, was darauf liegt.
import { createProjection } from './projection.js';
import { esc } from './util.js';

const EARTH_KM = 6371;

export function drawMap(container, map, q, { selectable = false, done = false } = {}) {
  const projection = createProjection(map.projection);
  const { view, focus, highlight = [], highlightRiver, marker, showEquator, disabled = [] } = q.map;
  const viewBox = focus ? focusView(map, focus, q.map.margin) : map.views[view];
  const path = (d, cls, attrs = '') => `<path d="${d}" class="${cls}" ${attrs}/>`;

  container.innerHTML = `<svg id="map" class="${map.wide ? 'wide-map' : ''}" viewBox="${viewBox}" role="img" aria-label="${esc(map.title)}, ohne Namen">
${map.land.map((d) => path(d, 'land-off')).join('')}
${map.regions
  .map((r) =>
    highlight.includes(r.id)
      ? path(r.path, 'land-highlight', `data-highlight="${r.id}"`)
      : disabled.includes(r.id)
      ? path(r.path, 'land-off')
      : path(r.path, selectable ? 'land-on tap' : 'land-on', selectable ? `data-region="${r.id}"` : ''),
  )
  .join('')}
<g class="raised"></g>
${map.lakes.map((d) => path(d, 'lake')).join('')}
${map.rivers.map((r) => path(r.path, 'river')).join('')}
${map.rivers.filter((r) => r.name === highlightRiver).map((r) => path(r.path, 'river mark')).join('')}
<g class="over"></g></svg>`;

  const svg = container.querySelector('svg');
  const raised = svg.querySelector('.raised');
  const over = svg.querySelector('.over');
  // Kartenlänge, die auf dem Bildschirm einem Pixel entspricht: hält Schrift und Nadeln gleich groß.
  const unit = () => 1 / (svg.getScreenCTM()?.a || 1);

  const label = (x, y, text) =>
    `<text x="${x}" y="${y}" style="font-size:${16 * unit()}px;stroke-width:${4 * unit()}px">${esc(text)}</text>`;
  // Ort für Schrift in einem Gebiet: vorgegeben, sonst die Mitte des sichtbaren Teils
  const spot = (el) => {
    const region = map.regions.find((r) => r.id === (el.dataset.region ?? el.dataset.highlight));
    if (region.label && !focus) return region.label;
    const box = el.getBBox();
    return focus ? visibleSpot(svg, el, box, viewBox) : [box.x + box.width / 2, box.y + box.height / 2];
  };
  const regionLabel = (el) => {
    const region = map.regions.find((r) => r.id === (el.dataset.region ?? el.dataset.highlight));
    const [x, y] = spot(el);
    return label(x, region.label && !focus ? y : y + 5 * unit(), region.name);
  };
  const highlightLabels = () => [...svg.querySelectorAll('[data-highlight]')].map(regionLabel).join('');
  const step = (el, number) => {
    const [x, y] = spot(el);
    return `<circle cx="${x}" cy="${y}" r="${13 * unit()}" fill="var(--outline)" stroke="#fff" stroke-width="${2 * unit()}"/><text x="${x}" y="${y + 6 * unit()}" style="font-size:${17 * unit()}px;stroke:none">${number}</text>`;
  };
  const target = (x, y, radius) =>
    `<circle cx="${x}" cy="${y}" r="${radius}" fill="#2f9e4f55" stroke="#1f7a3d" stroke-width="${2 * unit()}"/><circle cx="${x}" cy="${y}" r="${5 * unit()}" fill="#1f7a3d" stroke="#fff" stroke-width="${1.5 * unit()}"/>`;
  // Verlauf, zum Beispiel eines Gebirges, mit dem Streifen, der noch als richtig zählt
  const course = (points, radius) =>
    [['#2f9e4f55', 2 * radius], ['#1f7a3d', 4 * unit()]]
      .map(([color, width]) => `<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`)
      .join('');
  const pin = (x, y, color) =>
    `<g transform="translate(${x} ${y}) scale(${unit()})"><ellipse rx="5" ry="2" fill="#0006"/><path d="M0 0C-4-12-12-17-12-26a12 12 0 0124 0C12-17 4-12 0 0z" style="fill:${color};stroke:var(--outline);stroke-width:1.5"/><circle cy="-26" r="4.5" fill="#fff"/></g>`;

  function markerSvg() {
    if (!marker) return '';
    const [x, y] = projection.toMap(marker);
    return `<circle cx="${x}" cy="${y}" r="${15 * unit()}" fill="var(--mark)" stroke="#fff" stroke-width="${2 * unit()}"/><text x="${x}" y="${y + 7 * unit()}" style="font-size:${20 * unit()}px;stroke:none">?</text>`;
  }
  function equatorSvg() {
    const line = [];
    for (let lon = -180; lon <= 180; lon += 5) line.push(projection.toMap([lon, 0]).join(' '));
    return `<path d="M${line.join('L')}" class="equator"/>`;
  }

  return {
    svg,
    projection,
    unit,
    unitsPerKm: (map.projection.scale ?? EARTH_KM) / EARTH_KM,
    regions: [...svg.querySelectorAll('[data-region]')],
    raise: (el) => svg.insertBefore(el, raised),
    pointAt(event) {
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [p.x, p.y];
    },
    paint(draw = () => '') {
      over.innerHTML = draw({ label, regionLabel, highlightLabels, step, target, course, pin }) + markerSvg();
      if (showEquator && done) over.insertAdjacentHTML('afterbegin', equatorSvg());
    },
  };
}

// Grenzen des größten Teilstücks, damit Inseln und Überseegebiete den Ausschnitt nicht sprengen
function mainlandBox(path) {
  let best = null;
  for (const part of path.split('M').slice(1)) {
    const n = part.match(/-?\d+(\.\d+)?/g).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const size = (box[2] - box[0]) * (box[3] - box[1]);
    if (!best || size > best.size) best = { box, size };
  }
  return best.box;
}

// Ausschnitt um die genannten Gebiete mit etwas Rand
export function focusView(map, ids, fixedMargin) {
  const boxes = ids.map((id) => mainlandBox(map.regions.find((r) => r.id === id).path));
  const [x0, y0] = [0, 1].map((i) => Math.min(...boxes.map((b) => b[i])));
  const [x1, y1] = [2, 3].map((i) => Math.max(...boxes.map((b) => b[i])));
  const size = Math.max(x1 - x0, y1 - y0);
  // Ein einzelnes Land bekommt viel Umgebung, damit nicht nur die Nachbarn zu sehen sind
  const margin = fixedMargin ?? (ids.length > 1 ? 0.06 * size : Math.max(240, 0.35 * size));
  return [x0 - margin, y0 - margin, x1 - x0 + 2 * margin, y1 - y0 + 2 * margin].map(Math.round).join(' ');
}

// Punkt im sichtbaren Teil des Gebiets, der möglichst weit vom Rand entfernt liegt
function visibleSpot(svg, el, box, viewBox) {
  const [vx, vy, vw, vh] = viewBox.split(' ').map(Number);
  const x0 = Math.max(box.x, vx + vw * 0.06);
  const y0 = Math.max(box.y, vy + vh * 0.05);
  const x1 = Math.min(box.x + box.width, vx + vw * 0.94);
  const y1 = Math.min(box.y + box.height, vy + vh * 0.95);
  const n = 16;
  const inside = (i, j) => {
    if (i < 0 || j < 0 || i > n || j > n) return false;
    const point = svg.createSVGPoint();
    point.x = x0 + ((x1 - x0) * i) / n;
    point.y = y0 + ((y1 - y0) * j) / n;
    return el.isPointInFill(point);
  };
  const grid = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => inside(i, j)));
  let best = null;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      if (!grid[i][j]) continue;
      let reach = 1;
      while (reach < n && [[-1, 0], [1, 0], [0, -1], [0, 1]].every(([a, b]) => grid[i + a * reach]?.[j + b * reach])) reach++;
      if (!best || reach > best.reach) best = { reach, i, j };
    }
  }
  if (!best) return [box.x + box.width / 2, box.y + box.height / 2];
  return [x0 + ((x1 - x0) * best.i) / n, y0 + ((y1 - y0) * best.j) / n];
}
