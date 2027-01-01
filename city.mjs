// Draws my year on GitHub as a small city: every day is a house, and the busier the last week, the more cars drive by.
// It reads only the public page that every visitor sees. node city.mjs <folder> [<saved page>]
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const [folder = 'live', saved] = process.argv.slice(2);
const page = saved
  ? await readFile(saved, 'utf8')
  : await fetch('https://github.com/users/sinaKGT/contributions').then((answer) => answer.text());

// every day: its column (week), its row (weekday), how busy it was, and the number of contributions
const counts = new Map();
for (const [, id, words] of page.matchAll(/<tool-tip[^>]*for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]*)</g)) {
  counts.set(id, parseInt(words.replace(/,/g, ''), 10) || 0);
}
const days = [];
for (const [cell] of page.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
  const get = (name) => cell.match(new RegExp(`${name}="([^"]*)"`))?.[1];
  const id = get('id');
  const [, row, week] = id.match(/(\d+)-(\d+)$/);
  days.push({ date: get('data-date'), row: +row, week: +week, level: +get('data-level'), count: counts.get(id) ?? 0 });
}
if (days.length < 300) throw new Error(`only ${days.length} days found: the old picture stays`);
days.sort((a, b) => (a.date < b.date ? -1 : 1));
const lastWeek = days.slice(-7).reduce((sum, day) => sum + day.count, 0);
const traffic = Math.min(9, 3 + Math.round(Math.sqrt(lastWeek) / 4));

// the ground: one step along the weeks, one step along the weekdays
const W = [14.1, 1.4], D = [-8.5, 6.2], O = [85, 66];
const at = (w, d, h = 0) => [O[0] + w * W[0] + d * D[0], O[1] + w * W[1] + d * D[1] - h];
const shape = (...points) => 'M' + points.map((p) => p.map((v) => +v.toFixed(1)).join(' ')).join('L') + 'z';
/** a box on the ground: its front, its side and its roof */
function box(w, d, long, deep, low, high, [front, side, roof]) {
  const a = (x, y, h) => at(w + x * long, d + y * deep, h);
  return `<path fill="${front}" d="${shape(a(0, 1, low), a(1, 1, low), a(1, 1, high), a(0, 1, high))}"/>`
    + `<path fill="${side}" d="${shape(a(1, 1, low), a(1, 0, low), a(1, 0, high), a(1, 1, high))}"/>`
    + `<path fill="${roof}" d="${shape(a(0, 0, high), a(1, 0, high), a(1, 1, high), a(0, 1, high))}"/>`;
}
const random = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

const LOOKS = {
  light: {
    plot: '#e9edf6', road: '#c9d0de', line: '#ffffff', glass: '#ffffff', lit: 0.5, window: ['#27324a', '#1c2538', '#34415c'],
    houses: [null, ['#a9b8f4', '#8fa1ea', '#c9d3fa'], ['#6d85ee', '#5870de', '#93a5f5'], ['#3d58e6', '#2c46cf', '#6b82f0'], ['#1f3fe0', '#1730b4', '#4a66ee']],
  },
  dark: {
    plot: '#1a212c', road: '#2b3443', line: '#8a95a8', glass: '#ffd98a', lit: 0.62, window: ['#ffe0a0', '#e8c37a', '#ffe9bd'],
    houses: [null, ['#2a3a78', '#223066', '#35478f'], ['#3550bd', '#2b43a3', '#4560cf'], ['#4a67e6', '#3c57cf', '#627cf2'], ['#6f8bff', '#5a75ea', '#90a6ff']],
  },
};
const CARS = [['#e23b2e', '#b82c21', '#f0574b'], ['#f4f6fa', '#cfd5e0', '#ffffff'], ['#ffb020', '#d68f0f', '#ffc552'], ['#39414f', '#2a303b', '#566072'], ['#2f8fe8', '#2274c2', '#58a9f2']];
const BUS = ['#d42a20', '#a81f17', '#e8483d'];

