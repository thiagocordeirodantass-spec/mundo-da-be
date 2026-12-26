/* Mar da Bê: os desenhos vivos e o som ambiente, usados no mergulho e nas telas internas. */
(() => {
/* ---------- Desenhos ---------- */
function random(seed) { return () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; }
/* ---------- Corais, algas e pedras desenhados por código ---------- */
function coral(x, y, size, color, seed) {
  const r = random(seed); let lines = '';
  (function grow(px, py, angle, length, width, level) {
    const ex = px + Math.cos(angle) * length, ey = py + Math.sin(angle) * length, bend = (r() - .5) * 12;
    lines += `<path d="M${px.toFixed(1)} ${py.toFixed(1)}Q${((px + ex) / 2 + bend).toFixed(1)} ${((py + ey) / 2).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" stroke-width="${width.toFixed(1)}"/>`;
    if (level) for (let i = 0; i < (level > 2 ? 3 : 2); i++) grow(ex, ey, angle + (i - (level > 2 ? 1 : .5)) * .62 + (r() - .5) * .3, length * (.68 + r() * .16), width * .72, level - 1);
  })(x, y, -Math.PI / 2, size * .3, size * .1, 4);
  return `<g class="weed" data-v="--a:2deg;--d:${4 + r() * 3}s" fill="none" stroke="${color}" stroke-linecap="round">${lines}</g>`;
}
function weeds(x, y, height, color, seed, count = 5) {
  const r = random(seed); let out = '';
  for (let i = 0; i < count; i++) {
    const bx = x + i * 13 + r() * 8, h = height * (.55 + r() * .5), s = r() > .5 ? 1 : -1, w = 5 + r() * 5;
    out += `<path class="weed" data-v="--a:${5 + r() * 6}deg;--d:${3 + r() * 3}s" fill="${color}" d="M${bx} ${y}C${bx + 26 * s} ${y - h * .3} ${bx - 26 * s} ${y - h * .62} ${bx + 9 * s} ${y - h}C${bx - 10 * s} ${y - h * .6} ${bx + 36 * s} ${y - h * .3} ${bx + w} ${y}Z"/>`;
  }
  return out;
}
const star = (x, y, s, color, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="${Array.from({length: 10}, (_, i) => { const a = i * Math.PI / 5, q = i % 2 ? s * .46 : s; return (i ? 'L' : 'M') + (Math.sin(a) * q).toFixed(1) + ' ' + (-Math.cos(a) * q).toFixed(1); }).join('')}Z" fill="${color}" stroke="${color}" stroke-width="7" stroke-linejoin="round"/><circle r="2.4" fill="#fff5dd"/><circle cx="0" cy="${-s * .55}" r="1.8" fill="#fff5dd"/><circle cx="${s * .5}" cy="${-s * .12}" r="1.8" fill="#fff5dd"/><circle cx="${-s * .5}" cy="${-s * .12}" r="1.8" fill="#fff5dd"/></g>`;
function anemone(x, y, color, r) { let arms = ''; for (let i = 0; i < 9; i++) { const a = -Math.PI * (.12 + i * .095), l = 24 + r() * 12; arms += `<path class="weed" data-v="--a:9deg;--d:${(1.8 + r() * 1.6).toFixed(1)}s" d="M${x} ${y}Q${x + Math.cos(a) * l * .5} ${y + Math.sin(a) * l * .9} ${x + Math.cos(a) * l} ${y + Math.sin(a) * l}" stroke="${i % 2 ? '#ffd3e0' : color}"/>`; } return `<g fill="none" stroke-width="7" stroke-linecap="round">${arms}</g><ellipse cx="${x}" cy="${y + 3}" rx="19" ry="8" fill="#7f3f63"/>`; }
function roots(r) { let out = ''; for (let i = 0; i < 6; i++) { const x = 110 + r() * 350, y = 500, l = 46 + r() * 80; out += `<path class="tent" data-v="--a:${(3 + r() * 4).toFixed(1)}deg;--d:${(3 + r() * 3).toFixed(1)}s" d="M${x} ${y}q${10 - r() * 20} ${l * .5} ${8 - r() * 16} ${l}" fill="none" stroke="#1f5f5e" stroke-width="${3 + r() * 4}" stroke-linecap="round" opacity=".8"/>`; } return out; }
function rock(seed, tone) {
  const r = random(seed); let top = 'M-900 392';
  for (let x = -840; x < 560; x += 58) top += `Q${x + 14} ${386 + r() * 14} ${x + 58} ${396 + r() * 13}`;
  const body = top + 'Q612 416 604 440Q566 470 520 468Q488 520 418 508Q372 560 292 534Q210 590 118 560Q-60 640 -300 590L-900 700Z';
  let cracks = '';
  for (let i = 0; i < 9; i++) { const x = 40 + r() * 480, y = 432 + r() * 46; cracks += `M${x} ${y}q${12 + r() * 22} ${4 + r() * 14} ${28 + r() * 40} ${r() * 8}`; }
  return `<path d="${body}" fill="#081a33" opacity=".5" transform="translate(-8 24)"/><path d="${body}" fill="url(#gRock)"/><path d="${body}" fill="url(#pRock)"/><path d="${top}Q604 412 606 428Q500 416 400 424T200 422T0 424T-200 420T-900 424Z" fill="${tone}" opacity=".62"/><path d="${top}" fill="none" stroke="#e9fff2" stroke-width="5" opacity=".28"/><path d="${cracks}" fill="none" stroke="#0e2a42" stroke-width="5" stroke-linecap="round" opacity=".55"/>${roots(r)}${star(70 + r() * 90, 446 + r() * 14, 17, '#f59a6b', r() * 70)}${star(330 + r() * 120, 440 + r() * 14, 11, '#e58bb0', r() * 70)}${anemone(236 + r() * 50, 432, tone, r)}`;
}
const heart = (x, y, s, w) => `<path class="heart" data-v="--w:${w}s" transform-origin="center" fill="#ff8d92" d="M${x} ${y}c${-s * 2} ${-s * 1.4} ${-s * .9} ${-s * 2.5} 0 ${-s * 1.2}c${s * .9} ${-s * 1.3} ${s * 2} ${-s * .2} 0 ${s * 1.2}Z"/>`;
const bulbs = Array.from({length: 13}, (_, i) => { const a = Math.PI * (1 + i / 12); return `<circle class="blink" data-v="--w:${i % 3 * .5}s" cx="${320 + Math.cos(a) * 182}" cy="${118 + Math.sin(a) * 92}" r="6" fill="#fff1b8"/>`; }).join('');
const cards = ['☾', '☀', '★', '♡', '✦'].map((sign, i) => { const a = i / 5 * Math.PI * 2, x = 320 + Math.cos(a) * 218, y = 200 + Math.sin(a) * 178; return `<g transform="rotate(${i * 72 + 90} ${x} ${y})"><rect x="${x - 23}" y="${y - 36}" width="46" height="72" rx="6" fill="#1d1246" stroke="#f1c97f" stroke-width="3"/><text x="${x}" y="${y + 11}" text-anchor="middle" font-size="30" fill="#ffe0a0">${sign}</text></g>`; }).join('');

const PLACES = [
 {id: 'movies', href: './#movies', name: 'Filmes', text: 'Histórias que merecem a tela inteira.', color: '#5e1c2d', ink: '#ffc9a0', tone: '#d98074', art: `
  <ellipse cx="320" cy="210" rx="330" ry="230" fill="url(#gLamp)" opacity=".5"/>
  <path d="M112 400V118Q124 6 320 6T528 118V400Z" fill="url(#gGold)"/><path d="M134 400V122Q146 30 320 30T506 122V400Z" fill="#3a1226"/>${bulbs}
  <g clip-path="url(#cScreen)"><rect x="176" y="112" width="288" height="186" fill="#111"/><image class="film three" href="./assets/aquamarine-2006.webp" x="176" y="60" width="288" height="288" preserveAspectRatio="xMidYMid slice"/><image class="film two" href="./assets/posters/poster-04.jpg" x="160" y="36" width="320" height="440" preserveAspectRatio="xMidYMin slice"/><image class="film" href="./assets/as-sereias-2003.jpg" x="176" y="70" width="288" height="270" preserveAspectRatio="xMidYMid slice"/></g>
  <rect x="176" y="112" width="288" height="186" rx="4" fill="none" stroke="#f7d08d" stroke-width="5"/>
  <path d="M134 60Q214 150 156 262Q176 330 150 400H134ZM506 60Q426 150 484 262Q464 330 490 400H506Z" fill="url(#gRed)"/><path d="M134 92Q160 36 320 34T506 92Q470 128 428 90Q374 132 320 92Q266 132 212 90Q170 128 134 92Z" fill="url(#gRed)" stroke="#f1b46a" stroke-width="4"/>
  <path d="M320 -34q-44 6-46 46h92q-2-40-46-46Z" fill="#ffd9c7"/><path d="M320-30V10M302-24l6 34M338-24l-6 34M288-8l10 18M352-8l-10 18" stroke="#c97b72" stroke-width="3"/>
  <path class="beam" d="M566 352L464 114V296L566 362Z" fill="url(#gBeam)" opacity=".38"/>
  <g fill="#7c2136">${[190, 250, 310, 370, 430].map(x => `<path d="M${x} 402v-42q0-20 24-20t24 20v42Z"/>`).join('')}</g><g fill="#a8344a">${[166, 226, 286, 346, 406].map(x => `<path d="M${x + 14} 412v-34q0-18 24-18t24 18v34Z"/>`).join('')}</g>`.replace('<g fill="#a8344a">', [[204, '#ffb357'], [264, '#7fe3d6'], [324, '#ff8f83'], [384, '#ffe08a']].map(([x, c], i) => `<g class="peek" data-v="--w:${i * -1.3}s"><path d="M${x - 17} 384v-22q0-22 18-22t18 22v22Z" fill="${c}"/><path d="M${x + 1} 343l-7-13 15 4Z" fill="${c}"/><circle cx="${x - 5}" cy="358" r="3.4" fill="#17203a"/><circle cx="${x + 8}" cy="358" r="3.4" fill="#17203a"/></g>`).join('') + '<g fill="#a8344a">'),
  front: () => coral(76, 412, 150, '#ff8f83', 41) + weeds(520, 412, 150, '#3d9d8b', 9) + coral(572, 420, 90, '#ffc07f', 15)},
 {id: 'books', href: './#books', name: 'Leitura', text: 'A biblioteca da Bê, guardada entre corais.', color: '#174f4c', ink: '#c9f3dd', tone: '#69b39c', art: `
  <ellipse cx="350" cy="210" rx="310" ry="250" fill="url(#gLamp)" opacity=".42"/><image href="./assets/mar/sereia-lendo.webp" x="118" y="-92" width="440" height="528"/>
  <g class="float" data-v="--d:4s"><image href="./assets/book-covers/o-pequeno-principe.webp" x="24" y="72" width="78" height="112" transform="rotate(-14 60 120)"/></g><g class="float" data-v="--d:5.4s"><image href="./assets/book-covers/o-alquimista.webp" x="552" y="28" width="72" height="106" transform="rotate(13 588 80)"/></g>`,
  front: () => weeds(20, 414, 170, '#2f8f7e', 21) + coral(520, 418, 110, '#ff9fa0', 33)},
 {id: 'write', href: './#write', name: 'Escrever', text: 'Tinta não falta. Escreva do seu jeito.', color: '#6d2f4b', ink: '#ffc5b4', tone: '#c98a78', art: `
  <path d="M172 72C112 74 84 124 98 170C74 190 76 226 96 240C70 262 78 300 104 308C98 338 128 352 150 336L276 316C304 306 306 276 292 262C316 246 314 210 294 196C314 166 300 84 240 70C220 54 190 56 172 72Z" fill="url(#gHair)"/>${[[100, 150, 24], [82, 184, 25], [94, 220, 24], [78, 254, 25], [96, 290, 25], [128, 318, 24], [302, 146, 22], [314, 180, 24], [300, 214, 23], [312, 246, 23], [292, 276, 23]].map(([x, y, q], n) => `<circle cx="${x}" cy="${y}" r="${q}" fill="url(#gHair)"/><path d="M${x + (n > 5 ? -1 : 1) * 15} ${y - 8}a${q * .7} ${q * .7} 0 1 ${n > 5 ? 1 : 0} ${(n > 5 ? 1 : -1) * 3} 20q${(n > 5 ? 1 : -1) * 10}-3 ${(n > 5 ? 1 : -1) * 7}-13" fill="none" stroke="#b5701f" stroke-width="3.5" stroke-linecap="round" opacity=".5"/>`).join('')}
  <g transform="rotate(-5 390 330)"><path d="M268 250q-16-22 8-24h268q20 4 8 26l12 146H262Z" fill="#fff1d0"/><path d="M268 250q-16-22 8-24h268q-16 6-8 26Z" fill="#dfc295"/><g fill="none" stroke="#3d2c63" stroke-width="5" stroke-linecap="round"><path class="ink" pathLength="100" d="M300 288q8-26 18-4t18-2t18 0t18-2t18 2t18-4t18 4t18-2"/><path class="ink" pathLength="100" d="M300 324q10-20 20-2t20-2t20 2t20-2t20 2t20-2t20 2t20-4t20 4"/><path class="ink" pathLength="100" d="M300 360q10-20 20-2t20-2t20 2t20-2t20 2"/></g></g>
  <g class="weed" data-v="--a:5deg;--d:3.6s"><path d="M42 276C12 252-8 206 6 168C28 180 38 202 42 228C52 202 74 184 102 184C102 224 74 258 42 276Z" fill="url(#gTail)"/><path d="M40 266C26 240 14 212 11 184M44 266C58 240 76 212 94 194M42 262V234" fill="none" stroke="#d9fff0" stroke-width="3" stroke-linecap="round" opacity=".65"/></g>
  <path d="M156 312C150 356 126 372 100 356C72 338 74 300 54 258L30 266C40 318 28 372 74 400C130 432 232 418 256 362Q264 338 252 312Z" fill="url(#gTail)"/><path d="M156 312C150 356 126 372 100 356C72 338 74 300 54 258L30 266C40 318 28 372 74 400C130 432 232 418 256 362Q264 338 252 312Z" fill="url(#gScale)"/><path d="M42 288c8 40 4 78 42 100s104 20 146-14" fill="none" stroke="#e6fff4" stroke-width="6" stroke-linecap="round" opacity=".32"/>
  <path d="M190 172h30v34c10 12 38 12 46 34l-16 40 4 40q-48 22-98 0l6-40-18-40c8-22 36-22 46-34Z" fill="#f4c6a3"/><path d="M190 190q15 14 30 0v14q-15 16-30 2Z" fill="#dc9a78" opacity=".7"/>
  <path d="M154 246q26-10 50 4q24-14 52-4l-6 36 5 34q-50 24-100 0l6-34Z" fill="#ef8fa0"/><path d="M154 246q26-10 50 4q24-14 52-4l-2 12q-26-8-50 6q-24-14-48-6Z" fill="#ffc3c4"/><path d="M155 308q8 14 17 5q8 14 17 4q8 13 16 2q8 12 17-2q8 11 17-4q8 9 16-5l1 12q-50 24-101 0Z" fill="#ffd98f"/><path d="M178 268q-6 20-4 38M230 268q6 20 4 38M204 270v40" fill="none" stroke="#c9617a" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  <path d="M154 236C126 268 118 308 146 326S230 342 286 344" fill="none" stroke="#f4c6a3" stroke-width="23" stroke-linecap="round" stroke-linejoin="round"/><path d="M280 336q22-2 34 8M282 346q18 2 28 10" fill="none" stroke="#f4c6a3" stroke-width="9" stroke-linecap="round"/><path d="M150 316q24 20 70 23" fill="none" stroke="#dc9a78" stroke-width="4" stroke-linecap="round" opacity=".6"/>
  <path d="M154 122C152 84 176 68 206 68S260 84 258 122C258 162 232 190 206 192C180 190 154 162 154 122Z" fill="#f8d0ae"/>
  <g fill="#f58f86" opacity=".5"><ellipse cx="172" cy="156" rx="12" ry="7"/><ellipse cx="240" cy="156" rx="12" ry="7"/></g>
  <g><ellipse cx="184" cy="134" rx="14" ry="15" fill="#fffaf2"/><ellipse cx="229" cy="134" rx="14" ry="15" fill="#fffaf2"/><g class="olho"><circle cx="185" cy="136" r="10" fill="#1f8f8c"/><circle cx="228" cy="136" r="10" fill="#1f8f8c"/><circle cx="185" cy="136" r="5.5" fill="#1c2340"/><circle cx="228" cy="136" r="5.5" fill="#1c2340"/><circle cx="189" cy="131" r="3.4" fill="#fff"/><circle cx="232" cy="131" r="3.4" fill="#fff"/></g><path d="M169 131q14-17 30-3M169 131l-8-5M172 125l-6-7M244 131q-14-17-30-3M244 131l8-5M241 125l6-7" fill="none" stroke="#5a3218" stroke-width="4" stroke-linecap="round"/></g>
  <g class="lids"><ellipse cx="184" cy="134" rx="16" ry="17" fill="#f8d0ae"/><ellipse cx="229" cy="134" rx="16" ry="17" fill="#f8d0ae"/><path d="M170 137q14 11 28 0M170 137l-8 4M174 142l-5 6M243 137q-14 11-28 0M243 137l8 4M239 142l5 6" fill="none" stroke="#5a3218" stroke-width="4" stroke-linecap="round"/></g>
  <path d="M167 112q11-13 28-9M246 112q-11-13-28-9" fill="none" stroke="#b5701f" stroke-width="4" stroke-linecap="round"/><path d="M206 142q-5 10 2 12" fill="none" stroke="#d98f6e" stroke-width="3.5" stroke-linecap="round"/><path d="M187 163q19 7 38 0q-5 19-19 19t-19-19Z" fill="#c9405c"/><path d="M191 165q15 5 30 0l-2 5q-13 4-26 0Z" fill="#fff"/><path d="M184 161q3 3 6 3M228 161q-3 3-6 3" fill="none" stroke="#b0566a" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M208 60C156 54 128 98 140 166C152 134 170 108 212 84C234 104 256 128 270 166C284 98 258 58 208 60Z" fill="url(#gHair)"/><path d="M204 70C174 76 154 104 148 136M218 72C244 80 260 106 266 136M190 66C162 74 146 98 142 126" fill="none" stroke="#b5701f" stroke-width="3.5" stroke-linecap="round" opacity=".45"/><path d="M168 78q14-12 32-12" fill="none" stroke="#fff6cf" stroke-width="7" stroke-linecap="round" opacity=".75"/>
  <g class="tent" data-v="--a:2deg;--d:4.2s"><path d="M144 144C118 164 144 188 126 212S146 246 126 270S142 304 130 320C156 314 164 286 150 268S168 232 154 212S168 172 154 144Z" fill="url(#gHair)"/><path d="M144 160c-10 20 8 32-2 54s10 32 0 56" fill="none" stroke="#fff0b8" stroke-width="4" stroke-linecap="round" opacity=".6"/></g>
  <g class="tent" data-v="--a:-2deg;--d:3.8s"><path d="M262 144C288 164 262 188 280 210S260 240 274 266C250 258 246 236 256 216S244 172 254 144Z" fill="url(#gHair)"/><path d="M264 162c10 18-8 30 2 50" fill="none" stroke="#fff0b8" stroke-width="4" stroke-linecap="round" opacity=".6"/></g>
  <path d="M252 66l7 14 16 1-11 11 4 16-15-7-14 8 3-16-12-11 16-2Z" fill="#ff8f83" stroke="#ff8f83" stroke-width="5" stroke-linejoin="round"/><g fill="#ffe0cf"><circle cx="252" cy="88" r="3.5"/><circle cx="252" cy="76" r="2"/><circle cx="263" cy="86" r="2"/><circle cx="242" cy="87" r="2"/></g><g fill="#fffaf0"><circle cx="232" cy="68" r="5"/><circle cx="221" cy="63" r="4"/><circle cx="190" cy="212" r="4"/><circle cx="199" cy="216" r="4.5"/><circle cx="209" cy="217" r="5"/><circle cx="219" cy="215" r="4.5"/><circle cx="227" cy="211" r="4"/></g>
  <g class="quill"><g><path d="M256 238C286 270 306 316 340 316S374 300 388 284" fill="none" stroke="#f4c6a3" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><path d="M318 316q20 8 40-8" fill="none" stroke="#dc9a78" stroke-width="4" stroke-linecap="round" opacity=".6"/></g><path d="M378 330L398 268C392 180 446 118 502 96C508 176 470 246 408 276Z" fill="#fffaf0"/><path d="M380 330Q412 230 496 104M412 244l-12-34M430 212l-10-40M452 180l-5-38M428 254l34-9M448 222l36-14" fill="none" stroke="#c9ad84" stroke-width="4"/><path d="M382 280q14-10 22 0M382 291q13-7 20 1" fill="none" stroke="#f4c6a3" stroke-width="9" stroke-linecap="round"/></g>
  <path d="M520 404v-46h12v-14h44v14h12v46Z" fill="#241943"/>${[0, 1, 2].map(i => `<circle class="heart" data-v="--w:${i * -1.7}s" cx="${544 + i * 10}" cy="338" r="${7 + i * 2}" fill="#7866b2"/>`).join('')}<path d="M526 366h54" stroke="#7866b2" stroke-width="6"/>`,
  front: () => coral(610, 424, 80, '#ffb16f', 52)},
 {id: 'mundo-snoopy', href: './#mundo-snoopy', name: 'Snoopy & Woodstock', text: 'A beleza de nunca caminhar sozinho.', color: '#8c2a2a', ink: '#ffe58f', tone: '#91b46c', art: `
  <circle cx="320" cy="160" r="235" fill="url(#gLamp)" opacity=".8"/>
  <path d="M190 262h260v142H190Z" fill="#c9343c"/><path d="M190 292h260M190 322h260M190 352h260M190 382h260" stroke="#8f1b29" stroke-width="5"/><path d="M272 404v-62q0-48 48-48t48 48v62Z" fill="#271122"/><path d="M150 270L206 152H434L490 270Z" fill="url(#gRoof)"/><path d="M194 178h252M180 208h280M165 239h310" stroke="#8f1b29" stroke-width="5"/><path d="M200 148h240" stroke="#ffb096" stroke-width="12" stroke-linecap="round"/>
  <g class="float" data-v="--d:2.6s"><image href="./assets/mar/snoopy.webp" x="224" y="-76" width="180" height="226"/></g>${[[120, 60, 5.5, 0], [540, 26, 7, -3], [560, 190, 6.2, -1.4]].map(([x, y, d, w]) => `<g class="flit" data-v="--d:${d}s;--w:${w}s"><g transform="translate(${x} ${y})"><path class="flap" d="M-4 2q-26-24-30 2q14 12 30 6Z" fill="#ffe27a" stroke="#2a2320" stroke-width="3" stroke-linejoin="round"/><ellipse rx="17" ry="14" fill="#ffd23f" stroke="#2a2320" stroke-width="3"/><path d="M-2-14q-2-12-10-14M2-14q2-12 10-13M0-14V-29" fill="none" stroke="#2a2320" stroke-width="3" stroke-linecap="round"/><path d="M15-2l12 4-12 5Z" fill="#ff9f43" stroke="#2a2320" stroke-width="2.5" stroke-linejoin="round"/><circle cx="7" cy="-3" r="2.6" fill="#2a2320"/></g></g>`).join('')}${heart(210, 90, 15, 0)}${heart(440, 74, 18, -1.6)}${heart(470, 130, 12, -3.1)}
  <g transform="translate(500 372)"><path d="M0 0h74l-9 32H9Z" fill="#e5b13e"/><path d="M8 0q30-26 58 0Z" fill="#74482f"/></g>`,
  front: () => weeds(84, 412, 110, '#6fb46b', 61, 6) + coral(130, 414, 90, '#ffd071', 18)},
 {id: 'mundo-chorao', href: './#mundo-chorao', name: 'Chorão', text: 'Dias de luta. Dias de glória.', color: '#243b5c', ink: '#a9dcff', tone: '#6f8fae', art: `
  <path d="M116 40H524V372H116Z" fill="#35496a"/><path d="M116 80H524M116 120H524M116 160H524M116 200H524M116 240H524M176 40v40M296 40v40M416 40v40M236 80v40M356 80v40M476 80v40M176 120v40M296 120v40M416 120v40M236 160v40M356 160v40M476 160v40M176 200v40M416 200v40" stroke="#233453" stroke-width="5"/>
  <g transform="rotate(-6 214 130)"><rect x="134" y="26" width="166" height="196" fill="#f0eee4"/><image href="./assets/worlds/chorao/chorao-01.jpg" x="142" y="34" width="150" height="180" preserveAspectRatio="xMidYMid slice"/><path d="M188 16h54v21h-54Z" fill="#ffd45e" opacity=".9"/></g>
  <g transform="rotate(-7 410 120)" font-family="Impact, 'Arial Narrow Bold', sans-serif" font-style="italic" text-anchor="middle"><text x="414" y="98" font-size="50" fill="#ffd45e" stroke="#18243d" stroke-width="9" paint-order="stroke">Só os loucos</text><text x="420" y="158" font-size="66" fill="#ff6d57" stroke="#18243d" stroke-width="10" paint-order="stroke">sabem</text></g>
  <path d="M92 230h72Q174 372 320 374T476 230h72V408H92Z" fill="url(#gRamp)"/><path d="M92 230h72Q174 372 320 374T476 230h72" fill="none" stroke="#f3f8fa" stroke-width="8"/>
  <g class="skate"><path d="M272 342q8 13 20 13h56q12 0 20-13" fill="none" stroke="#ff6d57" stroke-width="10" stroke-linecap="round"/><circle cx="296" cy="364" r="8" fill="#ffe7a5"/><circle cx="344" cy="364" r="8" fill="#ffe7a5"/></g>
  ${[0, 1, 2].map(i => `<path class="wavelet" data-v="--w:${i * -.42}s" d="M${634 + i * 15} ${340 - i * 9}q${12 + i * 3} ${20 + i * 9} 0 ${40 + i * 18}" fill="none" stroke="#8fc4ee" stroke-width="5" stroke-linecap="round"/>`).join('')}<g transform="translate(544 262)"><rect width="84" height="144" rx="8" fill="#151d33"/><g class="thump"><circle cx="42" cy="98" r="31" fill="#2f4468" stroke="#8fc4ee" stroke-width="5"/><circle cx="42" cy="98" r="11" fill="#8fc4ee"/></g><g class="thump"><circle cx="42" cy="35" r="19" fill="#2f4468" stroke="#8fc4ee" stroke-width="4"/></g></g>`,
  front: () => coral(48, 412, 120, '#7fc0e8', 71) + weeds(70, 414, 90, '#3f88a5', 14, 3)},
 {id: 'mundo-office', href: './#mundo-office', name: 'The Office', text: 'O extraordinário mora nas coisas comuns.', color: '#2f5550', ink: '#d5efb9', tone: '#7fa48c', art: `
  <path d="M150 20H500V196H150Z" fill="#9ad0cf"/><path d="M150 36H500M150 54H500M150 72H500M150 90H500M150 108H500M150 126H500M150 144H500" stroke="#e6efdf" stroke-width="10"/><path d="M144 12H506V204H144Z" fill="none" stroke="#6b5540" stroke-width="13"/>
  <path d="M206 186h220q12 0 12 12v112q0 14-14 14H208q-14 0-14-14V198q0-12 12-12Z" fill="#d8cfb7"/><rect x="238" y="188" width="154" height="120" rx="15" fill="#4d4a48"/><image href="./assets/worlds/pam/pam-01.jpg" x="246" y="178" width="138" height="150" preserveAspectRatio="xMidYMid slice" clip-path="url(#cCrt)"/><path d="M250 202h60l-44 92h-16Z" fill="#fff" opacity=".17"/><path d="M280 324h72l14 22H266Z" fill="#b9ae94"/>
  <path d="M84 344H566V366H84Z" fill="#b27645"/><path d="M84 344H566V351H84Z" fill="#e0a86d"/><path d="M102 366h150v44H102ZM400 366h150v44H400Z" fill="#83502f"/><path d="M160 388h34M458 388h34" stroke="#e5b77f" stroke-width="6" stroke-linecap="round"/>
  <g class="jelly"><path d="M448 344l12-66q38-18 78 0l12 66Z" fill="#ffd446" opacity=".82"/><path d="M473 328l40-18q12-2 13 8l-51 18Z" fill="#23232c"/><path d="M473 332h54" stroke="#777" stroke-width="6"/><path d="M468 288q26-10 52-4" stroke="#fff6c2" stroke-width="7" stroke-linecap="round" fill="none"/></g>
  <g><path d="M122 288h56v50q0 6-7 6h-42q-7 0-7-6Z" fill="#fffaf0"/><path d="M122 300q-26 0-22 18t25 14" fill="none" stroke="#fffaf0" stroke-width="8"/>${[0, 1, 2].map(i => `<path class="steam" data-v="--w:${i * -.9}s" d="M${136 + i * 13} 282q-8-12 0-22t0-22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`).join('')}<path d="M150 330q-16-11-12-19q7-6 12 2q5-8 12-2q4 8-12 19Z" fill="#cf4b55"/></g>
  ${[[70, 170, 3.4], [556, 120, 4.6], [590, 220, 3.9]].map(([x, y, d]) => `<g class="float" data-v="--d:${d}s"><g transform="rotate(${x > 300 ? 14 : -16} ${x} ${y})"><rect x="${x - 26}" y="${y - 34}" width="52" height="68" fill="#fffdf4"/><path d="M${x - 16} ${y - 18}h32M${x - 16} ${y - 5}h32M${x - 16} ${y + 8}h20" stroke="#92aab1" stroke-width="4"/></g></g>`).join('')}`,
  front: () => weeds(24, 414, 130, '#5e9d7d', 81, 4) + coral(592, 420, 100, '#e7c77c', 23)},
 {id: 'mundo-cigana', href: './#mundo-cigana', name: 'Alma cigana', text: 'Livre para seguir todos os seus caminhos.', color: '#40245f', ink: '#edc4ff', tone: '#8d5fc0', art: `
  <circle cx="320" cy="200" r="290" fill="url(#gOrb)" opacity=".34"/><g class="orbit">${cards}</g>
  <path d="M320 34Q296 144 134 216Q152 330 126 408H514Q488 330 506 216Q344 144 320 34Z" fill="url(#gTent)"/><path d="M320 34Q312 146 224 216Q236 330 220 408H270Q280 220 320 34ZM320 34Q328 146 416 216Q404 330 420 408H370Q360 220 320 34Z" fill="#d8975b" opacity=".75"/>
  <path d="M320 178Q300 300 236 408H404Q340 300 320 178Z" fill="#190c30"/><path d="M134 216q24 30 46 4q22 30 46 0q24 30 47 0q24 30 47 0q24 30 47 0q24 30 47 0q22 26 46 0q22 26 46-4Q344 146 320 34Q296 146 134 216Z" fill="none" stroke="#f3c983" stroke-width="7"/>
  <path d="M320 34V2" stroke="#f3c983" stroke-width="7"/><path d="M328-34a25 25 0 1 0 15 42a28 28 0 0 1-15-42Z" fill="#ffe9ae"/>
  <circle class="orb" cx="320" cy="344" r="82" fill="url(#gOrb)"/><circle cx="320" cy="350" r="31" fill="#d9b7ff" stroke="#fff" stroke-width="3"/><path d="M302 342q6-14 18-15" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M288 408l12-28h40l12 28Z" fill="url(#gGold)"/>
  ${[[92, 300], [548, 300]].map(([x, y], i) => `<g class="float" data-v="--d:${3 + i}s"><circle cx="${x}" cy="${y}" r="58" fill="url(#gLamp)"/><path d="M${x - 17} ${y - 22}h34l8 22-8 24h-34l-8-24Z" fill="#ffcf72" stroke="#8a4b28" stroke-width="5"/><path class="flame" d="M${x} ${y - 14}q12 14 0 26q-12-12 0-26Z" fill="#ff8a3c"/></g>`).join('')}`,
  front: () => coral(40, 414, 130, '#b98cf5', 91) + coral(560, 418, 120, '#78e6df', 29) + weeds(490, 414, 80, '#5f6ad6', 17, 3)}
];

/* Textura de pedra iluminada de cima, calculada uma vez e repetida sem emenda. */
function stone() {
  const n = 300, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = n; const r = random(19), grids = [5, 10, 20, 40].map(k => ({k, v: Array.from({length: k * k}, r)}));
  const at = (px, py) => { let s = 0, a = .55; for (const {k, v} of grids) { const u = px / n * k, w = py / n * k, i = Math.floor(u), j = Math.floor(w), f = (u - i) ** 2 * (3 - 2 * (u - i)), g = (w - j) ** 2 * (3 - 2 * (w - j)), q = (p, o) => v[((o % k + k) % k) * k + (p % k + k) % k]; s += a * Math.abs((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g - .5) * 2; a *= .55; } return s; };
  const h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) h[y * n + q] = at(q, y); const img = x.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) { const i = y * n + q, light = (h[((y + 2) % n) * n + q] - h[i]) * 2.6 + (h[y * n + (q + 2) % n] - h[i]) * 1.2, o = i * 4, bright = light > 0; img.data[o] = bright ? 190 : 4; img.data[o + 1] = bright ? 235 : 18; img.data[o + 2] = bright ? 225 : 38; img.data[o + 3] = Math.min(150, Math.abs(light) * (bright ? 330 : 520) + (1 - h[i]) * 46 * (bright ? 0 : 1)); }
  x.putImageData(img, 0, 0); return c.toDataURL();
}
/* A política de segurança do servidor recusa style="" no HTML; por isso as variáveis entram por aqui. */
function vestir(root) {
  if (!document.getElementById('be-defs')) { const box = document.createElement('div'); box.innerHTML = '<svg id="be-defs" width="0" height="0" aria-hidden="true"><defs><linearGradient id="gRock" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4b7f7c"/><stop offset=".22" stop-color="#2c5663"/><stop offset="1" stop-color="#142a47"/></linearGradient><linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe8ac"/><stop offset=".5" stop-color="#d79f4c"/><stop offset="1" stop-color="#7d4d2b"/></linearGradient><linearGradient id="gRed" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#7c1a2d"/><stop offset=".25" stop-color="#d6404c"/><stop offset=".5" stop-color="#8f1f33"/><stop offset=".75" stop-color="#d6404c"/><stop offset="1" stop-color="#6e1629"/></linearGradient><linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e6fff6" stop-opacity=".78"/><stop offset=".5" stop-color="#7fd6c8" stop-opacity=".34"/><stop offset="1" stop-color="#2a8f8f" stop-opacity=".62"/></linearGradient><linearGradient id="gBeam" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#fff3c4" stop-opacity=".75"/><stop offset="1" stop-color="#fff3c4" stop-opacity=".08"/></linearGradient><linearGradient id="gHair" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe9a6"/><stop offset=".55" stop-color="#f0bd57"/><stop offset="1" stop-color="#cf8730"/></linearGradient><linearGradient id="gTail" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#9ff0d3"/><stop offset=".5" stop-color="#2fae9f"/><stop offset="1" stop-color="#176f83"/></linearGradient><pattern id="gScale" width="22" height="18" patternUnits="userSpaceOnUse"><path d="M0 0q11 16 22 0M-11 9q11 16 22 0M11 9q11 16 22 0" fill="none" stroke="#d9fff0" stroke-width="2" opacity=".42"/></pattern><linearGradient id="gRoof" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f4624c"/><stop offset="1" stop-color="#a3202c"/></linearGradient><linearGradient id="gRamp" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c7d0d6"/><stop offset="1" stop-color="#5a6a80"/></linearGradient><linearGradient id="gTent" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9d5fc0"/><stop offset="1" stop-color="#472669"/></linearGradient><radialGradient id="gOrb"><stop stop-color="#fff"/><stop offset=".35" stop-color="#d7a8ff"/><stop offset="1" stop-color="#7a4bd0" stop-opacity="0"/></radialGradient><radialGradient id="gLamp"><stop stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffc864" stop-opacity="0"/></radialGradient><clipPath id="cScreen"><rect x="176" y="112" width="288" height="186" rx="4"/></clipPath><clipPath id="cCrt"><rect x="246" y="196" width="138" height="104" rx="12"/></clipPath><pattern id="pRock" width="300" height="300" patternUnits="userSpaceOnUse"><image id="be-grain" width="300" height="300"/></pattern></defs></svg>'; box.firstChild.style.position = 'absolute'; document.body.prepend(box.firstChild); }
  const grain = document.getElementById('be-grain'); if (grain && !grain.hasAttribute('href')) grain.setAttribute('href', stone());
  root.querySelectorAll('[data-v]').forEach(node => { node.dataset.v.split(';').forEach(pair => { const at = pair.indexOf(':'); if (at > 0) node.style.setProperty(pair.slice(0, at), pair.slice(at + 1)); }); node.removeAttribute('data-v'); });
  return root;
}
/* mirror: a pedra sai pela direita da tela. */
const cena = (id, mirror, box = '0 -60 640 640') => { const i = PLACES.findIndex(p => p.id === id), p = PLACES[i]; return `<svg class="be-cena" viewBox="${box}" aria-hidden="true"><g${mirror ? ' transform="translate(640) scale(-1 1)"' : ''}>${rock(31 + i * 17, p.tone)}</g>${p.art}${p.front()}</svg>`; };
window.BeMar = {lugares: PLACES, cena, vestir, random};

/* ---------- Som ambiente ----------
   Tudo é sintetizado na hora: não há arquivos de áudio. Só começa depois que a pessoa liga. */
const BeSom = (() => {
  const KEY = 'be:som', R = Math.random;
  let ctx, out, hall, white, brown, sea, deep, room, on = false, scene = 'mar', depth = 0, night = false, timers = [], hushed = false, meter;
  const saved = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
  const save = value => { try { localStorage.setItem(KEY, value ? '1' : '0'); } catch { /* sem armazenamento, vale só para esta visita */ } };
  const NOTES = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
  const DARK = [220, 233.08, 277.18, 293.66, 329.63, 349.23, 440, 554.37];

  function buffer(seconds, fill) { const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate); fill(b.getChannelData(0)); return b; }
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0;
    const limit = ctx.createDynamicsCompressor(); meter = ctx.createAnalyser(); out.connect(limit).connect(meter).connect(ctx.destination);
    white = buffer(3, d => { for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; });
    brown = buffer(6, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + .02 * (R() * 2 - 1)) / 1.02; d[i] = v * 3.2; } const n = ctx.sampleRate / 2; for (let i = 0; i < n; i++) d[i] = d[i] * i / n + d[d.length - n + i] * (1 - i / n); });
    hall = ctx.createConvolver();
    const tail = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length) ** 3; }
    hall.buffer = tail; const wet = ctx.createGain(); wet.gain.value = .32; hall.connect(wet).connect(out);
    sea = loop(brown, 'lowpass', 900); deep = loop(brown, 'lowpass', 150); room = loop(brown, 'bandpass', 420);
    // As ondas vêm e vão em dois ritmos diferentes, para nunca soar como repetição.
    for (const [rate, size] of [[.09, .34], [.147, .22]]) { const lfo = ctx.createOscillator(), g = ctx.createGain(); lfo.frequency.value = rate; g.gain.value = size; lfo.connect(g).connect(sea.swell.gain); lfo.start(); }
    for (const f of [55, 82.6]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = .09; o.connect(g).connect(deep.gain); o.start(); }
  }
  function loop(source, type, frequency) {
    const node = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), swell = ctx.createGain(), gain = ctx.createGain();
    node.buffer = source; node.loop = true; node.loopEnd = source.duration - .5; filter.type = type; filter.frequency.value = frequency; gain.gain.value = 0;
    node.connect(filter).connect(swell).connect(gain).connect(out); node.start(); return {filter, swell, gain};
  }
  const glide = (param, value, time = 1.2) => param.setTargetAtTime(value, ctx.currentTime, time);
  function place(pan) { if (!ctx.createStereoPanner) return out; const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(out); p.connect(hall); return p; }
  function tone(f, {at = 0, len = 1.6, vol = .08, type = 'sine', to = f, attack = .008, pan = R() * 1.2 - .6} = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(place(pan)); o.start(t); o.stop(t + len + .05);
  }
  function hiss({at = 0, len = .3, vol = .05, from = 2000, to = from, q = 1, attack = .02, pan = R() - .5} = {}) {
    const t = ctx.currentTime + at, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = white; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    n.connect(f).connect(g).connect(place(pan)); n.start(t, R() * 2); n.stop(t + len + .05);
  }
  const pluck = (f, at = 0, vol = .07) => { tone(f, {at, vol, len: 2.4}); tone(f * 2, {at, vol: vol * .3, len: 1.1}); tone(f * 3.01, {at, vol: vol * .1, len: .5}); };
  const pick = list => list[Math.floor(R() * list.length)];
  const S = {
    bolha() { const n = 2 + R() * 5 | 0; for (let i = 0; i < n; i++) { const f = 300 + R() * 500; tone(f, {at: i * (.05 + R() * .07), len: .1 + R() * .08, vol: .035, to: f * 2.1}); } },
    harpa() { const start = R() * 5 | 0; for (let i = 0; i < 2 + R() * 3; i++) pluck(NOTES[(start + i * 2) % 9], i * .34, .045); },
    baleia() { const f = 120 + R() * 60; tone(f, {len: 3.6, vol: .075, to: f * 1.9, attack: 1.1}); tone(f * 1.9, {at: 3, len: 3.4, vol: .06, to: f * .9, attack: .8}); },
    gaivota() { const p = R() * 1.4 - .7; for (let i = 0; i < 2 + R() * 2; i++) tone(1250, {at: i * .34, len: .27, vol: .016, to: 760, type: 'triangle', attack: .05, pan: p}); },
    splash() { hiss({len: 1.1, vol: .16, from: 2600, to: 380, q: .6}); S.bolha(); },
    papel() { hiss({len: .34, vol: .06, from: 1500, to: 4800, q: .8, attack: .12}); },
    pena() { let at = 0; for (let i = 0; i < 4 + R() * 6; i++) { const len = .07 + R() * .12; hiss({at, len, vol: .02, from: 3600 + R() * 1800, to: 2800, q: 2, attack: .03, pan: .2}); at += len + .04 + R() * .09; } },
    projetor() { for (let i = 0; i < 30; i++) hiss({at: i / 11, len: .028, vol: i % 2 ? .012 : .019, from: 1900, q: 3, attack: .002, pan: .35}); },
    passarinho() { const p = R() * 1.4 - .7; let at = 0; for (let i = 0; i < 3 + R() * 4; i++) { const f = 2300 + R() * 1300; tone(f, {at, len: .09, vol: .018, to: f * (R() > .5 ? 1.35 : .75), pan: p}); at += .1 + R() * .09; } },
    caixinha() { const line = pick([[7, 5, 4, 5], [5, 7, 8, 7, 4], [3, 5, 7, 5]]); line.forEach((n, i) => pluck(NOTES[n] * 2, i * .36, .024)); },
    skate() { const p = R() > .5 ? 1 : -1; hiss({len: 2.1, vol: .055, from: 480, to: 900, q: .9, attack: .8, pan: p * .5}); hiss({at: 2, len: .07, vol: .13, from: 1300, to: 500, q: .8, attack: .002, pan: -p * .4}); hiss({at: 2.45, len: 1.3, vol: .05, from: 850, to: 420, q: .9, attack: .1, pan: -p * .5}); },
    baixo() { [110, 110, 130.81, 98].forEach((f, i) => tone(f, {at: i * .46, len: .5, vol: .055, type: 'triangle', pan: 0})); },
    teclado() { let at = 0; for (let i = 0; i < 6 + R() * 12; i++) { hiss({at, len: .035, vol: .028, from: 1600 + R() * 1400, q: 1.6, attack: .001, pan: -.3}); at += .07 + R() * .13; } },
    telefone() { for (let i = 0; i < 2; i++) for (let k = 0; k < 12; k++) tone(k % 2 ? 1180 : 960, {at: i * 1.4 + k * .045, len: .06, vol: .006, pan: .7}); },
    grilo() { for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) tone(4200, {at: i * .5 + k * .045, len: .035, vol: .009, pan: .6}); },
    sinos() { for (let i = 0; i < 3 + R() * 3; i++) tone(pick(DARK) * 4, {at: R() * 1.3, len: 2.3, vol: .014}); },
    fogo() { for (let i = 0; i < 9; i++) hiss({at: R() * 2, len: .02 + R() * .03, vol: .02 + R() * .025, from: 900 + R() * 2200, q: 1.5, attack: .001}); },
    mistica() { const s = R() * 4 | 0; for (let i = 0; i < 4; i++) pluck(DARK[(s + i) % 8], i * .42, .035); },
    coracao() { for (const at of [0, .27]) tone(62, {at, len: .24, vol: at ? .09 : .13, to: 42, pan: 0}); }
  };
  // Cada lugar: [mar, fundo, sala] e os sons soltos com o intervalo médio em segundos.
  const PLACES = {
    mar: {bed: [.85, .1, 0], play: [['bolha', 6], ['harpa', 13]]},
    movies: {bed: [.2, .25, .05], play: [['projetor', 2.8], ['bolha', 11], ['harpa', 19]]},
    books: {bed: [.24, .2, .04], play: [['papel', 9], ['harpa', 8], ['bolha', 9]]},
    write: {bed: [.22, .2, .05], play: [['pena', 4], ['bolha', 8], ['harpa', 14]]},
    snoopy: {bed: [.16, .06, .05], play: [['passarinho', 4], ['caixinha', 9]]},
    chorao: {bed: [.26, .22, .08], play: [['skate', 7], ['baixo', 9]]},
    office: {bed: [.05, .08, .3], play: [['teclado', 3], ['telefone', 24], ['papel', 13]]},
    cigana: {bed: [.12, .45, .04], play: [['fogo', 2.2], ['grilo', 3.4], ['sinos', 9], ['mistica', 14]]},
    about: {bed: [.3, .12, 0], play: [['coracao', 1.5], ['harpa', 9]]},
    posters: {bed: [.24, .18, .08], play: [['harpa', 13], ['bolha', 9]]},
    calmo: {bed: [.2, .15, 0], play: [['bolha', 12]]}
  };
  function balance() {
    if (!ctx) return; const {bed} = PLACES[scene], dive = scene === 'mar' || depth > 0;
    glide(sea.gain.gain, bed[0] * (dive ? 1 - depth * .55 : 1) * .8); glide(sea.filter.frequency, dive ? 1100 - Math.min(1, depth * 3.4) * 850 : 480);
    glide(deep.gain.gain, (bed[1] + (dive ? depth * .55 : 0)) * .9); glide(room.gain.gain, bed[2] * .55);
  }
  function schedule() {
    timers.forEach(clearTimeout); timers = []; if (!on) return;
    const list = [...PLACES[scene].play];
    if (scene === 'mar' && depth < .08 && !night) list.push(['gaivota', 10]);
    if (depth > .3) list.push(['baleia', 21]);
    list.forEach(([name, every], i) => { const again = first => { timers[i] = setTimeout(() => { if (ctx.state === 'running' && !hushed) S[name](); again(); }, (first ? .15 + R() * .5 : .6 + R() * .8) * every * 1000); }; again(true); });
  }
  // Filme, trailer ou música da Bê sempre têm a vez.
  function hush() {
    if (!ctx) return; const busy = document.hidden || document.body.classList.contains('music-playing') || [...document.querySelectorAll('video,audio')].some(m => !m.paused);
    if (busy !== hushed) { hushed = busy; glide(out.gain, on && !busy ? .85 : 0, busy ? .15 : .9); }
  }
  function paint() { document.querySelectorAll('[data-som]').forEach(b => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Desligar o som do mar' : 'Ligar o som do mar'); b.title = b.getAttribute('aria-label'); const t = b.querySelector('span'); if (t) t.textContent = on ? 'Som ligado' : 'Ligar o som'; }); }
  function start() { if (!ctx) { build(); setInterval(hush, 400); } ctx.resume(); on = true; hushed = false; glide(out.gain, .85, .9); balance(); schedule(); paint(); }
  function stop() { on = false; if (ctx) { glide(out.gain, 0, .15); setTimeout(() => { if (!on) ctx.suspend(); }, 900); } schedule(); paint(); }
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-som]'); if (!b) return; on ? stop() : start(); save(on); if (on) S.harpa(); });
  // Quem já ligou uma vez volta a ouvir no primeiro toque; o navegador não permite antes disso.
  const wake = e => { if (saved() && !on && !e.target.closest?.('[data-som]')) start(); removeEventListener('pointerup', wake); removeEventListener('keyup', wake); };
  addEventListener('pointerup', wake); addEventListener('keyup', wake);
  return {
    pintar: paint, get ligado() { return on; },
    cena(name) { name = PLACES[name] ? name : 'calmo'; if (name === scene) return; scene = name; balance(); schedule(); },
    fundo(value, isNight) { const jump = Math.abs(value - depth) > .02 || isNight !== night; if (!jump) return; const crossed = (depth > .3) !== (value > .3) || (depth < .08) !== (value < .08) || isNight !== night; depth = value; night = isNight; balance(); if (crossed) schedule(); },
    toque(name) { if (on && !hushed && ctx.state === 'running') S[name]?.(); },
    nota(i) { if (on && !hushed && ctx.state === 'running') pluck(NOTES[Math.abs(i) % 9], 0, .06); },
    nivel() { if (!ctx) return null; const d = new Float32Array(2048); meter.getFloatTimeDomainData(d); return {estado: ctx.state, cena: scene, pico: Math.max(...d.map(Math.abs)), rms: Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length)}; }
  };
})();
window.BeSom = BeSom;
})();
