import { PUZZLES, minutes } from './loop.js';
export const CARD_W = 1200, CARD_H = 675;
export const LEVELS = { easy: 'イージー', normal: 'ノーマル', pro: 'プロ' };
const SERIF = `font-family="'Yu Mincho','YuMincho','Hiragino Mincho ProN','Noto Serif JP',serif" font-weight="700"`;
const COLORS = { wall: '#33231a', deep: '#21150f', wood: '#6b4129', ivory: '#f1e4c3', ink: '#140c08', text: '#f6eedb', soft: '#c4ae94', line: '#674b38', accent: '#f3bd4f', red: '#cf4530' };
export function clockSvg(time) {
const at = minutes(time), hand = (d, deg) => `<path d="${d}" fill="${COLORS.ink}" transform="rotate(${deg})"/>`;
const ticks = Array.from({ length: 60 }, (_, i) => `<path d="M0-${i % 5 ? 85 : 82}V-88" transform="rotate(${i * 6})" stroke="${COLORS.ink}" stroke-width="${i % 5 ? 1 : 2.4}"/>`).join('');
const nums = ['十二', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一'].map((t, i) => {
const a = i * Math.PI / 6, two = t.length > 1;
return `<text x="${(68 * Math.sin(a)).toFixed(1)}" y="${(-68 * Math.cos(a) + 5.5).toFixed(1)}" font-size="${two ? 12 : 15}" text-anchor="middle" fill="${COLORS.ink}" ${SERIF}>${t}</text>`;
}).join('');
return `<path d="M-48-116H48L116-48V48L48 116H-48L-116 48V-48Z" fill="${COLORS.wood}"/><circle r="98" fill="${COLORS.deep}"/><circle r="92" fill="${COLORS.ivory}"/>${ticks}${nums}
    ${hand('M-4 10L-3-44L0-52L3-44L4 10Z', at * 0.5)}${hand('M-2.6 14L-1.8-72L0-80L1.8-72L2.6 14Z', at * 6)}<circle r="5" fill="${COLORS.red}"/>`;
}
export function cardRows(best, keyOf) {
return PUZZLES.map((p) => {
const n = best[keyOf(p)] ?? null;
if (!p.truth) return [p, n];
const dawn = best[keyOf({ id: 'truth' })] ?? null;
return [p, dawn === null ? null : dawn + (n ?? 0)];
});
}
export const cardTotal = (rows) => (rows.some(([, n]) => n === null) ? null : rows.reduce((sum, [, n]) => sum + n, 0));
const count = (n, right, y, size, color) => {
const digits = n === null ? ['―'] : [...String(n)], cell = size * 0.6, unit = n === null ? 0 : size * 0.86;
const xs = digits.map((_, i) => (right - unit - cell * (digits.length - i - 0.5)).toFixed(1));
return digits.map((d, i) => `<text x="${xs[i]}" y="${y}" font-size="${size}" text-anchor="middle" fill="${color}" ${SERIF}>${d}</text>`).join('')
+ (unit ? `<text x="${right}" y="${y}" font-size="${size * 0.72}" text-anchor="end" fill="${color}" ${SERIF}>周</text>` : '');
};
export function cardSvg(level, rows) {
const t = (x, y, size, s, color = COLORS.text, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${SERIF} ${more}>${s}</text>`;
const L = 620, R = 1130;
return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
    <rect width="${CARD_W}" height="${CARD_H}" fill="${COLORS.wall}"/>
    ${t(70, 146, 100, '無間麻雀', COLORS.text, 'letter-spacing="6"')}${t(74, 206, 40, '～ もう一局')}
    <g transform="translate(278 432) scale(1.62)">${clockSvg('23:55')}</g>
    ${t(L, 100, 30, '難易度', COLORS.soft)}${t(L + 118, 100, 36, LEVELS[level], COLORS.accent)}
    ${rows.map(([p, n], i) => { const y = 172 + i * 56; return `${t(L, y, 32, p.act.length < 3 ? [...p.act].join('　') : p.act)}${t(L + 134, y, 32, p.title)}${count(n, R, y, 32, COLORS.text)}<path d="M${L} ${y + 17}H${R}" stroke="${COLORS.line}"/>`; }).join('')}
    ${t(L, 580, 40, '合計')}${count(cardTotal(rows), R, 588, 104, COLORS.accent)}
    ${t(R, 640, 20, 'MistyPath1984', COLORS.soft, 'text-anchor="end"')}</svg>`;
}
export async function toPng(svg, w = CARD_W, h = CARD_H) {
const img = new Image(), c = document.createElement('canvas');
img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
await img.decode();
c.width = w;
c.height = h;
c.getContext('2d').drawImage(img, 0, 0, w, h);
return new Promise((done) => { c.toBlob(done, 'image/png'); });
}
