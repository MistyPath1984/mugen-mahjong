import { typeOf, isHonor, isYaochu, isRed, countTypes, YAOCHU, HAKU } from './tiles.js';
export function decompose(counts, need) {
const c = counts.slice(), out = [], sets = [];
const walk = (t, pair) => {
while (t < 34 && !c[t]) t++;
if (t === 34) { if (sets.length === need) out.push({ pair, sets: sets.map((s) => ({ ...s })) }); return; }
if (sets.length === need) return;
if (c[t] >= 3) {
c[t] -= 3; sets.push({ run: false, t }); walk(t, pair); sets.pop(); c[t] += 3;
}
if (t < 27 && t % 9 < 7 && c[t + 1] && c[t + 2]) {
c[t]--; c[t + 1]--; c[t + 2]--; sets.push({ run: true, t }); walk(t, pair); sets.pop(); c[t]++; c[t + 1]++; c[t + 2]++;
}
};
for (let p = 0; p < 34; p++) if (c[p] >= 2) { c[p] -= 2; walk(0, p); c[p] += 2; }
return out;
}
const GREEN = new Set([19, 20, 21, 23, 25, 32]);
const ceil100 = (n) => Math.ceil(n / 100) * 100;
export const ronPoints = (base, dealer) => ceil100(base * (dealer ? 6 : 4));
export function evaluate(rules, ctx) {
const { hand, melds, tsumo } = ctx;
const counts = countTypes(hand);
const w = typeOf(ctx.winTile);
const closed = melds.every((m) => m.type === 'ankan');
const all = [...hand, ...melds.flatMap((m) => m.tiles)];
const allTypes = all.map(typeOf);
const suits = new Set(allTypes.filter((t) => t < 27).map((t) => (t / 9) | 0));
const honors = allTypes.some(isHonor);
const common = [];
if (ctx.riichi) common.push(ctx.riichi === 2 ? ['ダブル立直', 2] : ['立直', 1]);
if (ctx.riichi && ctx.ippatsu && rules.ippatsu) common.push(['一発', 1]);
if (tsumo && closed) common.push(['門前清自摸和', 1]);
if (ctx.rinshan) common.push(['嶺上開花', 1]);
if (ctx.chankan) common.push(['搶槓', 1]);
if (ctx.last && !ctx.rinshan) common.push([tsumo ? '海底摸月' : '河底撈魚', 1]);
if (allTypes.every((t) => !isYaochu(t)) && (closed || rules.kuitan)) common.push(['断么九', 1]);
if (allTypes.every(isYaochu)) common.push(['混老頭', 2]);
if (suits.size === 1) common.push(honors ? ['混一色', closed ? 3 : 2] : ['清一色', closed ? 6 : 5]);
const commonYakuman = [];
if (ctx.first === 'tenhou') commonYakuman.push(['天和', 1]);
if (ctx.first === 'chihou') commonYakuman.push(['地和', 1]);
if (ctx.first === 'renhou' && rules.renhou === 'yakuman') commonYakuman.push(['人和', 1]);
if (allTypes.every(isHonor)) commonYakuman.push(['字一色', 1]);
if (allTypes.every((t) => t < 27 && isYaochu(t))) commonYakuman.push(['清老頭', 1]);
if (allTypes.every((t) => GREEN.has(t))) commonYakuman.push(['緑一色', 1]);
const bonus = [];
const hits = (list) => list.reduce((n, d) => n + allTypes.filter((t) => t === d).length, 0);
const nDora = hits(ctx.dora ?? []), nAka = all.filter((id) => isRed(rules, id)).length;
const nUra = ctx.riichi ? hits(ctx.ura ?? []) : 0;
if (nDora) bonus.push(['ドラ', nDora]);
if (nAka) bonus.push(['赤ドラ', nAka]);
if (nUra) bonus.push(['裏ドラ', nUra]);
let best = null;
const offer = (yaku, yakuman, fu) => {
const r = finish(rules, yaku, yakuman, bonus, fu);
if (r && (!best || r.base > best.base || (r.base === best.base && (r.han > best.han || (r.han === best.han && r.fu > best.fu))))) best = r;
};
const dbl = rules.doubleYakuman ? 2 : 1;
if (melds.length === 0) {
if (YAOCHU.every((t) => counts[t]) && hand.length === 14 && allTypes.every(isYaochu)) {
const wide = counts[w] === 2;
offer([], [...commonYakuman.filter(([n]) => n.endsWith('和')), wide ? ['国士無双十三面', dbl] : ['国士無双', 1]], 30);
return best;
}
if (counts.filter((n) => n === 2).length === 7) offer([['七対子', 2], ...common], commonYakuman, 25);
}
for (const form of decompose(counts, 4 - melds.length)) {
const places = [];
if (form.pair === w) places.push([-1, 'tanki']);
form.sets.forEach((s, i) => {
if (!s.run) { if (s.t === w) places.push([i, 'shanpon']); return; }
const pos = w - s.t;
if (pos < 0 || pos > 2) return;
const n = s.t % 9;
places.push([i, pos === 1 ? 'kanchan' : (pos === 0 && n === 6) || (pos === 2 && n === 0) ? 'penchan' : 'ryanmen']);
});
for (const [at, wait] of places) {
const sets = [
...form.sets.map((s, i) => ({ ...s, kan: false, open: !tsumo && i === at })),
...melds.map((m) => {
const ts = m.tiles.map(typeOf).sort((a, b) => a - b);
return { run: m.type === 'chi', t: ts[0], kan: m.tiles.length === 4, open: m.type !== 'ankan' };
}),
];
const [yaku, yakuman, fu] = readForm(rules, ctx, { sets, pair: form.pair, wait, closed, counts, w, suits, honors, dbl });
offer([...common, ...yaku], [...commonYakuman, ...yakuman], fu);
}
}
if (ctx.first === 'renhou' && rules.renhou === 'mangan' && isWinShape(counts, melds.length) && (!best || best.base < 2000)) {
return { yaku: [{ name: '人和', han: 5 }], yakuman: 0, han: 5, fu: 30, base: 2000, limit: '満貫' };
}
return best;
}
const isWinShape = (counts, melds) =>
decompose(counts, 4 - melds).length > 0 || (melds === 0 && counts.filter((n) => n === 2).length === 7);
function readForm(rules, ctx, f) {
const { sets, pair, wait, closed } = f;
const yaku = [], yakuman = [];
const runs = sets.filter((s) => s.run), tris = sets.filter((s) => !s.run);
const hasTri = (t) => tris.some((s) => s.t === t);
const kans = tris.filter((s) => s.kan).length;
const ankou = tris.filter((s) => !s.open).length;
const seat = ctx.seatWind, round = ctx.roundWind;
let pairFu = 0;
if (pair >= HAKU) pairFu = 2;
else if (pair === seat && pair === round) pairFu = rules.renpuFu;
else if (pair === seat || pair === round) pairFu = 2;
let fu = 0;
for (const s of tris) fu += 2 * (isYaochu(s.t) ? 2 : 1) * (s.open ? 1 : 2) * (s.kan ? 4 : 1);
const plain = fu === 0 && pairFu === 0 && wait === 'ryanmen';
const pinfu = plain && closed && (!ctx.tsumo || rules.pinfuTsumo);
fu += 20 + pairFu + (['tanki', 'kanchan', 'penchan'].includes(wait) ? 2 : 0);
if (ctx.tsumo && !pinfu && (!ctx.rinshan || rules.rinshanFu)) fu += 2;
if (!ctx.tsumo && closed) fu += 10;
fu = Math.ceil(fu / 10) * 10;
if (!closed && fu === 20) fu = 30;
if (pinfu) yaku.push(['平和', 1]);
if (closed) {
const byT = {};
for (const s of runs) byT[s.t] = (byT[s.t] ?? 0) + 1;
const same = Object.values(byT).reduce((n, v) => n + (v >> 1), 0);
if (same === 2) yaku.push(['二盃口', 3]);
else if (same === 1) yaku.push(['一盃口', 1]);
}
const hasRun = (t) => runs.some((s) => s.t === t);
for (let n = 0; n < 7; n++) if (hasRun(n) && hasRun(n + 9) && hasRun(n + 18)) yaku.push(['三色同順', closed ? 2 : 1]);
for (let s = 0; s < 27; s += 9) if (hasRun(s) && hasRun(s + 3) && hasRun(s + 6)) yaku.push(['一気通貫', closed ? 2 : 1]);
for (const [t, name] of [[31, '白'], [32, '發'], [33, '中']]) if (hasTri(t)) yaku.push([`役牌 ${name}`, 1]);
if (hasTri(round)) yaku.push([`場風 ${'東南西北'[round - 27]}`, 1]);
if (hasTri(seat)) yaku.push([`自風 ${'東南西北'[seat - 27]}`, 1]);
if (tris.length === 4) yaku.push(['対々和', 2]);
if (ankou === 3) yaku.push(['三暗刻', 2]);
if (kans === 3) yaku.push(['三槓子', 2]);
for (let n = 0; n < 9; n++) if (hasTri(n) && hasTri(n + 9) && hasTri(n + 18)) yaku.push(['三色同刻', 2]);
const dragons = [31, 32, 33].filter(hasTri).length, winds = [27, 28, 29, 30].filter(hasTri).length;
if (dragons === 2 && pair >= HAKU) yaku.push(['小三元', 2]);
const edge = (s) => (s.run ? s.t % 9 === 0 || s.t % 9 === 6 : isYaochu(s.t));
if (runs.length && isYaochu(pair) && sets.every(edge)) {
yaku.push(f.honors ? ['混全帯么九', closed ? 2 : 1] : ['純全帯么九', closed ? 3 : 2]);
}
if (ankou === 4) yakuman.push(wait === 'tanki' ? ['四暗刻単騎', f.dbl] : ['四暗刻', 1]);
if (dragons === 3) yakuman.push(['大三元', 1]);
if (winds === 4) yakuman.push(['大四喜', f.dbl]);
if (winds === 3 && pair >= 27 && pair <= 30) yakuman.push(['小四喜', 1]);
if (kans === 4) yakuman.push(['四槓子', 1]);
if (ctx.melds.length === 0 && f.suits.size === 1 && !f.honors) {
const base = ((f.w / 9) | 0) * 9;
const over = Array.from({ length: 9 }, (_, i) => f.counts[base + i] - (i % 8 === 0 ? 3 : 1));
if (over.every((n) => n >= 0)) yakuman.push(over[f.w - base] === 1 ? ['純正九蓮宝燈', f.dbl] : ['九蓮宝燈', 1]);
}
return [yaku, yakuman, fu];
}
function finish(rules, yaku, yakuman, bonus, fu) {
if (yakuman.length) {
const list = rules.multiYakuman ? yakuman : [yakuman.reduce((a, b) => (b[1] > a[1] ? b : a))];
const n = list.reduce((s, [, k]) => s + k, 0);
return {
yaku: list.map(([name, k]) => ({ name, yakuman: k })), yakuman: n, han: 0, fu, base: 8000 * n,
limit: n === 1 ? '役満' : `${n}倍役満`,
};
}
if (!yaku.length) return null;
const list = [...yaku, ...bonus];
const han = list.reduce((s, [, h]) => s + h, 0);
const [base, limit] = basePoints(rules, han, fu);
return { yaku: list.map(([name, h]) => ({ name, han: h })), yakuman: 0, han, fu, base, limit };
}
export function basePoints(rules, han, fu) {
if (han >= 13 && rules.kazoe) return [8000, '数え役満'];
if (han >= 11) return [6000, '三倍満'];
if (han >= 8) return [4000, '倍満'];
if (han >= 6) return [3000, '跳満'];
const raw = fu * 2 ** (2 + han);
if (han >= 5 || raw >= 2000 || (rules.kiriage && raw >= 1920)) return [2000, '満貫'];
return [raw, ''];
}
export function payments(rules, res, { winner, from, dealer, honba, pao = {}, kanFrom = null }) {
const d = [0, 0, 0, 0];
const move = (who, n) => { d[who] -= n; d[winner] += n; };
const isDealer = winner === dealer;
const others = [0, 1, 2, 3].filter((s) => s !== winner);
let base = res.base, honbaBy = from;
for (const y of res.yaku) {
const by = y.yakuman ? pao[y.name] : undefined;
if (by === undefined) continue;
const full = ronPoints(8000 * y.yakuman, isDealer);
base -= 8000 * y.yakuman;
honbaBy = by;
if (from === null || from === by) move(by, full);
else { move(by, full / 2); move(from, full / 2); }
}
if (base > 0) {
if (from !== null) move(from, ronPoints(base, isDealer));
else for (const s of others) move(s, ceil100(base * (isDealer || s === dealer ? 2 : 1)));
}
const points = d[winner];
if (honbaBy !== null) move(honbaBy, rules.honbaPoints * honba);
else for (const s of others) move(s, (rules.honbaPoints / 3) * honba);
if (from === null && kanFrom !== null) {
const total = d[winner];
d.fill(0);
move(kanFrom, total);
}
return { deltas: d, points };
}
