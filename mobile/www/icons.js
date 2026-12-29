'use strict';
const svg = (d, a) => `<svg viewBox="0 0 24 24" aria-hidden="true"${a ? ' ' + a : ''}>${d}</svg>`, path = (d) => svg(`<path d="${d}"/>`);
const IC = {
  x: path('M6 6l12 12M18 6L6 18'), plus: path('M12 5v14M5 12h14'), ok: path('M5 12l5 5 9-10'), down: path('M6 9l6 6 6-6'), minus: path('M5 12h14'), search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  more: svg('<path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="3.5"/>'), play: svg('<path d="M7 4l13 8-13 8z"/>'), pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3.5"/>'), stop: svg('<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/>'),
  left: path('M15 5l-7 7 7 7'), right: path('M9 5l7 7-7 7'), note: svg('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  grid: svg('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>'),
  text: path('M4 6h16M4 12h16M4 18h10'), style: path('M4 7V4h16v3M12 4v16M9 20h6'), tv: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  image: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-4 3 2 4-5 5 5"/>', 'class="lg"'), yt: svg('<rect x="1" y="4" width="22" height="16" rx="5" fill="#f00"/><path d="M10 8.5l6 3.5-6 3.5z" fill="#fff"/>', 'class="lg ns"'),
  back10: svg('<path d="M6.3 6.6a8.3 8.3 0 1 1-2.6 6M6.6 2.6v4.2h4.2"/><text x="12" y="16.2" text-anchor="middle" font-size="8.5" font-weight="800" fill="currentColor" stroke="none">10</text>', 'class="lg"'), fwd10: svg('<path d="M17.7 6.6a8.3 8.3 0 1 0 2.6 6M17.4 2.6v4.2h-4.2"/><text x="12" y="16.2" text-anchor="middle" font-size="8.5" font-weight="800" fill="currentColor" stroke="none">10</text>', 'class="lg"'),
  vol: path('M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11'), volx: path('M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5'),
  bell: path('M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20a2.2 2.2 0 0 0 4 0'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>')
};
$$('[data-ic]').forEach((e) => { e.insertAdjacentHTML('afterbegin', e.dataset.ic.split(' ').map((k) => IC[k]).join('')); });
