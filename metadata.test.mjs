import test from 'node:test';
import assert from 'node:assert/strict';

let moduleNumber = 0;
const freshModule = () => import(`./metadata.mjs?test=${++moduleNumber}`);
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json' },
});

const aquamarine = {
  id: 'tt0429591',
  type: 'movie',
  name: 'Aquamarine',
  releaseInfo: '2006',
  genres: ['Comedy', 'Fantasy'],
  poster: 'https://images.metahub.space/poster/medium/tt0429591/img',
  background: 'https://images.metahub.space/background/medium/tt0429591/img',
  description: 'Duas amigas encontram uma sereia e tentam ajudá-la.',
};

function assertMetadata(value, expected = {}) {
  assert.ok(value && typeof value === 'object');
  for (const field of ['title', 'genre', 'description', 'cover', 'backdrop', 'metadataProvider', 'metadataUrl', 'attribution', 'license', 'licenseUrl']) {
    assert.equal(typeof value[field], 'string', `${field} deve ser uma string.`);
  }
  assert.ok(['Filme', 'Série'].includes(value.type));
  assert.ok(value.year === null || Number.isInteger(value.year));
  assert.ok(value.metadataProvider);
  assert.ok(value.attribution, 'A fonte deve receber crédito.');
  for (const field of ['title', 'genre', 'description']) assert.doesNotMatch(value[field], /<\/?[a-z][^>]*>/i);
  for (const [field, expectedValue] of Object.entries(expected)) assert.equal(value[field], expectedValue, field);
}

function assertResult(value) {
  assert.ok(value && typeof value === 'object');
  assert.ok(value.parsed && typeof value.parsed.title === 'string');
  assert.ok(Array.isArray(value.candidates));
  assert.ok(['tmdb', 'cinemeta', 'tvmaze', 'local'].includes(value.provider));
  assert.ok(['matched', 'candidates', 'not_found', 'unavailable', 'local'].includes(value.status));
  assert.ok(value.match === null || typeof value.match === 'object');
  for (const candidate of value.candidates) assertMetadata(candidate);
}

test('parseFilename extrai título, ano e episódios sem confundir títulos numéricos', { concurrency: false }, async () => {
  const { parseFilename } = await freshModule();
  const movie = (title, year = null) => ({ title, year, type: 'Filme', season: null, episodeNumber: null });
  const series = (title, season, episodeNumber) => ({ title, year: null, type: 'Série', season, episodeNumber });
  const cases = [
    ['Aquamarine 2006 @hepburnzyk.mkv', movie('Aquamarine', 2006)],
    ['Aquamarine.2006.[1080p.WEB-DL.x264].mkv', movie('Aquamarine', 2006)],
    ['The.Office.S02E03.1080p.WEB-DL.x264.mkv', series('The Office', 2, 3)],
    ['The_Office_1x02_720p_HDTV_x265.mkv', series('The Office', 1, 2)],
    ['1917.2019.mp4', movie('1917', 2019)],
    ['2001.A.Space.Odyssey.1968.mp4', movie('2001 A Space Odyssey', 1968)],
    ['1917.mp4', movie('1917')],
    ['2001.mp4', movie('2001')],
    ['2001.A.Space.Odyssey.mp4', movie('2001 A Space Odyssey')],
    ['unknown', movie('unknown')],
  ];
  for (const [filename, expected] of cases) assert.deepEqual(parseFilename(filename), expected, filename);
});

test('parseFilename aceita somente anos entre 1888 e o ano atual mais dois', { concurrency: false }, async () => {
  const { parseFilename } = await freshModule();
  const lastYear = new Date().getFullYear() + 2;
  assert.equal(parseFilename('Film.1888.mp4').year, 1888);
  assert.equal(parseFilename(`Film.${lastYear}.mp4`).year, lastYear);
  assert.equal(parseFilename('Film.1887.mp4').year, null);
  assert.equal(parseFilename(`Film.${lastYear + 1}.mp4`).year, null);
  assert.equal(parseFilename('Film.1887.mp4').title, 'Film 1887');
  assert.equal(parseFilename(`Film.${lastYear + 1}.mp4`).title, `Film ${lastYear + 1}`);
});

