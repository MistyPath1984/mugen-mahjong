import { typeOf } from './tiles.js';
import { tileHtml, typeHtml } from './face.js';
import { wallStrip, goalText, playAnswer, minutes, clockNow, CAST, PUZZLES, EXTRAS, winsShown } from './loop.js';
import { doraIndicators, uraIndicators, remaining, waits, isFuriten, seatWind, ranking } from './game.js';
const WINDS = '東南西北';
export const NAMES = ['あなた', 'CPU1', 'CPU2', 'CPU3'];
export const CALLS = { chi: 'チー', pon: 'ポン', kan: 'カン', riichi: 'リーチ', ron: 'ロン', tsumo: 'ツモ' };
export const who = (g, seat) => (g.names ?? NAMES)[seat];
export const num = (n) => n.toLocaleString('ja-JP').replace('-', '−');
const signed = (n) => (n > 0 ? `+${num(n)}` : n < 0 ? num(n) : '0');
export const kyokuName = (g) => `${WINDS[g.kyoku >> 2]}${g.kyoku % 4 + 1}局`;
function meldHtml(g, m, seat, glow = null) {
const r = g.rules, lit = (id) => (id === glow ? 'glow' : '');
if (m.type === 'ankan') return `<span class="meld">${m.tiles.map((id, i) => tileHtml(r, i === 0 || i === 3 ? null : id, lit(id))).join('')}</span>`;
const rel = (m.from - seat + 4) % 4;
const added = m.type === 'kakan' ? m.tiles.at(-1) : null;
const rest = m.tiles.filter((id) => id !== m.called && id !== added).sort((a, b) => a - b);
const side = `<span class="lay">${added !== null ? tileHtml(r, added, `turned ${lit(added)}`) : ''}${tileHtml(r, m.called, `turned ${lit(m.called)}`)}</span>`;
const parts = rest.map((id) => tileHtml(r, id));
parts.splice(rel === 3 ? 0 : rel === 2 ? 1 : parts.length, 0, side);
return `<span class="meld">${parts.join('')}</span>`;
}
function riverHtml(g, seat, ui) {
const tiles = [];
let turn = false;
for (const r of g.players[seat].river) {
if (r.riichi) turn = true;
if (r.by !== null) continue;
const last = g.lastDiscard?.tile === r.tile && (g.phase !== 'end' || ui.fresh);
tiles.push(tileHtml(g.rules, r.tile, `${turn ? 'turned' : ''} ${r.tsumogiri ? 'giri' : ''} ${last ? 'last' : ''} ${last && ui.fresh ? 'fresh' : ''} ${r.tile === ui.glow ? 'glow' : ''}`));
turn = false;
}
const rows = [tiles.slice(0, 6), tiles.slice(6, 12), tiles.slice(12)];
return rows.map((row) => `<div class="row">${row.join('')}</div>`).join('');
}
function handHtml(g, seat, me, ui) {
const p = g.players[seat];
const open = seat === me || (g.phase === 'end' && !ui.fresh && ((g.result.shown ?? []).includes(seat) || (g.result.wins ?? []).some((w) => w.seat === seat)));
const drawn = g.turn === seat && (g.phase === 'act' || g.result?.type === 'tsumo') ? g.drawn : null;
const ids = p.hand.filter((id) => id !== drawn).sort((a, b) => a - b);
if (drawn !== null && !(ui.hold && g.phase === 'act')) ids.push(drawn);
return ids.map((id) => {
const cls = `${id === drawn ? 'drawn' : ''} ${id === ui.glow ? 'glow' : ''} ${id === ui.picked ? 'picked' : ''}`;
if (!open) return tileHtml(g.rules, null, cls);
if (seat !== me) return tileHtml(g.rules, id, cls);
const ok = ui.discards.includes(id);
return tileHtml(g.rules, id, `${cls} ${ok && ui.hint?.bad.includes(id) ? 'bad' : ''} ${ok && ui.hint?.tile === id ? 'lit' : ''} ${ok ? 'can' : ui.dim ? 'dim' : ''}`, ok ? `data-tile="${id}" role="button" tabindex="0"` : '');
}).join('');
}
function declaringSeat(g, ui) {
const s = ui.fresh ? g.lastDiscard?.seat ?? -1 : -1;
return s >= 0 && g.players[s].stick && g.players[s].river.at(-1).riichi ? s : -1;
}
const potHtml = (g, ui) => `${(g.phase === 'end' ? g.result.kyotaku ?? g.kyotaku : g.kyotaku) - (declaringSeat(g, ui) >= 0 ? 1 : 0)}本`;
export function tableHtml(g, me, ui) {
const declaring = declaringSeat(g, ui);
const seats = [0, 1, 2, 3].map((i) => {
const s = (me + i) % 4, p = g.players[s];
const won = g.phase === 'end' && !ui.fresh && g.result.wins?.some((w) => w.seat === s);
return `<section class="seat s${i} ${won ? 'won' : ''}">
      <div class="river">${riverHtml(g, s, ui)}</div>
      <div class="line"><div class="hand">${handHtml(g, s, me, ui)}</div><div class="melds">${p.melds.slice().reverse().map((m) => meldHtml(g, m, s, ui.glow)).join('')}</div></div>
      ${p.stick && s !== declaring ? '<u class="stick"></u>' : ''}
    </section>`;
}).join('');
const scores = g.phase === 'end' ? g.result.before : g.scores;
const drawing = ui.hold && g.phase === 'act' && g.drawn !== null;
const plates = [0, 1, 2, 3].map((i) => {
const s = (me + i) % 4;
return `<div class="plate p${i} ${g.turn === s && g.phase === 'act' && !drawing ? 'on' : ''} ${s === g.dealer ? 'dealer' : ''}"><em>${WINDS[seatWind(g, s) - 27]}</em><span>${num(scores[s] + (s === declaring ? 1000 : 0))}</span></div>`;
}).join('');
const names = [0, 1, 2, 3].map((i) => `<span class="name n${i}">${who(g, (me + i) % 4)}</span>`).join('');
return `${seats}${names}<div class="center">${plates}<div class="info"><b>${kyokuName(g)}</b><span>${g.honba}本場</span><span class="left">残り<i>${String(remaining(g) + (drawing && !g.rinshan ? 1 : 0)).padStart(2, '\u2007')}</i></span></div></div>
    <div class="actions">${ui.buttons}</div>`;
}
function waitsHtml(g, me, ui) {
const myTurn = g.turn === me && g.phase === 'act';
let info = '';
const w = ui.waits ?? (myTurn && ui.hold && g.drawn !== null ? waits(g, me, g.drawn) : myTurn ? [] : waits(g, me));
if (w.length) {
const seen = new Array(34).fill(0);
const see = (id) => { seen[typeOf(id)]++; };
g.players[me].hand.filter((id) => !(myTurn && ui.hold && id === g.drawn)).forEach(see);
doraIndicators(g).forEach(see);
for (const p of g.players) { p.melds.forEach((m) => m.tiles.forEach(see)); p.river.filter((r) => r.by === null).forEach((r) => see(r.tile)); }
info = `<h2>待ち${isFuriten(g, me, w) ? '<strong>フリテン</strong>' : ''}</h2><div class="waits ${w.length > 5 ? 'many' : ''}">${w.map((t) => `<span>${typeHtml(g.rules, t)}<i>${4 - seen[t]}枚</i></span>`).join('')}</div>`;
}
return info;
}
export function sideHtml(g, me, ui) {
const dora = Array.from({ length: 5 }, (_, i) => tileHtml(g.rules, doraIndicators(g)[i] ?? null)).join('');
return `<h2>ドラ表示牌</h2><div class="dora">${dora}</div>
    <h2>供託</h2><p class="pot">${potHtml(g, ui)}</p>
    <div class="toggles">${[['noCall', '鳴きなし'], ['autoWin', '自動アガリ'], ['tsumogiri', 'ツモ切り']].map(([k, label]) => `<button data-toggle="${k}" aria-pressed="${!!ui.toggles[k]}">${label}</button>`).join('')}</div>
    <div class="info2">${waitsHtml(g, me, ui)}</div>`;
}
export function loopSideHtml(g, me, ui) {
const { puzzle, count, known, hard, laps: shown } = ui.loop;
const strip = hard ? '' : wallStrip(g, known, ui.hold).map((s) =>
`<span class="${s.past ? 'past' : ''} ${s.mine ? 'mine' : ''} ${s.now ? 'now' : ''}">${tileHtml(g.rules, s.tile)}</span>`).join('');
return `<div class="goal"><div><b>${actTitle(puzzle, ui.loop.truth)}</b><span>「${goalText(puzzle.goal).replace('から', 'から<wbr>')}」</span>${shown ? `<small>${count}周目</small>` : ''}</div>${clockHtml(clockNow(g, puzzle, ui.hold))}</div>
    <div class="indicators"><h2>ドラ表示牌</h2><div class="dora small">${doraIndicators(g).map((id) => tileHtml(g.rules, id)).join('')}</div><h2>供託</h2><p>${potHtml(g, ui)}</p></div>
    ${hard ? '' : `<h2 class="memory">山の記憶<em>自分のツモ</em></h2><div class="strip">${strip}</div>`}
    <div class="info2">${waitsHtml(g, me, ui)}</div>`;
}
export function resultLine(g) {
if (g.phase !== 'end') return '途中で戻った';
if (!g.result.wins) return g.result.reason;
return g.result.wins.map((w) => `${who(g, w.seat)} ${w.from === null ? 'ツモ' : `ロン（${who(g, w.from)}から）`} ${num(w.points)}点`).join('、');
}
export function answerHtml(puzzle, answer) {
const { g, steps } = playAnswer(puzzle, answer), tile = (id) => tileHtml(g.rules, id);
const word = { pass: '見送る', pon: 'ポン', chi: 'チー', minkan: 'カン', ankan: 'カン', kakan: 'カン', ron: 'ロン', tsumo: 'ツモ' };
return `<div class="answer">${steps.filter((s) => !s.forced).map((s) => (s.t === 'discard'
? `<span>${tile(s.tile)}<em>${s.riichi ? 'リーチ' : ''}</em></span>`
: `<span class="act">${tile(s.offered ?? s.drawn)}<em>${word[s.t]}</em></span>`)).join('')}</div>`;
}
export const actTitle = (p, after) => (p.extra ? p.act : `${p.act.length < 3 ? [...p.act].join('　') : p.act}　${(after && p.truth?.title) || p.title}`);
export const actName = (p, time = p.time, after = false) => `${actTitle(p, after)}${p.extra ? '' : `　～${time}～`}`;
const padTime = (name) => name.replace(/～(?=\d:)/, '～<u class="pad">0</u>');
const laps = (n) => `${String(n).padStart(3, '\u2007')}周`;
export function clockHtml(at) {
const ring = Array.from({ length: 60 }, (_, i) => `<path d="M0-${i % 5 ? 85 : 82}V-88" transform="rotate(${i * 6})"${i % 5 ? '' : ' stroke-width="2.4"'}/>`).join('');
const face = ['十二', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一'].map((t, i) => {
const a = i * Math.PI / 6, x = 68 * Math.sin(a), y = -68 * Math.cos(a);
return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"${t.length > 1 ? ' class="two"' : ''}>${t}</text>`;
}).join('');
return `<svg class="wallclock" viewBox="-120 -120 240 240" aria-hidden="true">
    <path class="wood" d="M-48-116H48L116-48V48L48 116H-48L-116 48V-48Z"/><circle class="rim" r="98"/><circle class="dial" r="92"/>
    <g class="ticks">${ring}</g><g class="nums">${face}</g>
    <path class="hour" d="M-4 10L-3-44L0-52L3-44L4 10Z" ${hand(at, 0.5)}/><path class="minute" d="M-2.6 14L-1.8-72L0-80L1.8-72L2.6 14Z" ${hand(at, 6)}/><circle class="pin" r="5"/></svg>`;
}
const hand = (at, k) => `style="rotate:${(at * k).toFixed(2)}deg"`;
export function setClock(root, time) {
const at = typeof time === 'number' ? time : minutes(time);
root.querySelector('.hour').style.rotate = `${at * 0.5}deg`;
root.querySelector('.minute').style.rotate = `${at * 6}deg`;
}
export const winsHtml = (p, got = []) => (p.wins && got.length ? `<em class="wins"><u class="head">結末：</u>${winsShown(p.wins, got).map((w) => (got.includes(w.id) ? `<u>${w.name}</u>` : '<u class="yet">？？</u>')).join('')}</em>` : '');
export const titleHtml = ({ record, reached, best, bestKey, level, volume, bgm, fresh, extra, all, laps: shown }) => `<div class="face">${clockHtml(best.dawn ? 1440 : minutes(PUZZLES[reached].time))}</div>
  <div class="entry"><h1>無間麻雀<small>～ もう一局</small></h1>
    ${fresh && !all ? '' : `<ol>${PUZZLES.slice(0, reached + 1).map((p, i) => `<li><button data-loop="${i}" data-time="${p.truth && best.dawn ? '0:00' : p.time}"><b>${padTime(actName(p, p.truth && best.dawn ? '0:00' : p.time, best.ended))}</b><span>${goalText(p.goal)}</span><i>${shown && best[bestKey(p)] ? laps(best[bestKey(p)]) : ''}</i></button></li>`).join('')}${EXTRAS.slice(0, extra).map((p, i) => `<li><button data-loop="${PUZZLES.length + i}" data-time="0:00"><b>${actName(p)}</b><span>${goalText(p.goal)}</span><i>${best[bestKey(p)] ? laps(best[bestKey(p)]) : ''}</i>${winsHtml(p, best.wins)}</button></li>`).join('')}</ol>`}
    <div class="foot"><button class="main" data-loop="${reached}">${fresh ? 'はじめる' : 'つづける'}</button><button class="quiet" data-rule>ルール</button>${record ? '<button class="quiet" data-record>結果</button>' : ''}<button class="quiet" data-erase ${fresh ? 'disabled' : ''}>データクリア</button>
      <span role="group" aria-label="難易度"><em>難易度</em>${[['easy', 'イージー'], ['normal', 'ノーマル'], ['pro', 'プロ']].map(([v, label]) => `<button data-level="${v}" aria-pressed="${level === v}">${label}</button>`).join('')}<button class="quiet round" data-help aria-label="難易度の説明">？</button></span>
      <label>BGM<input type="range" data-bgm min="0" max="100" step="5" value="${bgm}"></label>
      <label>効果音<input type="range" data-volume min="0" max="100" step="5" value="${volume}"></label></div></div>`;
