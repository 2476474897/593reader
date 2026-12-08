// Generates Reeden-style editorial geometric / classical SVG book covers
const PALETTES = [
  { bg: '#2C4332', accent: '#C8A96B', text: '#F3EDE0', pattern: 'leaves' },
  { bg: '#D6C69C', accent: '#8E4332', text: '#27211B', pattern: 'compass' },
  { bg: '#E3DFD3', accent: '#6B6682', text: '#27211B', pattern: 'frame' },
  { bg: '#C99E4C', accent: '#5D351E', text: '#27211B', pattern: 'windmill' },
  { bg: '#233329', accent: '#C3D75E', text: '#F3EDE0', pattern: 'bolt' },
  { bg: '#E2D0B7', accent: '#6C734B', text: '#27211B', pattern: 'floral' },
  { bg: '#2A4352', accent: '#D0AF6C', text: '#F3EDE0', pattern: 'waves' },
  { bg: '#8B3E2B', accent: '#E6B89C', text: '#FAF7F0', pattern: 'columns' },
  { bg: '#24344D', accent: '#8AA4C8', text: '#F3EDE0', pattern: 'circles' },
  { bg: '#3E2723', accent: '#D87D4A', text: '#FAF7F0', pattern: 'sunburst' },
  { bg: '#2F2640', accent: '#9B8CC4', text: '#F3EDE0', pattern: 'rings' },
  { bg: '#7A2323', accent: '#F3EDE0', text: '#FAF7F0', pattern: 'tree' },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateBookCoverSvg(
  title: string,
  author: string,
  seed: number,
  style: 'geometric' | 'classic' | 'minimal' | 'chinese' = 'geometric'
): string {
  const pal = PALETTES[Math.abs(seed) % PALETTES.length];
  const isCJK = /[\u4e00-\u9fff]/.test(title) || style === 'chinese';

  if (isCJK) {
    const cleanTitle = escapeXml(title.slice(0, 10));
    const cleanAuthor = escapeXml((author || '佚名').slice(0, 8));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340">
      <rect width="240" height="340" fill="${pal.bg}"/>
      <rect x="14" y="14" width="212" height="312" fill="none" stroke="${pal.accent}" stroke-width="1.2" opacity="0.55"/>
      <rect x="20" y="20" width="200" height="300" fill="none" stroke="${pal.accent}" stroke-width="0.6" opacity="0.35"/>
      <circle cx="88" cy="215" r="56" fill="${pal.accent}" opacity="0.22"/>
      <circle cx="88" cy="215" r="36" fill="${pal.accent}" opacity="0.55"/>
      <rect x="150" y="34" width="46" height="190" fill="${pal.text}" opacity="0.92" rx="2"/>
      <rect x="154" y="38" width="38" height="182" fill="none" stroke="${pal.bg}" stroke-width="1" opacity="0.5"/>
      <text x="173" y="58" font-family="'Songti SC','Noto Serif SC',serif" font-size="20" font-weight="700" fill="${pal.bg}" writing-mode="tb" text-anchor="start" letter-spacing="3">${cleanTitle}</text>
      <text x="128" y="64" font-family="'Songti SC','Noto Serif SC',serif" font-size="11" fill="${pal.text}" opacity="0.75" writing-mode="tb">${cleanAuthor}</text>
      <rect x="163" y="236" width="20" height="20" rx="2" fill="#B14530"/>
      <text x="173" y="250" font-family="serif" font-size="11" fill="#FAF7F0" text-anchor="middle">藏</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const lines: string[] = [];
  const words = title.split(/\s+/);
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 14 && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
    if (lines.length === 2) break;
  }
  if (cur && lines.length < 3) lines.push(cur);

  let motif = '';
  switch (pal.pattern) {
    case 'compass':
      motif = `<circle cx="120" cy="215" r="46" fill="none" stroke="${pal.accent}" stroke-width="2"/>
        <polygon points="120,175 128,207 160,215 128,223 120,255 112,223 80,215 112,207" fill="${pal.accent}" opacity="0.85"/>`;
      break;
    case 'circles':
      motif = `<circle cx="120" cy="215" r="56" fill="none" stroke="${pal.accent}" stroke-width="1.2" opacity="0.5"/>
        <circle cx="120" cy="215" r="42" fill="none" stroke="${pal.accent}" stroke-width="1.2" opacity="0.7"/>
        <circle cx="120" cy="215" r="26" fill="${pal.accent}" opacity="0.35"/>`;
      break;
    case 'sunburst':
      motif = `<circle cx="120" cy="215" r="32" fill="${pal.accent}"/>
        <circle cx="120" cy="215" r="54" fill="none" stroke="${pal.accent}" stroke-width="2" stroke-dasharray="4 6"/>`;
      break;
    case 'columns':
      motif = `<rect x="44" y="185" width="24" height="90" rx="12" fill="${pal.accent}" opacity="0.7"/>
        <rect x="82" y="170" width="24" height="105" rx="12" fill="${pal.accent}" opacity="0.85"/>
        <rect x="120" y="185" width="24" height="90" rx="12" fill="${pal.accent}" opacity="0.7"/>
        <rect x="158" y="175" width="24" height="100" rx="12" fill="${pal.accent}" opacity="0.6"/>`;
      break;
    case 'waves':
      motif = `<path d="M24 210 Q60 185 96 210 T168 210 T216 210" fill="none" stroke="${pal.accent}" stroke-width="3"/>
        <path d="M24 232 Q60 207 96 232 T168 232 T216 232" fill="none" stroke="${pal.accent}" stroke-width="2.5" opacity="0.7"/>
        <path d="M24 254 Q60 229 96 254 T168 254 T216 254" fill="none" stroke="${pal.accent}" stroke-width="2" opacity="0.45"/>`;
      break;
    default:
      motif = `<rect x="65" y="168" width="110" height="110" rx="8" fill="none" stroke="${pal.accent}" stroke-width="2"/>
        <circle cx="120" cy="223" r="32" fill="${pal.accent}" opacity="0.8"/>`;
  }

  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="24" y="${64 + idx * 28}" font-family="Georgia,'Newsreader',serif" font-size="22" font-weight="700" fill="${pal.text}">${escapeXml(line)}</text>`
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340">
    <rect width="240" height="340" fill="${pal.bg}"/>
    <rect x="12" y="12" width="216" height="316" fill="none" stroke="${pal.text}" stroke-width="0.8" opacity="0.22"/>
    ${titleSvg}
    <text x="24" y="${64 + lines.length * 28 + 10}" font-family="-apple-system,Inter,sans-serif" font-size="10" letter-spacing="1.4" fill="${pal.text}" opacity="0.72">${escapeXml((author || 'UNKNOWN').toUpperCase().slice(0, 26))}</text>
    <line x1="24" y1="${64 + lines.length * 28 + 22}" x2="216" y2="${64 + lines.length * 28 + 22}" stroke="${pal.text}" stroke-width="0.7" opacity="0.25"/>
    ${motif}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
