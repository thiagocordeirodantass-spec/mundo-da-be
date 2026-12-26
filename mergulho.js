/* Tela inicial: um mergulho em 3D por todos os lugares do Mundo da Bê.
   O palco é criado uma vez e guardado: ao voltar, ela reaparece onde estava. */
(() => {
const HTML = `<canvas class="mg-mar3d" aria-hidden="true"></canvas><canvas class="mg-far" aria-hidden="true"></canvas><canvas class="mg-girl3d" aria-hidden="true"></canvas><canvas class="mg-near" aria-hidden="true"></canvas>
<section class="mg-surface">
  <div class="mg-sky" aria-hidden="true"><div class="mg-stars"></div><div class="mg-shoot"></div><div class="mg-sun"></div>
  <svg class="mg-cloud a" viewBox="0 0 600 150"><path d="M20 122Q70 86 130 98Q168 30 252 58Q318 8 386 60Q458 48 482 98Q548 88 590 122Z"/></svg><svg class="mg-cloud b" viewBox="0 0 600 150"><path d="M20 122Q96 92 150 102Q196 58 262 78Q344 30 402 82Q500 66 590 122Z"/></svg>
  <svg class="mg-isle" viewBox="0 0 400 190" aria-hidden="true"><defs><radialGradient id="gRay" gradientUnits="userSpaceOnUse" cx="128" cy="42" r="470"><stop stop-color="#fff3c9"/><stop offset="1" stop-color="#fff3c9" stop-opacity="0"/></radialGradient></defs><path class="mg-ray" d="M128 42L-420-20V96Z"/><path class="mg-ray" d="M128 42L700-30V120Z"/><path class="mg-land" d="M0 190Q40 128 92 124Q150 104 190 132Q236 108 284 142Q352 148 400 190Z"/><path class="mg-tower" d="M112 128l7-76h18l7 76Z"/><path class="mg-stripe" d="M117 74h22l2 17h-26ZM113 108h30l2 17h-34Z"/><path class="mg-stripe" d="M114 34q14-20 28 0Z"/><rect x="117" y="34" width="22" height="18" fill="#ffe9a8"/><path class="mg-land" d="M108 52h40v5h-40Z"/><path class="mg-land" d="M226 134q-2-34 8-52q-26-6-32 12q6-26 32-18q-10-18-26-14q20-14 32 10q8-22 28-14q-20 2-24 18q24-6 30 16q-12-16-30-10q-10 20-6 52Z"/></svg></div>
    <div class="mg-times" role="group" aria-label="Ver em outro horário"><button data-set="amanhecer">Amanhecer</button><button data-set="tarde">Tarde</button><button data-set="por-do-sol">Pôr do sol</button><button data-set="noite">Noite</button></div>
  <div class="mg-hello"><h1 class="mg-ola"></h1><p>Mergulhe. Este mundo é seu.</p><div class="mg-continuar"></div></div>
  <svg class="mg-wave mg-w1" viewBox="0 0 2400 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40Q75 6 150 40T300 40Q375 6 450 40T600 40Q675 6 750 40T900 40Q975 6 1050 40T1200 40Q1275 6 1350 40T1500 40Q1575 6 1650 40T1800 40Q1875 6 1950 40T2100 40Q2175 6 2250 40T2400 40V90H0Z"/></svg><svg class="mg-wave mg-w2" viewBox="0 0 2400 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40Q75 14 150 40T300 40Q375 14 450 40T600 40Q675 14 750 40T900 40Q975 14 1050 40T1200 40Q1275 14 1350 40T1500 40Q1575 14 1650 40T1800 40Q1875 14 1950 40T2100 40Q2175 14 2250 40T2400 40V90H0Z"/></svg><svg class="mg-wave mg-w3" viewBox="0 0 2400 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40Q75 18 150 40T300 40Q375 18 450 40T600 40Q675 18 750 40T900 40Q975 18 1050 40T1200 40Q1275 18 1350 40T1500 40Q1575 18 1650 40T1800 40Q1875 18 1950 40T2100 40Q2175 18 2250 40T2400 40V90H0Z"/></svg>
  <i class="mg-shaft" data-v="left:8vw;rotate:12deg"></i><i class="mg-shaft" data-v="left:33vw;width:9vw;rotate:4deg"></i><i class="mg-shaft" data-v="left:66vw;width:20vw;rotate:-8deg"></i>
  <a class="mg-bottle mg-place" data-id="about" href="#about" data-name="Isso é sobre você" data-color="#57293f"><svg viewBox="0 0 330 190" aria-hidden="true"><g transform="rotate(-13 165 95)"><path d="M46 52Q24 58 24 95T46 138H214Q246 136 258 112L304 111V79L258 78Q246 54 214 52Z" fill="url(#gGlass)" stroke="#dffff5" stroke-width="3"/><rect x="298" y="74" width="28" height="42" rx="6" fill="#b87a49"/><path d="M302 84h20M302 97h20" stroke="#85502f" stroke-width="3"/><g><rect x="66" y="69" width="142" height="54" rx="7" fill="#fff0cf"/><ellipse cx="208" cy="96" rx="9" ry="27" fill="#dcbf8c"/><path d="M80 84h38M80 96h30M80 108h36M158 84h34M164 108h28" stroke="#b8926a" stroke-width="3" stroke-linecap="round"/><path d="M134 68h12v56h-12z" fill="#b22e47"/><circle cx="140" cy="96" r="17" fill="#c93a52"/><path d="M140 105q-12-8-9-14q5-5 9 1q4-6 9-1q3 6-9 14Z" fill="#ffd3c8"/></g><path d="M52 66Q130 57 208 65" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".7" fill="none"/></g></svg><strong>Isso é sobre você</strong><small>Uma carta chegou pelo mar</small></a>
</section>
<div class="mg-stops"></div>
<section class="mg-bed"><svg viewBox="0 0 420 240" aria-hidden="true"><ellipse cx="210" cy="120" rx="230" ry="130" fill="url(#gLamp)" class="glowing"/><path d="M80 128h260v84q0 10-10 10H90q-10 0-10-10Z" fill="#7b4a2c"/><path d="M80 160h260M80 192h260" stroke="#573018" stroke-width="4"/><path d="M96 128Q130 96 168 112Q206 82 246 110Q292 92 324 128Z" fill="url(#gGold)"/><circle cx="150" cy="110" r="13" fill="#fff4d8"/><circle cx="262" cy="106" r="10" fill="#ffd1d8"/><circle cx="214" cy="100" r="9" fill="#fff4d8"/><g class="lid"><path d="M74 88Q78 22 210 22T346 88Z" fill="#8f5832"/><path d="M74 88Q78 22 210 22T346 88" fill="none" stroke="url(#gGold)" stroke-width="10"/><path d="M130 86V34M290 86V34" stroke="url(#gGold)" stroke-width="13"/></g><path d="M124 128v94M296 128v94" stroke="url(#gGold)" stroke-width="13"/><rect x="190" y="124" width="40" height="42" rx="7" fill="url(#gGold)"/><circle cx="210" cy="141" r="6" fill="#4a2716"/></svg>
<h2>E no fundo do mar…</h2><div><a href="#musicas">Músicas</a><a href="#posters">Pôsteres</a><a href="#reforma-tributaria">Reforma Tributária</a></div></section>
<nav class="mg-rail" aria-label="Ir direto para"></nav>
<div class="mg-bloom" aria-hidden="true"></div>`;
function criar(stage) {
const $ = s => stage.querySelector(s), $$ = s => [...stage.querySelectorAll(s)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
const vivo = () => stage.isConnected && !document.hidden;
/* ---------- Horário ---------- */
function skyTint(name) { setTimeout(() => mar3d?.hora(name)); setTimeout(() => { skyGlow = {amanhecer: '#ffe9c9', tarde: '#fffbe6', 'por-do-sol': '#ffd28c', noite: '#eef3ff'}[name]; }); }
const hellos = {amanhecer: 'Bom dia,<br>Bê.', tarde: 'Boa tarde,<br>Bê.', 'por-do-sol': 'O sol já vai,<br>Bê.', noite: 'Boa noite,<br>Bê.'};
function setTime(name) {
  stage.dataset.time = name; $('.mg-ola').innerHTML = hellos[name]; skyTint(name);
  $$('[data-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === name)));
}
const hour = new Date().getHours();
setTime(hour >= 5 && hour < 9 ? 'amanhecer' : hour >= 9 && hour < 17 ? 'tarde' : hour >= 17 && hour < 19 ? 'por-do-sol' : 'noite');
/* No celular só o horário atual aparece; tocar nele passa para o próximo. */
const HORAS = Object.keys(hellos);
$$('[data-set]').forEach(b => b.onclick = () => setTime(b.getAttribute('aria-pressed') === 'true' && root.clientWidth < 760 ? HORAS[(HORAS.indexOf(b.dataset.set) + 1) % 4] : b.dataset.set));
function random(seed) { return () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; }
const rs = random(77);
$('.mg-stars').innerHTML = Array.from({length: 70}, () => `<i data-v="left:${rs() * 100}%;top:${rs() * 88}%;scale:${.35 + rs() * .9}"></i>`).join('');

const {lugares: PLACES, cena, vestir} = BeMar;
$('.mg-stops').innerHTML = PLACES.map((p, i) => `<a class="mg-stop mg-place ${i % 2 ? 'mg-right' : ''}" data-id="${p.id}" href="#${p.id}" data-name="${p.name.replace('&', '&amp;')}" data-color="${p.color}" data-v="--ink:${p.ink}"><div class="mg-art">${cena(p.id, i % 2, p.id === 'write' ? '-28 -76 680 680' : undefined)}</div><div class="mg-words"><h2>${p.name.replace('&', '&amp;')}</h2><p>${p.text}</p></div></a>`).join('');
vestir(stage);

/* ---------- Régua ---------- */
const places = $$('.mg-place'), rail = $('.mg-rail');
rail.innerHTML = places.map(p => `<a href="#home"><span>${p.dataset.name.replace('&', '&amp;')}</span></a>`).join('');
places.forEach((p, i) => { rail.children[i].setAttribute('aria-label', 'Mergulhar até ' + p.dataset.name); rail.children[i].onclick = e => { e.preventDefault(); scrollTo({top: i ? layout[i] - p.offsetHeight / 2 - innerHeight * .12 : 0, behavior: calm ? 'auto' : 'smooth'}); }; });

/* ---------- Vida no mar: peixes, águas-vivas, bolhas e a sereia ---------- */
const far = $('.mg-far'), near = $('.mg-near'), fc = far.getContext('2d'), nc = near.getContext('2d'), girl = new Image();
girl.src = './assets/mar/sereia-nadando.webp';
let W, H, V, ratio, line, girlW, layout = [], skyGlow = '#fff6d0', rings = [], trail = [], waypoint = 0;
let mar3d = null, sereia3d = null;
/* O 3D chega depois do primeiro desenho; se não vier, o mar desenhado assume. */
let sem3d = false; const espera = setTimeout(() => { sem3d = true; wake(); }, 4000);
const oceano = new Promise((ok, no) => { if (window.BeOceano) return ok(); const s = document.createElement('script'); s.src = './oceano.bundle.js?v=20261226-7c'; s.onload = ok; s.onerror = () => no(new Error('oceano indisponível')); document.head.append(s); });
oceano.then(() => { mar3d = new BeOceano.Oceano($('.mg-mar3d'), {mobile: root.clientWidth < 760}); mar3d.hora(stage.dataset.time, true); clearTimeout(espera); if (stage.isConnected) measure(); stage.classList.add('mg-tres'); mulher(); }).catch(error => { sem3d = true; mar3d = null; stage.classList.remove('mg-tres'); wake(); console.warn('Sem 3D neste aparelho; usando o mar desenhado.', error); });
function measure() {
  W = root.clientWidth; H = near.clientHeight || innerHeight; V = W < 760 ? innerHeight - 64 : H; ratio = Math.min(devicePixelRatio || 1, W < 760 ? 1.25 : 1.75);
  for (const c of [far, near]) { c.width = W * ratio; c.height = H * ratio; }
  mar3d?.resize(W, H); sereia3d?.resize(W, H);
  line = stage.getBoundingClientRect().top + scrollY + $('.mg-sky').offsetHeight - 6; girlW = Math.max(190, Math.min(W * .27, 400));
  layout = places.map(p => { const b = p.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
}
const R = Math.random, fishes = [], bubbles = [], drops = [];
const COLORS = ['#ffb357', '#ff7f6e', '#ffe08a', '#7fe3d6', '#e6a6ff'];
for (let s = 0; s < 7; s++) { const color = COLORS[s % 5], dir = s % 2 ? 1 : -1, y = R(), x = R(), size = 7 + R() * 13; for (let i = 0; i < 6; i++) fishes.push({x: x + (R() - .5) * .2, y: y + (R() - .5) * .17, dir, size: size * (.75 + R() * .5), color, speed: .022 + s * .004, phase: R() * 9, kind: s % 3, px: 0, py: 0}); }
const jellies = Array.from({length: 6}, (_, i) => ({x: (i + .5) / 6 + (R() - .5) * .1, y: R(), size: 24 + R() * 34, phase: R() * 6, hue: i % 2 ? '224,150,255' : '125,236,235'}));
const dust = Array.from({length: 46}, () => ({x: R(), y: R(), size: .8 + R() * 2, phase: R() * 6}));
const pointer = {x: 0, y: 0, at: -9e9}, swim = {x: -300, y: 0, vx: 1, vy: 0, face: 1, angle: 0};
let idade = 0, ritmo = .016, keep = 0, leap = -1, nextLeap = 0, target = null, last = 0, looping = false;
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); } }, {passive: true});
function splash(x, y) { for (let i = 0; i < 46; i++) drops.push({x: x + (R() - .5) * girlW * .5, y, vx: (R() - .5) * 420, vy: -160 - R() * 430, size: 2 + R() * 6, life: 1}); }
const bubble = (x, y, size) => bubbles.length < 90 && bubbles.push({x, y, size, phase: R() * 6, page: scrollY});
/* Cada cardume tem um corpo: redondo e listrado, fino e veloz, ou de cauda longa. */
function drawFish(c, f, x, y, t) {
  const s = f.size, w = Math.sin(t * 9 + f.phase) * s * .38, tall = [.95, .55, .75][f.kind];
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.3 + f.phase) * .09); c.scale(f.dir, 1); c.fillStyle = f.color;
  c.beginPath(); c.moveTo(-s * .8, 0); const long = f.kind === 2 ? 2.5 : 1.8; c.quadraticCurveTo(-s * 1.2, -s * .2 + w * .3, -s * long, -s * .75 + w); c.quadraticCurveTo(-s * 1.4, w * .5, -s * long, s * .75 + w); c.quadraticCurveTo(-s * 1.2, s * .2 + w * .3, -s * .8, 0); c.fill();
  c.beginPath(); c.moveTo(s * .5, -s * tall * .5); c.quadraticCurveTo(-s * .1, -s * tall * 1.5, -s * .6, -s * .3); c.fill();
  c.beginPath(); c.moveTo(s * 1.45, 0); c.bezierCurveTo(s * .9, -s * tall, -s * .4, -s * tall, -s, 0); c.bezierCurveTo(-s * .4, s * tall, s * .9, s * tall, s * 1.45, 0); c.fill();
  if (s > 9) {
    c.fillStyle = '#ffffff4d'; c.beginPath(); c.ellipse(s * .25, s * tall * .3, s * .85, s * tall * .28, 0, 0, 7); c.fill();
    if (f.kind === 0) { c.fillStyle = '#fff8e8cc'; for (const k of [.42, -.28]) { c.beginPath(); c.ellipse(s * k, 0, s * .11, s * tall * .66, 0, 0, 7); c.fill(); } }
    c.fillStyle = '#ffffff70'; c.beginPath(); c.moveTo(s * .3, s * .1); c.lineTo(-s * .25, s * .5 + w * .5); c.lineTo(-s * .12, s * .05); c.fill();
  }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(s * .92, -s * .14, s * .19, 0, 7); c.fill(); c.fillStyle = '#10243a'; c.beginPath(); c.arc(s * .97, -s * .14, s * .11, 0, 7); c.fill(); c.restore();
}
/* Montanhas e florestas de algas ao longe: é o que dá fundura à água. */
const ridges = [0, 1].map(k => { const r = BeMar.random(91 + k * 40); return Array.from({length: 5}, () => ({y: r(), side: r() > .5, tall: .5 + r() * .5, wide: .34 + r() * .34, bumps: Array.from({length: 6}, () => r())})); });
const kelp = Array.from({length: 13}, (_, i) => { const r = BeMar.random(300 + i * 17); return {x: (i + r() * .8) / 13, y: r(), tall: .55 + r() * .6, phase: r() * 6, wide: 7 + r() * 9, slow: .62 + r() * .2}; });
function scenery(c, y0, t, dark) {
  ridges.forEach((set, k) => { const speed = .3 + k * .16, loop = H * 5; c.fillStyle = `rgba(3,${26 - k * 6},${58 - k * 10},${.17 + k * .08})`;
    for (const m of set) { const base = ((m.y * loop - y0 * speed) % loop + loop) % loop, top = base - m.tall * H * .8; if (top > H || base < -H * 1.3) continue; const w = m.wide * W, sx = m.side ? 1 : -1, ox = m.side ? W - w : w;
      c.beginPath(); c.moveTo(ox + sx * w * 1.1, base + H * 1.3); m.bumps.forEach((b, i) => c.quadraticCurveTo(ox + sx * w * (1.02 - i * .17), base - (base - top) * (1 - i / 6) - b * 50, ox + sx * w * (.93 - i * .17), base - (base - top) * (1 - (i + 1) / 6.4) + b * 40)); c.quadraticCurveTo(ox, base + H * .2, ox + sx * w * .2, base + H * 1.3); c.closePath(); c.fill(); } });
  const loop = H * 2.6; c.globalAlpha = Math.min(1, dark * 9); c.strokeStyle = c.fillStyle = `rgba(2,${38 - dark * 24},${50},.3)`;
  for (const k of W < 760 ? kelp.slice(0, 6) : kelp) { const x = (W < 760 ? k.x * 2.1 : k.x) * W, base = ((k.y * loop - y0 * k.slow) % loop + loop) % loop, len = k.tall * H * .8; if (base - len > H || base < 0) continue;
    c.lineWidth = k.wide * .45; c.beginPath(); const at = q => x + Math.sin(t * .7 + k.phase + q * 3.4) * 26 * q; c.moveTo(x, base); for (let q = .1; q <= 1.01; q += .1) c.lineTo(at(q), base - len * q); c.stroke();
    for (let i = 1; i < 11; i++) { const q = i / 11, lx = at(q), ly = base - len * q, d = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo(lx + d * k.wide * 2.1, ly - 26, lx + d * k.wide * 3.4, ly - 8 + Math.sin(t + i) * 5); c.quadraticCurveTo(lx + d * k.wide * 1.6, ly + 7, lx, ly); c.fill(); } }
}
/* Os gigantes: cada um vive na sua profundidade e atravessa a tela sem pressa. */
function drawWhale(c, x, y, s, dir, t) {
  const f = Math.sin(t * 1.1) * .16; c.save(); c.translate(x, y); c.scale(dir * s, s); c.rotate(Math.sin(t * .35) * .05);
  const skin = c.createLinearGradient(0, -70, 0, 80); skin.addColorStop(0, '#5f9fc0'); skin.addColorStop(1, '#1d4a78'); c.fillStyle = skin;
  c.save(); c.translate(-196, -14); c.rotate(f); c.beginPath(); c.moveTo(8, -12); c.quadraticCurveTo(-48, -22, -86, -56); c.quadraticCurveTo(-70, -8, -40, 4); c.quadraticCurveTo(-74, 22, -84, 48); c.quadraticCurveTo(-36, 34, 8, 14); c.fill(); c.restore();
  c.beginPath(); c.moveTo(-200, -20); c.bezierCurveTo(-110, -34, -60, -80, 50, -78); c.bezierCurveTo(150, -76, 200, -36, 204, 4); c.bezierCurveTo(200, 52, 110, 78, 20, 68); c.bezierCurveTo(-70, 58, -120, 14, -200, 0); c.fill();
  c.fillStyle = '#d9edf0'; c.globalAlpha *= .75; c.beginPath(); c.moveTo(202, 12); c.bezierCurveTo(192, 54, 108, 78, 20, 68); c.bezierCurveTo(-20, 63, -50, 48, -76, 32); c.bezierCurveTo(10, 46, 110, 40, 202, 12); c.fill();
  c.strokeStyle = '#3f7295'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(172 - i * 9, 28 + i * 8); c.quadraticCurveTo(80, 58 + i * 5, -20 + i * 12, 50 + i * 4); c.stroke(); }
  c.globalAlpha /= .75; c.fillStyle = '#255a86'; c.save(); c.translate(60, 44); c.rotate(.5 + Math.sin(t * .9) * .24); c.beginPath(); c.moveTo(-16, 0); c.quadraticCurveTo(-50, 46, -76, 66); c.quadraticCurveTo(-10, 60, 20, 4); c.fill(); c.restore();
  c.fillStyle = '#0d2238'; c.beginPath(); c.arc(146, 0, 6, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(148, -2, 2, 0, 7); c.fill(); c.restore();
}
function drawTurtle(c, x, y, s, dir, t) {
  const f = Math.sin(t * 1.7) * .5; c.save(); c.translate(x, y + Math.sin(t * 1.7) * 6); c.scale(dir * s, s); c.rotate(-.1); c.fillStyle = '#8fc79a';
  for (const [px, py, l, k] of [[24, 8, 58, 1], [-34, 10, 34, -.7]]) { c.save(); c.translate(px, py); c.rotate(.75 + f * k); c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-24, l * .7, -14 - l * .3, l); c.quadraticCurveTo(12, l * .7, 12, 0); c.fill(); c.restore(); }
  c.beginPath(); c.ellipse(66, -6, 20, 14, -.2, 0, 7); c.fill(); c.beginPath(); c.moveTo(-50, 4); c.lineTo(-72, 12); c.lineTo(-48, 14); c.fill();
  c.fillStyle = '#3f7f62'; c.beginPath(); c.moveTo(-54, 12); c.bezierCurveTo(-46, -50, 44, -50, 52, 10); c.quadraticCurveTo(0, 24, -54, 12); c.fill();
  c.fillStyle = '#73ab74'; for (const [px, py, q] of [[-28, -8, 10], [-4, -18, 12], [20, -10, 11], [-14, 6, 8], [8, 6, 8], [34, 4, 6]]) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q * .8); } c.fill(); }
  c.fillStyle = '#e8d9a4'; c.beginPath(); c.moveTo(-54, 12); c.quadraticCurveTo(0, 32, 52, 10); c.quadraticCurveTo(0, 20, -54, 12); c.fill(); c.fillStyle = '#14303a'; c.beginPath(); c.arc(73, -10, 3, 0, 7); c.fill(); c.restore();
}
function drawManta(c, x, y, s, dir, t) {
  const f = Math.sin(t * 1.4) * 30; c.save(); c.translate(x, y); c.scale(dir * s, s); c.fillStyle = '#4b5fa8'; c.strokeStyle = '#4b5fa8'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(-90, 10 + f * .3, -140, 4 + f * .5); c.stroke();
  c.beginPath(); c.moveTo(56, -4); c.quadraticCurveTo(24, -26, -4, -92 + f); c.quadraticCurveTo(-24, -34, -46, 0); c.quadraticCurveTo(-24, 24, -2, 70 - f * .6); c.quadraticCurveTo(26, 20, 56, 4); c.fill();
  c.fillStyle = '#c9d4ff66'; c.beginPath(); c.ellipse(8, -2, 34, 12, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(42, -6, 3, 0, 7); c.fill(); c.restore();
}
function drawAngler(c, x, y, s, dir, t) {
  const lx = 92, ly = -44 + Math.sin(t * 2) * 7; c.save(); c.translate(x, y); c.scale(dir * s, s);
  const glow = c.createRadialGradient(lx, ly, 0, lx, ly, 120); glow.addColorStop(0, '#fff6b8dd'); glow.addColorStop(.25, '#ffd86a66'); glow.addColorStop(1, '#ffd86a00'); c.fillStyle = glow; c.fillRect(lx - 120, ly - 120, 240, 240);
  c.strokeStyle = '#6f6190'; c.lineWidth = 4; c.beginPath(); c.moveTo(10, -36); c.quadraticCurveTo(48, -90, lx, ly); c.stroke(); c.fillStyle = '#fffbdc'; c.beginPath(); c.arc(lx, ly, 8, 0, 7); c.fill();
  c.fillStyle = '#57497d'; const w = Math.sin(t * 5) * 9; c.beginPath(); c.moveTo(-42, 0); c.lineTo(-84, -26 + w); c.lineTo(-72, w * .6); c.lineTo(-84, 28 + w); c.fill(); c.beginPath(); c.ellipse(0, 0, 54, 42, 0, 0, 7); c.fill();
  c.fillStyle = '#241a3d'; c.beginPath(); c.moveTo(54, 2); c.quadraticCurveTo(26, 38, 0, 16); c.quadraticCurveTo(30, 16, 54, 2); c.fill(); c.fillStyle = '#fff8e0'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(14 + i * 9, 14 - i * 2); c.lineTo(18 + i * 9, 24 - i * 2.5); c.lineTo(22 + i * 9, 12 - i * 2); c.fill(); }
  c.beginPath(); c.arc(22, -12, 11, 0, 7); c.fill(); c.fillStyle = '#1b1430'; c.beginPath(); c.arc(26, -12, 5.5, 0, 7); c.fill(); c.restore();
}
const GIANTS = [{draw: drawTurtle, at: .1, size: 1, pace: 34, dir: 1, off: 0}, {draw: drawWhale, at: .36, size: 1.25, pace: 40, dir: -1, off: .35, alpha: .62}, {draw: drawManta, at: .58, size: 1.1, pace: 27, dir: 1, off: .6}, {draw: drawTurtle, at: .7, size: .8, pace: 38, dir: -1, off: .2}, {draw: drawAngler, at: .93, size: .95, pace: 46, dir: 1, off: .45}];
function giants(c, y0, t) {
  const full = root.scrollHeight, small = W < 760 ? .55 : 1;
  for (const g of GIANTS) { const y = (g.at * full - y0 - H / 2) * .7 + H / 2; if (y < -170 || y > H + 170) continue; const q = (t / g.pace + g.off) % 1, x = -320 + (W + 640) * (g.dir > 0 ? q : 1 - q); c.globalAlpha = g.alpha || .92; g.draw(c, x, y + Math.sin(t * .4 + g.off * 9) * 18, g.size * small, g.dir, t); }
  c.globalAlpha = 1;
}
/* Reflexo do sol ou da lua, e as gaivotas. */
const glints = Array.from({length: 34}, () => ({x: R() - .5, y: R(), w: 10 + R() * 44, phase: R() * 6}));
function surface(c, water, t) {
  if (water < -20) return; const sun = W < 760 ? W * .78 : W * .79; c.fillStyle = skyGlow;
  for (const g of glints) { const y = water + 6 + g.y * H * .3; c.globalAlpha = Math.max(0, .1 + Math.sin(t * 2 + g.phase) * .32) * (1 - g.y * .7); c.beginPath(); c.ellipse(sun + g.x * (70 + g.y * 260) + Math.sin(t + g.phase) * 8, y, g.w * (.4 + g.y * .7), 1.8, 0, 0, 7); c.fill(); }
  c.globalAlpha = .8; if (stage.dataset.time !== 'noite') { c.strokeStyle = stage.dataset.time === 'por-do-sol' ? '#ffe3c2' : '#fff'; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const x = (t * (17 + i * 5) + i * 370) % (W + 200) - 100, y = water * (.24 + i * .13) + Math.sin(t * .8 + i) * 14, w = Math.sin(t * 5 + i * 2) * 9, z = 11 + i * 2.6; c.beginPath(); c.moveTo(x - z * 1.7, y - w); c.quadraticCurveTo(x - z * .7, y - z * .6 - w * .3, x, y); c.quadraticCurveTo(x + z * .7, y - z * .6 - w * .3, x + z * 1.7, y - w); c.stroke(); } }
  c.globalAlpha = 1;
}
function drawJelly(c, j, x, y, t) {
  const s = j.size * (1 + Math.sin(t * 2 + j.phase) * .1), glow = c.createRadialGradient(x, y, 0, x, y, s * 2.4);
  glow.addColorStop(0, `rgba(${j.hue},.42)`); glow.addColorStop(1, `rgba(${j.hue},0)`); c.fillStyle = glow; c.fillRect(x - s * 2.4, y - s * 2.4, s * 4.8, s * 4.8);
  c.strokeStyle = `rgba(${j.hue},.65)`; c.lineWidth = 2;
  for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x + i * s * .24, y); for (let k = 1; k < 9; k++) c.lineTo(x + i * s * .24 + Math.sin(t * 2.2 + k * .7 + i) * k * 1.7, y + k * s * .28); c.stroke(); }
  c.fillStyle = `rgba(${j.hue},.72)`; c.beginPath(); c.moveTo(x - s, y + s * .12); c.bezierCurveTo(x - s, y - s * 1.2, x + s, y - s * 1.2, x + s, y + s * .12); c.quadraticCurveTo(x + s * .5, y - s * .1, x, y + s * .12); c.quadraticCurveTo(x - s * .5, y - s * .1, x - s, y + s * .12); c.fill();
}
/* A imagem é cortada em faixas; a onda cresce da cabeça até a cauda, e ela nada de verdade. */
function drawGirl(x, y, angle, face, t, power, cut = null) {
  if (sereia3d) { const water = line - scrollY, deep = scrollY / Math.max(1, root.scrollHeight - H); sereia3d.render({x, y, angle, face, t, power, width: girlW, cut, wet: Math.max(0, Math.min(1, (y - water) / 60)), light: Math.exp(-deep * 4), water: mar3d?.u.fog.value, sun: mar3d?.u.sunCol.value}); return; }
  if (!girl.complete || !girl.naturalWidth) return;
  const w = girlW, h = w * girl.naturalHeight / girl.naturalWidth, parts = 64, iw = girl.naturalWidth / parts, dw = w / parts;
  nc.save(); nc.translate(x, y); nc.scale(face, 1); nc.rotate(angle);
  for (let i = 0; i < parts; i++) { const tail = 1 - i / parts, lift = Math.sin(t * 5.2 + tail * 4.6) * h * .2 * power * tail ** 1.7; nc.drawImage(girl, i * iw, 0, iw + 1, girl.naturalHeight, -w / 2 + i * dw, -h / 2 + lift, dw + .8, h); }
  nc.restore();
}
function frame(now) {
  if (!vivo()) { looping = false; return; }
  const raw = (now - last) / 1000 || .016, t = now / 1000, dt = Math.min(.05, raw); last = now;
  // Aparelho que não acompanha o 3D volta para o mar desenhado, sem travar.
  if (mar3d && raw < .5) { idade += raw; ritmo += (raw - ritmo) * .03; if (idade > 5 && ritmo > .048) { mar3d = sereia3d = null; sem3d = true; stage.classList.remove('mg-tres'); $('.mg-girl3d').style.display = 'none'; } }
  const y0 = keep = scrollY, water = line - y0, depth = y0 / Math.max(1, root.scrollHeight - H);
  for (const c of [fc, nc]) { c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, W, H); }
  if (mar3d) {
    const seen = now - pointer.at < 3000; mar3d.pointer.set(seen ? pointer.x / W * 2 - 1 : 9, seen ? 1 - pointer.y / H * 2 : 9); mar3d.render(t, dt, water + 6, depth, y0);
  } else if (sem3d) {
  fc.save(); fc.beginPath(); fc.rect(0, Math.max(0, water + 34), W, H); fc.clip();
  for (const d of dust) { const yy = ((d.y * H * 1.2 - y0 * .3) % (H * 1.2) + H * 1.2) % (H * 1.2); fc.globalAlpha = (.25 + depth * .5) * (.6 + Math.sin(t * 1.5 + d.phase) * .4); fc.fillStyle = depth > .6 ? '#b8f7f0' : '#eafff6'; fc.beginPath(); fc.arc(d.x * W + Math.sin(t * .4 + d.phase) * 16, yy, d.size, 0, 7); fc.fill(); }
  fc.globalAlpha = 1; scenery(fc, y0, t, depth); giants(fc, y0, t);
  const span = H * 1.5;
  fc.globalAlpha = Math.max(.3, .95 - depth * .55);
  for (const f of fishes) {
    f.x += f.speed * f.dir * dt * (900 / Math.max(W, 700)) * 1.6; if (f.x > 1.25) f.x = -.25; if (f.x < -.25) f.x = 1.25;
    const bx = f.x * W, by = ((f.y * span - y0 * .55 + Math.sin(t + f.phase) * 9) % span + span) % span - H * .2;
    const dx = bx + f.px - pointer.x, dy = by + f.py - pointer.y, near2 = now - pointer.at < 3000 ? Math.max(0, 1 - Math.hypot(dx, dy) / 170) : 0, len = Math.hypot(dx, dy) || 1;
    f.px += (dx / len * near2 * 420 - f.px * 1.1) * dt; f.py += (dy / len * near2 * 420 - f.py * 1.1) * dt;
    const shade = fc.globalAlpha; fc.globalAlpha = shade * Math.max(0, Math.min(1, (by - water - 50) / 70)); drawFish(fc, f, bx + f.px, by + f.py, t); fc.globalAlpha = shade;
  }
  fc.globalAlpha = Math.max(0, Math.min(1, (depth - .42) * 4));
  if (fc.globalAlpha) for (const j of jellies) drawJelly(fc, j, j.x * W + Math.sin(t * .3 + j.phase) * 30, ((j.y * span - y0 * .4 - t * 9) % span + span) % span - H * .2, t);
  fc.restore(); surface(fc, water, t);
  }
  BeSom.fundo(depth, stage.dataset.time === 'noite');

  /* sereia */
  let gx, gy;
  if (leap >= 0) {
    leap += dt / 2.1;
    const u = Math.min(1, leap), a = W * (W < 760 ? .56 : .36), b = W * (W < 760 ? 1.12 : .9), jump = Math.min(H * (W < 760 ? .22 : .5), 430);
    gx = a + (b - a) * u; gy = water + 80 - 4 * jump * u * (1 - u);
    const slope = Math.atan2(-4 * jump * (1 - 2 * u), b - a);
    for (const [mark, at] of [['out', .08], ['in', .93]]) if (u > at && !frame[mark]) { frame[mark] = true; if (y0 < H) BeSom.toque('splash'); splash(gx, water + 8); }
    nc.save(); nc.beginPath(); nc.rect(0, -400, W, water + 434); nc.clip(); drawGirl(gx, gy, slope * .85, 1, t, .7, water + 34); nc.restore();
    Object.assign(swim, {x: gx, y: gy, vx: 160, vy: 120, face: 1});
    if (u === 1) { leap = -1; nextLeap = now + 15000; }
  } else {
    let i = 0; layout.forEach((c, k) => { if (Math.abs(c - y0 - H / 2) < Math.abs(layout[i] - y0 - H / 2)) i = k; });
    let tx = i === 0 ? W * (W < 760 ? .56 : .24) : W * (W < 760 ? .5 : i % 2 ? .72 : .3), ty = i === 0 ? Math.max(water + (W < 760 ? 190 : 120), V * (W < 760 ? .88 : .8)) : V * (W < 760 ? .9 : .84);
    tx += Math.sin(t * .5) * W * .09; ty += Math.sin(t * .8) * 22;
    if (now - pointer.at < 2600 && pointer.y > water + 60) { tx = pointer.x - swim.face * girlW * .42; ty = pointer.y; }
    if (depth > .94) { tx = W * (W < 760 ? .5 : .2) + Math.sin(t * .5) * W * .05; ty = H * (W < 760 ? .16 : .5) + Math.sin(t * .8) * 22; }
    if (now < waypoint) { tx = pointer.tx - swim.face * girlW * .3; ty = pointer.ty; }
    if (target) { tx = target.x; ty = target.y; }
    const pull = target ? 9 : now < waypoint ? 6 : 2.2;
    swim.vx += ((tx - swim.x) * pull - swim.vx * 2.6) * dt * 1.6; swim.vy += ((ty - swim.y) * pull - swim.vy * 2.6) * dt * 1.6;
    swim.x += swim.vx * dt; swim.y = Math.max(swim.y + swim.vy * dt, water + 70);
    const side = swim.vx < -28 ? -1 : swim.vx > 28 ? 1 : Math.sign(swim.face) || 1; swim.face += (side - swim.face) * Math.min(1, dt * 7);
    swim.angle += (Math.max(-.6, Math.min(.6, Math.atan2(swim.vy, Math.abs(swim.vx) + 90))) - swim.angle) * dt * 5;
    drawGirl(swim.x, swim.y, swim.angle, !sereia3d && Math.abs(swim.face) < .12 ? .12 * side : swim.face, t, Math.min(1.25, .75 + Math.hypot(swim.vx, swim.vy) / 500));
    if (R() < dt * (2 + Math.hypot(swim.vx, swim.vy) / 40)) bubble(swim.x + swim.face * girlW * .3, swim.y - 14, 2 + R() * 6);
    if (now > nextLeap && y0 < H * .25 && !target && now - pointer.at > 2600) { leap = 0; frame.out = frame.in = false; }
  }
  /* No escuro, ela deixa um rastro de luz. */
  if (leap < 0 && depth > .3) for (let i = 0; i < 2; i++) trail.push({x: swim.x - swim.face * girlW * (.1 + R() * .4), y: swim.y + (R() - .5) * 34, size: 1 + R() * 2.6, life: 1, page: y0, hue: R() > .5 ? '#9ff7e6' : '#ffd6f2'});
  for (let i = trail.length; i--;) { const p = trail[i]; p.life -= dt * .7; p.y += dt * 8 - (y0 - p.page); p.page = y0; if (p.life <= 0) { trail.splice(i, 1); continue; } nc.globalAlpha = p.life * Math.min(1, (depth - .3) * 5); nc.fillStyle = p.hue; nc.beginPath(); nc.arc(p.x, p.y, p.size * (.4 + p.life), 0, 7); nc.fill(); }
  nc.strokeStyle = '#fff6e2'; for (let i = rings.length; i--;) { const p = rings[i]; p.life -= dt * .9; if (p.life <= 0) { rings.splice(i, 1); continue; } nc.globalAlpha = p.life * .7; nc.lineWidth = 2; for (const k of [1, .6]) { nc.beginPath(); nc.arc(p.x, p.y, (1 - p.life) * 90 * k + 4, 0, 7); nc.stroke(); } }
  nc.globalAlpha = 1;
  if (R() < dt * 2.4) bubble(R() * W, H + 12, 2 + R() * 9);
  nc.lineWidth = 1.5;
  for (let i = bubbles.length; i--;) { const b = bubbles[i]; b.y -= (34 + b.size * 9) * dt + (y0 - b.page); b.page = y0; if (b.y < Math.max(-20, water + 16) || b.y > H + 300) { bubbles.splice(i, 1); continue; } const x = b.x + Math.sin(t * 2 + b.phase) * 8; nc.fillStyle = '#dffcf82e'; nc.strokeStyle = '#e9fffbb0'; nc.beginPath(); nc.arc(x, b.y, b.size, 0, 7); nc.fill(); nc.stroke(); nc.fillStyle = '#fff'; nc.beginPath(); nc.arc(x - b.size * .35, b.y - b.size * .35, b.size * .2, 0, 7); nc.fill(); }
  nc.fillStyle = '#e9fffb';
  for (let i = drops.length; i--;) { const d = drops[i]; d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt * .8; if (d.life < 0) { drops.splice(i, 1); continue; } nc.globalAlpha = d.life; nc.beginPath(); nc.arc(d.x, d.y, d.size * d.life, 0, 7); nc.fill(); }
  nc.globalAlpha = 1;
  if (calm) { looping = false; return; }
  requestAnimationFrame(frame);
}
function mark() { let i = 0; const c = scrollY + innerHeight / 2; layout.forEach((y, k) => { if (Math.abs(y - c) < Math.abs(layout[i] - c)) i = k; }); [...rail.children].forEach((a, k) => k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); BeSom.cena(i && Math.abs(layout[i] - c) < innerHeight * .42 ? places[i].dataset.id.replace('mundo-', '') : 'mar'); }
function wake() { if (!looping && vivo()) { looping = true; last = performance.now(); requestAnimationFrame(frame); } }
addEventListener('scroll', () => { if (!vivo()) return; keep = scrollY; mark(); if (calm) wake(); }, {passive: true});
addEventListener('resize', () => { if (W < 760 && root.clientWidth === W) return; if (vivo()) { measure(); mark(); wake(); } });
document.addEventListener('visibilitychange', wake);
function mulher() { if (!mar3d || sereia3d || !girl.naturalWidth) return; try { sereia3d = new BeOceano.Sereia($('.mg-girl3d'), girl); if (stage.isConnected) measure(); } catch (error) { console.warn('Sereia em 2D.', error); } wake(); }
girl.onload = () => { mulher(); wake(); };