export const helpHtml = `<div class="body"><h2>難易度</h2><dl><dt>イージー</dt><dd>ノーマルに加えて、ヒントを 1 つの幕で 3 回まで使える。目標に続く手が光り、切ると終わる牌は赤く沈む。</dd>
  <dt>ノーマル</dt><dd>一度見た牌が「山の記憶」に残る。自分のツモと、ほかの三人がツモ切りした牌がわかる。</dd>
  <dt>プロ</dt><dd>「山の記憶」が出ない。見た牌は自分で覚える。</dd></dl>
  <p>牌山と三人の打ち方は同じ。記録は難易度ごとに残る。</p></div><div class="menu"><button class="main" data-no>閉じる</button></div>`;
export const ruleHtml = `<div class="body"><h2>ルール</h2><dl><dt>対局</dt><dd>東風戦。持ち点は 25,000 点、1 本場は 300 点。</dd>
  <dt>連荘</dt><dd>親のアガリかテンパイで連荘。アガリやめとテンパイやめはなし。</dd>
  <dt>ドラ</dt><dd>赤ドラは五萬・五筒・五索に 1 枚ずつ。一発・裏ドラ・槓ドラ・槓裏あり。槓ドラはすぐめくる。</dd>
  <dt>鳴き</dt><dd>喰いタン・後付けあり。喰い替えなし。</dd>
  <dt>リーチ</dt><dd>フリテンでも、1,000 点未満でも、ツモ番がなくてもできる。</dd>
  <dt>ロン</dt><dd>二人以上が同時ならアタマハネ。</dd>
  <dt>点数</dt><dd>切り上げ満貫あり。13 翻以上も三倍満。役満は複合する。連風牌の雀頭は 2 符。</dd>
  <dt>流局</dt><dd>ノーテン罰符は場に 3,000 点。途中流局と流し満貫はなし。</dd></dl>
  <h2>操作</h2><dl><dt>マウス</dt><dd>牌をクリックで切る。右クリックでパスとツモ切り。</dd>
  <dt>指</dt><dd>牌に触れると選び、同じ牌にもう一度触れると切る。</dd></dl></div>
  <div class="menu"><button class="main" data-no>閉じる</button></div>`;
