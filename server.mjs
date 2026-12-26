import { createRecentCatalog } from './recent-catalog.mjs';
import {probeMedia} from './media-compat.mjs';
import {qualities,encodeVariant} from './variants.mjs';
import http from 'node:http';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { discoverCatalog, resolveArchive } from './catalog-sources.mjs';

const scrypt = promisify(scryptCallback);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const GB = 1024 ** 3;
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const DIRECT_OWNER_ID = '00000000-0000-4000-8000-000000000001';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROOM_CODE = /^[A-Z2-9]{8}$/;
const MIME = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm',
  '.mkv': 'video/x-matroska', '.vtt': 'text/vtt; charset=utf-8',
  '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.pdf': 'application/pdf', '.epub': 'application/epub+zip',
};
const EXTENSIONS = { video: ['.mp4', '.m4v', '.webm', '.mkv'], subtitle: ['.vtt'], cover: ['.jpg', '.jpeg', '.png', '.webp'], book: ['.pdf', '.epub'] };
const GENRES = { 12: 'Aventura', 14: 'Fantasia', 16: 'Animação', 18: 'Drama', 27: 'Terror', 28: 'Ação', 35: 'Comédia', 36: 'História', 37: 'Faroeste', 53: 'Suspense', 80: 'Crime', 99: 'Documentário', 878: 'Ficção científica', 9648: 'Mistério', 10402: 'Música', 10749: 'Romance', 10751: 'Família', 10752: 'Guerra', 10759: 'Ação e aventura', 10762: 'Infantil', 10763: 'Notícias', 10764: 'Reality', 10765: 'Ficção científica e fantasia', 10766: 'Novela', 10767: 'Talk show', 10768: 'Guerra e política', 10770: 'Cinema TV' };
const PUBLIC_BOOKS = {
  'dom-casmurro': { title: 'Dom Casmurro', author: 'Machado de Assis', year: '1899', page: 'Anexo:Imprimir/Dom Casmurro' },
  'o-cortico': { title: 'O Cortiço', author: 'Aluísio Azevedo', year: '1890', page: 'Anexo:Imprimir/O Cortiço' },
  'memorias-postumas': { title: 'Memórias Póstumas de Brás Cubas', author: 'Machado de Assis', year: '1881', page: 'Anexo:Imprimir/Memórias Póstumas de Brás Cubas' },
  'quincas-borba': { title: 'Quincas Borba', author: 'Machado de Assis', year: '1891', page: 'Anexo:Imprimir/Quincas Borba' },
  'o-guarani': { title: 'O Guarani', author: 'José de Alencar', year: '1857', page: 'Anexo:Imprimir/O Guarani' },
  'os-lusiadas': { title: 'Os Lusíadas', author: 'Luís de Camões', year: '1572', page: 'Anexo:Imprimir/Os Lusíadas (grafia atualizada)' },
  'a-escrava-isaura': { title: 'A Escrava Isaura', author: 'Bernardo Guimarães', year: '1875', page: 'Anexo:Imprimir/A escrava Isaura' },
  'policarpo-quaresma': { title: 'Triste Fim de Policarpo Quaresma', author: 'Lima Barreto', year: '1915', page: 'Anexo:Imprimir/Triste Fim de Policarpo Quaresma' },
};
const bookTextCache = new Map();

function readableWikiText(html) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return String(html)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?\s*>/gi, '\n').replace(/<\/(p|div|h[1-6]|li|blockquote|section)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (_, code) => {
      if (code[0] === '#') { const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10); return Number.isFinite(value) ? String.fromCodePoint(value) : ''; }
      return entities[code.toLowerCase()] ?? ' ';
    })
    .replace(/\[editar\]/gi, '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n').trim();
}

class HttpError extends Error {
  constructor(status, message, headers = {}) { super(message); this.status = status; this.headers = headers; }
}
const fail = (status, message, headers) => { throw new HttpError(status, message, headers); };
const publicUser = user => ({ id: user.id, name: user.name, username: user.username, role: user.role });
const publicProfile = profile => ({ id: profile.id, name: profile.name });
const digest = value => createHash('sha256').update(value).digest('hex');
const own = (object, key) => Object.hasOwn(object, key);

function textField(value, label, max, required = false) {
  if (value === undefined || value === null) {
    if (required) fail(400, `${label} é obrigatório.`);
    return '';
  }
  if (typeof value !== 'string') fail(400, `${label} inválido.`);
  const text = value.trim();
  if ((required && !text) || text.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) fail(400, `${label} inválido.`);
  return text;
}
function usernameField(value) {
  const username = textField(value, 'Usuário', 64, true).normalize('NFKC').toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) fail(400, 'Use de 3 a 32 letras, números, pontos, hífens ou sublinhados no usuário.');
  return username;
}
function passwordField(value) {
  if (typeof value !== 'string' || value.length < 10 || value.length > 256) fail(400, 'A senha deve ter de 10 a 256 caracteres.');
  return value;
}
async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return { algorithm: 'scrypt', salt, hash: hash.toString('hex') };
}
async function verifyPassword(password, saved) {
  const salt = saved?.salt || '00000000000000000000000000000000';
  const expected = saved?.hash ? Buffer.from(saved.hash, 'hex') : Buffer.alloc(64);
  const actual = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return Boolean(saved && expected.length === actual.length && timingSafeEqual(expected, actual));
}
function seedDatabase() {
  const createdAt = new Date().toISOString();
  const demo = (title, directory, description) => ({
    id: randomUUID(), title, type: 'Filme', genre: 'Animação/Fantasia', year: 2010,
    description, cover: `https://media.w3.org/2010/05/${directory}/poster.png`,
    backdrop: `https://media.w3.org/2010/05/${directory}/poster.png`, episode: '',
    season: 0, episodeNumber: 0, url: `https://media.w3.org/2010/05/${directory}/trailer.mp4`,
    trailer: `https://media.w3.org/2010/05/${directory}/trailer.mp4`, demo: true, createdAt,
  });
  return { version: 1, users: [], profiles: [], files: {}, settings: {}, rooms: {}, books: [], movies: [
    demo('Sintel — demonstração (trailer)', 'sintel', 'Demonstração com o trailer de Sintel, animação aberta da Blender Foundation.'),
    { ...demo('Big Buck Bunny — demonstração (trailer)', 'bunny', 'Demonstração com o trailer de Big Buck Bunny, animação aberta da Blender Foundation.'), year: 2008 },
  ] };
}

