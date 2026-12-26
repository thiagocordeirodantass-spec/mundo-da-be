/* Vida nas telas internas: leva os desenhos, as partículas e o som do mar para o topo de cada tela.
   Só enfeita o que já existe; se este arquivo falhar, o site continua funcionando igual. */
(() => {
  const {cena, vestir} = BeMar, calm = matchMedia('(prefers-reduced-motion: reduce)'), R = Math.random;
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const COR = {coral: '#ff9a8d', ouro: '#ffd98f', agua: '#a9f2e6', rosa: '#ffc2d6', lilas: '#d9b4ff', papel: '#fffdf4'};

  /* ---------- Partículas ---------- */
  const DRAW = {
    bolha(c, p) { c.strokeStyle = '#e9fffbb0'; c.fillStyle = '#dffcf82e'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, p.size, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-p.size * .35, -p.size * .35, p.size * .2, 0, 7); c.fill(); },
    coracao(c, p) { const s = p.size; c.fillStyle = p.color; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.8, -s * .3, -s * .8, -s * 1.5, 0, -s * .5); c.bezierCurveTo(s * .8, -s * 1.5, s * 1.8, -s * .3, 0, s); c.fill(); },
    petala(c, p) { const s = p.size; c.scale(1, .45 + Math.abs(Math.sin(p.t * 1.6 + p.phase)) * .55); c.fillStyle = p.color; c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(s * 1.2, -s * .6, s * .8, s, 0, s); c.bezierCurveTo(-s * .8, s, -s * 1.2, -s * .6, 0, -s); c.fill(); },
    faisca(c, p) { const glow = c.createRadialGradient(0, 0, 0, 0, 0, p.size * 3.4); glow.addColorStop(0, p.color); glow.addColorStop(1, p.color + '00'); c.globalAlpha *= .55 + Math.sin(p.t * 3 + p.phase) * .45; c.fillStyle = glow; c.fillRect(-p.size * 4, -p.size * 4, p.size * 8, p.size * 8); },
    papel(c, p) { const s = p.size; c.scale(1, .3 + Math.abs(Math.cos(p.t * 1.3 + p.phase)) * .7); c.fillStyle = COR.papel; c.fillRect(-s, -s * 1.3, s * 2, s * 2.6); c.fillStyle = '#92aab1'; for (let i = 0; i < 3; i++) c.fillRect(-s * .6, -s * .7 + i * s * .55, s * (i > 1 ? .7 : 1.2), 1.6); },
    letra(c, p) { c.fillStyle = p.color; c.font = `italic ${p.size * 2.3}px Georgia, serif`; c.textAlign = 'center'; c.fillText(p.text, 0, p.size * .7); },
    estrela(c, p) { const s = p.size; c.fillStyle = p.color; c.globalAlpha *= .5 + Math.sin(p.t * 2.4 + p.phase) * .5; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? s * .28 : s; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); }
  };
  // kind, cores, por segundo, subida (px/s, negativo cai), tamanho mínimo e máximo
  const CLIMA = {
    movies: [['faisca', [COR.ouro, COR.coral], 5, 12, 1.5, 4], ['bolha', [''], 1.2, 42, 2, 7]],
    books: [['letra', [COR.ouro, COR.agua, COR.rosa], 1.7, 30, 7, 13, 'abcdeghmnoprsuvBê♡'], ['bolha', [''], 1.8, 46, 2, 7]],
    write: [['bolha', [''], .8, 34, 2, 5]],
    posters: [],
    about: [['petala', [COR.rosa, COR.coral, '#ffdfe6'], 2.1, -34, 5, 11], ['coracao', [COR.coral, COR.rosa], .6, 30, 4, 8]],
    musicas: [['letra', [COR.lilas, COR.ouro, COR.rosa], .7, 40, 9, 16, '♪♫♩♬']],
    snoopy: [['coracao', [COR.coral, COR.rosa], 1.1, 34, 4, 10], ['bolha', [''], 1.5, 44, 2, 7]],
    chorao: [['faisca', ['#ffb066', '#ff6d57'], 6, 40, 1.4, 3.6], ['bolha', [''], .9, 46, 2, 6]],
    office: [['papel', [''], .8, -36, 7, 13], ['bolha', [''], 1, 44, 2, 6]],
    cigana: [['estrela', [COR.ouro, '#fff', COR.lilas], 3.4, 7, 3, 8], ['faisca', [COR.ouro, COR.lilas], 4, 16, 1.5, 3.6]]
  };
  const make = (rule, W, H, x, y) => { const [kind, colors, , rise, min, max, text] = rule; return {kind, color: colors[R() * colors.length | 0], text: text && [...text][R() * [...text].length | 0], size: min + R() * (max - min), x: x ?? R() * W, y: y ?? (rise > 0 ? H + 16 : -16), vx: (R() - .5) * 12, vy: -rise * (.7 + R() * .7), phase: R() * 6, turn: (R() - .5) * .8, t: 0, life: 1, fade: 0}; };

  class Clima {
    constructor(host, rules) {
      this.host = host; this.rules = rules; this.items = []; this.mouse = null; this.canvas = document.createElement('canvas'); this.canvas.className = 'vida-canvas'; this.canvas.setAttribute('aria-hidden', 'true'); host.append(this.canvas); this.c = this.canvas.getContext('2d');
      this.resize = new ResizeObserver(() => this.fit()); this.resize.observe(host); this.fit();
      this.watch = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.run(); }); this.watch.observe(host);
      host.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const b = host.getBoundingClientRect(); this.mouse = {x: e.clientX - b.left, y: e.clientY - b.top}; } }, {passive: true}); host.addEventListener('pointerleave', () => { this.mouse = null; });
      for (const rule of rules) for (let i = 0; i < rule[2] * 5; i++) { const p = make(rule, this.W, this.H); p.y = R() * this.H; this.items.push(p); }
    }
    fit() { const q = Math.min(devicePixelRatio || 1, 1.5); this.W = this.host.clientWidth; this.H = this.host.clientHeight; this.canvas.width = this.W * q; this.canvas.height = this.H * q; this.q = q; }
    run() { if (this.going || calm.matches) return; this.going = true; this.last = performance.now(); requestAnimationFrame(t => this.step(t)); }
    step(now) {
      if (!this.host.isConnected) { this.resize.disconnect(); this.watch.disconnect(); return; }
      if (!this.visible || document.hidden) { this.going = false; return; }
      const dt = Math.min(.05, (now - this.last) / 1000), {c, W, H} = this; this.last = now; c.setTransform(this.q, 0, 0, this.q, 0, 0); c.clearRect(0, 0, W, H);
      for (const rule of this.rules) if (this.items.length < 90 && R() < rule[2] * dt * Math.min(1, W / 900)) this.items.push(make(rule, W, H));
      for (let i = this.items.length; i--;) {
        const p = this.items[i]; p.t += dt; p.fade = Math.min(1, p.fade + dt * 2); if (p.burst) { p.vy += p.pull * dt; p.life -= dt * .8; }
        if (this.mouse) { const dx = p.x - this.mouse.x, dy = p.y - this.mouse.y, d = Math.hypot(dx, dy) || 1; if (d < 110) { p.x += dx / d * (110 - d) * dt * 2.4; p.y += dy / d * (110 - d) * dt * 2.4; } }
        p.x += (p.vx + Math.sin(p.t * 1.4 + p.phase) * 15) * dt; p.y += p.vy * dt;
        if (p.life <= 0 || p.y < -40 || p.y > H + 40) { this.items.splice(i, 1); continue; }
        c.save(); c.globalAlpha = p.fade * p.life * Math.min(1, Math.max(0, p.vy < 0 ? p.y / 70 : (H - p.y) / 70)); c.translate(p.x, p.y); if (p.kind !== 'bolha') c.rotate(Math.sin(p.t + p.phase) * .5 * p.turn * 2); DRAW[p.kind](c, p); c.restore();
      }
      requestAnimationFrame(t => this.step(t));
    }
  }
  /* Explosão solta na página, no ponto do toque. */
  let festa, festaCtx, pieces = [];
  function burst(x, y, kind, colors, count = 14, text = '') {
    if (calm.matches) return;
    if (!festa) { festa = document.createElement('canvas'); festa.className = 'vida-festa'; festa.setAttribute('aria-hidden', 'true'); document.body.append(festa); festaCtx = festa.getContext('2d'); }
    if (!pieces.length) { festa.width = innerWidth; festa.height = innerHeight; let last = performance.now(); const step = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; festaCtx.clearRect(0, 0, festa.width, festa.height); pieces = pieces.filter(p => p.life > 0); for (const p of pieces) { p.t += dt; p.life -= dt * p.speed; p.vx *= 1 - dt * 1.6; p.vy = p.vy * (1 - dt * 1.6) - p.lift * dt; p.x += p.vx * dt; p.y += p.vy * dt; festaCtx.save(); festaCtx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); festaCtx.translate(p.x, p.y); festaCtx.rotate(p.turn * p.t); DRAW[p.kind](festaCtx, p); festaCtx.restore(); } if (pieces.length) requestAnimationFrame(step); else festaCtx.clearRect(0, 0, festa.width, festa.height); }; requestAnimationFrame(step); }
    for (let i = 0; i < count; i++) { const a = R() * 6.28, v = 60 + R() * 190; pieces.push({kind, color: colors[i % colors.length], text: text && [...text][i % [...text].length], x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, lift: 40 + R() * 60, size: 4 + R() * 7, phase: R() * 6, turn: (R() - .5) * 3, t: 0, life: 1, speed: .55 + R() * .4}); }
  }

  /* ---------- Cada tela ---------- */
  const FESTA = {snoopy: ['coracao', [COR.coral, COR.rosa]], chorao: ['faisca', ['#ffb066', '#ff6d57', '#ffe08a']], office: ['papel', ['']], cigana: ['estrela', [COR.ouro, COR.lilas, '#fff']]};
  const cenaBox = (id, box) => { const div = document.createElement('div'); div.className = 'vida-cena'; div.setAttribute('aria-hidden', 'true'); div.innerHTML = cena(id, true, box); return vestir(div); };
  const TELAS = {
    movies: {hero: '.cinematheque > header', cards: '.cinema-item', feito(hero) { const print = $('.feature-print', hero); if (print) { const curtain = document.createElement('span'); curtain.className = 'vida-cortina'; curtain.setAttribute('aria-hidden', 'true'); curtain.innerHTML = '<i></i><i></i>'; print.append(curtain); } }},
    books: {hero: '.library-desk', cards: '.library-entry', feito: palco},
    write: {hero: '.studio-title', cards: '', feito(hero) { hero.append(cenaBox('write', '-300 0 940 420')); }},
    posters: {hero: '.print-gallery > header', cards: '.print-mount'},
    about: {hero: '.letter-opening', cards: '.letter-body, .letter-chapter, .letter-postscript, .letter-signature'},
    musicas: {hero: '.record-jacket', cards: '', feito(hero) { const disc = $('.vinyl-disc', hero); if (!disc) return; const arm = document.createElement('div'); arm.className = 'vida-braco'; arm.setAttribute('aria-hidden', 'true'); arm.innerHTML = '<svg viewBox="0 0 120 300"><circle cx="86" cy="34" r="26" fill="#d9ccd9"/><circle cx="86" cy="34" r="12" fill="#6d5a80"/><path d="M86 34V178L48 246" fill="none" stroke="#efe6ee" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 228l-26 36 18 12 24-38Z" fill="#e8b797"/></svg>'; const box = document.createElement('div'); box.className = 'vida-toca'; disc.replaceWith(box); box.append(disc, arm); }},
    'reforma-tributaria': {hero: '', cards: '.handbook-entry'}
  };
  for (const id of ['snoopy', 'chorao', 'office', 'cigana']) TELAS['mundo-' + id] = {hero: '.world-opening', cards: '.world-letter-card', tilt: id === 'cigana', feito(hero) { hero.append(cenaBox('mundo-' + id, '0 -70 640 580')); }};

  /* ---------- Leitura: a estante 3D ---------- */
  let estanteLoad;
  async function palco(hero) {
    if (typeof BE_FAVORITE_BOOKS === 'undefined') return; const books = [...BE_FAVORITE_BOOKS, ...BOOKS], stage = document.createElement('div'); stage.className = 'be-palco';
    stage.innerHTML = '<canvas aria-hidden="true"></canvas>'; const info = document.createElement('div'); info.className = 'be-escolha'; info.innerHTML = '<div aria-live="polite"><h2></h2><p class="autor"></p><p class="nota"></p></div><div class="be-escolha-acoes"><button type="button" class="ler">Abrir o livro</button><button type="button" class="passo" aria-label="Livro anterior"><svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg></button><button type="button" class="passo" aria-label="Próximo livro"><svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg></button></div>';
    try {
      estanteLoad ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = './estante.bundle.js?v=20261226-5e'; s.onload = ok; s.onerror = () => { estanteLoad = null; s.remove(); no(new Error('estante indisponível')); }; document.head.append(s); }); await Promise.all([estanteLoad, document.fonts.load('40px "Be Garamond"'), document.fonts.load('italic 40px "Be Garamond"')].map((p, i) => i ? p.catch(() => {}) : p)); if (!hero.isConnected) return;
      hero.append(stage); $('.library-intro', hero).append(info); hero.classList.add('com-palco'); const [ler, antes, depois] = $$('button', info); let i = -1;
      // Abre na última leitura dela, se houver.
      let last = -1; try { last = books.findIndex(b => b.id === JSON.parse(localStorage.getItem('be:lendo'))); } catch { /* primeira visita */ }
      const estante = new BeEstante($('canvas', stage), books, {calm: calm.matches, start: Math.max(0, last), entrance: !palco.visto, onSelect(n) { const changed = i >= 0 && n !== i; i = n; const b = books[n]; $('h2', info).textContent = b.title; $('.autor', info).textContent = b.author; $('.nota', info).textContent = b.note || (b.year ? 'Clássico de ' + b.year : ''); antes.disabled = !n; depois.disabled = n === books.length - 1; if (changed) BeSom.toque('papel'); }});
      const abrir = async () => { if (ler.disabled) return; ler.disabled = true; try { localStorage.setItem('be:lendo', JSON.stringify(books[i].id)); } catch { /* sem armazenamento */ } BeSom.toque('papel'); hero.classList.add('abrindo'); const page = setTimeout(() => BeSom.toque('papel'), 800); await estante.open(); clearTimeout(page); if (hero.isConnected) (books[i].pdf ? openFavoriteBook : openBook)(books[i].id); for (let k = 0; k < 40 && !document.querySelector('dialog[open]') && hero.isConnected; k++) await new Promise(r => setTimeout(r, 200)); setTimeout(() => { estante.close(); hero.classList.remove('abrindo'); ler.disabled = false; }, 600); };
      estante.onOpen = abrir; ler.onclick = abrir; antes.onclick = () => estante.go(i - 1); depois.onclick = () => estante.go(i + 1); palco.visto = true;
      info.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') estante.go(i - 1); if (e.key === 'ArrowRight') estante.go(i + 1); });
    } catch (error) { console.warn('Leitura sem a estante 3D.', error); stage.remove(); info.remove(); hero.classList.remove('com-palco'); }
  }

  /* ---------- Menu em tela cheia ---------- */
  const MENU = [['home', 'Mundo da Bê', '#0f4b5e'], ['about', 'Isso é sobre você', '#4a2132'], ['movies', 'Filmes', '#4b1826'], ['books', 'Leitura', '#123f3b'], ['write', 'Escrever', '#5a2740'], ['musicas', 'Músicas', '#3a2c5c'], ['posters', 'Pôsteres', '#4a3322']];
  const MUNDOS = [['mundo-snoopy', 'Snoopy & Woodstock', '#17506a'], ['mundo-chorao', 'Chorão', '#1c3354'], ['mundo-office', 'The Office', '#1f534f'], ['mundo-cigana', 'Alma cigana', '#33205a']];
  let menu;
  function abrirMenu() {
    if (!menu) {
      menu = document.createElement('dialog'); menu.className = 'be-menu'; menu.setAttribute('aria-label', 'Menu'); const link = ([id, label]) => `<a href="#${id}" data-ir="${id}">${label.replace('&', '&amp;')}</a>`;
      menu.innerHTML = `<div class="be-menu-arte" aria-hidden="true"></div><button type="button" class="be-menu-fechar" aria-label="Fechar menu"><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></button><nav aria-label="Todas as páginas"><div class="grandes">${MENU.map(link).join('')}</div><div class="mundos">${MUNDOS.map(link).join('')}</div><div class="extras">${link(['reforma-tributaria', 'Reforma Tributária'])}${document.querySelector('#nav a[data-page="admin"]') ? link(['admin', 'Ajustes']) : ''}<button type="button" data-open-search>Buscar</button><button type="button" data-som><i aria-hidden="true"><b></b></i><span></span></button></div></nav>`; document.body.append(menu);
      const art = $('.be-menu-arte', menu), all = [...MENU, ...MUNDOS]; let shown;
      const mostrar = id => { const item = all.find(m => m[0] === id) || all[0]; if (shown === item[0]) return; shown = item[0]; menu.style.setProperty('--fundo', item[2]); const box = document.createElement('div'); box.innerHTML = BeMar.lugares.some(p => p.id === item[0]) ? cena(item[0], true, '0 -90 640 600') : '<img src="./assets/mar/sereia-nadando.webp" alt="">'; vestir(box); art.replaceChildren(box); };
      menu.mostrar = mostrar; for (const type of ['pointerover', 'focusin']) menu.addEventListener(type, e => { const a = e.target.closest('[data-ir]'); if (a) mostrar(a.dataset.ir); });
      menu.addEventListener('click', e => { if (e.target.closest('a, .be-menu-fechar, [data-open-search]')) fecharMenu(); }); menu.addEventListener('cancel', e => { e.preventDefault(); fecharMenu(); });
    }
    const now = location.hash.slice(1) || 'home'; $$('[data-ir]', menu).forEach(a => a.dataset.ir === now ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); menu.mostrar(now); menu.classList.remove('saindo'); menu.showModal(); BeSom.pintar(); BeSom.toque('bolha');
  }
  function fecharMenu() { menu.classList.add('saindo'); setTimeout(() => { menu.close(); menu.classList.remove('saindo'); }, calm.matches ? 0 : 260); }
  document.addEventListener('click', e => { if (e.target.closest?.('.be-abrir-menu')) abrirMenu(); const more = e.target.closest?.('.mobile-more summary'); if (more) { e.preventDefault(); abrirMenu(); } });

  /* Leitor: o fio dourado do rodapé acompanha a página. */
  const status = $('#bookPageStatus'); if (status) new MutationObserver(() => { const [n, total] = status.textContent.match(/\d+/g) || [0, 1]; const reader = $('#bookReader'); reader.style.setProperty('--lido', n / total); reader.classList.toggle('primeira', n === '1'); if (n) BeSom.toque('papel'); }).observe(status, {childList: true, characterData: true, subtree: true});

  let seen;
  function decorate() {
    const hash = location.hash.slice(1), id = hash.startsWith('mundo-') ? hash : document.querySelector('#app')?.dataset.module, tela = TELAS[id], name = id?.replace('mundo-', '');
    BeSom.cena(!id || id === 'home' ? 'mar' : name === 'musicas' ? 'calmo' : name); botoes();
    if (!tela) return; const hero = tela.hero && $('#main ' + tela.hero); seen?.disconnect();
    if (hero && !hero.classList.contains('vida')) { hero.classList.add('vida', 'vida-' + name); tela.feito?.(hero); if (CLIMA[name]?.length) new Clima(hero, CLIMA[name]); }
    // Os cartões sobem quando entram na tela. A classe só é posta em quem ainda está fora dela, para nada piscar.
    const cards = tela.cards ? $$('#main :is(' + tela.cards + ')') : []; if (calm.matches || !cards.length) return;
    seen = new IntersectionObserver(entries => { let i = 0; for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); const el = e.target; el.style.transitionDelay = Math.min(i++, 6) * 70 + 'ms'; el.classList.add('vida-chegou'); setTimeout(() => { el.classList.remove('vida-espera', 'vida-chegou'); el.style.transitionDelay = ''; }, 1500); } }, {rootMargin: '0px 0px -6% 0px'});
    cards.forEach(card => { if (card.dataset.vida) return; card.dataset.vida = '1'; card.classList.add('vida-espera'); seen.observe(card); });
  }
  function botoes() {
    const html = '<i aria-hidden="true"><b></b></i>';
    for (const place of ['.nav-tools', '.topbar .top-actions']) { const box = $(place); if (box && !$('[data-som]', box)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.som = ''; b.className = place === '.nav-tools' ? '' : 'icon-button'; b.innerHTML = html; box.prepend(b); } }
    const tools = $('.nav-tools'); if (tools && !$('.be-abrir-menu', tools)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'be-abrir-menu'; b.innerHTML = '<span>Menu</span><i aria-hidden="true"></i>'; tools.append(b); }
    BeSom.pintar();
  }
  let queued; const later = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; decorate(); }); } };
  const main = $('#main'); if (main) { new MutationObserver(later).observe(main, {childList: true}); if (main.children.length) decorate(); }

  /* ---------- Reações ---------- */
  // A tela nova se abre a partir do ponto tocado.
  addEventListener('pointerdown', e => { document.documentElement.style.setProperty('--toque-x', e.clientX + 'px'); document.documentElement.style.setProperty('--toque-y', e.clientY + 'px'); }, {capture: true, passive: true});
  addEventListener('hashchange', () => BeSom.toque('bolha'));
  document.addEventListener('toggle', e => { const card = e.target.closest?.('.world-letter-card'); if (!card || !e.target.open) return; const id = location.hash.slice(7), b = e.target.getBoundingClientRect(), [kind, colors] = FESTA[id] || FESTA.snoopy; burst(b.left + Math.min(150, b.width / 2), b.top + 22, kind, colors, 16); BeSom.toque(id === 'cigana' ? 'mistica' : id === 'snoopy' ? 'caixinha' : 'harpa'); }, true);
  document.addEventListener('click', e => { const fav = e.target.closest?.('[data-fav]'); if (fav) { burst(e.clientX, e.clientY, 'coracao', [COR.coral, COR.rosa], 14); BeSom.nota(7); } else if (e.target.closest?.('[data-read-book], [data-read-favorite], [data-poster]')) BeSom.toque('papel'); });
  // As palavras viram letras que sobem da folha enquanto ela escreve.
  let quiet, lastLetter = 0;
  document.addEventListener('input', e => {
    const area = e.target; if (!area.matches?.('#writingForm textarea') || !e.data?.trim()) return;
    document.body.classList.add('digitando'); clearTimeout(quiet); quiet = setTimeout(() => document.body.classList.remove('digitando'), 700);
    const now = performance.now(); if (now - lastLetter < 90) return; lastLetter = now; const b = area.getBoundingClientRect();
    burst(b.right - 40 - R() * Math.min(160, b.width / 3), Math.max(90, Math.min(innerHeight - 60, b.top + 20)), 'letra', ['#8d4d3d', '#5b4a8a', '#2f7d7c'], 1, e.data.slice(-1)); if (R() < .3) BeSom.toque('pena');
  });
  // Pôsteres e cartas inclinam na direção do mouse.
  let tilted; document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || calm.matches) return; const card = e.target.closest?.('.print-mount, .world-cigana .world-letter-card, .cinema-frame, .letter-envelope');
    if (tilted && tilted !== card) { tilted.style.transform = ''; tilted.classList.remove('vida-inclina'); } tilted = card; if (!card || card.classList.contains('vida-espera')) return;
    const b = card.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; card.classList.add('vida-inclina'); card.style.setProperty('--luz-x', (x + .5) * 100 + '%'); card.style.setProperty('--luz-y', (y + .5) * 100 + '%'); card.style.transform = `perspective(900px) rotateY(${x * 13}deg) rotateX(${-y * 11}deg) translateY(-4px)`;
  }, {passive: true});
  document.addEventListener('pointerleave', () => { if (tilted) { tilted.style.transform = ''; tilted = null; } });
})();