export const quitHtml = `<p>メニューに戻ります</p>
  <div class="menu"><button class="quiet" data-no autofocus>対局に戻る</button><button class="main" data-yes>本当にやめる</button></div>`;
export const eraseHtml = (second) => `<p>${second ? '元には戻せません。本当に消しますか？' : '幕の進みと周の記録をすべて消します。'}</p>
  <div class="menu">${[`<button class="main" data-yes>${second ? '本当に消す' : '消す'}</button>`, '<button class="quiet" data-no>やめる</button>'][second ? 'slice' : 'reverse']().join('')}</div>`;
export const photoHtml = `<div class="photo"><svg viewBox="0 0 300 230" aria-hidden="true">
  <rect width="300" height="230" rx="4" fill="#5a3421"/><rect x="16" y="16" width="268" height="198" fill="#cdb98f"/>
  <path d="M16 16h268v120H16z" fill="#b9a276"/><circle cx="228" cy="52" r="20" fill="#e2d3ad" stroke="#7a6242" stroke-width="4"/><path d="M228 52V39M228 52l8 5" stroke="#7a6242" stroke-width="3"/>
  <g fill="#4d3a28"><circle cx="108" cy="84" r="22"/><circle cx="96" cy="62" r="11"/><path d="M70 172c0-42 14-62 38-62s40 20 40 62z"/></g>
  <g fill="#392a1d"><circle cx="172" cy="76" r="24"/><path d="M128 172c0-46 16-68 44-68s46 22 46 68z"/></g>
  <path d="M16 164h268v50H16z" fill="#6f7f66"/><g fill="#efe4c6">${[84, 102, 120, 138, 156, 174, 192, 210].map((x) => `<rect x="${x}" y="152" width="16" height="22" rx="2"/>`).join('')}</g></svg><i></i></div>`;