export async function startServer(options = {}) {
  const authRequired = options.authRequired ?? (process.env.CINEPLAY_AUTH_REQUIRED === '1');
  const dataDir = path.resolve(options.dataDir ?? process.env.CINEPLAY_DATA_DIR ?? path.join(ROOT, '.cineplay'));
  const uploadDir = path.join(dataDir, 'uploads');
  const databasePath = path.join(dataDir, 'data.json');
  const quota = Number(options.uploadLimitBytes ?? process.env.CINEPLAY_UPLOAD_LIMIT_BYTES ?? 20 * GB);
  if (!Number.isSafeInteger(quota) || quota < 1) throw new Error('Limite de armazenamento inválido.');
  await fs.mkdir(uploadDir, { recursive: true, mode: 0o700 });
  let db;
  let writeTail = Promise.resolve();
  async function persist(next) {
    const temporary = path.join(dataDir, `data-${randomUUID()}.tmp`);
    let handle;
    try {
      handle = await fs.open(temporary, 'wx', 0o600);
      await handle.writeFile(JSON.stringify(next));
      await handle.sync();
      await handle.close(); handle = undefined;
      await fs.rename(temporary, databasePath);
    } finally {
      await handle?.close().catch(() => {});
      await fs.unlink(temporary).catch(() => {});
    }
  }
  try { db = JSON.parse(await fs.readFile(databasePath, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Não foi possível ler os dados salvos; o arquivo foi preservado.', { cause: error });
    db = seedDatabase(); await persist(db);
  }
  if (!Array.isArray(db.books)) { db.books = []; await persist(db); }
  if (db.version !== 1 || !Array.isArray(db.users) || !Array.isArray(db.profiles) || !Array.isArray(db.movies) || !Array.isArray(db.books) || !db.files || typeof db.files !== 'object' || Array.isArray(db.files) || !db.settings || !db.rooms || Object.keys(db.files).some(id => !ID.test(id))) {
    throw new Error('Formato de dados inválido; o arquivo foi preservado.');
  }
  // Uma interrupção entre gravar o binário e confirmar o JSON pode deixar um órfão.
  for (const entry of await fs.readdir(uploadDir, { withFileTypes: true })) {
    if (entry.isFile() && (/^[0-9a-f-]+\.part$/.test(entry.name) || (/^[0-9a-f-]+\.bin$/.test(entry.name) && !db.files[entry.name.slice(0, -4)]))) {
      await fs.unlink(path.join(uploadDir, entry.name));
    }
  }
  for (const entry of await fs.readdir(dataDir)) {
    if (/^data-[0-9a-f-]+\.tmp$/.test(entry)) await fs.unlink(path.join(dataDir, entry));
  }
  function mutate(operation) {
    const job = writeTail.then(async () => {
      const next = structuredClone(db);
      const result = await operation(next);
      await persist(next);
      db = next;
      return result;
    });
    writeTail = job.catch(() => {});
    return job;
  }
  // Reutiliza o dono do acervo existente ao mudar uma instalação para acesso direto.
  // Uma instalação nova não precisa de registro, senha ou entrada em users.
  function directOwner(source = db) {
    return { id: source.users.find(user => user.role === 'admin')?.id || DIRECT_OWNER_ID, name: 'Você', username: 'cineplay', role: 'admin' };
  }
  if (!authRequired && !db.profiles.some(profile => profile.userId === directOwner().id)) {
    await mutate(next => { next.profiles.push({ id: randomUUID(), userId: directOwner(next).id, name: 'Meu perfil', state: {} }); });
  }
  const variantDir=path.join(dataDir,'variants'); await fs.mkdir(variantDir,{recursive:true});
  const hlsDir=path.join(dataDir,'hls'); await fs.mkdir(hlsDir,{recursive:true});
  let variantBytes=0; const jobs=new Map(), probes=new Map(); let queue=Promise.resolve(); const controller=new AbortController();
  for(const entry of await fs.readdir(variantDir)){const f=path.join(variantDir,entry);if(!/^[a-f0-9-]+_\d+_-?\d+\.mp4$/.test(entry)||!db.files[entry.split('_')[0]])await fs.unlink(f).catch(()=>{});else{variantBytes+=(await fs.stat(f)).size;jobs.set(entry.slice(0,-4),{status:'ready',progress:100});}}
  const storageUsed = () => variantBytes+Object.values(db.files).reduce((sum, file) => sum + file.size, 0);
  function inspect(id){if(!probes.has(id))probes.set(id,probeMedia(path.join(uploadDir,id+'.bin')).catch(e=>{probes.delete(id);throw e;}));return probes.get(id);}
  function schedule(id,info,height,audio){const key=`${id}_${height}_${audio}`,target=path.join(variantDir,key+'.mp4');if(jobs.has(key)&&jobs.get(key).status!=='error')return jobs.get(key);const job={status:'queued',progress:0};jobs.set(key,job);queue=queue.then(async()=>{if(controller.signal.aborted)return;let reserve=0;try{if(!db.files[id])throw Error('Arquivo removido.');try{await fs.access(target);job.status='ready';job.progress=100;return;}catch{} reserve=Math.floor(quota-storageUsed()-incomingBytes);if(reserve<1048576)throw Error('Espaço insuficiente.');incomingBytes+=reserve;job.status='processing';const temp=target+'.part';const size=await encodeVariant(path.join(uploadDir,id+'.bin'),temp,info,height,audio,reserve,controller.signal,p=>job.progress=p);if(!db.files[id]){await fs.unlink(temp);throw Error('Arquivo removido.');}await fs.rename(temp,target);variantBytes+=size;job.status='ready';job.progress=100;}catch(e){job.status='error';job.error=e.message;}finally{incomingBytes-=reserve;}});return job;}

  const sessions = new Map();
  const attempts = new Map();
  const streams = new Map();
  let incomingBytes = 0;
  let closing = false;
  const recentCatalog = createRecentCatalog();
  const tmdbToken = () => process.env.TMDB_TOKEN?.trim() || db.settings.tmdbToken || '';
  function sessionFor(req) {
    if (!authRequired) {
      const user = directOwner();
      return { key: `direct:${user.id}`, session: { userId: user.id, expires: Infinity }, user };
    }
    const cookies = req.headers.cookie?.split(';').map(part => part.trim()) || [];
    const token = cookies.find(part => part.startsWith('cineplay_session='))?.slice('cineplay_session='.length);
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const key = digest(token);
    const session = sessions.get(key);
    if (!session || session.expires <= Date.now()) { sessions.delete(key); return null; }
    const user = db.users.find(item => item.id === session.userId);
    if (!user) { sessions.delete(key); return null; }
    return { key, session, user };
  }
  function requireUser(req, admin = false) {
    const auth = sessionFor(req);
    if (!auth) fail(401, 'Faça login para continuar.');
    if (admin && auth.user.role !== 'admin') fail(403, 'Acesso exclusivo do administrador.');
    return auth;
  }
  function cookie(req, token, maxAge = SESSION_SECONDS) {
    return `cineplay_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${(req.socket.encrypted || process.env.CINEPLAY_HTTPS_PROXY==='1') ? '; Secure' : ''}`;
  }
  function createSession(req, res, user) {
    const existing = sessionFor(req);
    if (existing) revokeSession(existing.key);
    const userSessions = [...sessions].filter(([, session]) => session.userId === user.id);
    if (userSessions.length >= 10) revokeSession(userSessions[0][0]);
    const token = randomBytes(32).toString('base64url');
    sessions.set(digest(token), { userId: user.id, expires: Date.now() + SESSION_SECONDS * 1000 });
    res.setHeader('Set-Cookie', cookie(req, token));
  }
  function revokeSession(key) {
    sessions.delete(key);
    for (const clients of streams.values()) for (const client of clients) if (client.sessionKey === key) client.res.end();
  }
  function rateKey(req, username) { return `${req.socket.remoteAddress}|${username}`; }
  function rateLimit(req, username) {
    const now = Date.now();
    const keys = [[`ip:${req.socket.remoteAddress}`, 30], [rateKey(req, username), 8]];
    for (const [key, max] of keys) {
      const value = attempts.get(key);
      if (value && value.until > now && value.count >= max) fail(429, 'Muitas tentativas. Tente novamente em alguns minutos.', { 'Retry-After': String(Math.ceil((value.until - now) / 1000)) });
    }
    return keys.map(([key]) => key);
  }
  function failedLogin(keys) {
    for (const key of keys) {
      const old = attempts.get(key);
      attempts.set(key, old && old.until > Date.now() ? { ...old, count: old.count + 1 } : { count: 1, until: Date.now() + 15 * 60 * 1000 });
    }
  }
  function checkOrigin(req) {
    if (req.headers['sec-fetch-site'] === 'cross-site') fail(403, 'Origem não permitida.');
    if (!req.headers.origin) return;
    try {
      const expected = new URL(`${(req.socket.encrypted || process.env.CINEPLAY_HTTPS_PROXY==='1') ? 'https' : 'http'}://${req.headers.host}`);
      const supplied = new URL(req.headers.origin);
      if (supplied.origin !== expected.origin || supplied.username || supplied.password || req.headers.origin === 'null') fail(403, 'Origem não permitida.');
    } catch { fail(403, 'Origem não permitida.'); }
  }
  function securityHeaders(res) {
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: blob: data:; media-src 'self' https: http: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
  }
  function json(res, status, value) {
    if (res.destroyed || res.writableEnded) return;
    const body = JSON.stringify(value);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
  }
  function empty(res) { res.writeHead(204); res.end(); }
  function method(req, allowed) {
    if (!allowed.includes(req.method)) fail(405, 'Método não permitido.', { Allow: allowed.join(', ') });
  }
  async function body(req) {
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) fail(415, 'Envie um corpo JSON com Content-Type application/json.');
    if (Number(req.headers['content-length']) > 64 * 1024) fail(413, 'JSON muito grande.');
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length;
      if (bytes > 64 * 1024) { req.resume(); fail(413, 'JSON muito grande.'); }
      chunks.push(chunk);
    }
    try {
      const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'Corpo JSON inválido.');
      return value;
    } catch (error) { if (error instanceof HttpError) throw error; fail(400, 'Corpo JSON inválido.'); }
  }
  function profileOwned(id, user, source = db) {
    const profile = source.profiles.find(item => item.id === id && item.userId === user.id);
    if (!profile) fail(404, 'Perfil não encontrado.');
    return profile;
  }
  function movieExists(id, source = db) {
    const movie = source.movies.find(item => item.id === id);
    if (!movie) fail(404, 'Filme ou série não encontrado.');
    return movie;
  }
  function fileExists(id, kind, source = db) {
    if (typeof id !== 'string' || !ID.test(id) || !own(source.files, id) || source.files[id].kind !== kind) fail(400, 'Arquivo referenciado inválido.');
    return source.files[id];
  }
  function safeURL(value, label, kind, source = db, required = false) {
    const text = textField(value, label, 4096, required);
    if (!text) return '';
    if (/[\s\\]/.test(text)) fail(400, `${label}: URL inválida.`);
    if (text.startsWith('/api/files/')) {
      if (!kind) fail(400, `${label}: use uma URL http ou https válida.`);
      const id = text.slice('/api/files/'.length);
      fileExists(id, kind, source);
      return `/api/files/${id}`;
    }
    let url;
    try { url = new URL(text); } catch { fail(400, `${label}: use uma URL http ou https válida.`); }
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) fail(400, `${label}: use uma URL http ou https válida, sem credenciais.`);
    return url.href;
  }
  function integerField(value, label, max = 100000) {
    if (value === undefined || value === null || value === '') return 0;
    if (!['number', 'string'].includes(typeof value) || !Number.isInteger(Number(value)) || Number(value) < 0 || Number(value) > max) fail(400, `${label} inválido.`);
    return Number(value);
  }
  function normalizeMovie(input, previous, source) {
    const values = { ...(previous || {}), ...input };
    const type = values.type || 'Filme';
    if (!['Filme', 'Série'].includes(type)) fail(400, 'Tipo deve ser Filme ou Série.');
    const result = {
      id: previous?.id || randomUUID(), title: textField(values.title, 'Título', 200, true), type,
      genre: textField(values.genre, 'Gênero', 200), year: integerField(values.year, 'Ano', 9999),
      description: textField(values.description, 'Descrição', 10000),
      cover: safeURL(values.cover, 'Capa', 'cover', source), backdrop: safeURL(values.backdrop, 'Imagem de fundo', 'cover', source),
      episode: textField(values.episode, 'Episódio', 200), season: integerField(values.season, 'Temporada'),
      episodeNumber: integerField(values.episodeNumber, 'Número do episódio'),
      trailer: safeURL(values.trailer, 'Trailer', 'video', source),
      sourceId: textField(values.sourceId, 'Identificador do acervo', 240),
      sourceUrl: safeURL(values.sourceUrl, 'Fonte', null, source),
      licenseUrl: safeURL(values.licenseUrl, 'Link da licença', null, source),
      license: textField(values.license, 'Licença', 200),
      attribution: textField(values.attribution, 'Créditos', 500),
      metadataProvider: textField(values.metadataProvider, 'Provedor de metadados', 100),
      metadataUrl: safeURL(values.metadataUrl, 'Fonte de metadados', null, source),
      createdAt: previous?.createdAt || new Date().toISOString(), demo: own(input, 'demo') ? input.demo === true : (previous?.demo ?? false),
    };
    const videoId = own(input, 'fileId') ? input.fileId : own(input, 'url') ? null : previous?.fileId;
    if (videoId) {
      fileExists(videoId, 'video', source);
      if (own(input, 'url') && input.url && input.url !== `/api/files/${videoId}`) fail(400, 'A URL do vídeo não corresponde ao arquivo.');
      result.fileId = videoId;
      result.url = `/api/files/${videoId}`;
    } else {
      result.url = safeURL(values.url, 'Vídeo', 'video', source, true);
      if (result.url.startsWith('/api/files/')) result.fileId = result.url.slice('/api/files/'.length);
    }
    const subtitleId = own(input, 'subtitleId') ? input.subtitleId : own(input, 'subtitleUrl') ? null : previous?.subtitleId;
    const clearSubtitle = own(input, 'subtitleId') && !input.subtitleId && !own(input, 'subtitleUrl');
    if (subtitleId) {
      fileExists(subtitleId, 'subtitle', source);
      if (own(input, 'subtitleUrl') && input.subtitleUrl && input.subtitleUrl !== `/api/files/${subtitleId}`) fail(400, 'A URL da legenda não corresponde ao arquivo.');
      result.subtitleId = subtitleId;
      result.subtitleUrl = `/api/files/${subtitleId}`;
    } else if (values.subtitleUrl && !clearSubtitle) {
      result.subtitleUrl = safeURL(values.subtitleUrl, 'Legenda', 'subtitle', source);
      if (result.subtitleUrl.startsWith('/api/files/')) result.subtitleId = result.subtitleUrl.slice('/api/files/'.length);
    }
    return result;
  }
  function normalizeBook(input, previous, source) {
    const values = { ...(previous || {}), ...input };
    const result = {
      id: previous?.id || randomUUID(), title: textField(values.title, 'Título', 200, true),
      author: textField(values.author, 'Autor', 200), description: textField(values.description, 'Descrição', 5000),
      language: textField(values.language, 'Idioma', 40), cover: safeURL(values.cover, 'Capa', 'cover', source),
      sourceUrl: safeURL(values.sourceUrl, 'Fonte', null, source), license: textField(values.license, 'Licença', 200),
      createdAt: previous?.createdAt || new Date().toISOString(),
    };
    const fileId = own(input, 'fileId') ? input.fileId : previous?.fileId;
    if (fileId) { fileExists(fileId, 'book', source); result.fileId = fileId; result.url = `/api/files/${fileId}`; }
    else result.url = safeURL(values.url, 'Livro', 'book', source, true);
    return result;
  }
  function movieFiles(movie) {
    return new Set([movie.fileId, movie.subtitleId, ...['url', 'subtitleUrl', 'cover', 'backdrop', 'trailer'].map(key => movie[key]?.startsWith('/api/files/') ? movie[key].slice('/api/files/'.length) : undefined)].filter(Boolean));
  }
  function bookFiles(book) {
    return new Set([book.fileId, ...['url', 'cover'].map(key => book[key]?.startsWith('/api/files/') ? book[key].slice('/api/files/'.length) : undefined)].filter(Boolean));
  }
  function removeUnusedFiles(source, candidates) {
    const used = new Set([...source.movies.flatMap(movie => [...movieFiles(movie)]), ...source.books.flatMap(book => [...bookFiles(book)])]);
    const removed = [];
    for (const id of candidates) if (!used.has(id) && own(source.files, id)) { delete source.files[id]; removed.push(id); }
    return removed;
  }
  async function removeBinaries(ids) { for (const id of ids) {await fs.unlink(path.join(uploadDir, `${id}.bin`)).catch(()=>{});probes.delete(id);for(const entry of await fs.readdir(variantDir)){if(entry.startsWith(id+'_')&&entry.endsWith('.mp4')){const f=path.join(variantDir,entry);try{const size=(await fs.stat(f)).size;await fs.unlink(f);variantBytes-=size;}catch{}}}for(const key of jobs.keys())if(key.startsWith(id+'_'))jobs.delete(key);} }
  function sniffFile(buffer, ext) {
    if (['.mp4', '.m4v'].includes(ext)) return buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
    if (['.webm', '.mkv'].includes(ext)) return buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    if (ext === '.png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (['.jpg', '.jpeg'].includes(ext)) return buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
    if (ext === '.webp') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    if (ext === '.vtt') return /^(?:\uFEFF)?WEBVTT(?:[ \t\r\n]|$)/.test(buffer.toString('utf8'));
    if (ext === '.pdf') return buffer.toString('ascii', 0, 5) === '%PDF-';
    if (ext === '.epub') return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
    return false;
  }
  async function upload(req, res, url, user) {
    const kind = url.searchParams.get('kind');
    if (!own(EXTENSIONS, kind)) fail(400, 'Tipo de upload inválido.');
    const name = textField(url.searchParams.get('name'), 'Nome do arquivo', 180, true);
    if (/[\\/<>:"|?*]/.test(name) || name.startsWith('.')) fail(400, 'Nome de arquivo inválido.');
    const ext = path.extname(name).toLowerCase();
    if (!EXTENSIONS[kind].includes(ext)) fail(415, 'Formato de arquivo não permitido para este tipo de upload.');
    const maxFile = kind === 'cover' ? 20 * 1024 ** 2 : kind === 'subtitle' ? 10 * 1024 ** 2 : quota;
    const available = Math.min(maxFile, quota - storageUsed() - incomingBytes);
    if (Number(req.headers['content-length']) > available || available <= 0) fail(413, 'Limite de armazenamento excedido.');
    const id = randomUUID();
    const temporary = path.join(uploadDir, `${id}.part`);
    const destination = path.join(uploadDir, `${id}.bin`);
    let handle, size = 0, prefix = Buffer.alloc(0), committed = false, moved = false;
    try {
      handle = await fs.open(temporary, 'wx', 0o600);
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        if (closing) fail(503, 'Servidor encerrando. Tente novamente.');
        if (size + chunk.length > maxFile || storageUsed() + incomingBytes + chunk.length > quota) fail(413, 'Limite de armazenamento excedido.');
        size += chunk.length; incomingBytes += chunk.length;
        if (prefix.length < 128) prefix = Buffer.concat([prefix, chunk.subarray(0, 128 - prefix.length)]);
        let offset = 0;
        while (offset < chunk.length) { const written = await handle.write(chunk, offset, chunk.length - offset); offset += written.bytesWritten; }
      }
      if (!req.complete) fail(400, 'Upload interrompido.');
      if (!size || !sniffFile(prefix, ext)) fail(415, 'Conteúdo do arquivo não corresponde ao formato informado.');
      await handle.sync(); await handle.close(); handle = undefined;
      await fs.rename(temporary, destination); moved = true;
      await mutate(next => { next.files[id] = { id, kind, name, mime: MIME[ext], size, uploadedBy: user.id, createdAt: new Date().toISOString() }; });
      committed = true;
      if(ext==='.mkv')inspect(id).then(info=>schedule(id,info,info.height,info.audioIndex??-1)).catch(()=>{});
      json(res, 201, { id, url: `/api/files/${id}` });
    } catch (error) {
      req.resume();
      if (error.code === 'ENOSPC' || error.code === 'EDQUOT') fail(507, 'Não há espaço disponível para salvar o arquivo.');
      throw error;
    } finally {
      incomingBytes -= size;
      await handle?.close().catch(() => {});
      if (!committed) await fs.unlink(moved ? destination : temporary).catch(() => {});
    }
  }
  function rangeFor(header, size) {
    if (!header) return null;
    const match = /^bytes=(\d*)-(\d*)$/.exec(header);
    const invalid = () => fail(416, 'Intervalo de bytes inválido.', { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' });
    if (!match || (!match[1] && !match[2]) || size === 0) invalid();
    let start, end;
    if (!match[1]) {
      const suffix = Number(match[2]);
      if (!Number.isSafeInteger(suffix) || suffix <= 0) invalid();
      start = Math.max(0, size - suffix); end = size - 1;
    } else {
      start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) invalid();
      end = Math.min(size - 1, end);
    }
    return { start, end };
  }
  async function serveFile(req, res, filename, mime, metadata = {}) {
    let handle;
    try { handle = await fs.open(filename, 'r'); }
    catch (error) { if (error.code === 'ENOENT' || error.code === 'ENOTDIR') fail(404, 'Arquivo não encontrado.'); throw error; }
    try {
      const stat = await handle.stat();
      if (!stat.isFile()) fail(404, 'Arquivo não encontrado.');
      const etag = `"${metadata.id || stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
      const range = (!req.headers['if-range'] || req.headers['if-range'] === etag) ? rangeFor(req.headers.range, stat.size) : null;
      const headers = { 'Content-Type': mime, 'Accept-Ranges': 'bytes', ETag: etag, 'Content-Length': range ? range.end - range.start + 1 : stat.size };
      if (range) headers['Content-Range'] = `bytes ${range.start}-${range.end}/${stat.size}`;
      if (metadata.name) headers['Content-Disposition'] = `inline; filename="arquivo${path.extname(metadata.name).toLowerCase()}"; filename*=UTF-8''${encodeURIComponent(metadata.name).replace(/['()*]/g, char => `%${char.charCodeAt(0).toString(16)}`)}`;
      res.writeHead(range ? 206 : 200, headers);
      if (req.method === 'HEAD') { res.end(); await handle.close(); handle = undefined; return; }
      const stream = handle.createReadStream(range ? { start: range.start, end: range.end, autoClose: true } : { autoClose: true });
      handle = undefined;
      res.on('close', () => stream.destroy());
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } finally { await handle?.close().catch(() => {}); }
  }
  function roomFor(code, source = db) {
    if (!ROOM_CODE.test(code) || !own(source.rooms, code)) fail(404, 'Sala não encontrada.');
    const room = source.rooms[code];
    movieExists(room.movieId, source);
    return room;
  }
  function presence(code) {
    return new Set([...(streams.get(code) || [])].map(client => client.profileId)).size;
  }
  function event(client, payload) {
    if (client.res.destroyed || client.res.writableEnded) return;
    if (client.res.writableLength > 256 * 1024) { client.res.end(); return; }
    client.res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
  function broadcast(code, payload) { for (const client of streams.get(code) || []) event(client, payload); }
  function closeRoom(code) { for (const client of streams.get(code) || []) client.res.end(); }
  function roomState(room) { return { kind: 'state', ...room.state, movieId: room.movieId }; }
  function sse(req, res, room, profile, auth) {
    const clients = streams.get(room.code) || new Set();
    if (clients.size >= 100 || [...streams.values()].reduce((sum, items) => sum + items.size, 0) >= 500) fail(429, 'Limite de conexões de salas atingido.');
    streams.set(room.code, clients);
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    req.socket.setTimeout(0);
    res.flushHeaders();
    const client = { res, profileId: profile.id, sessionKey: auth.key };
    clients.add(client);
    event(client, roomState(room));
    broadcast(room.code, { kind: 'presence', count: presence(room.code) });
    const heartbeat = setInterval(() => {
      if ((authRequired && !sessions.has(auth.key)) || auth.session.expires <= Date.now() || !db.rooms[room.code]) { res.end(); return; }
      if (res.writableLength > 256 * 1024) res.end();
      else res.write(': heartbeat\n\n');
    }, 15000);
    heartbeat.unref();
    res.on('close', () => {
      clearInterval(heartbeat); clients.delete(client);
      if (!clients.size) streams.delete(room.code);
      else broadcast(room.code, { kind: 'presence', count: presence(room.code) });
    });
  }
  async function staticFile(req, res, pathname) {
    method(req, ['GET', 'HEAD']);
    let target;
    if (pathname === '/' || pathname === '/index.html') target = path.join(ROOT, 'index.html');
    else if (pathname === '/styles.css' || pathname === '/themes.css' || pathname === '/exhibit.css' || pathname === '/gallery.css' || pathname === '/reader.css' || pathname === '/bookmark.css' || pathname === '/bookmark-art.css' || pathname === '/editorial.css' || pathname === '/extras.css' || pathname === '/extras.js' || pathname === '/mar.js' || pathname === '/estante.bundle.js' || pathname === '/oceano.bundle.js' || pathname === '/mergulho.js' || pathname === '/mergulho.css' || pathname === '/celular.css' || pathname === '/escrever.js' || pathname === '/escrever.css' || pathname === '/vida.js' || pathname === '/vida.css' || pathname === '/sw.js' || pathname === '/manifest.webmanifest' || pathname === '/app.js' || pathname === '/vercel-blob-client.js' || pathname === '/world.bundle.js' || pathname === '/pdf-reader.bundle.js' || pathname === '/pdf.worker.min.mjs') target = path.join(ROOT, pathname.slice(1));
    else if (pathname === '/reforma-industria.js') target = path.join(ROOT, 'reforma-industria.js');
    else if (pathname.startsWith('/assets/')) {
      const relative = pathname.slice('/assets/'.length);
      if (!relative || relative.split('/').some(segment => !segment || segment.startsWith('.')) || !own(MIME, path.extname(relative).toLowerCase()) || ['.html', '.js'].includes(path.extname(relative).toLowerCase())) fail(404, 'Arquivo não encontrado.');
      const base = path.join(ROOT, 'assets');
      target = path.join(base, relative);
      try { target = await fs.realpath(target); const realBase = await fs.realpath(base); if (!target.startsWith(realBase + path.sep)) fail(404, 'Arquivo não encontrado.'); }
      catch (error) { if (error instanceof HttpError) throw error; fail(404, 'Arquivo não encontrado.'); }
    } else fail(404, 'Página não encontrada.');
    // Mesmo os três nomes fixos não podem ser links para fora do projeto.
    let realTarget;
    try { realTarget = await fs.realpath(target); }
    catch { fail(404, 'Arquivo não encontrado.'); }
    if (!realTarget.startsWith(ROOT + path.sep)) fail(404, 'Arquivo não encontrado.');
    await serveFile(req, res, realTarget, MIME[path.extname(target).toLowerCase()] || 'application/octet-stream');
  }
  async function route(req, res) {
    securityHeaders(res);
    req.setTimeout(120000, () => req.destroy());
    if (closing) fail(503, 'Servidor encerrando.');
    const rawPath = (req.url || '').split('?')[0];
    let pathname;
    try { pathname = decodeURIComponent(rawPath); } catch { fail(400, 'Caminho inválido.'); }
    if (!rawPath.startsWith('/') || rawPath.startsWith('//') || /[\\\u0000-\u001f\u007f%]/.test(pathname) || pathname.split('/').some(segment => segment === '..' || segment === '.')) fail(400, 'Caminho inválido.');
    const url = new URL(req.url, 'http://localhost');
    if (pathname === '/health') { method(req, ['GET']); json(res, 200, { ok: true }); return; }
    if (!pathname.startsWith('/api/')) { await staticFile(req, res, pathname); return; }
    checkOrigin(req);
    if (!authRequired && (/^\/api\/(setup|login|logout)$/.test(pathname) || /^\/api\/users(?:\/|$)/.test(pathname))) {
      fail(409, 'Modo sem contas: o acesso já está disponível diretamente.');
    }
    if (pathname === '/api/session') {
      method(req, ['GET']);
      const currentUser = sessionFor(req)?.user;
      json(res, 200, { authRequired, setupRequired: authRequired && db.users.length === 0, user: currentUser ? publicUser(currentUser) : null, tmdbConfigured: Boolean(tmdbToken()), storage: { used: storageUsed(), limit: quota, available: Math.max(0, quota - storageUsed() - incomingBytes) } }); return;
    }
    if (pathname === '/api/setup') {
      method(req, ['POST']);
      if (db.users.length) fail(409, 'A configuração inicial já foi concluída.');
      const input = await body(req);
      const name = textField(input.name, 'Nome', 80, true), username = usernameField(input.username), password = passwordField(input.password);
      const keys = rateLimit(req, username); failedLogin(keys);
      const saved = await hashPassword(password);
      const user = await mutate(next => {
        if (next.users.length) fail(409, 'A configuração inicial já foi concluída.');
        const item = { id: randomUUID(), name, username, role: 'admin', password: saved, createdAt: new Date().toISOString() };
        next.users.push(item);
        // Preserva o perfil e o progresso de quem ativar contas após usar o modo direto.
        for (const profile of next.profiles) if (profile.userId === DIRECT_OWNER_ID) profile.userId = item.id;
        for (const room of Object.values(next.rooms)) if (room.createdBy === DIRECT_OWNER_ID) room.createdBy = item.id;
        for (const file of Object.values(next.files)) if (file.uploadedBy === DIRECT_OWNER_ID) file.uploadedBy = item.id;
        if (!next.profiles.some(profile => profile.userId === item.id)) next.profiles.push({ id: randomUUID(), userId: item.id, name: 'Meu perfil', state: {} });
        return item;
      });
      createSession(req, res, user); json(res, 201, { user: publicUser(user) }); return;
    }
    if (pathname === '/api/login') {
      method(req, ['POST']);
      const input = await body(req);
      const username = typeof input.username === 'string' ? input.username.trim().normalize('NFKC').toLowerCase().slice(0, 64) : '';
      const keys = rateLimit(req, username);
      // Contar antes de scrypt também limita tentativas concorrentes.
      failedLogin(keys);
      const user = db.users.find(item => item.username === username);
      const password = typeof input.password === 'string' && input.password.length <= 256 ? input.password : '';
      const valid = await verifyPassword(password, user?.password);
      if (!valid || !db.users.some(item => item.id === user?.id)) fail(401, 'Usuário ou senha inválidos.');
      attempts.delete(rateKey(req, username));
      const ipAttempt = attempts.get(keys[0]);
      if (ipAttempt) {
        ipAttempt.count = Math.max(0, ipAttempt.count - 1);
        if (!ipAttempt.count) attempts.delete(keys[0]);
      }
      createSession(req, res, user); json(res, 200, { user: publicUser(user) }); return;
    }
    if (pathname === '/api/logout') {
      method(req, ['POST']);
      const auth = sessionFor(req); if (auth) revokeSession(auth.key);
      res.setHeader('Set-Cookie', cookie(req, '', 0)); empty(res); return;
    }
    const auth = requireUser(req);
    if (pathname === '/api/users') {
      requireUser(req, true); method(req, ['GET', 'POST']);
      if (req.method === 'GET') { json(res, 200, db.users.map(publicUser)); return; }
      const input = await body(req);
      const name = textField(input.name, 'Nome', 80, true), username = usernameField(input.username), password = passwordField(input.password);
      const saved = await hashPassword(password);
      const user = await mutate(next => {
        if (next.users.some(item => item.username === username)) fail(409, 'Este usuário já existe.');
        if (next.users.length >= 1000) fail(409, 'Limite de usuários atingido.');
        const item = { id: randomUUID(), name, username, role: 'user', password: saved, createdAt: new Date().toISOString() };
        next.users.push(item); next.profiles.push({ id: randomUUID(), userId: item.id, name: 'Meu perfil', state: {} }); return item;
      }); json(res, 201, publicUser(user)); return;
    }
    let match;
    if ((match = /^\/api\/users\/([^/]+)$/.exec(pathname))) {
      requireUser(req, true); method(req, ['DELETE']); const id = match[1];
      if (id === auth.user.id) fail(400, 'Você não pode excluir sua própria conta.');
      const deletedRooms = await mutate(next => {
        if (!next.users.some(item => item.id === id)) fail(404, 'Usuário não encontrado.');
        next.users = next.users.filter(item => item.id !== id); next.profiles = next.profiles.filter(item => item.userId !== id);
        const codes = Object.keys(next.rooms).filter(code => next.rooms[code].createdBy === id);
        for (const code of codes) delete next.rooms[code]; return codes;
      });
      for (const [key, session] of sessions) if (session.userId === id) revokeSession(key);
      deletedRooms.forEach(closeRoom); empty(res); return;
    }
    if (pathname === '/api/movies') {
      method(req, ['GET', 'POST']);
      if (req.method === 'GET') { json(res, 200, db.movies); return; }
      requireUser(req, true); const input = await body(req);
      const movie = await mutate(next => {
        if (input.id && next.movies.some(item => item.id === input.id)) fail(409, 'Use PUT para editar um título existente.');
        if (next.movies.length >= 10000) fail(409, 'Limite de títulos atingido.');
        const item = normalizeMovie(input, null, next);
        if (item.sourceId && next.movies.some(movie => movie.sourceId === item.sourceId)) fail(409, 'Este título já está no catálogo.');
        next.movies.push(item); return item;
      }); json(res, 201, movie); return;
    }
    if ((match = /^\/api\/books\/([a-z0-9-]+)$/.exec(pathname))) {
      method(req, ['GET']);
      const id = match[1], book = PUBLIC_BOOKS[id];
      if (!book) fail(404, 'Livro não encontrado.');
      if (bookTextCache.has(id)) { json(res, 200, bookTextCache.get(id)); return; }
      let response;
      try { response = await fetch(`https://pt.wikisource.org/w/api.php?action=parse&page=${encodeURIComponent(book.page)}&prop=text&format=json&origin=*`, { signal: AbortSignal.timeout(90000), headers: { Accept: 'application/json', 'User-Agent': 'FilmesDaBe/1.0 (leitor de obras em dominio publico)' } }); }
      catch { fail(502, 'A biblioteca demorou para entregar este livro. Tente novamente.'); }
      if (!response.ok) fail(502, 'Não foi possível carregar este livro agora.');
      const data = await response.json();
      let content = readableWikiText(data?.parse?.text?.['*']);
      const firstChapter = content.search(/\n(?:CAP[IÍ]TULO\s+|CANTO\s+)?I\n\n/i);
      if (firstChapter > 0) content = content.slice(firstChapter + 1);
      if (content.length < 500) fail(502, 'O texto completo deste livro não está disponível agora.');
      const result = { id, title: book.title, author: book.author, year: book.year, content, source: 'Wikisource · domínio público' };
      bookTextCache.set(id, result); json(res, 200, result); return;
    }
    if ((match = /^\/api\/movies\/([^/]+)$/.exec(pathname))) {
      requireUser(req, true); method(req, ['PUT', 'DELETE']); const id = match[1];
      const input = req.method === 'PUT' ? await body(req) : null;
      const result = await mutate(next => {
        const previous = movieExists(id, next);
        const candidates = movieFiles(previous);
        let movie;
        if (input) {
          movie = normalizeMovie(input, previous, next);
          if (movie.sourceId && next.movies.some(other => other.id !== id && other.sourceId === movie.sourceId)) fail(409, 'Este título já está no catálogo.');
          next.movies[next.movies.findIndex(item => item.id === id)] = movie;
        }
        else {
          next.movies = next.movies.filter(item => item.id !== id);
          for (const profile of next.profiles) delete profile.state[id];
        }
        const rooms = [];
        if (!input) for (const code of Object.keys(next.rooms)) if (next.rooms[code].movieId === id) { delete next.rooms[code]; rooms.push(code); }
        return { movie, files: removeUnusedFiles(next, candidates), rooms };
      });
      await removeBinaries(result.files); result.rooms.forEach(closeRoom);
      if (result.movie) json(res, 200, result.movie); else empty(res); return;
    }
    if ((match=/^\/api\/media\/([^/]+)(?:\/(\d+)\/(-?\d+))?$/.exec(pathname))) {
      const [,id,h,a]=match; if(!ID.test(id)||db.files[id]?.kind!=='video')fail(404,'Vídeo não encontrado.');
      let info;try{info=await inspect(id);}catch(e){fail(422,e.message);}
      if(!h){method(req,['GET']);json(res,200,{height:info.height,qualities:qualities(info),audioTracks:info.audioTracks,directPlay:db.files[id].mime==='video/mp4'&&info.videoCodec==='h264'&&info.pixelFormat==='yuv420p'&&info.audioTracks.length===1&&info.audioTracks[0].codec==='aac'&&info.audioTracks[0].channels===2,defaultAudio:info.audioIndex??-1});return;}
      const height=Number(h),audio=Number(a);if(![info.height,...qualities(info)].includes(height)||!(info.audioTracks.some(t=>t.index===audio)||(!info.audioTracks.length&&audio===-1)))fail(400,'Variante inválida.');
      const target=path.join(variantDir,`${id}_${height}_${audio}.mp4`);
      if(req.method==='POST'){json(res,202,schedule(id,info,height,audio));return;}
      method(req,['GET','HEAD']);if(url.searchParams.has('status')){json(res,200,jobs.get(`${id}_${height}_${audio}`)||{status:'unknown'});return;}
      await serveFile(req,res,target,'video/mp4');return;
    }
    if ((match=/^\/api\/hls\/([^/]+)\/(\d+)\/(-?\d+)\/(index\.m3u8|segment\d{5}\.ts)$/.exec(pathname))) {
      method(req,['GET','HEAD']);const [,id,h,a,name]=match;
      if(!ID.test(id)||db.files[id]?.kind!=='video')fail(404,'Vídeo não encontrado.');
      const target=path.join(hlsDir,`${id}_${h}_${a}`,name);
      await serveFile(req,res,target,MIME[path.extname(name)]);return;
    }
    if (pathname === '/api/files') {
      requireUser(req, true); method(req, ['POST']); await upload(req, res, url, auth.user); return;
    }
    if ((match = /^\/api\/files\/([^/]+)$/.exec(pathname))) {
      method(req, ['GET', 'HEAD']); const id = match[1];
      if (!ID.test(id) || !own(db.files, id)) fail(404, 'Arquivo não encontrado.');
      await serveFile(req, res, path.join(uploadDir, `${id}.bin`), db.files[id].mime, db.files[id]); return;
    }
    if (pathname === '/api/profiles') {
      method(req, ['GET', 'POST']);
      if (req.method === 'GET') { json(res, 200, db.profiles.filter(item => item.userId === auth.user.id).map(publicProfile)); return; }
      const input = await body(req), name = textField(input.name, 'Nome do perfil', 60, true);
      const profile = await mutate(next => {
        if (authRequired && !next.users.some(item => item.id === auth.user.id)) fail(401, 'Faça login para continuar.');
        if (next.profiles.filter(item => item.userId === auth.user.id).length >= 20) fail(409, 'Limite de perfis atingido.');
        const item = { id: randomUUID(), name, userId: auth.user.id, state: {} }; next.profiles.push(item); return item;
      }); json(res, 201, publicProfile(profile)); return;
    }
    if ((match = /^\/api\/profiles\/([^/]+)\/state(?:\/([^/]+))?$/.exec(pathname))) {
      const [, profileId, movieId] = match;
      if (!movieId) { method(req, ['GET']); json(res, 200, profileOwned(profileId, auth.user).state); return; }
      method(req, ['PUT']); profileOwned(profileId, auth.user); movieExists(movieId);
      const input = await body(req);
      if (!['fav', 'time', 'duration'].some(key => own(input, key))) fail(400, 'Informe favorito ou progresso.');
      if (own(input, 'fav') && typeof input.fav !== 'boolean') fail(400, 'Favorito inválido.');
      for (const key of ['time', 'duration']) if (own(input, key) && (typeof input[key] !== 'number' || !Number.isFinite(input[key]) || input[key] < 0 || input[key] > 10 * 365 * 24 * 3600)) fail(400, 'Progresso inválido.');
      const entry = await mutate(next => {
        const profile = profileOwned(profileId, auth.user, next); movieExists(movieId, next);
        const entry = { fav: false, time: 0, duration: 0, ...(profile.state[movieId] || {}) };
        for (const key of ['fav', 'time', 'duration']) if (own(input, key)) entry[key] = input[key];
        entry.updatedAt = Date.now(); profile.state[movieId] = entry; return entry;
      }); json(res, 200, entry); return;
    }
    if (pathname === '/api/rooms') {
      method(req, ['POST']); const input = await body(req);
      const room = await mutate(next => {
        profileOwned(input.profileId, auth.user, next); movieExists(input.movieId, next);
        if (Object.keys(next.rooms).length >= 1000) fail(409, 'Limite de salas atingido.');
        if (Object.values(next.rooms).filter(item => item.createdBy === auth.user.id).length >= 50) fail(409, 'Limite de salas por usuário atingido.');
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code;
        do { code = [...randomBytes(8)].map(byte => alphabet[byte % alphabet.length]).join(''); } while (own(next.rooms, code));
        const room = { code, movieId: input.movieId, createdBy: auth.user.id, createdAt: new Date().toISOString(), state: { time: 0, paused: true, updatedAt: Date.now() }, messages: [] };
        next.rooms[code] = room; return room;
      }); json(res, 201, { code: room.code, movieId: room.movieId }); return;
    }
    if ((match = /^\/api\/rooms\/([^/]+)(?:\/(events|state|chat))?$/.exec(pathname))) {
      const code = match[1].toUpperCase(), action = match[2]; const room = roomFor(code);
      if (!action) { method(req, ['GET']); json(res, 200, { code, movieId: room.movieId, state: room.state, messages: room.messages, count: presence(code), createdAt: room.createdAt }); return; }
      if (action === 'events') { method(req, ['GET']); sse(req, res, room, profileOwned(url.searchParams.get('profileId'), auth.user), auth); return; }
      method(req, ['POST']); const input = await body(req); profileOwned(input.profileId, auth.user);
      if (action === 'state') {
        if (typeof input.time !== 'number' || !Number.isFinite(input.time) || input.time < 0 || input.time > 10 * 365 * 24 * 3600 || typeof input.paused !== 'boolean') fail(400, 'Estado de reprodução inválido.');
        const state = await mutate(next => {
          profileOwned(input.profileId, auth.user, next); const item = roomFor(code, next);
          item.state = { time: input.time, paused: input.paused, updatedAt: Math.max(Date.now(), item.state.updatedAt + 1) }; return { ...item.state };
        }); broadcast(code, { kind: 'state', ...state, movieId: room.movieId }); json(res, 200, state); return;
      }
      const text = textField(input.text, 'Mensagem', 1000, true);
      const message = await mutate(next => {
        const profile = profileOwned(input.profileId, auth.user, next); const item = roomFor(code, next);
        const message = { name: profile.name, text, createdAt: Date.now() }; item.messages.push(message); item.messages = item.messages.slice(-100); return message;
      }); broadcast(code, { kind: 'chat', ...message }); json(res, 201, message); return;
    }
    if (pathname === '/api/settings') {
      requireUser(req, true); method(req, ['GET', 'PUT']);
      if (req.method === 'PUT') {
        const input = await body(req);
        if (typeof input.tmdbToken !== 'string' || input.tmdbToken.length > 4096 || /\s/.test(input.tmdbToken.trim())) fail(400, 'Token TMDB inválido.');
        await mutate(next => { next.settings.tmdbToken = input.tmdbToken.trim(); });
      }
      json(res, 200, { tmdbConfigured: Boolean(tmdbToken()) }); return;
    }
    if (pathname === '/api/recent' || pathname === '/api/recent/details') {
      requireUser(req); method(req, ['GET']);
      try { json(res, 200, pathname.endsWith('/details') ? await recentCatalog.details(url.searchParams.get('type'),url.searchParams.get('id'),tmdbToken()) : await recentCatalog.feed(url.searchParams.get('section') || 'trending',tmdbToken(),Number(url.searchParams.get('page') || 1),url.searchParams.get('query') || '')); } catch (error) { fail(502,error.message); } return;
    }
    if (pathname === '/api/tmdb/search') {
      requireUser(req, true); method(req, ['GET']);
      const query = textField(url.searchParams.get('query'), 'Busca', 200, true);
      const token = tmdbToken(); if (!token) fail(503, 'Configure o token TMDB para pesquisar metadados.');
      const target = new URL('https://api.themoviedb.org/3/search/multi');
      target.search = new URLSearchParams({ query, language: 'pt-BR', include_adult: 'false' }).toString();
      let response, data;
      try {
        response = await fetch(target, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10000), redirect: 'error' });
        if (!response.ok) { await response.body?.cancel(); fail(502, 'Não foi possível consultar o TMDB. Verifique o token configurado.'); }
        data = await response.json();
      } catch (error) { if (error instanceof HttpError) throw error; fail(502, 'Não foi possível conectar ao TMDB. Tente novamente.'); }
      if (!Array.isArray(data.results)) fail(502, 'Resposta inválida do TMDB.');
      const image = value => typeof value === 'string' && /^\/[a-zA-Z0-9_.-]+$/.test(value) ? `https://image.tmdb.org/t/p/original${value}` : '';
      json(res, 200, data.results.filter(item => ['movie', 'tv'].includes(item.media_type)).slice(0, 20).map(item => ({
        tmdbId: item.id, title: String(item.title || item.name || '').slice(0, 200), type: item.media_type === 'tv' ? 'Série' : 'Filme',
        year: Number(String(item.release_date || item.first_air_date || '').slice(0, 4)) || 0,
        description: String(item.overview || '').slice(0, 10000), cover: image(item.poster_path), backdrop: image(item.backdrop_path),
        genre: (Array.isArray(item.genre_ids) ? item.genre_ids : []).map(id => GENRES[id]).filter(Boolean).join('/'),
      }))); return;
    }
    if (pathname === '/api/sources') {
      requireUser(req, true); method(req, ['GET']);
      try {
        const result = await discoverCatalog(url.searchParams.get('provider') ?? 'blender', url.searchParams.get('query') ?? '', Number(url.searchParams.get('page') ?? 1));
        json(res, 200, result);
      } catch (error) { fail(error.status || 502, error.message || 'Não foi possível consultar o acervo.'); }
      return;
    }
    if ((match = /^\/api\/sources\/archive\/([^/]+)$/.exec(pathname))) {
      requireUser(req, true); method(req, ['GET']);
      try { json(res, 200, await resolveArchive(match[1], url.searchParams.get('provider') ?? 'classics')); }
      catch (error) { fail(error.status || 502, error.message || 'Não foi possível consultar o acervo.'); }
      return;
    }
    if (pathname === '/api/metadata/identify') {
      requireUser(req, true); method(req, ['GET']);
      const input = {
        filename: textField(url.searchParams.get('filename'), 'Nome do arquivo', 512),
        query: textField(url.searchParams.get('query'), 'Busca', 200),
        type: textField(url.searchParams.get('type'), 'Tipo', 20),
        year: textField(url.searchParams.get('year'), 'Ano', 4),
        tmdbToken: tmdbToken(),
      };
      try {
        // Importação tardia permite iniciar enquanto o módulo opcional é preparado.
        const { identifyMedia } = await import('./metadata.mjs');
        json(res, 200, await identifyMedia(input));
      } catch (error) {
        if (error.code === 'ERR_MODULE_NOT_FOUND') fail(503, 'A identificação de mídia ainda está sendo preparada.');
        fail(error.status || 502, error.message || 'Não foi possível identificar a mídia.');
      }
      return;
    }
    fail(404, 'Rota não encontrada.');
  }
  const activeResponses = new WeakMap();
  const server = http.createServer({ maxHeaderSize: 16384, connectionsCheckingInterval: options.connectionsCheckingInterval ?? 30000 }, (req, res) => {
    const responses = activeResponses.get(req.socket) || new Set();
    responses.add(res); activeResponses.set(req.socket, responses);
    const completed = () => responses.delete(res);
    res.once('finish', completed); res.once('close', completed);
    route(req, res).catch(error => {
      if (res.headersSent) { res.destroy(); return; }
      if (res.destroyed) return;
      const status = error instanceof HttpError ? error.status : error.code === 'ECONNRESET' || error.code === 'ERR_STREAM_PREMATURE_CLOSE' ? 400 : 500;
      if (status === 500) console.error('Falha interna ao processar solicitação:', error.code || error.name);
      for (const [key, value] of Object.entries(error.headers || {})) res.setHeader(key, value);
      if (!req.complete) { res.setHeader('Connection', 'close'); req.resume(); }
      json(res, status, { error: error instanceof HttpError ? error.message : status === 400 ? 'Solicitação interrompida.' : 'Erro interno do servidor.' });
    });
  });
  server.headersTimeout = 15000; server.requestTimeout = 0; server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 50; server.maxRequestsPerSocket = 1000;
  server.on('checkContinue', (req, res) => {
    securityHeaders(res);
    json(res, 417, { error: 'Envie o arquivo sem Expect: 100-continue.' });
    req.resume();
  });
  server.on('clientError', (error, socket) => {
    console.error('[CinePlay HTTP]', JSON.stringify({ code: error.code, reason: error.reason, bytesParsed: error.bytesParsed }));
    // O Chrome abre conexões antecipadas: expiração não é erro de sintaxe.
    // Preservar 408 permite que o navegador repita em uma conexão nova.
    if (error.code === 'ECONNRESET' || !socket.writable || socket.destroyed || [...(activeResponses.get(socket) || [])].some(res => res.headersSent)) {
      socket.destroy(); return;
    }
    const status = error.code === 'ERR_HTTP_REQUEST_TIMEOUT' ? 408 : error.code === 'HPE_HEADER_OVERFLOW' ? 431 : 400;
    const message = status === 408 ? 'A solicitação HTTP expirou. Tente novamente.' : status === 431 ? 'Cabeçalhos HTTP muito grandes.' : 'Solicitação HTTP inválida.';
    const body = JSON.stringify({ error: message });
    const reason = http.STATUS_CODES[status];
    socket.end(`HTTP/1.1 ${status} ${reason}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(body)}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n${body}`, () => socket.destroy());
  });
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, session] of sessions) if (session.expires <= now) revokeSession(key);
    for (const [key, attempt] of attempts) if (attempt.until <= now) attempts.delete(key);
  }, 60000); cleanup.unref();
  const host = options.host ?? process.env.HOST ?? '0.0.0.0';
  const port = Number(options.port ?? process.env.PORT ?? 8000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) { clearInterval(cleanup); throw new Error('Porta inválida.'); }
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, () => { server.removeListener('error', reject); resolve(); }); });
  async function close() {
    if (closing) return;
    closing = true; controller.abort(); clearInterval(cleanup); await queue;
    for (const clients of streams.values()) for (const client of clients) client.res.end();
    await new Promise(resolve => {
      const timeout = setTimeout(() => server.closeAllConnections(), 5000); timeout.unref();
      server.close(() => { clearTimeout(timeout); resolve(); }); server.closeIdleConnections();
    });
    await writeTail;
  }
  return { server, close, address: server.address() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const app = await startServer();
    console.log(`CinePlay em http://${app.address.address.includes(':') ? `[${app.address.address}]` : app.address.address}:${app.address.port}`);
    let stopping = false;
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => {
      if (stopping) return; stopping = true;
      await app.close(); process.exitCode = 0;
    });
  } catch (error) { console.error('Não foi possível iniciar o CinePlay:', error.message); process.exitCode = 1; }
}
