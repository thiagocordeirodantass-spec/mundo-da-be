/* Estante 3D da Leitura: livros de verdade, com lombada, miolo e capa que abre. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const FONT = '"Be Garamond", "Palatino Linotype", Palatino, Georgia, serif', H = 2.9, CLOTH = ['#6d3036', '#2f4d5c', '#3f3a5e', '#2f5747', '#7a5230', '#5a2f4e', '#27435f', '#5d5a34'];
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
function sheet(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function wrap(x, text, max) { const out = []; let line = ''; for (const word of text.split(' ')) { if (line && x.measureText(line + ' ' + word).width > max) { out.push(line); line = word; } else line += (line ? ' ' : '') + word; } return [...out, line]; }
const weave = (x, w, h) => { for (let i = 0; i < 2600; i++) { x.fillStyle = i % 2 ? '#ffffff0b' : '#0000000f'; x.fillRect(Math.random() * w, Math.random() * h, i % 3 ? 7 : 1, i % 3 ? 1 : 7); } };
/* Capa em tecido com letras douradas, para os livros sem imagem. */
function clothCover(book, color) {
  return sheet(512, 730, (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h); weave(x, w, h); const gold = x.createLinearGradient(0, 0, w, h); gold.addColorStop(0, '#f6dfa4'); gold.addColorStop(.5, '#c99a4e'); gold.addColorStop(1, '#f3d794'); x.strokeStyle = x.fillStyle = gold; x.lineWidth = 3; x.strokeRect(34, 34, w - 68, h - 68); x.lineWidth = 1.5; x.strokeRect(46, 46, w - 92, h - 92);
    x.textAlign = 'center'; let size = 62, lines; do { size -= 4; x.font = `italic ${size}px ${FONT}`; lines = wrap(x, book.title, w - 150); } while (lines.length > 4 && size > 34); lines.forEach((l, i) => x.fillText(l, w / 2, 210 + i * size * 1.12));
    x.beginPath(); for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; x.moveTo(w / 2, 520); x.lineTo(w / 2 + Math.cos(a) * 52, 520 + Math.sin(a) * 52); } x.arc(w / 2, 520, 52, Math.PI, 0); x.closePath(); x.lineWidth = 2.5; x.stroke(); x.font = `26px ${FONT}`; wrap(x, book.author, w - 150).forEach((l, i) => x.fillText(l, w / 2, 612 + i * 32));
  });
}
const spineArt = (book, color, light) => sheet(128, 730, (x, w, h) => { x.fillStyle = color; x.fillRect(0, 0, w, h); weave(x, w, h); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#0006'); g.addColorStop(.35, '#ffffff22'); g.addColorStop(1, '#0005'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = light ? '#2b2118' : '#f0d596'; for (const y of [44, 54, h - 54, h - 44]) x.fillRect(0, y, w, 3); x.translate(w / 2, h / 2); x.rotate(Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle'; let size = 54; do { size -= 2; x.font = `italic ${size}px ${FONT}`; } while (x.measureText(book.title).width > h - 170 && size > 18); x.fillText(book.title, 0, 4); });
const edgeArt = vertical => sheet(64, 256, (x, w, h) => { x.fillStyle = '#efe4ca'; x.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { x.fillStyle = ['#cdbd98', '#fbf4e2', '#b9a884'][i % 3] + '99'; const p = Math.random(); if (vertical) x.fillRect(p * w, 0, .8, h); else x.fillRect(0, p * h, w, .9); } });
const pageArt = seed => sheet(420, 600, (x, w, h) => { x.fillStyle = '#fbf3de'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 90, 0); g.addColorStop(0, '#7a5f3a55'); g.addColorStop(1, '#7a5f3a00'); x.fillStyle = g; x.fillRect(0, 0, 90, h); x.fillStyle = '#5b4a38a8'; let y = 92; for (let i = 0; i < 25; i++) { const last = (i + seed) % 7 === 6; let at = 58 + ((i + seed) % 7 === 0 ? 24 : 0); const end = w - 52 - (last ? 130 + seed * 13 % 60 : 0); while (at < end) { const l = 12 + (at * 7 + i * 31 + seed * 17) % 34; x.fillRect(at, y, Math.min(l, end - at), 3.2); at += l + 7; } y += 18; } x.font = `italic 17px ${FONT}`; x.textAlign = 'center'; x.fillText(String(seed * 2 + 7), w / 2, h - 34); });

/* Folha de rosto: o título e, quando existe, a dedicatória escrita para ela. */
const titlePage = book => sheet(840, 1200, (x, w, h) => { x.fillStyle = '#fbf3de'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 170, 0); g.addColorStop(0, '#7a5f3a66'); g.addColorStop(1, '#7a5f3a00'); x.fillStyle = g; x.fillRect(0, 0, 170, h); x.textAlign = 'center'; x.fillStyle = '#33291f'; const forHer = /^Para /.test(book.dedication || ''); x.font = `60px ${FONT}`; const t = wrap(x, book.title, w - 220); t.forEach((l, i) => x.fillText(l, w / 2, 260 + i * 68)); let y = 260 + t.length * 68; x.font = `italic 34px ${FONT}`; x.fillStyle = '#8a4a3c'; x.fillText(book.author, w / 2, y + 10); y += 96; x.fillRect(w / 2 - 46, y, 92, 2); if (forHer) { x.fillStyle = '#33291f'; x.font = `italic 44px ${FONT}`; const d = wrap(x, book.dedication, w - 230); d.forEach((l, i) => x.fillText(l, w / 2, y + 100 + i * 60)); y += 130 + d.length * 60; x.fillStyle = '#c2505a'; x.font = '44px Georgia, serif'; x.fillText('♡', w / 2, y); } });

