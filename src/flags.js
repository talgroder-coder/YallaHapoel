// Small inline SVG flags (no image files, no copyright worries).
const W = 60, H = 40;

const stripes = (dir, list) => {
  const total = list.reduce((s, [, n]) => s + n, 0);
  let pos = 0;
  return list.map(([color, n]) => {
    const r = dir === 'col'
      ? `<rect x="0" y="${(H * pos) / total}" width="${W}" height="${(H * n) / total + 0.5}" fill="${color}"/>`
      : `<rect x="${(W * pos) / total}" y="0" width="${(W * n) / total + 0.5}" height="${H}" fill="${color}"/>`;
    pos += n;
    return r;
  }).join('');
};

const BODY = {
  en: `<rect width="${W}" height="${H}" fill="#FBFBF8"/><rect x="26" width="8" height="${H}" fill="#CE1124"/><rect y="16" width="${W}" height="8" fill="#CE1124"/>`,
  es: stripes('col', [['#AA151B', 1], ['#F1BF00', 2], ['#AA151B', 1]]),
  it: stripes('row', [['#009246', 1], ['#FBFBF8', 1], ['#CE2B37', 1]]),
  de: stripes('col', [['#141414', 1], ['#DD0000', 1], ['#FFCE00', 1]]),
  fr: stripes('row', [['#0055A4', 1], ['#FBFBF8', 1], ['#EF4135', 1]]),
  ar: stripes('col', [['#74ACDF', 1], ['#FBFBF8', 1], ['#74ACDF', 1]]) + '<circle cx="30" cy="20" r="4.5" fill="#F6B40E"/>',
  il: stripes('col', [['#FBFBF8', 2], ['#0038B8', 2], ['#FBFBF8', 8], ['#0038B8', 2], ['#FBFBF8', 2]]) +
    '<path d="M30 11 L38 25 L22 25 Z M30 29 L22 15 L38 15 Z" fill="none" stroke="#0038B8" stroke-width="1.8"/>',
};

export function flagSvg(id, w = 60) {
  const h = Math.round((w * 2) / 3);
  return `<svg class="flag" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${BODY[id] || ''}<rect width="${W}" height="${H}" fill="none" stroke="#C9CAD3" stroke-width="1.5"/></svg>`;
}

/** Globe icon for "all countries". */
export function globeSvg(size = 24) {
  return `<svg class="flag globe" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12 H21 M12 3 C8 7 8 17 12 21 M12 3 C16 7 16 17 12 21" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}
