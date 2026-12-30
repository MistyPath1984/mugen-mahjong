import { legal, act } from './game.js';
import { decide } from './ai.js';
import { ME, encode, sameMove, goalMet } from './loop.js';
const next = (g) => [0, 1, 2, 3].find((s) => legal(g, s).length);
export const myLine = (g) => g.history.filter(([s]) => s === ME).map(([, a]) => encode(a));
export function follow(g, line) {
const done = myLine(g);
return done.every((c, i) => !!line[i] && sameMove(g.rules, c) === sameMove(g.rules, line[i])) ? line[done.length] ?? null : null;
}
const kind = (g, a) => sameMove(g.rules, encode(a));
export function findLine(start, goal, answer, ms = 4000, random = Math.random) {
const own = (g) => {
const a = decide(g, ME);
if (a.t !== 'ron' && a.t !== 'tsumo') return a;
const h = structuredClone(g), list = legal(g, ME);
act(h, ME, a);
return h.phase !== 'end' || goalMet(h, goal) ? a : list.find((x) => x.t === 'pass') ?? list.find((x) => x.t === 'discard' && x.tile === g.drawn) ?? a;
};
const until = performance.now() + ms, rnd = (n) => Math.floor(random() * n);
const finish = (g, saves, pick) => {
while (g.phase !== 'end') {
const s = next(g), mine = s === ME && legal(g, s).length > 1;
if (mine) saves.push(structuredClone(g));
act(g, s, (mine && pick?.(g)) || (s === ME ? own(g) : decide(g, s)));
}
return { g, saves };
};
const toward = (g) => {
const rest = answer.filter((c) => c !== 'pass').map((c) => sameMove(g.rules, c)), list = legal(g, ME);
for (const c of myLine(g)) { const i = rest.indexOf(sameMove(g.rules, c)); if (i >= 0) rest.splice(i, 1); }
const code = rest.find((c) => list.some((a) => kind(g, a) === c));
return list.find((a) => kind(g, a) === code);
};
const pool = [];
for (const pick of [null, toward]) {
const run = finish(structuredClone(start), [], pick);
if (goalMet(run.g, goal)) return myLine(run.g);
pool.push({ run, from: 0 });
}
while (pool.length && performance.now() < until) {
const { run, from } = pool.length > 2 ? pool.splice(rnd(pool.length), 1)[0] : pool.shift(), jobs = [];
for (let i = from; i < run.saves.length; i++) {
const seen = new Set([kind(run.g, run.g.history[run.saves[i].history.length][1])]);
for (const a of legal(run.saves[i], ME)) if (!seen.has(kind(run.g, a))) { seen.add(kind(run.g, a)); jobs.push([i, a]); }
}
for (let i = jobs.length - 1; i > 0; i--) { const j = rnd(i + 1); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
for (const [i, a] of jobs) {
if (performance.now() > until) return null;
const g = structuredClone(run.saves[i]);
act(g, ME, a);
const r = finish(g, []);
if (goalMet(r.g, goal)) return myLine(r.g);
if (r.saves.length) pool.push({ run: r, from: 0 });
}
}
return null;
}
export function deadly(g, goal) {
if (g.phase !== 'act' || g.turn !== ME) return [];
return legal(g, ME).filter((a) => a.t === 'discard' && !a.riichi).filter((a) => {
const h = structuredClone(g);
act(h, ME, a);
while (h.phase === 'call') { const s = next(h); act(h, s, legal(h, s).find((x) => x.t === (s === ME ? 'pass' : 'ron')) ?? legal(h, s).at(-1)); }
return h.phase === 'end' && !!h.result.wins && !goalMet(h, goal);
}).map((a) => a.tile);
}
