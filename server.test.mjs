import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer as createCineplayServer } from './server.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const adminPassword = 'Senha-segura-admin-123!';
const memberPassword = 'Senha-segura-membro-123!';

async function startServer(dataDir, authRequired = true) {
  const child = spawn(process.execPath, [join(root, 'server.mjs')], {
    cwd: root,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: '0',
      CINEPLAY_DATA_DIR: dataDir,
      CINEPLAY_UPLOAD_LIMIT_BYTES: '1024',
      CINEPLAY_AUTH_REQUIRED: authRequired ? '1' : '',
      TMDB_TOKEN: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let output = '';
  try {
    const origin = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(`Servidor não iniciou. ${output}`)), 15_000);
      const finished = () => clearTimeout(timeout);
      const capture = chunk => {
        output = `${output}${chunk}`.slice(-12_000);
        const address = output.match(/http:\/\/(?:127\.0\.0\.1|localhost|0\.0\.0\.0):(\d+)/);
        if (address && Number(address[1]) > 0) {
          finished();
          resolve(`http://127.0.0.1:${address[1]}`);
        }
      };
      child.stdout.on('data', capture);
      child.stderr.on('data', capture);
      child.once('error', error => { finished(); reject(error); });
      child.once('exit', (code, signal) => {
        finished();
        reject(new Error(`Servidor encerrou (${code ?? signal}). ${output}`));
      });
    });
    return { child, origin };
  } catch (error) {
    child.kill();
    throw error;
  }
}

async function stopServer(server) {
  if (!server || server.child.exitCode !== null || server.child.signalCode !== null) return;
  const ended = once(server.child, 'exit');
  server.child.kill();
  const timeout = setTimeout(() => server.child.kill('SIGKILL'), 3000);
  try { await ended; } finally { clearTimeout(timeout); }
}

function cookieFrom(response) {
  const header = response.headers.get('set-cookie');
  assert.ok(header, 'Login deve devolver cookie de sessão.');
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Strict/i);
  assert.match(header, /Path=\//i);
  return header.split(';', 1)[0];
}

function ok(result) {
  assert.ok(result.response.ok, `Esperado sucesso, recebido ${result.response.status}: ${JSON.stringify(result.data)}`);
  return result.data;
}

function error(result, statuses) {
  assert.ok([].concat(statuses).includes(result.response.status), `Status inesperado: ${result.response.status}: ${JSON.stringify(result.data)}`);
  assert.equal(typeof result.data?.error, 'string');
  assert.ok(result.data.error.length > 0);
  assert.equal('stack' in result.data, false);
}

function publicUser(value) {
  assert.equal(typeof value.id, 'string');
  assert.equal(typeof value.name, 'string');
  assert.equal(typeof value.username, 'string');
  assert.ok(['admin', 'user'].includes(value.role));
  for (const name of Object.keys(value)) assert.doesNotMatch(name, /password|hash|salt|token/i);
  return value;
}

function mp4(size = 96) {
  const bytes = Buffer.alloc(size, 0x61);
  bytes.writeUInt32BE(24, 0);
  bytes.write('ftypisom', 4, 'ascii');
  bytes.writeUInt32BE(0, 12);
  bytes.write('isommp42', 16, 'ascii');
  return bytes;
}

async function jsonFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const values = await Promise.all(entries.map(async entry => {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) return jsonFiles(file);
    return entry.name.endsWith('.json') ? [await readFile(file, 'utf8')] : [];
  }));
  return values.flat();
}