class Livro {
  constructor(book, index, shared) {
    this.book = book; this.shared = shared; this.root = new THREE.Group(); this.w = H * .69; this.d = .3 + (book.title.length * 7 % 13) / 60; const color = CLOTH[index % CLOTH.length], {w, d} = this;
    this.coverMat = new THREE.MeshStandardMaterial({color: '#fff', roughness: .5, map: book.cover ? null : clothCover(book, color)}); this.spineMat = new THREE.MeshStandardMaterial({roughness: .55, map: spineArt(book, color)}); this.cloth = new THREE.MeshStandardMaterial({color, roughness: .75}); this.lining = shared.lining;
    if (book.cover) { const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; this.coverMat.map = t; this.coverMat.needsUpdate = true;
      const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0, 3, img.naturalHeight, 0, 0, 8, 8); const p = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += p[i]; g += p[i + 1]; b += p[i + 2]; } const css = `rgb(${r / 64 | 0},${g / 64 | 0},${b / 64 | 0})`; this.spineMat.map.dispose(); this.spineMat.map = spineArt(book, css, (r + g + b) / 192 > 150); this.cloth.color.set(css); shared.dirty(); }; img.src = book.cover; }
    const board = .034, over = .045, mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
    // Dobradiça da capa: gira em torno da lombada.
    this.hinge = new THREE.Group(); this.hinge.position.set(-w / 2, 0, d / 2); const front = mesh(new THREE.BoxGeometry(w, H, board), [this.cloth, this.cloth, this.cloth, this.cloth, this.coverMat, this.lining]); front.position.set(w / 2, 0, board / 2); this.hinge.add(front);
    const back = mesh(new THREE.BoxGeometry(w, H, board), [this.cloth, this.cloth, this.cloth, this.cloth, this.lining, this.cloth]); back.position.set(0, 0, -d / 2 - board / 2);
    const curve = new THREE.CylinderGeometry(d / 2 + board, d / 2 + board, H, 20, 1, true, Math.PI, Math.PI); curve.scale(.42, 1, 1); const spine = mesh(curve, this.spineMat); spine.position.x = -w / 2; this.spineMat.side = THREE.DoubleSide;
    const block = mesh(new THREE.BoxGeometry(w - over, H - over * 2, d), [shared.edge, shared.edge, shared.top, shared.top, shared.pages[0], shared.lining]); block.position.x = -over / 2; this.block = block; this.root.add(this.hinge, back, spine, block);
    this.leaves = []; this.glow = null;
  }
  // As folhas só existem no livro que está sendo aberto.
  prepare() {
    if (this.leaves.length) return; const {w, d, shared} = this; this.block.material[4] = new THREE.MeshStandardMaterial({map: titlePage(this.book), roughness: .92}); for (let i = 0; i < 6; i++) { const g = new THREE.PlaneGeometry(w - .06, H - .1, 20, 1); g.translate((w - .06) / 2, 0, 0); const pivot = new THREE.Group(); pivot.position.set(-w / 2, 0, d / 2 + .004 + (5 - i) * .003); const front = new THREE.Mesh(g, shared.pages[(i + 1) % shared.pages.length]), rear = new THREE.Mesh(g, shared.backs[i % shared.backs.length]); front.receiveShadow = rear.receiveShadow = true; pivot.add(front, rear); pivot.base = g.attributes.position.array.slice(); pivot.geo = g; this.root.add(pivot); this.leaves.push(pivot); }
  }
  open(k) {
    this.hinge.rotation.y = -ease(k / .5) * 2.95; this.leaves.forEach((leaf, i) => { const q = ease((k - .2 - i * .075) / .42); leaf.rotation.y = -q * (2.86 - i * .035); const bend = Math.sin(q * Math.PI) * .75, p = leaf.geo.attributes.position; for (let v = 0; v < p.count; v++) { const x = leaf.base[v * 3], n = x / this.w; p.setZ(v, Math.sin(n * Math.PI * .9) * bend * .5); p.setX(v, x * (1 - bend * .13 * n)); } p.needsUpdate = true; leaf.geo.computeVertexNormals(); });
  }
}

