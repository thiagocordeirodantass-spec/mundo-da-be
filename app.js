'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon = (name) => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const readJSON = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const uid = () => globalThis.crypto?.randomUUID?.() || 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
function safeURL(value, allowFilePath = false) {
  if (!value) return '';
  try {
    const url = new URL(String(value), location.href);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href;
    if (allowFilePath && String(value).startsWith('/api/files/')) return String(value);
  } catch {}
  return '';
}
const demoMovies = [
  {id:'demo-sintel',title:'Sintel',type:'Filme',genre:'Fantasia, Animação',year:'2010',description:'Uma amizade inesperada. Uma jornada inesquecível. Acompanhe uma jovem em busca do pequeno dragão que mudou sua vida.',cover:'https://media.w3.org/2010/05/sintel/poster.png',backdrop:'https://media.w3.org/2010/05/sintel/poster.png',url:'https://media.w3.org/2010/05/sintel/trailer.mp4',demo:true,createdAt:2},
  {id:'demo-bunny',title:'Big Buck Bunny',type:'Filme',genre:'Animação, Comédia',year:'2008',description:'Em um dia de sol na floresta, um coelho de coração enorme descobre que até a paciência tem limites. Uma animação do Blender Institute.',cover:'https://media.w3.org/2010/05/bunny/poster.png',backdrop:'https://media.w3.org/2010/05/bunny/poster.png',url:'https://media.w3.org/2010/05/bunny/trailer.mp4',demo:true,createdAt:1}
];
const curatedMermaidMovies = [
  {id:'be-aquamarine',title:'Aquamarine',type:'Filme',genre:'Sereias, Romance, Comédia',year:'2006',description:'Duas amigas descobrem uma sereia em uma piscina e vivem um verão sobre amizade, coragem e o desejo de encontrar o amor verdadeiro.',cover:'./assets/aquamarine-2006.jpg',backdrop:'./assets/aquamarine-2006.jpg',createdAt:4},
  {id:'be-as-sereias',title:'As Sereias',type:'Filme',genre:'Sereias, Fantasia, Aventura',year:'2003',description:'Um encontro com o mundo das sereias transforma uma aventura no mar em uma história de liberdade, descoberta e magia.',cover:'./assets/as-sereias-2003.jpg',backdrop:'./assets/as-sereias-2003.jpg',createdAt:3},
  {id:'be-de-repente-e-amor',title:'De Repente é Amor',type:'Filme',genre:'Comédia, Drama, Romance',year:'2005',description:'Oliver e Emily se conhecem em um voo e passam anos se reencontrando, enquanto uma amizade improvável começa a se transformar em amor.',cover:'https://media.themoviedb.org/t/p/w300_and_h450_face/tapstDw4Wi0VJwUIBV1CczvK3M4.jpg',backdrop:'https://media.themoviedb.org/t/p/w533_and_h300_face/kRpzc3knsyOzLFOi4C4ZUbLPScu.jpg',url:'https://bbma3vdzn563xmed.public.blob.vercel-storage.com/videos/de-repente-e-amor.mp4',createdAt:5}
];
curatedMermaidMovies.find(item=>item.id==='be-de-repente-e-amor').url='https://media.githubusercontent.com/media/thiagocordeirodantass-spec/mundo-da-be/main/media/de-repente-e-amor.mp4';
let serverMode = false, authRequired = false, db, user, movies = [], profiles = [], profile, state = {};
let page = 'home', genre = '', sort = 'recent', adminTab = 'catalog', tmdbConfigured = false;
let editing = null, sourceMode = 'file', uploading = false, detailsId, activeMovie, mediaURLs = [];
let room = null, roomEvents = null, localRoomChannel = null, applyingUntil = 0, pendingRoomState = null;
let progressSavedAt = 0, progressTimer, syncTimer, tmdbResults = [];
let sourceProvider = 'recent', sourceQuery = '', sourcePage = 1, sourceItems = [], sourceRequest = 0, importingSources = false;
const pages = [['home','Mundo da Bê','heart'],['about','Isso é sobre você','heart'],['movies','Filmes','film'],['posters','Pôsteres','film'],['books','Leitura','book'],['reforma-tributaria','Reforma Tributária','book'],['musicas','Músicas','play'],['write','Escrever','edit'],['admin','Ajustes','settings']];
const isAdmin = () => !serverMode || user?.role === 'admin';
const isLoira = () => [profile?.name,user?.name,user?.username].some(value=>value?.trim().toLocaleLowerCase('pt-BR') === 'loira');
const canSeeAdmin = () => isAdmin() && !isLoira();

