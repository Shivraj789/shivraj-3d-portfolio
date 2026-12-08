/**
 * Zero-dependency static build script for Vercel, GitHub Pages, and AWS S3/CloudFront.
 * Supports BASE_PATH=/ or BASE_PATH=/repo-name/ (for GitHub Pages project sites).
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'public');
const DIST = path.join(__dirname, 'dist');
const ROUTES = ['about', 'skills', 'projects', 'roadmap', 'contact'];

const rawBase = process.env.BASE_PATH || '/';
const BASE_PATH = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

fs.rmSync(DIST, { recursive: true, force: true });
copyDir(SRC, DIST);

let indexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');

if (BASE_PATH !== '/') {
  indexHtml = indexHtml
    .replace('<head>', `<head>\n  <script>window.__BASE_PATH__ = ${JSON.stringify(BASE_PATH)};</script>`)
    .replace(/(href|src)="\/(?!\/)/g, `$1="${BASE_PATH}`);
  fs.writeFileSync(path.join(DIST, 'index.html'), indexHtml);
}

// Custom 404.html for GitHub Pages, Vercel, and S3
fs.writeFileSync(path.join(DIST, '404.html'), indexHtml);

// Clean route folders so direct links (/roadmap, /projects) work on static hosts
for (const route of ROUTES) {
  const routeDir = path.join(DIST, route);
  fs.mkdirSync(routeDir, { recursive: true });
  fs.writeFileSync(path.join(routeDir, 'index.html'), indexHtml);
}

console.log(`Built static bundle into ./dist (BASE_PATH=${BASE_PATH})`);