export class Estante {
  constructor(canvas, books, {onSelect, calm = false, start = 0, entrance = true} = {}) {
    this.canvas = canvas; this.onSelect = onSelect; this.calm = calm; const r = this.renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true}); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, .1, 60); const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .42; pm.dispose();
    const key = new THREE.SpotLight('#ffe7bd', 330, 0, .52, .9, 2); key.position.set(-4.4, 7.6, 8); key.target.position.set(.2, 0, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 7; key.shadow.bias = -.0004; key.shadow.normalBias = .03; const rim = new THREE.PointLight('#7fe8dc', 55, 0, 2); rim.position.set(5, 2.4, -3.4); this.scene.add(key, key.target, rim, new THREE.HemisphereLight('#c9f4ee', '#1b2a2c', .5)); this.key = key;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), new THREE.ShadowMaterial({opacity: .42})); floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 - .012; floor.receiveShadow = true; this.scene.add(floor);
    const pages = [1, 2, 3, 4].map(pageArt), mat = t => new THREE.MeshStandardMaterial({map: t, roughness: .92}); this.shared = {dirty: () => this.wake(), edge: mat(edgeArt(true)), top: mat(edgeArt(false)), lining: new THREE.MeshStandardMaterial({color: '#e6d6b4', roughness: .95}), pages: pages.map(mat), backs: pages.map(t => { const c = t.clone(); c.wrapS = THREE.RepeatWrapping; c.repeat.x = -1; c.offset.x = 1; const m = mat(c); m.side = THREE.BackSide; return m; })};
    this.books = books.map((b, i) => { const l = new Livro(b, i, this.shared); l.root.userData.i = i; this.scene.add(l.root); return l; }); this.at = this.want = start; this.opening = 0; this.tilt = {x: 0, y: 0, tx: 0, ty: 0}; this.enter = calm || !entrance ? 1 : 0; this.time = 0;
    this.size = new ResizeObserver(() => this.fit()); this.size.observe(canvas.parentElement); this.eye = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.wake(); }); this.eye.observe(canvas); this.fit(); this.controls(); onSelect?.(start);
  }
  fit() { const b = this.canvas.parentElement; if (!b.clientWidth) return; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); this.renderer.setSize(b.clientWidth, b.clientHeight, false); const a = this.camera.aspect = b.clientWidth / b.clientHeight; this.narrow = a < 1.15; this.dist = this.narrow ? 8.6 + (1.15 - a) * 3 : 8.4; const W = b.clientWidth, Y = b.clientHeight; if (this.narrow) this.camera.clearViewOffset(); else this.camera.setViewOffset(W, Y, -W * .17, 0, W, Y); this.view = [W, Y]; this.camera.updateProjectionMatrix(); this.wake(); }
  go(i) { this.want = Math.max(0, Math.min(this.books.length - 1, i)); this.onSelect?.(this.want); this.wake(); }
  controls() {
    const c = this.canvas; let from = null; const ray = new THREE.Raycaster(), m = new THREE.Vector2(), pick = e => { const b = c.getBoundingClientRect(); m.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(m, this.camera); let o = ray.intersectObjects(this.books.map(l => l.root))[0]?.object; while (o && o.userData.i === undefined) o = o.parent; return o?.userData.i; };
    c.addEventListener('pointerdown', e => { from = {x: e.clientX, at: this.at, moved: false}; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { const b = c.getBoundingClientRect(); if (e.pointerType === 'mouse') { this.tilt.tx = (e.clientX - b.left) / b.width - .5; this.tilt.ty = (e.clientY - b.top) / b.height - .5; } if (!from) { c.style.cursor = pick(e) === undefined ? 'grab' : 'pointer'; return this.wake(); } const dx = e.clientX - from.x; if (Math.abs(dx) > 6) from.moved = true; if (from.moved) { this.drag = Math.max(-.4, Math.min(this.books.length - .6, from.at - dx / (b.width * .2))); this.wake(); } });
    const end = e => { if (!from) return; const {moved} = from; from = null; if (moved) { const to = Math.round(this.drag); this.drag = null; this.go(to); } else if (e.type === 'pointerup') { const i = pick(e); if (i === undefined) return; if (i === this.want) this.onOpen?.(i); else this.go(i); } }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  }
  /* Abre o livro da frente e avisa quando a página já tomou a cena. */
  open() { if (this.promise) return this.promise; if (this.calm) return Promise.resolve(); this.books[this.want].prepare(); this.at = this.want; return this.promise = new Promise(done => { this.done = done; this.opening = .0001; this.wake(); setTimeout(() => this.finish(), 3400); }); }
  finish() { this.done?.(); this.done = null; }
  close() { this.promise = null; this.done = null; this.opening = 0; this.books[this.want]?.open(0); this.fit(); this.wake(); }
  wake() { if (!this.running && this.visible && !this.dead) { this.running = true; this.last = performance.now(); requestAnimationFrame(t => this.step(t)); } }
  step(now) {
    this.running = false; if (!this.canvas.isConnected) return this.destroy(); if (!this.visible || document.hidden) return; const dt = Math.min(.05, (now - this.last) / 1000); this.time += this.calm ? 0 : dt; this.pose(dt); this.renderer.render(this.scene, this.camera); this.last = now;
    const still = this.calm && Math.abs(this.at - this.want) < .002 && this.drag == null; if (!still) { this.running = true; requestAnimationFrame(t => this.step(t)); }
  }
  pose(dt) {
    const t = this.time, target = this.drag ?? this.want; this.at += (target - this.at) * (this.calm ? 1 : Math.min(1, dt * 6)); this.enter = Math.min(1, this.enter + dt * .75); const k = this.tilt; k.x += (k.tx - k.x) * Math.min(1, dt * 5); k.y += (k.ty - k.y) * Math.min(1, dt * 5);
    if (this.opening) { this.opening = Math.min(1, this.opening + dt / 2.5); if (this.opening > .93) this.finish(); } const o = ease(this.opening * 1.25), gap = this.narrow ? 1.25 : 1.12;
    this.books.forEach((l, i) => {
      const q = i - this.at, a = Math.abs(q), s = Math.sign(q), near = Math.max(0, 1 - a), g = l.root; g.visible = a < (this.narrow ? 3 : 6.5); if (!g.visible) return; const come = 1 - ease(this.enter * 1.9 - a * .14);
      // O livro escolhido vem à frente, de três quartos; os outros ficam em pé, de lombada, como numa estante.
      const side = 1 - near, x = s * (Math.min(a, 1) * (this.narrow ? 1.62 : 1.95) + Math.max(0, a - 1) * gap * .62); g.position.set(x + o * (near ? (this.narrow ? -.1 : l.w * .16) : s * 3.4), near * (.1 + Math.sin(t * 1.1) * .045) + come * .5, near * 1.35 - side * .5 - Math.max(0, a - 1) * .34 + o * near * .5);
      const yaw = near * (.44 + k.x * .65 + Math.sin(t * .5) * .05) + side * (s < 0 ? 1.02 : .96); g.rotation.set(near * (k.y * .3 - .02) + o * near * -.2, yaw * (1 - o * near), -near * .025 + come * .12 * (s || 1)); g.scale.setScalar(1 + near * .06); if (near > .5 && this.opening) l.open(this.opening);
    });
    this.camera.position.set(k.x * .5, .5 - k.y * .25 + o * .1, this.dist - ease((this.opening - .45) / .4) * (this.narrow ? 1.5 : 1.75)); if (this.opening && !this.narrow) this.camera.setViewOffset(...this.view, -this.view[0] * .17 * (1 - o), 0, ...this.view); this.camera.lookAt(o * .1, .02, 0);
  }
  destroy() { this.dead = true; this.size.disconnect(); this.eye.disconnect(); this.scene.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
window.BeEstante = Estante;