/* Tocar na água chama a sereia. */
stage.addEventListener('click', e => { if (calm || e.target.closest('a,button') || e.clientY < line - scrollY + 60) return; Object.assign(pointer, {tx: e.clientX, ty: e.clientY}); waypoint = performance.now() + 1700; rings.push({x: e.clientX, y: e.clientY, life: 1}); for (let i = 0; i < 9; i++) bubble(e.clientX + (R() - .5) * 40, e.clientY + (R() - .5) * 26, 2 + R() * 7); BeSom.nota(8 - Math.round(e.clientY / innerHeight * 8)); });

/* ---------- Entrar em um lugar ---------- */
const bloom = $('.mg-bloom'); let busy = false;
places.forEach(place => place.onclick = async event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault(); if (busy) return; busy = true;
  const to = (place.querySelector('.mg-art') || place).getBoundingClientRect(), x = to.left + to.width / 2, y = Math.min(innerHeight - 60, Math.max(60, to.top + to.height * .42));
  BeSom.toque('harpa'); if (leap < 0) target = {x, y}; await wait(650);
  place.classList.add('mg-going'); bloom.style.setProperty('--x', x + 'px'); bloom.style.setProperty('--y', y + 'px'); bloom.style.setProperty('--bloom', place.dataset.color);
  void bloom.offsetWidth; await wait(180); bloom.classList.add('mg-open'); await wait(800);
  if (!stage.isConnected) return; if (place.dataset.id === 'about') carta(); location.hash = place.dataset.id;
});
/* A carta chega fechada: o selo se parte e a página dela aparece por baixo. */
function carta() {
  const box = document.createElement('dialog'); box.className = 'mg-carta'; box.setAttribute('aria-label', 'Uma carta para você');
  box.innerHTML = '<button type="button" class="mg-pular">Ir direto</button><div class="mg-table"><button class="mg-envelope" type="button" aria-label="Abrir a carta"><span class="mg-env-back"></span><span class="mg-sheet">Você colocou<br>cor no meu mundo.</span><span class="mg-env-front"></span><span class="mg-env-name">Para a minha Loira</span><span class="mg-flap"></span><span class="mg-seal"><i>♡</i><i>♡</i></span></button><p class="mg-hint">Toque no selo para abrir</p></div>';
  const envelope = box.querySelector('.mg-envelope'), sair = () => { if (box.classList.contains('mg-saindo')) return; box.classList.add('mg-saindo'); setTimeout(() => { box.close(); box.remove(); }, calm ? 0 : 700); };
  box.querySelector('.mg-pular').onclick = sair; box.addEventListener('cancel', e => { e.preventDefault(); sair(); }); addEventListener('popstate', () => { if (location.hash !== '#about') { box.close(); box.remove(); } });
  envelope.onclick = async () => { envelope.disabled = true; envelope.classList.add('mg-opening'); BeSom.toque('papel'); await wait(2250); sair(); };
  document.body.append(box); box.showModal(); envelope.focus({preventScroll: true});
}