export const sceneHtml = (time, head) => `<div class="scene" data-page><div class="face">${clockHtml(typeof time === 'number' ? time : minutes(time))}</div>
  <div class="page"><h2>${head}</h2><div class="lines" aria-live="polite"></div><div class="turn"><button class="main" data-page></button><button class="quiet" data-skip>飛ばす</button></div></div></div>`;
export const linesHtml = (lines) => lines.filter((l) => l.text).map(({ name, text }) => (name
? `<p class="says${name === '声' ? ' voice' : ''}"><b>${name}</b><span>「${text.replace(/。$/, '')}」</span></p>` : `<p><span>${text}</span></p>`)).join('');
export function loopEndHtml(g, { laps: shown, puzzle, truth, log, points, ending, final, win, answer }) {
const rows = log.slice(-6).map(([n, text]) => `<tr>${shown ? `<th>${laps(n)}目</th>` : ''}<td>${text}</td></tr>`).join('');
return `<div class="sheet loop"><p class="where">${actName(puzzle, ending === 'truth' ? '0:00' : puzzle.time, truth)}</p>
    <h2 class="reason">${ending ? `${shown ? `${log.at(-1)[0]}周で` : ''}${ending === 'truth' ? '終局！' : '突破'}` : '時が戻る'}</h2>
    ${win ? `<p class="win"><b>${win.name}</b>${win.answer ? '' : '<strong>すごい！！！！</strong>'}</p>` : ''}
    <table class="log">${rows}</table>
    ${ending ? '' : `<h3>この牌を切る前に戻る</h3><div class="back">${points.map((p) => `<button data-back="${p.index}">${tileHtml(g.rules, p.tile)}</button>`).join('')}</div>`}
    <div class="menu">${final ? '' : '<button class="quiet" data-title>幕を選ぶ</button>'}${answer ? `<button class="quiet" data-answer aria-pressed="false">${answer}</button>` : ''}${ending ? `<button class="main" data-forward>${puzzle.extra ? 'タイトルへ' : 'つづきへ'}</button>` : '<button class="main" data-back="0">配牌から もう一局</button>'}</div></div>`;
}
export const creditsHtml = (final, records) => `<div class="roll"><div>
  <h2>無間麻雀<small>～ もう一局</small></h2>
  <dl class="pairs">${final.map((f) => `<dt>${f.rank}位　${CAST[f.seat]}</dt><dd>${num(f.score)}</dd>`).join('')}</dl>
  <dl class="pairs">${records.map(([name, n]) => `<dt>${padTime(name)}</dt><dd>${n ? laps(n) : '―'}</dd>`).join('')}</dl>
  <dl><dt>企画・制作</dt><dd>MistyPath1984</dd></dl>
  <dl><dt>問題作成</dt><dd>AI（Claude）を使って作成</dd></dl>
  <h2>0:00</h2></div>
  <p class="hint"><span>長押しでスキップ</span><span>クリックでタイトルへ</span></p></div>`;
