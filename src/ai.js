import { typeOf, isHonor, isYaochu, isRed, countTypes, doraOf } from './tiles.js';
import { shanten } from './shanten.js';
import { legal, act, ranking, doraIndicators, seatWind, roundWind, isClosed, remaining, fateNow } from './game.js';
function seenCounts(g, seat) {
const c = countTypes([...g.players[seat].hand, ...doraIndicators(g)]);
for (const p of g.players) {
for (const m of p.melds) for (const id of m.tiles) c[typeOf(id)]++;
for (const r of p.river) if (r.by === null) c[typeOf(r.tile)]++;
}
return c;
}
const valueTypes = (g, seat) => new Set([31, 32, 33, seatWind(g, seat), roundWind(g)]);
function danger(g, threat, t, seen) {
const river = g.players[threat].river.map((r) => typeOf(r.tile));
if (river.includes(t)) return 0;
const p = g.players[threat];
if (p.riichi && p.passed?.includes(t)) return 0;
if (isHonor(t)) return [6, 5, 2, 0.5, 0][Math.min(4, seen[t])] + 0.1;
const n = t % 9, low = n >= 3 && river.includes(t - 3), high = n <= 5 && river.includes(t + 3);
const suji = (n < 3 || low) && (n > 5 || high);
const wide = n === 0 || n === 8 ? 5 : n === 1 || n === 7 ? 8 : n < 3 || n > 5 ? 10 : 13;
if (suji) return n === 0 || n === 8 ? 1.5 : n === 1 || n === 7 ? 3 : 4.5;
return (low || high ? wide * 0.65 : wide);
}
const threats = (g, seat) => [0, 1, 2, 3].filter((s) => s !== seat
&& (g.players[s].riichi || g.players[s].melds.filter((m) => m.type !== 'ankan').length >= 3));
function openPlan(g, seat, hand, melds) {
if (melds.every((m) => m.type === 'ankan')) return null;
const values = valueTypes(g, seat), c = countTypes(hand);
if (melds.some((m) => m.type !== 'chi' && values.has(typeOf(m.tiles[0])))) return 'yakuhai';
if ([...values].some((t) => c[t] >= 3)) return 'yakuhai';
if (g.rules.kuitan && melds.every((m) => m.tiles.every((id) => !isYaochu(typeOf(id))))) return 'tanyao';
return 'none';
}
function planned(counts, melds, plan, sevenPairs = false) {
if (plan === 'none') return shanten(counts, melds) + 3;
if (plan !== 'tanyao') return shanten(counts, melds, sevenPairs);
const c = counts.map((n, t) => (isYaochu(t) ? 0 : n));
return shanten(c, melds);
}
function rateDiscards(g, seat, tiles, seen, melds = g.players[seat].melds, hand = g.players[seat].hand) {
const counts = countTypes(hand);
const dora = doraIndicators(g).map((id) => doraOf(typeOf(id)));
const values = valueTypes(g, seat);
const pairs = counts.filter((n) => n >= 2).length >= 5;
const cache = new Map();
return tiles.map((tile) => {
const k = typeOf(tile);
if (!cache.has(k)) {
const plan = openPlan(g, seat, hand.filter((id) => id !== tile), melds);
counts[k]--;
const sh = planned(counts, melds.length, plan, pairs);
let ukeire = 0;
for (let t = 0; t < 34; t++) {
const left = 4 - seen[t];
if (left <= 0 || (plan === 'tanyao' && isYaochu(t))) continue;
counts[t]++;
if (planned(counts, melds.length, plan, pairs) < sh) ukeire += left;
counts[t]--;
}
counts[k]++;
cache.set(k, { sh, ukeire });
}
const { sh, ukeire } = cache.get(k);
let keep = dora.filter((d) => d === k).length * 5 + (isRed(g.rules, tile) ? 5 : 0);
if (values.has(k)) keep += counts[k] >= 2 ? 4 : 1.2 * Math.max(0, 3 - seen[k]);
if (!isHonor(k)) keep += 0.6 * (4 - Math.abs((k % 9) - 4)) / 4;
return { tile, sh, ukeire, score: -sh * 100 + ukeire - keep };
});
}
function pointless(g, seat, win) {
const before = ranking(g).indexOf(seat);
if (seat === g.dealer || !before) return false;
const h = structuredClone(g);
act(h, seat, win);
while (h.phase === 'call') { const s = [0, 1, 2, 3].find((i) => legal(h, i).length); act(h, s, legal(h, s).at(-1)); }
return h.phase !== 'end' || ranking(h).indexOf(seat) >= before;
}
function hopeless(g, seat) {
const order = ranking(g), at = order.indexOf(seat);
return seat !== g.dealer && at > 0 && g.scores[order[at - 1]] - g.scores[seat] > 16000;
}
export function decide(g, seat) {
const list = legal(g, seat);
if (list.length <= 1) return list[0];
const find = (t) => list.find((a) => a.t === t);
const p = g.players[seat];
const win = find('tsumo') ?? find('ron'), still = g.place && seat !== 0 && hopeless(g, seat);
if (win && !(g.place && seat !== 0 && pointless(g, seat, win))) return win;
if (g.phase === 'call' && (win || still)) return find('pass');
const seen = seenCounts(g, seat), foes = fateNow(g) ? [] : threats(g, seat);
if (g.phase === 'call') return decideCall(g, seat, list, seen, foes);
if (find('kyuushu') && shanten(countTypes(p.hand)) >= 4) return find('kyuushu');
const discards = list.filter((a) => a.t === 'discard' && !a.riichi);
const rated = rateDiscards(g, seat, discards.map((a) => a.tile), seen).sort((a, b) => b.score - a.score);
const best = rated[0];
const kan = list.find((a) => a.t === 'ankan' || a.t === 'kakan');
if (kan && (p.riichi || !foes.length)) {
if (p.riichi) return kan;
const k = kan.t === 'ankan' ? kan.type : typeOf(kan.tile);
const c = countTypes(p.hand);
c[k] = 0;
if (shanten(c, p.melds.length + (kan.t === 'ankan' ? 1 : 0)) <= best.sh) return kan;
}
if (foes.length) {
const risk = (t) => foes.reduce((n, s) => n + danger(g, s, t, seen) * (g.players[s].riichi ? 1 : 0.6), 0);
const doraN = p.hand.filter((id) => isRed(g.rules, id) || doraIndicators(g).some((d) => doraOf(typeOf(d)) === typeOf(id))).length;
const push = best.sh === 0 ? 5 + doraN * 2 + (best.ukeire >= 5 ? 3 : 0) : best.sh === 1 ? 0.8 + doraN * 0.6 + best.ukeire / 25 : 0;
if (push < 4) {
const safe = rated.map((r) => ({ ...r, v: r.score / 100 * push - risk(typeOf(r.tile)) })).sort((a, b) => b.v - a.v)[0];
return discards.find((a) => a.tile === safe.tile);
}
rated.forEach((r) => { r.score -= risk(typeOf(r.tile)) * (r.sh === best.sh ? 0.4 : 0); });
rated.sort((a, b) => b.score - a.score);
}
const pick = rated[0];
const riichi = list.find((a) => a.riichi && a.tile === pick.tile);
if (riichi && !still && pick.ukeire > 0 && remaining(g) >= 4) return riichi;
const k = typeOf(pick.tile), red = isRed(g.rules, pick.tile);
return discards.find((a) => a.tile === g.drawn && typeOf(a.tile) === k && isRed(g.rules, a.tile) === red)
?? discards.find((a) => a.tile === pick.tile);
}
function decideCall(g, seat, list, seen, foes) {
const p = g.players[seat], pass = list.find((a) => a.t === 'pass');
if (foes.length && shanten(countTypes(p.hand), p.melds.length) >= 2) return pass;
const now = planned(countTypes(p.hand), p.melds.length, openPlan(g, seat, p.hand, p.melds));
const { tile, from } = g.pending;
let best = null;
for (const a of list) {
if (a.t !== 'pon' && a.t !== 'chi') continue;
const hand = p.hand.filter((id) => !a.tiles.includes(id));
const melds = [...p.melds, { type: a.t, tiles: [...a.tiles, tile], from }];
const plan = openPlan(g, seat, hand, melds);
if (plan === 'none') continue;
const after = rateDiscards(g, seat, hand, seen, melds, hand).sort((x, y) => y.score - x.score)[0];
const gain = now - after.sh;
if (gain < 1) continue;
if (plan === 'tanyao' && (after.sh > 1 || (isClosed(p) && now <= 1 && after.sh > 0))) continue;
if (!best || after.score > best.score) best = { a, score: after.score };
}
return best ? best.a : pass;
}