/* ---------- Continuar de onde parou ---------- */
function continuar() {
  const box = $('.mg-continuar'), items = window.beContinue?.() || [];
  box.replaceChildren(...items.slice(0, 2).map(item => { const b = document.createElement('button'); b.type = 'button'; b.textContent = item.phrase || `Continuar ${item.title}`; b.title = item.detail || ''; b.onclick = item.open; return b; }));
}
let first = true;
return {
  chegar() {
    continuar(); if (looping && stage.classList.contains('mg-aqui')) return; stage.classList.add('mg-aqui');
    bloom.classList.remove('mg-open'); places.forEach(p => p.classList.remove('mg-going')); target = null; busy = false; rings = []; trail = []; bubbles.length = drops.length = 0;
    const back = keep; requestAnimationFrame(() => {
      if (!stage.isConnected) return; measure(); mark(); if (first && !calm && back < 80) { leap = 0; frame.out = frame.in = false; } else { leap = -1; Object.assign(swim, {x: W * .4, y: H * .8, vx: 1, vy: 0}); } first = false; wake();
    });
  },
  get keep() { return keep; }
};
}

let stage, mar;
window.BeMergulho = {
  montar(host) {
    if (!stage) { stage = document.createElement('div'); stage.className = 'mg'; stage.innerHTML = HTML; mar = criar(stage); }
    if (stage.parentElement !== host) { stage.classList.remove('mg-aqui'); host.append(stage); } mar.chegar();
  },
  lugar: () => stage?.isConnected ? mar.keep : 0
};
})();