test('backend CinePlay: autenticação, isolamento, catálogo, arquivos, salas e persistência', { timeout: 90_000 }, async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'cineplay-test-'));
  let server;
  let adminCookie;
  let aliceCookie;
  let bobCookie;
  let admin;
  let alice;
  let bob;
  let aliceProfile;
  let bobProfile;
  let demos;
  let movie;
  let uploadedVideo;
  let uploadedCover;
  let uploadedSubtitle;

  async function api(path, { method = 'GET', cookie, body, headers = {} } = {}) {
    const requestHeaders = { ...headers };
    if (cookie) requestHeaders.Cookie = cookie;
    if (!['GET', 'HEAD'].includes(method) && !Object.hasOwn(requestHeaders, 'Origin')) requestHeaders.Origin = server.origin;
    if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
    const response = await fetch(`${server.origin}${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data;
    try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
    return { response, data };
  }

  async function upload(kind, name, bytes, contentType, cookie = adminCookie) {
    const response = await fetch(`${server.origin}/api/files?kind=${kind}&name=${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { Cookie: cookie, Origin: server.origin, 'Content-Type': contentType },
      body: bytes,
    });
    return { response, data: await response.json() };
  }

  async function login(username, password) {
    const result = await api('/api/login', { method: 'POST', body: { username, password } });
    publicUser(ok(result).user);
    return cookieFrom(result.response);
  }

  const movieInput = overrides => ({
    title: 'Filme de teste',
    type: 'Filme',
    genre: 'Drama',
    year: '2025',
    description: 'Um vídeo cadastrado para os testes do catálogo.',
    cover: 'https://example.com/poster.png',
    backdrop: 'https://example.com/backdrop.jpg',
    episode: '',
    season: '',
    episodeNumber: '',
    url: 'https://example.com/video.mp4',
    trailer: '',
    ...overrides,
  });

  try {
    server = await startServer(dataDir);

    await t.test('início público, rotas protegidas e cabeçalhos seguros', async () => {
      const health = ok(await api('/health'));
      assert.deepEqual(health, { ok: true });
      const session = ok(await api('/api/session'));
      assert.equal(session.setupRequired, true);
      assert.equal(session.user, null);
      assert.equal(session.tmdbConfigured, false);
      for (const path of ['/api/users', '/api/movies', '/api/profiles', '/api/files/inexistente']) {
        error(await api(path), 401);
      }
      const index = await fetch(`${server.origin}/`);
      assert.equal(index.status, 200);
      assert.equal(index.headers.get('x-content-type-options'), 'nosniff');
      const csp = index.headers.get('content-security-policy');
      assert.ok(csp);
      assert.match(csp, /script-src\s+'self'/);
      assert.match(csp, /style-src\s+'self'/);
      assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
      for (const path of ['/server.mjs', '/server.test.mjs', '/README.txt', '/.cineplay/db.json', '/.env']) {
        const response = await fetch(`${server.origin}${path}`);
        assert.equal(response.status, 404, `Arquivo privado exposto: ${path}`);
        await response.arrayBuffer();
      }
    });

    await t.test('setup único, credenciais verificadas e proteção de Origin', async () => {
      error(await api('/api/setup', {
        method: 'POST', headers: { Origin: 'https://site-externo.invalid' },
        body: { name: 'Administrador', username: 'adminteste', password: adminPassword },
      }), 403);
      error(await api('/api/setup', {
        method: 'POST', body: { name: 'Administrador', username: 'adminteste', password: '123' },
      }), 400);
      const attempts = await Promise.all([0, 1].map(() => api('/api/setup', {
        method: 'POST', body: { name: 'Administrador', username: 'adminteste', password: adminPassword },
      })));
      assert.equal(attempts.filter(result => result.response.ok).length, 1, 'Só um setup concorrente pode criar administrador.');
      const setup = attempts.find(result => result.response.ok);
      error(attempts.find(result => !result.response.ok), 409);
      admin = publicUser(ok(setup).user);
      assert.equal(admin.role, 'admin');
      adminCookie = cookieFrom(setup.response);
      const session = ok(await api('/api/session', { cookie: adminCookie }));
      assert.equal(session.setupRequired, false);
      assert.equal(session.user.id, admin.id);
      error(await api('/api/setup', {
        method: 'POST', body: { name: 'Outro', username: 'outroadmin', password: adminPassword },
      }), 409);
      error(await api('/api/login', {
        method: 'POST', body: { username: 'adminteste', password: 'senha-incorreta' },
      }), 401);
      error(await api('/api/login', {
        method: 'POST', headers: { Origin: 'null' },
        body: { username: 'adminteste', password: adminPassword },
      }), 403);
      adminCookie = await login('adminteste', adminPassword);
      const malformed = await fetch(`${server.origin}/api/login`, {
        method: 'POST', headers: { Origin: server.origin, 'Content-Type': 'application/json' }, body: '{',
      });
      error({ response: malformed, data: await malformed.json() }, 400);
    });

    await t.test('administração de usuários e restrições de permissão', async () => {
      for (const [username, name] of [['alice', 'Alice'], ['bob', 'Bob']]) {
        const result = ok(await api('/api/users', {
          method: 'POST', cookie: adminCookie, body: { username, name, password: memberPassword },
        }));
        const user = publicUser(result.user ?? result);
        assert.equal(user.role, 'user');
        if (username === 'alice') alice = user; else bob = user;
      }
      aliceCookie = await login('alice', memberPassword);
      bobCookie = await login('bob', memberPassword);
      const users = ok(await api('/api/users', { cookie: adminCookie }));
      assert.ok(Array.isArray(users));
      assert.equal(users.length, 3);
      users.forEach(publicUser);
      error(await api('/api/users', {
        method: 'POST', cookie: adminCookie,
        body: { username: 'alice', name: 'Duplicada', password: memberPassword },
      }), 409);
      error(await api(`/api/users/${admin.id}`, { method: 'DELETE', cookie: adminCookie }), [400, 409]);
      error(await api('/api/users', { cookie: aliceCookie }), 403);
      error(await api('/api/users', {
        method: 'POST', cookie: aliceCookie, body: { username: 'invasor', name: 'Invasor', password: memberPassword },
      }), 403);
      error(await api(`/api/users/${bob.id}`, { method: 'DELETE', cookie: aliceCookie }), 403);
      error(await api('/api/users', {
        method: 'POST', cookie: adminCookie, headers: { Origin: 'https://site-externo.invalid' },
        body: { username: 'csrf', name: 'CSRF', password: memberPassword },
      }), 403);
    });

    await t.test('demonstrações honestas e progresso isolado por dono do perfil', async () => {
      demos = ok(await api('/api/movies', { cookie: adminCookie }));
      assert.equal(demos.length, 2);
      assert.deepEqual(demos.map(item => item.url).sort(), [
        'https://media.w3.org/2010/05/bunny/trailer.mp4',
        'https://media.w3.org/2010/05/sintel/trailer.mp4',
      ].sort());
      for (const demo of demos) {
        assert.equal(demo.demo, true);
        assert.match(demo.genre, /Animação|Fantasia/);
        assert.ok(['Filme', 'Série'].includes(demo.type));
      }
      const aliceProfiles = ok(await api('/api/profiles', { cookie: aliceCookie }));
      const bobProfiles = ok(await api('/api/profiles', { cookie: bobCookie }));
      assert.equal(aliceProfiles.length, 1);
      assert.equal(bobProfiles.length, 1);
      assert.equal(aliceProfiles[0].name, 'Meu perfil');
      assert.equal(bobProfiles[0].name, 'Meu perfil');
      assert.notEqual(aliceProfiles[0].id, bobProfiles[0].id);
      aliceProfile = ok(await api('/api/profiles', { method: 'POST', cookie: aliceCookie, body: { name: 'Perfil Alice' } }));
      bobProfile = ok(await api('/api/profiles', { method: 'POST', cookie: bobCookie, body: { name: 'Perfil Bob' } }));
      assert.equal(aliceProfile.name, 'Perfil Alice');
      assert.deepEqual(ok(await api(`/api/profiles/${aliceProfile.id}/state`, { cookie: aliceCookie })), {});
      const entry = ok(await api(`/api/profiles/${aliceProfile.id}/state/${demos[0].id}`, {
        method: 'PUT', cookie: aliceCookie, body: { fav: true, time: 12.5, duration: 120 },
      }));
      assert.equal(entry.fav, true);
      assert.equal(entry.time, 12.5);
      assert.equal(entry.duration, 120);
      assert.ok(entry.updatedAt);
      const updated = ok(await api(`/api/profiles/${aliceProfile.id}/state/${demos[0].id}`, {
        method: 'PUT', cookie: aliceCookie, body: { fav: false },
      }));
      assert.equal(updated.fav, false);
      assert.equal(updated.time, 12.5);
      error(await api(`/api/profiles/${aliceProfile.id}/state`, { cookie: bobCookie }), [403, 404]);
      error(await api(`/api/profiles/${aliceProfile.id}/state/${demos[0].id}`, {
        method: 'PUT', cookie: bobCookie, body: { fav: true, time: 99 },
      }), [403, 404]);
      assert.deepEqual(ok(await api(`/api/profiles/${bobProfile.id}/state`, { cookie: bobCookie })), {});
      for (const body of [{ time: -1 }, { duration: -1 }, { fav: 'sim' }]) {
        error(await api(`/api/profiles/${aliceProfile.id}/state/${demos[0].id}`, {
          method: 'PUT', cookie: aliceCookie, body,
        }), 400);
      }
      error(await api(`/api/profiles/${aliceProfile.id}/state/inexistente`, {
        method: 'PUT', cookie: aliceCookie, body: { fav: true },
      }), 404);
    });

    await t.test('CRUD do catálogo e rejeição de URLs perigosas', async () => {
      error(await api('/api/movies', { method: 'POST', cookie: aliceCookie, body: movieInput() }), 403);
      for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,teste', '/server.mjs', '/api/files/../server.mjs', 'https://usuario:senha@example.com/video.mp4']) {
        error(await api('/api/movies', { method: 'POST', cookie: adminCookie, body: movieInput({ url }) }), 400);
      }
      error(await api('/api/movies', {
        method: 'POST', cookie: adminCookie, body: movieInput({ cover: 'javascript:alert(1)' }),
      }), 400);
      movie = ok(await api('/api/movies', { method: 'POST', cookie: adminCookie, body: movieInput() }));
      movie = movie.movie ?? movie;
      assert.equal(typeof movie.id, 'string');
      assert.equal(movie.title, 'Filme de teste');
      const changed = ok(await api(`/api/movies/${movie.id}`, {
        method: 'PUT', cookie: adminCookie, body: movieInput({ title: 'Filme atualizado', type: 'Série', season: '1', episodeNumber: '2' }),
      }));
      assert.equal((changed.movie ?? changed).title, 'Filme atualizado');
      const list = ok(await api('/api/movies', { cookie: aliceCookie }));
      assert.equal(list.find(item => item.id === movie.id).title, 'Filme atualizado');
      error(await api(`/api/movies/${movie.id}`, { method: 'DELETE', cookie: bobCookie }), 403);
    });

    await t.test('editar demonstração respeita demo explícito e preserva valor omitido', async () => {
      const changedResult = ok(await api(`/api/movies/${demos[0].id}`, {
        method: 'PUT', cookie: adminCookie,
        body: { demo: false, url: 'https://example.com/substituto.mp4' },
      }));
      const changed = changedResult.movie ?? changedResult;
      assert.equal(changed.demo, false);
      assert.equal(changed.url, 'https://example.com/substituto.mp4');
      const listed = ok(await api('/api/movies', { cookie: adminCookie }));
      assert.equal(listed.find(item => item.id === demos[0].id).demo, false);
      const preservedResult = ok(await api(`/api/movies/${demos[1].id}`, {
        method: 'PUT', cookie: adminCookie, body: { description: 'Descrição da demonstração atualizada.' },
      }));
      assert.equal((preservedResult.movie ?? preservedResult).demo, true);
      ok(await api(`/api/movies/${demos[0].id}`, {
        method: 'PUT', cookie: adminCookie, body: { demo: true, url: demos[0].url },
      }));
      ok(await api(`/api/movies/${demos[1].id}`, {
        method: 'PUT', cookie: adminCookie, body: { description: demos[1].description },
      }));
    });

    await t.test('upload autenticado, MIME, HEAD, intervalos e limite de armazenamento', async () => {
      const bytes = mp4();
      uploadedVideo = ok(await upload('video', 'teste.mp4', bytes, 'video/mp4'));
      assert.equal(typeof uploadedVideo.id, 'string');
      assert.equal(uploadedVideo.url, `/api/files/${uploadedVideo.id}`);
      error(await api(uploadedVideo.url), 401);
      const complete = await fetch(`${server.origin}${uploadedVideo.url}`, { headers: { Cookie: aliceCookie } });
      assert.equal(complete.status, 200);
      assert.match(complete.headers.get('content-type'), /^video\/mp4/);
      assert.deepEqual(Buffer.from(await complete.arrayBuffer()), bytes);
      const head = await fetch(`${server.origin}${uploadedVideo.url}`, { method: 'HEAD', headers: { Cookie: adminCookie } });
      assert.equal(head.status, 200);
      assert.equal(Number(head.headers.get('content-length')), bytes.length);
      assert.equal((await head.arrayBuffer()).byteLength, 0);
      for (const [range, begin, end] of [['bytes=0-9', 0, 9], ['bytes=-7', bytes.length - 7, bytes.length - 1], ['bytes=10-', 10, bytes.length - 1]]) {
        const response = await fetch(`${server.origin}${uploadedVideo.url}`, { headers: { Cookie: bobCookie, Range: range } });
        assert.equal(response.status, 206);
        assert.equal(response.headers.get('content-range'), `bytes ${begin}-${end}/${bytes.length}`);
        assert.equal(response.headers.get('accept-ranges'), 'bytes');
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes.subarray(begin, end + 1));
      }
      const unsatisfiable = await fetch(`${server.origin}${uploadedVideo.url}`, { headers: { Cookie: adminCookie, Range: `bytes=${bytes.length}-` } });
      assert.equal(unsatisfiable.status, 416);
      assert.equal(unsatisfiable.headers.get('content-range'), `bytes */${bytes.length}`);
      assert.equal(typeof (await unsatisfiable.json()).error, 'string');
      error(await upload('video', 'arquivo.exe', bytes, 'application/octet-stream'), [400, 415]);
      error(await upload('video', '../fora.mp4', bytes, 'video/mp4'), 400);
      error(await upload('video', 'falso.mp4', Buffer.from('nao e um video'), 'video/mp4'), [400, 415]);
      error(await upload('video', 'grande.mp4', mp4(2048), 'video/mp4'), 413);
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5j8AAAAASUVORK5CYII=', 'base64');
      uploadedCover = ok(await upload('cover', 'capa.png', png, 'image/png'));
      uploadedSubtitle = ok(await upload('subtitle', 'legenda.vtt', Buffer.from('WEBVTT\n\n00:00.000 --> 00:01.000\nOlá\n'), 'text/vtt'));
      const subtitle = await fetch(`${server.origin}${uploadedSubtitle.url}`, { headers: { Cookie: adminCookie } });
      assert.match(subtitle.headers.get('content-type'), /^text\/vtt/);
      assert.match(await subtitle.text(), /^WEBVTT/);
      error(await api('/api/files/%2e%2e%2fserver.mjs', { cookie: adminCookie }), [400, 404]);
      error(await api('/api/files/%2e%2e%5cserver.mjs', { cookie: adminCookie }), [400, 404]);
      error(await upload('cover', 'outra.png', png, 'image/png', aliceCookie), 403);
      await new Promise(resolve => {
        const request = httpRequest(`${server.origin}/api/files?kind=video&name=abortado.mp4`, {
          method: 'POST', headers: { Cookie: adminCookie, Origin: server.origin, 'Content-Type': 'video/mp4' },
        });
        request.on('error', () => {});
        request.once('close', resolve);
        request.write(mp4(600));
        setTimeout(() => request.destroy(), 100);
      });
      // A segunda gravação só cabe na quota se o upload interrompido liberou seus bytes.
      await new Promise(resolve => setTimeout(resolve, 100));
      const afterAbort = ok(await upload('video', 'depois-do-abort.mp4', mp4(600), 'video/mp4'));
      assert.equal(typeof afterAbort.id, 'string');
    });

    await t.test('arquivos referenciados são validados e compartilhamento é preservado', async () => {
      error(await api('/api/movies', {
        method: 'POST', cookie: adminCookie, body: movieInput({ url: '', fileId: 'inexistente' }),
      }), [400, 404]);
      error(await api('/api/movies', {
        method: 'POST', cookie: adminCookie, body: movieInput({ url: '', fileId: uploadedCover.id }),
      }), 400);
      const fileMovie = title => movieInput({ title, url: '', fileId: uploadedVideo.id, subtitleId: uploadedSubtitle.id, cover: uploadedCover.url });
      const resultA = ok(await api('/api/movies', { method: 'POST', cookie: adminCookie, body: fileMovie('Upload A') }));
      const resultB = ok(await api('/api/movies', { method: 'POST', cookie: adminCookie, body: fileMovie('Upload B') }));
      const a = resultA.movie ?? resultA;
      const b = resultB.movie ?? resultB;
      assert.equal(a.url, uploadedVideo.url);
      assert.equal(a.subtitleUrl, uploadedSubtitle.url);
      const clearedResult = ok(await api(`/api/movies/${a.id}`, {
        method: 'PUT', cookie: adminCookie, body: { subtitleUrl: '' },
      }));
      const cleared = clearedResult.movie ?? clearedResult;
      assert.ok(!cleared.subtitleId);
      assert.ok(!cleared.subtitleUrl);
      const stillReferenced = await fetch(`${server.origin}${uploadedSubtitle.url}`, { headers: { Cookie: adminCookie } });
      assert.equal(stillReferenced.status, 200, 'O outro filme ainda referencia a legenda.');
      await stillReferenced.arrayBuffer();
      const restoredResult = ok(await api(`/api/movies/${a.id}`, {
        method: 'PUT', cookie: adminCookie, body: { subtitleId: uploadedSubtitle.id },
      }));
      assert.equal((restoredResult.movie ?? restoredResult).subtitleUrl, uploadedSubtitle.url);
      ok(await api(`/api/movies/${a.id}`, { method: 'DELETE', cookie: adminCookie }));
      const preserved = await fetch(`${server.origin}${uploadedVideo.url}`, { headers: { Cookie: adminCookie } });
      assert.equal(preserved.status, 200);
      await preserved.arrayBuffer();
      const preservedCover = await fetch(`${server.origin}${uploadedCover.url}`, { headers: { Cookie: adminCookie } });
      assert.equal(preservedCover.status, 200);
      await preservedCover.arrayBuffer();
      ok(await api(`/api/movies/${b.id}`, { method: 'DELETE', cookie: adminCookie }));
      error(await api(uploadedVideo.url, { cookie: adminCookie }), 404);
      error(await api(uploadedSubtitle.url, { cookie: adminCookie }), 404);
    });

    await t.test('salas autenticadas: presença SSE, sincronização, chat e dono do perfil', async () => {
      error(await api('/api/rooms', { method: 'POST', cookie: bobCookie, body: { movieId: movie.id, profileId: aliceProfile.id } }), [403, 404]);
      error(await api('/api/rooms', { method: 'POST', cookie: aliceCookie, body: { movieId: 'inexistente', profileId: aliceProfile.id } }), 404);
      const room = ok(await api('/api/rooms', { method: 'POST', cookie: aliceCookie, body: { movieId: movie.id, profileId: aliceProfile.id } }));
      assert.equal(typeof room.code, 'string');
      assert.equal(room.movieId, movie.id);
      const roomPath = `/api/rooms/${encodeURIComponent(room.code)}`;
      const snapshot = ok(await api(roomPath, { cookie: bobCookie }));
      assert.equal(snapshot.movieId, movie.id);
      assert.equal(typeof snapshot.state.paused, 'boolean');
      assert.ok(Array.isArray(snapshot.messages));
      error(await api(roomPath), 401);
      error(await api(`${roomPath}/events?profileId=${aliceProfile.id}`, { cookie: bobCookie }), [403, 404]);
      const controller = new AbortController();
      const events = await fetch(`${server.origin}${roomPath}/events?profileId=${bobProfile.id}`, {
        headers: { Cookie: bobCookie }, signal: controller.signal,
      });
      assert.equal(events.status, 200);
      assert.match(events.headers.get('content-type'), /^text\/event-stream/);
      const reader = events.body.getReader();
      let pending = '';
      const decoder = new TextDecoder();
      async function nextEvent(kind, matches = () => true) {
        const deadline = setTimeout(() => controller.abort(new Error(`Evento SSE ${kind} não recebido.`)), 5000);
        try {
          for (;;) {
            const separator = pending.match(/\r?\n\r?\n/);
            if (separator) {
              const frame = pending.slice(0, separator.index);
              pending = pending.slice(separator.index + separator[0].length);
              const payload = frame.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
              if (payload) {
                const event = JSON.parse(payload);
                if (event.kind === kind && matches(event)) return event;
              }
              continue;
            }
            const chunk = await reader.read();
            assert.equal(chunk.done, false, 'Conexão SSE encerrou prematuramente.');
            pending += decoder.decode(chunk.value, { stream: true });
          }
        } finally { clearTimeout(deadline); }
      }
      try {
        const presence = await nextEvent('presence');
        assert.equal(presence.count, 1);
        const secondController = new AbortController();
        const second = await fetch(`${server.origin}${roomPath}/events?profileId=${aliceProfile.id}`, {
          headers: { Cookie: aliceCookie }, signal: secondController.signal,
        });
        try {
          assert.equal(second.status, 200);
          assert.equal((await nextEvent('presence', event => event.count === 2)).count, 2);
        } finally {
          secondController.abort();
          await second.body.cancel().catch(() => {});
        }
        assert.equal((await nextEvent('presence', event => event.count === 1)).count, 1);
        ok(await api(`${roomPath}/state`, {
          method: 'POST', cookie: aliceCookie, body: { time: 30.75, paused: false, profileId: aliceProfile.id },
        }));
        const state = await nextEvent('state', event => event.time === 30.75);
        assert.equal(state.time, 30.75);
        assert.equal(state.paused, false);
        assert.equal(state.movieId, movie.id);
        assert.ok(state.updatedAt);
        const current = ok(await api(roomPath, { cookie: bobCookie }));
        assert.equal(current.state.updatedAt, state.updatedAt);
        ok(await api(`${roomPath}/chat`, {
          method: 'POST', cookie: bobCookie, body: { text: 'Olá, sala!', profileId: bobProfile.id },
        }));
        const chat = await nextEvent('chat');
        assert.equal(chat.name, 'Perfil Bob');
        assert.equal(chat.text, 'Olá, sala!');
        assert.ok(chat.createdAt);
        const messages = ok(await api(roomPath, { cookie: aliceCookie })).messages;
        assert.equal(messages.at(-1).text, 'Olá, sala!');
        error(await api(`${roomPath}/state`, {
          method: 'POST', cookie: bobCookie, body: { time: 44, paused: true, profileId: aliceProfile.id },
        }), [403, 404]);
        error(await api(`${roomPath}/state`, {
          method: 'POST', cookie: aliceCookie, body: { time: -5, paused: false, profileId: aliceProfile.id },
        }), 400);
        error(await api(`${roomPath}/chat`, {
          method: 'POST', cookie: aliceCookie, body: { text: '   ', profileId: aliceProfile.id },
        }), 400);
      } finally {
        controller.abort();
        await reader.cancel().catch(() => {});
      }
    });

    await t.test('configuração TMDB protege segredo e exige administrador', async () => {
      assert.equal(ok(await api('/api/settings', { cookie: adminCookie })).tmdbConfigured, false);
      error(await api('/api/settings', { cookie: aliceCookie }), 403);
      error(await api('/api/settings', { method: 'PUT', cookie: aliceCookie, body: { tmdbToken: 'invasor' } }), 403);
      error(await api('/api/tmdb/search?query=sintel', { cookie: aliceCookie }), 403);
      error(await api('/api/tmdb/search?query=sintel', { cookie: adminCookie }), [400, 503]);
      const secret = 'token-secreto-apenas-para-teste';
      const result = await api('/api/settings', { method: 'PUT', cookie: adminCookie, body: { tmdbToken: secret } });
      ok(result);
      assert.doesNotMatch(JSON.stringify(result.data) ?? '', new RegExp(secret));
      const settings = ok(await api('/api/settings', { cookie: adminCookie }));
      assert.equal(settings.tmdbConfigured, true);
      assert.equal('tmdbToken' in settings, false);
      assert.equal(ok(await api('/api/session', { cookie: aliceCookie })).tmdbConfigured, true);
      ok(await api('/api/settings', { method: 'PUT', cookie: adminCookie, body: { tmdbToken: '' } }));
      assert.equal(ok(await api('/api/settings', { cookie: adminCookie })).tmdbConfigured, false);
    });

    await t.test('fontes locais exigem administrador e créditos permanecem sem duplicar a obra', async () => {
      error(await api('/api/sources?provider=blender'), 401);
      error(await api('/api/sources?provider=blender', { cookie: aliceCookie }), 403);
      const catalog = ok(await api('/api/sources?provider=blender', { cookie: adminCookie }));
      assert.equal(catalog.provider, 'blender');
      assert.equal(typeof catalog.label, 'string');
      assert.ok(Array.isArray(catalog.items));
      assert.equal(typeof catalog.total, 'number');
      assert.equal(catalog.page, 1);
      assert.equal(typeof catalog.hasMore, 'boolean');
      const noMatch = ok(await api('/api/sources?provider=blender&query=nenhuma-obra-com-este-nome-643763', { cookie: adminCookie }));
      assert.deepEqual(noMatch.items, []);
      for (const path of [
        '/api/sources?provider=inexistente', '/api/sources?provider=blender&page=0',
        '/api/sources?provider=blender&page=1.5', '/api/sources?provider=blender&page=101',
        '/api/sources/archive/%40identificador-invalido?provider=classics',
        '/api/sources/archive/identificador-offline?provider=inexistente',
      ]) error(await api(path, { cookie: adminCookie }), 400);
      error(await api('/api/sources/archive/%40invalido?provider=classics', { cookie: aliceCookie }), 403);
      const credits = {
        sourceId: 'teste-offline:creditos', sourceUrl: 'https://example.com/fonte',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', license: 'CC BY 4.0',
        attribution: 'Créditos preservados do criador de teste.',
      };
      const importedResult = ok(await api('/api/movies', {
        method: 'POST', cookie: adminCookie, body: movieInput({ title: 'Obra com créditos', ...credits }),
      }));
      const imported = importedResult.movie ?? importedResult;
      for (const [key, value] of Object.entries(credits)) assert.equal(imported[key], value);
      const updatedResult = ok(await api(`/api/movies/${imported.id}`, {
        method: 'PUT', cookie: adminCookie, body: { title: 'Obra com créditos atualizada' },
      }));
      const updated = updatedResult.movie ?? updatedResult;
      for (const [key, value] of Object.entries(credits)) assert.equal(updated[key], value);
      const saved = ok(await api('/api/movies', { cookie: adminCookie })).find(item => item.id === imported.id);
      for (const [key, value] of Object.entries(credits)) assert.equal(saved[key], value);
      error(await api('/api/movies', {
        method: 'POST', cookie: adminCookie, body: movieInput({ title: 'Cópia da mesma obra', ...credits }),
      }), 409);
      error(await api(`/api/movies/${movie.id}`, {
        method: 'PUT', cookie: adminCookie, body: { sourceId: credits.sourceId },
      }), 409);
      for (const invalid of [
        { sourceId: 'a'.repeat(241) }, { sourceUrl: 'javascript:alert(1)' },
        { licenseUrl: 'file:///etc/passwd' }, { license: 'a'.repeat(201) }, { attribution: 'a'.repeat(501) },
      ]) {
        error(await api('/api/movies', {
          method: 'POST', cookie: adminCookie,
          body: movieInput({ ...credits, sourceId: 'teste-offline:invalido', ...invalid }),
        }), 400);
      }
    });

    await t.test('logins corretos consecutivos não são bloqueados pelo rate limit', async () => {
      for (let index = 0; index < 31; index++) bobCookie = await login('bob', memberPassword);
      assert.equal(ok(await api('/api/session', { cookie: bobCookie })).user.id, bob.id);
    });

    await t.test('logout revoga sessão e tentativas de login sofrem rate limit', async () => {
      const logout = await api('/api/logout', { method: 'POST', cookie: aliceCookie });
      ok(logout);
      assert.equal(ok(await api('/api/session', { cookie: aliceCookie })).user, null);
      error(await api('/api/profiles', { cookie: aliceCookie }), 401);
      let limited = false;
      for (let index = 0; index < 20; index++) {
        const result = await api('/api/login', {
          method: 'POST', body: { username: 'usuario-que-nao-existe', password: 'senha-incorreta' },
        });
        if (result.response.status === 429) {
          error(result, 429);
          limited = true;
          break;
        }
        error(result, 401);
      }
      assert.equal(limited, true, 'Login precisa limitar tentativas repetidas.');
    });

    await t.test('reinício preserva usuários, catálogo e progresso sem senhas em texto puro', async () => {
      await stopServer(server);
      server = await startServer(dataDir);
      const session = ok(await api('/api/session'));
      assert.equal(session.setupRequired, false);
      adminCookie = await login('adminteste', adminPassword);
      aliceCookie = await login('alice', memberPassword);
      const movies = ok(await api('/api/movies', { cookie: adminCookie }));
      assert.equal(movies.find(item => item.id === movie.id).title, 'Filme atualizado');
      const profiles = ok(await api('/api/profiles', { cookie: aliceCookie }));
      assert.ok(profiles.some(profile => profile.id === aliceProfile.id));
      const state = ok(await api(`/api/profiles/${aliceProfile.id}/state`, { cookie: aliceCookie }));
      assert.equal(state[demos[0].id].time, 12.5);
      assert.equal(state[demos[0].id].fav, false);
      const persisted = (await jsonFiles(dataDir)).join('\n');
      assert.ok(persisted.length > 0);
      assert.equal(persisted.includes(adminPassword), false);
      assert.equal(persisted.includes(memberPassword), false);
      assert.match(persisted, /scrypt/i);
    });

    await t.test('excluir usuário revoga acesso e catálogo vazio não recria demonstrações', async () => {
      bobCookie = await login('bob', memberPassword);
      ok(await api(`/api/users/${bob.id}`, { method: 'DELETE', cookie: adminCookie }));
      error(await api('/api/profiles', { cookie: bobCookie }), 401);
      error(await api('/api/login', { method: 'POST', body: { username: 'bob', password: memberPassword } }), 401);
      const movies = ok(await api('/api/movies', { cookie: adminCookie }));
      for (const item of movies) ok(await api(`/api/movies/${item.id}`, { method: 'DELETE', cookie: adminCookie }));
      assert.deepEqual(ok(await api('/api/movies', { cookie: adminCookie })), []);
      await stopServer(server);
      server = await startServer(dataDir);
      adminCookie = await login('adminteste', adminPassword);
      assert.deepEqual(ok(await api('/api/movies', { cookie: adminCookie })), []);
      assert.equal(ok(await api('/api/session', { cookie: adminCookie })).setupRequired, false);
    });
  } finally {
    await stopServer(server);
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('modo padrão sem contas: identidade local, mídia, salas e progresso persistente', { timeout: 30_000 }, async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'cineplay-local-test-'));
  let server;
  async function api(path, { method = 'GET', body, headers = {} } = {}) {
    const requestHeaders = { ...headers };
    if (!['GET', 'HEAD'].includes(method) && !Object.hasOwn(requestHeaders, 'Origin')) requestHeaders.Origin = server.origin;
    if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
    const response = await fetch(`${server.origin}${path}`, {
      method, headers: requestHeaders, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { response, data: text ? JSON.parse(text) : undefined };
  }
  try {
    server = await startServer(dataDir, false);
    const session = ok(await api('/api/session'));
    assert.equal(session.authRequired, false);
    assert.equal(session.setupRequired, false);
    assert.equal(session.user.name, 'Você');
    assert.equal(session.user.role, 'admin');
    assert.equal(typeof session.user.id, 'string');
    const movies = ok(await api('/api/movies'));
    assert.equal(movies.length, 2);
    const initialProfiles = ok(await api('/api/profiles'));
    assert.ok(initialProfiles.some(profile => profile.name === 'Meu perfil'));
    const profile = ok(await api('/api/profiles', { method: 'POST', body: { name: 'Perfil local' } }));
    const progressPath = `/api/profiles/${profile.id}/state/${movies[0].id}`;
    const progress = ok(await api(progressPath, { method: 'PUT', body: { fav: true, time: 9.25, duration: 60 } }));
    assert.equal(progress.fav, true);
    assert.equal(progress.time, 9.25);
    const uploadResponse = await fetch(`${server.origin}/api/files?kind=video&name=local.mp4`, {
      method: 'POST', headers: { Origin: server.origin, 'Content-Type': 'video/mp4' }, body: mp4(),
    });
    const uploaded = ok({ response: uploadResponse, data: await uploadResponse.json() });
    const video = await fetch(`${server.origin}${uploaded.url}`);
    assert.equal(video.status, 200);
    assert.deepEqual(Buffer.from(await video.arrayBuffer()), mp4());
    const room = ok(await api('/api/rooms', { method: 'POST', body: { movieId: movies[0].id, profileId: profile.id } }));
    const roomPath = `/api/rooms/${room.code}`;
    assert.equal(ok(await api(roomPath)).movieId, movies[0].id);
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 3000);
    let reader;
    try {
      const response = await fetch(`${server.origin}${roomPath}/events?profileId=${profile.id}`, { signal: controller.signal });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /^text\/event-stream/);
      reader = response.body.getReader();
      let pending = '';
      const decoder = new TextDecoder();
      let event;
      while (!event) {
        const chunk = await reader.read();
        assert.equal(chunk.done, false);
        pending += decoder.decode(chunk.value, { stream: true });
        const data = pending.match(/(?:^|\r?\n)data:\s*([^\r\n]+)/);
        if (data) event = JSON.parse(data[1]);
      }
      assert.ok(['presence', 'state'].includes(event.kind));
      ok(await api(`${roomPath}/state`, { method: 'POST', body: { time: 8.5, paused: false, profileId: profile.id } }));
      ok(await api(`${roomPath}/chat`, { method: 'POST', body: { text: 'Mensagem local', profileId: profile.id } }));
      const snapshot = ok(await api(roomPath));
      assert.equal(snapshot.state.time, 8.5);
      assert.equal(snapshot.messages.at(-1).text, 'Mensagem local');
    } finally {
      clearTimeout(deadline);
      controller.abort();
      await reader?.cancel().catch(() => {});
    }
    error(await api('/api/profiles', {
      method: 'POST', headers: { Origin: 'https://site-externo.invalid' }, body: { name: 'Origem indevida' },
    }), 403);
    const credentials = { name: 'Conta indevida', username: 'contateste', password: adminPassword };
    error(await api('/api/setup', { method: 'POST', body: credentials }), 409);
    error(await api('/api/login', { method: 'POST', body: credentials }), 409);
    error(await api('/api/users'), 409);
    error(await api('/api/users', { method: 'POST', body: credentials }), 409);
    assert.deepEqual(JSON.parse(await readFile(join(dataDir, 'data.json'), 'utf8')).users, []);
    await stopServer(server);
    server = await startServer(dataDir, false);
    const restartedSession = ok(await api('/api/session'));
    assert.equal(restartedSession.user.id, session.user.id);
    assert.equal(restartedSession.authRequired, false);
    assert.equal(restartedSession.setupRequired, false);
    const persistedProfiles = ok(await api('/api/profiles'));
    assert.ok(persistedProfiles.some(item => item.id === profile.id && item.name === 'Perfil local'));
    const state = ok(await api(`/api/profiles/${profile.id}/state`));
    assert.equal(state[movies[0].id].fav, true);
    assert.equal(state[movies[0].id].time, 9.25);
    assert.deepEqual(JSON.parse(await readFile(join(dataDir, 'data.json'), 'utf8')).users, []);
  } finally {
    await stopServer(server);
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('parser HTTP diferencia timeout, cabeçalho excessivo e sintaxe inválida sem afetar sessões', { timeout: 10_000 }, async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'cineplay-http-test-'));
  let app;
  try {
    app = await createCineplayServer({
      dataDir, host: '127.0.0.1', port: 0, authRequired: false, connectionsCheckingInterval: 20,
    });
    app.server.headersTimeout = 80;
    const authority = `127.0.0.1:${app.address.port}`;
    async function rawRequest(payload, bodyChunks = []) {
      return new Promise((resolve, reject) => {
        const socket = connect(app.address.port, '127.0.0.1');
        let response = '';
        const timers = [];
        socket.setTimeout(2000, () => socket.destroy(new Error('Resposta HTTP não recebida no prazo.')));
        socket.once('connect', () => {
          socket.write(payload);
          for (const { delay, bytes } of bodyChunks) {
            if (!delay) socket.write(bytes);
            else timers.push(setTimeout(() => { if (!socket.destroyed) socket.write(bytes); }, delay));
          }
        });
        socket.once('close', () => timers.forEach(clearTimeout));
        socket.on('data', chunk => { response += chunk; });
        socket.once('error', reject);
        socket.once('end', () => resolve(response));
      });
    }
    const timedOut = await rawRequest(`GET /api/session HTTP/1.1\r\nHost: ${authority}\r\nX-Incompleto:`);
    assert.match(timedOut, /^HTTP\/1\.1 408 /);
    const oversized = await rawRequest(`GET /api/session HTTP/1.1\r\nHost: ${authority}\r\nX-Grande: ${'a'.repeat(17_000)}\r\n\r\n`);
    assert.match(oversized, /^HTTP\/1\.1 431 /);
    const malformed = await rawRequest(`GET /api/session HTTP/1.1\r\nHost: ${authority}\r\nCabecalho Invalido: valor\r\n\r\n`);
    assert.match(malformed, /^HTTP\/1\.1 400 /);
    for (const response of [timedOut, oversized, malformed]) {
      const body = response.slice(response.indexOf('\r\n\r\n') + 4);
      assert.equal(typeof JSON.parse(body).error, 'string');
    }
    const videoBytes = mp4();
    const uploadHeaders = [
      'POST /api/files?kind=video&name=upload-lento.mp4 HTTP/1.1', `Host: ${authority}`,
      `Origin: http://${authority}`, 'Content-Type: video/mp4',
      `Content-Length: ${videoBytes.length}`, 'Connection: close', '', '',
    ].join('\r\n');
    const slowUpload = await rawRequest(uploadHeaders, [
      { delay: 0, bytes: videoBytes.subarray(0, 32) },
      { delay: 120, bytes: videoBytes.subarray(32, 64) },
      { delay: 240, bytes: videoBytes.subarray(64) },
    ]);
    assert.match(slowUpload, /^HTTP\/1\.1 201 /, 'headersTimeout não pode interromper o corpo do upload.');
    const uploaded = JSON.parse(slowUpload.slice(slowUpload.indexOf('\r\n\r\n') + 4));
    const storedVideo = await fetch(`http://${authority}${uploaded.url}`);
    assert.equal(storedVideo.status, 200);
    assert.deepEqual(Buffer.from(await storedVideo.arrayBuffer()), videoBytes);
    const healthy = await fetch(`http://${authority}/api/session`);
    assert.equal(healthy.status, 200);
    assert.equal((await healthy.json()).authRequired, false);
  } finally {
    await app?.close();
    await rm(dataDir, { recursive: true, force: true });
  }
});
