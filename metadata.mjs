import { createHash } from 'node:crypto';

/**
 * Metadata only: no stream, torrent, video or subtitle endpoints are queried.
 * Sources checked against their official documentation:
 * https://developer.themoviedb.org/reference/search-multi
 * https://developer.themoviedb.org/docs/authentication-application
 * https://github.com/Stremio/stremio-official-addons/blob/master/index.json
 * https://github.com/Stremio/stremio-addon-sdk/blob/master/docs/advanced.md
 * https://www.tvmaze.com/api (including Licensing and Images)
 *
 * Cinemeta is an official public catalog, not a declaration that its artwork
 * is CC-licensed. Its upstream text/artwork retain their respective rights.
 * TVMaze data is CC BY-SA; keep attribution and the source/license links.
 * The integrating UI must display these credits. TMDB also requires its logo
 * and the non-endorsement notice documented at:
 * https://developer.themoviedb.org/docs/faq
 */
const TTL = 60 * 60 * 1000;
const TIMEOUT = 8000;
const CACHE_LIMIT = 200;
const cache = new Map();
const pending = new Map();
const API_HOSTS = new Set(['api.themoviedb.org', 'v3-cinemeta.strem.io', 'api.tvmaze.com']);
const IMAGE_HOSTS = new Set(['image.tmdb.org', 'images.metahub.space', 'static.tvmaze.com']);
const GENRES = {
  12: 'Aventura', 14: 'Fantasia', 16: 'Animação', 18: 'Drama', 27: 'Terror',
  28: 'Ação', 35: 'Comédia', 36: 'História', 37: 'Faroeste', 53: 'Suspense',
  80: 'Crime', 99: 'Documentário', 878: 'Ficção científica', 9648: 'Mistério',
  10402: 'Música', 10749: 'Romance', 10751: 'Família', 10752: 'Guerra',
  10759: 'Ação e aventura', 10762: 'Infantil', 10763: 'Notícias',
  10764: 'Reality', 10765: 'Ficção científica e fantasia', 10766: 'Novela',
  10767: 'Talk show', 10768: 'Guerra e política', 10770: 'Filme para TV',
};

function plain(value, max = 6000) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  let text = String(value).slice(0, 30000);
  const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  for (let i = 0; i < 2; i++) {
    text = text.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (whole, entity) => {
      if (entity[0] !== '#') return entities[entity.toLowerCase()] ?? whole;
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '';
    });
  }
  return text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/[<>]/g, '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, max);
}

function validYear(value) {
  if (!/^\d{4}$/.test(String(value ?? ''))) return null;
  const year = Number(value);
  return year >= 1888 && year <= new Date().getFullYear() + 2 ? year : null;
}

function releaseYear(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  return validYear(String(value).match(/^\s*(\d{4})(?:\D|$)/)?.[1]);
}

function mediaType(value) {
  if (['Série', 'serie', 'series', 'tv'].includes(value)) return 'Série';
  if (['Filme', 'filme', 'movie'].includes(value)) return 'Filme';
  return null;
}

