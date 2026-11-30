import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createLocalServer } from './server.ts';

test('static server serves only published files and rejects traversal, symlinks and writes', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'sonic3-web-server-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const directory of ['web/public', 'dist/web', 'content', 'docs']) {
    await mkdir(join(root, directory), { recursive: true });
  }
  await writeFile(join(root, 'web/public/index.html'), '<!doctype html><title>Local page</title>');
  await writeFile(join(root, 'web/public/styles.css'), 'body { color: white; }');
  await writeFile(join(root, 'dist/web/main.js'), 'export const ready = true;');
  await writeFile(join(root, 'dist/web/main.js.map'), 'private source map');
  await writeFile(join(root, 'dist/web/private.test.js'), 'private test');
  await writeFile(join(root, 'content/registry.json'), '{"version":1}');
  await mkdir(join(root, 'content/characters/ghost'), { recursive: true });
  await mkdir(join(root, 'docs/specs/characters/ghost'), { recursive: true });
  await writeFile(join(root, 'content/characters/ghost/ghost-normal.png'), 'synthetic');
  await writeFile(join(root, 'docs/specs/characters/ghost/ghost.json'), '{"frames":[]}');
  await writeFile(join(root, 'content/private.ts'), 'private source');
  await writeFile(join(root, 'docs/private.html'), 'private document');
  await symlink(join(root, 'docs/private.html'), join(root, 'web/public/leak.html'));
  await symlink(join(root, 'docs'), join(root, 'web/public/leak'));
  const server = createLocalServer(root);
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  const port = address.port;
  async function get(path: string, method = 'GET', host = '127.0.0.1') {
    return new Promise<{ status: number; body: string; headers: import('node:http').IncomingHttpHeaders }>((resolve, reject) => {
      const outgoing = request({ hostname: '127.0.0.1', port, method, path, headers: { host: `${host}:${port}` } }, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => { body += chunk; });
        response.on('end', () => resolve({ status: response.statusCode ?? 0, body, headers: response.headers }));
      });
      outgoing.on('error', reject);
      outgoing.end();
    });
  }

  const page = await get('/');
  assert.equal(page.status, 200);
  assert.match(page.body, /<title>Local page<\/title>/);
  assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(page.headers['cache-control'], 'no-store');
  assert.equal(page.headers['cross-origin-opener-policy'], 'same-origin');
  assert.equal(page.headers['cross-origin-embedder-policy'], 'require-corp');
  assert.equal(page.headers['x-content-type-options'], 'nosniff');
  assert.equal(page.headers['referrer-policy'], 'no-referrer');
  const head = await get('/', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(head.headers['content-length'], page.headers['content-length']);
  assert.equal((await get('/styles.css')).headers['content-type'], 'text/css; charset=utf-8');
  assert.equal((await get('/dist/web/main.js')).headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal((await get('/content/registry.json')).status, 200);

  assert.equal((await get('/content/characters/ghost/ghost-normal.png')).headers['content-type'], 'image/png');
  assert.equal((await get('/content/characters/ghost/ghost.json')).body, '{"frames":[]}');

  for (const path of [
    '/docs/specs/characters/ghost/ghost.json', '/.scratch/characters/ghost/ghost-normal.png',
    '/docs/private.html', '/web/server/main.ts', '/content/private.ts', '/dist/web/main.js.map',
    '/dist/web/private.test.js', '/.git/config', '/.scratch/rom.bin', '/content/',
    '/../docs/private.html', '/%2e%2e/docs/private.html', '/%2e%2e%2fdocs/private.html',
    '/dist/../docs/private.html', '/dist/%2e%2e/docs/private.html', '/%252e%252e/docs/private.html',
    '/%5c..%5cdocs/private.html', '/%00.html', '/%ZZ.html', '//docs/private.html',
    '/leak.html', '/leak/private.html',
  ]) {
    const response = await get(path);
    assert.equal(response.status, 404, path);
    assert(!response.body.includes('private'), path);
    assert(!response.body.includes(root), path);
  }
  const post = await get('/', 'POST');
  assert.equal(post.status, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');
  assert.equal(post.headers['cache-control'], 'no-store');
  assert.equal((await get('/', 'GET', 'attacker.example')).status, 403);

  // /api/rom when no file is present returns 204 No Content
  delete process.env.SONIC3_ROM_PATH;
  const noRom = await get('/api/rom');
  assert.equal(noRom.status, 204);

  // /api/rom when SONIC3_ROM_PATH is set returns 200 with stream
  const fakeRom = join(root, 'synthetic-rom.bin');
  const romBytes = Buffer.alloc(4 * 1024 * 1024, 0x42);
  await writeFile(fakeRom, romBytes);
  process.env.SONIC3_ROM_PATH = fakeRom;
  try {
    const romRes = await get('/api/rom');
    assert.equal(romRes.status, 200);
    assert.equal(romRes.headers['content-type'], 'application/octet-stream');
    assert.equal(romRes.headers['content-length'], String(romBytes.byteLength));
    assert.equal(romRes.body.length, romBytes.byteLength);
  } finally {
    delete process.env.SONIC3_ROM_PATH;
  }

  // /api/rom uses an explicit injected romDir without leaking ambient host/container paths
  const injectedRomDir = join(root, 'injected-rom-dir');
  await mkdir(injectedRomDir, { recursive: true });
  const dirServer = createLocalServer(root, { romDir: injectedRomDir });
  t.after(() => new Promise<void>((resolve, reject) => {
    dirServer.close((error) => error ? reject(error) : resolve());
    dirServer.closeAllConnections();
  }));
  dirServer.listen(0, '127.0.0.1');
  await once(dirServer, 'listening');
  const dirAddress = dirServer.address();
  assert(dirAddress && typeof dirAddress !== 'string');
  const dirPort = dirAddress.port;
  async function getFromDirServer(path: string) {
    return new Promise<{ status: number; body: string; headers: import('node:http').IncomingHttpHeaders }>((resolve, reject) => {
      const outgoing = request({ hostname: '127.0.0.1', port: dirPort, method: 'GET', path, headers: { host: `127.0.0.1:${dirPort}` } }, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => { body += chunk; });
        response.on('end', () => resolve({ status: response.statusCode ?? 0, body, headers: response.headers }));
      });
      outgoing.on('error', reject);
      outgoing.end();
    });
  }

  assert.equal((await getFromDirServer('/api/rom')).status, 204);
  await writeFile(join(injectedRomDir, 'synthetic-cartridge.md'), romBytes);
  const dirRomRes = await getFromDirServer('/api/rom');
  assert.equal(dirRomRes.status, 200);
  assert.equal(dirRomRes.headers['content-type'], 'application/octet-stream');
  assert.equal(dirRomRes.headers['content-length'], String(romBytes.byteLength));
  // Default server without romDir remains isolated (204 No Content)
  assert.equal((await get('/api/rom')).status, 204);
});
