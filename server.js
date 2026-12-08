const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3080;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

// Known SPA routes matching shivraj.in routes + full portfolio sections
const VALID_ROUTES = new Set([
  '/',
  '/about',
  '/skills',
  '/projects',
  '/roadmap',
  '/contact',
]);

function sendFile(req, res, filePath, statusCode = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.stat(filePath, (statErr, stats) => {
    if (statErr) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
      return;
    }

    const range = req.headers.range;
    if (range && (ext === '.mp4' || ext === '.webm' || ext === '.mp3')) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stats.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(statusCode, {
        'Content-Type': contentType,
        'Content-Length': content.length,
        'Accept-Ranges': ext === '.mp4' ? 'bytes' : 'none',
        'Cache-Control': 'no-cache, must-revalidate',
      });
      res.end(content);
    });
  });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/health' || urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', service: 'shivraj-3d-portfolio' }));
    return;
  }

  const normalizedPath = urlPath.length > 1 && urlPath.endsWith('/')
    ? urlPath.slice(0, -1)
    : urlPath;

  // Serve robots.txt / sitemap.xml if requested from public
  const safeRelative = path.normalize(normalizedPath).replace(/^(\.\.[/\\])+/, '');
  const candidateFile = path.join(PUBLIC_DIR, safeRelative);

  if (
    safeRelative !== '/' &&
    safeRelative !== '\\' &&
    candidateFile.startsWith(PUBLIC_DIR) &&
    fs.existsSync(candidateFile) &&
    fs.statSync(candidateFile).isFile()
  ) {
    sendFile(req, res, candidateFile, 200);
    return;
  }

  if (VALID_ROUTES.has(normalizedPath)) {
    sendFile(req, res, path.join(PUBLIC_DIR, 'index.html'), 200);
    return;
  }

  // Return genuine HTTP 404 with our custom interactive Retro TV 404 SPA shell
  sendFile(req, res, path.join(PUBLIC_DIR, 'index.html'), 404);
});

server.listen(PORT, HOST, () => {
  console.log(`Shivraj 3D Cyber-Anime Portfolio running at http://${HOST}:${PORT}`);
});
