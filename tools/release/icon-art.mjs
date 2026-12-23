// Placeholder icon art of gyupon: one face popping out of a rope loop at night. The production
// worker replaces it; icons.mjs only needs `icon(zoom)` (512x512) and `card()` (1200x630).
const face = (x, y, r, c, e, band = false) => `
<g transform="translate(${x} ${y}) scale(${r / 100})">
  <circle r="100" fill="${c}" stroke="#2a1840" stroke-width="10"/>
  <ellipse cx="-34" cy="-42" rx="26" ry="16" fill="#fff" opacity=".65" transform="rotate(-28 -34 -42)"/>
  <ellipse cx="-34" cy="4" rx="11" ry="16" fill="#2a1840"/><ellipse cx="34" cy="4" rx="11" ry="16" fill="#2a1840"/>
  <circle cx="-38" cy="-3" r="5" fill="#fff"/><circle cx="30" cy="-3" r="5" fill="#fff"/>
  <ellipse cx="-60" cy="28" rx="14" ry="9" fill="${e}" opacity=".7"/><ellipse cx="60" cy="28" rx="14" ry="9" fill="${e}" opacity=".7"/>
  <path d="M-18 24a18 18 0 0 0 36 0z" fill="#2a1840"/>
  ${band ? '<path d="M-88-50Q0-108 88-50" fill="none" stroke="#fff" stroke-width="22"/><path d="M-60-74l12 16M-30-86l10 18M0-90l8 18M30-86l6 18M58-74l4 16" stroke="#3f6fd8" stroke-width="7"/>' : ''}
</g>`;
const night = (id, w, h) => `
<defs><radialGradient id="${id}" cx=".5" cy=".62" r=".85"><stop offset="0" stop-color="#ff8a5c"/><stop offset=".38" stop-color="#8d3f8a"/><stop offset="1" stop-color="#1b1440"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="url(#${id})"/>`;

const scene = `
  <ellipse cx="256" cy="372" rx="176" ry="74" fill="none" stroke="#7a3b16" stroke-width="40"/>
  <ellipse cx="256" cy="366" rx="176" ry="74" fill="none" stroke="#ffd45c" stroke-width="28"/>
  ${face(170, 344, 62, '#6fd6ff', '#ff7a9c')}${face(342, 344, 62, '#9be36b', '#ff7a9c')}
  <path d="M190 330L256 150l66 180z" fill="#fff" opacity=".28"/>
  ${face(256, 196, 124, '#ff6b5e', '#ffd0d0', true)}
  <path d="M80 366a176 74 0 0 0 352 0" fill="none" stroke="#7a3b16" stroke-width="40"/>
  <path d="M80 366a176 74 0 0 0 352 0" fill="none" stroke="#ffd45c" stroke-width="28"/>`;

export const icon = (zoom) => `${night('n', 512, 512)}<g transform="translate(256 262) scale(${zoom}) translate(-256 -262)">${scene}</g>`;
export const card = () => `${night('c', 1200, 630)}<g transform="translate(330 -50) scale(1.05)">${scene}</g>
  ${face(150, 330, 74, '#ffd45c', '#ff7a9c')}${face(1050, 330, 74, '#ff9ecb', '#ff5a7a', true)}`;
