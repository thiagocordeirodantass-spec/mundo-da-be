'use strict';
/* Recursos compartilhados do Mundo da Bê: busca geral, continuar de onde parou,
   clássicos da Wikisource, músicas persistentes, pôsteres, cópia de segurança e uso offline.
   Carregado antes de app.js; os dados do app só são lidos quando cada função é chamada. */
const Extras = (() => {
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
  };
  const plain = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

  /* ---------- Banco local separado: não mexe na versão do banco de filmes ---------- */
  let extrasDb;
  function openDb() {
    extrasDb ||= new Promise((resolve, reject) => {
      const request = indexedDB.open('mundo-da-be', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('tracks', {keyPath: 'id'});
        request.result.createObjectStore('books', {keyPath: 'id'});
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => { extrasDb = null; reject(request.error); };
    });
    return extrasDb;
  }
  async function dbRun(name, mode, action) {
    const database = await openDb();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(name, mode), request = action(tx.objectStore(name));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Não foi possível salvar neste aparelho.'));
    });
  }

  /* ---------- Progresso de leitura ---------- */
  function trackReading(id, page, total) {
    const reading = store.get('be:reading', {});
    reading[id] = {page, total, at: Date.now()};
    store.set('be:reading', reading);
  }
  const readingOf = id => store.get('be:reading', {})[id];
  function progressBar(id) {
    const item = readingOf(id);
    if (!item || item.page < 2) return '';
    const percent = Math.round(item.page / item.total * 100);
    return '<span class="shelf-progress"><progress max="100" value="' + percent + '" aria-label="Progresso de leitura"></progress><small>' +
      (percent >= 100 ? 'Lido' : percent + '% lido') + '</small></span>';
  }
  const allBooks = () => [
    ...BE_FAVORITE_BOOKS.map(book => ({...book, open: () => openFavoriteBook(book.id)})),
    ...BOOKS.map(book => ({...book, open: () => openBook(book.id)})),
    ...INDUSTRY_TAX_BOOKS.map(book => ({...book, author: 'Reforma Tributária', open: () => openBook(book.id)}))
  ];

  function continueItems() {
    if (!user) return [];
    const items = [];
    const seen = new Set();
    for (const movie of [...mermaidMovies(), ...movies]) {
      const saved = state[movie.id];
      if (seen.has(movie.id) || !(saved?.time > 5) || (saved.duration && saved.time > saved.duration - 30)) continue;
      seen.add(movie.id);
      const left = saved.duration ? Math.ceil((saved.duration - saved.time) / 60) : 0;
      items.push({key: 'movie-' + movie.id, label: 'Assistir', title: movie.title, detail: left ? left + ' min restantes' : 'Continuar',
        percent: saved.duration ? saved.time / saved.duration * 100 : 0, at: saved.updatedAt || 0,
        open: () => playMovie(movie.id).catch(error => toast(error.message, true))});
    }
    for (const book of allBooks()) {
      const saved = readingOf(book.id);
      if (!saved || saved.page < 2 || saved.page >= saved.total) continue;
      items.push({key: 'book-' + book.id, label: 'Ler', title: book.title, detail: 'Página ' + saved.page + ' de ' + saved.total,
        percent: saved.page / saved.total * 100, at: saved.at, open: book.open});
    }
    const draft = store.get(writingStorageKey() + ':draft', {});
    if (draft.content?.trim() || draft.title?.trim()) items.push({key: 'draft', label: 'Escrever', title: draft.title?.trim() || 'Seu rascunho',
      detail: draft.content?.trim().slice(0, 42) || 'Folha começada', percent: 0, at: draft.at || 0, open: () => { location.hash = 'write'; }});
    for (const note of getWritings()) if (BeEscrever.chegou(note)) items.push({key: 'carta-' + note.id, label: 'Carta', title: note.title || 'Carta para o futuro', phrase: 'Abrir a carta que você escreveu para hoje', detail: 'Escrita por você', percent: 0, at: Date.now(),
      open: () => { pendingNote = note.id; location.hash = 'write'; }});
    return items.sort((a, b) => b.at - a.at).slice(0, 3);
  }

  /* ---------- Clássicos: sem servidor, o texto vem direto da Wikisource e fica guardado ---------- */
  const WIKI_PAGES = {
    'dom-casmurro': 'Dom Casmurro', 'o-cortico': 'O Cortiço', 'memorias-postumas': 'Memórias Póstumas de Brás Cubas',
    'quincas-borba': 'Quincas Borba', 'o-guarani': 'O Guarani', 'os-lusiadas': 'Os Lusíadas (grafia atualizada)',
    'a-escrava-isaura': 'A escrava Isaura', 'policarpo-quaresma': 'Triste Fim de Policarpo Quaresma'
  };
  function wikiText(html) {
    const page = new DOMParser().parseFromString(html, 'text/html');
    page.querySelectorAll('style,script,.noprint,.ws-noexport,.mw-editsection,.reference,.references,.toc,.pagenum,.wst-dhr,[hidden]').forEach(node => node.remove());
    const walker = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT), texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const node of texts) node.data = node.data.replace(/\s+/g, ' ');
    page.querySelectorAll('br').forEach(node => node.replaceWith('\n'));
    page.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,blockquote,section,tr,dd').forEach(node => { node.prepend('\n\n'); node.append('\n\n'); });
    let text = page.body.textContent.replace(/\u00a0/g, ' ').replace(/ *\n */g, '\n').replace(/ {2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    const first = text.search(/(^|\n)(?:CAP[IÍ]TULO\s+|CANTO\s+)?(?:I|PRIMEIRO)\.?\n/i);
    if (first > 0 && first < text.length / 4) text = text.slice(first).trim();
    // Alguns livros começam com o sumário inteiro; a leitura deve abrir no texto.
    const blocks = text.split('\n\n'), heading = /^(índice|sumário|(capítulo|canto|parte)\b|\S+ parte$)/i;
    let skip = 0;
    while (skip < blocks.length && blocks[skip].length < 120 && heading.test(blocks[skip].trim())) skip++;
    return skip > 4 ? blocks.slice(skip).join('\n\n') : text;
  }
  async function loadPublicBook(id) {
    const saved = await dbRun('books', 'readonly', books => books.get(id)).catch(() => null);
    if (saved) return saved;
    const meta = BOOKS.find(book => book.id === id), title = WIKI_PAGES[id];
    if (!meta || !title) throw new Error('Livro não encontrado.');
    let data;
    try {
      const query = new URLSearchParams({action: 'parse', page: 'Anexo:Imprimir/' + title, prop: 'text', format: 'json', origin: '*'});
      const response = await fetch('https://pt.wikisource.org/w/api.php?' + query, {signal: AbortSignal.timeout(60000), referrerPolicy: 'no-referrer', credentials: 'omit'});
      if (!response.ok) throw new Error();
      data = await response.json();
    } catch { throw new Error('A biblioteca não respondeu. Verifique a conexão e tente novamente.'); }
    const content = wikiText(data?.parse?.text?.['*'] || '');
    if (content.length < 500) throw new Error('O texto completo deste livro não está disponível agora.');
    const book = {id, title: meta.title, author: meta.author, year: meta.year, content, source: 'Wikisource · domínio público'};
    await dbRun('books', 'readwrite', books => books.put(book)).catch(() => {});
    return book;
  }

  /* ---------- Leitor de texto: tema, letra e teclado ---------- */
  function setupReader() {
    const dialog = $('#bookReader'), body = $('#bookReaderText'), tools = $('.reader-tools', dialog);
    const names = {night: 'Noite', sepia: 'Sépia', light: 'Claro'}, order = Object.keys(names);
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'icon-button reader-theme';
    const apply = theme => {
      dialog.dataset.readingTheme = theme; button.textContent = names[theme];
      button.setAttribute('aria-label', 'Cor da página: ' + names[theme] + '. Trocar');
    };
    button.onclick = () => {
      const next = order[(order.indexOf(dialog.dataset.readingTheme) + 1) % order.length];
      store.set('be:reader-theme', next); apply(next);
    };
    const savedTheme = store.get('be:reader-theme', 'night');
    apply(names[savedTheme] ? savedTheme : 'night'); tools.prepend(button);
    const size = Number(store.get('be:reader-size', 0));
    if (size >= 13 && size <= 26) body.style.fontSize = size + 'px';
    for (const id of ['#bookFontDown', '#bookFontUp']) $(id).addEventListener('click', () => setTimeout(() => store.set('be:reader-size', parseFloat(body.style.fontSize))));
    dialog.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'ArrowRight') $('#bookNext').click();
      else if (event.key === 'ArrowLeft') $('#bookPrev').click();
    });
    dialog.addEventListener('close', readingClosed);
  }
  function readingClosed() { if (user && ['home', 'books'].includes(page)) render(); }

  /* ---------- Busca geral ---------- */
  const WORLD_NAMES = [['snoopy', 'Snoopy & Woodstock'], ['chorao', 'Chorão'], ['office', 'The Office'], ['cigana', 'Alma cigana']];
  function searchIndex() {
    const go = hash => () => { location.hash = hash; };
    const list = [];
    for (const [id, title] of pages) if (id !== 'admin' || canSeeAdmin()) list.push({kind: 'Seção', title, open: go(id)});
    for (const [id, title] of WORLD_NAMES) list.push({kind: 'Universo', title, open: go('mundo-' + id)});
    const seen = new Set();
    for (const movie of [...mermaidMovies(), ...movies.filter(item => !item.demo)]) {
      const key = plain(movie.title);
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({kind: movie.type || 'Filme', title: movie.title, detail: movie.year, words: movie.genre + ' ' + movie.description, open: () => openDetails(movie.id)});
    }
    for (const book of allBooks()) list.push({kind: 'Livro', title: book.title, detail: book.author, words: book.summary, open: book.open});
    for (const note of getWritings()) list.push({kind: 'Texto', title: BeEscrever.lacrada(note) ? note.title || 'Carta para o futuro' : BeEscrever.nomeDe(note), detail: BeEscrever.lacrada(note) ? 'Carta lacrada' : (note.content || '').slice(0, 60), words: BeEscrever.lacrada(note) ? '' : note.content,
      open: () => { pendingNote = note.id; if (page === 'write') openPendingNote(); else location.hash = 'write'; }});
    for (const track of music.tracks) list.push({kind: 'Música', title: track.name, open: () => playTrack(track.id)});
    POSTERS.forEach((poster, index) => list.push({kind: 'Pôster', title: poster[0], detail: String(poster[2]), words: poster[1], open: () => openPoster(index)}));
    return list;
  }
  let pendingNote = null;
  function openPendingNote() {
    if (!pendingNote) return;
    const button = $$('[data-open-writing]').find(item => item.dataset.openWriting === pendingNote);
    pendingNote = null; button?.click();
  }
  let palette;
  function openSearch() {
    if (!user || document.querySelector('dialog[open]')) return;
    if (!palette) {
      palette = document.createElement('dialog');
      palette.className = 'be-search'; palette.setAttribute('aria-label', 'Buscar no Mundo da Bê');
      palette.innerHTML = '<div class="be-search-field">' + icon('search') + '<input type="search" role="combobox" aria-expanded="true" aria-controls="beSearchList" aria-autocomplete="list" autocomplete="off" placeholder="Filme, livro, texto, pôster…" aria-label="Buscar no Mundo da Bê"><button type="button" aria-label="Fechar busca">' + icon('close') + '</button></div><ul id="beSearchList" role="listbox" aria-label="Resultados"></ul><p role="status"></p>';
      document.body.append(palette);
      const input = $('input', palette), list = $('ul', palette), status = $('p', palette);
      let index = [], results = [], active = 0;
      const mark = () => $$('li', list).forEach((item, i) => {
        item.setAttribute('aria-selected', String(i === active));
        if (i === active) { input.setAttribute('aria-activedescendant', item.id); item.scrollIntoView({block: 'nearest'}); }
      });
      const choose = item => { palette.close(); item?.open(); };
      palette.refresh = () => {
        const terms = plain(input.value).split(/\s+/).filter(Boolean);
        results = index.map(item => {
          const title = plain(item.title), rest = plain([item.kind, item.detail, item.words].join(' '));
          if (!terms.every(term => title.includes(term) || rest.includes(term))) return null;
          return {item, score: terms.reduce((sum, term) => sum + (title.startsWith(term) ? 3 : title.includes(term) ? 2 : 0), 0)};
        }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, terms.length ? 24 : 13).map(entry => entry.item);
        active = 0;
        list.replaceChildren(...results.map((item, i) => {
          const row = document.createElement('li');
          row.id = 'be-result-' + i; row.setAttribute('role', 'option');
          row.innerHTML = '<small>' + esc(item.kind) + '</small><strong>' + esc(item.title) + '</strong>' + (item.detail ? '<span>' + esc(item.detail) + '</span>' : '');
          row.onclick = () => choose(item);
          return row;
        }));
        status.textContent = results.length ? '' : 'Nada encontrado. Tente outra palavra.';
        input.removeAttribute('aria-activedescendant'); mark();
      };
      input.oninput = palette.refresh;
      input.onkeydown = event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (results.length) { active = (active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; mark(); }
        } else if (event.key === 'Enter') { event.preventDefault(); if (results[active]) choose(results[active]); }
      };
      $('button', palette).onclick = () => palette.close();
      palette.onclick = event => { if (event.target === palette) palette.close(); };
      palette.reset = () => { index = searchIndex(); input.value = ''; palette.refresh(); };
    }
    palette.reset(); palette.showModal(); $('input', palette).focus();
  }

  /* ---------- Pôsteres ---------- */
  const POSTERS = [
    ['A Noiva-Cadáver', 'Corpse Bride', 2005], ['Coraline e o Mundo Secreto', 'Coraline', 2009], ['Shrek 2', 'Shrek 2', 2004],
    ['H2O: Meninas Sereias', 'H2O: Just Add Water', 2006], ['Mamma Mia!', 'Mamma Mia!', 2008], ['De Repente 30', '13 Going on 30', 2004],
    ['Orgulho e Preconceito', 'Pride and Prejudice', 2005], ['Uma Linda Mulher', 'Pretty Woman', 1990], ['Diário de uma Paixão', 'The Notebook', 2004],
    ['Como Perder um Homem em 10 Dias', 'How to Lose a Guy in 10 Days', 2003], ['Modern Family', 'Família Moderna', 2009],
    ['Alice no País das Maravilhas', 'Alice in Wonderland', 2010], ['Como Se Fosse a Primeira Vez', '50 First Dates', 2004],
    ['A Proposta', 'The Proposal', 2009], ['Encantada', 'Enchanted', 2007], ['10 Coisas que Eu Odeio em Você', '10 Things I Hate About You', 1999],
    ['Friends', 'Friends', 1994], ['iCarly', 'iCarly', 2007], ['The Office', 'The Office', 2005], ['Desperate Housewives', 'Desperate Housewives', 2004],
    ['Toy Story', 'Toy Story', 1995], ['Up: Altas Aventuras', 'Up', 2009], ['Jogos Vorazes', 'The Hunger Games', 2012],
    ['Sex and the City', 'Sex and the City', 1998], ['O Pequeno Príncipe', 'The Little Prince', 2015], ['Três Espiãs Demais', 'Totally Spies!', 2001],
    ['Diários de um Vampiro', 'The Vampire Diaries', 2009], ['O Leão, a Feiticeira e o Guarda-Roupa', 'The Lion, the Witch and the Wardrobe Nárnia', 2005],
    ['Looney Tunes', 'Looney Tunes', 1930], ['Hora de Aventura', 'Adventure Time', 2010], ['Scooby-Doo! Mistério S/A', 'Scooby-Doo! Mystery Inc.', 2010],
    ['Tinker Bell', 'Tinker Bell', 2008], ['Titanic', 'Titanic', 1997], ['Cinderela', 'Cinderella', 2015],
    ['O Show de Charlie Brown e Snoopy', 'The Charlie Brown and Snoopy Show', 1983], ['As Branquelas', 'White Chicks', 2004],
    ['A Fantástica Fábrica de Chocolate', 'Charlie and the Chocolate Factory', 2005], ['Antes do Amanhecer', 'Before Sunrise', 1995]
  ];
  const posterFile = index => './assets/posters/poster-' + String(index + 1).padStart(2, '0') + '.jpg';
  function renderPosters() {
    return '<div class="print-gallery"><header><h1>Pôsteres</h1><p>' + POSTERS.length + ' imagens na coleção</p></header><section class="poster-wall" aria-label="Ampliar pôsteres">' +
      POSTERS.map(([title,, year], index) => '<button class="print-mount" type="button" data-poster="' + index + '" aria-label="Ampliar ' + esc(title) + ', ' + year + '"><img src="' + posterFile(index) + '" alt="" decoding="async" loading="' + (index < 8 ? 'eager' : 'lazy') + '"></button>').join('') + '</section></div>';
  }
  let posterDialog, posterIndex = 0;
  function showPoster(index) {
    posterIndex = (index + POSTERS.length) % POSTERS.length;
    const [title,, year] = POSTERS[posterIndex], picture = $('img', posterDialog);
    picture.src = posterFile(posterIndex); picture.alt = 'Pôster de ' + title;
    $('p', posterDialog).innerHTML = '<strong>' + esc(title) + '</strong> ' + year + ' <small>' + (posterIndex + 1) + ' de ' + POSTERS.length + '</small>';
    for (const near of [posterIndex + 1, posterIndex - 1]) new Image().src = posterFile((near + POSTERS.length) % POSTERS.length);
  }
  function openPoster(index) {
    if (!posterDialog) {
      posterDialog = document.createElement('dialog');
      posterDialog.className = 'be-poster'; posterDialog.setAttribute('aria-label', 'Pôster ampliado');
      posterDialog.innerHTML = '<button type="button" data-step="-1" aria-label="Pôster anterior">' + icon('arrow') + '</button><figure><img alt=""></figure><button type="button" data-step="1" aria-label="Próximo pôster">' + icon('arrow') + '</button><p aria-live="polite"></p><button type="button" class="be-poster-close" aria-label="Fechar">' + icon('close') + '</button>';
      document.body.append(posterDialog);
      $$('[data-step]', posterDialog).forEach(button => button.onclick = () => showPoster(posterIndex + Number(button.dataset.step)));
      $('.be-poster-close', posterDialog).onclick = () => posterDialog.close();
      posterDialog.onclick = event => { if (event.target === posterDialog || event.target.tagName === 'FIGURE') posterDialog.close(); };
      posterDialog.onkeydown = event => { if (event.key === 'ArrowRight') showPoster(posterIndex + 1); if (event.key === 'ArrowLeft') showPoster(posterIndex - 1); };
      let startX = 0;
      posterDialog.addEventListener('touchstart', event => { startX = event.changedTouches[0].clientX; }, {passive: true});
      posterDialog.addEventListener('touchend', event => { const moved = event.changedTouches[0].clientX - startX; if (Math.abs(moved) > 55) showPoster(posterIndex + (moved < 0 ? 1 : -1)); }, {passive: true});
    }
    showPoster(Number(index) || 0);
    if (!posterDialog.open) posterDialog.showModal();
  }

  /* ---------- Músicas: ficam guardadas no aparelho e tocam enquanto se navega ---------- */
  const music = {tracks: [], current: null, repeat: false, shuffle: false};
  const audio = new Audio();
  audio.preload = 'metadata';
  let audioUrl, miniPlayer;
  const clock = seconds => Number.isFinite(seconds) ? Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') : '0:00';
  const trackName = file => file.name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').trim() || 'Faixa';
  async function loadTracks() {
    // Só os nomes ficam em memória; o arquivo é lido na hora de tocar.
    const saved = await dbRun('tracks', 'readonly', tracks => tracks.getAll()).catch(() => []);
    music.tracks = saved.sort((a, b) => a.at - b.at).map(({id, name}) => ({id, name}));
    if (page === 'musicas') refreshMusic();
  }
  async function addTracks(files) {
    let added = 0;
    const now = Date.now();
    for (const [index, file] of [...files].entries()) {
      if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|ogg|wav|flac|aac|opus)$/i.test(file.name)) continue;
      const track = {id: uid(), name: trackName(file), at: now + index, file};
      try { await dbRun('tracks', 'readwrite', tracks => tracks.put(track)); }
      catch { toast('Não há espaço neste aparelho para guardar todas as faixas.', true); break; }
      music.tracks.push({id: track.id, name: track.name}); added++;
    }
    if (added) { toast(added === 1 ? 'Faixa guardada.' : added + ' faixas guardadas.'); navigator.storage?.persist?.().catch(() => {}); }
    refreshMusic();
  }
  async function playTrack(id) {
    const track = music.tracks.find(item => item.id === id);
    if (!track) return;
    music.current = id;
    const saved = await dbRun('tracks', 'readonly', tracks => tracks.get(id)).catch(() => null);
    if (music.current !== id) return;
    if (!saved) { toast('Esta faixa não está mais neste aparelho.', true); return; }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(saved.file); audio.src = audioUrl;
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({title: track.name, artist: 'Mundo da Bê', artwork: [{src: './assets/icons/icon-512.png', sizes: '512x512', type: 'image/png'}]});
    refreshMusic();
    audio.play().catch(() => {});
  }
  function stepTrack(step, automatic = false) {
    const count = music.tracks.length, index = music.tracks.findIndex(item => item.id === music.current);
    if (!count) return;
    if (step < 0 && audio.currentTime > 4) { audio.currentTime = 0; return; }
    let next = index + step;
    if (music.shuffle && count > 1) do next = Math.floor(Math.random() * count); while (next === index);
    if (automatic && next >= count && !music.repeat) { refreshMusic(); return; }
    playTrack(music.tracks[(next + count) % count].id);
  }
  function stopMusic() {
    audio.pause(); audio.removeAttribute('src'); audio.load();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = null; music.current = null; refreshMusic();
  }
  async function removeTrack(id) {
    await dbRun('tracks', 'readwrite', tracks => tracks.delete(id));
    music.tracks = music.tracks.filter(item => item.id !== id);
    if (music.current === id) stopMusic(); else refreshMusic();
  }
  const togglePlay = () => { if (!music.current) { if (music.tracks[0]) playTrack(music.tracks[0].id); } else if (audio.paused) audio.play().catch(() => {}); else audio.pause(); };
  function renderMusic() {
    return '<section class="listening-room" aria-labelledby="musicTitle"><div class="record-jacket"><h1 id="musicTitle">Músicas</h1><div class="vinyl-disc" aria-hidden="true"></div></div><div class="record-deck">' +
      '<div id="musicControls" class="music-controls" hidden><strong id="musicNow"></strong><div class="music-seek"><span id="musicTime">0:00</span><input id="musicSeek" type="range" min="0" max="1000" value="0" aria-label="Posição da música"><span id="musicLength">0:00</span></div><div class="music-buttons">' +
      '<button type="button" id="musicShuffle" aria-pressed="false">Aleatório</button><button type="button" id="musicBack" aria-label="Faixa anterior">' + icon('skip') + '</button><button type="button" id="musicToggle" class="music-main"></button><button type="button" id="musicForward" aria-label="Próxima faixa">' + icon('skip') + '</button><button type="button" id="musicRepeat" aria-pressed="false">Repetir</button></div></div>' +
      '<ol id="musicList" class="music-list"></ol><label class="music-add" for="musicFiles">' + icon('plus') + 'Adicionar faixas<input id="musicFiles" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.flac" multiple></label>' +
      '<p>As faixas ficam guardadas só neste aparelho e continuam tocando enquanto você navega.</p></div></section>';
  }
  function bindMusic() {
    if (page !== 'musicas') { refreshMusic(); return; }
    $('#musicFiles').onchange = event => { const files = [...event.target.files]; event.target.value = ''; addTracks(files); };
    $('#musicToggle').onclick = togglePlay; $('#musicBack').onclick = () => stepTrack(-1); $('#musicForward').onclick = () => stepTrack(1);
    $('#musicShuffle').onclick = () => { music.shuffle = !music.shuffle; refreshMusic(); };
    $('#musicRepeat').onclick = () => { music.repeat = !music.repeat; refreshMusic(); };
    $('#musicSeek').oninput = event => { if (audio.duration) audio.currentTime = event.target.value / 1000 * audio.duration; };
    refreshMusic();
  }
  function refreshMusic() {
    const current = music.tracks.find(item => item.id === music.current), playing = Boolean(current) && !audio.paused;
    document.body.classList.toggle('music-playing', playing);
    if (!miniPlayer) {
      miniPlayer = document.createElement('div'); miniPlayer.className = 'mini-player'; miniPlayer.hidden = true;
      miniPlayer.setAttribute('role', 'region'); miniPlayer.setAttribute('aria-label', 'Música tocando');
      miniPlayer.innerHTML = '<button type="button" data-mini="toggle"></button><a href="#musicas"></a><button type="button" data-mini="next" aria-label="Próxima faixa">' + icon('skip') + '</button><button type="button" data-mini="stop" aria-label="Parar música">' + icon('close') + '</button>';
      document.body.append(miniPlayer);
      $('[data-mini="toggle"]', miniPlayer).onclick = togglePlay; $('[data-mini="next"]', miniPlayer).onclick = () => stepTrack(1); $('[data-mini="stop"]', miniPlayer).onclick = stopMusic;
    }
    miniPlayer.hidden = !current || page === 'musicas';
    document.body.classList.toggle('has-mini-player', !miniPlayer.hidden);
    const face = button => { button.innerHTML = icon(playing ? 'pause' : 'play'); button.setAttribute('aria-label', playing ? 'Pausar' : 'Tocar'); };
    face($('[data-mini="toggle"]', miniPlayer));
    if (current) $('a', miniPlayer).textContent = current.name;
    const list = $('#musicList');
    if (!list) return;
    $('#musicControls').hidden = !current;
    if (current) $('#musicNow').textContent = current.name;
    face($('#musicToggle'));
    $('#musicShuffle').setAttribute('aria-pressed', String(music.shuffle)); $('#musicRepeat').setAttribute('aria-pressed', String(music.repeat));
    list.replaceChildren(...music.tracks.map(track => {
      const row = document.createElement('li'), open = document.createElement('button'), remove = document.createElement('button');
      open.type = remove.type = 'button'; open.textContent = track.name; open.onclick = () => track.id === music.current ? togglePlay() : playTrack(track.id);
      if (track.id === music.current) open.setAttribute('aria-current', 'true');
      remove.innerHTML = icon('trash'); remove.setAttribute('aria-label', 'Remover ' + track.name);
      remove.onclick = () => showConfirm('Remover esta faixa?', '“' + track.name + '” sairá da lista deste aparelho. O arquivo original continua onde está.', () => removeTrack(track.id), 'Remover');
      row.append(open, remove); return row;
    }));
    tickMusic();
  }
  function tickMusic() {
    const seek = $('#musicSeek');
    if (!seek) return;
    if (document.activeElement !== seek || !audio.paused) seek.value = audio.duration ? audio.currentTime / audio.duration * 1000 : 0;
    seek.setAttribute('aria-valuetext', clock(audio.currentTime) + ' de ' + clock(audio.duration));
    $('#musicTime').textContent = clock(audio.currentTime); $('#musicLength').textContent = clock(audio.duration);
  }
  audio.ontimeupdate = audio.onloadedmetadata = tickMusic;
  audio.onplay = audio.onpause = () => refreshMusic();
  audio.onended = () => stepTrack(1, true);
  audio.onerror = () => { if (audioUrl) toast('Este navegador não consegue tocar esta faixa.', true); };
  if ('mediaSession' in navigator) for (const [name, action] of [['play', togglePlay], ['pause', togglePlay], ['previoustrack', () => stepTrack(-1)], ['nexttrack', () => stepTrack(1)]]) {
    try { navigator.mediaSession.setActionHandler(name, action); } catch {}
  }

  /* ---------- Cópia de segurança das palavras, marcações e progresso ---------- */
  const BACKUP_KEYS = /^(be:writings:|be:pdf|be:reading$|cineplay\.book\.|cineplay\.highlights\.|state:)/;
  function downloadBackup() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (BACKUP_KEYS.test(key)) data[key] = localStorage.getItem(key); }
    const link = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify({app: 'mundo-da-be', version: 1, data})], {type: 'application/json'}));
    link.href = url; link.download = 'mundo-da-be-' + new Date().toISOString().slice(0, 10) + '.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Cópia preparada. Guarde o arquivo em um lugar seguro.');
  }
  async function restoreBackup(file) {
    let backup;
    try { backup = JSON.parse(await file.text()); } catch {}
    if (backup?.app !== 'mundo-da-be' || !backup.data || typeof backup.data !== 'object') throw new Error('Este arquivo não é uma cópia do Mundo da Bê.');
    let texts = 0;
    // Nada que já existe no aparelho é substituído: textos se somam e o resto só preenche o que falta.
    for (const [key, value] of Object.entries(backup.data)) {
      if (!BACKUP_KEYS.test(key) || typeof value !== 'string') continue;
      if (key.startsWith('be:writings:') && !key.endsWith(':draft')) {
        let incoming; try { incoming = JSON.parse(value); } catch { continue; }
        if (!Array.isArray(incoming)) continue;
        const mine = store.get(key, []), known = new Set(mine.map(note => note.id)), extra = incoming.filter(note => note?.id && !known.has(note.id));
        if (!extra.length) continue;
        if (!store.set(key, [...mine, ...extra].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))))) throw new Error('Não há espaço neste navegador para restaurar tudo.');
        texts += extra.length;
      } else if (localStorage.getItem(key) === null) {
        try { localStorage.setItem(key, value); } catch { throw new Error('Não há espaço neste navegador para restaurar tudo.'); }
      }
    }
    await loadState(); render();
    toast(texts ? texts + (texts === 1 ? ' texto restaurado.' : ' textos restaurados.') : 'Cópia conferida. Seus textos já estavam aqui.');
  }

  /* ---------- Inicialização ---------- */
  function start() {
    setupReader(); loadTracks();
    $$('[data-open-search]').forEach(button => button.onclick = openSearch);
    $('#navProfile').onclick = openProfiles;
    document.addEventListener('keydown', event => {
      const typing = event.target.closest?.('input,textarea,select,[contenteditable]');
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing)) { event.preventDefault(); openSearch(); }
    });
    $('#video').addEventListener('play', () => audio.pause());
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  // Troca de página suave onde o navegador permite; nos demais, a troca é imediata.
  async function transition(update) {
    if (!document.startViewTransition || document.hidden || innerWidth < 760 || matchMedia('(prefers-reduced-motion: reduce)').matches) { update(); return; }
    const change = document.startViewTransition(update);
    change.ready.catch(() => {}); change.finished.catch(() => {});
    // Se o aparelho demorar a desenhar, a tela troca sem a animação.
    const late = setTimeout(() => change.skipTransition(), 900);
    await change.updateCallbackDone.finally(() => clearTimeout(late));
  }
  const posters = () => POSTERS.map((poster, i) => ({src: posterFile(i), title: poster[0]}));
  return {start, posters, transition, trackReading, progressBar, continueItems, loadPublicBook, readingClosed, openPoster, renderPosters, renderMusic, bindMusic, stopMusic, openPendingNote, downloadBackup, restoreBackup, wikiText};
})();
window.beContinue = Extras.continueItems;
window.beTrackReading = Extras.trackReading;
window.beReadingClosed = Extras.readingClosed;
