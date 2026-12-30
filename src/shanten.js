import { YAOCHU } from './tiles.js';
const INF = 99;
const memo = [new Map(), new Map()];
function suitCost(counts, from, len, honor) {
let key = 0;
for (let i = 0; i < len; i++) key = key * 5 + counts[from + i];
const cached = memo[honor].get(key);
if (cached) return cached;
let cur = new Int8Array(90).fill(INF);
cur[0] = 0;
for (let i = 0; i < len; i++) {
const have = counts[from + i];
const next = new Int8Array(90).fill(INF);
for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let m = 0; m < 5; m++) for (let p = 0; p < 2; p++) {
const cost = cur[(a * 3 + b) * 10 + m * 2 + p];
if (cost >= INF) continue;
const maxRun = honor || i > len - 3 ? 0 : 2;
for (let r = 0; r <= maxRun; r++) for (let k = 0; k < 2; k++) for (let h = 0; h + p < 2; h++) {
const used = a + b + r + k * 3 + h * 2;
if (used > 4 || m + r + k > 4) continue;
const j = (b * 3 + r) * 10 + (m + r + k) * 2 + p + h;
const c = cost + Math.max(0, used - have);
if (c < next[j]) next[j] = c;
}
}
cur = next;
}
const out = cur.slice(0, 10);
if (memo[honor].size > 200000) memo[honor].clear();
memo[honor].set(key, out);
return out;
}
export function shanten(counts, melds = 0, sevenPairs = true) {
const need = 4 - melds;
let acc = suitCost(counts, 27, 7, 1);
for (let s = 0; s < 3; s++) {
const add = suitCost(counts, s * 9, 9, 0);
const next = new Int8Array(10).fill(INF);
for (let m = 0; m <= need; m++) for (let p = 0; p < 2; p++) {
let best = INF;
for (let x = 0; x <= m; x++) for (let q = 0; q <= p; q++) {
const c = acc[x * 2 + q] + add[(m - x) * 2 + p - q];
if (c < best) best = c;
}
next[m * 2 + p] = best;
}
acc = next;
}
let best = acc[need * 2 + 1] - 1;
if (melds === 0) {
let pairs = 0, kinds = 0, yao = 0, yaoPair = 0;
for (let t = 0; t < 34; t++) {
if (counts[t]) kinds++;
if (counts[t] >= 2) pairs++;
}
for (const t of YAOCHU) {
if (counts[t]) yao++;
if (counts[t] >= 2) yaoPair = 1;
}
best = Math.min(best, 13 - yao - yaoPair);
if (sevenPairs) best = Math.min(best, 6 - pairs + Math.max(0, 7 - kinds));
}
return best;
}
export function waitsOf(counts, meldTypes = [], melds = 0) {
if (shanten(counts, melds) !== 0) return [];
const out = [];
for (let t = 0; t < 34; t++) {
const own = counts[t] + meldTypes.filter((x) => x === t).length;
if (own >= 4) continue;
counts[t]++;
if (shanten(counts, melds) === -1) out.push(t);
counts[t]--;
}
return out;
}