test('Aquamarine 2006 funciona sem token e completa sinopse pelo detalhe Cinemeta', { concurrency: false }, async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input);
    calls.push({ url, options });
    assert.equal(url.hostname, 'v3-cinemeta.strem.io');
    assert.equal(new Headers(options.headers).has('authorization'), false);
    if (url.pathname.startsWith('/catalog/movie/top/search=')) {
      assert.match(decodeURIComponent(url.pathname), /search=Aquamarine\.json$/);
      const { description, ...preview } = aquamarine;
      return jsonResponse({ metas: [preview] });
    }
    assert.equal(url.pathname, '/meta/movie/tt0429591.json');
    return jsonResponse({ meta: aquamarine });
  });
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'Aquamarine 2006 @hepburnzyk.mkv' });
  assertResult(result);
  assert.equal(result.status, 'matched');
  assert.equal(result.provider, 'cinemeta');
  assertMetadata(result.match, { title: 'Aquamarine', year: 2006, type: 'Filme', description: aquamarine.description });
  assert.ok(result.match.cover.startsWith('https://'));
  assert.ok(result.match.genre);
  assert.equal(calls.length, 2);
});

test('a extração local continua disponível quando todos os serviços falham', { concurrency: false }, async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Serviço indisponível'); });
  const { identifyMedia, parseFilename } = await freshModule();
  const filename = 'The.Office.S02E03.1080p.WEB-DL.x264.mkv';
  const result = await identifyMedia({ filename });
  assertResult(result);
  assert.deepEqual(result.parsed, parseFilename(filename));
  assert.equal(result.match, null);
  assert.deepEqual(result.candidates, []);
  assert.equal(result.status, 'unavailable');
});

test('TMDB tem prioridade com Bearer oficial e normaliza somente filmes e séries', { concurrency: false }, async t => {
  const token = 'test-secret-token-do-not-include-in-output';
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input);
    calls.push(url);
    assert.equal(url.origin, 'https://api.themoviedb.org');
    assert.equal(url.pathname, '/3/search/multi');
    assert.equal(url.searchParams.get('query'), 'Aquamarine');
    assert.equal(url.searchParams.get('language'), 'pt-BR');
    assert.equal(url.searchParams.get('include_adult'), 'false');
    assert.equal(new Headers(options.headers).get('authorization'), `Bearer ${token}`);
    assert.equal(url.href.includes(token), false);
    assert.equal(url.searchParams.has('api_key'), false);
    return jsonResponse({ results: [
      { id: 77, media_type: 'person', name: 'Aquamarine', known_for_department: 'Acting' },
      { id: 14191, media_type: 'movie', title: 'Aquamarine', original_title: 'Aquamarine', release_date: '2006-03-03', overview: 'Duas amigas conhecem uma sereia.', genre_ids: [35, 14], poster_path: '/aquamarine.jpg', backdrop_path: '/aquamarine-bg.jpg' },
    ] });
  });
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'Aquamarine.2006.mkv', tmdbToken: token });
  assertResult(result);
  assert.equal(result.provider, 'tmdb');
  assert.equal(result.status, 'matched');
  assertMetadata(result.match, { title: 'Aquamarine', year: 2006, type: 'Filme' });
  assert.match(result.match.cover, /^https:\/\/image\.tmdb\.org\//);
  assert.ok(result.match.genre);
  assert.equal(calls.length, 1);
  assert.equal(JSON.stringify(result).includes(token), false);
});

