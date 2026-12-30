import { context } from './sound.js';
const C = {
Am: [45, 40, 55, 59, 60, 64], Dm: [38, 45, 53, 57, 60, 64], Bm: [47, 41, 57, 59, 62, 65], E7: [40, 47, 56, 59, 62, 65],
A7: [45, 40, 55, 58, 61, 64], G7: [43, 38, 53, 57, 59, 64], CM: [48, 43, 52, 55, 59, 62], FM: [41, 48, 52, 55, 57, 60],
Em: [40, 47, 55, 59, 62, 64], D9: [38, 45, 54, 57, 60, 64],
};
export const SONGS = {
night: { bpm: 66, cutoff: 2600, plainFirst: true,
chords: 'Am Am Dm Dm Bm E7 Am A7 Dm G7 CM FM Bm E7 Am Am FM FM Em Em Dm G7 CM E7 Am D9 FM E7 Am FM Bm Am'.split(' '),
melody: [
[[1, 1, 72], [2, 1, 71], [3, 1, 69]], [[0, 3, 71]], [[1, 1, 74], [2, 1, 72], [3, 1, 69]], [[0, 3, 72]],
[[1, 1, 74], [2, 1, 72], [3, 1, 71]], [[0, 2, 68], [2, 2, 71]], [[0, 3.5, 69]], [[2, 1, 69], [3, 1, 73]],
[[0, 2, 74], [2, 1, 76], [3, 1, 77]], [[0, 3, 76]], [[0, 2, 74], [2, 1, 72], [3, 1, 71]], [[0, 3, 72]],
[[1, 1, 69], [2, 1, 71], [3, 1, 74]], [[0, 2, 74], [2, 2, 71]], [[0, 4, 72]], [],
[[0, 3, 76], [3, 1, 77]], [[0, 1, 76], [1, 1, 74], [2, 2, 72]], [[0, 3, 74], [3, 1, 76]], [[0, 1, 74], [1, 1, 72], [2, 2, 71]],
[[0, 2, 72], [2, 2, 77]], [[0, 4, 79]], [[0, 2, 76], [2, 2, 74]], [[0, 3, 71]],
[[1, 1, 72], [2, 1, 71], [3, 1, 69]], [[0, 3, 76]], [[1, 1, 72], [2, 1, 71], [3, 1, 69]], [[0, 3, 68]],
[[1, 1, 69], [2, 1, 71], [3, 1, 72]], [[0, 3, 76]], [[0, 1, 74], [1, 1, 72], [2, 2, 71]], [[0, 4, 69]],
] },
dawn: { bpm: 72, cutoff: 6000,
chords: 'CM Am Dm G7 Em Am Dm G7 FM G7 Em Am Dm G7 CM CM'.split(' '),
melody: [
[[1, 1, 76], [2, 1, 74], [3, 1, 72]], [[0, 3, 71]], [[1, 1, 77], [2, 1, 76], [3, 1, 72]], [[0, 3, 76]],
[[1, 1, 79], [2, 1, 76], [3, 1, 74]], [[0, 3, 72]], [[1, 1, 69], [2, 1, 72], [3, 1, 74]], [[0, 3, 71]],
[[0, 2, 72], [2, 1, 76], [3, 1, 77]], [[0, 3, 76]], [[0, 2, 74], [2, 1, 79], [3, 1, 76]], [[0, 3, 72]],
[[1, 1, 77], [2, 1, 76], [3, 1, 74]], [[0, 2, 71], [2, 2, 74]], [[0, 4, 72]], [],
] },
};
const COMP = [[[0, 2.4], [2.67, 1.2]], [[1, 2.4]], [[0, 1.4], [1.67, 2]], [[0, 3.4]]];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export function playBar(c, to, name, bar, at) {
const song = SONGS[name], n = song.chords.length, i = bar % n, beat = 60 / song.bpm;
const [root, fifth, ...voicing] = C[song.chords[i]];
const note = (midi, b, len, vol, [attack, tail], parts, pan = 0) => {
const t = at + b * beat, end = t + len * beat, g = c.createGain(), side = c.createStereoPanner();
g.gain.value = 0;
g.gain.setValueAtTime(0, t);
g.gain.linearRampToValueAtTime(vol, t + attack);
g.gain.setTargetAtTime(vol * 0.35, t + attack, 0.7);
g.gain.setTargetAtTime(0, end, tail);
side.pan.value = pan;
g.connect(side).connect(to);
for (const [ratio, amount, type = 'sine'] of parts) {
const o = c.createOscillator(), a = c.createGain();
o.type = type;
o.frequency.value = hz(midi) * ratio;
a.gain.value = amount;
o.connect(a).connect(g);
o.start(t);
o.stop(end + tail * 7);
}
};
const human = (x) => (((bar * 7 + x * 13) % 11) / 11 - 0.5) * 0.02;
for (const [b, len] of COMP[(bar + (i >> 3)) % COMP.length]) {
voicing.forEach((m, k) => note(m, b + human(k) + k * 0.012, len, 0.05, [0.012, 0.22], [[1, 1], [2, 0.22], [3, 0.05]], -0.3));
}
note(root, 0, 1.8, 0.2, [0.015, 0.1], [[1, 1], [2, 0.4], [3, 0.12]]);
note(fifth, 2 + human(5), 1.5, 0.15, [0.015, 0.1], [[1, 1], [2, 0.4], [3, 0.12]]);
if (i % 4 === 3) note(C[song.chords[(i + 1) % n]][0] + 1, 3.67, 0.3, 0.12, [0.012, 0.06], [[1, 1], [2, 0.4]]);
if (!song.plainFirst || Math.floor(bar / n) % 2) {
for (const [b, len, m] of song.melody[i]) note(m, b + human(3), len, 0.075, [0.006, 0.35], [[1, 1], [4, 0.1]], 0.2);
}
for (const [b, vol] of [[1, 0.02], [1.67, 0.008], [3, 0.02], [3.67, 0.008]]) brush(c, to, at + b * beat, vol);
}
let hiss;
function brush(c, to, t, vol) {
if (!hiss) {
hiss = new AudioBuffer({ length: 22050, sampleRate: 44100 });
const d = hiss.getChannelData(0);
for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
s.buffer = hiss;
f.type = 'bandpass';
f.frequency.value = 2200;
f.Q.value = 0.5;
g.gain.value = 0;
g.gain.setValueAtTime(0, t);
g.gain.linearRampToValueAtTime(vol, t + 0.03);
g.gain.setTargetAtTime(0, t + 0.04, 0.05);
s.connect(f).connect(g).connect(to);
s.start(t);
s.stop(t + 0.45);
}
export function radio(c, name, to = c.destination) {
const low = c.createBiquadFilter(), high = c.createBiquadFilter(), g = c.createGain();
high.type = 'highpass';
high.frequency.value = 70;
low.type = 'lowpass';
low.frequency.value = SONGS[name].cutoff;
high.connect(low).connect(g).connect(to);
return { input: high, gain: g.gain, out: g };
}
const LOUD = 0.7;
let volume = 0.5, level = 1, want = null, now = null;
const loudness = () => volume * level * LOUD;
export function bgm(name, { level: l = 1, fade = 0.6 } = {}) {
level = l;
want = name;
const c = context();
if (now && now.c !== c) now = null;
if (now && now.name !== name) {
const old = now;
now = null;
old.gain.setTargetAtTime(0, c.currentTime, fade / 3);
setTimeout(() => old.out.disconnect(), fade * 1000 + 400);
} else if (now) now.gain.setTargetAtTime(loudness(), c.currentTime, 0.3);
tick();
}
export function setBgmVolume(v) {
volume = v;
if (now) now.gain.setTargetAtTime(loudness(), context().currentTime, 0.05);
}
function tick() {
const c = context();
if (!c || c.state !== 'running' || !want || document.hidden) return;
if (now && now.c !== c) now = null;
if (!now) {
now = { c, name: want, bar: 0, next: c.currentTime + 0.15, ...radio(c, want) };
now.gain.value = 0;
now.gain.setTargetAtTime(loudness(), c.currentTime, 0.5);
}
if (now.next < c.currentTime) now.next = c.currentTime + 0.1;
while (now.next < c.currentTime + 1) {
playBar(c, now.input, now.name, now.bar++, now.next);
now.next += 240 / SONGS[now.name].bpm;
}
}
if (typeof document !== 'undefined') setInterval(tick, 200);
