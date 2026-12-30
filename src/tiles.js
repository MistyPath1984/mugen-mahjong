export const EAST = 27, HAKU = 31, HATSU = 32, CHUN = 33;
export const typeOf = (id) => id >> 2;
export const isHonor = (t) => t >= 27;
export const isYaochu = (t) => t >= 27 || t % 9 === 0 || t % 9 === 8;
export const YAOCHU = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
export const HONOR_NAMES = '東南西北白發中';
export const tileName = (t) => (t >= 27 ? HONOR_NAMES[t - 27] : `${(t % 9) + 1}${'萬筒索'[(t / 9) | 0]}`);
export const isRed = (rules, id) =>
(rules.aka >= 3 && (id === 16 || id === 52 || id === 88)) || (rules.aka === 4 && id === 53);
export function countTypes(ids) {
const c = new Array(34).fill(0);
for (const id of ids) c[id >> 2]++;
return c;
}
export function doraOf(t) {
if (t >= 31) return 31 + ((t - 30) % 3);
if (t >= 27) return 27 + ((t - 26) % 4);
return t - (t % 9) + ((t % 9) + 1) % 9;
}