for (const [name, look] of Object.entries(LOOKS)) {
  let plots = '', houses = '';
  for (const day of [...days].sort((a, b) => a.row - b.row || a.week - b.week)) {
    const { week: w, row: d, level } = day;
    plots += shape(at(w + 0.1, d + 0.1), at(w + 0.9, d + 0.1), at(w + 0.9, d + 0.9), at(w + 0.1, d + 0.9));
    if (!level) continue;
    const seed = w * 7 + d, high = [0, 9, 20, 34, 50][level] + random(seed) * [0, 5, 7, 9, 12][level];
    let house = box(w + 0.14, d + 0.14, 0.72, 0.72, 0, high, look.houses[level]);
    for (let floor = 0; 5 + floor * 6 < high - 3; floor++) {
      for (let k = 0; k < 2; k++) {
        if (random(seed * 3 + floor * 5 + k) > look.lit) continue;
        const [x, y] = at(w + 0.28 + k * 0.28, d + 0.86, 4.5 + floor * 6 + 2.6);
        const blink = random(seed + floor + k * 2) > 0.8 ? ` class="b" style="animation-delay:-${(random(seed + k) * 9).toFixed(1)}s"` : '';
        house += `<path${blink} fill="${look.glass}" opacity=".85" d="M${x.toFixed(1)} ${y.toFixed(1)}l2.300 .3v2.600l-2.300-.3z"/>`;
      }
    }
    houses += `<g class="h" style="animation-delay:${(w * 0.028 + d * 0.02).toFixed(2)}s">${house}</g>`;
  }
  // the street in front, two lanes; the far lane drives to the left
  const from = 0, to = 53, near = 9.05, far = 7.95;
  const street = `<path fill="${look.road}" d="${shape(at(from, 7.5), at(to, 7.5), at(to, 9.9), at(from, 9.9))}"/>`
    + `<path stroke="${look.line}" stroke-width="1.200" stroke-dasharray="7 7" d="M${at(from, 8.7).map((v) => v.toFixed(1))}L${at(to, 8.7).map((v) => v.toFixed(1))}"/>`;
  const lanes = ['', ''];
  for (let i = 0; i < traffic; i++) {
    const right = i % 2 === 0 ? 1 : 0, bus = i === 2, d = right ? near : far, lane = Math.floor(i / 2), cars = Math.ceil(traffic / 2);
    const body = bus
      ? box(0, d, 2.5, 0.5, 1.5, 15, BUS) + box(0.1, d + 0.03, 2.3, 0.48, 4.5, 7.2, look.window) + box(0.1, d + 0.03, 2.3, 0.48, 10, 12.7, look.window) + box(0, d, 2.5, 0.5, 14.2, 15, BUS)
      : box(0, d, 1.25, 0.46, 1.2, 5.4, CARS[i % 5]) + box(0.26, d + 0.05, 0.7, 0.36, 5.4, 8.6, [look.window[0], look.window[1], CARS[i % 5][2]]);
    const [a, b] = right ? [from, to - 2.5] : [to - 1.3, from], time = right ? 26 : 21;
    const move = (w) => `${(w * W[0]).toFixed(1)} ${(w * W[1]).toFixed(1)}`;
    const begin = `-${((lane / cars) * time + random(i) * 1.5).toFixed(1)}s`;
    lanes[right] += `<g><animateTransform attributeName="transform" type="translate" from="${move(a)}" to="${move(b)}" dur="${time}s" begin="${begin}" repeatCount="indefinite"/>`
      + `<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.03;.97;1" dur="${time}s" begin="${begin}" repeatCount="indefinite"/>${body}</g>`;
  }
  const style = '.h{transform-box:fill-box;transform-origin:50% 100%;animation:r .7s cubic-bezier(.2,1.300,.4,1) backwards}@keyframes r{from{transform:scaleY(0)}}.b{animation:b 9s steps(1) infinite}@keyframes b{50%{opacity:.12}}@media(prefers-reduced-motion:reduce){.h,.b{animation:none}}';
  await mkdir(folder, { recursive: true });
  await writeFile(`${folder}/city-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 206" role="img" aria-label="My year on GitHub as a small city"><style>${style}</style><path fill="${look.plot}" d="${plots}"/>${houses}${street}${lanes[0]}${lanes[1]}</svg>\n`);
}
console.log(`${days.length} days, ${days.filter((day) => day.level).length} houses, ${lastWeek} in the last week, ${traffic} on the street`);
