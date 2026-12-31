import { makeRules } from './rules.js';
import { typeOf, isHonor, isYaochu, isRed, countTypes, doraOf } from './tiles.js';
import { shanten, waitsOf } from './shanten.js';
import { evaluate, payments, decompose } from './score.js';
const SEATS = [0, 1, 2, 3];
const DEAD = 122;
function random(g) {
g.rng = (g.rng + 0x6d2b79f5) | 0;
let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function createGame(custom, seed, deal = null) {
const g = {
rules: makeRules(custom), seed, rng: seed | 0,
scores: [], kyotaku: 0, honba: 0, kyoku: 0,
first: 0, history: [], handNo: 0,
};
g.scores = SEATS.map(() => g.rules.startPoints);
g.first = Math.floor(random(g) * 4);
if (deal) {
const { wall, scores = g.scores, ...at } = deal;
Object.assign(g, at, { scores: scores.slice() });
}
startHand(g, deal?.wall?.slice());
return g;
}
function startHand(g, fixed) {
const wall = fixed ?? Array.from({ length: 136 }, (_, i) => i);
for (let i = 135; i > 0 && !fixed; i--) {
const j = Math.floor(random(g) * (i + 1));
[wall[i], wall[j]] = [wall[j], wall[i]];
}
Object.assign(g, {
wall, pos: 0, kans: 0, doraCount: 1, lateDora: 0,
dealer: (g.first + g.kyoku) % 4,
calm: true,
drawn: null, rinshan: false, kanFrom: null, banned: [], pending: null, result: null, lastDiscard: null,
calls: [],
handNo: g.handNo + 1,
});
g.players = SEATS.map(() => ({
hand: [], melds: [], river: [], riichi: 0, ippatsu: false, tempFuriten: false, riichiFuriten: false, pao: {},
}));
for (let i = 0; i < 4; i++) g.players[(g.dealer + i) % 4].hand = wall.slice(i * 13, i * 13 + 13).sort((a, b) => a - b);
g.pos = 52;
draw(g, g.dealer);
}
export const remaining = (g) => DEAD - g.kans - g.pos;
export const seatWind = (g, seat) => 27 + ((seat - g.dealer + 4) % 4);
export const roundWind = (g) => 27 + Math.floor(g.kyoku / 4);
export const doraIndicators = (g) => Array.from({ length: g.doraCount }, (_, i) => g.wall[126 + i * 2]);
export const uraIndicators = (g) =>
g.rules.ura ? Array.from({ length: g.rules.kanUra ? g.doraCount : 1 }, (_, i) => g.wall[127 + i * 2]) : [];
export const isClosed = (p) => p.melds.every((m) => m.type === 'ankan');
const meldTypes = (p) => p.melds.flatMap((m) => m.tiles.map(typeOf));
const lastKyoku = (g) => (g.rules.length === 'south' ? 7 : 3);
export function waits(g, seat, without = null) {
const p = g.players[seat];
const ids = without === null ? p.hand : p.hand.filter((id) => id !== without);
return waitsOf(countTypes(ids), meldTypes(p), p.melds.length);
}
export function isFuriten(g, seat, w = waits(g, seat, g.turn === seat ? g.drawn : null)) {
const p = g.players[seat];
return p.tempFuriten || p.riichiFuriten || p.river.some((r) => w.includes(typeOf(r.tile)));
}
export function winResult(g, seat, tile, how) {
const p = g.players[seat];
const tsumo = how === 'tsumo';
const untouched = g.calm && p.river.length === 0;
return evaluate(g.rules, {
hand: tsumo ? p.hand : [...p.hand, tile], winTile: tile, melds: p.melds, tsumo,
seatWind: seatWind(g, seat), roundWind: roundWind(g),
riichi: p.riichi, ippatsu: p.ippatsu,
rinshan: tsumo && g.rinshan, chankan: how === 'chankan',
last: how !== 'chankan' && remaining(g) === 0,
first: !untouched ? null : tsumo ? (seat === g.dealer ? 'tenhou' : 'chihou') : seat !== g.dealer && how === 'ron' ? 'renhou' : null,
dora: doraIndicators(g).map((id) => doraOf(typeOf(id))),
ura: p.riichi ? uraIndicators(g).map((id) => doraOf(typeOf(id))) : [],
});
}
export function legal(g, seat) {
if (g.phase === 'act' && g.turn === seat) return turnActions(g, seat);
if (g.phase === 'call' && g.pending.options[seat] && !g.pending.answers[seat]) {
return [...g.pending.options[seat], { t: 'pass' }];
}
return [];
}
function turnActions(g, seat) {
const p = g.players[seat], r = g.rules, out = [];
const counts = countTypes(p.hand);
if (g.drawn !== null) {
if (shanten(counts, p.melds.length) === -1 && winResult(g, seat, g.drawn, 'tsumo')) out.push({ t: 'tsumo' });
if (r.kyuushu && g.calm && p.river.length === 0 && new Set(p.hand.map(typeOf).filter(isYaochu)).size >= 9) out.push({ t: 'kyuushu' });
if (g.kans < 4 && remaining(g) > 0) {
for (let k = 0; k < 34; k++) if (counts[k] === 4 && (!p.riichi || riichiAnkanOk(g, seat, k))) out.push({ t: 'ankan', type: k });
if (!p.riichi) {
for (const id of p.hand) {
if (p.melds.some((m) => m.type === 'pon' && typeOf(m.tiles[0]) === typeOf(id))) out.push({ t: 'kakan', tile: id });
}
}
}
}
if (p.riichi) { out.push({ t: 'discard', tile: g.drawn }); return out; }
for (const id of p.hand) if (!g.banned.includes(typeOf(id))) out.push({ t: 'discard', tile: id });
if (g.drawn !== null && isClosed(p) && remaining(g) > 0
&& (r.riichiLow || g.scores[seat] >= 1000) && (r.riichiLast || remaining(g) >= 4)
&& shanten(counts, p.melds.length) <= 0) {
const ok = new Map();
for (const id of p.hand) {
const k = typeOf(id);
if (!ok.has(k)) {
const w = waits(g, seat, id);
const furiten = p.river.some((x) => w.includes(typeOf(x.tile))) || p.tempFuriten || w.includes(k);
ok.set(k, w.length > 0 && (r.riichiFuriten || !furiten));
}
if (ok.get(k)) out.push({ t: 'discard', tile: id, riichi: true });
}
}
return out;
}
function riichiAnkanOk(g, seat, k) {
if (!g.rules.riichiAnkan || typeOf(g.drawn) !== k) return false;
const p = g.players[seat];
const before = waits(g, seat, g.drawn);
const c = countTypes(p.hand.filter((id) => id !== g.drawn));
for (const w of before) {
c[w]++;
const forms = decompose(c, 4 - p.melds.length);
c[w]--;
if (!forms.length || !forms.every((f) => f.sets.some((s) => !s.run && s.t === k))) return false;
}
c[k] = 0;
const after = waitsOf(c, [...meldTypes(p), k, k, k, k], p.melds.length + 1);
return after.length === before.length && after.every((t, i) => t === before[i]);
}
function distinctPairs(rules, pairs) {
const seen = new Set();
return pairs.filter((pair) => {
const key = pair.map((id) => `${typeOf(id)}${isRed(rules, id)}`).sort().join();
return !seen.has(key) && seen.add(key);
});
}
function kuikaeTypes(rules, called, pair) {
if (rules.kuikae === 'ok') return [];
const [a, b] = pair.map(typeOf).sort((x, y) => x - y);
const out = [called];
if (a !== b && rules.kuikae === 'forbid') {
if (called < a && called % 9 <= 5) out.push(called + 3);
if (called > b && called % 9 >= 3) out.push(called - 3);
}
return out;
}
function callOptions(g, seat, from, tile) {
const p = g.players[seat], t = typeOf(tile), out = [];
if (p.riichi || remaining(g) === 0) return out;
const same = p.hand.filter((id) => typeOf(id) === t);
const canDiscard = (pair) => {
const banned = kuikaeTypes(g.rules, t, pair);
return p.hand.some((id) => !pair.includes(id) && !banned.includes(typeOf(id)));
};
if (same.length >= 2) {
const pairs = same.flatMap((a, i) => same.slice(i + 1).map((b) => [a, b]));
for (const tiles of distinctPairs(g.rules, pairs)) if (canDiscard(tiles)) out.push({ t: 'pon', tiles });
}
if (same.length === 3 && g.kans < 4) out.push({ t: 'minkan' });
if (seat === (from + 1) % 4 && !isHonor(t)) {
const pairs = [];
for (const [x, y] of [[-2, -1], [-1, 1], [1, 2]]) {
const n = t % 9;
if (n + x < 0 || n + y > 8) continue;
for (const a of p.hand) if (typeOf(a) === t + x) for (const b of p.hand) if (typeOf(b) === t + y) pairs.push([a, b]);
}
for (const tiles of distinctPairs(g.rules, pairs)) if (canDiscard(tiles)) out.push({ t: 'chi', tiles });
}
return out;
}
function ronState(g, seat, tile, how) {
const p = g.players[seat];
const w = waits(g, seat);
if (!w.includes(typeOf(tile))) return null;
if (isFuriten(g, seat, w)) return 'miss';
const res = winResult(g, seat, tile, how);
if (!res) return 'miss';
if (how === 'ankan' && !res.yaku.some((y) => y.name.startsWith('国士無双'))) return null;
return 'ron';
}
export function act(g, seat, action) {
const a = legal(g, seat).find((x) => same(x, action));
if (!a) throw new Error(`できない手: 席${seat} ${JSON.stringify(action)}`);
g.history.push([seat, a]);
if (g.phase === 'call') {
g.pending.answers[seat] = a;
if (Object.keys(g.pending.options).every((s) => g.pending.answers[s])) resolveCalls(g);
return;
}
const p = g.players[seat];
if (a.t === 'tsumo') return win(g, [seat], null, g.drawn, 'tsumo');
if (a.t === 'kyuushu') return abort(g, '九種九牌', [seat]);
if (a.t === 'discard') return discard(g, seat, a.tile, !!a.riichi);
if (a.t === 'ankan') {
const tiles = p.hand.filter((id) => typeOf(id) === a.type);
p.hand = p.hand.filter((id) => typeOf(id) !== a.type);
p.melds.push({ type: 'ankan', tiles, called: null, from: seat });
g.calls.push({ seat, t: 'kan' });
return offer(g, seat, tiles[3], 'ankan');
}
const m = p.melds.find((x) => x.type === 'pon' && typeOf(x.tiles[0]) === typeOf(a.tile));
p.hand = p.hand.filter((id) => id !== a.tile);
m.type = 'kakan';
m.tiles.push(a.tile);
g.calls.push({ seat, t: 'kan' });
offer(g, seat, a.tile, 'chankan');
}
const same = (x, y) => x.t === y.t && x.tile === y.tile && x.type === y.type && !!x.riichi === !!y.riichi
&& (x.tiles ?? []).join() === (y.tiles ?? []).join();
function draw(g, seat) {
g.turn = seat;
g.phase = 'act';
g.banned = [];
g.rinshan = false;
g.kanFrom = null;
g.drawn = g.wall[g.pos++];
g.players[seat].hand.push(g.drawn);
if (fateNow(g) && (seat !== 0 || g.players[0].riichi)) help(g, seat);
}
export const fateNow = (g) => !!g.fate && remaining(g) < g.fate;
function help(g, seat) {
const p = g.players[seat], at = g.pos - 1, was = g.drawn;
const shown = new Set(doraIndicators(g).map((id) => g.wall.indexOf(id)));
const spots = new Map([[typeOf(was), at]]);
for (let i = g.pos; i < 136; i++) if (!shown.has(i) && !(i >= DEAD && i < DEAD + g.kans) && !spots.has(typeOf(g.wall[i]))) spots.set(typeOf(g.wall[i]), i);
const take = (i) => {
p.hand = p.hand.filter((id) => id !== g.drawn);
[g.wall[at], g.wall[i]] = [g.wall[i], g.wall[at]];
g.drawn = g.wall[at];
p.hand.push(g.drawn);
};
let best = at, low = Infinity;
for (const i of spots.values()) {
take(i);
const won = legal(g, seat).some((a) => a.t === 'tsumo'), n = won ? -9 : shanten(countTypes(p.hand), p.melds.length);
take(i);
if (n < low) { low = n; best = i; }
}
if (best === at) return;
take(best);
g.fated ??= g.history.length;
}
function flipDora(g) {
if (g.rules.kanDora) g.doraCount++;
}
function drawRinshan(g, seat, kanFrom = null) {
for (const p of g.players) p.ippatsu = false;
g.calm = false;
g.turn = seat;
g.phase = 'act';
g.banned = [];
g.rinshan = true;
g.kanFrom = kanFrom;
g.drawn = g.wall[DEAD + g.kans++];
g.players[seat].hand.push(g.drawn);
}
function discard(g, seat, tile, riichi) {
const p = g.players[seat];
p.hand = p.hand.filter((id) => id !== tile).sort((a, b) => a - b);
p.river.push({ tile, tsumogiri: tile === g.drawn, riichi, by: null });
p.ippatsu = false;
if (g.drawn !== null) p.tempFuriten = false;
if (riichi) {
p.riichi = g.calm && p.river.length === 1 ? 2 : 1;
g.calls.push({ seat, t: 'riichi' });
}
while (g.lateDora > 0) { g.lateDora--; flipDora(g); }
g.drawn = null;
g.rinshan = false;
g.kanFrom = null;
g.banned = [];
g.lastDiscard = { seat, tile };
offer(g, seat, tile, 'ron', riichi);
}
function offer(g, from, tile, how, riichi = false) {
const options = {}, missed = [];
for (let i = 1; i < 4; i++) {
const s = (from + i) % 4, list = [];
const ron = how === 'ankan' && !g.rules.kokushiAnkan ? null : ronState(g, s, tile, how);
if (ron === 'ron') list.push({ t: 'ron' });
if (ron === 'miss') missed.push(s);
if (how === 'ron') list.push(...callOptions(g, s, from, tile));
if (list.length) options[s] = list;
}
g.pending = { from, tile, how, riichi, options, answers: {}, missed };
g.phase = 'call';
if (!Object.keys(options).length) resolveCalls(g);
}
function resolveCalls(g) {
const { from, tile, how, riichi, options, answers, missed } = g.pending;
const order = [1, 2, 3].map((i) => (from + i) % 4);
let rons = order.filter((s) => answers[s]?.t === 'ron');
if (rons.length) {
if (rons.length === 3 && g.rules.multiRon === 'double') return abort(g, '三家和', rons);
if (g.rules.multiRon === 'head') rons = rons.slice(0, 1);
return win(g, rons, from, tile, how);
}
g.pending = null;
for (const s of order) {
if (missed.includes(s) || options[s]?.some((a) => a.t === 'ron')) {
g.players[s].tempFuriten = true;
if (g.players[s].riichi) g.players[s].riichiFuriten = true;
}
}
if (how !== 'ron') {
if (how === 'ankan' || g.rules.kanDoraTiming === 'now') {
while (g.lateDora > 0) { g.lateDora--; flipDora(g); }
flipDora(g);
} else {
while (g.lateDora > 0) { g.lateDora--; flipDora(g); }
g.lateDora++;
}
return drawRinshan(g, from);
}
if (riichi) {
g.scores[from] -= 1000;
g.kyotaku++;
g.players[from].stick = true;
g.players[from].ippatsu = true;
if (g.rules.suucha && g.players.every((p) => p.riichi)) return abort(g, '四家立直', SEATS);
}
if (g.rules.suukan && g.kans === 4 && !g.players.some((p) => p.melds.filter((m) => m.tiles.length === 4).length === 4)) {
return abort(g, '四槓散了', []);
}
if (g.rules.suufon && g.calm && g.players.every((p) => p.river.length === 1)) {
const ts = g.players.map((p) => typeOf(p.river[0].tile));
if (ts[0] >= 27 && ts[0] <= 30 && ts.every((t) => t === ts[0])) return abort(g, '四風連打', []);
}
const caller = order.find((s) => ['pon', 'minkan'].includes(answers[s]?.t)) ?? order.find((s) => answers[s]?.t === 'chi');
if (caller !== undefined) return doCall(g, caller, from, tile, answers[caller]);
if (remaining(g) === 0) return exhaustive(g);
draw(g, (from + 1) % 4);
}
function doCall(g, seat, from, tile, a) {
const p = g.players[seat];
const used = a.t === 'minkan' ? p.hand.filter((id) => typeOf(id) === typeOf(tile)) : a.tiles;
p.hand = p.hand.filter((id) => !used.includes(id));
p.melds.push({ type: a.t, tiles: [...used, tile], called: tile, from });
g.players[from].river.at(-1).by = seat;
for (const x of g.players) x.ippatsu = false;
g.calm = false;
g.calls.push({ seat, t: a.t === 'minkan' ? 'kan' : a.t });
const trips = p.melds.filter((m) => m.type !== 'chi').map((m) => typeOf(m.tiles[0]));
const t = typeOf(tile);
if (g.rules.pao && a.t !== 'chi') {
if (t >= 31 && trips.filter((x) => x >= 31).length === 3) p.pao['大三元'] = from;
if (t >= 27 && t <= 30 && trips.filter((x) => x >= 27 && x <= 30).length === 4) p.pao['大四喜'] = from;
}
if (a.t === 'minkan') {
if (g.rules.paoKan && p.melds.filter((m) => m.tiles.length === 4).length === 4) p.pao['四槓子'] = from;
while (g.lateDora > 0) { g.lateDora--; flipDora(g); }
if (g.rules.kanDoraTiming === 'now') flipDora(g); else g.lateDora++;
return drawRinshan(g, seat, from);
}
g.turn = seat;
g.phase = 'act';
g.drawn = null;
g.banned = kuikaeTypes(g.rules, t, a.tiles);
}
function finishHand(g, result) {
const before = g.scores.slice();
g.scores = g.scores.map((s, i) => s + result.deltas[i]);
g.phase = 'end';
g.pending = null;
g.result = { ...result, before, after: g.scores.slice() };
}
function win(g, seats, from, tile, how) {
const wins = [], deltas = [0, 0, 0, 0];
seats.forEach((seat, i) => {
const res = winResult(g, seat, tile, how);
const pay = payments(g.rules, res, {
winner: seat, from, dealer: g.dealer, honba: i === 0 ? g.honba : 0,
pao: g.players[seat].pao, kanFrom: g.rules.daiminkanPay && g.rinshan ? g.kanFrom : null,
});
pay.deltas.forEach((d, s) => { deltas[s] += d; });
g.calls.push({ seat, t: how === 'tsumo' ? 'tsumo' : 'ron' });
const hand = g.players[seat].hand.filter((id) => id !== tile).sort((a, b) => a - b);
wins.push({ seat, from, tile, hand, melds: g.players[seat].melds, points: pay.points, ...res });
});
deltas[seats[0]] += g.kyotaku * 1000;
const kyotaku = g.kyotaku;
g.kyotaku = 0;
finishHand(g, { type: how === 'tsumo' ? 'tsumo' : 'ron', wins, deltas, kyotaku, keep: seats.includes(g.dealer) && g.rules.renchan !== 'none' });
}
function abort(g, reason, shown) {
finishHand(g, { type: 'abort', reason, shown, deltas: [0, 0, 0, 0], keep: true });
}
function exhaustive(g) {
const tenpai = SEATS.filter((s) => waits(g, s).length > 0);
let deltas = [0, 0, 0, 0], reason = '荒牌平局';
const flows = g.rules.nagashi
? SEATS.filter((s) => g.players[s].river.every((r) => r.by === null && isYaochu(typeOf(r.tile)))) : [];
if (flows.length) {
reason = '流し満貫';
for (const s of flows) {
const pay = payments(g.rules, { base: 2000, yaku: [] }, { winner: s, from: null, dealer: g.dealer, honba: 0 });
deltas = deltas.map((d, i) => d + pay.deltas[i]);
}
} else if (g.rules.notenPay && tenpai.length > 0 && tenpai.length < 4) {
deltas = SEATS.map((s) => (tenpai.includes(s) ? 3000 / tenpai.length : -3000 / (4 - tenpai.length)));
}
finishHand(g, { type: 'draw', reason, flows, shown: tenpai, deltas, keep: g.rules.renchan === 'tenpai' && tenpai.includes(g.dealer) });
}
export const ranking = (g, scores = g.scores) =>
SEATS.slice().sort((a, b) => scores[b] - scores[a] || ((a - g.first + 4) % 4) - ((b - g.first + 4) % 4));
export function nextHand(g) {
if (g.phase !== 'end') throw new Error('局が終わっていない');
const r = g.rules, res = g.result, top = Math.max(...g.scores);
const won = res.type === 'ron' || res.type === 'tsumo';
if (g.scores.some((s) => (r.tobi === 'minus' ? s < 0 : r.tobi === 'zero' ? s <= 0 : false))) return gameOver(g);
const reached = !r.extension || top >= r.returnPoints;
if (res.keep) {
const yame = (won && r.agariYame) || (res.type === 'draw' && r.tenpaiYame);
if (g.kyoku >= lastKyoku(g) && yame && reached && ranking(g)[0] === g.dealer) return gameOver(g);
g.honba++;
} else {
if (g.kyoku >= lastKyoku(g) && (reached || g.kyoku >= lastKyoku(g) + 4)) return gameOver(g);
g.kyoku++;
g.honba = won ? 0 : g.honba + 1;
}
startHand(g);
}
function gameOver(g) {
const r = g.rules;
g.phase = 'over';
const rank = ranking(g);
const top = rank.filter((s) => g.scores[s] === g.scores[rank[0]]);
if (r.lastKyotaku === 'top' && g.kyotaku) {
share(g.kyotaku * 10, r.tie === 'split' ? top : [rank[0]]).forEach(([s, n]) => { g.scores[s] += n * 100; });
g.kyotaku = 0;
}
const [lo, hi] = r.uma.split('-').map(Number);
const place = [hi * 10 + (r.returnPoints - r.startPoints) * 4 / 100, lo * 10, -lo * 10, -hi * 10];
const bonus = [0, 0, 0, 0];
for (let i = 0; i < 4;) {
let j = i + 1;
if (r.tie === 'split') while (j < 4 && g.scores[rank[j]] === g.scores[rank[i]]) j++;
share(place.slice(i, j).reduce((a, b) => a + b, 0), rank.slice(i, j)).forEach(([s, n]) => { bonus[s] = n; });
i = j;
}
g.final = rank.map((seat, i) => {
const tied = r.tie === 'split' ? rank.findIndex((s) => g.scores[s] === g.scores[seat]) : i;
return { seat, rank: tied + 1, score: g.scores[seat], points: ((g.scores[seat] - r.returnPoints) / 100 + bonus[seat]) / 10 };
});
}
function share(n, seats) {
const each = Math.floor(n / seats.length), rest = n - each * seats.length;
return seats.map((s, i) => [s, each + (i < rest ? 1 : 0)]);
}
