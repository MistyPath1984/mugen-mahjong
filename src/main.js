import { RULE_GROUPS, RULE_ITEMS, MLEAGUE, makeRules } from './rules.js';
import { createGame, legal, act, nextHand, waits } from './game.js';
import { decide } from './ai.js';
import { tileHtml } from './face.js';
import { PUZZLES, EXTRAS, FATE, minutes, encode, sameMove, goalMet, winOf, winsLeft, clockNow, newLoop, carryOf, usualCarry, rewind, backPoints, seenSpots } from './loop.js';
import { tableHtml, sideHtml, loopSideHtml, loopEndHtml, titleHtml, sceneHtml, linesHtml, setClock, actName, answerHtml, creditsHtml, photoHtml, eraseHtml, quitHtml, helpHtml, ruleHtml, resultLine, resultHtml, finalHtml, kyokuName, who, CALLS } from './view.js';
import { STORY, parse, talkAt, AGAIN, LEFT } from './story.js';
import { CARD_W, CARD_H, LEVELS, cardRows, cardTotal, cardSvg, toPng } from './card.js';
import { play as sound, setVolume, wake, unlock, hush, tap } from './sound.js';
import { bgm, setBgmVolume } from './bgm.js';
import { swallow } from './swallow.js';
import { follow } from './hint.js';
import { steadyText } from './textzoom.js';
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams();
const KEY = 'mahjong.rules', PLAY_KEY = 'mahjong.play';
const ME = 0;
let rules = load();
function load() {
try { return makeRules(JSON.parse(localStorage.getItem(KEY))); } catch { return makeRules(); }
}
function renderRules() {
$('rules').innerHTML = RULE_GROUPS.map(([name, items]) => `<fieldset><legend>${name}</legend>${items.map(([key, label, options]) =>
`<div class="rule ${rules[key] === MLEAGUE[key] ? '' : 'changed'}"><span id="r-${key}">${label}</span><div role="group" aria-labelledby="r-${key}">${options.map(([v, text], i) =>
`<button data-rule="${key}" data-index="${i}" aria-pressed="${rules[key] === v}">${text}</button>`).join('')}</div></div>`).join('')}</fieldset>`).join('');
$('reset').disabled = RULE_ITEMS.every((r) => rules[r.key] === r.standard);
}
function setRules(next) {
rules = makeRules(next);
localStorage.setItem(KEY, JSON.stringify(rules));
renderRules();
}
$('rules').addEventListener('click', (e) => {
const b = e.target.closest('[data-rule]');
if (!b) return;
const { rule, index } = b.dataset;
setRules({ ...rules, [rule]: RULE_ITEMS.find((r) => r.key === rule).options[index][0] });
document.querySelector(`[data-rule="${rule}"][data-index="${index}"]`).focus();
});
$('reset').onclick = () => setRules(MLEAGUE);
$('start').onclick = start;
const SPEEDS = {
normal: { label: 'ふつう', think: 450, beat: 250, chi: 600, pon: 600, kan: 900, riichi: 1000, still: 600, win: 1100, end: 900, start: 1400, reveal: 1 },
fast: { label: '速い', think: 300, beat: 120, chi: 300, pon: 300, kan: 450, riichi: 500, still: 450, win: 700, end: 450, start: 700, reveal: 0.5 },
max: { label: '最速', think: 150, beat: 0, chi: 0, pon: 0, kan: 0, riichi: 0, still: 350, win: 500, end: 0, start: 0, reveal: 0 },
};
let prefs = { speed: 'normal', volume: 60, bgm: 50, level: 'normal' };
try {
const p = JSON.parse(localStorage.getItem(PLAY_KEY)) ?? {};
if (Object.hasOwn(SPEEDS, p.speed)) prefs.speed = p.speed;
if (['easy', 'normal', 'pro'].includes(p.level)) prefs.level = p.level; else if (p.hard === true) prefs.level = 'pro';
for (const k of ['volume', 'bgm']) if (p[k] >= 0 && p[k] <= 100) prefs[k] = p[k];
} catch {  }
const MY_STILL = 200;
const pace = () => (query.has('fast') ? { ...SPEEDS.max, think: 0, still: 0, win: 0 } : SPEEDS[prefs.speed]);
function renderPrefs() {
$('speeds').innerHTML = Object.entries(SPEEDS).map(([k, s]) => `<button data-speed="${k}" aria-pressed="${prefs.speed === k}">${s.label}</button>`).join('');
$('volume').value = prefs.volume;
$('bgm').value = prefs.bgm;
setVolume(prefs.volume / 100);
setBgmVolume(prefs.bgm / 100);
}
const savePrefs = () => localStorage.setItem(PLAY_KEY, JSON.stringify(prefs));
$('speeds').addEventListener('click', (e) => {
const k = e.target.dataset.speed;
if (!k) return;
prefs.speed = k;
savePrefs();
renderPrefs();
});
$('volume').addEventListener('input', () => { prefs.volume = Number($('volume').value); setVolume(prefs.volume / 100); savePrefs(); });
$('volume').addEventListener('change', () => sound('discard'));
$('bgm').addEventListener('input', () => { prefs.bgm = Number($('bgm').value); setBgmVolume(prefs.bgm / 100); savePrefs(); });
let g = null;
let loop = null;
let run = 0;
let ready = false;
let readyAt = 0;
let seen = 0, seenHand = 0;
let doraShown = 1;
let stage = {};
let skip = null;
let picked = null, touch = false;
let riichiMode = false, choices = [], hovered = null, cueTimers = [];
const toggles = { noCall: false, autoWin: false, tsumogiri: false };
let dama = false;
function start() {
wake();
loop = null;
const seed = query.has('seed') ? Number(query.get('seed')) : Math.floor(Math.random() * 2 ** 31);
open(createGame(rules, seed));
flow();
}
function open(next) {
run++;
stopCues();
dropHint();
g = next;
seenHand = 0;
Object.keys(toggles).forEach((k) => { toggles[k] = false; });
ready = riichiMode = false;
hovered = picked = null;
if (query.has('seed')) window.game = g;
$('fx').innerHTML = '';
$('overlay').hidden = true;
$('title').hidden = $('free').hidden = true;
$('game').hidden = false;
$('game').classList.toggle('looping', !!loop);
document.querySelector('[data-rewind]').hidden = !loop || !knowsRewind();
fit();
}
const LOOP_KEY = 'mahjong.loop.east';
const HINT_FROM = 10;
const HINTS = 3;
const freeHint = query.has('hint');
const bestKey = (puzzle, level = prefs.level) => ({ easy: 'easy:', normal: '', pro: 'hard:' })[level] + puzzle.id;
let best = {};
try { best = JSON.parse(localStorage.getItem(LOOP_KEY)) ?? {}; } catch {  }
const knowsRewind = () => !!best.rewound || Object.entries(best).some(([k, v]) => k !== 'reached' && typeof v === 'number' && v > 1);
const showsLaps = () => knowsRewind() || !!best.ended;
const reached = () => (query.has('all') ? PUZZLES.length - 1
: Math.min(PUZZLES.length - 1, Math.max(best.reached ?? 0, ...PUZZLES.map((p, i) => (best[p.id] || best[`hard:${p.id}`] || best[`easy:${p.id}`] ? i + 1 : 0)))));
const extrasOpen = () => (query.has('all') ? EXTRAS.length : !best.dawn ? 0
: Math.min(EXTRAS.length, 1 + Math.max(best.extra ?? 0, ...EXTRAS.map((p, i) => (['', 'hard:', 'easy:'].some((k) => best[k + p.id]) ? i + 1 : 0)))));
const hasRecord = (level) => !!best[bestKey({ id: 'truth' }, level)];
function renderTitle() {
$('title').innerHTML = titleHtml({ record: hasRecord(prefs.level), reached: reached(), best, bestKey, level: prefs.level, volume: prefs.volume, bgm: prefs.bgm, extra: extrasOpen(), fresh: !Object.keys(best).length, all: query.has('all'), laps: showsLaps() });
}
$('title').addEventListener('click', (e) => {
if (e.target.dataset.erase !== undefined) { askErase(false); return; }
if (e.target.dataset.help !== undefined) { showHelp('難易度', helpHtml); return; }
if (e.target.dataset.record !== undefined) { showRecord(prefs.level); return; }
if (e.target.dataset.rule !== undefined) { showHelp('ルール', ruleHtml); return; }
const h = e.target.dataset.level;
if (h) { prefs.level = h; savePrefs(); renderTitle(); document.querySelector(`[data-level="${h}"]`).focus(); return; }
const b = e.target.closest('[data-loop]'); if (b) enterLoop(Number(b.dataset.loop));
});
$('title').addEventListener('input', (e) => {
for (const k of ['volume', 'bgm']) if (e.target.dataset[k] !== undefined) { prefs[k] = Number(e.target.value); renderPrefs(); savePrefs(); }
});
$('title').addEventListener('change', (e) => { if (e.target.dataset.volume !== undefined) sound('discard'); });
for (const type of ['pointerover', 'focusin']) $('title').addEventListener(type, (e) => { const t = e.target.closest('[data-time]'); if (t) setClock($('title'), t.dataset.time); });
function askErase(second) {
const d = $('erase');
d.innerHTML = eraseHtml(second);
d.dataset.second = second;
if (!d.open) d.showModal();
d.querySelector('[data-no]').focus();
}
$('quit').innerHTML = quitHtml;
$('quit').addEventListener('click', (e) => {
if (e.target.closest('[data-yes],[data-no]')) $('quit').close();
if (e.target.closest('[data-yes]')) toTitle();
});
$('erase').addEventListener('click', (e) => {
const d = $('erase');
if (e.target.closest('[data-yes]')) { if (d.dataset.second === 'true') { d.close(); erase(); } else askErase(true); } else if (e.target.closest('[data-no]')) d.close();
});
function showHelp(label, html) {
$('help').ariaLabel = label;
$('help').innerHTML = html;
$('help').showModal();
}
$('help').addEventListener('click', (e) => { if (e.target === $('help') || e.target.closest('[data-no]')) $('help').close(); });
async function erase() {
const at = minutes(best.dawn ? '0:00' : PUZZLES[reached()].time), face = document.querySelector('#title .face');
for (const k of [LOOP_KEY, 'mahjong.loop']) localStorage.removeItem(k);
best = {};
bgm(null, { fade: 1 });
sound('unwind');
setClock($('title'), at);
const leaving = swallow(face, at);
$('title').classList.add('leaving');
const layer = await leaving;
hush();
$('title').classList.remove('leaving');
toTitle();
$('title').classList.add('arriving');
layer.remove();
setTimeout(() => $('title').classList.remove('arriving'), 1700);
}
function enterLoop(index) {
wake();
const puzzle = PUZZLES[index] ?? EXTRAS[index - PUZZLES.length];
loop = { index, puzzle, count: 1, known: new Set(), log: [], carry: puzzle.extra ? {} : best.carry?.[index] ?? usualCarry(index), truth: !!puzzle.truth && !!best.ended, level: prefs.level, hard: prefs.level === 'pro', peeked: freeHint, hints: HINTS, laps: showsLaps() };
if (puzzle.truth && !loop.truth && !knowsRewind()) loop.carry = { ...loop.carry, fate: FATE };
loop.lines = [aim().answer.split(' ')];
open(newLoop(puzzle, loop.carry));
stage = { hold: true };
render();
bgm('night');
const got = best.wins ?? [], left = puzzle.wins ? winsLeft(puzzle.wins, got) : 0;
showScene(left || (puzzle.wins && got.length === puzzle.wins.length) ? [`${story().intro[0]}\n${LEFT(left)}`] : story().intro, puzzle.time, () => { $('overlay').hidden = true; bgm('night', { level: 0.7 }); flow(); }, '配牌を開く');
}
const story = () => STORY[loop.truth ? 'truth' : loop.puzzle.id];
const aim = () => (loop.truth ? loop.puzzle.truth : loop.puzzle);
const HINT_WAIT = query.has('fast') ? 0 : 1500, THINKERS = 3;
let thinkers = [], asked = null, hint = null;
function askHint() {
if (!ready || asked || hint || (!freeHint && !loop.hints)) return;
const { goal, answer } = aim(), id = `${run}/${g.history.length}`, line = loop.lines.find((l) => follow(g, l) !== null) ?? null;
const mine = asked = { id, line, bad: [], left: line ? 1 : THINKERS };
while (thinkers.length < mine.left) thinkers.push(Object.assign(new Worker(new URL('./hintworker.js', import.meta.url), { type: 'module' }), { onmessage: ({ data }) => heard(data) }));
for (const w of thinkers.slice(0, mine.left)) w.postMessage({ id, g, goal, answer: answer.split(' '), known: !!line, ms: 1350 });
renderHint();
if (HINT_WAIT) setTimeout(() => { if (asked === mine) tellHint(); }, HINT_WAIT);
}
function heard({ id, line, bad }) {
if (asked?.id !== id) return;
asked.line ??= line;
if (bad) asked.bad = bad; else asked.left--;
if (!HINT_WAIT && (asked.line || !asked.left)) tellHint();
}
function tellHint() {
const { line, bad } = asked, code = line?.[g.history.filter(([s]) => s === ME).length], a = code && (legal(g, ME).find((x) => encode(x) === code) ?? legal(g, ME).find((x) => sameMove(g.rules, encode(x)) === sameMove(g.rules, code)));
stopThinking();
if (a) { if (!loop.lines.includes(line)) loop.lines.push(line); if (!freeHint) loop.hints--; }
hint = { bad, action: a ?? null, tile: a?.t === 'discard' ? a.tile : null };
if (a) sound('prompt');
render();
if (!a) {
const el = document.createElement('p');
el.className = 'sense';
el.textContent = 'いい手が見えてこない';
$('fx').append(el);
setTimeout(() => el.remove(), 2600);
}
}
function stopThinking() {
if (asked && asked.left > 0 && !loop?.lines.includes(asked.line)) { thinkers.forEach((w) => w.terminate()); thinkers = []; }
asked = null;
}
function dropHint() { stopThinking(); hint = null; document.querySelector('#fx .sense')?.remove(); }
function renderHint() {
const b = document.querySelector('[data-hint]');
b.hidden = !loop || loop.level !== 'easy' || freeHint;
if (b.hidden) return;
b.textContent = asked ? '考え中' : `ヒント　残り${loop.hints}回`;
b.disabled = !ready || !loop.hints || !!asked || !!hint;
}
let scene = null;
function showScene(pages, time, then, last = '次へ', to = null) {
scene = { pages: pages.map(parse), at: -1, then, last, now: typeof (to ?? time) === 'number' ? to ?? time : minutes(to ?? time) };
const o = $('overlay');
o.classList.remove('done');
o.innerHTML = sceneHtml(time, last === '配牌を開く' ? actName(loop.puzzle, loop.puzzle.time, loop.truth) : '');
o.hidden = false;
o.querySelector('[data-skip]').hidden = pages.length === 1;
if (to !== null) { o.offsetWidth; setClock(o, to); }
turnPage();
o.querySelector('.main').focus({ preventScroll: true });
}
function turnPage() {
const o = $('overlay'), s = scene;
if (!s) return;
if (s.winding) { s.winding(); return; }
if (++s.at >= s.pages.length) { scene = null; s.then(); return; }
const lines = s.pages[s.at];
o.querySelector('.lines').innerHTML = linesHtml(lines);
o.querySelector('.main').textContent = s.at === s.pages.length - 1 ? s.last : '次へ';
if (s.at === s.pages.length - 1) o.querySelector('[data-skip]').hidden = true;
const cue = () => { for (const l of lines) { if (l.clock) setClock(o, s.now = minutes(l.clock)); if (l.sound) sound(l.sound); } };
const photo = lines.find((l) => l.photo)?.photo;
if (photo === 'photo') o.querySelector('.scene').insertAdjacentHTML('beforeend', photoHtml);
else if (photo) o.querySelector('.photo').classList.add(photo);
const back = lines.find((l) => l.wind);
if (!back) { cue(); return; }
o.querySelector('.lines').innerHTML = '';
windBack(s, minutes(back.wind), () => { o.querySelector('.lines').innerHTML = linesHtml(lines); cue(); });
}
function windBack(s, to, then) {
const o = $('overlay'), from = s.now, N = 18, hands = o.querySelectorAll('.hour, .minute');
let n = 0;
bgm(null, { fade: 1.5 });
hands.forEach((h) => { h.style.transition = 'rotate .11s ease-out'; });
const finish = () => {
clearInterval(timer);
s.winding = null;
if (scene !== s) return;
setClock(o, s.now = to);
then();
};
const step = () => {
if (scene !== s) { finish(); return; }
n++;
setClock(o, from + (to - from) * n / N);
sound(n % 2 ? 'tick' : 'tock');
if (n === N) { clearInterval(timer); setTimeout(() => { if (s.winding) finish(); }, 600); }
};
const timer = setInterval(step, 190);
s.winding = finish;
step();
}
function showSheet(html) {
const o = $('overlay');
o.innerHTML = html;
o.classList.add('done');
o.hidden = false;
o.querySelector('.main, .quiet').focus({ preventScroll: true });
}
function endLoop() {
if (!loop.ended) {
loop.ended = true;
const { fate, ...carry } = loop.carry, wall = newLoop(loop.puzzle, carry).wall;
seenSpots(g).forEach((i) => { if (g.wall[i] === wall[i]) loop.known.add(i); });
loop.carry = carry;
loop.log.push([loop.count, resultLine(g)]);
}
run++;
ready = false;
const dawned = !!loop.puzzle.truth && goalMet(g, loop.puzzle.truth.goal) && (loop.truth || knowsRewind());
if (dawned) loop.truth = true;
const { puzzle, count, truth } = loop, midnight = puzzle.truth && goalMet(g, { draw: true });
const ending = loop.ending = dawned ? 'truth' : goalMet(g, puzzle.goal) ? 'clear' : null;
const win = ending && puzzle.wins ? winOf(g, puzzle.wins) : null;
if (ending) {
if (!loop.peeked) {
const k = bestKey(ending === 'truth' ? { id: 'truth' } : puzzle, loop.level);
best[k] = Math.min(count, best[k] ?? Infinity);
if (win) best.wins = [...new Set([...best.wins ?? [], win.id])];
}
if (puzzle.truth) best.ended = 1;
if (dawned) best.dawn = 1;
if (!puzzle.truth && !puzzle.extra) best.carry = { ...best.carry, [loop.index + 1]: carryOf(g) };
if (puzzle.extra) best.extra = Math.max(best.extra ?? 0, loop.index - PUZZLES.length + 1);
else best.reached = Math.max(best.reached ?? 0, Math.min(loop.index + 1, PUZZLES.length - 1));
localStorage.setItem(LOOP_KEY, JSON.stringify(best));
}
const first = !ending && !knowsRewind();
if (first) { best.rewound = 1; loop.laps = true; localStorage.setItem(LOOP_KEY, JSON.stringify(best)); }
loop.answer = truth && ending !== 'clear' ? puzzle.truth.answer : win ? win.answer : puzzle.answer;
$('fx').innerHTML = '';
const sheet = () => {
sound(ending === 'truth' || (win && !win.answer) ? 'yakuman' : ending ? 'mangan' : 'flip');
showSheet(loopEndHtml(g, { ...loop, points: backPoints(g), ending, final: ending && (!!puzzle.truth || !!puzzle.extra),
win, answer: ending ? (loop.answer ? '回答例' : null) : count >= HINT_FROM ? '回答例（以後は記録なし）' : null }));
};
const pages = ending ? null : midnight ? STORY[puzzle.id][goalMet(g, puzzle.truth.goal) ? 'flicker' : 'renchan'] : loop.log.length === 1 ? story().again ?? (first && !puzzle.extra ? AGAIN : null) : null;
if (!pages) sheet();
else if (midnight) showScene(pages, clockNow(g, puzzle), sheet);
else { sound('rewind'); showScene(pages, clockNow(g, puzzle), sheet, '次へ', puzzle.time); }
}
function goForward() {
const { ending, index, puzzle } = loop, truth = ending === 'truth';
if (puzzle.extra) { toTitle(); return; }
const pages = STORY[truth ? 'truth' : puzzle.id].clear;
bgm(truth ? null : 'night', { fade: 3 });
showScene(pages, truth ? '0:00' : clockNow(g, puzzle), truth ? showCredits : puzzle.truth ? toTitle : () => enterLoop(index + 1), puzzle.truth && !truth ? '席に着く' : '次へ');
}
function toggleAnswer(button) {
const old = document.querySelector('.sheet .answer');
if (old) old.remove();
else {
if (!goalMet(g, loop.puzzle.goal) && !(loop.truth && goalMet(g, loop.puzzle.truth.goal))) loop.peeked = true;
button.closest('.menu').insertAdjacentHTML('afterend', answerHtml(loop.puzzle, loop.answer));
}
button.setAttribute('aria-pressed', !old);
}
function showCredits() {
const o = $('overlay');
o.classList.remove('done');
const end = structuredClone(g);
nextHand(end);
o.innerHTML = creditsHtml(end.final, [...PUZZLES.map((p) => [actName(p), best[bestKey(p, loop.level)]]), [actName(PUZZLES.at(-1), '0:00', true), best[bestKey({ id: 'truth' }, loop.level)]]]);
bgm('dawn');
const roll = o.querySelector('.roll'), moving = roll.firstElementChild.getAnimations();
if (!moving.length) roll.classList.add('end');
moving.forEach((a) => a.finished.then(() => roll.classList.add('end'), () => {}));
}
let hold = null, heldSkip = false;
const rollNow = () => (g ? document.querySelector('.roll') : null);
function holdStart() {
const roll = rollNow();
heldSkip = false;
if (!roll || roll.classList.contains('end') || hold) return;
roll.classList.add('hold');
hold = setTimeout(() => { holdEnd(); tap(); heldSkip = true; $('overlay').classList.add('done'); roll.classList.add('end'); }, 900);
}
function holdEnd() { clearTimeout(hold); hold = null; rollNow()?.classList.remove('hold'); }
function rollClick() {
if (heldSkip) { heldSkip = false; return; }
if (!rollNow().classList.contains('end')) return;
const { level } = loop;
toTitle();
if (hasRecord(level)) showRecord(level);
}
async function showRecord(level) {
const d = $('record'), rows = cardRows(best, (p) => bestKey(p, level)), total = cardTotal(rows);
const blob = await toPng(cardSvg(level, rows)), file = new File([blob], 'mugen-mahjong.png', { type: 'image/png' });
const url = URL.createObjectURL(blob), canShare = !!navigator.canShare?.({ files: [file] });
d.innerHTML = `<img src="${url}" width="${CARD_W}" height="${CARD_H}" alt="難易度 ${LEVELS[level]}、合計 ${total === null ? '―' : `${total}周`}">
    <div class="menu">${canShare ? '<button class="main" data-share>共有</button>' : ''}<a class="button" href="${url}" download="${file.name}">画像を保存</a><button class="quiet" data-no>閉じる</button></div>`;
d.onclose = () => URL.revokeObjectURL(url);
d.onclick = (e) => {
if (e.target === d || e.target.closest('[data-no]')) d.close();
else if (e.target.closest('[data-share]')) navigator.share({ files: [file], text: `無間麻雀 ～ もう一局　難易度 ${LEVELS[level]}${total === null ? '' : `　合計 ${total}周`}${location.protocol === 'https:' ? `\n${location.origin}${location.pathname}` : ''}` }).catch(() => {});
};
d.showModal();
}
$('stage').addEventListener('pointerdown', (e) => { if (e.button === 0) holdStart(); });
for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, holdEnd);
addEventListener('keydown', (e) => { if (rollNow() && !e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); holdStart(); } });
addEventListener('keyup', (e) => { if (rollNow() && (e.key === 'Enter' || e.key === ' ')) { holdEnd(); rollClick(); tap(); } });
async function goBack(index) {
const history = g.history;
loop.count++;
loop.spoke = null;
loop.ended = false;
open(index ? rewind(loop.puzzle, history, index, loop.carry) : newLoop(loop.puzzle, loop.carry));
const id = run;
if (index) { seenHand = g.handNo; seen = g.calls.length; doraShown = g.doraCount; }
stage = { hold: true };
render();
sound('rewind');
const k = pace().start ? Math.max(500, pace().start / 2) : 0;
$('table').style.setProperty('--rewind', `${k}ms`);
$('table').classList.add('rewinding');
if (k) await sleep(k);
$('table').classList.remove('rewinding');
if (id === run) flow();
}
function toTitle() {
run++;
loop = null;
scene = null;
renderTitle();
stopCues();
$('fx').innerHTML = '';
g = null;
$('overlay').innerHTML = '';
bgm(query.has('free') ? null : 'night');
$('game').hidden = true;
$('title').hidden = query.has('free');
$('free').hidden = !query.has('free');
document.querySelector('#title .main')?.focus({ preventScroll: true });
}
const sleep = (ms, canSkip = false) => new Promise((done) => {
const finish = () => { clearTimeout(t); if (skip === finish) skip = null; done(); };
const t = setTimeout(finish, ms);
if (canSkip) skip = finish;
});
function play(action) {
if (!ready) return;
dropHint();
ready = riichiMode = false;
hovered = picked = null;
act(g, ME, action);
flow(action.t === 'discard');
}
function autoAction(list) {
const win = list.find((a) => a.t === 'tsumo' || a.t === 'ron');
if (win) return toggles.autoWin ? win : null;
if (g.phase === 'call') return toggles.noCall ? list.at(-1) : null;
if (list.length === 1) return list[0];
if (toggles.tsumogiri && g.drawn !== null && !list.some((a) => a.t === 'kyuushu' || (a.riichi && !dama))) return list.find((a) => a.t === 'discard' && a.tile === g.drawn);
return null;
}
async function flow(discarded = false) {
const id = ++run;
const wait = async (ms, canSkip) => { if (ms > 0) await sleep(ms, canSkip); return id === run; };
ready = riichiMode = false;
for (;;) {
const p = pace();
if (seenHand !== g.handNo && g.phase !== 'over') {
seenHand = g.handNo;
seen = 0;
doraShown = 1;
$('fx').innerHTML = '';
stage = { hold: true };
render();
callout(null, 'start', `${kyokuName(g)} ${g.honba}本場\n親番：${who(g, g.dealer)}`);
if (!await wait(p.start, true)) return;
}
const calls = g.calls.slice(seen);
if (discarded) {
discarded = false;
const riichi = calls.find((c) => c.t === 'riichi');
if (riichi) seen++;
stage = { hold: true, fresh: true };
render();
sound('discard');
if (riichi) callout(riichi.seat, 'riichi');
if (!await wait(riichi ? p.riichi : p.beat, !!riichi)) return;
continue;
}
if (calls.length) {
seen = g.calls.length;
const kind = calls[0].t, won = g.phase === 'end';
stage = { hold: true, glow: won ? g.result.wins[0].tile : kind === 'kan' ? null : g.lastDiscard?.tile };
if (!won || p.win > 0) {
render();
if (won && !await wait(calls.some((c) => c.seat === ME) ? Math.min(MY_STILL, p.still) : p.still, true)) return;
calls.forEach((c) => callout(c.seat, c.t));
if (!await wait(won ? p.win : p[kind], true)) return;
}
}
if (g.doraCount > doraShown) { doraShown = g.doraCount; if (g.phase !== 'end') sound('flip'); }
if (g.phase === 'end') {
if (!g.result.wins && p.end > 0) {
stage = {};
render();
callout(null, 'ryuukyoku', g.result.reason);
if (!await wait(p.end, true)) return;
}
stage = {};
render();
showResult();
return;
}
stage = {};
if (g.phase === 'over') { render(); return; }
if (g.phase === 'call') {
const cpu = [0, 1, 2, 3].find((s) => s !== ME && legal(g, s).length);
if (cpu !== undefined) { act(g, cpu, decide(g, cpu)); continue; }
}
const seat = g.phase === 'act' ? g.turn : ME;
render();
let action;
if (seat !== ME) {
if (!await wait(p.think)) return;
action = decide(g, seat);
} else {
if (loop && g.phase === 'act') chat();
action = autoAction(legal(g, ME));
if (g.phase === 'act' && g.drawn !== null) sound('draw');
if (!action) {
if (g.phase === 'call') sound('prompt');
ready = true;
readyAt = performance.now();
renderHint();
if (loop && freeHint) askHint();
return;
}
if (!await wait(p.think)) return;
action = autoAction(legal(g, ME));
if (!action) continue;
}
act(g, seat, action);
discarded = action.t === 'discard';
}
}
function callout(seat, kind, text = CALLS[kind]) {
sound(kind, seat === null ? undefined : (seat - ME + 4) % 4);
const place = `c${seat === null ? 'x' : (seat - ME + 4) % 4}`;
document.querySelectorAll(`#fx .${place}`).forEach((old) => old.remove());
const el = document.createElement('b');
el.className = `call ${place} ${kind}`;
el.textContent = text;
$('fx').append(el);
setTimeout(() => el.remove(), Math.max(650, pace()[kind === 'ron' || kind === 'tsumo' ? 'win' : kind === 'ryuukyoku' ? 'end' : kind]));
}
function chat() {
const n = g.history.filter(([s, a]) => s === ME && a.t === 'discard').length;
if (loop.spoke === n) return;
loop.spoke = n;
for (const { seat, text } of talkAt(loop.puzzle.id, n, loop.count, !!best.ended)) {
document.querySelectorAll(`#fx .t${seat}`).forEach((old) => old.remove());
const el = document.createElement('p');
el.className = `talk t${seat}`;
el.textContent = text;
$('fx').append(el);
setTimeout(() => el.remove(), 4500);
}
}
const stopCues = () => { cueTimers.forEach(clearTimeout); cueTimers = []; };
function showResult() {
const { html, cues } = resultHtml(g, ME, loop), k = pace().reveal, o = $('overlay');
o.innerHTML = html;
o.style.setProperty('--k', k);
o.classList.toggle('done', k === 0);
o.hidden = false;
o.querySelector('.main').focus({ preventScroll: true });
stopCues();
if (k === 0) { const last = cues.findLast(([, name]) => name !== 'points'); if (last) sound(last[1], last[2]); return; }
cueTimers = cues.map(([at, name, n]) => setTimeout(() => sound(name, n), at * k * 1000));
}
const LABEL = { tsumo: 'ツモ', ron: 'ロン', pon: 'ポン', chi: 'チー', minkan: 'カン', ankan: 'カン', kakan: 'カン', kyuushu: '九種九牌', pass: 'パス' };
function buttons(list) {
choices = list.filter((a) => a.t !== 'discard');
const many = (t) => choices.filter((a) => a.t === t).length > 1 || (t.endsWith('kan') && t !== 'minkan');
const html = choices.map((a, i) => {
const ids = a.tiles ?? (a.t === 'ankan' ? [a.type * 4 + 1] : a.t === 'kakan' ? [a.tile] : []);
return `<button data-choice="${i}" class="${a.t} ${hint?.action && encode(hint.action) === encode(a) ? 'lit' : ''}">${LABEL[a.t]}${ids.length && many(a.t) ? ids.map((id) => tileHtml(g.rules, id)).join('') : ''}</button>`;
});
if (list.some((a) => a.riichi)) html.push(`<button data-riichi class="riichi ${hint?.action?.riichi && !riichiMode ? 'lit' : ''}" aria-pressed="${riichiMode}">${riichiMode ? 'リーチをやめる' : 'リーチ'}</button>`);
if (html.length && g.phase === 'act') html.push('<span class="pass-space"></span>');
return html.join('');
}
function render(hover = null, sideOnly = false) {
const quiet = g.phase === 'end' || g.phase === 'over';
const list = quiet || stage.hold ? [] : legal(g, ME);
const auto = list.length ? autoAction(list) : null;
const discards = auto ? [] : list.filter((a) => a.t === 'discard' && !!a.riichi === riichiMode).map((a) => a.tile);
if (!discards.includes(picked)) picked = null;
const seenNow = loop && new Set([...loop.known, ...seenSpots(g, stage.hold)]);
const ui = { ...stage, picked, hint: hint && { ...hint, tile: !!hint.action?.riichi === riichiMode ? hint.tile : null }, loop: loop && { ...loop, known: seenNow }, discards, dim: list.length > 0 && (riichiMode || (g.phase === 'act' && g.banned.length > 0)), buttons: auto ? '' : buttons(list), toggles };
if (!sideOnly) {
$('table').innerHTML = tableHtml(g, ME, ui);
$('table').classList.toggle('hush', g.phase === 'end' && !!g.result.wins && !stage.fresh);
}
ui.waits = (hover ?? picked) !== null ? waits(g, ME, hover ?? picked) : null;
$('info').innerHTML = (loop ? loopSideHtml : sideHtml)(g, ME, ui);
renderHint();
if (sideOnly) return;
const o = $('overlay');
o.hidden = g.phase !== 'over';
if (g.phase === 'over') {
o.classList.add('done');
o.innerHTML = finalHtml(g);
o.querySelector('.main').focus({ preventScroll: true });
}
}
$('stage').addEventListener('click', (e) => {
if (!g) return;
if (rollNow()) { rollClick(); return; }
const b = e.target.closest('[data-tile],[data-choice],[data-riichi],[data-toggle],[data-next],[data-title],[data-again],[data-quit],[data-rewind],[data-back],[data-forward],[data-page],[data-skip],[data-answer],[data-credits],[data-hint],[data-rule]');
if (!b) {
if (e.target.closest('#overlay')) { stopCues(); $('overlay').classList.add('done'); }
else if (!e.target.closest('#side')) skip?.();
return;
}
const d = b.dataset;
if (d.tile !== undefined) {
const a = ready && legal(g, ME).find((x) => x.t === 'discard' && x.tile === Number(d.tile) && !!x.riichi === riichiMode);
if (a && touch && picked !== a.tile) { picked = a.tile; render(); } else if (a) play(a);
} else if (d.choice !== undefined) play(choices[d.choice]);
else if (d.riichi !== undefined) { if (ready) { riichiMode = !riichiMode; render(); } }
else if (d.toggle) {
toggles[d.toggle] = !toggles[d.toggle];
if (d.toggle === 'tsumogiri') dama = ready && legal(g, ME).some((a) => a.riichi);
if (ready && autoAction(legal(g, ME))) flow(); else if (g.phase === 'end') render(null, true); else render();
} else if (d.skip !== undefined) { if (scene) scene.at = scene.pages.length - 1; turnPage(); }
else if (d.page !== undefined) turnPage();
else if (d.hint !== undefined) askHint();
else if (d.back !== undefined) goBack(Number(d.back));
else if (d.answer !== undefined) toggleAnswer(b);
else if (d.credits !== undefined) showCredits();
else if (d.forward !== undefined) goForward();
else if (d.rewind !== undefined) { if ($('overlay').hidden && g.history.some(([s]) => s === ME)) { stopCues(); endLoop(); } }
else if (d.next !== undefined && loop) { stopCues(); endLoop(); }
else if (d.next !== undefined) { stopCues(); toggles.tsumogiri = toggles.noCall = false; nextHand(g); if (g.phase === 'over') sound('mangan'); flow(); }
else if (d.again !== undefined) start();
else if (d.title !== undefined) toTitle();
else if (d.quit !== undefined) $('quit').showModal();
else if (d.rule !== undefined) showHelp('ルール', ruleHtml);
});
$('stage').addEventListener('keydown', (e) => {
if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.tile !== undefined) { e.preventDefault(); e.target.click(); }
});
$('stage').addEventListener('contextmenu', (e) => {
e.preventDefault();
if (!g || !ready || touch) return;
if (riichiMode) { riichiMode = false; render(); return; }
const list = legal(g, ME);
if (list.some((a) => a.t === 'ron')) return;
if (g.phase === 'call') { play({ t: 'pass' }); return; }
if (g.drawn === null || performance.now() - readyAt < 300 || list.some((a) => a.t !== 'discard' || a.riichi)) return;
play({ t: 'discard', tile: g.drawn });
});
$('table').addEventListener('pointerover', (e) => {
const id = e.target.closest?.('[data-tile]')?.dataset.tile ?? null;
if (e.pointerType === 'touch' || id === hovered || !g || !ready || g.phase !== 'act') return;
hovered = id;
render(id === null ? null : Number(id), true);
});
function fit() {
const tall = !!loop && innerHeight / innerWidth >= 1.3, W = tall ? 900 : 1200;
const k = Math.min(innerWidth / W, innerHeight / (tall ? 1420 : 800)), H = tall ? innerHeight / k : 800, s = $('stage').style;
$('game').classList.toggle('tall', tall);
s.width = `${W}px`;
s.height = `${H}px`;
s.setProperty('--mem', `${Math.min(50, ((H - 800 - 76) / 9 - 7) * 0.75).toFixed(1)}px`);
s.transform = `translate(${(innerWidth - W * k) / 2}px, ${(innerHeight - H * k) / 2}px) scale(${k})`;
}
steadyText();
addEventListener('resize', () => { steadyText(); fit(); });
addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; }, true);
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, (e) => { if (type !== 'pointerdown' || e.pointerType === 'mouse') unlock(); }, { capture: true, passive: true });
for (const type of ['click', 'contextmenu']) addEventListener(type, tap);
renderRules();
renderPrefs();
toTitle();
if (query.has('start')) start();
