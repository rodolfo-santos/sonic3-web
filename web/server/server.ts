import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// ADR-0024, D-S1 and D-S2; docs/platform/ARCHITECTURE.md, section 10.
const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function reply(response: ServerResponse, method: string, status: number, body: string): void {
  response.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...(status === 405 ? { Allow: 'GET, HEAD' } : {}),
  });
  response.end(method === 'HEAD' ? undefined : body);
}

async function findLocalRomFile(): Promise<string | undefined> {
  const envPath = process.env.SONIC3_ROM_PATH;
  if (envPath) {
    try {
      const s = await stat(envPath);
      if (s.isFile()) return envPath;
    } catch {
      // Path from environment variable is not accessible
    }
  }
  const searchCandidates = [
    '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md',
    '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).bin',
    '/Users/rodolfo/sonic3-rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md',
    '/Users/rodolfo/sonic3-rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).bin',
  ];
  for (const candidate of searchCandidates) {
    try {
      const s = await stat(candidate);
      if (s.isFile() && s.size === 4 * 1024 * 1024) return candidate;
    } catch {
      // Candidate not present or not accessible
    }
  }
  for (const dir of ['/rom', '/Users/rodolfo/sonic3-rom']) {
    try {
      const entries = await readdir(dir);
      for (const entry of entries) {
        if (entry.endsWith('.md') || entry.endsWith('.bin') || entry.endsWith('.gen')) {
          const fullPath = resolve(dir, entry);
          const s = await stat(fullPath);
          if (s.isFile() && s.size === 4 * 1024 * 1024) return fullPath;
        }
      }
    } catch {
      // Directory not present or not readable
    }
  }
  return undefined;
}

function publishedPath(url: string, repositoryRoot: string): string | undefined {
  const rawPath = url.split('?')[0] ?? '';
  let pathname;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    return undefined;
  }
  if (pathname === '/content/characters/ghost/ghost.json') {
    return resolve(repositoryRoot, 'docs/specs/characters/ghost/ghost.json');
  }
  if (pathname === '/') return resolve(repositoryRoot, 'web/public/index.html');
  if (!pathname.startsWith('/')) return undefined;
  const segments = pathname.slice(1).split('/');
  if (segments.some((segment) => !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(segment))) return undefined;
  if (segments.some((segment) => /\.(test|spec)\./.test(segment))) return undefined;
  const extension = extname(pathname);
  let root;
  let relative;
  if (segments[0] === 'dist') {
    if (extension !== '.js' || !['src', 'web', 'content'].includes(segments[1] ?? '')) return undefined;
    if (segments[1] === 'web' && segments[2] === 'server') return undefined;
    root = resolve(repositoryRoot, 'dist');
    relative = segments.slice(1).join('/');
  } else if (segments[0] === 'content') {
    if (extension !== '.json' && pathname !== '/content/characters/ghost/ghost-normal.png') return undefined;
    root = resolve(repositoryRoot, 'content');
    relative = segments.slice(1).join('/');
  } else {
    if (extension !== '.html' && extension !== '.css') return undefined;
    root = resolve(repositoryRoot, 'web/public');
    relative = segments.join('/');
  }
  const candidate = resolve(root, relative);
  return candidate.startsWith(`${root}${sep}`) ? candidate : undefined;
}

async function serve(request: IncomingMessage, response: ServerResponse, repositoryRoot: string): Promise<void> {
  for (const [name, value] of Object.entries(HEADERS)) response.setHeader(name, value);
  const method = request.method ?? '';
  // Do not accept arbitrary Host names, including DNS rebinding to the local server.
  if (!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(request.headers.host ?? '')) {
    reply(response, method, 403, 'Forbidden.\n');
    return;
  }
  if (method !== 'GET' && method !== 'HEAD') {
    reply(response, method, 405, 'Method not allowed.\n');
    return;
  }
  const rawPath = request.url?.split('?')[0] ?? '';
  if (rawPath === '/api/rom') {
    const romFile = await findLocalRomFile();
    if (romFile === undefined) {
      response.writeHead(204, {
        'Cache-Control': 'no-store',
      });
      response.end();
      return;
    }
    try {
      const bytes = await readFile(romFile);
      response.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': bytes.byteLength,
        'Cache-Control': 'private, max-age=3600',
      });
      response.end(method === 'HEAD' ? undefined : bytes);
      return;
    } catch {
      reply(response, method, 500, 'Unable to read local ROM file.\n');
      return;
    }
  }
  const candidate = publishedPath(request.url ?? '', repositoryRoot);
  if (candidate === undefined) {
    reply(response, method, 404, 'Not found.\n');
    return;
  }
  try {
    // Refuse symlinks anywhere below the repository root, even inside a published tree.
    if (await realpath(candidate) !== candidate || !(await stat(candidate)).isFile()) {
      reply(response, method, 404, 'Not found.\n');
      return;
    }
    const bytes = await readFile(candidate);
    response.writeHead(200, {
      'Content-Type': CONTENT_TYPES[extname(candidate)] ?? 'application/octet-stream',
      'Content-Length': bytes.byteLength,
    });
    response.end(method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const missing = ['ENOENT', 'ENOTDIR', 'EACCES', 'ELOOP'].includes(code ?? '');
    reply(response, method, missing ? 404 : 500, missing ? 'Not found.\n' : 'Unable to serve file.\n');
  }
}

export function createLocalServer(repositoryRoot = fileURLToPath(new URL('../../', import.meta.url))) {
  const root = resolve(repositoryRoot);
  return createServer((request, response) => {
    void serve(request, response, root).catch(() => {
      if (!response.headersSent) reply(response, request.method ?? '', 500, 'Unable to serve file.\n');
      else response.destroy();
    });
  });
}
