import { typeOf, isRed, tileName, HONOR_NAMES } from './tiles.js';
const INK = '#1d2b3a', GREEN = '#13724a', RED = '#c22a22', BLUE = '#1f4f8f';
const text = (s, x, y, size, color) =>
`<text x="${x}" y="${y}" style="font-size:calc(${size}px / var(--text-zoom, 1))" fill="${color}" text-anchor="middle" font-weight="700" font-family="'Yu Mincho','YuMincho','Hiragino Mincho ProN',serif">${s}</text>`;
const dot = (x, y, r, c) =>
`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="#fffdf4" stroke-width="${r * 0.2}"/>`;
const [L, C, R] = [16, 30, 44];
const PIN = [
null, null,
[[C, 21, GREEN], [C, 59, BLUE]],
[[15, 18, BLUE], [C, 40, RED], [45, 62, GREEN]],
[[18, 21, BLUE], [42, 21, GREEN], [18, 59, GREEN], [42, 59, BLUE]],
[[17, 19, BLUE], [43, 19, GREEN], [C, 40, RED], [17, 61, GREEN], [43, 61, BLUE]],
[[19, 17, GREEN], [41, 17, GREEN], [19, 42, RED], [41, 42, RED], [19, 63, RED], [41, 63, RED]],
[[14, 13, GREEN], [C, 20, GREEN], [46, 27, GREEN], [19, 46, RED], [41, 46, RED], [19, 65, RED], [41, 65, RED]],
[14, 31.5, 49, 66].flatMap((y) => [[19, y, BLUE], [41, y, BLUE]]),
[[17, GREEN], [40, RED], [63, BLUE]].flatMap(([y, c]) => [[L - 1, y, c], [C, y, c], [R + 1, y, c]]),
];
const PIN_R = [0, 0, 11, 9.5, 10, 9, 8.8, 7.6, 7.6, 7.2];
const stick = (x, y, h, c, rot = 0) => {
const t = y - h / 2;
return `<g transform="rotate(${rot} ${x} ${y})" fill="${c}"><rect x="${x - 2}" y="${t}" width="4" height="${h}"/>`
+ [t, y - 1.7, t + h - 3.4].map((yy) => `<rect x="${x - 3.6}" y="${yy}" width="7.2" height="3.4" rx="1.6"/>`).join('') + '</g>';
};
const AKA = `<circle cx="52" cy="9" r="6" fill="${RED}"/>`;
const col = (x, ys, h, c = GREEN) => ys.map((y) => [x, y, h, c]);
const SOU = [
null, null,
col(C, [22, 58], 26),
[[C, 22, 26, GREEN], [19, 58, 26, GREEN], [41, 58, 26, GREEN]],
[...col(19, [22, 58], 26), ...col(41, [22, 58], 26)],
[...col(15, [22, 58], 26), [C, 40, 26, RED], ...col(45, [22, 58], 26)],
[15, 30, 45].flatMap((x) => col(x, [22, 58], 26)),
[[C, 15, 18, RED], ...[15, 30, 45].flatMap((x) => col(x, [40, 63], 18))],
[[12, 23, 26, GREEN], [24, 23, 26, GREEN, 28], [36, 23, 26, GREEN, -28], [48, 23, 26, GREEN],
[12, 57, 26, GREEN], [24, 57, 26, GREEN, -28], [36, 57, 26, GREEN, 28], [48, 57, 26, GREEN]],
[[15, GREEN], [30, RED], [45, GREEN]].flatMap(([x, c]) => col(x, [16, 40, 64], 18, c)),
];
const BIRD = `<g fill="none" stroke-linecap="round" stroke-width="3.4"><path d="M30 46 Q14 54 13 70" stroke="${GREEN}"/><path d="M31 47 Q25 58 25 71" stroke="${BLUE}"/><path d="M33 47 Q38 58 37 71" stroke="${GREEN}"/><path d="M36 45 Q48 54 49 68" stroke="${BLUE}"/></g>`
+ `<path d="M20 36 Q22 24 32 22 Q46 24 45 38 Q42 50 31 50 Q21 47 20 36Z" fill="${GREEN}"/><path d="M27 34 Q35 31 41 38 Q35 45 28 42Z" fill="#fffdf4"/><circle cx="27" cy="17" r="8" fill="${GREEN}"/><path d="M20 15 L10 19 L20 21Z" fill="${RED}"/><path d="M29 9 Q33 3 38 6 M31 11 Q37 8 41 12" stroke="${RED}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="25" cy="15.5" r="1.8" fill="#fffdf4"/>`;
function draw(t, red) {
if (t < 9) return text('一二三四五六七八九'[t], 30, 37, 34, red ? RED : INK) + text('萬', 30, 71, 32, RED);
if (t < 18) {
if (t === 9) return `<circle cx="30" cy="40" r="21" fill="${GREEN}"/><circle cx="30" cy="40" r="15.5" fill="#fffdf4"/><circle cx="30" cy="40" r="12" fill="${RED}"/><circle cx="30" cy="40" r="5" fill="#fffdf4"/>`;
const n = t - 8;
return PIN[n].map(([x, y, c]) => dot(x, y, PIN_R[n], red ? RED : c)).join('');
}
if (t < 27) return t === 18 ? BIRD : SOU[t - 17].map(([x, y, h, c, r]) => stick(x, y, h, red ? RED : c, r)).join('');
if (t === 31) return `<rect x="12" y="14" width="36" height="52" rx="3" fill="none" stroke="${BLUE}" stroke-width="3"/>`;
return text(HONOR_NAMES[t - 27], 30, 57, 46, t === 32 ? GREEN : t === 33 ? RED : INK);
}
const cache = new Map();
export function tileHtml(rules, id, cls = '', attrs = '') {
if (id === null) return `<i class="tile back ${cls}" ${attrs}></i>`;
const t = typeOf(id), red = isRed(rules, id), key = t * 2 + (red ? 1 : 0);
if (!cache.has(key)) cache.set(key, `<svg viewBox="0 0 60 80" aria-hidden="true">${draw(t, red)}${red ? AKA : ''}</svg>`);
return `<i class="tile ${cls}" ${attrs} title="${red ? '赤' : ''}${tileName(t)}">${cache.get(key)}</i>`;
}
export const typeHtml = (rules, t, cls = '') => tileHtml({ ...rules, aka: 0 }, t * 4, cls);
