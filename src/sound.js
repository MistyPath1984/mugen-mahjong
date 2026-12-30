const BOOST = 1.5 * (globalThis.matchMedia?.('(pointer: coarse)').matches ? 0.6 : 1);
let ctx, out, noiseBuffer, volume = 0.6;
function kit(c, to, at) {
const env = (t, len, vol, attack = 0.001) => {
const g = c.createGain();
g.gain.setValueAtTime(0.0001, at + t);
g.gain.exponentialRampToValueAtTime(vol, at + t + attack);
g.gain.exponentialRampToValueAtTime(0.0001, at + t + len);
g.connect(to);
return g;
};
const tone = (f, t, len, vol, { type = 'sine', to: end = f, attack } = {}) => {
const o = c.createOscillator();
o.type = type;
o.frequency.setValueAtTime(f, at + t);
o.frequency.exponentialRampToValueAtTime(end, at + t + len);
o.connect(env(t, len, vol, attack));
o.start(at + t);
o.stop(at + t + len + 0.02);
};
const noise = (f, t, len, vol, { q = 1, type = 'bandpass', attack } = {}) => {
const s = c.createBufferSource(), b = c.createBiquadFilter();
s.buffer = noiseBuffer ??= makeNoise();
s.loop = true;
b.type = type;
b.frequency.value = f;
b.Q.value = q;
s.connect(b).connect(env(t, len, vol, attack));
s.start(at + t, Math.random());
s.stop(at + t + len + 0.02);
};
const clack = (t, vol, pitch = 1) => {
const p = pitch * (0.96 + Math.random() * 0.08);
noise(3200 * p, t, 0.022, vol * 1.5, { q: 0.8 });
tone(2150 * p, t, 0.045, vol * 0.5);
tone(3420 * p, t, 0.03, vol * 0.3);
tone(240 * p, t, 0.06, vol * 0.7, { to: 130 * p });
};
const word = (name, seat) => {
const w = WORDS[name], chord = seat === 0 ? MAJOR : MINOR;
w.consonant.forEach(([f, t, len, vol, q]) => noise(f, t, len, vol, { q }));
chord.forEach((semi, i) => {
const f = w.root * 2 ** (semi / 12), end = f * 2 ** (w.glide / 12);
const o = c.createOscillator();
o.type = 'sawtooth';
o.frequency.setValueAtTime(f * 2 ** (w.scoop / 12), at + w.start);
o.frequency.exponentialRampToValueAtTime(f, at + w.start + 0.035);
o.frequency.setValueAtTime(f, at + w.start + w.vowel);
o.frequency.exponentialRampToValueAtTime(end, at + w.start + w.vowel + 0.05);
for (const [center, gain, q] of w.mouth) {
const b = c.createBiquadFilter();
b.type = 'bandpass';
b.frequency.value = center;
b.Q.value = q;
o.connect(b).connect(env(w.start, w.vowel + 0.07, gain * w.vol, 0.006));
}
o.start(at + w.start);
o.stop(at + w.start + w.vowel + 0.15);
if (w.hum) tone(end, w.start + w.vowel, w.hum, w.vol * 0.32, { type: 'triangle', attack: 0.02 });
tone(f * 2, w.start, w.ring, w.vol * 0.2 / (i + 1));
});
};
return { tone, noise, clack, word };
}
const MAJOR = [0, 4, 7], MINOR = [-3, 0, 4];
const WORDS = {
chi: { root: 1047, start: 0.05, vowel: 0.3, scoop: -1, glide: 0, hum: 0, ring: 0.36, vol: 0.24,
consonant: [[6200, 0, 0.075, 0.4, 0.8]], mouth: [[1100, 0.35, 1.2], [3100, 1.5, 1.6]] },
pon: { root: 784, start: 0.012, vowel: 0.1, scoop: -5, glide: -5, hum: 0.2, ring: 0.12, vol: 0.36,
consonant: [[900, 0, 0.018, 0.6, 0.7]], mouth: [[850, 1.5, 1.1]] },
kan: { root: 880, start: 0.022, vowel: 0.17, scoop: 3, glide: -2, hum: 0.5, ring: 0.65, vol: 0.31,
consonant: [[3400, 0, 0.03, 0.9, 1.2], [1900, 0, 0.02, 0.5, 1]], mouth: [[1000, 0.9, 1.1], [1700, 1.1, 1.4], [2900, 0.6, 2]] },
};
const PAN = [0, 0.55, 0, -0.55];
function makeNoise() {
const b = new AudioBuffer({ length: 44100 * 2, sampleRate: 44100 }), d = b.getChannelData(0);
for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
return b;
}
export const SOUNDS = {
tap: ({ tone, noise }) => { noise(1500, 0, 0.014, 0.19, { q: 0.7 }); tone(560, 0, 0.055, 0.19, { to: 400, type: 'triangle' }); },
draw: ({ clack }) => clack(0, 0.09, 1.25),
discard: ({ clack }) => clack(0, 0.42),
prompt: ({ tone }) => { tone(880, 0, 0.09, 0.13, { type: 'triangle' }); tone(1175, 0.08, 0.14, 0.13, { type: 'triangle' }); },
chi: ({ word }, seat = 0) => word('chi', seat),
pon: ({ word }, seat = 0) => word('pon', seat),
kan: ({ word }, seat = 0) => word('kan', seat),
flip: ({ clack, tone }) => { clack(0, 0.2, 1.3); [1568, 2093].forEach((f, i) => tone(f, 0.04 + i * 0.05, 0.28, 0.09, { type: 'triangle' })); },
riichi: ({ clack, tone }) => {
clack(0, 0.45);
[440, 660, 880].forEach((f, i) => tone(f, 0.05 + i * 0.05, 0.75 - i * 0.05, 0.24 - i * 0.05, { type: 'triangle', to: f * 1.01, attack: 0.09 }));
[0.42, 0.5, 0.55].forEach((t, i) => tone(1500 - i * 130, t, 0.06, 0.26, { type: 'triangle' }));
},
ron: ({ clack, tone, noise }) => {
clack(0, 0.5, 0.9);
noise(700, 0.04, 0.5, 0.22, { q: 0.5, attack: 0.09 });
tone(110, 0.05, 0.7, 0.11, { to: 73, attack: 0.1 });
[294, 440, 587, 880].forEach((f, i) => tone(f, 0.05 + i * 0.03, 0.9 - i * 0.05, 0.27 - i * 0.04, { type: 'triangle', attack: 0.07 }));
},
tsumo: ({ clack, tone }) => {
clack(0, 0.5, 0.9);
tone(131, 0.05, 0.5, 0.08, { to: 98, attack: 0.09 });
[523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.05 + i * 0.055, i === 4 ? 0.8 : 0.25, 0.26, { type: 'triangle', attack: 0.015 }));
},
rewind: ({ tone, noise }) => { noise(900, 0, 0.7, 0.25, { q: 0.8 }); [1320, 990, 660].forEach((f, i) => tone(f, i * 0.09, 0.75, 0.13, { to: f / 4 })); },
radio: ({ tone, noise }) => { noise(2400, 0, 0.16, 0.16, { q: 0.6 }); tone(1900, 0.12, 0.05, 0.05, { type: 'square' }); noise(3000, 0.17, 0.05, 0.1, { q: 1.5 }); },
bell: ({ tone }) => [0, 1.3, 2.6].forEach((t) => [196, 392, 523, 831].forEach((f, i) => tone(f, t, 2.4 - i * 0.45, 0.24 / (1 + i * 0.8), { to: f * 0.995, attack: 0.004 }))),
unwind: ({ clack, tone, noise }) => {
for (let k = 1; k <= 44; k++) clack(0.7 + 4.3 * (k / 44) ** (1 / 3), 0.05 + k * 0.0025, 1.3 + k * 0.01);
tone(45, 1.5, 3.6, 0.3, { to: 150, attack: 2.6 });
noise(500, 3.6, 1.7, 0.12, { q: 0.6 });
},
tick: ({ clack }) => clack(0, 0.26, 1.15),
tock: ({ clack }) => clack(0, 0.26, 0.82),
reveal: ({ tone, noise }) => {
[2093, 3136].forEach((f, i) => tone(f, 0, 1.1 - i * 0.4, 0.08 / (i + 1)));
tone(55, 0.12, 3.2, 0.22, { to: 52, attack: 0.05 });
[110, 165, 233].forEach((f, i) => tone(f, 0.12, 3 - i * 0.3, 0.09 / (1 + i * 0.4), { type: 'triangle', attack: 0.06 }));
noise(300, 0.12, 1.4, 0.08, { q: 0.6 });
},
down: ({ tone, noise }) => { noise(420, 0.42, 0.07, 0.3, { q: 0.7 }); tone(170, 0.42, 0.16, 0.28, { to: 85 }); },
start: ({ tone }) => [[392, 0], [587, 0.13]].forEach(([f, t]) => tone(f, t, 0.5, 0.17, { type: 'triangle', attack: 0.01 })),
ryuukyoku: ({ tone }) => { tone(392, 0, 0.35, 0.2, { type: 'triangle' }); tone(294, 0.2, 0.6, 0.2, { type: 'triangle' }); },
yaku: ({ tone, clack }, n = 0) => { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(n, 7)] / 12); clack(0, 0.18, 1.2); tone(f, 0, 0.2, 0.22, { type: 'triangle' }); },
plain: ({ tone }) => [523, 784].forEach((f) => tone(f, 0, 0.45, 0.28, { type: 'triangle' })),
mangan: ({ tone, noise }) => {
tone(98, 0, 0.5, 0.22, { to: 65, attack: 0.07 });
noise(5200, 0, 0.35, 0.09, { type: 'highpass', attack: 0.03 });
[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.03, 0.8, 0.14, { type: 'triangle' }));
},
yakuman: ({ tone, noise }) => {
noise(900, 0, 0.9, 0.35, { q: 0.4 });
[82, 123, 171, 233, 318, 447, 611].forEach((f, i) => tone(f, 0, 2.6 - i * 0.25, 0.26 / (1 + i * 0.35), { to: f * 0.985, attack: 0.008 }));
[784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.35 + i * 0.09, 0.9, 0.12, { type: 'triangle' }));
},
points: ({ tone }) => [0, 0.05, 0.1].forEach((t, i) => tone(1300 + i * 160, t, 0.05, 0.1, { type: 'triangle' })),
};
export function output(c, vol) {
const g = c.createGain(), limit = c.createDynamicsCompressor();
g.gain.value = vol * BOOST;
limit.threshold.value = -9;
limit.ratio.value = 12;
limit.attack.value = 0.002;
limit.release.value = 0.12;
g.connect(limit).connect(c.destination);
return g;
}
export function schedule(c, to, name, at, arg) {
if (WORDS[name] && PAN[arg]) {
const side = c.createStereoPanner();
side.pan.value = PAN[arg];
side.connect(to);
to = side;
}
SOUNDS[name](kit(c, to, at), arg);
}
export const context = () => ctx;
export function wake() {
if (!ctx) { ctx = new AudioContext(); out = output(ctx, volume); }
if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
let stuck = 0, triedAt = -Infinity;
export function unlock() {
if (ctx?.state === 'running') { stuck = 0; return; }
const at = performance.now();
if (at - triedAt > 600) { stuck++; triedAt = at; }
if (ctx && stuck > 3) { ctx.close().catch(() => {}); ctx = null; stuck = 0; }
wake();
const s = ctx.createBufferSource();
s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
s.connect(ctx.destination);
s.start();
}
export function hush() {
if (!ctx) return;
const old = out;
old.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
setTimeout(() => old.disconnect(), 400);
out = output(ctx, volume);
}
export function setVolume(v) {
volume = v;
if (out) out.gain.setTargetAtTime(v * BOOST, ctx.currentTime, 0.01);
}
let lastPlay = -Infinity;
export function tap() { if (performance.now() - lastPlay > 60) play('tap'); }
export function play(name, arg) {
lastPlay = performance.now();
if (volume === 0) return;
wake();
const c = ctx, asked = lastPlay, ring = () => schedule(c, out, name, c.currentTime + 0.005, arg);
if (c.state === 'running') ring();
else c.resume().then(() => { if (c === ctx && performance.now() - asked < 400) ring(); }, () => {});
}