/** Unknown year/season/episode are always null; this function never uses the network. */
export function parseFilename(filename) {
  let title = typeof filename === 'string' ? filename.slice(0, 2000).split(/[\\/]/).pop() : '';
  title = title.replace(/\.(?:mkv|mp4|m4v|avi|mov|wmv|webm|mpg|mpeg|ts|m2ts|vob|flv|ogv)$/i, '')
    .replace(/@[\p{L}\p{N}_.-]+/gu, ' ')
    .replace(/\[([^\]]*)\]/g, (_, tag) => validYear(tag.trim()) ? ` ${tag.trim()} ` : ' ')
    .replace(/[._]/g, ' ');
  title = plain(title, 1000);
  const episode = /(?:^|\s)(?:s(\d{1,2})e(\d{1,3})|(\d{1,2})x(\d{1,3}))(?=\s|$)/i.exec(title);
  const season = episode ? Number(episode[1] ?? episode[3]) : null;
  const episodeNumber = episode ? Number(episode[2] ?? episode[4]) : null;
  if (episode) title = title.slice(0, episode.index);
  // A release marker starts the technical suffix, including its release group.
  const quality = /(?:^|[\s(\-])(?:\d{3,4}p|[48]k|web[ -]?(?:dl|rip)|blu[ -]?ray|b[dr]rip|hdrip|dvdrip|hdtv|remux|[xh][ -]?26[45]|hevc|av1|xvid|divx|aac(?:[ .-]?\d)?|ac3|eac3|ddp(?:\d)?|dts|hdr10\+?|dolby[ -]?vision|dual[ -]?audio)(?=$|[\s).\-])/i.exec(title);
  if (quality) title = title.slice(0, quality.index);
  title = title.replace(/[()[\]{}]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');
  let year = null;
  const suffix = /(?:\s+|(?<=\p{L}))(\d{4})$/u.exec(title);
  if (suffix && validYear(suffix[1]) && /[\p{L}\p{N}]/u.test(title.slice(0, suffix.index))) {
    year = validYear(suffix[1]);
    title = title.slice(0, suffix.index).trim();
  }
  return { title: title.slice(0, 200), year, type: episode ? 'Série' : 'Filme', season, episodeNumber };
}

