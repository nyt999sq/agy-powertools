import { randomBytes } from 'node:crypto';
import { closeSync, constants, createReadStream, fstatSync, lstatSync, openSync, realpathSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';

const mimeTypes = new Map(Object.entries({
  '.html': 'text/html', '.htm': 'text/html', '.css': 'text/css',
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.cjs': 'text/javascript',
  '.json': 'application/json', '.map': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain', '.xml': 'application/xml',
  '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav'
}));
const windows = process.platform === 'win32';
const isLocalAbsolute = path => windows ? /^[a-z]:[\\/]/i.test(path) : path.startsWith('/') && !path.startsWith('//');
const isHtml = path => /\.html?$/i.test(extname(path));
const sameFile = (first, second) => first.dev === second.dev && first.ino === second.ino;
const isInside = (root, file) => {
  const child = relative(root, file);
  return child && child !== '..' && !child.startsWith('..' + sep) && !isAbsolute(child);
};
const validSegment = segment => segment && segment !== '.' && segment !== '..' &&
  !/[\0/\\]/.test(segment) &&
  (!windows || (!/[:<>"|?*]|[. ]$/.test(segment) &&
    !/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(segment)));

export function createLocalHtmlPreviewStore({
  ttlMs = 30 * 60 * 1000, maxEntries = 32, maxFileBytes = 25 * 1024 * 1024
} = {}) {
  const entries = new Map();
  const expire = now => {
    for (const [token, entry] of entries) {
      if (now - entry.lastAccessAt >= ttlMs) entries.delete(token);
    }
  };

  function register(filePath) {
    if (typeof filePath !== 'string' || filePath.includes('\0')) throw new Error('Choose a local HTML file');
    if (/^file:\/\//i.test(filePath)) filePath = fileURLToPath(filePath);
    if (!isLocalAbsolute(filePath) || !isHtml(filePath) || !validSegment(basename(filePath))) {
      throw new Error('Choose an absolute path to a local .html or .htm file');
    }
    const rootDir = realpathSync.native(dirname(filePath));
    const realFilePath = realpathSync.native(filePath);
    const entryFile = basename(realFilePath);
    const stats = lstatSync(realFilePath, { bigint: true });
    if (!isLocalAbsolute(rootDir) || relative(rootDir, dirname(realFilePath)) ||
        !isHtml(realFilePath) || !validSegment(entryFile) || !stats.isFile() || stats.size > maxFileBytes) {
      throw new Error('Choose a regular HTML file within its original directory and size limit');
    }
    const rootStats = lstatSync(rootDir, { bigint: true });
    if (!rootStats.isDirectory()) throw new Error('The HTML file directory is unavailable');
    const token = randomBytes(16).toString('hex');
    const now = Date.now();
    expire(now);
    entries.set(token, { token, rootDir, rootStats, entryFile, realFilePath, createdAt: now, lastAccessAt: now });
    while (entries.size > Math.max(0, maxEntries)) entries.delete(entries.keys().next().value);
    return { token, entryFile, urlPath: '/local-html/' + token + '/' + encodeURIComponent(entryFile) };
  }

  function resolveFile(pathname) {
    const match = /^\/local-html\/([a-f0-9]{32})\/(.+)$/.exec(pathname);
    if (!match) return null;
    const [, token, encodedPath] = match;
    const now = Date.now();
    expire(now);
    const entry = entries.get(token);
    if (!entry) return null;
    try {
      const segments = encodedPath.split('/').map(segment => decodeURIComponent(segment));
      if (!segments.every(validSegment)) return null;
      const { rootDir, rootStats } = entry;
      const root = lstatSync(rootDir, { bigint: true });
      if (!root.isDirectory() || !sameFile(root, rootStats)) return null;
      const filePath = realpathSync.native(join(rootDir, ...segments));
      if (!isInside(rootDir, filePath)) return null;
      const stats = lstatSync(filePath, { bigint: true });
      if (!stats.isFile() || stats.size > maxFileBytes) return null;
      return {
        entry, filePath, stats,
        contentType: mimeTypes.get(extname(filePath).toLowerCase()) || 'application/octet-stream'
      };
    } catch {
      return null;
    }
  }

  function touch(entry) {
    entry.lastAccessAt = Date.now();
    entries.delete(entry.token);
    entries.set(entry.token, entry);
  }

  function resolveRequest(pathname) {
    const file = resolveFile(pathname);
    if (!file) return null;
    touch(file.entry);
    return { filePath: file.filePath, contentType: file.contentType };
  }

  function handleRequest(req, res, isEnabled) {
    // Check the raw path before WHATWG URL parsing can collapse dot segments.
    const pathname = (req.url || '').split('?')[0];
    if (!pathname.startsWith('/local-html/') && pathname !== '/local-html') return false;
    const headers = {
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-origin'
    };
    const end = (status, extra) => {
      res.writeHead(status, { ...headers, ...extra });
      res.end();
      return true;
    };
    if (!isEnabled()) {
      entries.clear();
      return end(403);
    }
    if (req.headers.host !== `127.0.0.1:${req.socket.localPort}` ||
        req.headers['service-worker'] !== undefined) return end(403);
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, { Allow: 'GET, HEAD' });
    const file = resolveFile(pathname);
    if (!file) return end(404);
    let fd;
    let size;
    try {
      fd = openSync(file.filePath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
      const opened = fstatSync(fd, { bigint: true });
      // Revalidate the token path after open and serve the verified descriptor.
      const current = resolveFile(pathname);
      if (!opened.isFile() || opened.size > maxFileBytes || !sameFile(opened, file.stats) ||
          !current || current.filePath !== file.filePath || !sameFile(opened, current.stats)) {
        throw new Error('Preview file changed during open');
      }
      size = Number(opened.size);
    } catch {
      if (fd !== undefined) closeSync(fd);
      return end(404);
    }
    touch(file.entry);
    res.writeHead(200, { ...headers, 'Content-Type': file.contentType, 'Content-Length': size });
    if (req.method === 'HEAD' || size === 0) {
      closeSync(fd);
      res.end();
    } else {
      pipeline(createReadStream(file.filePath, { fd, start: 0, end: size - 1 }), res, () => {});
    }
    return true;
  }

  return { register, resolveRequest, handleRequest, clear: () => entries.clear() };
}