test('falha do TMDB recorre à Cinemeta sem encaminhar o token', { concurrency: false }, async t => {
  const hosts = [];
  const token = 'private-fallback-token';
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input);
    hosts.push(url.hostname);
    if (url.hostname === 'api.themoviedb.org') return jsonResponse({ status_message: 'Unavailable' }, 503);
    assert.equal(url.hostname, 'v3-cinemeta.strem.io');
    assert.equal(new Headers(options.headers).has('authorization'), false);
    return jsonResponse({ metas: [aquamarine] });
  });
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'Aquamarine.2006.mkv', tmdbToken: token });
  assert.equal(result.status, 'matched');
  assert.equal(result.provider, 'cinemeta');
  assert.equal(hosts[0], 'api.themoviedb.org');
  assert.ok(hosts.includes('v3-cinemeta.strem.io'));
  assert.equal(JSON.stringify(result).includes(token), false);
});

test('séries usam TVMaze e preservam temporada e episódio extraídos', { concurrency: false }, async t => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    requests++;
    assert.equal(url.origin, 'https://api.tvmaze.com');
    assert.equal(url.pathname, '/search/shows');
    assert.equal(url.searchParams.get('q'), 'The Office');
    return jsonResponse([{ score: 1, show: {
      id: 526, name: 'The Office', premiered: '2005-03-24', genres: ['Comedy'],
      summary: '<p>Uma comédia sobre um escritório.</p>',
      image: { original: 'https://static.tvmaze.com/uploads/images/original_untouched/85/213184.jpg' },
      url: 'https://www.tvmaze.com/shows/526/the-office',
    } }]);
  });
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'The.Office.S02E03.1080p.WEB-DL.x264.mkv' });
  assertResult(result);
  assert.equal(result.provider, 'tvmaze');
  assert.equal(result.status, 'matched');
  assert.equal(result.parsed.season, 2);
  assert.equal(result.parsed.episodeNumber, 3);
  assertMetadata(result.match, { title: 'The Office', type: 'Série', year: 2005 });
  assert.match(result.match.license, /CC BY-SA|Creative Commons Attribution.ShareAlike/i);
  assert.match(result.match.licenseUrl, /^https:\/\/creativecommons\.org\/licenses\/by-sa\//);
  assert.equal(requests, 1);
});

test('falha do TVMaze recorre ao catálogo de séries Cinemeta', { concurrency: false }, async t => {
  const hosts = [];
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    hosts.push(url.hostname);
    if (url.hostname === 'api.tvmaze.com') throw new Error('TVMaze indisponível');
    assert.equal(url.hostname, 'v3-cinemeta.strem.io');
    assert.match(url.pathname, /^\/catalog\/series\/top\/search=/);
    return jsonResponse({ metas: [{ ...aquamarine, id: 'tt0386676', type: 'series', name: 'The Office', releaseInfo: '2005–2013' }] });
  });
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'The.Office.S02E03.mkv' });
  assert.equal(result.status, 'matched');
  assert.equal(result.provider, 'cinemeta');
  assertMetadata(result.match, { title: 'The Office', type: 'Série', year: 2005 });
  assert.deepEqual(hosts.slice(0, 2), ['api.tvmaze.com', 'v3-cinemeta.strem.io']);
});

test('títulos ambíguos ficam como candidatos sem preenchimento automático', { concurrency: false }, async t => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ metas: [
    { ...aquamarine, id: 'tt0000001', name: 'The Thing', releaseInfo: '1982' },
    { ...aquamarine, id: 'tt0000002', name: 'The Thing', releaseInfo: '2011' },
  ] }));
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'The.Thing.mkv' });
  assertResult(result);
  assert.equal(result.match, null);
  assert.equal(result.status, 'candidates');
  assert.equal(result.candidates.length, 2);
});

test('um ano explícito divergente impede identificação automática', { concurrency: false }, async t => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ metas: [aquamarine] }));
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'Aquamarine.1980.mkv' });
  assertResult(result);
  assert.equal(result.match, null);
  assert.equal(result.status, 'candidates');
  assert.equal(result.candidates.length, 1);
});