function safeURL(value, hosts) {
  if (typeof value !== 'string' || value.length > 2048 || /[\s<>"'\\]/.test(value)) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.username || url.password || url.port) return '';
    return url.href;
  } catch { return ''; }
}

function image(value) { return safeURL(value, IMAGE_HOSTS); }
function imagePath(value, size) {
  return typeof value === 'string' && /^\/[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(value)
    ? `https://image.tmdb.org/t/p/${size}${value}` : '';
}
function idNumber(value) { return Number.isSafeInteger(value) && value > 0; }
function normalized(value) { return plain(value, 200).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

function similarity(left, right) {
  const a = normalized(left), b = normalized(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  // Token Dice keeps a long title containing a short query below auto-match.
  const aa = new Set(a.split(' ')), bb = new Set(b.split(' '));
  const intersection = [...aa].filter(word => bb.has(word)).length;
  return (2 * intersection) / (aa.size + bb.size);
}

async function remoteJSON(target, token = '') {
  const url = new URL(target);
  if (url.protocol !== 'https:' || !API_HOSTS.has(url.hostname) || url.username || url.password || url.port) throw new Error('Metadata unavailable');
  // Tokens are neither URL parameters nor plaintext cache keys.
  const key = `${url.href}|${token ? createHash('sha256').update(token).digest('hex') : ''}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return structuredClone(cached.data);
  if (cached) cache.delete(key);
  if (pending.has(key)) return structuredClone(await pending.get(key));
  const request = (async () => {
    const headers = { Accept: 'application/json' };
    if (token && url.hostname === 'api.themoviedb.org') headers.Authorization = `Bearer ${token}`;
    const response = await fetch(url.href, { headers, signal: AbortSignal.timeout(TIMEOUT), redirect: 'error' });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Metadata unavailable');
    }
    const data = await response.json();
    if (!data || typeof data !== 'object' || data.error) throw new Error('Metadata unavailable');
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(key, { data, expires: Date.now() + TTL });
    return data;
  })();
  pending.set(key, request);
  try { return structuredClone(await request); } finally { pending.delete(key); }
}

function tmdbItem(item) {
  const type = item?.media_type === 'movie' ? 'Filme' : item?.media_type === 'tv' ? 'Série' : null;
  if (!type || !idNumber(item.id) || item.adult === true) return null;
  const title = plain(type === 'Filme' ? item.title : item.name, 200);
  if (!title) return null;
  const aliases = [title, plain(type === 'Filme' ? item.original_title : item.original_name, 200)];
  return {
    aliases, metadata: {
      title, type, year: releaseYear(type === 'Filme' ? item.release_date : item.first_air_date),
      genre: [...new Set((Array.isArray(item.genre_ids) ? item.genre_ids : []).map(id => GENRES[id]).filter(Boolean))].join(', '),
      description: plain(item.overview), cover: imagePath(item.poster_path, 'w500'), backdrop: imagePath(item.backdrop_path, 'w1280'),
      metadataProvider: 'TMDB', metadataUrl: `https://www.themoviedb.org/${type === 'Filme' ? 'movie' : 'tv'}/${item.id}`,
      attribution: 'Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB.',
      license: 'Termos da API do TMDB; imagens pertencem aos respectivos titulares.',
      licenseUrl: 'https://www.themoviedb.org/api-terms-of-use',
    },
  };
}

function cinemetaItem(item, expectedType) {
  const type = mediaType(item?.type);
  const id = item?.imdb_id || item?.id;
  if (type !== expectedType || !/^tt\d{5,12}$/.test(id ?? '')) return null;
  const title = plain(item.name, 200);
  if (!title) return null;
  return {
    id, aliases: [title], metadata: {
      title, type, year: releaseYear(item.releaseInfo ?? item.year ?? item.released),
      genre: (Array.isArray(item.genres) ? item.genres : Array.isArray(item.genre) ? item.genre : []).slice(0, 12).map(g => plain(g, 60)).filter(Boolean).join(', '),
      description: plain(item.description), cover: image(item.poster), backdrop: image(item.background),
      metadataProvider: 'Cinemeta · Stremio', metadataUrl: `https://v3-cinemeta.strem.io/meta/${type === 'Filme' ? 'movie' : 'series'}/${id}.json`,
      attribution: 'Metadados: Cinemeta / Stremio. Textos e imagens pertencem aos respectivos titulares.',
      license: 'Catálogo público Cinemeta; sem licença aberta declarada para textos e imagens.',
      licenseUrl: '',
    },
  };
}

function tvmazeItem(item) {
  const show = item?.show;
  if (!show || !idNumber(show.id)) return null;
  const title = plain(show.name, 200);
  if (!title) return null;
  return { aliases: [title], metadata: {
    title, type: 'Série', year: releaseYear(show.premiered),
    genre: (Array.isArray(show.genres) ? show.genres : []).slice(0, 12).map(g => plain(g, 60)).filter(Boolean).join(', '),
    description: plain(show.summary), cover: image(show.image?.original) || image(show.image?.medium), backdrop: '',
    metadataProvider: 'TVMaze', metadataUrl: `https://www.tvmaze.com/shows/${show.id}`,
    attribution: 'Metadados: TVMaze — CC BY-SA 4.0; sinopse convertida para texto simples.',
    license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  } };
}

function rank(items, title, type, year) {
  const unique = new Map();
  for (const item of items) {
    if (!item || item.metadata.type !== type) continue;
    const titleScore = Math.max(...item.aliases.map(alias => similarity(title, alias)));
    if (titleScore < 0.25) continue;
    const exactYear = year !== null && item.metadata.year === year;
    const wrongYear = year !== null && item.metadata.year !== null && !exactYear;
    const score = titleScore + (exactYear ? 0.15 : 0) - (wrongYear ? 0.3 : 0);
    const key = item.metadata.metadataUrl;
    if (!unique.has(key) || unique.get(key).score < score) unique.set(key, { ...item, titleScore, score, exactYear, wrongYear });
  }
  const ranked = [...unique.values()].sort((a, b) => b.score - a.score).slice(0, 10);
  const best = ranked[0], second = ranked[1];
  // Exact normalized title, compatible year, and no close rival are required.
  const high = best && best.titleScore === 1 && !best.wrongYear
    && (year === null || best.exactYear) && (!second || best.score - second.score >= 0.1);
  return { ranked, best: high ? best : null };
}

async function search(provider, title, type, token) {
  if (provider === 'tmdb') {
    const url = new URL('https://api.themoviedb.org/3/search/multi');
    url.search = new URLSearchParams({ query: title, language: 'pt-BR', include_adult: 'false', page: '1' }).toString();
    const data = await remoteJSON(url, token);
    if (!Array.isArray(data.results)) throw new Error('Metadata unavailable');
    return data.results.slice(0, 100).map(tmdbItem).filter(Boolean);
  }
  if (provider === 'tvmaze') {
    const url = new URL('https://api.tvmaze.com/search/shows');
    url.search = new URLSearchParams({ q: title }).toString();
    const data = await remoteJSON(url);
    if (!Array.isArray(data)) throw new Error('Metadata unavailable');
    return data.slice(0, 100).map(tvmazeItem).filter(Boolean);
  }
  const kind = type === 'Filme' ? 'movie' : 'series';
  const data = await remoteJSON(`https://v3-cinemeta.strem.io/catalog/${kind}/top/search=${encodeURIComponent(title)}.json`);
  if (!Array.isArray(data.metas)) throw new Error('Metadata unavailable');
  return data.metas.slice(0, 100).map(item => cinemetaItem(item, type)).filter(Boolean);
}

/**
 * Returns { parsed, match, candidates, provider, status }.
 * parsed always describes the local filename, including during an outage.
 * Optional query/type/year override the search, never parsed.
 * status: matched | candidates | not_found | unavailable | local (no title).
 * provider: tmdb | cinemeta | tvmaze | local. candidates use the same metadata
 * fields as match, plus attribution/license/licenseUrl for source credits.
 * Empty text/image fields are ''. Missing years are null. No token is returned.
 * Every HTTP request times out within 8 s; successful responses cache for 1 h.
 */
export async function identifyMedia(options = {}) {
  const input = options && typeof options === 'object' ? options : {};
  const parsed = parseFilename(input.filename);
  const query = typeof input.query === 'string' ? parseFilename(input.query) : null;
  const title = query?.title || parsed.title;
  const type = mediaType(input.type) || (query?.type === 'Série' ? query.type : parsed.type);
  const year = validYear(input.year) ?? query?.year ?? parsed.year;
  const token = typeof input.tmdbToken === 'string' && input.tmdbToken.length <= 4096 && !/\s/.test(input.tmdbToken.trim()) ? input.tmdbToken.trim() : '';
  const local = { parsed, match: null, candidates: [], provider: 'local', status: 'local' };
  if (!normalized(title)) return local;
  const providers = [...(token ? ['tmdb'] : []), ...(type === 'Série' ? ['tvmaze'] : []), 'cinemeta'];
  let fallback = null, succeeded = false, lastProvider = 'local';
  for (const provider of providers) {
    lastProvider = provider;
    try {
      const items = await search(provider, title, type, token);
      succeeded = true;
      const result = rank(items, title, type, year);
      if (result.best) {
        let metadata = result.best.metadata;
        if (provider === 'cinemeta' && (!metadata.description || !metadata.genre)) {
          try {
            const detail = await remoteJSON(metadata.metadataUrl);
            const enriched = cinemetaItem(detail.meta, type);
            // Detail must retain the exact selected ID, title and release year.
            if (enriched?.id === result.best.id && normalized(enriched.metadata.title) === normalized(metadata.title)
                && (!metadata.year || enriched.metadata.year === metadata.year)) {
              metadata = { ...enriched.metadata, cover: enriched.metadata.cover || metadata.cover, backdrop: enriched.metadata.backdrop || metadata.backdrop };
            }
          } catch { /* A detail outage must not discard a valid catalog match. */ }
        }
        return { parsed, match: metadata, candidates: result.ranked.slice(1).map(item => item.metadata), provider, status: 'matched' };
      }
      if (!fallback && result.ranked.length) fallback = { parsed, match: null, candidates: result.ranked.map(item => item.metadata), provider, status: 'candidates' };
    } catch { /* Fall through without returning upstream errors or credentials. */ }
  }
  return fallback || { ...local, provider: lastProvider, status: succeeded ? 'not_found' : 'unavailable' };
}