const step = (at, cls = '') => `class="step ${cls}" style="--at:${at.toFixed(2)}"`;
function winHtml(g, w, t, cues) {
const r = g.rules;
const head = `${who(g, w.seat)}　${w.from === null ? 'ツモ' : `ロン（${who(g, w.from)}から）`}`;
const hasUra = g.players[w.seat].riichi && r.ura;
const start = t;
t += 0.6;
let uraAt = null;
const showUra = () => { t += 0.15; uraAt = t; cues.push([t, 'flip']); t += 0.4; };
const yaku = w.yaku.map((y, i) => {
if (y.name === '裏ドラ') showUra();
const at = t;
cues.push([at, 'yaku', i]);
t += 0.25;
return `<li ${step(at)}><span>${y.name}</span><i>${y.yakuman ? (y.yakuman === 2 ? 'ダブル役満' : '役満') : `${String(y.han).padStart(2, '\u2007')}翻`}</i></li>`;
}).join('');
if (hasUra && uraAt === null) showUra();
t += 0.15;
const grade = w.base >= 8000 ? 'yakuman' : w.base >= 2000 ? 'mangan' : 'plain';
const size = w.yakuman ? w.limit : `${w.fu}符 ${w.han}翻${w.limit ? `　${w.limit}` : ''}`;
const html = `<div class="win"><h2 ${step(start)}>${head}</h2>
    <div ${step(start, 'shown')}>${w.hand.map((id) => tileHtml(r, id)).join('')}${tileHtml(r, w.tile, 'drawn')}${w.melds.map((m) => meldHtml(g, m, w.seat)).join('')}</div>
    <div class="doras"><b ${step(start + 0.3)}>ドラ表示牌${doraIndicators(g).map((id) => tileHtml(r, id)).join('')}</b>${hasUra ? `<b ${step(uraAt)}>裏ドラ表示牌${uraIndicators(g).map((id) => tileHtml(r, id)).join('')}</b>` : ''}</div>
    <ul class="yaku">${yaku}</ul><p ${step(t, `size ${grade}`)}><span>${size}</span><b>${num(w.points)}点</b></p></div>`;
cues.push([t, grade]);
return [html, t + (grade === 'yakuman' ? 1.4 : grade === 'mangan' ? 0.8 : 0.5)];
}
export function resultHtml(g, me, loop = null) {
const res = g.result, wins = res.wins ?? [], cues = [];
let t = 0, body = '';
for (const w of wins) { const [html, next] = winHtml(g, w, t, cues); body += html; t = next; }
if (!wins.length) {
body = `<h2 class="reason">${res.reason}</h2>${res.type === 'draw' ? `<p class="tenpai">テンパイ: ${res.shown.length ? res.shown.map((s) => who(g, s)).join('・') : 'なし'}</p>` : ''}`;
t = 0.4;
}
if (res.deltas.some((d) => d)) cues.push([t, 'points']);
const was = ranking(g, res.before), now = ranking(g, res.after);
const rows = [0, 1, 2, 3].map((i) => (me + i) % 4).map((s) => {
const a = was.indexOf(s) + 1, b = now.indexOf(s) + 1;
return `<tr><th>${who(g, s)}</th><td>${num(res.before[s])}</td>
      <td class="${res.deltas[s] > 0 ? 'up' : res.deltas[s] < 0 ? 'down' : ''}"><span ${step(t)}>${signed(res.deltas[s])}</span></td>
      <td><span ${step(t + 0.3)}>${num(res.after[s])}</span></td>
      <td class="rank ${b < a ? 'up' : b > a ? 'down' : ''}"><span ${step(t + 0.3)}>${b}位<i>${b < a ? '▲' : b > a ? '▼' : ''}</i></span></td></tr>`;
}).join('');
return { cues, html: `<div class="sheet"><p class="where">${kyokuName(g)} ${g.honba}本場${loop?.laps ? `　${loop.count}周目` : ''}</p>${body}
    <table class="points">${rows}</table><button class="main" data-next>次へ</button></div>` };
}
export function finalHtml(g) {
const rows = g.final.map((f) => `<tr><th>${f.rank}位</th><th>${who(g, f.seat)}</th><td>${num(f.score)}</td>
    <td class="${f.points > 0 ? 'up' : 'down'}">${f.points > 0 ? '+' : f.points < 0 ? '−' : ''}${Math.abs(f.points).toFixed(1)}</td></tr>`).join('');
return `<div class="sheet"><h2 class="reason">終局</h2><table class="points">${rows}</table>
    <div class="menu"><button class="quiet" data-title>ルール設定へ</button><button class="main" data-again>もう一度</button></div></div>`;
}
