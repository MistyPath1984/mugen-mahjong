import { clockHtml } from './view.js';
const FADE = 700, SPIN = 4300;
export function swallow(face, at) {
return new Promise((done) => {
const box = face.getBoundingClientRect(), layer = document.createElement('div');
layer.id = 'swallow';
layer.innerHTML = clockHtml(at);
const svg = layer.firstElementChild, hour = svg.querySelector('.hour'), minute = svg.querySelector('.minute'), pin = svg.querySelector('.pin');
const s0 = box.width / 240;
const x0 = (innerWidth / 2 - box.left - box.width / 2) / s0, y0 = (innerHeight / 2 - box.top - box.height / 2) / s0;
const s1 = Math.hypot(innerWidth, innerHeight) / 2 / 5 * 1.15;
const draw = (p) => {
const near = p ** 2.2, s = s0 * (s1 / s0) ** near, stay = Math.max(0, 1 - p / 0.5) ** 2 * s0 / s;
svg.setAttribute('viewBox', `${x0 * stay - innerWidth / s / 2} ${y0 * stay - innerHeight / s / 2} ${innerWidth / s} ${innerHeight / s}`);
const turn = 360 * 11 * p ** 3;
minute.style.rotate = `${at * 6 + turn}deg`;
hour.style.rotate = `${at * 0.5 + turn / 4}deg`;
pin.style.fill = `color-mix(in srgb, var(--wall) ${Math.round(Math.max(0, near - 0.45) / 0.55 * 100)}%, var(--red))`;
};
draw(0);
document.body.append(layer);
const start = performance.now();
let over = false;
const finish = () => { if (over) return; over = true; done(layer); };
const frame = (t) => {
if (over) return;
const p = Math.max(0, t - start - FADE) / SPIN;
draw(Math.min(1, p));
if (p >= 1) finish(); else requestAnimationFrame(frame);
};
layer.addEventListener('click', finish);
if (matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(finish, FADE);
else requestAnimationFrame(frame);
});
}
