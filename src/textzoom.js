const PX = /^([\d.]+)px$/;
let probe = null, patched = false;
function measure() {
if (!probe) {
probe = document.createElement('div');
probe.setAttribute('aria-hidden', 'true');
probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;white-space:nowrap;font:100px/1 sans-serif';
probe.textContent = '無';
document.body.append(probe);
}
const k = probe.offsetHeight / 100;
return k > 0.3 && Math.abs(k - 1) > 0.02 ? k : 1;
}
function patch(rules) {
for (const r of rules) {
if (r.cssRules?.length) patch(r.cssRules);
const size = r.style?.fontSize.match(PX);
if (size) r.style.setProperty('font-size', `calc(${size[1]}px / var(--text-zoom, 1))`, r.style.getPropertyPriority('font-size'));
}
}
export function steadyText() {
const k = measure();
if (k !== 1 && !patched) { patched = true; for (const s of document.styleSheets) patch(s.cssRules); }
if (patched) document.documentElement.style.setProperty('--text-zoom', k);
}