test('query, tipo e ano de busca não alteram parsed do arquivo original', { concurrency: false }, async t => {
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    assert.match(decodeURIComponent(url.pathname), /search=Aquamarine\.json$/);
    return jsonResponse({ metas: [aquamarine] });
  });
  const { identifyMedia, parseFilename } = await freshModule();
  const filename = 'Unknown.Show.S03E04.1999.mkv';
  const result = await identifyMedia({ filename, query: 'Aquamarine', type: 'Filme', year: 2006 });
  assert.deepEqual(result.parsed, parseFilename(filename));
  assert.equal(result.status, 'matched');
  assertMetadata(result.match, { title: 'Aquamarine', type: 'Filme', year: 2006 });
});

test('respostas públicas não carregam HTML nem URLs de imagem perigosas', { concurrency: false }, async t => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ metas: [{
    ...aquamarine,
    description: '<p>Uma <strong>sereia</strong> aparece.</p><script>alert(1)</script>',
    poster: 'javascript:alert(1)',
    background: 'https://attacker.example/tracker.jpg',
  }] }));
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'Aquamarine.2006.mkv' });
  assertResult(result);
  assert.equal(result.status, 'matched');
  assertMetadata(result.match);
  assert.doesNotMatch(result.match.description, /[<>]/);
  assert.equal(result.match.cover, '');
  assert.equal(result.match.backdrop, '');
  assert.equal(JSON.stringify(result).includes('javascript:'), false);
  assert.equal(JSON.stringify(result).includes('attacker.example'), false);
});

test('resultados vazios retornam not_found com a extração local intacta', { concurrency: false }, async t => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ metas: [] }));
  const { identifyMedia, parseFilename } = await freshModule();
  const result = await identifyMedia({ filename: 'unknown.mkv' });
  assertResult(result);
  assert.equal(result.status, 'not_found');
  assert.equal(result.match, null);
  assert.deepEqual(result.candidates, []);
  assert.deepEqual(result.parsed, parseFilename('unknown.mkv'));
});

test('consultas repetidas usam cache por uma hora e renovam após expirar', { concurrency: false }, async t => {
  let requests = 0;
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    return jsonResponse({ metas: [aquamarine] });
  });
  const { identifyMedia } = await freshModule();
  const input = { filename: 'Aquamarine.2006.mkv' };
  const first = await identifyMedia(input);
  assert.equal(first.status, 'matched');
  assert.equal(requests, 1);
  now += 60 * 60 * 1000 - 1;
  const cached = await identifyMedia(input);
  assert.deepEqual(cached, first);
  assert.equal(requests, 1);
  now += 2;
  const renewed = await identifyMedia(input);
  assert.equal(renewed.status, 'matched');
  assert.equal(requests, 2);
});

test('requests usam hosts fixos, rejeitam redirects e limitam timeout a oito segundos', { concurrency: false }, async t => {
  const delays = [];
  const originalTimeout = AbortSignal.timeout.bind(AbortSignal);
  const originalSetTimeout = globalThis.setTimeout;
  t.mock.method(AbortSignal, 'timeout', delay => {
    delays.push(delay);
    return originalTimeout(delay);
  });
  t.mock.method(globalThis, 'setTimeout', (callback, delay, ...args) => {
    delays.push(delay);
    return originalSetTimeout(callback, delay, ...args);
  });
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    requests++;
    const url = new URL(input);
    assert.equal(url.origin, 'https://v3-cinemeta.strem.io');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    return jsonResponse({ metas: [aquamarine] });
  });
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'Aquamarine.2006.mkv', query: 'https://attacker.example/private' });
  assertResult(result);
  assert.ok(requests >= 1);
  assert.ok(delays.length >= 1, 'Cada request precisa de timeout.');
  assert.ok(delays.every(delay => Number.isFinite(delay) && delay > 0 && delay <= 8000));
});

test('abort de rede retorna unavailable e não perde os dados locais', { concurrency: false }, async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new DOMException('Tempo limite', 'AbortError'); });
  const { identifyMedia } = await freshModule();
  const result = await identifyMedia({ filename: 'Aquamarine.2006.mkv' });
  assert.equal(result.status, 'unavailable');
  assert.equal(result.parsed.title, 'Aquamarine');
  assert.equal(result.parsed.year, 2006);
  assert.equal(result.match, null);
});
