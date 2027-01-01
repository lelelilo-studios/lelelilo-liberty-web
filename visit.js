const $ = id => document.getElementById(id);
const ask = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches || ask.has('phone');
const kept = (() => { try { return ask.has('capture') ? null : JSON.parse(sessionStorage.getItem('stood') || 'null'); } catch { return null; } })();
const afloat = !ask.has('at') && !kept;
const FIRST = { outside: 10.2, surfaces: 2.6, plants: 1.6, ...(afloat ? {} : { ground: 7.6 }) };
const LATER = ['harbour', 'rooms', 'statue', ...(touch ? [] : ['surfaces-fine'])];
async function fetched(url, onpart) {
const res = await fetch(url);
if (!res.ok) throw new Error(`${url.split('?')[0]} did not arrive (${res.status})`);
const all = +res.headers.get('content-length') || 0;
if (!res.body) return new Uint8Array(await res.arrayBuffer());
const reader = res.body.getReader(), parts = [];
let got = 0;
for (;;) {
const { done, value } = await reader.read();
if (done) break;
parts.push(value); got += value.length;
onpart?.(got, all);
}
const out = new Uint8Array(got);
let at = 0;
for (const p of parts) { out.set(p, at); at += p.length; }
return out;
}
function drawings(bytes) {
const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), text = new TextDecoder(), out = {};
let at = 8;
for (let n = v.getUint32(4, true); n > 0; n--) {
const l = v.getUint32(at, true), name = text.decode(bytes.subarray(at + 4, at + 4 + l));
at += 4 + l;
const size = v.getUint32(at, true);
at += 4;
if (name.startsWith('plan/')) out[name.slice(5, -5)] = URL.createObjectURL(new Blob([bytes.slice(at, at + size)], { type: 'image/webp' }));
at += size;
}
return out;
}
export function first(build, onpart) {
const got = {}, all = Object.values(FIRST).reduce((a, b) => a + b);
return Promise.all(Object.entries(FIRST).map(([p, mb]) => fetched(`packs/${p}.pak?v=${build}`, n => {
got[p] = Math.min(mb, n / 1e6);
onpart(Object.values(got).reduce((a, b) => a + b) / all);
})));
}
function sound(game, build) {
let ctx = null, node = null, on = (() => { try { return localStorage.getItem('sound') !== 'off'; } catch { return true; } })();
const show = () => { $('sound').setAttribute('aria-pressed', String(on)); $('waves').style.display = on ? '' : 'none'; };
const wake = async () => {
if (ctx) { if (on && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); return; }
if (!on || !window.AudioContext || !window.AudioWorkletNode) return;
ctx = new AudioContext({ latencyHint: 'interactive' });
try {
const program = fetch(`pkg/sound.wasm?v=${build}`).then(r => { if (!r.ok) throw new Error(`the sound did not arrive (${r.status})`); return r.arrayBuffer(); });
await ctx.audioWorklet.addModule(`sound.js?v=${build}`);
const it = new AudioWorkletNode(ctx, 'liberty', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { bytes: await program, seed: 1 + Math.random() * 1e6 | 0 } });
it.connect(ctx.destination);
node = it;
} catch (e) { console.warn(e); }
};
for (const t of ['pointerup', 'keydown', 'click']) addEventListener(t, wake);
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
show();
return {
toggle() { on = !on; try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* private */ } show(); if (on) wake(); },
tell() {
const h = game.heard();
if (!node || h.length < 16) return;
h[15] = on ? 0 : 1;
node.port.postMessage(h, [h.buffer]);
},
get playing() { return !!node && ctx.state === 'running' && on; },
};
}
if (self.GPUDevice?.prototype.createRenderPipelineAsync) {
const made = new WeakMap(), one = GPUDevice.prototype.createRenderPipeline, kinds = new Map();
window.__lelelilo_making = 0;
GPUDevice.prototype.createRenderPipeline = function (what) {
if (what.label === 'half') return one.call(this, what);
const stand = {};
window.__lelelilo_making++;
const kind = what.fragment?.entryPoint || 'none', first = kinds.get(kind);
const make = first ? first.then(() => this.createRenderPipelineAsync(what)) : this.createRenderPipelineAsync(what);
if (!first) kinds.set(kind, make);
make.then(p => { made.set(stand, p); window.__lelelilo_making--; },
e => dispatchEvent(new CustomEvent('lelelilo-error', { detail: `a graphics program was refused: ${e.message}` })));
return stand;
};
const pass = GPURenderPassEncoder.prototype, plain = pass.setPipeline;
pass.setPipeline = function (p) { plain.call(this, made.get(p) || p); };
}
export function visit(game, build, first) {
const spaces = game.spaces().map(([id, name, text, x, y, z, floor], i) => ({ i, id, name, text, x, y, z, floor }));
const floors = game.floors().map(([id, name, x, y, w, h]) => ({ id, name, x, y, w, h }));
window.__lelelilo_told = () => [...game.told()];
const ears = sound(game, build);
window.__lelelilo_sound = () => ears.playing;
let pictures = afloat ? {} : drawings(first[3]);
first.forEach(p => game.pack(p));
let solid;
const ground = new Promise(r => { solid = r; });
if (!afloat) solid();
(async () => {
for (const p of [...(afloat ? ['ground'] : []), ...LATER]) {
for (let tries = 0; ; tries++) {
try { const b = await fetched(`packs/${p}.pak?v=${build}`); game.pack(b); if (p === 'ground') { pictures = drawings(b); solid(); } break; }
catch (e) { if (tries > 4) { console.error(e); break; } await new Promise(r => setTimeout(r, 1500 * 2 ** tries)); }
}
}
$('coming').hidden = true;
if (ask.has('demo')) game.film(60, +ask.get('demo') || 1);
})();
const at = spaces.findIndex(s => s.id === ask.get('at'));
if (at >= 0) game.go(at);
else if (kept) game.stand(...kept);
else if (!afloat) game.go(0);
if (ask.has('hour')) game.hour(+ask.get('hour'));
let leaving = false;
addEventListener('lelelilo-lost', () => { if (!leaving) { keep(); location.reload(); } });
const keep = () => {
const t = game.told();
if (t.length && !t[6]) try { sessionStorage.setItem('stood', JSON.stringify([...t.slice(1, 6)].map(v => +v.toFixed(3)))); } catch { /* private */ }
};
addEventListener('pagehide', () => { leaving = true; keep(); });
addEventListener('pageshow', () => { leaving = false; });
setInterval(keep, 2000);
let sea = afloat;
document.body.classList.toggle('sea', sea);
const landed = () => { if (sea) { sea = false; document.body.classList.remove('sea'); hint(); } };
let going = false;
const ashore = async () => {
if (going) return;
going = true;
$('ashore').textContent = 'Going ashore…';
await ground;
$('veil').classList.add('on');
setTimeout(() => { game.go(0); landed(); setTimeout(() => $('veil').classList.remove('on'), 120); }, 520);
};
const canvas = $('lelelilo');
const hand = { x: 0, y: 0, left: 0, up: 0, lift: 0, fast: false };
const keys = new Set();
let open = null;
const WALK = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const LIFT = { Space: 1, ControlLeft: -1, ControlRight: -1 };
addEventListener('keydown', e => {
if (e.code in WALK || e.code in LIFT) { if (!open) e.preventDefault(); }
if (e.repeat) return;
if (e.code === 'Escape') { if (open) show(null); return; }
if (e.code === 'KeyM' || (e.code === 'Tab' && !open)) { e.preventDefault(); show(open === 'plan' ? null : 'plan'); return; }
if (open || e.metaKey || e.altKey) return;
if (sea) { if (!/^(Shift|Control|Alt|Meta)/.test(e.code)) ashore(); return; }
if (e.code === 'KeyF') game.fly();
if (e.code === 'KeyI') words();
if (e.code === 'KeyN') ears.toggle();
keys.add(e.code);
seen();
});
addEventListener('keyup', e => keys.delete(e.code));
const drop = () => { keys.clear(); stick = null; look = null; pad.hidden = true; };
addEventListener('blur', drop);
document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); keep(); } });
const turn = (dx, dy, k) => { hand.left -= dx * k; hand.up -= dy * k; };
canvas.addEventListener('click', () => {
if (touch || open || sea || document.pointerLockElement === canvas) return;
try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* the mouse drags instead */ }
});
document.addEventListener('mousemove', e => {
if (document.pointerLockElement !== canvas) return;
if (Math.abs(e.movementX) + Math.abs(e.movementY) < 600) turn(e.movementX, e.movementY, 0.0022);
});
let stick = null, look = null;
const pad = $('pad'), knob = $('knob');
const REACH = 52;
canvas.addEventListener('pointerdown', e => {
if (sea) { ashore(); return; }
if (e.pointerType === 'mouse') { if (document.pointerLockElement !== canvas) look = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0.0042 }; }
else if (e.clientX < innerWidth * 0.45 && !stick) {
stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
pad.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; knob.style.transform = ''; pad.hidden = false;
} else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0.0058 };
try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
canvas.focus(); seen();
});
canvas.addEventListener('pointermove', e => {
if (stick?.id === e.pointerId) {
let dx = e.clientX - stick.x, dy = e.clientY - stick.y;
const l = Math.hypot(dx, dy);
hand.fast = l > REACH * 1.45;
const k = Math.min(1, l / REACH) / Math.max(l, 1);
const soft = l < 5 ? 0 : 1;
hand.x = dx * k * soft; hand.y = -dy * k * soft;
const m = Math.min(1, REACH * 1.45 / Math.max(l, 1));
knob.style.transform = `translate(${dx * m}px, ${dy * m}px)`;
pad.classList.toggle('fast', hand.fast);
} else if (look?.id === e.pointerId) {
turn(-(e.clientX - look.x), -(e.clientY - look.y), look.k); look.x = e.clientX; look.y = e.clientY;
}
});
const lift = e => {
if (stick?.id === e.pointerId) { stick = null; hand.x = hand.y = 0; hand.fast = false; pad.hidden = true; }
if (look?.id === e.pointerId) look = null;
};
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, lift);
let climb = 0;
for (const [id, v] of [['up', 1], ['down', -1]]) {
const b = $(id);
b.addEventListener('pointerdown', e => { climb = v; b.setPointerCapture(e.pointerId); });
for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { climb = 0; });
}
let here = -2, fade = 0;
const words = () => {
const s = spaces[here];
const on = $('words').hidden && s;
$('words').hidden = !on;
if (on) { $('words').textContent = s.text; $('place').classList.add('on'); clearTimeout(fade); }
$('about').setAttribute('aria-pressed', String(!!on));
};
const enter = i => {
here = i;
$('name').textContent = i >= 0 ? spaces[i].name : 'Liberty Island';
$('words').hidden = true; $('about').setAttribute('aria-pressed', 'false');
$('place').classList.add('on');
clearTimeout(fade);
fade = setTimeout(() => { if ($('words').hidden) $('place').classList.remove('on'); }, 5200);
};
$('about').addEventListener('click', () => { words(); canvas.focus(); });
$('fly').addEventListener('click', () => { game.fly(); canvas.focus(); });
$('sound').addEventListener('click', () => { ears.toggle(); canvas.focus(); });
$('map').addEventListener('click', () => show(open === 'plan' ? null : 'plan'));
$('more').addEventListener('click', () => show(open === 'credits' ? null : 'credits'));
for (const b of document.querySelectorAll('.close')) b.addEventListener('click', () => show(null));
const show = what => {
open = what;
if (what) { document.exitPointerLock?.(); keys.clear(); }
for (const p of ['plan', 'credits']) $(p).hidden = p !== what;
$('map').setAttribute('aria-pressed', String(what === 'plan'));
if (what === 'plan') { const t = game.told(); draw(t.length ? t[8] : 0); }
if (!what) canvas.focus();
};
let floor = 0;
const list = $('floors');
floors.forEach((f, i) => {
const b = document.createElement('button');
b.textContent = f.name;
b.addEventListener('click', () => draw(i));
list.prepend(b);
});
const draw = i => {
floor = i;
const f = floors[i];
[...list.children].forEach((b, k) => b.setAttribute('aria-current', String(floors.length - 1 - k === i)));
list.children[floors.length - 1 - i].scrollIntoView({ block: 'nearest', inline: 'center' });
ground.then(() => { if (floor === i) $('drawing').src = pictures[f.id]; });
$('drawing').alt = `Plan: ${f.name}`;
$('drawing').onload = () => settle($('marks'));
const marks = $('marks');
marks.replaceChildren();
for (const s of spaces.filter(s => s.floor === i)) {
const b = document.createElement('button');
b.className = 'mark';
b.dataset.id = s.id;
b.style.left = `${(s.x - f.x + f.w) / f.w * 50}%`;
b.style.top = `${(f.y + f.h - s.y) / f.h * 50}%`;
const label = document.createElement('span');
label.textContent = s.name;
b.append(label);
b.addEventListener('click', () => { game.go(s.i); show(null); });
marks.append(b);
}
settle(marks);
me();
};
const settle = marks => {
const field = marks.getBoundingClientRect(), taken = [];
if (!field.width) return;
const dots = [...marks.children].map(b => b.getBoundingClientRect());
const free = r => r.left >= field.left - 6 && r.right <= field.right + 6 && r.top >= field.top - 6 && r.bottom <= field.bottom + 6
&& !taken.some(o => r.left < o.right + 2 && r.right > o.left - 2 && r.top < o.bottom && r.bottom > o.top);
for (const d of dots) { const x = (d.left + d.right) / 2, y = (d.top + d.bottom) / 2; taken.push({ left: x - 9, right: x + 9, top: y - 9, bottom: y + 9 }); }
for (const b of marks.children) {
const l = b.firstChild;
const way = ['right', 'left', 'above', 'below'].find(w => { l.className = w; return free(l.getBoundingClientRect()); });
l.className = way ?? 'none';
if (way) taken.push(l.getBoundingClientRect());
}
};
const me = () => {
const t = game.told(), f = floors[floor], m = $('me');
m.hidden = !t.length || t[8] !== floor;
if (m.hidden) return;
m.style.left = `${(t[1] - f.x + f.w) / f.w * 50}%`;
m.style.top = `${(f.y + f.h - t[2]) / f.h * 50}%`;
m.style.transform = `translate(-50%, -50%) rotate(${90 - t[4] * 180 / Math.PI}deg)`;
};
const help = $('help');
help.replaceChildren(...(touch
? [['Left thumb', 'walk'], ['Right thumb', 'look']]
: [['W A S D', 'walk'], ['Mouse', 'look, after a click'], ['Shift', 'faster'], ['F', 'fly'], ['M', 'plan'], ['N', 'sound']]).map(([a, b]) => {
const d = document.createElement('div'), k = document.createElement('b');
k.textContent = a; d.append(k, ` ${b}`);
return d;
}));
let used = 0;
const hint = () => { help.classList.remove('gone'); setTimeout(() => help.classList.add('gone'), 14000); };
const seen = () => { if (!used) { used = 1; setTimeout(() => help.classList.add('gone'), 4000); } };
if (sea) help.classList.add('gone'); else hint();
$('ashore').textContent = touch ? 'Tap to go ashore' : 'Press a key or click to go ashore';
let was = performance.now();
const step = now => {
const dt = Math.min(0.1, (now - was) / 1000);
was = now;
let { x, y } = hand, up = climb, fast = hand.fast;
for (const k of keys) {
if (WALK[k]) { x += WALK[k][0]; y += WALK[k][1]; }
if (LIFT[k]) up += LIFT[k];
if (k === 'ShiftLeft' || k === 'ShiftRight') fast = true;
if (k === 'KeyQ') hand.left += dt * 1.6;
if (k === 'KeyE') hand.left -= dt * 1.6;
}
game.hands(open ? 0 : x, open ? 0 : y, hand.left, hand.up, up, fast);
hand.left = hand.up = 0;
ears.tell();
const t = game.told();
if (t.length) {
if (!t[12]) landed();
if (t[0] !== here && !t[6] && !sea) enter(t[0]);
$('fly').setAttribute('aria-pressed', String(!!t[6]));
$('lift').hidden = !(touch && t[6]);
if (open === 'plan') me();
}
requestAnimationFrame(step);
};
requestAnimationFrame(step);
if (ask.has('plan')) setTimeout(() => show('plan'), 500);
}