async function api(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options, credentials:'same-origin',
    headers:{...(options.body ? {'Content-Type':'application/json'} : {}), ...options.headers},
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({error:'O servidor retornou uma resposta inesperada.'}));
  if (!response.ok) {
    if (response.status === 401 && user) {
      user = null; closePlayer(); $('#app').hidden = true; showAuth(false);
    }
    throw new Error(data.error || 'Não foi possível concluir a operação.');
  }
  return data;
}
function toast(text, failure = false) {
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = icon(failure ? 'info' : 'check');
  const span = document.createElement('span'); span.textContent = text; el.append(span); $('#toasts').append(el);
  setTimeout(() => el.remove(), 4300);
}
function empty(title, text, glyph = 'film', button = '') {
  return '<div class="empty-state">' + icon(glyph) + '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + button + '</div>';
}
function image(url, title, className = '') {
  const safe = safeURL(url, true);
  return safe ? '<img src="' + esc(safe) + '" alt="' + esc(title) + '" loading="lazy"' + (className ? ' class="' + className + '"' : '') + '>' : '';
}
document.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement) event.target.parentElement.classList.add('no-image');
}, true);
function localOperation(mode, operation) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('movies', mode); let result;
    try { const req = operation(tx.objectStore('movies')); req.onsuccess = () => { result = req.result; }; } catch (error) { reject(error); return; }
    tx.oncomplete = () => resolve(result); tx.onerror = () => reject(tx.error || new Error('Não foi possível salvar neste navegador.'));
    tx.onabort = () => reject(tx.error || new Error('Armazenamento cancelado. Verifique o espaço disponível.'));
  });
}
async function openLocal() {
  db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('cineplay', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('movies', {keyPath:'id'});
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  movies = await localOperation('readonly', store => store.getAll());
  if (!readJSON('cineplay:initialized', false)) {
    if (!movies.length) for (const movie of demoMovies) await localOperation('readwrite', store => store.put(movie));
    localStorage.setItem('cineplay:initialized', 'true');
  }
  if (!readJSON('cineplay:mermaid-collection:v1', false)) {
    for (const movie of curatedMermaidMovies) if (!movies.some(item => item.id === movie.id)) await localOperation('readwrite', store => store.put(movie));
    localStorage.setItem('cineplay:mermaid-collection:v1', 'true');
  }
  user = {id:'local',name:'Você',role:'admin'};
}
async function initialize() {
  try {
    if (location.protocol !== 'file:') {
      try {
        const response = await fetch('/api/session', {signal:AbortSignal.timeout(4500),cache:'no-store'});
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const session = await response.json(); serverMode = true; authRequired = session.authRequired !== false; user = session.user; tmdbConfigured = session.tmdbConfigured;
          if (!user) { showAuth(session.setupRequired); return; }
        }
      } catch (error) {
        if (error.name === 'TimeoutError') throw new Error('O servidor demorou para responder. Recarregue a página.');
      }
    }
    if (!serverMode) await openLocal();
    await loadLibrary(); showApp(); await route();
  } catch (error) {
    $('#boot').innerHTML = '<span class="brand"><img class="brand-logo" src="./assets/filmes-da-be-logo.png" alt="">Filmes da <span>Bê</span></span><p>' + esc(error.message) + '</p><button id="retryBoot" class="button primary">Tentar novamente</button>';
    $('#retryBoot').onclick = () => location.reload();
  }
}
async function loadLibrary() {
  if (serverMode) [movies, profiles] = await Promise.all([api('/movies'), api('/profiles')]);
  else {
    movies = await localOperation('readonly', store => store.getAll());
    profiles = readJSON('profiles', ['Meu perfil']).map(name => ({id:name,name}));
  }
  if (!profiles.length) throw new Error('Nenhum perfil disponível nesta conta.');
  const saved = localStorage.getItem('cineplay:profile:' + user.id) || (!serverMode && localStorage.getItem('profile'));
  profile = profiles.find(item => item.id === saved) || profiles[0];
  await loadState();
}
async function loadState() {
  state = serverMode ? await api('/profiles/' + encodeURIComponent(profile.id) + '/state') : readJSON('state:' + profile.name, {});
}
async function saveState(id, values, quiet = false) {
  const previous = state[id]; state[id] = {...previous,...values,updatedAt:Date.now()};
  if (!serverMode) { localStorage.setItem('state:' + profile.name, JSON.stringify(state)); return; }
  try { await api('/profiles/' + encodeURIComponent(profile.id) + '/state/' + encodeURIComponent(id), {method:'PUT',body:values}); }
  catch (error) { if (!quiet) { state[id] = previous; toast(error.message,true); render(); } }
}
function showAuth(setup) {
  $('#boot').hidden = true; $('#auth').hidden = false;
  $('#auth').innerHTML = '<div class="auth-art"><a class="brand" href="#"><span class="brand-mark">C</span>Cine<span>Play</span></a><div class="auth-copy"><span class="eyebrow">SEU CINEMA PARTICULAR</span><h1>O melhor lugar<br>para dar <span>play.</span></h1><p>Suas histórias favoritas, a companhia de quem importa e uma sessão que é só de vocês.</p></div><span class="auth-foot">CINEPLAY · BOAS HISTÓRIAS COMEÇAM AQUI.</span></div><div class="auth-form-wrap"><form class="auth-form" id="authForm"><span class="eyebrow">' + (setup ? 'BEM-VINDO AO CINEPLAY' : 'QUE BOM TER VOCÊ AQUI') + '</span><h2>' + (setup ? 'Monte seu cinema.' : 'A sessão vai começar.') + '</h2><p>' + (setup ? 'Crie sua conta de administrador para começar.' : 'Entre para encontrar suas histórias favoritas.') + '</p>' + (setup ? '<label>Seu nome<input name="name" required autocomplete="name" maxlength="80" placeholder="Como podemos chamar você?"></label>' : '') + '<label>Usuário<input name="username" required autocomplete="username" minlength="3" maxlength="40" pattern="[a-zA-Z0-9_.\\-]+" placeholder="seu.usuario"></label><label>Senha<input name="password" type="password" required autocomplete="' + (setup ? 'new-password' : 'current-password') + '" minlength="' + (setup ? '10' : '1') + '" placeholder="' + (setup ? 'Pelo menos 10 caracteres' : 'Sua senha') + '"></label><p class="form-error" id="authError" role="alert"></p><button class="button primary" id="authSubmit">' + (setup ? 'Criar meu cinema' : 'Entrar no CinePlay') + icon('arrow') + '</button><p class="local-access">' + (setup ? 'Depois, convide sua companhia pela Administração.' : 'Acesso privado. Contas são criadas pelo administrador.') + '</p></form></div>';
  $('#authForm').onsubmit = async event => {
    event.preventDefault(); $('#authSubmit').disabled = true; $('#authError').textContent = '';
    try {
      const data = Object.fromEntries(new FormData(event.target)); const response = await api(setup ? '/setup' : '/login', {method:'POST',body:data}); user = response.user;
      const session = await api('/session'); tmdbConfigured = session.tmdbConfigured;
      await loadLibrary(); $('#auth').hidden = true; showApp(); await route();
    } catch (error) { $('#authError').textContent = error.message; }
    finally { if ($('#authSubmit')) $('#authSubmit').disabled = false; }
  };
}
function showApp() {
  $('#boot').hidden = true; $('#auth').hidden = true; $('#app').hidden = false;
  const letter = profile.name.slice(0,1).toUpperCase();
  $('#profileName').textContent = profile.name; $('#sidebarAvatar').textContent = letter; $('#topProfile').textContent = letter;
  $('#modeLabel').textContent = serverMode ? 'Mundo particular' : 'Neste navegador';
  $('#footerMode').textContent = serverMode ? 'Um mundo feito para a Bê.' : 'Modo local · palavras e memórias neste navegador';
  $('#logout').hidden = !serverMode || !authRequired; $('#topAdd').hidden = !canSeeAdmin();
  $('#nav').innerHTML = pages.filter(([id]) => id !== 'admin' || canSeeAdmin()).map(([id,label,glyph]) => '<a href="#' + id + '" data-page="' + id + '"' + (id === 'admin' ? ' class="admin-link"' : '') + '>' + icon(glyph) + '<span>' + label + '</span></a>').join('');
  const mobile = [['home','Mundo','heart'],['about','Você','heart'],['movies','Filmes','film'],['posters','Pôsteres','film'],['books','Leitura','book'],['reforma-tributaria','Reforma Tributária','book'],['musicas','Músicas','play'],['write','Escrever','edit'],...(canSeeAdmin() ? [['admin','Ajustes','settings']] : [])];
  $('#mobileNav').innerHTML = mobile.map(([id,label,glyph]) => '<a href="#' + id + '" data-page="' + id + '">' + icon(glyph) + label + '</a>').join('');
  showDailyLoveMessage();
}
const DAILY_LOVE_MESSAGES = [
  {title:'Loira, você deixa tudo mais bonito.',text:'Talvez hoje seja um dia comum para o mundo. Para mim, é mais um dia em que existe você — e isso já muda completamente a cor das coisas.'},
  {title:'Bê, eu escolheria você outra vez.',text:'Se todos os caminhos fossem apagados e a vida começasse novamente, meu coração ainda saberia reconhecer o caminho que leva até você.'},
  {title:'Você é mais forte do que imagina.',text:'Nos dias em que o cansaço tentar esconder sua força, lembre-se: eu vejo a mulher guerreira que existe em você e tenho um orgulho enorme dela.'},
  {title:'Meu lugar favorito é ao seu lado.',text:'Não importa o cenário, a hora ou o tamanho do dia. Quando estou com você, alguma coisa dentro de mim finalmente entende que chegou em casa.'},
  {title:'Obrigado por ter voltado.',text:'Nosso reencontro fez deste o melhor ano da minha vida. Você trouxe cor, sentido e uma esperança que eu já nem sabia como procurar.'},
  {title:'Seu sorriso ainda é meu acontecimento favorito.',text:'Entre tantas coisas grandes no mundo, são os seus pequenos jeitos que ficam comigo: seu sorriso, seu olhar e a forma única como você existe.'},
  {title:'Você não precisa enfrentar tudo sozinha.',text:'Quando o mundo pesar, divida um pouco comigo. Quero ser abrigo, companhia e a mão que continua segurando a sua nos dias difíceis.'},
  {title:'Há seis, quase sete anos — e ainda é você.',text:'O tempo passou, muita coisa mudou, mas existe uma verdade que permaneceu inteira: meu coração nunca desaprendeu a amar você.'},
  {title:'A sua delicadeza também é força.',text:'Ser sensível nunca tornou você menor. É justamente esse coração bonito, que sente tanto e ainda continua, que faz de você uma mulher extraordinária.'},
  {title:'Você colocou cor no meu mundo.',text:'Antes de você voltar, algumas partes de mim tinham esquecido como era brilhar. Então você chegou e tudo começou a acender outra vez.'},
  {title:'Meu coração pertence a você.',text:'Não como uma promessa feita apenas em dias fáceis, mas como uma escolha diária: cuidar, permanecer e continuar construindo nossa história.'},
  {title:'Hoje, lembre-se de escolher você também.',text:'Seus sonhos merecem espaço. Sua voz merece ser ouvida. A vida que você deseja merece a coragem do seu primeiro passo.'},
  {title:'Eu amo todas as suas versões.',text:'A Bê arrumada, distraída, rindo, cansada, corajosa ou com medo. Não amo uma fotografia perfeita; amo a mulher inteira que existe em você.'},
  {title:'Ainda temos tanta coisa bonita para viver.',text:'Nosso reencontro não foi o fim da espera. Foi o começo de todos os capítulos que agora podemos escrever lado a lado.'}
];
function showDailyLoveMessage(){
  if(profile.name.trim().toLocaleLowerCase('pt-BR')!=='loira')return;
  const now=new Date(),dateKey=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  const storageKey='cineplay:daily-love:'+(user?.id||'local')+':'+profile.id;
  if(localStorage.getItem(storageKey)===dateKey)return;
  const dayNumber=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000),message=DAILY_LOVE_MESSAGES[dayNumber%DAILY_LOVE_MESSAGES.length];
  $('#loveTitle').textContent=message.title;$('#loveMessage').textContent=message.text;localStorage.setItem(storageKey,dateKey);
  setTimeout(()=>{if(!$('#loveDialog').open)$('#loveDialog').showModal()},350);
}
const findMovie = id => { const movie=movies.find(item=>item.id===id),curated=curatedMermaidMovies.find(item=>item.id===id); return curated?{...movie,...curated}:movie; };
function movieGenres(movie) { return (movie.genre || '').split(/[,·/]/).map(item => item.trim()).filter(Boolean); }
function movieMeta(movie) {
  return '<span>' + esc(movie.year || 'Sua coleção') + '</span><span>' + esc(movie.type) + '</span>' + (movie.episode || movie.episodeNumber ? '<span>' + esc(movie.episode || ('T' + (movie.season || 1) + ' · E' + movie.episodeNumber)) + '</span>' : '') + (movie.demo ? '<span class="tag">TRAILER DEMO</span>' : '');
}
function movieCard(movie, resume = false) {
  const saved = state[movie.id] || {}; const percent = saved.duration > 0 ? Math.max(0,Math.min(100,saved.time / saved.duration * 100)) : 0;
  const remaining = saved.duration > saved.time ? Math.ceil((saved.duration - saved.time) / 60) : 0;
  return '<article class="movie-card"><button class="card-art" data-detail="' + esc(movie.id) + '" aria-label="Detalhes de ' + esc(movie.title) + '">' + image(movie.cover || movie.backdrop, movie.title) + '<span class="card-label">' + (movie.demo ? 'TRAILER · BLENDER' : movie.type === 'Série' ? 'SÉRIE' : movie.fileId || movie.file?.size ? 'SUA COLEÇÃO' : 'FILME') + '</span><span class="card-play">' + icon('play') + '</span>' + (resume && percent ? '<span class="card-progress"><progress value="' + percent + '" max="100" aria-label="Progresso de reprodução"></progress></span>' : '') + '</button><div class="card-bottom"><div class="card-info"><h3>' + esc(movie.title) + '</h3><p>' + esc(movie.year || movie.type) + ' &nbsp;·&nbsp; ' + esc(movieGenres(movie)[0] || 'Sua coleção') + (resume && remaining ? ' &nbsp;·&nbsp; ' + remaining + ' min restantes' : '') + '</p></div><button class="card-favorite ' + (saved.fav ? 'selected' : '') + '" data-fav="' + esc(movie.id) + '" aria-label="' + (saved.fav ? 'Remover da lista' : 'Adicionar à lista') + '">' + icon('heart') + '</button></div></article>';
}
function section(title, list, link, resume = false) {
  return '<section><div class="section-heading"><h2>' + esc(title) + '<span class="count">' + list.length + '</span></h2>' + (link ? '<a href="#' + link + '">Ver tudo' + icon('arrow') + '</a>' : '') + '</div><div class="movie-grid">' + list.map(movie => movieCard(movie,resume)).join('') + '</div></section>';
}
function renderHome() {
  const featured = movies.find(movie => !movie.demo) || findMovie('demo-sintel') || movies[0];
  const hour = new Date().getHours(); const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  let result = '<div class="greeting"><div><h1>' + greeting + ', ' + esc(profile.name === 'Meu perfil' ? (user.name || 'você') : profile.name) + '.</h1><p>Desacelere. Sua próxima história está aqui.</p></div><span class="date">' + esc(new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})) + '</span></div>';
  if (featured) result += '<section class="hero">' + image(featured.backdrop || featured.cover, '', 'hero-image') + '<div class="hero-copy"><span class="eyebrow">' + icon('play') + (featured.demo ? 'UM GOSTINHO DO SEU CINEMA' : 'DESTAQUE DA SUA COLEÇÃO') + '</span><h2>' + esc(featured.title) + '</h2><div class="metadata">' + movieMeta(featured) + '</div><p class="description">' + esc(featured.description || 'Uma nova história para descobrir. Prepare a pipoca e aproveite sua sessão.') + '</p><div class="button-row"><button class="button primary" data-play="' + esc(featured.id) + '">' + icon('play') + (state[featured.id]?.time > 5 ? 'Continuar assistindo' : 'Assistir agora') + '</button><button class="button secondary" data-detail="' + esc(featured.id) + '">' + icon('info') + 'Mais informações</button></div></div><div class="hero-index"><span class="selected"></span> EM DESTAQUE</div></section>';
  else result += empty('Sua coleção começa com um play.','Adicione seu primeiro filme ou série para montar seu cinema particular.','film', isAdmin() ? '<button class="button primary" data-add>' + icon('plus') + 'Adicionar primeiro título</button>' : '');
  const resumable = movies.filter(movie => state[movie.id]?.time > 3 && (!state[movie.id]?.duration || state[movie.id].time < state[movie.id].duration - 5)).sort((a,b) => (state[b.id].updatedAt || 0) - (state[a.id].updatedAt || 0));
  if (resumable.length) result += section('Seu próximo play',resumable.slice(0,4),'history',true);
  if (movies.length) result += section('Encontre sua próxima história',movies.slice(0,6),'movies');
  result += '<section class="together-banner"><div class="banner-icon">' + icon('users') + '</div><div><h3>Uma sessão a dois, de qualquer lugar.</h3><p>Compartilhe o play. Divida cada reação.</p></div><a href="#together" class="button secondary">Conhecer as salas' + icon('arrow') + '</a></section>';
  const favoriteMovies = movies.filter(movie => state[movie.id]?.fav);
  if (favoriteMovies.length) result += section('Guardados para um bom momento',favoriteMovies.slice(0,4),'list');
  return result;
}
function catalogMovies() {
  let result = [...movies]; const search = $('#search').value.trim().toLocaleLowerCase('pt-BR');
  if (!search) {
    if (page === 'movies') result = result.filter(movie => movie.type === 'Filme');
    if (page === 'series') result = result.filter(movie => movie.type === 'Série');
    if (page === 'list') result = result.filter(movie => state[movie.id]?.fav);
    if (page === 'history') result = result.filter(movie => state[movie.id]?.time > 0);
  }
  if (search) result = result.filter(movie => [movie.title,movie.genre,movie.description].join(' ').toLocaleLowerCase('pt-BR').includes(search));
  if (genre) result = result.filter(movie => movieGenres(movie).includes(genre));
  if (sort === 'alpha') result.sort((a,b) => a.title.localeCompare(b.title,'pt-BR'));
  else if (sort === 'year') result.sort((a,b) => Number(b.year || 0)-Number(a.year || 0));
  else if (page === 'history') result.sort((a,b) => (state[b.id]?.updatedAt || 0)-(state[a.id]?.updatedAt || 0));
  else result.sort((a,b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return result;
}
function renderCatalog() {
  const search = $('#search').value.trim();
  const headings = {movies:['Filmes','Histórias que merecem a tela inteira.'],series:['Séries','Um episódio a mais. Só mais um.'],list:['Minha lista','Guardados por você, para a hora certa.'],history:['Seu histórico','Cada play faz parte da sua história.']};
  const [title, subtitle] = search ? ['Resultados da busca','Buscando por “' + search + '”'] : headings[page] || ['Catálogo','Encontre sua próxima sessão.'];
  const genres = [...new Set(movies.flatMap(movieGenres))].sort();
  const list = catalogMovies();
  return '<div class="page-heading"><div><span class="eyebrow">SEU UNIVERSO DE HISTÓRIAS</span><h1>' + esc(title) + '</h1><p>' + esc(subtitle) + '</p></div>' + (isAdmin() ? '<button class="button secondary" data-add>' + icon('plus') + 'Adicionar título</button>' : '') + '</div><div class="filters"><button class="chip ' + (!genre ? 'active' : '') + '" data-genre="">Todos</button>' + genres.map(item => '<button class="chip ' + (genre === item ? 'active' : '') + '" data-genre="' + esc(item) + '">' + esc(item) + '</button>').join('') + '<select class="sort-filter" id="sortFilter" aria-label="Ordenar catálogo"><option value="recent">Mais recentes</option><option value="alpha">De A a Z</option><option value="year">Ano de lançamento</option></select></div><div class="movie-grid">' + (list.length ? list.map(movie => movieCard(movie,page === 'history')).join('') : empty(page === 'list' ? 'Sua lista está esperando por você.' : 'Ainda sem títulos por aqui.',page === 'list' ? 'Toque no coração de um título para guardar para depois.' : 'Adicione títulos ou experimente outra busca.',page === 'list' ? 'heart' : 'film')) + '</div>';
}
const BE_FAVORITE_BOOKS = [
  {id:'correio-feminino',theme:'wisdom',sigil:'✦',title:'Correio feminino',author:'Clarice Lispector',note:'Crônicas e colunas de jornal.',dedication:'Edição em PDF com 102 páginas.',pdf:'./assets/books/correio-feminino.pdf'},
  {id:'a-eternidade-numa-hora',theme:'wisdom',sigil:'✦',title:'A eternidade numa hora',author:'Rubem Alves',note:'2ª edição · Editora Planeta do Brasil, 2025',dedication:'Trecho de divulgação com 17 páginas. O PDF não contém o livro completo.',pdf:'./assets/books/a-eternidade-numa-hora-amostra.pdf'},
  {id:'pequeno-principe',theme:'prince',sigil:'✦',title:'O Pequeno Príncipe',author:'Antoine de Saint-Exupéry',note:'Ela enxerga com o coração.',dedication:'Para a Bê que ainda consegue encontrar estrelas onde o mundo só vê distância.',cover:'./assets/book-covers/o-pequeno-principe.png',pdf:'./assets/books/o-pequeno-principe.pdf'},
  {id:'mulheres-lobos',theme:'wolves',sigil:'☾',title:'Mulheres que Correm com os Lobos',author:'Clarissa Pinkola Estés',note:'Instinto, liberdade e força feminina.',dedication:'Para a mulher forte, intuitiva e indomável que eu admiro em cada recomeço.',cover:'./assets/book-covers/mulheres-lobos.jpg',pdf:'./assets/books/mulheres-que-correm-com-os-lobos.pdf'},
  {id:'se-nao-eu',theme:'chorao',sigil:'♬',title:'Se não eu, quem vai fazer você feliz?',author:'Graziela Gonçalves',note:'Amor, memória e a história vivida com Chorão.',dedication:'Para lembrar que algumas histórias atravessam o tempo porque nasceram para permanecer.',cover:'./assets/book-covers/se-nao-eu.png',pdf:'./assets/books/se-nao-eu-quem-vai-fazer-voce-feliz.pdf'},
  {id:'minutos-sabedoria',theme:'wisdom',sigil:'☀',title:'Minutos de Sabedoria',author:'C. Torres Pastorino',note:'Pequenas pausas para respirar e recomeçar.',dedication:'Para os dias em que você precisar respirar fundo e lembrar da luz que carrega.',cover:'./assets/book-covers/minutos-sabedoria.png',pdf:'./assets/books/minutos-de-sabedoria.pdf'},
  {id:'o-alquimista',theme:'alchemist',sigil:'☼',title:'O Alquimista',author:'Paulo Coelho',note:'Sonhos, coragem e a linguagem do coração.',dedication:'Para a Bê que segue o próprio caminho e transforma cada recomeço em uma nova possibilidade.',cover:'./assets/book-covers/o-alquimista.png',pdf:'./assets/books/o-alquimista-paulo-coelho.pdf'}
];
function favoriteBookCard(book){
  const art='<span class="personal-cover-art"><i>'+book.sigil+'</i><b>'+esc(book.title)+'</b><small>'+esc(book.author)+'</small></span>';
  const cover=book.cover?'<img src="'+esc(book.cover)+'" alt="Capa de '+esc(book.title)+'" loading="lazy">':'';
  return '<article class="be-favorite-book book-theme-'+esc(book.theme)+'" data-book-title="'+esc((book.title+' '+book.author).toLocaleLowerCase('pt-BR'))+'"><button class="be-favorite-cover" data-read-favorite="'+esc(book.id)+'" aria-label="Abrir '+esc(book.title)+'"><span class="favorite-page-edge" aria-hidden="true"></span>'+art+cover+'<span class="personal-bookplate">LIVRO DA BÊ ♡</span><em>ABRIR LIVRO</em></button><div class="book-letter"><span>ESCOLHIDO PARA ELA</span><h3>'+esc(book.title)+'</h3><p>'+esc(book.author)+'</p><blockquote>'+esc(book.dedication)+'</blockquote><small>'+esc(book.note)+'</small><button data-read-favorite="'+esc(book.id)+'">Abrir livro '+icon('arrow')+'</button></div></article>';
}
function renderBooks() {
  const recent=BOOKS.map(book=>({...book,page:Number(localStorage.getItem('cineplay.book.'+book.id))||0})).sort((a,b)=>b.page-a.page)[0];
  return '<div class="reading-sanctuary reading-cover-wall"><section class="reading-hero"><div><span>A BIBLIOTECA PARTICULAR DA BÊ</span><h1>Escolha uma capa.<br>Entre na história.</h1><p>Todos os livros abrem aqui dentro, guardam a página e esperam exatamente de onde você parou.</p><label class="reading-search">'+icon('search')+'<input id="bookSearch" type="search" placeholder="Buscar livro ou autor…" autocomplete="off"></label></div><aside><b>'+(BE_FAVORITE_BOOKS.length+BOOKS.length)+'</b><span>livros para<br>abrir e guardar</span></aside></section>'+(recent&&recent.page?'<section class="continue-reading"><div><span>SEU MARCADOR ESTÁ AQUI</span><h2>'+esc(recent.title)+'</h2><p>'+esc(recent.author)+' · página '+(recent.page+1)+'</p></div><button class="button primary" data-read-book="'+esc(recent.id)+'">Continuar leitura '+icon('arrow')+'</button></section>':'')+'<section class="personal-shelf"><header><div><span>OS LIVROS DELA</span><h2>Histórias escolhidas para a Bê</h2></div><p>Clique na capa para abrir.</p></header><div class="be-favorites-grid">'+BE_FAVORITE_BOOKS.map(favoriteBookCard).join('')+'</div></section><section class="classic-library"><header><div><span>MAIS HISTÓRIAS NA ESTANTE</span><h2 id="bookHeading">Capas para escolher sem pressa</h2><p id="bookSummary">'+BOOKS.length+' obras · sua página fica salva neste dispositivo</p></div><div class="reader-feature-list"><b>✦ Marcar</b><b>♡ Continuar</b><b>Aa Ajustar</b></div></header><div id="bookResults" class="book-shelf">'+BOOKS.map(bookCard).join('')+'</div></section></div>';
}
function renderIndustryTax() {
  const volumes = INDUSTRY_TAX_BOOKS.map(book => `<article class="tax-volume">
      <h2>${esc(book.title)}</h2>
      <p>${esc(book.summary)}</p>
      <button class="button primary small" data-read-book="${esc(book.id)}"
        aria-label="Abrir volume: ${esc(book.title)}">
        Abrir volume ${icon('arrow')}
      </button>
    </article>`).join('');
  return `<section class="tax-module" aria-labelledby="taxHeading">
    <div class="page-heading"><div>
      <h1 id="taxHeading">Reforma Tributária na indústria</h1>
      <p>${INDUSTRY_TAX_BOOKS.length} volumes para entender as mudanças, calcular seus efeitos e preparar a operação industrial.</p>
    </div></div>
    <div class="tax-volumes">${volumes}</div>
    <p class="hint">Material didático original. Os exemplos usam valores hipotéticos; valide o enquadramento e as regras vigentes para cada operação.</p>
  </section>`;
}
function renderAbout(){
  const photos=Array.from({length:12},(_,i)=>'./assets/about-be/be-'+String(i+1).padStart(2,'0')+'.jpg');
  const portrait=()=>'';
  return '<div class="about-be"><section class="about-hero"><img src="'+photos[7]+'" alt="Bê"><div><span>ISSO É SOBRE VOCÊ</span><h1>Você colocou<br>cor no meu mundo.</h1><p>Talvez você nem perceba a força que carrega. Mas eu vejo. Vejo uma mulher guerreira, incrível, dona de uma luz que transforma tudo ao redor.</p><small>Uma carta em imagens · para a minha Loira</small></div></section><section class="about-letter"><span>DE MIM, PARA VOCÊ</span><h2>Eu amo você há seis, quase sete anos.</h2><p>E depois de tanto tempo, este foi o ano em que a vida fez os nossos caminhos se encontrarem de novo. O nosso reencontro fez deste o melhor ano da minha vida. Não porque tudo ficou perfeito, mas porque eu pude estar ao seu lado outra vez.</p><p>Você trouxe cor para um mundo que já não sabia como brilhar. Deu sentido aos meus dias, calma aos meus medos e um lugar para o meu coração. Hoje eu sei, com toda certeza: <strong>meu coração ama você e pertence a você.</strong></p></section><section class="about-story"><article class="story-chapter first"><div class="story-words"><span>CAPÍTULO I · O JEITO DELA</span><h2>Linda até quando<br>não está tentando.</h2><p>Eu amo os seus cachos, o seu olhar e esse sorriso que aparece devagar. Mas o que me prende de verdade é o jeito como você consegue ser inteira em cada versão: arrumada, distraída, cansada, rindo ou simplesmente sendo você.</p><i>“Não são poses. São os pequenos jeitos de você existir que eu quero guardar.”</i></div><div class="story-pictures">'+portrait(0,'O olhar que sempre me faz ficar.','wide')+portrait(3,'Meu lugar favorito é onde esse sorriso está.','polaroid')+portrait(1,'Até de pertinho, um universo inteiro.','detail')+'</div></article><article class="story-chapter second"><div class="story-pictures">'+portrait(4,'A sua doçura nunca diminuiu a sua força.','tall')+portrait(5,'As versões mais simples também são as mais bonitas.','wide')+portrait(6,'Pequenas coisas que fazem o dia valer a pena.','polaroid')+'</div><div class="story-words"><span>CAPÍTULO II · A MULHER QUE EU VEJO</span><h2>Doce nunca<br>significou fraca.</h2><p>Eu vejo a mulher que continua mesmo quando está cansada. A mulher que sente, enfrenta, cuida e recomeça. Sua delicadeza não esconde sua força — ela é uma das formas mais bonitas dessa força aparecer.</p><i>“Você é uma guerreira, mesmo nos dias em que só consegue dar um passo.”</i></div></article><article class="story-chapter third"><div class="story-words"><span>CAPÍTULO III · A COR</span><h2>Foi você que fez<br>o mundo acender.</h2><p>Este ano deixou de ser apenas mais um quando você voltou. As conversas ganharam sentido, os dias ganharam vontade e o futuro parou de parecer vazio. Você não entrou apenas na minha vida: você acendeu a luz.</p><i>“Depois do nosso reencontro, tudo passou a ter cor outra vez.”</i></div><div class="story-pictures collage">'+portrait(7,'A mulher que eu tenho orgulho de amar.','hero')+portrait(8,'Coragem em cada versão.','tilted')+portrait(9,'Meu coração reconheceu você de novo.','small')+portrait(10,'Há seis, quase sete anos — e ainda é você.','small')+portrait(11,'A cor mais bonita da minha vida.','final')+portrait(2,'Até os dias comuns viraram memória.','small')+'</div></article></section><section class="about-strength"><span>PARA QUANDO VOCÊ ESQUECER</span><h2>Você é uma guerreira.</h2><div><p>Você enfrentou dias que pareciam grandes demais e, ainda assim, continuou. Talvez cansada. Talvez com medo. Mas continuou.</p><p>Não deixe nenhum momento difícil convencer você de que é menor do que realmente é. Eu conheço sua força. Eu admiro a mulher que você se tornou e todas as versões que ainda vai descobrir.</p><blockquote>“Quando você não conseguir enxergar a própria luz, eu estarei aqui para lembrar onde ela mora.”</blockquote></div></section><section class="about-thanks"><span>MEU AGRADECIMENTO</span><h2>Obrigado por ter voltado<br>para a minha vida.</h2><p>Obrigado por cada conversa, cada sorriso e por todas as pequenas coisas que fizeram este ano ser o melhor da minha vida. Obrigado por trazer sentido, cor e esperança. Obrigado por me deixar estar ao seu lado.</p><strong>Eu amo você. Hoje, depois de todos esses anos, e em tudo que ainda vamos viver. ♡</strong></section></div>';
}
let pdfReaderLoad;
async function openFavoriteBook(id){
  const book=BE_FAVORITE_BOOKS.find(item=>item.id===id&&item.pdf);if(!book){toast('Este livro ainda não possui um PDF.',true);return;}
  if(window.openBePdfReader){window.openBePdfReader(book);return;}
  if (pdfReaderLoad) return;
  toast('Preparando o leitor…');
  const script = document.createElement('script');
  script.src = './pdf-reader.bundle.js?v=20261211-leitura-mobile';
  pdfReaderLoad = new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  try {
    await pdfReaderLoad;
    window.openBePdfReader(book);
  } catch {
    script.remove();
    toast('Não foi possível carregar o leitor. Tente novamente.',true);
  } finally {
    pdfReaderLoad = null;
  }
}
function renderMusic() {
  return `<section class="music-page" aria-labelledby="musicTitle">
    <div class="page-heading"><div><h1 id="musicTitle">Músicas</h1></div></div>
    <div class="setting-panel music-player">
      <label for="musicFiles">Escolher arquivos de áudio</label>
      <input id="musicFiles" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.flac" multiple>
      <p class="hint">As faixas tocam neste dispositivo, sem envio para o site.</p>
      <div id="musicQueue" hidden>
        <label for="musicTrack">Faixa</label>
        <select id="musicTrack"></select>
        <audio id="musicAudio" controls preload="metadata" aria-label="Reprodutor de músicas"></audio>
      </div>
      <p id="musicMessage" role="status"></p>
    </div>
  </section>`;
}

let releaseMusic = () => {};
function bindMusic() {
  const input = $('#musicFiles');
  if (!input) return;
  const audio = $('#musicAudio'), select = $('#musicTrack'), message = $('#musicMessage');
  let tracks = [], source;
  releaseMusic = () => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (source) URL.revokeObjectURL(source);
    source = null;
  };
  function loadTrack(play = false) {
    releaseMusic();
    const track = tracks[select.selectedIndex];
    if (!track) return;
    message.textContent = '';
    source = URL.createObjectURL(track);
    audio.src = source;
    if (play) audio.play().catch(() => {});
  }
  input.onchange = () => {
    if (!input.files.length) return;
    tracks = Array.from(input.files);
    select.replaceChildren(...tracks.map(track => new Option(track.name)));
    $('#musicQueue').hidden = false;
    loadTrack();
  };
  select.onchange = () => loadTrack(!audio.paused);
  audio.onended = () => {
    if (select.selectedIndex + 1 >= tracks.length) return;
    select.selectedIndex++;
    loadTrack(true);
  };
  audio.onerror = () => {
    if (source) message.textContent = 'Não foi possível tocar esta faixa neste navegador.';
  };
}

function renderWorld(){
  return '<div id="beWorldRoot"></div>';
}
function mermaidMovies(){
  const key=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim();
  return curatedMermaidMovies.map(curated=>{const wanted=key(curated.title),candidates=movies.filter(movie=>{const current=key(movie.title);return current===wanted||current.includes(wanted)||wanted.includes(current)}),match=candidates.find(movieHasMedia)||candidates[0];return match?{...curated,...match,title:curated.title,year:curated.year,genre:curated.genre,description:curated.description,cover:curated.cover,backdrop:curated.backdrop}:curated});
}
const movieHasMedia=movie=>Boolean(movie&&(movie.fileId||movie.file?.size||safeURL(movie.url,true)));
function renderMermaidFilms(){
  const list=mermaidMovies();
  const featured=list[0],featureArt=featured?(featured.backdrop||featured.cover):'';
  const chapters=list.map((movie,index)=>'<article class="film-chapter '+(index%2?'reverse':'')+'"><button class="film-frame" data-detail="'+esc(movie.id)+'" aria-label="Abrir '+esc(movie.title)+'">'+image(movie.backdrop||movie.cover,movie.title)+'<span class="film-play">'+icon('play')+'</span><i>'+String(index+1).padStart(2,'0')+'</i></button><div class="film-copy"><span>FILME · '+esc(movie.year||'COLEÇÃO DELA')+'</span><h2>'+esc(movie.title)+'</h2><p>'+esc(movie.description||'Uma história escolhida para fazer parte do mundo dela.')+'</p><div><button class="button primary" data-detail="'+esc(movie.id)+'">Conhecer o filme '+icon('arrow')+'</button><button class="card-favorite '+((state[movie.id]||{}).fav?'selected':'')+'" data-fav="'+esc(movie.id)+'" aria-label="Favoritar">'+icon('heart')+'</button></div></div></article>').join('');
  return '<div class="sea-films"><section class="film-opening">'+(featureArt?'<img src="'+esc(featureArt)+'" alt="" class="film-opening-art">':'')+'<div><span>CINEMA PARTICULAR DA BÊ</span><h1>Um filme começa<br>antes do play.</h1><p>Começa na história que chama, no silêncio antes da primeira cena e na vontade de ficar mais um pouco naquele mundo.</p><button type="button" class="film-collection-link" id="filmCollectionLink">Ver a coleção '+icon('arrow')+'</button></div><aside><b>'+String(list.length).padStart(2,'0')+'</b><span>histórias<br>guardadas</span></aside></section><section class="film-intermission"><span>LUZES BAIXAS · SOM LIGADO · O MUNDO LÁ FORA EM PAUSA</span></section><section id="filmStories" class="film-stories">'+(chapters||'<div class="film-empty"><span>EM BREVE</span><h2>O cinema dela ainda está esperando a primeira história.</h2><p>Quando os filmes forem adicionados, cada um ganhará seu próprio espaço aqui.</p></div>')+'</section></div>';
}
const POSTER_COUNT = 38;
function renderPosters(){
  const posters=Array.from({length:POSTER_COUNT},(_,index)=>{
    const number=String(index+1).padStart(2,'0'),src='./assets/posters/poster-'+number+'.jpg';
    const title = number === '38' ? 'Before Sunrise (1995)' : 'Pôster da coleção '+number;
    return '<button class="poster-print" type="button" data-poster="'+number+'" aria-label="Ampliar '+title+'"><img src="'+src+'" alt="'+title+'" loading="'+(index<8?'eager':'lazy')+'"><span>'+number+'</span></button>';
  }).join('');
  return '<div class="poster-room"><header class="poster-room-heading"><span>GALERIA PARTICULAR DA BÊ</span><h1>Histórias que<br>moram na parede.</h1><p>Uma coleção de imagens escolhidas por ela. Clique em qualquer pôster para observar de perto.</p><b>'+POSTER_COUNT+' pôsteres</b></header><section class="poster-wall" aria-label="Coleção de pôsteres">'+posters+'</section></div>';
}
function openPoster(number){
  if(!/^\d{2}$/.test(number)||Number(number)<1||Number(number)>POSTER_COUNT)return;
  let dialog=$('#posterViewer');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='posterViewer';dialog.className='poster-viewer';dialog.innerHTML='<button type="button" class="poster-viewer-close" aria-label="Fechar">&times;</button><img alt="Pôster ampliado"><span></span>';document.body.append(dialog);$('.poster-viewer-close',dialog).onclick=()=>dialog.close();dialog.onclick=event=>{if(event.target===dialog)dialog.close()};}
  $('img',dialog).src='./assets/posters/poster-'+number+'.jpg';$('img',dialog).alt='Pôster da coleção '+number;$('span',dialog).textContent=number+' / '+POSTER_COUNT;dialog.showModal();
}
const writingStorageKey=()=> 'be:writings:'+(profile?.id||profile?.name||'loira');
function getWritings(){return readJSON(writingStorageKey(),[]);}
function renderWritingLegacy(){
  const notes=getWritings();
  return '<div class="writing-world"><section class="writing-hero"><div><span class="eyebrow">O CADERNO PARTICULAR DA BÊ</span><h1>Há palavras que<br>também são casa.</h1><p>Cartas, pensamentos, sonhos e tudo aquilo que merece continuar existindo depois de ser sentido.</p></div><div class="writing-still"><i>Querida Bê,</i><b>escreva do seu jeito.</b><span>♡</span></div></section><nav class="writing-prompts"><span>COMECE POR AQUI</span><button data-writing-prompt="Hoje eu quero lembrar que…">Uma lembrança</button><button data-writing-prompt="Uma coisa bonita que aconteceu hoje foi…">O melhor do dia</button><button data-writing-prompt="Querida eu do futuro,">Carta para o futuro</button></nav><div class="writing-layout"><form id="writingForm" class="writing-editor"><div class="paper-heading"><span>FOLHA <b id="writingDate"></b></span><em>rascunho salvo automaticamente</em></div><label>Título<input name="title" maxlength="120" placeholder="Dê um nome a este pensamento…"></label><label>Suas palavras<textarea name="content" required maxlength="30000" placeholder="Escreva sem pressa. Este espaço é seu."></textarea></label><div><span id="writingCount">0 palavras</span><button class="button primary">Guardar no meu mundo'+icon('heart')+'</button></div></form><aside class="writing-notes"><div class="section-heading"><div><span>ARQUIVO PESSOAL</span><h2>Palavras guardadas</h2><p>'+notes.length+' '+(notes.length===1?'texto':'textos')+'</p></div></div><div id="writingList">'+(notes.length?notes.map(note=>'<article class="writing-note"><span>'+esc(new Date(note.createdAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'}))+'</span><h3>'+esc(note.title||'Sem título')+'</h3><p>'+esc(note.content.slice(0,180))+(note.content.length>180?'…':'')+'</p><div><button data-open-writing="'+esc(note.id)+'">Ler</button><button data-delete-writing="'+esc(note.id)+'" aria-label="Excluir">'+icon('trash')+'</button></div></article>').join(''):'<div class="writing-empty">♡<br><span>As primeiras palavras ainda vão chegar.</span></div>')+'</div></aside></div></div>';
}
function bindWritingLegacy(){
  const form=$('#writingForm');if(!form)return;const area=form.elements.content,count=$('#writingCount'),book=$('.writing-layout'),draftKey=writingStorageKey()+':draft',draft=readJSON(draftKey,{});form.elements.title.value=draft.title||'';area.value=draft.content||'';if($('#writingDate'))$('#writingDate').textContent=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long'});const saveDraft=()=>localStorage.setItem(draftKey,JSON.stringify({title:form.elements.title.value,content:area.value}));const turnPage=(direction,action)=>{if(!book){action();return;}book.classList.remove('turn-forward','turn-back');void book.offsetWidth;book.classList.add(direction==='back'?'turn-back':'turn-forward');setTimeout(action,360);setTimeout(()=>book.classList.remove('turn-forward','turn-back'),850)};area.oninput=()=>{count.textContent=(area.value.trim()?area.value.trim().split(/\s+/).length:0)+' palavras';saveDraft()};form.elements.title.oninput=saveDraft;area.dispatchEvent(new Event('input'));$$('[data-writing-prompt]').forEach(button=>button.onclick=()=>turnPage('forward',()=>{area.value=(area.value?area.value+'\n\n':'')+button.dataset.writingPrompt;area.dispatchEvent(new Event('input'));area.focus()}));
  form.onsubmit=event=>{event.preventDefault();const data=new FormData(form),content=String(data.get('content')||'').trim();if(!content)return;const notes=getWritings();notes.unshift({id:uid(),title:String(data.get('title')||'').trim(),content,createdAt:new Date().toISOString()});localStorage.setItem(writingStorageKey(),JSON.stringify(notes));localStorage.removeItem(draftKey);toast('Suas palavras foram guardadas.');render();};
  $$('[data-delete-writing]').forEach(button=>button.onclick=()=>{localStorage.setItem(writingStorageKey(),JSON.stringify(getWritings().filter(note=>note.id!==button.dataset.deleteWriting)));render();});
  $$('[data-open-writing]').forEach(button=>button.onclick=()=>{const note=getWritings().find(item=>item.id===button.dataset.openWriting);if(!note)return;turnPage('back',()=>{form.elements.title.value=note.title;area.value=note.content;area.dispatchEvent(new Event('input'));area.focus();window.scrollTo({top:form.getBoundingClientRect().top+scrollY-100,behavior:'smooth'})})});
}
const WRITING_POSTERS=[
  {src:'./assets/writing-posters/notting-hill.jpg',title:'Notting Hill'},
  {src:'./assets/writing-posters/two-weeks-notice.jpg',title:'Two Weeks Notice'},
  {src:'./assets/writing-posters/before-sunrise.jpg',title:'Before Sunrise'}
];
const isWritingImage=src=>typeof src==='string'&&(/^data:image\/(?:jpeg|png|webp);base64,/i.test(src)||/^\.?\/assets\/writing-posters\//.test(src));
const isWritingText=item=>item&&item.type==='text'&&typeof item.text==='string'&&item.text.trim().length>0;
function writingImageData(file){
  return new Promise((resolve,reject)=>{const image=new Image(),url=URL.createObjectURL(file);image.onload=()=>{try{const limit=960,scale=Math.min(1,limit/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const context=canvas.getContext('2d');context.fillStyle='#fffaf0';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.72))}catch(error){reject(error)}finally{URL.revokeObjectURL(url)}};image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Não foi possível abrir esta imagem.'))};image.src=url});
}
function renderWriting(){
  const notes=getWritings(),cards=notes.length?notes.map(note=>{const photos=(Array.isArray(note.images)?note.images:[]).filter(item=>isWritingImage(item?.src)).slice(0,4),preview=photos.length?'<div class="writing-note-photos">'+photos.map(item=>'<img src="'+esc(item.src)+'" alt="Imagem da colagem">').join('')+'</div>':'';return '<article class="writing-note"><span>'+esc(new Date(note.createdAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'}))+'</span><h3>'+esc(note.title||'Sem título')+'</h3>'+preview+'<p>'+esc((note.content||'Uma colagem guardada.').slice(0,180))+((note.content||'').length>180?'…':'')+'</p><div><button data-open-writing="'+esc(note.id)+'">Abrir</button><button data-delete-writing="'+esc(note.id)+'" aria-label="Excluir">'+icon('trash')+'</button></div></article>'}).join(''):'<div class="writing-empty">♡<br><span>As primeiras palavras ainda vão chegar.</span></div>';
  return '<div class="writing-world"><section class="writing-hero"><div><span class="eyebrow">O CADERNO PARTICULAR DA BÊ</span><h1>Há palavras que<br>também são casa.</h1><p>Cartas, pensamentos, sonhos e tudo aquilo que merece continuar existindo depois de ser sentido.</p></div><div class="writing-still"><i>Querida Bê,</i><b>escreva do seu jeito.</b><span>♡</span></div></section><nav class="writing-prompts"><span>COMECE POR AQUI</span><button data-writing-prompt="Hoje eu quero lembrar que…">Uma lembrança</button><button data-writing-prompt="Uma coisa bonita que aconteceu hoje foi…">O melhor do dia</button><button data-writing-prompt="Querida eu do futuro,">Carta para o futuro</button></nav><div class="writing-layout"><form id="writingForm" class="writing-editor"><div class="paper-heading"><span>FOLHA <b id="writingDate"></b></span><em>rascunho salvo automaticamente</em></div><label>Título<input name="title" maxlength="120" placeholder="Dê um nome a este pensamento…"></label><label>Suas palavras<textarea name="content" maxlength="30000" placeholder="Escreva sem pressa. Este espaço é seu."></textarea></label><section class="writing-collage-box"><header><div><b>COLAGEM DE MEMÓRIAS</b><small>Fotos, recortes e palavras nesta folha.</small></div><div class="writing-collage-actions"><label class="writing-add-images">＋ Adicionar imagens<input id="writingImages" type="file" accept="image/*" multiple hidden></label><button type="button" id="writingAddText" class="writing-add-text">＋ Escrever</button></div></header><div id="writingCollage" class="writing-collage"></div><small>Arraste as memórias. Use os botões para editar, girar, redimensionar ou remover.</small></section><div><span id="writingCount">0 palavras</span><button class="button primary">Guardar no meu mundo'+icon('heart')+'</button></div></form><aside class="writing-notes"><div class="section-heading"><div><span>ARQUIVO PESSOAL</span><h2>Palavras guardadas</h2><p>'+notes.length+' '+(notes.length===1?'texto':'textos')+'</p></div></div><div id="writingList">'+cards+'</div></aside></div></div>';
}
function bindWritingLegacyCollage(){
  const form=$('#writingForm');if(!form)return;const area=form.elements.content,count=$('#writingCount'),book=$('.writing-layout'),collage=$('#writingCollage'),picker=$('#writingImages'),addText=$('#writingAddText'),draftKey=writingStorageKey()+':draft',draft=readJSON(draftKey,{});let collageItems=(Array.isArray(draft.images)?draft.images:[]).filter(item=>isWritingImage(item?.src)||isWritingText(item)).slice(0,10).map(item=>({...item}));form.elements.title.value=draft.title||'';area.value=draft.content||'';
  if($('#writingDate'))$('#writingDate').textContent=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long'});
  const snapshot=()=>collageItems.map(item=>({...item})),saveDraft=()=>{try{localStorage.setItem(draftKey,JSON.stringify({title:form.elements.title.value,content:area.value,images:snapshot()}))}catch{toast('A colagem ficou grande demais. Remova uma imagem para continuar salvando.',true)}};
  const turnPage=(direction,action)=>{if(!book){action();return}book.classList.remove('turn-forward','turn-back');void book.offsetWidth;book.classList.add(direction==='back'?'turn-back':'turn-forward');setTimeout(action,360);setTimeout(()=>book.classList.remove('turn-forward','turn-back'),850)};
  const renderCollage=()=>{collage.replaceChildren();collage.classList.toggle('empty',!collageItems.length);if(!collageItems.length){const empty=document.createElement('div');empty.className='writing-collage-empty';empty.innerHTML='<span>✦</span><b>Sua colagem começa aqui</b><small>Adicione imagens ou escreva uma frase para espalhar memórias pela folha.</small>';collage.append(empty);return}collageItems.forEach((item,index)=>{const figure=document.createElement('figure');const isText=isWritingText(item);figure.className=isText?'writing-photo writing-text':'writing-photo';figure.dataset.photo=item.id;figure.style.left=(Number(item.x)||50)+'%';figure.style.top=(Number(item.y)||50)+'%';figure.style.width=Math.max(18,Math.min(58,Number(item.w)||34))+'%';figure.style.transform='translate(-50%,-50%) rotate('+(Number(item.r)||0)+'deg)';if(isText){const text=document.createElement('div');text.className='writing-text-content';text.textContent=item.text;figure.append(text)}else{const image=document.createElement('img');image.src=item.src;image.alt='Imagem da colagem';image.draggable=false;figure.append(image)}const controls=document.createElement('div');controls.className='writing-photo-controls';controls.innerHTML=(isText?'<button type="button" data-collage-action="edit" aria-label="Editar texto">✎</button>':'')+'<button type="button" data-collage-action="smaller" aria-label="Diminuir">−</button><button type="button" data-collage-action="larger" aria-label="Aumentar">＋</button><button type="button" data-collage-action="rotate" aria-label="Girar">↻</button><button type="button" data-collage-action="front" aria-label="Trazer para frente">↑</button><button type="button" data-collage-action="remove" aria-label="Remover">×</button>';figure.append(controls);let startX=0,startY=0,originX=0,originY=0;figure.onpointerdown=event=>{if(event.target.closest('button'))return;event.preventDefault();figure.setPointerCapture(event.pointerId);startX=event.clientX;startY=event.clientY;originX=Number(item.x)||50;originY=Number(item.y)||50;figure.classList.add('dragging')};figure.onpointermove=event=>{if(!figure.hasPointerCapture(event.pointerId))return;const rect=collage.getBoundingClientRect();item.x=Math.max(5,Math.min(95,originX+(event.clientX-startX)/rect.width*100));item.y=Math.max(7,Math.min(93,originY+(event.clientY-startY)/rect.height*100));figure.style.left=item.x+'%';figure.style.top=item.y+'%'};figure.onpointerup=event=>{if(figure.hasPointerCapture(event.pointerId))figure.releasePointerCapture(event.pointerId);figure.classList.remove('dragging');saveDraft()};controls.onclick=event=>{const button=event.target.closest('button');if(!button)return;const action=button.dataset.collageAction;if(action==='remove')collageItems.splice(index,1);if(action==='edit'){const text=window.prompt('Edite a frase da memória:',item.text);if(text===null)return;item.text=text.trim();if(!item.text){collageItems.splice(index,1)}}if(action==='rotate')item.r=(Number(item.r)||0)+15;if(action==='smaller')item.w=Math.max(18,(Number(item.w)||34)-5);if(action==='larger')item.w=Math.min(58,(Number(item.w)||34)+5);if(action==='front'){collageItems.splice(index,1);collageItems.push(item)}renderCollage();saveDraft()};collage.append(figure)})};
  picker.onchange=async()=>{const available=Math.max(0,10-collageItems.length),files=[...picker.files].filter(file=>file.type.startsWith('image/')).slice(0,available);if(!files.length){if(!available)toast('A colagem aceita até 10 memórias.',true);return}picker.disabled=true;try{const sources=await Promise.all(files.map(writingImageData));sources.forEach((src,index)=>collageItems.push({id:uid(),src,x:28+(collageItems.length%3)*22,y:30+(collageItems.length%2)*30,w:34,r:(index%2?4:-4)}));renderCollage();saveDraft();toast(files.length===1?'Imagem adicionada à folha.':files.length+' imagens adicionadas à colagem.')}catch(error){toast(error.message,true)}finally{picker.value='';picker.disabled=false}};
  addText.onclick=()=>{if(collageItems.length>=10){toast('A colagem aceita até 10 memórias.',true);return}const text=window.prompt('Escreva uma frase para esta memória:');if(text===null||!text.trim())return;collageItems.push({id:uid(),type:'text',text:text.trim().slice(0,280),x:50+(collageItems.length%2?18:-18),y:30+(collageItems.length%3)*25,w:30,r:collageItems.length%2?3:-3});renderCollage();saveDraft();toast('Texto adicionado à colagem.')};
  area.oninput=()=>{count.textContent=(area.value.trim()?area.value.trim().split(/\s+/).length:0)+' palavras';saveDraft()};form.elements.title.oninput=saveDraft;area.dispatchEvent(new Event('input'));renderCollage();$$('[data-writing-prompt]').forEach(button=>button.onclick=()=>turnPage('forward',()=>{area.value=(area.value?area.value+'\n\n':'')+button.dataset.writingPrompt;area.dispatchEvent(new Event('input'));area.focus()}));
  form.onsubmit=event=>{event.preventDefault();const data=new FormData(form),content=String(data.get('content')||'').trim();if(!content&&!collageItems.length){toast('Escreva alguma coisa ou adicione uma memória.',true);return}const notes=getWritings();notes.unshift({id:uid(),title:String(data.get('title')||'').trim(),content,images:snapshot(),createdAt:new Date().toISOString()});try{localStorage.setItem(writingStorageKey(),JSON.stringify(notes));localStorage.removeItem(draftKey);toast('Seu texto e sua colagem foram guardados.');render()}catch{toast('Não foi possível guardar: a colagem está grande demais.',true)}};
  $$('[data-delete-writing]').forEach(button=>button.onclick=()=>{localStorage.setItem(writingStorageKey(),JSON.stringify(getWritings().filter(note=>note.id!==button.dataset.deleteWriting)));render()});
  $$('[data-open-writing]').forEach(button=>{
    button.onclick=()=>{
      const note=getWritings().find(item=>item.id===button.dataset.openWriting);
      if(!note)return;
      turnPage('back',()=>{
        form.elements.title.value=note.title||'';
        area.value=note.content||'';
        collageItems=(Array.isArray(note.images)?note.images:[]).filter(item=>isWritingImage(item?.src)||isWritingText(item)).map(item=>({...item}));
        renderCollage();
        area.dispatchEvent(new Event('input'));
        window.scrollTo({top:form.getBoundingClientRect().top+scrollY-100,behavior:'smooth'});
      });
    };
  });
}
/* Versão atual da colagem: pôsteres fixos, post-it e escrita diretamente nas linhas. */
function bindWritingLegacyCurrent(){
  const collageHintText='Arraste as memórias. Escreva nas linhas ou adicione um post-it.';
  const form=$('#writingForm');if(!form)return;
  const area=form.elements.content,count=$('#writingCount'),book=$('.writing-layout'),collage=$('#writingCollage'),picker=$('#writingImages'),addText=$('#writingAddText'),draftKey=writingStorageKey()+':draft',draft=readJSON(draftKey,{});
  let collageLine=typeof draft.collageLine==='string'?draft.collageLine:'';
  const draftImages=Array.isArray(draft.images)?draft.images:WRITING_POSTERS.map((poster,index)=>({...poster,id:uid(),x:22+index*28,y:34,w:27,r:index===0?-3:index===2?3:0}));
  let collageItems=draftImages.filter(item=>isWritingImage(item?.src)||isWritingText(item)).slice(0,10).map(item=>({...item}));
  form.elements.title.value=draft.title||'';area.value=draft.content||'';
  if($('#writingDate'))$('#writingDate').textContent=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long'});
  const snapshot=()=>collageItems.map(item=>({...item}));
  const saveDraft=()=>{try{localStorage.setItem(draftKey,JSON.stringify({title:form.elements.title.value,content:area.value,collageLine,images:snapshot()}))}catch{toast('A colagem ficou grande demais. Remova uma imagem para continuar salvando.',true)}};
  const turnPage=(direction,action)=>{if(!book){action();return}book.classList.remove('turn-forward','turn-back');void book.offsetWidth;book.classList.add(direction==='back'?'turn-back':'turn-forward');setTimeout(action,360);setTimeout(()=>book.classList.remove('turn-forward','turn-back'),850)};
  const renderCollage=()=>{
    collage.replaceChildren();collage.classList.toggle('empty',!collageItems.length);
    if(!collageItems.length){const empty=document.createElement('div');empty.className='writing-collage-empty';empty.innerHTML='<span>✦</span><b>Sua colagem começa aqui</b><small>Adicione imagens ou escreva uma frase para espalhar memórias pela folha.</small>';collage.append(empty)}
    collageItems.forEach((item,itemIndex)=>{
      const figure=document.createElement('figure'),isText=isWritingText(item);figure.className=isText?'writing-photo writing-text':'writing-photo';figure.dataset.photo=item.id;figure.style.zIndex=String(10+itemIndex);figure.style.left=(Number(item.x)||50)+'%';figure.style.top=(Number(item.y)||50)+'%';figure.style.width=Math.max(18,Math.min(58,Number(item.w)||34))+'%';figure.style.transform='translate(-50%,-50%) rotate('+(Number(item.r)||0)+'deg)';
      if(isText){const text=document.createElement('div');text.className='writing-text-content';text.textContent=item.text;figure.append(text)}else{const image=document.createElement('img');image.src=item.src;image.alt=item.title||'Imagem da colagem';image.draggable=false;figure.append(image)}
      let startX=0,startY=0,originX=0,originY=0;figure.onpointerdown=event=>{if(event.target.closest('textarea'))return;event.preventDefault();figure.setPointerCapture(event.pointerId);startX=event.clientX;startY=event.clientY;originX=Number(item.x)||50;originY=Number(item.y)||50;figure.classList.add('dragging')};figure.onpointermove=event=>{if(!figure.hasPointerCapture(event.pointerId))return;const rect=collage.getBoundingClientRect();item.x=Math.max(5,Math.min(95,originX+(event.clientX-startX)/rect.width*100));item.y=Math.max(7,Math.min(93,originY+(event.clientY-startY)/rect.height*100));figure.style.left=item.x+'%';figure.style.top=item.y+'%'};figure.onpointerup=event=>{if(figure.hasPointerCapture(event.pointerId))figure.releasePointerCapture(event.pointerId);figure.classList.remove('dragging');saveDraft()};collage.append(figure);
    });
    const line=document.createElement('textarea');line.className='writing-collage-line';line.maxLength=500;line.placeholder='Escreva aqui nas linhas…';line.value=collageLine;line.setAttribute('aria-label','Escrever nas linhas da colagem');line.oninput=()=>{collageLine=line.value;saveDraft()};collage.append(line);const hint=collage.nextElementSibling;if(hint)hint.textContent=collageHintText;
  };
  picker.onchange=async()=>{const available=Math.max(0,10-collageItems.length),files=[...picker.files].filter(file=>file.type.startsWith('image/')).slice(0,available);if(!files.length){if(!available)toast('A colagem aceita até 10 memórias.',true);return}picker.disabled=true;try{const sources=await Promise.all(files.map(writingImageData));sources.forEach((src,index)=>collageItems.push({id:uid(),src,x:28+(collageItems.length%3)*22,y:30+(collageItems.length%2)*30,w:34,r:(index%2?4:-4)}));renderCollage();saveDraft();toast(files.length===1?'Imagem adicionada à folha.':files.length+' imagens adicionadas à colagem.')}catch(error){toast(error.message,true)}finally{picker.value='';picker.disabled=false}};
  addText.onclick=()=>{if(collageItems.length>=10){toast('A colagem aceita até 10 memórias.',true);return}const text=window.prompt('Escreva uma frase para o post-it:');if(text===null||!text.trim())return;collageItems.push({id:uid(),type:'text',text:text.trim().slice(0,280),x:50+(collageItems.length%2?18:-18),y:30+(collageItems.length%3)*25,w:30,r:collageItems.length%2?3:-3});renderCollage();saveDraft();toast('Post-it adicionado à colagem.')};
  area.oninput=()=>{count.textContent=(area.value.trim()?area.value.trim().split(/\s+/).length:0)+' palavras';saveDraft()};form.elements.title.oninput=saveDraft;area.dispatchEvent(new Event('input'));renderCollage();$$('[data-writing-prompt]').forEach(button=>button.onclick=()=>turnPage('forward',()=>{area.value=(area.value?area.value+'\n\n':'')+button.dataset.writingPrompt;area.dispatchEvent(new Event('input'));area.focus()}));
  form.onsubmit=event=>{event.preventDefault();const data=new FormData(form),content=String(data.get('content')||'').trim();if(!content&&!collageLine.trim()&&!collageItems.length){toast('Escreva alguma coisa ou adicione uma memória.',true);return}const notes=getWritings();notes.unshift({id:uid(),title:String(data.get('title')||'').trim(),content,collageLine,images:snapshot(),createdAt:new Date().toISOString()});try{localStorage.setItem(writingStorageKey(),JSON.stringify(notes));localStorage.removeItem(draftKey);toast('Seu texto e sua colagem foram guardados.');render()}catch{toast('Não foi possível guardar: a colagem está grande demais.',true)}};
  $$('[data-delete-writing]').forEach(button=>button.onclick=()=>{localStorage.setItem(writingStorageKey(),JSON.stringify(getWritings().filter(note=>note.id!==button.dataset.deleteWriting)));render()});
  $$('[data-open-writing]').forEach(button=>button.onclick=()=>{const note=getWritings().find(item=>item.id===button.dataset.openWriting);if(!note)return;turnPage('back',()=>{form.elements.title.value=note.title||'';area.value=note.content||'';collageLine=typeof note.collageLine==='string'?note.collageLine:'';collageItems=(Array.isArray(note.images)?note.images:[]).filter(item=>isWritingImage(item?.src)||isWritingText(item)).map(item=>({...item}));renderCollage();area.dispatchEvent(new Event('input'));window.scrollTo({top:form.getBoundingClientRect().top+scrollY-100,behavior:'smooth'})})});
}
/* Colagens em blocos independentes. Mantem o formato antigo (images/collageLine) legivel. */
function bindWriting(){
  const form=$('#writingForm');if(!form)return;
  const area=form.elements.content,count=$('#writingCount'),book=$('.writing-layout'),box=$('.writing-collage-box'),draftKey=writingStorageKey()+':draft',draft=readJSON(draftKey,{});
  const validItems=items=>(Array.isArray(items)?items:[]).filter(item=>isWritingImage(item?.src)||isWritingText(item)).map(item=>({...item})).slice(0,10);
  const makeCollage=value=>({id:value?.id||uid(),line:typeof value?.line==='string'?value.line:'',items:validItems(value?.items??value?.images)});
  const defaultImages=Array.isArray(draft.images)?draft.images:WRITING_POSTERS.map((poster,index)=>({...poster,id:uid(),x:22+index*28,y:34,w:27,r:index===0?-3:index===2?3:0}));
  const draftCollages=Array.isArray(draft.collages)&&draft.collages.length?draft.collages.map(makeCollage):[makeCollage({line:draft.collageLine,items:defaultImages})];
  let collages=draftCollages, maxCollages=8;
  const snapshot=()=>collages.map(collage=>({id:collage.id,line:collage.line,items:collage.items.map(item=>({...item}))}));
  const saveDraft=()=>{try{localStorage.setItem(draftKey,JSON.stringify({title:form.elements.title.value,content:area.value,collages:snapshot()}))}catch{toast('A colagem ficou grande demais. Remova uma imagem para continuar salvando.',true)}};
  form.elements.title.value=draft.title||'';area.value=draft.content||'';
  if($('#writingDate'))$('#writingDate').textContent=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long'});
  const turnPage=(direction,action)=>{if(!book){action();return}book.classList.remove('turn-forward','turn-back');void book.offsetWidth;book.classList.add(direction==='back'?'turn-back':'turn-forward');setTimeout(action,360);setTimeout(()=>book.classList.remove('turn-forward','turn-back'),850)};
  const addImages=async(index,input)=>{
    const collage=collages[index],files=[...input.files].filter(file=>file.type.startsWith('image/')).slice(0,Math.max(0,10-collage.items.length));
    if(!files.length){if(collage.items.length>=10)toast('Cada colagem aceita ate 10 memorias.',true);input.value='';return}
    input.disabled=true;try{const sources=await Promise.all(files.map(writingImageData));sources.forEach((src,fileIndex)=>collage.items.push({id:uid(),src,x:28+(collage.items.length%3)*22,y:30+(collage.items.length%2)*30,w:34,r:(fileIndex%2?4:-4)}));renderCollages();saveDraft();toast(files.length===1?'Imagem adicionada a colagem.':files.length+' imagens adicionadas a colagem.')}catch(error){toast(error.message,true)}finally{input.value='';input.disabled=false}
  };
  const renderCollages=()=>{
    const host=box.querySelector('#writingCollages');host.replaceChildren();
    collages.forEach((collage,index)=>{
      const block=document.createElement('section');block.className='writing-collage-block';block.dataset.collageIndex=String(index);
      const header=document.createElement('header');const title=document.createElement('div');title.innerHTML='<b>COLAGEM '+(index+1)+'</b><small>Fotos, recortes e palavras neste bloco.</small>';const actions=document.createElement('div');actions.className='writing-collage-actions';
      const imageLabel=document.createElement('label');imageLabel.className='writing-add-images';imageLabel.textContent='+ Adicionar imagens';const input=document.createElement('input');input.type='file';input.accept='image/*';input.multiple=true;input.hidden=true;input.onchange=()=>addImages(index,input);imageLabel.append(input);
      const textButton=document.createElement('button');textButton.type='button';textButton.className='writing-add-text';textButton.textContent='+ Escrever';textButton.onclick=()=>{const text=window.prompt('Escreva uma frase para esta memoria:');if(text===null||!text.trim())return;if(collage.items.length>=10){toast('Cada colagem aceita ate 10 memorias.',true);return}collage.items.push({id:uid(),type:'text',text:text.trim().slice(0,280),x:50+(collage.items.length%2?18:-18),y:30+(collage.items.length%3)*25,w:30,r:collage.items.length%2?3:-3});renderCollages();saveDraft();toast('Texto adicionado a colagem.')};
      actions.append(imageLabel,textButton);if(collages.length>1){const remove=document.createElement('button');remove.type='button';remove.className='writing-remove-collage';remove.textContent='Excluir bloco';remove.onclick=()=>{collages.splice(index,1);renderCollages();saveDraft()};actions.append(remove)}header.append(title,actions);block.append(header);
      const canvas=document.createElement('div');canvas.className='writing-collage';canvas.classList.toggle('empty',!collage.items.length);
      if(!collage.items.length){const empty=document.createElement('div');empty.className='writing-collage-empty';empty.innerHTML='<span>+</span><b>Este bloco esta vazio</b><small>Adicione imagens ou escreva uma frase.</small>';canvas.append(empty)}
      collage.items.forEach((item,itemIndex)=>{
        const figure=document.createElement('figure'),isText=isWritingText(item);figure.className=isText?'writing-photo writing-text':'writing-photo';figure.style.zIndex=String(10+itemIndex);figure.style.left=(Number(item.x)||50)+'%';figure.style.top=(Number(item.y)||50)+'%';figure.style.width=Math.max(18,Math.min(58,Number(item.w)||34))+'%';figure.style.transform='translate(-50%,-50%) rotate('+(Number(item.r)||0)+'deg)';
        if(isText){const text=document.createElement('div');text.className='writing-text-content';text.textContent=item.text;figure.append(text)}else{const image=document.createElement('img');image.src=item.src;image.alt=item.title||'Imagem da colagem';image.draggable=false;figure.append(image)}
        let startX=0,startY=0,originX=0,originY=0;figure.onpointerdown=event=>{event.preventDefault();figure.setPointerCapture(event.pointerId);startX=event.clientX;startY=event.clientY;originX=Number(item.x)||50;originY=Number(item.y)||50;figure.classList.add('dragging')};figure.onpointermove=event=>{if(!figure.hasPointerCapture(event.pointerId))return;const rect=canvas.getBoundingClientRect();item.x=Math.max(5,Math.min(95,originX+(event.clientX-startX)/rect.width*100));item.y=Math.max(7,Math.min(93,originY+(event.clientY-startY)/rect.height*100));figure.style.left=item.x+'%';figure.style.top=item.y+'%'};figure.onpointerup=event=>{if(figure.hasPointerCapture(event.pointerId))figure.releasePointerCapture(event.pointerId);figure.classList.remove('dragging');saveDraft()};canvas.append(figure);
      });
      const line=document.createElement('textarea');line.className='writing-collage-line';line.maxLength=500;line.placeholder='Escreva aqui nas linhas...';line.value=collage.line;line.setAttribute('aria-label','Escrever nas linhas da colagem '+(index+1));line.oninput=()=>{collage.line=line.value;saveDraft()};canvas.append(line);const hint=document.createElement('small');hint.textContent='Arraste as memorias. Use este bloco para uma colagem diferente.';block.append(canvas,hint);host.append(block);
    });
  };
  box.querySelector('header').innerHTML='<div><b>COLAGENS DE MEMORIAS</b><small>Crie varios bloquinhos com fotos, recortes e palavras.</small></div>';
  const addCollage=document.createElement('button');addCollage.type='button';addCollage.id='writingAddCollage';addCollage.className='writing-add-text';addCollage.textContent='+ Nova colagem';addCollage.onclick=()=>{if(collages.length>=maxCollages){toast('Voce pode criar ate '+maxCollages+' colagens.',true);return}collages.push(makeCollage({}));renderCollages();saveDraft();box.querySelector('.writing-collage-block:last-child')?.scrollIntoView({behavior:'smooth',block:'center'});};box.querySelector('header').append(addCollage);
  const oldCollage=box.querySelector('#writingCollage');if(oldCollage)oldCollage.remove();const host=document.createElement('div');host.id='writingCollages';const oldHint=[...box.children].find(child=>child.tagName==='SMALL');box.insertBefore(host,oldHint||null);if(oldHint)oldHint.textContent='Arraste as memorias. Cada bloco pode ter sua propria colagem.';
  area.oninput=()=>{count.textContent=(area.value.trim()?area.value.trim().split(/\s+/).length:0)+' palavras';saveDraft()};form.elements.title.oninput=saveDraft;area.dispatchEvent(new Event('input'));renderCollages();
  $$('[data-writing-prompt]').forEach(button=>button.onclick=()=>turnPage('forward',()=>{area.value=(area.value?area.value+'\n\n':'')+button.dataset.writingPrompt;area.dispatchEvent(new Event('input'));area.focus()}));
  form.onsubmit=event=>{event.preventDefault();const data=new FormData(form),content=String(data.get('content')||'').trim(),savedCollages=snapshot();if(!content&&!savedCollages.some(collage=>collage.line.trim()||collage.items.length)){toast('Escreva alguma coisa ou adicione uma memoria.',true);return}const notes=getWritings();notes.unshift({id:uid(),title:String(data.get('title')||'').trim(),content,collages:savedCollages,images:savedCollages.flatMap(collage=>collage.items),collageLine:savedCollages.map(collage=>collage.line).filter(Boolean).join('\n\n'),createdAt:new Date().toISOString()});try{localStorage.setItem(writingStorageKey(),JSON.stringify(notes));localStorage.removeItem(draftKey);toast('Seu texto e suas colagens foram guardados.');render()}catch{toast('Nao foi possivel guardar: a colagem esta grande demais.',true)}};
  $$('[data-delete-writing]').forEach(button=>button.onclick=()=>{localStorage.setItem(writingStorageKey(),JSON.stringify(getWritings().filter(note=>note.id!==button.dataset.deleteWriting)));render()});
  $$('[data-open-writing]').forEach(button=>button.onclick=()=>{const note=getWritings().find(item=>item.id===button.dataset.openWriting);if(!note)return;turnPage('back',()=>{form.elements.title.value=note.title||'';area.value=note.content||'';collages=Array.isArray(note.collages)&&note.collages.length?note.collages.map(makeCollage):[makeCollage({line:note.collageLine,items:note.images})];renderCollages();area.dispatchEvent(new Event('input'));window.scrollTo({top:form.getBoundingClientRect().top+scrollY-100,behavior:'smooth'})})});
}
const BOOKS = [
  {id:'dom-casmurro',title:'Dom Casmurro',author:'Machado de Assis',year:'1899',tone:'lagoon'},
  {id:'o-cortico',title:'O Cortiço',author:'Aluísio Azevedo',year:'1890',tone:'coral'},
  {id:'memorias-postumas',title:'Memórias Póstumas de Brás Cubas',author:'Machado de Assis',year:'1881',tone:'pearl'},
  {id:'quincas-borba',title:'Quincas Borba',author:'Machado de Assis',year:'1891',tone:'ocean'},
  {id:'o-guarani',title:'O Guarani',author:'José de Alencar',year:'1857',tone:'lagoon'},
  {id:'os-lusiadas',title:'Os Lusíadas',author:'Luís de Camões',year:'1572',tone:'sunset'},
  {id:'a-escrava-isaura',title:'A Escrava Isaura',author:'Bernardo Guimarães',year:'1875',tone:'shell'},
  {id:'policarpo-quaresma',title:'Triste Fim de Policarpo Quaresma',author:'Lima Barreto',year:'1915',tone:'coral'}
];
function bookCard(book) { const cover='https://covers.openlibrary.org/b/title/'+encodeURIComponent(book.title)+'-L.jpg'; return '<article class="book-card tone-'+esc(book.tone)+'" data-book-title="'+esc((book.title+' '+book.author).toLocaleLowerCase('pt-BR'))+'"><span class="book-spine" aria-hidden="true"><b>'+esc(book.title)+'</b></span><button class="book-cover" data-read-book="'+esc(book.id)+'" aria-label="Abrir '+esc(book.title)+'"><span class="book-pages"></span><img src="'+esc(cover)+'" alt="Capa de '+esc(book.title)+'" loading="lazy"><span class="book-cover-fallback"><strong>'+esc(book.title)+'</strong><small>'+esc(book.author)+'</small></span><em>ABRIR LIVRO</em></button><div class="book-info"><span>EDIÇÃO DA BIBLIOTECA</span><h3>'+esc(book.title)+'</h3><p class="book-author">'+esc(book.author)+' · '+esc(book.year)+'</p><button data-read-book="'+esc(book.id)+'">Começar a ler '+icon('arrow')+'</button></div></article>'; }
let readerPages=[],readerPage=0,readerBook='',pendingHighlight=null;
const highlightKey=()=>`cineplay.highlights.${profile?.id||profile?.name||'local'}.${readerBook}.${readerPage}`;
function pageHighlights(){return readJSON(highlightKey(),[]).sort((a,b)=>a.start-b.start);}
function highlightedPageHTML(text){let cursor=0,html='';for(const item of pageHighlights()){const start=Math.max(cursor,Math.min(text.length,item.start)),end=Math.max(start,Math.min(text.length,item.end));html+=esc(text.slice(cursor,start))+'<mark class="ink-'+esc(item.color)+'">'+esc(text.slice(start,end))+'</mark>';cursor=end;}return html+esc(text.slice(cursor));}
function splitBook(text){const blocks=text.split(/\n{2,}/).map(part=>part.trim()).filter(Boolean),pages=[];let page='';for(const block of blocks){if(page.length&&page.length+block.length>2600){pages.push(page);page='';}page+=(page?'\n\n':'')+block;}if(page)pages.push(page);return pages;}
function showReaderPage(index){if(!readerPages.length)return;const body=$('#bookReaderText'),next=Math.max(0,Math.min(index,readerPages.length-1)),direction=next>readerPage?'turn-next':next<readerPage?'turn-prev':'';readerPage=next;pendingHighlight=null;body.classList.remove('turn-next','turn-prev');body.innerHTML=highlightedPageHTML(readerPages[readerPage]);if(direction){void body.offsetWidth;body.classList.add(direction)}body.scrollTop=0;$('#bookPageStatus').textContent='Página '+(readerPage+1)+' de '+readerPages.length;$('#bookPrev').disabled=readerPage===0;$('#bookNext').disabled=readerPage===readerPages.length-1;localStorage.setItem('cineplay.book.'+readerBook,String(readerPage));}
function captureBookSelection(){const selection=getSelection(),body=$('#bookReaderText');if(!selection||selection.isCollapsed||!body?.contains(selection.anchorNode)||!body.contains(selection.focusNode)){pendingHighlight=null;return;}const range=selection.getRangeAt(0),before=range.cloneRange();before.selectNodeContents(body);before.setEnd(range.startContainer,range.startOffset);pendingHighlight={start:before.toString().length,end:before.toString().length+range.toString().length};}
function applyBookHighlight(color){if(!pendingHighlight||pendingHighlight.end<=pendingHighlight.start){toast('Selecione um trecho do texto primeiro.',true);return;}const marks=pageHighlights();marks.push({...pendingHighlight,color});localStorage.setItem(highlightKey(),JSON.stringify(marks));showReaderPage(readerPage);toast('Trecho marcado.');}
async function openBook(id) {
  const dialog=$('#bookReader'),body=$('#bookReaderText'),title=$('#bookReaderTitle'),meta=$('#bookReaderMeta');
  const volume = INDUSTRY_TAX_BOOKS.find(book => book.id === id);
  if (volume) {
    title.textContent = volume.title;
    meta.textContent = 'Reforma Tributária na indústria · Guia didático';
    readerBook = id;
    readerPages = volume.pages;
    dialog.showModal();
    showReaderPage(Number(localStorage.getItem('cineplay.book.' + id)) || 0);
    return;
  }
  const selected=BOOKS.find(book=>book.id===id); if(!selected)return;
  title.textContent=selected.title; meta.textContent=selected.author+' · '+selected.year; body.textContent='Abrindo as páginas…'; dialog.showModal();
  try { const book=await api('/books/'+encodeURIComponent(id)); title.textContent=book.title; meta.textContent=book.author+' · '+book.year+' · '+book.source; readerBook=id;readerPages=splitBook(book.content);showReaderPage(Number(localStorage.getItem('cineplay.book.'+id))||0); }
  catch(error){ body.textContent='Não foi possível abrir este livro agora.\n\n'+error.message; }
}
function renderTogether() {
  return '<div class="page-heading"><div><span class="eyebrow">CINEMA EM BOA COMPANHIA</span><h1>A distância fica lá fora.</h1><p>O mesmo filme, o mesmo instante. Um espaço só para vocês.</p></div></div>' + (!serverMode ? '<p class="local-banner">Modo local: salas conectam abas deste navegador. Inicie o servidor para assistir de dispositivos diferentes.</p>' : '') + '<div class="setting-panel"><div class="banner-icon">' + icon('users') + '</div><h2>Já tem um convite?</h2><p>Insira o código da sala e prepare a pipoca.</p><form id="joinRoomForm" class="input-action room-join"><input name="code" required minlength="4" maxlength="32" placeholder="CÓDIGO DA SALA" aria-label="Código da sala"><button class="button primary">Entrar na sala' + icon('arrow') + '</button></form><p class="form-error" id="joinError"></p></div><div class="section-heading"><div><h2>Comece uma sessão</h2><p>Escolha um título. No player, clique em “Assistir juntos”.</p></div></div><div class="movie-grid">' + (movies.length ? movies.slice(0,6).map(movie => movieCard(movie)).join('') : empty('O primeiro passo é escolher a história.','Adicione títulos ao catálogo para criar uma sala.','users')) + '</div>';
}
function renderDiscovery() {
  return '<div class="page-heading"><div><span class="eyebrow">UM MUNDO ALÉM DA SUA COLEÇÃO</span><h1>Encontre. Adicione. Dê play.</h1><p>Filmes completos, séries e histórias de acervos abertos.</p></div></div>' +
    (!serverMode ? '<div class="local-banner">Para pesquisar e importar acervos, abra o Filmes da Bê pelo servidor local em http://localhost:8000.</div>' : '') +
    '<form id="sourceSearchForm" class="source-search"><label>Acervo<select id="sourceProvider" aria-label="Selecionar acervo"><option value="recent">Internet Archive · cinema independente recente</option><option value="blender">Blender · filmes e animações</option><option value="classics">Internet Archive · cinema clássico</option><option value="series">Internet Archive · séries clássicas</option><option value="documentaries">Prelinger · documentários</option></select></label><label class="source-query">O que você quer assistir?<input name="query" value="' + esc(sourceQuery) + '" maxlength="160" placeholder="Busque um título, tema ou gênero…"></label><button class="button primary">' + icon('search') + 'Buscar no acervo</button></form>' +
    '<div class="source-intro"><span>' + icon('film') + 'Vídeos, não apenas capas</span><span>' + icon('link') + 'Importação por link direto</span><span>' + icon('shield') + 'Créditos e licença preservados</span></div><div class="section-heading"><div><h2 id="sourceHeading">Escolha sua próxima história</h2><p id="sourceSummary">Preparando o acervo…</p></div><button class="button secondary small" id="importSourcePage" disabled>Adicionar todos exibidos' + icon('plus') + '</button></div><div id="sourceResults"><span class="loader"></span></div>';
}
function sourceCard(item) {
  const exists = movies.some(movie => movie.sourceId === item.sourceId || item.url && movie.url === item.url);
  return '<article class="source-card"><div class="card-art">' + image(item.cover || item.backdrop,item.title) + '<span class="card-label">' + esc(item.type === 'Série' ? 'SÉRIE' : item.needsResolve ? 'VERIFICAR DISPONIBILIDADE' : 'FILME COMPLETO') + '</span></div><div class="source-card-body"><h3>' + esc(item.title) + '</h3><p class="metadata">' + esc(item.year || item.genre || 'Acervo aberto') + (item.episodeNumber ? ' · T' + esc(item.season || 1) + ':E' + esc(item.episodeNumber) : '') + '</p><p class="source-description">' + esc(item.description || 'Conheça esta história no acervo original.') + '</p><p class="source-license">' + esc(item.license || 'Licença aberta · consulte a fonte') + '</p><div class="source-card-actions">' + (safeURL(item.sourceUrl) ? '<a href="' + esc(safeURL(item.sourceUrl)) + '" target="_blank" rel="noopener noreferrer">Ver fonte ↗</a>' : '') + '<button class="button ' + (exists ? 'secondary' : 'primary') + ' small" data-import-source="' + esc(item.sourceId) + '" ' + (exists || importingSources ? 'disabled' : '') + '>' + icon(exists ? 'check' : 'plus') + (exists ? 'No catálogo' : 'Adicionar') + '</button></div></div></article>';
}
async function loadSources() {
  if (!$('#sourceResults')) return;
  $('#sourceProvider').value = sourceProvider;
  if (!serverMode) { $('#sourceSummary').textContent = 'A busca de acervos está disponível com o servidor.'; $('#sourceResults').innerHTML = empty('Seu servidor conecta os acervos.','Execute npm start e abra http://localhost:8000 para importar filmes e séries.','link'); return; }
  const request = ++sourceRequest, results = $('#sourceResults');
  results.innerHTML = '<div class="source-loading"><span class="loader"></span><p>Procurando histórias no acervo…</p></div>';
  $('#importSourcePage').disabled = true;
  try {
    const data = await api('/sources?provider=' + encodeURIComponent(sourceProvider) + '&query=' + encodeURIComponent(sourceQuery) + '&page=' + sourcePage);
    if (request !== sourceRequest || !$('#sourceResults')) return;
    sourceItems = data.items;
    $('#sourceHeading').textContent = data.label || 'Histórias para descobrir';
    $('#sourceSummary').textContent = sourceItems.length + ' títulos nesta página' + (data.note ? ' · Licença informada pelo acervo; confira a fonte.' : ' · Prontos para importar com créditos.');
    results.innerHTML = sourceItems.length ? '<div class="source-grid">' + sourceItems.map(sourceCard).join('') + '</div>' + ((sourcePage > 1 || data.hasMore) ? '<div class="pagination">' + (sourcePage > 1 ? '<button class="button secondary" data-source-next="-1">← Anterior</button>' : '') + '<span>Página ' + sourcePage + '</span>' + (data.hasMore ? '<button class="button secondary" data-source-next="1">Próxima →</button>' : '') + '</div>' : '') : empty('Nenhum título disponível nesta busca.','Experimente outras palavras, outra página ou outro acervo. Itens sem licença compatível não são exibidos.','search');
    $('#importSourcePage').disabled = !sourceItems.some(item => !movies.some(movie => movie.sourceId === item.sourceId || item.url && movie.url === item.url));
  } catch (error) {
    if (request !== sourceRequest || !$('#sourceResults')) return;
    $('#sourceSummary').textContent = 'Não foi possível acessar o acervo agora.';
    results.innerHTML = empty('O acervo não respondeu.',error.message,'info');
  }
}
async function importSources(items) {
  if (importingSources || !serverMode) return;
  const candidates = items.filter(item => !movies.some(movie => movie.sourceId === item.sourceId || item.url && movie.url === item.url)).slice(0,24);
  if (!candidates.length) { toast('Esses títulos já estão no catálogo.'); return; }
  importingSources = true; let added = 0, failures = 0, lastError = '';
  $('#importSourcePage') && ($('#importSourcePage').disabled = true);
  $$('[data-import-source]').forEach(button => button.disabled = true);
  for (let index = 0; index < candidates.length; index++) {
    if ($('#sourceSummary')) $('#sourceSummary').textContent = 'Importando ' + (index + 1) + ' de ' + candidates.length + '…';
    try {
      let movie = candidates[index];
      if (movie.needsResolve) movie = await api('/sources/archive/' + encodeURIComponent(movie.archiveId) + '?provider=' + encodeURIComponent(movie.provider));
      const saved = await api('/movies',{method:'POST',body:{...movie,demo:false}});
      // A API normaliza e confirma cada título; uma falha não descarta os demais.
      movies.push(saved); added++;
    } catch (error) { failures++; lastError = error.message; }
  }
  importingSources = false;
  await loadLibrary();
  if ($('#sourceResults')) await loadSources();
  toast(added + ' título(s) adicionado(s).' + (failures ? ' ' + failures + ' não disponível(is).' : ''),!added);
  if (failures && $('#sourceSummary')) $('#sourceSummary').textContent = added + ' importado(s). ' + failures + ' não disponível(is): ' + lastError;
}
function renderAdmin() {
  const body = '<div class="page-heading"><div><span class="eyebrow">BASTIDORES DO SEU CINEMA</span><h1>Você dirige a experiência.</h1><p>Uma coleção organizada, pronta para o próximo play.</p></div><button class="button primary" data-add>' + icon('plus') + 'Adicionar título</button></div><div class="stats"><div class="stat"><div><strong>' + movies.length + '</strong><small>Títulos na coleção</small></div>' + icon('film') + '</div><div class="stat"><div><strong>' + movies.filter(movie=>movie.type==='Série').length + '</strong><small>Episódios e séries</small></div>' + icon('tv') + '</div><div class="stat"><div><strong>' + profiles.length + '</strong><small>Seus perfis</small></div>' + icon('users') + '</div></div><div class="admin-tabs"><button data-admin-tab="catalog" class="' + (adminTab==='catalog'?'active':'') + '">Catálogo</button>' + (serverMode && authRequired ? '<button data-admin-tab="people" class="' + (adminTab==='people'?'active':'') + '">Pessoas</button>' : '') + '<button data-admin-tab="settings" class="' + (adminTab==='settings'?'active':'') + '">Integrações</button></div>';
  if (adminTab === 'people') return body + (serverMode ? '<div id="memberList"><span class="loader"></span></div><div class="setting-panel member-form"><h3>Convide sua companhia</h3><p>Crie um acesso e compartilhe as credenciais com a pessoa convidada.</p><form id="memberForm" class="form-grid"><label>Nome<input name="name" required maxlength="80"></label><label>Usuário<input name="username" required minlength="3" maxlength="40" pattern="[a-zA-Z0-9_.\\-]+"></label><label class="full">Senha inicial<input name="password" type="password" required minlength="10" autocomplete="new-password" placeholder="Pelo menos 10 caracteres"></label><p id="memberError" class="form-error full"></p><div><button class="button primary">Criar acesso' + icon('plus') + '</button></div></form></div>' : '<div class="setting-panel"><h3>Perfis não são contas de acesso</h3><p>No modo local, crie perfis pelo avatar. Para contas com senha e acesso em outros dispositivos, execute o servidor do CinePlay.</p></div>');
  if (adminTab === 'settings') return body + '<div class="setting-panel"><span class="eyebrow">METADADOS AUTOMÁTICOS</span><h3>Seu catálogo, com todos os detalhes.</h3><p>Conecte o TMDB para importar capas, sinopses e informações. Os vídeos continuam sendo adicionados por você.</p>' + (serverMode ? '<form id="settingsForm"><label>Token de leitura da API do TMDB<input name="tmdbToken" type="password" autocomplete="off" placeholder="' + (tmdbConfigured ? 'Token configurado. Deixe em branco para manter.' : 'Cole seu API Read Access Token') + '"></label><p class="hint">O token fica no servidor e não é enviado ao navegador.</p><button class="button primary">Salvar integração' + icon('check') + '</button><p id="settingsError" class="form-error"></p></form><p class="hint">Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB.</p><a class="button text-button" href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener noreferrer">Obter token no TMDB' + icon('arrow') + '</a>' : '<p class="hint">Integração disponível ao executar o servidor. Não guardamos tokens privados no modo local.</p>') + '</div><div class="setting-panel"><h3>Sobre os títulos de demonstração</h3><p>Os trailers de Sintel e Big Buck Bunny são projetos abertos do Blender Institute. As prévias são disponibilizadas pela W3C para demonstração de vídeo.</p><a class="button text-button" href="https://www.blender.org/about/projects/" target="_blank" rel="noopener noreferrer">Conhecer os projetos Blender' + icon('arrow') + '</a></div>';
  return body + (!serverMode ? '<p class="local-banner">Modo local: dados e vídeos são salvos neste navegador. Abra o servidor para uma biblioteca compartilhada.</p>' : '') + '<div class="table-wrap"><table class="admin-table"><thead><tr><th>Título</th><th>Tipo</th><th>Fonte</th><th></th></tr></thead><tbody>' + movies.map(movie=>'<tr><td><div class="table-title">' + image(movie.cover,movie.title) + '<div>' + esc(movie.title) + '<small>' + esc(movie.genre || 'Sem gênero') + '</small></div></div></td><td>' + esc(movie.type) + '</td><td>' + (movie.fileId || movie.file?.size ? 'Arquivo' : movie.demo ? 'Demonstração' : 'Link direto') + '</td><td><div class="button-row"><button class="icon-button" data-edit="' + esc(movie.id) + '" aria-label="Editar ' + esc(movie.title) + '">' + icon('edit') + '</button><button class="icon-button" data-delete="' + esc(movie.id) + '" aria-label="Excluir ' + esc(movie.title) + '">' + icon('trash') + '</button></div></td></tr>').join('') + '</tbody></table></div>' + (!movies.length ? empty('Os bastidores estão prontos.','Adicione o primeiro título da sua coleção.') : '');
}
function render() {
  if (!user) return;
  $('#app').classList.toggle('island-home', page === 'home');
  releaseMusic();
  releaseMusic = () => {};
  if (page === 'admin' && !canSeeAdmin()) page = 'home';
  $$('[data-page]').forEach(link => { const active = link.dataset.page === page; link.classList.toggle('active',active); if(active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current'); });
  $('#pageLabel').textContent = pages.find(([id]) => id === page)?.[1] || 'Início';
  $('#main').innerHTML = page === 'home' ? renderWorld() : page === 'about' ? renderAbout() : page === 'movies' ? renderMermaidFilms() : page === 'posters' ? renderPosters() : page === 'books' ? renderBooks() : page === 'reforma-tributaria' ? renderIndustryTax() : page === 'musicas' ? renderMusic() : page === 'write' ? renderWriting() : page === 'admin' ? renderAdmin() : renderWorld();
  if ($('#beWorldRoot') && window.mountBeWorld) window.mountBeWorld($('#beWorldRoot')); else if (window.unmountBeWorld) window.unmountBeWorld();
  if ($('#sortFilter')) { $('#sortFilter').value = sort; $('#sortFilter').onchange = event => { sort = event.target.value; render(); }; }
  bindPageForms();
  bindMusic();
  $$('[data-read-book]').forEach(button => button.onclick = () => {const card=button.closest('.book-card');if(card){card.classList.add('opening');setTimeout(()=>openBook(button.dataset.readBook),520)}else openBook(button.dataset.readBook)});
  $$('[data-read-favorite]').forEach(button => button.onclick = () => openFavoriteBook(button.dataset.readFavorite));
  $$('.book-cover>img').forEach(image => image.onerror = () => image.hidden = true);
  if ($('#bookSearch')) $('#bookSearch').oninput = event => { const query=event.target.value.trim().toLocaleLowerCase('pt-BR'); let count=0;$$('.book-card,.be-favorite-book').forEach(card=>{card.hidden=!card.dataset.bookTitle.includes(query);if(!card.hidden)count++;});$('#bookSummary').textContent=count+' '+(count===1?'livro encontrado':'livros encontrados')+' nesta biblioteca'; };
  if ($('#bookPrev')) $('#bookPrev').onclick=()=>showReaderPage(readerPage-1);
  if ($('#bookNext')) $('#bookNext').onclick=()=>showReaderPage(readerPage+1);
  if ($('#bookFontDown')) $('#bookFontDown').onclick=()=>{const body=$('#bookReaderText'),size=Math.max(13,parseFloat(getComputedStyle(body).fontSize)-1);body.style.fontSize=size+'px';};
  if ($('#bookFontUp')) $('#bookFontUp').onclick=()=>{const body=$('#bookReaderText'),size=Math.min(26,parseFloat(getComputedStyle(body).fontSize)+1);body.style.fontSize=size+'px';};
  if ($('#bookReaderText')) $('#bookReaderText').onmouseup=captureBookSelection;
  $$('[data-highlight]').forEach(button=>button.onclick=()=>applyBookHighlight(button.dataset.highlight));
  if ($('#clearHighlights')) $('#clearHighlights').onclick=()=>{localStorage.removeItem(highlightKey());showReaderPage(readerPage);toast('Marcações desta página removidas.');};
  bindWriting();
  if ($('#filmCollectionLink')) $('#filmCollectionLink').onclick=()=>$('#filmStories')?.scrollIntoView({behavior:'smooth',block:'start'});
  $$('[data-poster]').forEach(button=>button.onclick=()=>openPoster(button.dataset.poster));
  if(!['movies','reforma-tributaria','musicas'].includes(page))mountRecent();
  if (page === 'discover' && !$('#search').value.trim()) loadSources();
}
async function route() {
  if (!user) return;
  const hash = location.hash.slice(1);
  if (hash.startsWith('room=')) { page = 'together'; render(); try { await joinRoom(decodeURIComponent(hash.slice(5))); } catch(error) { toast(error.message,true); } history.replaceState(null,'','#together'); return; }
  page = pages.some(([id]) => id === hash) ? hash : 'home'; if(page==='admin'&&!canSeeAdmin()){page='home';history.replaceState(null,'','#home');} genre = ''; $('#search').value = ''; render(); window.scrollTo(0,0);
}
async function toggleFavorite(id) {
  await saveState(id,{fav:!state[id]?.fav}); render();
  if (detailsId === id && $('#details').open) fillDetails(findMovie(id));
  if (activeMovie?.id === id) updatePlayerFavorite();
}
let identifyGeneration = 0, identifiedMetadata = {};
function openEditor(id) {
  identifyGeneration++; identifiedMetadata = {};
  $('#identifiedPreview').hidden = true; $('#identifyStatus').textContent = ''; $('#tmdbQuery').value = ''; $('#manualFields').open = Boolean(id); $('#tmdbSearch').disabled = false; $('#saveMovie').disabled = false;
  if (!isAdmin()) return;
  editing = id ? findMovie(id) : null; $('#movieForm').reset(); $('#editorError').textContent = ''; $('#uploadStatus').textContent = ''; $('#uploadProgress').hidden = true; $('#fileName').textContent = 'Nenhum arquivo selecionado'; $('#tmdbResults').innerHTML = '';
  $('#vercelBlobKeyField').hidden = !vercelBlobAvailable();
  $('#editorTitle').textContent = editing ? 'Editar título' : 'Adicionar título'; $('#tmdbImport').hidden = !serverMode;
  for (const name of ['title','type','genre','year','season','episodeNumber','description','cover','backdrop','url','trailer']) if (editing?.[name]) $('#movieForm').elements[name].value = editing[name];
  $('#existingFile').textContent = editing?.fileId || editing?.file?.size ? 'Há um vídeo salvo. Deixe vazio para manter o arquivo atual.' : '';
  setSource(editing?.url && !editing?.fileId && !editing?.file?.size ? 'url' : 'file');
  $('#editor').showModal();
}
function vercelBlobAvailable() { return !serverMode && location.protocol !== 'file:' && typeof window.cineplayBlobUpload === 'function'; }
function setSource(mode) { sourceMode = mode; $('#fileSource').hidden = mode !== 'file'; $('#urlSource').hidden = mode !== 'url'; $('#vercelBlobKeyField').hidden = mode !== 'file' || !vercelBlobAvailable(); $$('.source-tab').forEach(button => button.classList.toggle('selected',button.dataset.source === mode)); }
function upload(file, kind) {
  return new Promise((resolve,reject) => {
    const xhr = new XMLHttpRequest(); xhr.open('POST','/api/files?kind=' + kind + '&name=' + encodeURIComponent(file.name)); xhr.setRequestHeader('Content-Type',file.type || 'application/octet-stream');
    xhr.upload.onprogress = event => { if (event.lengthComputable) { $('#uploadProgress').value = Math.round(event.loaded/event.total*100); $('#uploadStatus').textContent = 'Enviando ' + (kind === 'video' ? 'vídeo' : 'legenda') + ' · ' + Math.round(event.loaded/event.total*100) + '%'; } };
    xhr.onload = () => { let data; try { data = JSON.parse(xhr.responseText); } catch { reject(new Error('Resposta de upload inválida.')); return; } if (xhr.status >= 200 && xhr.status < 300) resolve(data); else reject(new Error(data.error || 'Falha no upload.')); };
    xhr.onerror = () => reject(new Error('Conexão interrompida durante o upload.')); xhr.onabort = () => reject(new Error('Upload cancelado.')); xhr.send(file);
  });
}
async function uploadToVercelBlob(file, key, kind) {
  const folder = kind === 'video' ? 'videos' : 'subtitles';
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-');
  return window.cineplayBlobUpload(folder + '/' + Date.now() + '-' + safeName, file, {
    access: 'public', multipart: true, handleUploadUrl: '/api/blob-upload',
    clientPayload: JSON.stringify({ key }),
    onUploadProgress: ({ loaded, total }) => {
      if (total) { $('#uploadProgress').value = Math.round(loaded / total * 100); $('#uploadStatus').textContent = 'Enviando ' + (kind === 'video' ? 'vídeo' : 'legenda') + ' · ' + Math.round(loaded / total * 100) + '%'; }
    },
  });
}
$('#movieForm').onsubmit = async event => {
  event.preventDefault(); if (uploading) return;
  const form = event.target, values = Object.fromEntries(new FormData(form));
  const movie = {...(editing || {}),...identifiedMetadata,title:values.title.trim(),type:values.type,genre:values.genre.trim(),year:values.year,description:values.description.trim(),cover:values.cover.trim(),backdrop:values.backdrop.trim(),season:values.season,episodeNumber:values.episodeNumber,trailer:values.trailer.trim(),createdAt:editing?.createdAt || Date.now()};
  $('#editorError').textContent = '';
  if (!movie.title) { $('#editorError').textContent = 'Informe o título.'; $('#manualFields').open = true; return; }
  if (sourceMode === 'url' && !safeURL(values.url)) { $('#editorError').textContent = 'Informe uma URL HTTP ou HTTPS válida para o vídeo.'; return; }
  if (sourceMode === 'file' && !values.file.size && !editing?.file?.size && !editing?.fileId) { $('#editorError').textContent = 'Escolha um arquivo de vídeo ou a opção “Link autorizado”.'; return; }
  if (sourceMode === 'url' && /(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(new URL(values.url).hostname)) { $('#editorError').textContent = 'Use um link direto do arquivo, não uma página do YouTube.'; return; }
  uploading = true; $('#saveMovie').disabled = true; $$('#editor [data-close]').forEach(button => button.disabled = true);
  try {
    if (sourceMode === 'url') { movie.url = safeURL(values.url); delete movie.file; delete movie.fileId; }
    else if (values.file.size) {
      if (serverMode) { $('#uploadProgress').hidden = false; const file = await upload(values.file,'video'); movie.fileId = file.id; movie.url = file.url; }
      else if (vercelBlobAvailable()) {
        const key = String(values.blobUploadKey || '').trim();
        if (!key) throw new Error('Informe a chave de upload do Vercel.');
        $('#uploadProgress').hidden = false;
        const blob = await uploadToVercelBlob(values.file, key, 'video');
        movie.url = blob.url; delete movie.file; delete movie.fileId;
      } else { movie.file = values.file; movie.url = ''; }
      movie.demo = false;
    }
    if (values.subtitle.size) {
      if (!/\.vtt$/i.test(values.subtitle.name)) throw new Error('A legenda precisa estar no formato WebVTT (.vtt).');
      if (serverMode) { const file = await upload(values.subtitle,'subtitle'); movie.subtitleId = file.id; movie.subtitleUrl = file.url; }
      else if (vercelBlobAvailable()) {
        const key = String(values.blobUploadKey || '').trim();
        if (!key) throw new Error('Informe a chave de upload do Vercel.');
        const blob = await uploadToVercelBlob(values.subtitle, key, 'subtitle');
        movie.subtitleUrl = blob.url; delete movie.subtitle; delete movie.subtitleId;
      } else movie.subtitle = values.subtitle;
    }
    if (editing && movie.url !== editing.url) movie.demo = false;
    $('#uploadStatus').textContent = 'Salvando no catálogo…';
    if (serverMode) await api('/movies' + (editing ? '/' + encodeURIComponent(editing.id) : ''),{method:editing?'PUT':'POST',body:movie});
    else { movie.id = editing?.id || uid(); await localOperation('readwrite',store=>store.put(movie)); }
    await loadLibrary(); $('#editor').close(); toast(editing ? 'Título atualizado.' : 'Uma nova história no seu catálogo.'); render();
  } catch(error) { $('#editorError').textContent = error.message; $('#uploadStatus').textContent = ''; }
  finally { uploading = false; $('#saveMovie').disabled = false; $$('#editor [data-close]').forEach(button=>button.disabled=false); }
};
$('#movieForm').elements.file.onchange = event => { $('#fileName').textContent = event.target.files[0]?.name || 'Nenhum arquivo selecionado'; if(serverMode && event.target.files[0] && !editing) identifyTitle(true); };
$('#editor').addEventListener('cancel',event => { if(uploading) event.preventDefault(); });
function fillDetails(movie) {
  if (!movie) return;
  $('#detailArt').innerHTML = image(movie.backdrop || movie.cover,movie.title); $('#detailTitle').textContent = movie.title;
  $('#detailType').textContent = movie.type === 'Série' ? 'MAIS UM EPISÓDIO DA SUA HISTÓRIA' : 'SUA PRÓXIMA SESSÃO';
  $('#detailMeta').innerHTML = movieMeta(movie); $('#detailDescription').textContent = movie.description || 'Uma nova história esperando pelo seu play.';
  $('#detailCredit').innerHTML = (movie.attribution ? '<span>' + esc(movie.attribution) + '</span> ' : '') + (safeURL(movie.sourceUrl) ? '<a href="' + esc(safeURL(movie.sourceUrl)) + '" target="_blank" rel="noopener noreferrer">Fonte original ↗</a> ' : '') + (safeURL(movie.licenseUrl) ? '<a href="' + esc(safeURL(movie.licenseUrl)) + '" target="_blank" rel="noopener noreferrer">' + esc(movie.license || 'Licença') + ' ↗</a>' : '');
  $('#detailActions').innerHTML = (movieHasMedia(movie)?'<button class="button primary" data-play="' + esc(movie.id) + '">' + icon('play') + (state[movie.id]?.time > 5 ? 'Continuar assistindo' : 'Assistir agora') + '</button>':'<button class="button primary" disabled>Vídeo ainda não adicionado</button>')+'<button class="button secondary" data-fav="' + esc(movie.id) + '">' + icon(state[movie.id]?.fav ? 'check' : 'plus') + (state[movie.id]?.fav ? 'Na minha lista' : 'Minha lista') + '</button>' + (safeURL(movie.trailer) ? '<button class="button secondary" data-trailer="' + esc(movie.id) + '">' + icon('film') + 'Trailer</button>' : '');
  const episodes = movie.type === 'Série' ? movies.filter(item=>item.type==='Série' && item.title===movie.title).sort((a,b)=>Number(a.season||1)-Number(b.season||1)||Number(a.episodeNumber||1)-Number(b.episodeNumber||1)) : [];
  $('#episodeList').innerHTML = episodes.length ? '<div class="episode-list"><h3>Temporadas e episódios</h3>' + episodes.map(item=>'<button data-play="' + esc(item.id) + '"><span>Temporada ' + esc(item.season||1) + ' · Episódio ' + esc(item.episodeNumber||1) + '</span>' + icon('play') + '</button>').join('') + '</div>' : '';
}
function openDetails(id) { detailsId = id; fillDetails(findMovie(id)); if(!$('#details').open) $('#details').showModal(); }
function releaseMedia() { mediaURLs.forEach(url=>URL.revokeObjectURL(url)); mediaURLs=[]; }
function updatePlayerFavorite() { $('#playerFavorite').innerHTML = icon(state[activeMovie?.id]?.fav?'check':'heart') + (state[activeMovie?.id]?.fav?'Na minha lista':'Minha lista'); }
let mediaGeneration=0, mediaInfo=null, mediaFileId=null;
function isSafariBrowser(){
 // As variantes do servidor ja sao MP4 H.264/AAC; HLS nao e gerado para cada job.
 return false;
}
function preferredMediaHeight(available,sourceHeight){
 const saved=Number(localStorage.getItem('cineplay:quality'));
 if(available.includes(saved))return saved;
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 const viewport=Math.max(innerWidth||0,innerHeight||0);
 let ceiling=720;
 if(!connection?.saveData&&Number(connection?.downlink)>=15&&viewport>=900)ceiling=1080;
 if(!connection?.saveData&&Number(connection?.downlink)>=40&&viewport>=1440)ceiling=2160;
 return available.filter(height=>height<=Math.min(ceiling,sourceHeight)).at(-1)||sourceHeight;
}
async function switchVariant(){
 const generation=++mediaGeneration,video=$('#video'),height=Number($('#qualitySelect').value),audio=Number($('#audioSelect').value),time=video.currentTime||state[activeMovie?.id]?.time||0,paused=video.paused;
 const endpoint=`/media/${mediaFileId}/${height}/${audio}`;$('#conversionState').hidden=true;$('#playerError').textContent='';
 try{let job=await api(endpoint,{method:'POST'});while(['queued','processing'].includes(job.status)){if(generation!==mediaGeneration)return;$('#conversionState').hidden=false;$('#conversionProgress').value=job.progress;$('#conversionLabel').textContent=job.status==='queued'?'Na fila de conversão…':'Convertendo vídeo…';await new Promise(r=>setTimeout(r,1500));if(generation!==mediaGeneration)return;job=await api(endpoint+'?status=1');}if(generation!==mediaGeneration)return;if(job.status!=='ready')throw Error(job.error||'Conversão indisponível.');applyingUntil=Date.now()+5000;video.onloadedmetadata=()=>{video.currentTime=Math.min(time,Math.max(0,video.duration-0.1));if(!paused||time===0)video.play().catch(()=>{});if(pendingRoomState){const p=pendingRoomState;pendingRoomState=null;applyRoomState(p);}};video.src=isSafariBrowser()?`/api/hls/${mediaFileId}/${height}/${audio}/index.m3u8`:'/api'+endpoint;video.load();$('#playerError').textContent='';}catch(e){if(generation===mediaGeneration)$('#playerError').textContent=e.message;}finally{if(generation===mediaGeneration)$('#conversionState').hidden=true;}
}
$('#qualitySelect').onchange=()=>{if(mediaInfo){localStorage.setItem('cineplay:quality',$('#qualitySelect').value);switchVariant();}};$('#audioSelect').onchange=()=>{if(mediaInfo)switchVariant();};
const imagePreset=document.createElement('select');imagePreset.id='imagePreset';imagePreset.setAttribute('aria-label','Melhoria de imagem');
imagePreset.replaceChildren(...[['original','Original'],['cinema','Cinema'],['vibrant','Vibrante'],['bright','Mais clara']].map(([value,label])=>new Option(label,value)));
imagePreset.value=localStorage.getItem('cineplay:image-preset')||'original';
const imageControl=document.createElement('label');imageControl.className='quality-control';imageControl.append('Imagem',imagePreset);$('#audioControl').after(imageControl);
imagePreset.onchange=()=>{localStorage.setItem('cineplay:image-preset',imagePreset.value);$('#video').dataset.imagePreset=imagePreset.value;};
async function playMovie(id, trailer = false, keepRoom = false) {
  const generation=++mediaGeneration;mediaInfo=null;mediaFileId=null;$('#conversionState').hidden=true;$('#audioControl').hidden=true;$('#qualitySelect').innerHTML='<option>Original</option>';
  const movie = findMovie(id); if(!movie) throw new Error('Este título não está disponível no catálogo.');
  const file = movie.file?.size ? movie.file : null;
  let src = trailer ? safeURL(movie.trailer) : safeURL(movie.url,true);
  if(!src && !file) throw new Error('Este título ainda não tem um vídeo. Edite o cadastro para adicionar um arquivo ou link direto.');
  if(!keepRoom) leaveRoom(); flushProgress(); applyingUntil=Date.now()+1000; $('#video').pause(); releaseMedia();
  activeMovie = {...movie,isTrailer:trailer}; const video=$('#video');video.dataset.imagePreset=imagePreset.value; video.removeAttribute('src'); video.replaceChildren();
  if(file && !trailer) { src=URL.createObjectURL(file); mediaURLs.push(src); }
  video.poster=safeURL(movie.backdrop || movie.cover,true);
  const subtitle = movie.subtitle?.size ? URL.createObjectURL(movie.subtitle) : safeURL(movie.subtitleUrl || (movie.subtitleId?'/api/files/'+movie.subtitleId:''),true);
  if(subtitle && !trailer) { if(movie.subtitle?.size) mediaURLs.push(subtitle); const track=document.createElement('track'); track.kind='subtitles';track.label='Português';track.srclang='pt';track.src=subtitle; video.append(track); }
  $('#playing').textContent=movie.title+(trailer?' · Trailer':'');$('#playerMeta').innerHTML=movieMeta(movie);$('#playerError').textContent='';updatePlayerFavorite();
  $('#createRoom').hidden=trailer;$('#watchRoom').hidden=!room;
  if($('#details').open) $('#details').close();
  if(!$('#player').open) $('#player').showModal();
  video.onloadedmetadata=()=>{
    if(!mediaInfo) $('#qualitySelect').innerHTML='<option>Original'+(video.videoHeight?' · '+video.videoHeight+'p':'')+'</option>';
    if(!trailer && !room && state[id]?.time>0) { const duration=video.duration; const time=state[id].time; video.currentTime=Number.isFinite(duration) && time>=duration-3 ? 0 : Math.max(0,time); }
    if(pendingRoomState) { const pending=pendingRoomState;pendingRoomState=null;applyRoomState(pending); }
  };
  if(serverMode && movie.fileId && !trailer){try{const info=await api('/media/'+movie.fileId);if(generation!==mediaGeneration)return;mediaInfo=info;mediaFileId=movie.fileId;const available=[...new Set([info.height,...info.qualities])].sort((a,b)=>a-b),preferred=isSafariBrowser()?info.height:preferredMediaHeight(available,info.height);$('#qualitySelect').replaceChildren(...available.map(h=>new Option(h>info.height?h+'p melhorado':h===2160?'4K (2160p)':h+'p',h)));$('#qualitySelect').value=preferred;$('#audioSelect').replaceChildren(...(info.audioTracks.length?info.audioTracks.map(t=>new Option((t.title||t.language||'Áudio')+' · '+t.index,t.index)):[new Option('Sem áudio',-1)]));$('#audioSelect').value=info.defaultAudio;$('#audioControl').hidden=false;if(isSafariBrowser()){src=`/api/hls/${movie.fileId}/${info.height}/${info.defaultAudio}/index.m3u8`;}else if(!info.directPlay||preferred!==info.height){await switchVariant();return;}}catch(e){if(generation!==mediaGeneration)return;$('#playerError').textContent=e.message;}}
  video.src=src;
  video.load(); video.play().catch(()=>{ if(room) $('#roomStatus').textContent='Toque em play para permitir a reprodução sincronizada.'; });
}
function flushProgress() {
  if(!activeMovie || activeMovie.isTrailer || !profile || !user || !$('#video').currentTime) return;
  clearTimeout(progressTimer);const video=$('#video');
  saveState(activeMovie.id,{time:video.currentTime,duration:Number.isFinite(video.duration)?video.duration:0},true);progressSavedAt=Date.now();
}
function closePlayer() { mediaGeneration++;mediaInfo=null;$('#conversionState').hidden=true;leaveRoom(); flushProgress(); applyingUntil=Date.now()+1000;$('#video').pause();$('#video').removeAttribute('src');$('#video').load();activeMovie=null;releaseMedia();if($('#player').open)$('#player').close();if(user)render(); }
$('#player').addEventListener('close',()=>{if(activeMovie)closePlayer();});
$('#video').addEventListener('error',()=>{ if(activeMovie)$('#playerError').textContent='Não foi possível reproduzir este vídeo. Verifique o link e o codec do arquivo. MP4 com H.264/AAC costuma ter maior compatibilidade.'; });
$('#video').addEventListener('timeupdate',()=>{if(Date.now()-progressSavedAt>5000 && $('#video').currentTime>0)flushProgress();});
['play','pause','seeked'].forEach(name=>$('#video').addEventListener(name,()=>{if(name==='pause' || name==='seeked')flushProgress();if(room && Date.now()>applyingUntil){clearTimeout(syncTimer);syncTimer=setTimeout(sendPlayback,160);}}));
$('#video').addEventListener('ended',()=>{flushProgress();render();});
$('#playerFavorite').onclick=()=>activeMovie && toggleFavorite(activeMovie.id);
function showConfirm(title,message,action,label='Excluir') {
  $('#confirmTitle').textContent=title;$('#confirmMessage').textContent=message;$('#confirmAction').textContent=label;
  $('#confirmAction').onclick=async()=>{ $('#confirmAction').disabled=true; try{await action();$('#confirmDialog').close();}catch(error){toast(error.message,true);}finally{$('#confirmAction').disabled=false;} };
  $('#confirmDialog').showModal();
}
async function deleteMovie(id) {
  const movie=findMovie(id);if(!movie)return;
  showConfirm('Excluir “'+movie.title+'”?','O título e seus arquivos vinculados serão removidos do catálogo. Essa ação não pode ser desfeita.',async()=>{
    if(serverMode)await api('/movies/'+encodeURIComponent(id),{method:'DELETE'});
    else await localOperation('readwrite',store=>store.delete(id));
    await loadLibrary();render();toast('Título removido do catálogo.');
  });
}
async function openProfiles() {
  $('#profileList').innerHTML=profiles.map(item=>'<button class="profile-option '+(item.id===profile.id?'active':'')+'" data-profile="'+esc(item.id)+'"><span class="avatar">'+esc(item.name.slice(0,1).toUpperCase())+'</span>'+esc(item.name)+'</button>').join('');
  if(!$('#profileDialog').open)$('#profileDialog').showModal();
}
async function selectProfile(id) {
  flushProgress();profile=profiles.find(item=>item.id===id)||profiles[0];localStorage.setItem('cineplay:profile:'+user.id,profile.id);
  await loadState();$('#profileDialog').close();showApp();render();toast('Agora assistindo como '+profile.name+'.');
}
$('#profileForm').onsubmit=async event=>{
  event.preventDefault();const name=event.target.elements.name.value.trim();if(!name)return;
  try { let next;
    if(serverMode)next=await api('/profiles',{method:'POST',body:{name}});
    else {if(profiles.some(item=>item.name===name))throw new Error('Já existe um perfil com esse nome.');next={id:name,name};profiles.push(next);localStorage.setItem('profiles',JSON.stringify(profiles.map(item=>item.name)));}
    if(serverMode)profiles.push(next);event.target.reset();await selectProfile(next.id);
  }catch(error){toast(error.message,true);}
};
$('#profileButton').onclick=openProfiles;$('#topProfile').onclick=openProfiles;
$('#logout').onclick=async()=>{try{flushProgress();closePlayer();await api('/logout',{method:'POST'});user=null;$('#profileDialog').close();$('#app').hidden=true;showAuth(false);}catch(error){toast(error.message,true);}};

function addChat(name,text) {const p=document.createElement('p'),strong=document.createElement('strong');strong.textContent=name;p.append(strong,document.createTextNode(text));$('#chatLog').append(p);while($('#chatLog').children.length>100)$('#chatLog').firstElementChild.remove();$('#chatLog').scrollTop=$('#chatLog').scrollHeight;}
function displayRoom() {
  $('#watchRoom').hidden=false;$('#roomCode').textContent=room.code;$('#roomStatus').textContent=serverMode?'Compartilhe o convite. Reprodução e chat ficam sincronizados.':'Sala local: abra o convite em outra aba deste navegador.';
  $('#chatLog').replaceChildren();const p=document.createElement('p');p.className='system-message';p.textContent='A sala está pronta. Agora é só aproveitar a companhia.';$('#chatLog').append(p);
}
async function createRoom() {
  if(!activeMovie)return;
  try {
    if(room){$('#watchRoom').hidden=!$('#watchRoom').hidden;return;}
    if(serverMode)room=await api('/rooms',{method:'POST',body:{movieId:activeMovie.id,profileId:profile.id}});
    else{const code=uid().replace(/[^a-z0-9]/gi,'').slice(-6).toUpperCase();room={code,movieId:activeMovie.id,state:{time:$('#video').currentTime,paused:$('#video').paused,updatedAt:Date.now()}};localStorage.setItem('cineplay:room:'+code,JSON.stringify(room));}
    displayRoom();connectRoom();await sendPlayback();toast('Sala criada. Compartilhe o convite.');
  }catch(error){toast(error.message,true);}
}
async function joinRoom(code) {
  code=String(code).trim().toUpperCase();if(!/^[A-Z0-9-]{4,32}$/.test(code))throw new Error('Confira o código da sala.');
  const data=serverMode?await api('/rooms/'+encodeURIComponent(code)):readJSON('cineplay:room:'+code,null);
  if(!data)throw new Error('Sala não encontrada neste navegador.');
  const movie=findMovie(data.movieId);if(!movie)throw new Error('O título desta sala não está no catálogo.');
  leaveRoom();room={...data,code:data.code||code};await playMovie(data.movieId,false,true);displayRoom();
  (data.messages||[]).forEach(message=>addChat(message.name,message.text));connectRoom();if(data.state)applyRoomState({...data.state,movieId:data.movieId});
}
function connectRoom() {
  if(serverMode){
    roomEvents=new EventSource('/api/rooms/'+encodeURIComponent(room.code)+'/events?profileId='+encodeURIComponent(profile.id));
    roomEvents.onmessage=event=>{try{const data=JSON.parse(event.data);if(data.kind==='chat')addChat(data.name,data.text);if(data.kind==='state')applyRoomState(data);if(data.kind==='presence')$('#roomStatus').textContent=data.count+' pessoa(s) na sala · Reprodução sincronizada';}catch{}};
    roomEvents.onerror=()=>{if(room)$('#roomStatus').textContent='Reconectando à sala…';};
  }else if(globalThis.BroadcastChannel){
    localRoomChannel=new BroadcastChannel('cineplay-room:'+room.code);
    localRoomChannel.onmessage=event=>{const data=event.data;if(data.kind==='chat')addChat(data.name,data.text);if(data.kind==='state')applyRoomState(data);};
  }
}
function leaveRoom() {clearTimeout(syncTimer);roomEvents?.close();roomEvents=null;localRoomChannel?.close();localRoomChannel=null;room=null;pendingRoomState=null;$('#watchRoom').hidden=true;}
function applyRoomState(data) {
  if(!room||!activeMovie||data.movieId && data.movieId!==activeMovie.id)return;
  if($('#video').readyState<1){pendingRoomState=data;return;}
  applyingUntil=Date.now()+1400;const video=$('#video');const elapsed=data.paused?0:Math.max(0,(Date.now()-Number(data.updatedAt||Date.now()))/1000);let target=Number(data.time||0)+elapsed;
  if(Number.isFinite(video.duration))target=Math.max(0,Math.min(target,video.duration-.1));if(Math.abs(video.currentTime-target)>.65)video.currentTime=target;
  if(data.paused)video.pause();else video.play().catch(()=>{$('#roomStatus').textContent='Toque em play para permitir a reprodução sincronizada.';});
}
async function sendPlayback() {
  if(!room||!activeMovie)return;
  const playback={time:$('#video').currentTime,paused:$('#video').paused,profileId:profile.id};
  try {
    if(serverMode)await api('/rooms/'+encodeURIComponent(room.code)+'/state',{method:'POST',body:playback});
    else {const data={kind:'state',...playback,movieId:activeMovie.id,updatedAt:Date.now()};localRoomChannel?.postMessage(data);localStorage.setItem('cineplay:room:'+room.code,JSON.stringify({...room,state:data}));}
  }catch(error){toast(error.message,true);}
}
$('#createRoom').onclick=createRoom;$('#leaveRoom').onclick=leaveRoom;
$('#copyRoom').onclick=async()=>{
  if(!room)return;const url=new URL(location.href);url.hash='room='+room.code;
  try{await navigator.clipboard.writeText(url.href);toast('Convite copiado.');}catch{toast('Compartilhe o código: '+room.code);}
};
$('#chatForm').onsubmit=async event=>{
  event.preventDefault();if(!room)return;const text=event.target.elements.message.value.trim();if(!text)return;
  try{if(serverMode)await api('/rooms/'+encodeURIComponent(room.code)+'/chat',{method:'POST',body:{text,profileId:profile.id}});else{addChat(profile.name,text);localRoomChannel?.postMessage({kind:'chat',name:profile.name,text});}event.target.reset();}
  catch(error){toast(error.message,true);}
};
async function loadMembers() {
  try {
    const members=await api('/users');if(!$('#memberList'))return;
    $('#memberList').innerHTML='<div class="table-wrap"><table class="admin-table"><thead><tr><th>Pessoa</th><th>Usuário</th><th>Papel</th><th></th></tr></thead><tbody>'+members.map(member=>'<tr><td>'+esc(member.name)+'</td><td>'+esc(member.username)+'</td><td>'+esc(member.role==='admin'?'Administrador':'Convidado')+'</td><td>'+(member.id!==user.id?'<button class="icon-button" data-delete-user="'+esc(member.id)+'" aria-label="Excluir acesso de '+esc(member.name)+'">'+icon('trash')+'</button>':'')+'</td></tr>').join('')+'</tbody></table></div>';
  }catch(error){if($('#memberList'))$('#memberList').textContent=error.message;}
}
function bindPageForms() {
  if ($('#sourceSearchForm')) $('#sourceSearchForm').onsubmit = event => { event.preventDefault(); sourceQuery = event.target.elements.query.value.trim(); sourcePage = 1; loadSources(); };
  if ($('#sourceProvider')) $('#sourceProvider').onchange = event => { sourceProvider = event.target.value; sourcePage = 1; sourceQuery = ''; render(); };
  if ($('#importSourcePage')) $('#importSourcePage').onclick = () => importSources(sourceItems);
  if($('#joinRoomForm'))$('#joinRoomForm').onsubmit=async event=>{event.preventDefault();$('#joinError').textContent='';try{await joinRoom(event.target.elements.code.value);}catch(error){$('#joinError').textContent=error.message;}};
  if($('#memberList'))loadMembers();
  if($('#memberForm'))$('#memberForm').onsubmit=async event=>{
    event.preventDefault();const button=$('button',event.target);button.disabled=true;$('#memberError').textContent='';
    try{await api('/users',{method:'POST',body:Object.fromEntries(new FormData(event.target))});event.target.reset();toast('Acesso criado.');await loadMembers();}
    catch(error){$('#memberError').textContent=error.message;}finally{button.disabled=false;}
  };
  if($('#settingsForm'))$('#settingsForm').onsubmit=async event=>{
    event.preventDefault();const token=event.target.elements.tmdbToken.value.trim();if(!token&&tmdbConfigured){toast('Token atual mantido.');return;}
    try{const response=await api('/settings',{method:'PUT',body:{tmdbToken:token}});tmdbConfigured=response.tmdbConfigured;event.target.reset();render();toast('Integração atualizada.');}catch(error){$('#settingsError').textContent=error.message;}
  };
}
function applyIdentification(item) {
  const form = $('#movieForm');
  for (const field of ['title','type','year','description','cover','backdrop','genre']) if(item[field]) form.elements[field].value = String(item[field]).slice(0, form.elements[field].maxLength > 0 ? form.elements[field].maxLength : 10000);
  identifiedMetadata = {attribution:item.attribution || '', license:item.license || '', licenseUrl:item.licenseUrl || '', metadataProvider:item.metadataProvider || '', metadataUrl:item.metadataUrl || ''};
  $('#identifiedPreview').innerHTML = image(item.cover,item.title) + '<div><strong>'+esc(item.title)+'</strong><p>'+esc([item.type,item.year,item.metadataProvider].filter(Boolean).join(' · '))+'</p><p>'+esc(item.description || '')+'</p></div>';
  $('#identifiedPreview').hidden = false;
}
async function identifyTitle(automatic = false) {
  const form = $('#movieForm'), filename = form.elements.file.files[0]?.name || '', query = automatic ? '' : $('#tmdbQuery').value.trim();
  if (!query && !filename) { $('#identifyStatus').textContent = 'Informe um título ou selecione um arquivo.'; return; }
  const generation = ++identifyGeneration;
  $('#tmdbSearch').disabled = true; $('#saveMovie').disabled = true; $('#tmdbResults').innerHTML = ''; $('#identifyStatus').textContent = 'Identificando título…';
  try {
    const params = new URLSearchParams({filename,query});
    if (!automatic && query) params.set('type',form.elements.type.value);
    const result = await api('/metadata/identify?'+params);
    if(generation !== identifyGeneration || !$('#editor').open) return;
    if (automatic) for(const field of ['title','type','year','season','episodeNumber']) if(result.parsed?.[field]) form.elements[field].value = result.parsed[field];
    tmdbResults = [result.match,...(result.candidates || [])].filter(Boolean);
    $('#tmdbResults').innerHTML = tmdbResults.slice(0,7).map((item,index)=>'<button type="button" data-tmdb="'+index+'">'+image(item.cover,item.title)+'<span>'+esc(item.title)+'<small>'+esc(item.type)+' · '+esc(item.year || '')+'</small></span></button>').join('');
    $('#identifyStatus').textContent = result.match ? 'Título encontrado. Confirme a opção abaixo.' : tmdbResults.length ? 'Selecione o título correto.' : 'Nenhuma correspondência confirmada. Ajuste os dados manualmente.';
    if (!tmdbResults.length) $('#manualFields').open = true;
  } catch(error) { if(generation === identifyGeneration) { $('#identifyStatus').textContent = error.message; $('#manualFields').open = true; } }
  finally { if(generation === identifyGeneration) { $('#tmdbSearch').disabled = false; $('#saveMovie').disabled = false; } }
}
$('#tmdbSearch').onclick=()=>identifyTitle();
document.addEventListener('click',async event=>{
  const target=event.target.closest('[data-close],[data-add],[data-play],[data-detail],[data-fav],[data-edit],[data-delete],[data-profile],[data-genre],[data-source],[data-admin-tab],[data-delete-user],[data-tmdb],[data-trailer],[data-import-source],[data-source-next]');
  if(!target)return;const data=target.dataset;
  try {
    if(data.close){if(data.close==='editor'&&uploading)return;if(data.close==='player')closePlayer();else $('#'+data.close).close();}
    if('add'in data)openEditor();
    if(data.play)await playMovie(data.play);
    if(data.trailer)await playMovie(data.trailer,true);
    if(data.detail)openDetails(data.detail);
    if(data.fav)await toggleFavorite(data.fav);
    if(data.edit)openEditor(data.edit);
    if(data.delete)await deleteMovie(data.delete);
    if(data.profile)await selectProfile(data.profile);
    if('genre'in data){genre=data.genre;render();}
    if(data.source)setSource(data.source);
    if (data.importSource) await importSources(sourceItems.filter(item => item.sourceId === data.importSource));
    if (data.sourceNext) { sourcePage += Number(data.sourceNext); loadSources(); }
    if(data.adminTab){adminTab=data.adminTab;render();}
    if(data.deleteUser)showConfirm('Remover este acesso?','A pessoa deixará de acessar o cinema. Seus perfis também serão removidos.',async()=>{await api('/users/'+encodeURIComponent(data.deleteUser),{method:'DELETE'});await loadMembers();toast('Acesso removido.');},'Remover acesso');
    if('tmdb'in data){const selected=tmdbResults[Number(data.tmdb)];if(selected){applyIdentification(selected);$('#tmdbResults').innerHTML='';toast('Informações importadas. Adicione o vídeo para concluir.');}}
  }catch(error){toast(error.message,true);}
});
$('#topAdd').onclick=()=>openEditor();
let searchTimer;$('#search').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{genre='';render();},120);};
window.addEventListener('hashchange',()=>route().catch(error=>toast(error.message,true)));
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushProgress();});
window.addEventListener('beforeunload',()=>{releaseMedia();roomEvents?.close();localRoomChannel?.close();});

let recentGeneration=0;
function mountRecent(){
 const generation=++recentGeneration, search=$('#search').value.trim();
 const category=search?'search':page==='home'?'trending':page==='free'?'freeMovies':page;
 if(category==='trending')return;
 if(!['trending','movies','series','anime','docs','upcoming','search','freeMovies'].includes(category))return;
 const panel=document.createElement('section');panel.className='recent-panel';
 panel.innerHTML='<div class="section-heading"><h2>'+ (category==='trending'?'Top 10 · Tendências da semana': 'Descubra títulos recentes')+'</h2></div><p class="hint">Catálogo TMDB · Não são vídeos disponíveis no Filmes da Bê.</p><div class="recent-status" role="status"></div><div class="movie-grid recent-grid"></div><button class="button secondary recent-more" hidden>Carregar mais</button><p class="hint">This product uses the TMDB API but is not endorsed or certified by TMDB. <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDB</a></p>';
 const main=$('#main');if(category==='trending'){const hero=$('.hero',main);if(hero)hero.after(panel);else main.prepend(panel);}else if(['anime','docs','upcoming','freeMovies'].includes(category)){main.innerHTML='';main.append(panel);}else {const grid=$('.movie-grid',main);if(grid)grid.before(panel);else main.append(panel);}
 const status=$('.recent-status',panel), grid=$('.recent-grid',panel), more=$('.recent-more',panel);let current=1, selected=category, requestId=0;
 if(category==='freeMovies'){const controls=document.createElement('div');controls.className='button-row';controls.innerHTML='<button class="button secondary">Filmes gratuitos</button><button class="button secondary">Séries gratuitas</button><a class="button secondary" href="#discover">Acervos para importar</a>';panel.prepend(controls);[...controls.querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>{selected=i?'freeSeries':'freeMovies';current=1;grid.replaceChildren();load();});$('.section-heading h2',panel).textContent='Onde assistir gratuitamente no Brasil';$('.hint',panel).textContent='Disponibilidade informada pelo TMDB / JustWatch. Reprodução na plataforma oficial, possivelmente com anúncios.';}
 if(!serverMode||!tmdbConfigured){status.textContent='Ative o TMDB em Administração > Integrações para preencher este catálogo automaticamente.';return;}
 async function load(){const request=++requestId;more.hidden=true;more.textContent='Carregar mais';status.textContent='Buscando títulos…';try{const data=await api('/recent?'+new URLSearchParams({section:selected,page:String(current),query:search}));if(generation!==recentGeneration||request!==requestId)return;status.textContent=data.stale?'Exibindo a última consulta disponível.':data.items.length?'Atualizado em '+new Date(data.updatedAt).toLocaleString('pt-BR'):'Nenhum título encontrado.';for(const item of (category==='trending'?data.items.slice(0,10):data.items)){const card=document.createElement('article');card.className='movie-card';card.innerHTML='<button class="card-art" aria-label="Detalhes de '+esc(item.title)+'">'+image(item.cover,item.title)+'<span class="card-label">'+(category==='freeMovies'?'OFERTA GRATUITA INFORMADA':'CATÁLOGO TMDB')+'</span></button><h3>'+esc(item.title)+'</h3><p class="hint">'+esc(item.date.slice(0,4))+' · '+(item.type==='tv'?'Série':'Filme')+' · ★ '+esc(item.rating.toFixed(1))+'</p>';$('.card-art',card).onclick=()=>recentDetails(item);grid.append(card);}current++;more.hidden=!data.hasMore||category==='trending';}catch(e){if(generation!==recentGeneration||request!==requestId)return;status.textContent=e.message;more.hidden=false;more.textContent='Tentar novamente';}}
 more.onclick=load;load();
}
async function recentDetails(item){
 const dialog=document.createElement('dialog');dialog.className='recent-dialog';dialog.innerHTML='<div class="setting-panel"><button class="button secondary recent-close">Fechar</button><h2>'+esc(item.title)+'</h2><p>'+esc(item.description||'Sinopse indisponível.')+'</p><p class="hint">Título de catálogo, sem reprodução interna.</p><div class="recent-extra">Carregando detalhes…</div><a class="button secondary" href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">Ver no TMDB</a></div>';document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());$('.recent-close',dialog).onclick=()=>dialog.close();dialog.showModal();const extra=$('.recent-extra',dialog);try{const d=await api('/recent/details?'+new URLSearchParams({type:item.type,id:String(item.id)}));extra.innerHTML='<p>Grátis ou com anúncios no Brasil: '+esc(d.freeProviders?.join(', ')||'Sem oferta gratuita informada')+'</p><p>Onde assistir no Brasil (assinatura): '+esc(d.providers.join(', ')||'Sem informação')+' · Dados JustWatch / TMDB</p>'+ (d.watchUrl&&safeURL(d.watchUrl)?'<p><a href="'+esc(safeURL(d.watchUrl))+'" target="_blank" rel="noopener noreferrer">Consultar disponibilidade</a></p>':'')+(d.trailer?'<p><a href="https://www.youtube.com/watch?v='+esc(d.trailer)+'" target="_blank" rel="noopener noreferrer">Ver trailer</a></p>':'')+d.seasons.map(s=>'<p>'+esc(s.name)+' · '+esc(s.episodes)+' episódios</p>').join('');}catch(e){extra.textContent=e.message;}}

let playableOnly=false;
function mountPlayable(){
 if(!['movies','series','anime','docs','free'].includes(page)||$('#search').value.trim())return;
 const main=$('#main'), section=document.createElement('section');section.className='setting-panel';
 const list=movies.filter(m=>!m.demo&&(m.url||m.fileId||m.file?.size)&& (page==='series'?m.type==='Série':page==='movies'?m.type==='Filme':page==='anime'?/anime|animação/i.test(m.genre):page==='docs'?/document/i.test(m.genre):true));
 section.innerHTML='<div class="section-heading"><h2>Disponíveis na sua biblioteca</h2><a href="#discover">Encontrar filmes completos</a></div><label><input type="checkbox" '+(playableOnly?'checked':'')+'> Mostrar somente títulos da biblioteca</label><p class="hint">Arquivos e links cadastrados; disponibilidade externa pode variar.</p><div class="movie-grid">'+(list.length?list.map(m=>movieCard(m)).join(''): '<p>Nenhum título completo cadastrado nesta categoria.</p>')+'</div>';
 main.prepend(section); const panel=$('.recent-panel',main);if(panel)panel.hidden=playableOnly;section.querySelector('input').onchange=e=>{playableOnly=e.target.checked;render();};
 if(playableOnly)for(const child of main.children)if(child!==section)child.hidden=true;
}
initialize();
