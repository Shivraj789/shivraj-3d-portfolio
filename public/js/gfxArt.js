/**
 * Procedural Cyber-Anime Editorial GFX Generator
 * Replaces broken /image/project1..7.png 404s with crisp, zero-latency
 * SVG cover art inspired by anime GFX posters (diagonal slashes, selection reticles,
 * halftone dots, katakana stamps, and high-contrast neon accents).
 */

export function buildProjectCoverDataUri(project, index) {
  const accent = project.accent || '#00f0ff';
  const secondary = accent === '#c4ff00' ? '#00f0ff' : accent === '#ff2a6d' ? '#c4ff00' : '#ff2a6d';
  const seedAngle = (index * 23) % 45;

  const words = project.title.toUpperCase().split(' ');
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    if ((line1 + ' ' + w).trim().length <= 15 && !line2) {
      line1 = (line1 + ' ' + w).trim();
    } else {
      line2 = (line2 + ' ' + w).trim();
    }
  }

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
  <defs>
    <linearGradient id="bg-${index}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090c14"/>
      <stop offset="55%" stop-color="#111626"/>
      <stop offset="100%" stop-color="#06070c"/>
    </linearGradient>
    <pattern id="dots-${index}" width="16" height="16" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.2" fill="${accent}" fill-opacity="0.22"/>
    </pattern>
    <linearGradient id="slash-${index}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="${secondary}" stop-opacity="0.25"/>
    </linearGradient>
  </defs>

  <rect width="640" height="400" fill="url(#bg-${index})"/>
  <rect width="640" height="400" fill="url(#dots-${index})"/>

  <!-- Diagonal anime editorial slash -->
  <polygon points="${230 + seedAngle},0 490,0 320,400 130,400" fill="${accent}" fill-opacity="0.1"/>
  <polygon points="405,0 426,0 246,400 225,400" fill="url(#slash-${index})"/>

  <!-- Concentric cyber radar -->
  <circle cx="495" cy="195" r="108" fill="none" stroke="${accent}" stroke-opacity="0.25" stroke-width="1.5" stroke-dasharray="8 6"/>
  <circle cx="495" cy="195" r="76" fill="none" stroke="${secondary}" stroke-opacity="0.45" stroke-width="2"/>
  <circle cx="495" cy="195" r="42" fill="${accent}" fill-opacity="0.12" stroke="${accent}" stroke-width="1.5"/>

  <!-- GFX Selection Focus Frame (spaced cleanly right of title block) -->
  <rect x="430" y="115" width="156" height="156" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.9"/>
  <rect x="424" y="109" width="12" height="12" fill="${accent}"/>
  <rect x="580" y="109" width="12" height="12" fill="${accent}"/>
  <rect x="424" y="265" width="12" height="12" fill="${accent}"/>
  <rect x="580" y="265" width="12" height="12" fill="${accent}"/>

  <!-- Stylized Katakana Watermark inside frame -->
  <text x="508" y="212" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="50" letter-spacing="3">${project.kanji}</text>

  <!-- Left editorial metadata block -->
  <rect x="30" y="42" width="126" height="28" rx="3" fill="${accent}"/>
  <text x="93" y="61" text-anchor="middle" fill="#07080d" font-family="monospace" font-weight="800" font-size="14">${project.code} // GFX</text>

  <text x="30" y="140" fill="#ffffff" fill-opacity="0.12" font-family="sans-serif" font-weight="900" font-size="72">${project.code.replace('PRJ-', '0')}</text>
  <text x="30" y="214" fill="#f4f7ff" font-family="sans-serif" font-weight="800" font-size="21">${escapeXml(line1)}</text>
  ${line2 ? `<text x="30" y="244" fill="#f4f7ff" font-family="sans-serif" font-weight="800" font-size="21">${escapeXml(line2)}</text>` : ''}
  <text x="30" y="${line2 ? 278 : 252}" fill="${accent}" font-family="monospace" font-weight="700" font-size="12.5">${escapeXml(project.badge)} • ${escapeXml(project.stack.slice(0, 3).join(' / '))}</text>

  <!-- X markers & barcode footer -->
  <text x="34" y="346" fill="${secondary}" font-family="monospace" font-weight="900" font-size="20">✕ ✕ ✕</text>
  <g transform="translate(460, 336)" fill="#f4f7ff" fill-opacity="0.6">
    <rect x="0" y="0" width="4" height="24"/>
    <rect x="8" y="0" width="2" height="24"/>
    <rect x="14" y="0" width="6" height="24"/>
    <rect x="24" y="0" width="2" height="24"/>
    <rect x="30" y="0" width="5" height="24"/>
    <rect x="39" y="0" width="3" height="24"/>
    <rect x="46" y="0" width="7" height="24"/>
    <rect x="57" y="0" width="2" height="24"/>
    <rect x="63" y="0" width="4" height="24"/>
    <rect x="71" y="0" width="8" height="24"/>
    <rect x="83" y="0" width="3" height="24"/>
    <rect x="90" y="0" width="5" height="24"/>
  </g>
</svg>`.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
