import { createGame, legal, act, remaining } from './game.js';
import { decide } from './ai.js';
import { typeOf, isRed, HATSU } from './tiles.js';
export const ME = 0;
const FIRST = 52, LAST = 122;
const CHUUREN = { first: 1, wall: [72,73,74,76,80,84,88,92,96,100,104,105,106,0,1,2,4,8,12,16,20,24,28,32,33,34,36,37,38,40,44,48,52,56,60,64,68,69,70,5,9,13,19,21,25,124,125,128,129,107,108,109,114,122,127,112,119,111,110,117,123,97,133,101,43,116,121,118,67,6,131,113,120,23,135,54,130,46,132,126,86,134,115,17,61,31,7,89,22,63,81,30,95,99,3,53,83,58,18,62,27,15,51,49,10,14,79,103,65,39,26,42,98,82,71,35,29,55,87,78,59,91,77,47,57,41,75,102,11,90,85,45,94,93,66,50] };
export const PUZZLES = [
{ id: '2354', act: '第一幕', title: '配牌', time: '22:41', deal: CHUUREN, goal: {},
answer: 'pass d124 pon:108,109 d125 d112 ron' },
{ id: 'e2', act: '第二幕', title: '跳満', time: '22:54', seed: 1027, deal: { first: 1, kyoku: 1 }, goal: { haneman: true },
answer: 'd112 d132 d120 d131 pass d34 d2 pass d63 d79 d11 d27 r22 tsumo' },
{ id: 'e3', act: '第三幕', title: '放銃', time: '23:08', seed: 2023, deal: { first: 1, kyoku: 2 }, goal: { who: 3 },
answer: 'd1 d69 d122 d79 d35 pass d27 d30 chi:6,15 d107 d135 d33' },
{ id: 'e3-1', act: '第四幕', title: '自摸', time: '23:25', seed: 23022, deal: { first: 1, kyoku: 2, honba: 1 }, goal: { tsumo: true },
answer: 'd39 d91 d131 pass d108 d124 pass d98 r14 tsumo' },
{ id: 'e4', act: '第五幕', title: '流局', time: '23:39', seed: 5009, deal: { first: 1, kyoku: 3 }, goal: { draw: 'tenpai' },
answer: 'd38 d5 d64 pass d103 d128 d132 d49 d9 d120 pon:124,127 d28 pass d130 pass pon:80,83 d89 d37 d73 d74 d21 d65 d57 d53' },
{ id: 'e4-1', act: '終幕', title: '連荘', time: '23:55', seed: 7086, deal: { first: 1, kyoku: 3, honba: 1 }, goal: { mangan: true, from: 3 },
answer: 'd133 d33 d39 d100 d74 d17 pon:129,130 d65 pass d90 ron',
truth: { title: '終局', goal: { draw: 'noten' }, answer: 'd133 d33 d39 d100 d74 d65 pass d90 pass d0 pass d135 d118 d119 d129 d40 d67 d130 d70 d37 d10' } },
];
export const EXTRA = { id: 'x', act: '番外', extra: true, time: '0:00', deal: { first: 1, kyoku: 0, wall: [109,125,95,10,85,44,6,91,107,96,90,27,118,134,21,56,38,67,89,7,116,45,66,13,39,76,98,25,64,122,112,74,26,61,49,126,52,115,117,0,1,2,4,8,12,17,20,24,28,32,33,34,110,78,3,31,48,68,82,97,69,72,111,104,51,100,15,29,84,40,88,59,119,121,5,23,80,128,60,87,75,71,114,106,63,35,37,53,103,102,131,50,81,70,129,42,36,22,30,47,124,57,92,79,113,19,105,83,94,127,11,16,65,9,101,77,120,46,62,108,93,99,132,135,14,18,123,86,58,55,43,133,54,130,73,41] }, goal: { exact: 1000 },
answer: 'd28 pass d1 d34 d33 pass d0 pass d32 d2 d97 d4 d87 d42 pass chi:20,29 d104 d106 pass d105 ron' };
export const EXTRA2 = { id: 'x5', act: '番外二', extra: true, time: '0:00', seed: 11000021, deal: { first: 0, kyoku: 3, scores: [27000, 23300, 20000, 29700], place: true }, goal: { top: true },
answer: 'd39 d75 d128 d122 d109 d130 d28 d134 d5 d8 d10 d102 r41 ron',
wins: [{ id: 'closed', name: '門前', answer: 'd39 d75 d128 d122 d109 d130 d28 d134 d5 d8 d10 d102 r41 ron' },
{ id: 'quick', name: '速攻', answer: 'd39 d75 d122 d62 d85 d109 d70 pon:128,130 d93 d134 d95 chi:83,87 d5 d32 d23 d117 d2 ron' },
{ id: 'others', name: '漁夫の利' }, { id: 'feat', name: '離れ業' }] };
export function winsShown(wins, got) {
const basics = wins.filter((w) => w.answer).every((w) => got.includes(w.id));
return got.length ? wins.filter((w) => basics || w.answer || got.includes(w.id)) : [];
}
export const winsLeft = (wins, got) => (wins.every((w) => !w.answer || got.includes(w.id)) ? wins.filter((w) => !got.includes(w.id)).length : 0);
export function winOf(g, wins) {
const melds = g.players[ME].melds.filter((m) => m.type !== 'ankan');
const id = !g.result.wins.some((w) => w.seat === ME) ? 'others' : !melds.length ? 'closed' : melds.some((m) => m.type !== 'chi' && typeOf(m.tiles[0]) === HATSU) ? 'quick' : 'feat';
return wins.find((w) => w.id === id);
}
export const EXTRAS = [EXTRA, EXTRA2];
export const minutes = (time) => { const [h, m] = time.split(':').map(Number); return (h || 24) * 60 + m; };
export function clockNow(g, puzzle, hold = false) {
if (puzzle.extra) return minutes(puzzle.time);
const from = minutes(puzzle.time), to = minutes(PUZZLES[PUZZLES.indexOf(puzzle) + 1]?.time ?? '0:00');
const left = remaining(g) + (hold && g.phase === 'act' && g.drawn !== null && !g.rinshan ? 1 : 0);
return from + (to - from) * (1 - left / (LAST - FIRST));
}
export const CAST = ['あなた', '社長', 'ママ', '老人'];
const ORDER = [...CAST.slice(0, 3), 'じじい'];
export const goalText = (goal) => (goal.top ? '流局させずにトップで終われ' : goal.draw ? 'テンパイで流せ'
: goal.who ? `${ORDER[goal.who]}にアガらせろ`
: goal.from ? `${ORDER[goal.from]}から${goal.mangan ? '満貫以上を' : ''}ロンしろ`
: `${goal.exact ? `${goal.exact.toLocaleString('ja-JP')}点で` : ''}${goal.haneman ? '跳満以上で' : goal.mangan ? '満貫以上で' : ''}${goal.tsumo ? 'ツモで' : ''}アガれ`);
export function goalMet(g, goal) {
if (goal.top) return g.phase === 'end' && !!g.result.wins && !g.result.keep && g.scores.every((s, i) => i === ME || s < g.scores[ME]);
if (goal.draw) return g.phase === 'end' && g.result.type === 'draw' && (goal.draw === true || g.result.shown.includes(ME) === (goal.draw === 'tenpai'));
return g.phase === 'end' && (g.result.wins ?? []).some((w) => w.seat === (goal.who ?? ME)
&& (!goal.mangan || w.base >= 2000)
&& (!goal.haneman || w.base >= 3000)
&& (!goal.exact || w.points === goal.exact)
&& (!goal.tsumo || w.from === null)
&& (goal.from === undefined || w.from === goal.from));
}
export const FATE = 24;
export const newLoop = (puzzle, carry = {}) => Object.assign(createGame({ length: 'east' }, puzzle.seed ?? 0, { ...puzzle.deal, ...carry }), { names: CAST });
export const carryOf = (g) => ({ scores: g.scores.slice(), kyotaku: g.kyotaku });
export const usualCarry = (index) => (index ? carryOf(playAnswer(PUZZLES[index - 1], undefined, usualCarry(index - 1)).g) : {});
export function rewind(puzzle, history, index, carry) {
const g = newLoop(puzzle, carry);
for (const [seat, a] of history.slice(0, index)) act(g, seat, a);
return g;
}
export function backPoints(g) {
const out = [];
let riichi = false;
g.history.forEach(([seat, a], index) => {
if (seat !== ME || a.t !== 'discard' || riichi || index >= (g.fated ?? Infinity)) return;
riichi = !!a.riichi;
out.push({ index, tile: a.tile });
});
return out;
}
export function seenSpots(g, hold = false) {
const ids = [];
g.players.forEach((p, s) => {
if (s === ME) ids.push(...p.hand, ...p.river.map((r) => r.tile), ...p.melds.flatMap((m) => m.tiles.filter((id) => id !== m.called || m.type === 'ankan')));
else ids.push(...p.river.filter((r) => r.tsumogiri).map((r) => r.tile));
});
if (g.phase === 'end' && g.result.type === 'tsumo') ids.push(g.drawn);
return ids.filter((id) => !(hold && g.phase === 'act' && id === g.drawn)).map((id) => g.wall.indexOf(id)).filter((i) => i >= FIRST && i < LAST);
}
export function wallStrip(g, known, hold = false) {
const hidden = hold && g.phase === 'act' && g.drawn !== null && !g.rinshan;
const next = g.pos - (hidden ? 1 : 0);
const from = g.phase === 'call' ? g.pending.from : g.turn;
const taker = hidden ? g.turn : (from + 1) % 4;
return Array.from({ length: LAST - FIRST }, (_, k) => {
const i = FIRST + k;
return {
tile: known.has(i) ? g.wall[i] : null,
past: i < next || i >= LAST - g.kans,
now: i === next - 1,
mine: i >= next && i < LAST - g.kans && (taker + i - next) % 4 === ME,
};
});
}
export function playAnswer(puzzle, answer = puzzle.answer, carry = {}) {
const g = newLoop(puzzle, carry), steps = [], script = answer.split(' ');
while (g.phase !== 'end') {
const seat = [0, 1, 2, 3].find((s) => legal(g, s).length), list = legal(g, seat);
let a = decide(g, seat);
if (seat === ME && script.length) {
const code = script.shift();
const plain = a;
a = list.find((x) => encode(x) === code);
if (!a) throw new Error(`回答例の手が打てない: ${puzzle.act} ${code}`);
steps.push({ ...a, offered: g.phase === 'call' ? g.pending.tile : null, from: g.phase === 'call' ? g.pending.from : null, drawn: g.phase === 'act' ? g.drawn : null, usual: encode(plain) === code, forced: list.length === 1 });
}
act(g, seat, a);
}
return { g, steps };
}
export const encode = (a) => (a.t === 'discard' ? `${a.riichi ? 'r' : 'd'}${a.tile}` : [a.t, ...(a.tiles ? [a.tiles.join()] : []), ...(a.type === undefined ? [] : [a.type])].join(':'));
export const sameMove = (rules, code) => code.replace(/^([rd]|chi:|pon:|minkan:)([\d,]+)/, (_, t, ids) => t + ids.split(',').map((id) => `${typeOf(+id)}${isRed(rules, +id) ? '赤' : ''}`).sort());
