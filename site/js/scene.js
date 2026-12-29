// Landschaft im Kopfbereich: Die Wanderin läuft mit jeder Frage ein Stück weiter.
import * as europa from './landscapes/europa.js';
import * as welt from './landscapes/welt.js';
import { $ } from './util.js';

export const LANDSCAPES = { europa, welt };

const HIKER =
  '<g transform="scale(1.15)"><path d="M-3-14-8 0M2-14 7 0" stroke="#24364b" stroke-width="4.5" stroke-linecap="round"/><path d="M-9 0h-3M6 0h5" stroke="#5b2a18" stroke-width="4" stroke-linecap="round"/><rect x="-14" y="-32" width="10" height="17" rx="4" fill="#0b4a6f"/><path d="M-6-32H4L5-13H-7z" fill="#e2572f"/><path d="M2-28 12-20" stroke="#e2572f" stroke-width="4" stroke-linecap="round"/><path d="M13-29V1" stroke="#5b3a21" stroke-width="2"/><path d="M-8-40Q-13-34-11-28" stroke="#6b3d1e" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="0" cy="-39" r="7" fill="#f3c39c"/><path d="M-8-40a8 8 0 0115-3l5 2z" fill="#ffcf33"/></g>';

const WIDTH = 1600;
const HEIGHT = 320;
const stop = (progress) => 150 + 1300 * progress;

let current = null; // { name, h }
let state = { results: [], total: 0 };

function heightAt(points) {
  return (x) => {
    const i = Math.max(1, points.findIndex((p) => p[0] >= x));
    const [a, b] = points[i - 1];
    const [c, d] = points[i];
    return b + ((d - b) * (1 - Math.cos((Math.PI * (x - a)) / (c - a)))) / 2;
  };
}

function line(f) {
  let path = 'M0 340';
  for (let x = 0; x <= WIDTH; x += 6) path += `L${x} ${f(x).toFixed(1)}`;
  return `${path}L${WIDTH} ${f(WIDTH)}V340Z`;
}

function build(name) {
  const landscape = LANDSCAPES[name];
  const h = heightAt(landscape.points);
  const svg = $('scene');
  svg.setAttribute('aria-label', landscape.label);
  svg.innerHTML = `${landscape.draw({ h, line })}<g id="flags"></g><g id="hiker">${HIKER}</g>`;
  $('head').classList.add('still');
  setTimeout(() => $('head').classList.remove('still'), 80);
  current = { name, h };
}

function layout() {
  if (!current) return;
  const { h } = current;
  const { results, total } = state;
  const { clientWidth, clientHeight } = $('head');
  const scale = Math.max(clientHeight / HEIGHT, clientWidth / WIDTH);
  const x = stop(total ? results.length / total : 0);
  const svg = $('scene');
  svg.style.width = `${WIDTH * scale}px`;
  svg.style.height = `${HEIGHT * scale}px`;
  const shift = Math.min(WIDTH * scale - clientWidth, Math.max(0, x * scale - clientWidth / 2));
  svg.style.transform = `translateX(${-shift}px)`;
  $('hiker').style.transform = `translate(${x}px,${h(x) + 1}px)`;
  $('flags').innerHTML = Array.from({ length: total }, (_, i) => {
    const fx = stop((i + 1) / total) - 10;
    const fy = h(fx);
    if (!(i in results)) {
      return `<circle cx="${fx}" cy="${fy + 7}" r="3.2" fill="#fff" stroke="var(--outline)"/>`;
    }
    const color = results[i] ? '#ffcf33' : '#d43d2a';
    return `<path d="M${fx} ${fy + 3}V${fy - 24}" stroke="var(--outline)" stroke-width="2"/><path d="M${fx} ${fy - 25}l15 5.5-15 5.5z" fill="${color}" stroke="var(--outline)"/>`;
  }).join('');
}

// results: je beantworteter Frage true oder false
export function showScene(name, results = [], total = 0) {
  state = { results, total };
  if (current?.name !== name) build(name);
  layout();
}

export const watchScene = () => new ResizeObserver(layout).observe($('head'));
