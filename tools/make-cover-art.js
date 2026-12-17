'use strict';
/* Hand-draws the Oasis cover art: one portrait cover (600x800) and one wide banner (1280x720)
   for each store game and for the two Caravan Games titles. Plain SVG shapes, no bitmaps.
   Run: node tools/make-cover-art.js */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const rand = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function stars(n, w, hMax, color, seed = 7) {
  const r = rand(seed); let out = '';
  for (let i = 0; i < n; i++) {
    const x = (r() * w).toFixed(0), y = (r() * hMax).toFixed(0), rad = (0.8 + r() * 1.8).toFixed(1);
    out += `<circle cx="${x}" cy="${y}" r="${rad}" fill="${color}" opacity="${(0.35 + r() * 0.55).toFixed(2)}"/>`;
  }
  return out;
}
const lin = (id, stops, vertical = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
const rad = (id, stops) => `<radialGradient id="${id}" cx=".5" cy=".5" r=".5">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const glow = (x, y, r, id) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
function vignette(w, h, id = 'vg') {
  return `<radialGradient id="${id}" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient><rect width="${w}" height="${h}" fill="url(#${id})"/>`;
}
function frame(w, h, color) {
  return `<rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="10" fill="none" stroke="${color}" stroke-width="2" opacity=".5"/><rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="6" fill="none" stroke="${color}" stroke-width="1" opacity=".28"/>`;
}

/* ---------- the 22 games: palette, background scene and central emblem ---------- */
/* Each scene gets (w, h) so the same shapes work on the portrait cover and the wide banner. */
const GAMES = [];

/* 1. SuperTuxKart */
GAMES.push({
  slug: 'supertuxkart', dir: 'store', pal: { a: '#141d4a', b: '#3a6fd1', c: '#f2c14e', ink: '#16182a', accent: '#e23b3b', light: '#ffd24a' },
  back: (w, h) => `${lin('sky', [[0, '#141d4a'], [.55, '#2f5cc0'], [1, '#6aa7e8']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(18, w, h * .4, '#fff', 3)}<circle cx="${w * .82}" cy="${h * .16}" r="${h * .16}" fill="#ffe9a8" opacity=".22"/><path d="M0 ${h * .72} Q${w * .25} ${h * .64} ${w * .5} ${h * .71} T${w} ${h * .68} L${w} ${h} L0 ${h} Z" fill="#243a6a"/><path d="M0 ${h * .78} Q${w * .3} ${h * .72} ${w * .6} ${h * .79} T${w} ${h * .76} L${w} ${h} L0 ${h} Z" fill="#1a2748"/><g opacity=".55" fill="none" stroke="#f2c14e" stroke-width="${h * .012}" stroke-dasharray="${h * .03} ${h * .025}"><path d="M0 ${h * .86} Q${w * .3} ${h * .80} ${w * .62} ${h * .87} T${w} ${h * .85}"/></g><g fill="#fff" opacity=".35"><rect x="${w * .08}" y="${h * .58}" width="${w * .22}" height="${h * .01}" rx="4"/><rect x="${w * .14}" y="${h * .62}" width="${w * .18}" height="${h * .01}" rx="4"/></g>`,
  emblem: (p) => `<g>
    <rect x="-250" y="-74" width="130" height="9" rx="4" fill="${p.accent}" opacity=".75"/><rect x="-280" y="-34" width="150" height="9" rx="4" fill="${p.light}" opacity=".55"/><rect x="-240" y="12" width="110" height="9" rx="4" fill="${p.accent}" opacity=".6"/>
    <path d="M-152 58 L-112 8 L72 4 L124 38 L168 52 L162 92 L-152 92 Z" fill="${p.accent}"/><path d="M-152 58 L-112 8 L-60 8 L-86 58 Z" fill="#fff" opacity=".22"/>
    <rect x="-122" y="76" width="286" height="16" rx="6" fill="${p.ink}"/>
    <circle cx="-82" cy="96" r="42" fill="${p.ink}"/><circle cx="-82" cy="96" r="20" fill="${p.light}"/><circle cx="98" cy="96" r="42" fill="${p.ink}"/><circle cx="98" cy="96" r="20" fill="${p.light}"/>
    <ellipse cx="0" cy="-40" rx="52" ry="62" fill="${p.ink}"/><ellipse cx="0" cy="-24" rx="34" ry="42" fill="#fff"/>
    <circle cx="-14" cy="-60" r="6" fill="#fff"/><circle cx="-14" cy="-60" r="3" fill="${p.ink}"/><circle cx="14" cy="-60" r="6" fill="#fff"/><circle cx="14" cy="-60" r="3" fill="${p.ink}"/>
    <path d="M-14 -48 L0 -36 L14 -48 Z" fill="${p.light}"/>
    <rect x="130" y="-154" width="7" height="194" fill="${p.ink}"/><path d="M137 -154 L218 -138 L137 -112 Z" fill="#fff"/>
    <g fill="${p.ink}"><rect x="143" y="-148" width="12" height="12"/><rect x="168" y="-144" width="12" height="12"/><rect x="155" y="-131" width="12" height="12"/><rect x="180" y="-127" width="12" height="12"/></g>
  </g>`,
});

/* 2. 0 A.D. */
GAMES.push({
  slug: '0ad', dir: 'store', pal: { a: '#2a120c', b: '#7a2f1c', c: '#e09a4f', ink: '#1c0d08', accent: '#c9a45c', light: '#ffe2a0' },
  back: (w, h) => `${lin('sky', [[0, '#2a120c'], [.45, '#7a2f1c'], [.8, '#d9853f'], [1, '#f2c06a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .72, h * .52, h * .45, 'sunG')}<circle cx="${w * .72}" cy="${h * .52}" r="${h * .07}" fill="#ffe9a8"/>${rad('sunG', [[0, '#ffe2a0', .8], [.4, '#ffb347', .35], [1, '#ffb347', 0]])}<g fill="#3a1a12" opacity=".8"><rect x="${w * .06}" y="${h * .5}" width="${w * .05}" height="${h * .24}"/><rect x="${w * .12}" y="${h * .48}" width="${w * .05}" height="${h * .26}"/><rect x="${w * .18}" y="${h * .5}" width="${w * .05}" height="${h * .24}"/><rect x="${w * .03}" y="${h * .47}" width="${w * .22}" height="${h * .035}"/><rect x="${w * .79}" y="${h * .5}" width="${w * .05}" height="${h * .24}"/><rect x="${w * .85}" y="${h * .48}" width="${w * .05}" height="${h * .26}"/><rect x="${w * .76}" y="${h * .47}" width="${w * .2}" height="${h * .035}"/></g><path d="M0 ${h * .74} Q${w * .25} ${h * .70} ${w * .5} ${h * .74} T${w} ${h * .72} L${w} ${h} L0 ${h} Z" fill="#3a1c11"/><path d="M0 ${h * .84} Q${w * .3} ${h * .80} ${w * .6} ${h * .85} T${w} ${h * .83} L${w} ${h} L0 ${h} Z" fill="#22100a"/>`,
  emblem: (p) => `<g>
    <circle cx="-52" cy="30" r="86" fill="#8a3a20" stroke="${p.accent}" stroke-width="8"/><circle cx="-52" cy="30" r="58" fill="none" stroke="${p.accent}" stroke-width="4" opacity=".7"/>
    <circle cx="-52" cy="30" r="22" fill="${p.accent}"/><path d="M-52 -22 L-40 18 L-52 30 L-64 18 Z" fill="${p.light}" opacity=".8"/>
    <g stroke="#3a2414" stroke-width="10" stroke-linecap="round"><line x1="-90" y1="150" x2="120" y2="-150"/><line x1="120" y1="150" x2="-40" y2="-60"/></g>
    <path d="M120 -170 L100 -140 L132 -128 L112 -104 L142 -96 L96 -96 L106 -124 L78 -130 L102 -150 Z" fill="${p.light}"/>
    <path d="M-40 -110 Q-10 -186 48 -150 Q82 -128 66 -90 Q44 -60 -8 -70 Q-42 -76 -40 -110 Z" fill="url(#bronze)"/>
    <defs>${lin('bronze', [[0, '#ffe2a0'], [.5, '#c9a45c'], [1, '#7a5320']])}</defs>
    <path d="M-24 -130 Q6 -178 40 -140 Q54 -116 34 -98" fill="none" stroke="#fff3cf" stroke-width="5" opacity=".45"/>
    <path d="M-46 -112 Q-10 -108 16 -78 L2 -58 Q-28 -80 -52 -94 Z" fill="${p.ink}" opacity=".85"/>
    <circle cx="44" cy="-116" r="6" fill="${p.ink}"/>
    <rect x="-16" y="-100" width="84" height="12" rx="4" fill="#6b3a1e" transform="rotate(22)"/>
  </g>`,
});

/* 3. The Battle for Wesnoth */
GAMES.push({
  slug: 'wesnoth', dir: 'store', pal: { a: '#081c24', b: '#1f5754', c: '#e0b24a', ink: '#101a16', accent: '#c8442e', light: '#f6e2a2' },
  back: (w, h) => `${lin('sky', [[0, '#081c24'], [.5, '#1f5754'], [1, '#7a9a6a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(22, w, h * .35, '#fff6d8', 11)}<g fill="#f6e2a2" opacity=".9"><rect x="${w * .74}" y="${h * .12}" width="${h * .09}" height="${h * .09}"/><rect x="${w * .74 - h * .016}" y="${h * .12 - h * .016}" width="${h * .122}" height="${h * .122}" opacity=".35"/></g><path d="M0 ${h * .68} L${w * .12} ${h * .46} L${w * .24} ${h * .66} L${w * .38} ${h * .5} L${w * .52} ${h * .68} L${w * .66} ${h * .52} L${w * .8} ${h * .68} L${w} ${h * .54} L${w} ${h} L0 ${h} Z" fill="#16302c"/><path d="M0 ${h * .78} L${w * .16} ${h * .64} L${w * .3} ${h * .8} L${w * .5} ${h * .66} L${w * .7} ${h * .82} L${w * .86} ${h * .68} L${w} ${h * .8} L${w} ${h} L0 ${h} Z" fill="#0e211e"/>`,
  emblem: (p) => `<g>
    <g fill="#243a34" stroke="${p.ink}" stroke-width="4"><rect x="-88" y="-40" width="176" height="140"/><rect x="-70" y="-90" width="44" height="50"/><rect x="-16" y="-90" width="44" height="50"/><rect x="38" y="-90" width="44" height="50"/></g>
    <g fill="${p.ink}"><rect x="-60" y="-70" width="14" height="22"/><rect x="-6" y="-70" width="14" height="22"/><rect x="48" y="-70" width="14" height="22"/><path d="M-24 100 L-24 30 Q0 6 24 30 L24 100 Z"/></g>
    <path d="M-70 -110 L-40 -150 L-10 -110 Z" fill="${p.accent}"/><rect x="-70" y="-112" width="60" height="10" fill="${p.light}"/>
    <rect x="34" y="-170" width="6" height="84" fill="${p.light}"/><path d="M40 -170 L92 -158 L40 -134 Z" fill="${p.accent}"/>
    <g fill="${p.c}" opacity=".9"><rect x="-112" y="0" width="12" height="12"/><rect x="-112" y="24" width="12" height="12"/><rect x="-112" y="48" width="12" height="12"/></g>
    <g fill="${p.light}" opacity=".85"><rect x="-104" y="-8" width="10" height="10"/><rect x="-104" y="16" width="10" height="10"/><rect x="-104" y="40" width="10" height="10"/></g>
    <g fill="#fff" opacity=".25"><rect x="-88" y="-40" width="176" height="4"/></g>
  </g>`,
});

/* 4. Veloren */
GAMES.push({
  slug: 'veloren', dir: 'store', pal: { a: '#1b1636', b: '#4a3a7a', c: '#e0a98a', ink: '#12162a', accent: '#62d6c4', light: '#ffe2a0' },
  back: (w, h) => `${lin('sky', [[0, '#1b1636'], [.5, '#4a3a7a'], [.8, '#c07a8a'], [1, '#f2b98a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(26, w, h * .45, '#fff', 21)}<circle cx="${w * .25}" cy="${h * .3}" r="${h * .13}" fill="#ffe2a0" opacity=".85"/><circle cx="${w * .25 - h * .04}" cy="${h * .27}" r="${h * .13}" fill="#4a3a7a" opacity=".55"/><path d="M0 ${h * .7} L${w * .18} ${h * .44} L${w * .3} ${h * .62} L${w * .44} ${h * .36} L${w * .6} ${h * .66} L${w * .74} ${h * .48} L${w * .9} ${h * .7} L${w} ${h * .6} L${w} ${h} L0 ${h} Z" fill="#2b2350"/><path d="M0 ${h * .8} L${w * .2} ${h * .62} L${w * .36} ${h * .8} L${w * .56} ${h * .62} L${w * .8} ${h * .82} L${w} ${h * .68} L${w} ${h} L0 ${h} Z" fill="#1a1a36"/>`,
  emblem: (p) => `<g>
    <g stroke="${p.ink}" stroke-width="3" stroke-linejoin="round">
      <path d="M-120 60 L-120 0 L-60 -30 L0 0 L0 60 L-60 90 Z" fill="#3a5a6a"/>
      <path d="M-120 0 L-60 -30 L-60 30 L-120 60 Z" fill="#4f8a8a"/>
      <path d="M-60 -30 L0 0 L0 60 L-60 30 Z" fill="#2b4454"/>
      <path d="M-40 -66 L-40 -126 L20 -156 L80 -126 L80 -66 L20 -36 Z" fill="#6a4a8a"/>
      <path d="M-40 -126 L20 -156 L20 -96 L-40 -66 Z" fill="#8a6ab0"/>
      <path d="M20 -156 L80 -126 L80 -66 L20 -96 Z" fill="#5a3f7a"/>
      <path d="M20 -36 L80 -66 L80 -6 L20 24 Z" fill="#4a3268"/>
      <path d="M-40 -66 L20 -36 L20 24 L-40 -6 Z" fill="#7a5a9a"/>
      <path d="M90 -20 L90 -80 L140 -105 L190 -80 L190 -20 L140 5 Z" fill="#2f8a80"/>
      <path d="M90 -80 L140 -105 L140 -45 L90 -20 Z" fill="#62d6c4"/>
      <path d="M140 -105 L190 -80 L190 -20 L140 -45 Z" fill="#237068"/>
    </g>
    <g fill="${p.accent}" opacity=".85"><rect x="-100" y="80" width="86" height="8" rx="4"/><rect x="10" y="36" width="60" height="7" rx="3"/></g>
    <g fill="#fff" opacity=".2"><path d="M-38 -124 L20 -152 L20 -148 L-38 -120 Z"/><path d="M92 -78 L140 -101 L140 -97 L92 -74 Z"/></g>
  </g>`,
});

/* 5. Luanti */
GAMES.push({
  slug: 'luanti', dir: 'store', pal: { a: '#4a9fe0', b: '#a8dff5', c: '#3f7a2e', ink: '#2a1a0e', accent: '#7a4a24', light: '#ffe96a' },
  back: (w, h) => `${lin('sky', [[0, '#4a9fe0'], [.65, '#a8dff5'], [1, '#e2f4ff']])}<rect width="${w}" height="${h}" fill="url(#sky)"/><g fill="#fff" opacity=".85"><rect x="${w * .12}" y="${h * .14}" width="${w * .2}" height="${h * .06}"/><rect x="${w * .2}" y="${h * .10}" width="${w * .14}" height="${h * .05}"/><rect x="${w * .66}" y="${h * .2}" width="${w * .22}" height="${h * .06}"/><rect x="${w * .72}" y="${h * .16}" width="${w * .12}" height="${h * .05}"/></g><circle cx="${w * .82}" cy="${h * .12}" r="${h * .07}" fill="#fff07a"/><rect y="${h * .68}" width="${w}" height="${h * .32}" fill="#3f7a2e"/><rect y="${h * .68}" width="${w}" height="${h * .035}" fill="#6ab04a"/><g fill="#5a3a1e">${Array.from({ length: 10 }, (_, i) => `<rect x="${(i / 10) * w}" y="${h * .74 + (h * .14)}" width="${w / 10}" height="${h * .04}" opacity=".55"/>`).join('')}</g><g fill="#2f5f24" opacity=".7"><rect x="${w * .05}" y="${h * .64}" width="${w * .06}" height="${h * .05}"/><rect x="${w * .88}" y="${h * .62}" width="${w * .06}" height="${h * .07}"/></g>`,
  emblem: (p) => `<g>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-120 120 L-120 70 L-60 55 L0 70 L0 120 L-60 135 Z" fill="#6a4a2a"/><path d="M-120 70 L-60 55 L-60 100 L-120 115 Z" fill="#3f8a3a"/><path d="M-60 55 L0 70 L0 120 L-60 100 Z" fill="#2f6a2a"/>
      <rect x="-40" y="-20" width="52" height="112" fill="#7a4a24"/><rect x="-40" y="-20" width="18" height="112" fill="#5a3418"/>
      <path d="M-100 -40 L-60 -150 L60 -150 L100 -40 L0 10 Z" fill="#3f9a3a"/><path d="M-100 -40 L-60 -150 L-20 -150 L-50 -40 Z" fill="#62b84a"/><path d="M20 -150 L60 -150 L100 -40 L60 -40 Z" fill="#2a7a2e"/>
      <rect x="-30" y="-118" width="22" height="22" fill="#62b84a" stroke="none"/><rect x="10" y="-96" width="26" height="22" fill="#2a7a2e" stroke="none"/><rect x="30" y="-64" width="20" height="20" fill="#62b84a" stroke="none"/>
    </g>
    <g fill="${p.accent}" opacity=".9"><rect x="60" y="80" width="50" height="40"/><rect x="70" y="90" width="30" height="10" fill="#a87a4a"/></g>
    <g fill="${p.light}" stroke="${p.ink}" stroke-width="3"><rect x="-140" y="-140" width="30" height="30"/><rect x="120" y="-130" width="26" height="26"/></g>
  </g>`,
});

/* 6. OpenTTD */
GAMES.push({
  slug: 'openttd', dir: 'store', pal: { a: '#5a9fc9', b: '#cfe9f5', c: '#2f7a3e', ink: '#1c2a1c', accent: '#c8442e', light: '#f4e3a8' },
  back: (w, h) => `${lin('sky', [[0, '#5a9fc9'], [.6, '#cfe9f5'], [1, '#e8f4f8']])}<rect width="${w}" height="${h}" fill="url(#sky)"/><g fill="#fff" opacity=".8"><rect x="${w * .1}" y="${h * .12}" width="${w * .18}" height="${h * .05}"/><rect x="${w * .64}" y="${h * .08}" width="${w * .2}" height="${h * .05}"/></g><path d="M0 ${h * .56} Q${w * .25} ${h * .48} ${w * .5} ${h * .55} T${w} ${h * .52} L${w} ${h} L0 ${h} Z" fill="#6aa86a"/><path d="M0 ${h * .66} Q${w * .3} ${h * .6} ${w * .62} ${h * .66} T${w} ${h * .64} L${w} ${h} L0 ${h} Z" fill="#3f8a4e"/><g fill="#2f6a3a"><rect y="${h * .8}" width="${w}" height="${h * .2}"/></g><g stroke="#c8b98a" stroke-width="${h * .008}" opacity=".5">${Array.from({ length: 12 }, (_, i) => `<line x1="${w * i / 12}" y1="${h * .82}" x2="${w * i / 12 + w * .04}" y2="${h}"/>`).join('')}</g>`,
  emblem: (p) => `<g>
    <g stroke="${p.ink}" stroke-width="3" stroke-linejoin="round">
      <path d="M-170 110 L-30 40 L110 110 L-30 180 Z" fill="#7a6a4a"/><path d="M-170 110 L-30 40 L110 110 L-30 180 Z" fill="none" stroke="#d9c89a" stroke-width="4"/>
      <g stroke="#c8b98a" stroke-width="4"><line x1="-130" y1="130" x2="10" y2="60"/><line x1="-90" y1="150" x2="50" y2="80"/></g>
      <g stroke="${p.ink}" stroke-width="3"><line x1="-150" y1="74" x2="-110" y2="54"/><line x1="-110" y1="54" x2="-100" y2="94"/><line x1="-100" y1="94" x2="-140" y2="114"/><line x1="-140" y1="114" x2="-150" y2="74" fill="none"/></g>
      <g transform="rotate(-27)"><rect x="-90" y="-120" width="170" height="54" rx="8" fill="${p.accent}"/><rect x="-90" y="-120" width="170" height="18" rx="8" fill="#e06a4a"/><rect x="-60" y="-132" width="60" height="16" rx="4" fill="#8a2a1e"/><rect x="-78" y="-100" width="30" height="18" rx="3" fill="${p.light}"/><rect x="-38" y="-100" width="30" height="18" rx="3" fill="${p.light}"/><rect x="-80" y="-66" width="150" height="12" rx="5" fill="${p.ink}"/><rect x="60" y="-84" width="28" height="22" rx="3" fill="${p.light}"/><circle cx="-55" cy="-54" r="12" fill="${p.ink}"/><circle cx="35" cy="-54" r="12" fill="${p.ink}"/></g>
      <rect x="104" y="-156" width="8" height="150" fill="${p.ink}"/><circle cx="108" cy="-160" r="14" fill="${p.ink}"/><circle cx="108" cy="-160" r="8" fill="#62d66a"/><rect x="104" y="-120" width="34" height="22" rx="4" fill="${p.light}"/><circle cx="121" cy="-109" r="6" fill="${p.accent}"/>
    </g>
    <g fill="#fff" opacity=".25"><path d="M-88 -114 L80 -114 L80 -108 L-88 -108 Z"/></g>
  </g>`,
});

/* 7. Endless Sky */
GAMES.push({
  slug: 'endless-sky', dir: 'store', pal: { a: '#040814', b: '#0e2a4a', c: '#1f4f6a', ink: '#0a1420', accent: '#4fd1e8', light: '#ffd27a' },
  back: (w, h) => `${lin('sky', [[0, '#040814'], [.55, '#0e2a4a'], [1, '#1f4f6a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(90, w, h * .9, '#fff', 31)}${stars(20, w, h * .9, '#bff0ff', 37)}<circle cx="${w * .8}" cy="${h * .78}" r="${h * .3}" fill="#2a5a7a"/><circle cx="${w * .8 - h * .1}" cy="${h * .72}" r="${h * .22}" fill="#1f4a6a" opacity=".7"/><path d="M${w * .56} ${h * .5} Q${w * .8} ${h * .38} ${w} ${h * .5}" fill="none" stroke="#4fd1e8" stroke-width="3" opacity=".35"/><path d="M${w * .18} ${h * .08} Q${w * .3} ${h * .02} ${w * .42} ${h * .06}" fill="none" stroke="#4fd1e8" stroke-width="2" opacity=".3"/>`,
  emblem: (p) => `<g>
    <path d="M-190 20 L-40 -34 L70 -14 L190 34 L60 54 L-40 50 Z" fill="#9fb8c8"/>
    <path d="M-190 20 L-40 -34 L70 -14 L20 20 Z" fill="#d9e8f2"/>
    <path d="M20 20 L70 -14 L190 34 L80 42 Z" fill="#5a7a94"/>
    <path d="M-40 -34 L-10 -86 L36 -78 L70 -14 Z" fill="#c8dbe8"/><path d="M-10 -86 L36 -78 L10 -40 Z" fill="#ffd27a" opacity=".85"/>
    <rect x="-110" y="20" width="18" height="10" rx="3" fill="${p.accent}"/><rect x="-76" y="30" width="18" height="10" rx="3" fill="${p.accent}"/><rect x="-44" y="40" width="18" height="10" rx="3" fill="${p.accent}"/>
    <circle cx="-150" cy="16" r="7" fill="#fff"/><circle cx="20" cy="48" r="5" fill="#ff8a4a"/>
    <g fill="${p.accent}"><circle cx="-40" cy="56" r="20" opacity=".18"/><circle cx="60" cy="58" r="24" opacity=".15"/></g>
    <g transform="translate(-150 -110) scale(.45)"><path d="M-130 20 L-20 -30 L90 20 L-20 46 Z" fill="#6a8aa4"/><path d="M-30 -20 L0 -56 L30 -48 L40 -10 Z" fill="#9fb8c8"/></g>
  </g>`,
});

/* 8. OpenRA */
GAMES.push({
  slug: 'openra', dir: 'store', pal: { a: '#1c120e', b: '#5a2a1a', c: '#8a4a2a', ink: '#12140e', accent: '#e0a13a', light: '#f2d9a0' },
  back: (w, h) => `${lin('sky', [[0, '#1c120e'], [.5, '#5a2a1a'], [1, '#b06a3a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .7, h * .55, h * .4, 's2')}<defs>${rad('s2', [[0, '#f2d9a0', .55], [.5, '#e0a13a', .2], [1, '#e0a13a', 0]])}</defs><path d="M0 ${h * .7} L${w * .15} ${h * .6} L${w * .3} ${h * .7} L${w * .55} ${h * .62} L${w * .75} ${h * .72} L${w} ${h * .64} L${w} ${h} L0 ${h} Z" fill="#2a261c"/><g opacity=".3" stroke="#e0a13a" stroke-width="1">${Array.from({ length: 18 }, (_, i) => `<line x1="0" y1="${h * i / 18}" x2="${w}" y2="${h * i / 18}"/>`).join('')}</g>`,
  emblem: (p) => `<g>
    <rect x="-160" y="30" width="320" height="34" rx="10" fill="#3a442f"/><rect x="-130" y="-8" width="220" height="46" rx="10" fill="#4f5a3a"/><rect x="-130" y="-8" width="220" height="14" rx="7" fill="#6a7a4a"/>
    <rect x="-70" y="-48" width="110" height="44" rx="8" fill="#3a442f"/><rect x="-52" y="-38" width="34" height="16" rx="3" fill="${p.light}"/><rect x="-8" y="-38" width="34" height="16" rx="3" fill="${p.light}"/>
    <rect x="70" y="-46" width="14" height="46" fill="#3a442f"/><rect x="64" y="-66" width="84" height="26" rx="3" fill="#4f5a3a"/>
    <g fill="${p.ink}"><circle cx="-100" cy="66" r="28"/><circle cx="-40" cy="66" r="28"/><circle cx="30" cy="66" r="28"/><circle cx="90" cy="66" r="28"/></g>
    <g fill="#6a7a4a"><circle cx="-100" cy="66" r="12"/><circle cx="-40" cy="66" r="12"/><circle cx="30" cy="66" r="12"/><circle cx="90" cy="66" r="12"/></g>
    <g transform="translate(-40 -78)"><path d="M0 -22 L7 -7 L22 -7 L10 3 L14 18 L0 9 L-14 18 L-10 3 L-22 -7 L-7 -7 Z" fill="${p.accent}"/></g>
    <rect x="-160" y="24" width="320" height="6" fill="${p.light}" opacity=".35"/>
    <g fill="#f2d9a0" opacity=".6"><circle cx="-170" cy="10" r="4"/><circle cx="172" cy="18" r="4"/></g>
  </g>`,
});

/* 9. Warzone 2100 */
GAMES.push({
  slug: 'warzone2100', dir: 'store', pal: { a: '#12151a', b: '#3a2a24', c: '#8a4a20', ink: '#0c0f12', accent: '#ff8a2a', light: '#c9d4dc' },
  back: (w, h) => `${lin('sky', [[0, '#12151a'], [.55, '#3a2a24'], [1, '#c06a2a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .7, h * .62, h * .42, 's3')}<defs>${rad('s3', [[0, '#ffd27a', .7], [.4, '#ff8a2a', .3], [1, '#ff8a2a', 0]])}</defs><path d="M0 ${h * .74} L${w * .2} ${h * .68} L${w * .4} ${h * .76} L${w * .64} ${h * .66} L${w * .84} ${h * .76} L${w} ${h * .7} L${w} ${h} L0 ${h} Z" fill="#1c1c18"/><g stroke="#5a4a32" stroke-width="2" opacity=".5" fill="none">${Array.from({ length: 7 }, (_, i) => `<path d="M${w * i / 7} ${h * .82} l40 -22 l40 22 l-40 22 Z"/>`).join('')}</g><g stroke="#5a4a32" stroke-width="2" opacity=".35" fill="none"><line x1="0" y1="${h * .9}" x2="${w}" y2="${h * .78}"/><line x1="0" y1="${h * .78}" x2="${w}" y2="${h * .9}"/></g>`,
  emblem: (p) => `<g>
    <ellipse cx="0" cy="120" rx="150" ry="24" fill="#000" opacity=".4"/>
    <g stroke="${p.ink}" stroke-width="5" stroke-linejoin="round">
      <path d="M-80 110 L-40 20 L40 20 L80 110 L36 96 L0 120 L-36 96 Z" fill="#4a5560"/>
      <path d="M-60 100 L-32 30 L-10 30 L-20 104 Z" fill="#6a7884"/>
      <rect x="-56" y="-40" width="112" height="70" rx="12" fill="#5a6672"/><rect x="-56" y="-40" width="112" height="18" rx="9" fill="#7a8894"/>
      <rect x="-16" y="-72" width="32" height="40" rx="6" fill="#4a5560"/><rect x="-8" y="-112" width="16" height="46" rx="5" fill="#3a444e"/>
      <circle cx="0" cy="-8" r="22" fill="${p.accent}"/><circle cx="0" cy="-8" r="10" fill="#fff3cf"/>
      <rect x="-96" y="-16" width="44" height="22" rx="6" fill="#4a5560"/><rect x="52" y="-16" width="44" height="22" rx="6" fill="#4a5560"/>
    </g>
    <g fill="${p.accent}"><rect x="-110" y="-8" width="10" height="6"/><rect x="100" y="-8" width="10" height="6"/></g>
    <g fill="none" stroke="${p.light}" stroke-width="3" opacity=".6"><path d="M-70 -90 Q0 -140 70 -90"/><path d="M-92 -70 Q0 -132 92 -70"/></g>
  </g>`,
});

/* 10. Hedgewars */
GAMES.push({
  slug: 'hedgewars', dir: 'store', pal: { a: '#1f4a7a', b: '#6aa8d9', c: '#8a6a2a', ink: '#2a1a10', accent: '#ff6aa8', light: '#ffe27a' },
  back: (w, h) => `${lin('sky', [[0, '#1f4a7a'], [.6, '#6aa8d9'], [1, '#cfe9f5']])}<rect width="${w}" height="${h}" fill="url(#sky)"/><g fill="#fff" opacity=".8"><ellipse cx="${w * .2}" cy="${h * .16}" rx="${w * .14}" ry="${h * .04}"/><ellipse cx="${w * .78}" cy="${h * .1}" rx="${w * .15}" ry="${h * .04}"/></g><path d="M0 ${h * .66} Q${w * .25} ${h * .56} ${w * .5} ${h * .66} T${w} ${h * .62} L${w} ${h} L0 ${h} Z" fill="#6a9a3a"/><path d="M0 ${h * .76} Q${w * .3} ${h * .68} ${w * .6} ${h * .77} T${w} ${h * .74} L${w} ${h} L0 ${h} Z" fill="#4a7a2a"/><g fill="#2a4a1a" opacity=".6"><rect x="${w * .08}" y="${h * .72}" width="6" height="${h * .05}"/><rect x="${w * .08 - 4}" y="${h * .735}" width="14" height="5"/></g>`,
  emblem: (p) => `<g>
    <g stroke="${p.ink}" stroke-width="4">
      <circle cx="0" cy="20" r="112" fill="#8a5a2a"/>
      <path d="M-88 20 Q-70 -20 -30 -16 Q-40 4 -58 16 Z" fill="#6a3f1a" stroke="none"/>
      <ellipse cx="-80" cy="-42" rx="24" ry="28" fill="#8a5a2a"/><ellipse cx="80" cy="-42" rx="24" ry="28" fill="#8a5a2a"/>
      <ellipse cx="-80" cy="-42" rx="12" ry="15" fill="#c98a5a" stroke="none"/><ellipse cx="80" cy="-42" rx="12" ry="15" fill="#c98a5a" stroke="none"/>
      <ellipse cx="0" cy="62" rx="42" ry="32" fill="#e0b07a" stroke="none"/>
      <circle cx="-38" cy="-2" r="11" fill="#fff"/><circle cx="-35" cy="0" r="5" fill="${p.ink}"/><circle cx="38" cy="-2" r="11" fill="#fff"/><circle cx="35" cy="0" r="5" fill="${p.ink}"/>
      <ellipse cx="0" cy="42" rx="14" ry="10" fill="${p.ink}"/>
    </g>
    <path d="M-112 -72 Q0 -134 112 -72 L104 -58 Q0 -110 -104 -58 Z" fill="#4a6a3a" stroke="${p.ink}" stroke-width="4"/>
    <path d="M-6 -108 L0 -150 L6 -108 Z" fill="${p.light}" stroke="${p.ink}" stroke-width="3"/>
    <g fill="none" stroke="${p.accent}" stroke-width="5"><circle cx="0" cy="14" r="132" opacity=".75"/><line x1="0" y1="-140" x2="0" y2="-118"/><line x1="0" y1="146" x2="0" y2="124"/><line x1="-146" y1="14" x2="-124" y2="14"/><line x1="146" y1="14" x2="124" y2="14"/></g>
  </g>`,
});

/* 11. FreeCol */
GAMES.push({
  slug: 'freecol', dir: 'store', pal: { a: '#081c3a', b: '#1f4f8a', c: '#e0b25a', ink: '#101820', accent: '#e8c25a', light: '#fff0c4' },
  back: (w, h) => `${lin('sky', [[0, '#081c3a'], [.5, '#1f4f8a'], [.8, '#d9853f'], [1, '#f2c06a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(20, w, h * .35, '#fff', 41)}${glow(w * .75, h * .6, h * .38, 's4')}<defs>${rad('s4', [[0, '#ffe2a0', .8], [.4, '#ffb347', .3], [1, '#ffb347', 0]])}</defs><circle cx="${w * .75}" cy="${h * .6}" r="${h * .075}" fill="#ffe9a8"/><path d="M0 ${h * .68} Q${w * .2} ${h * .64} ${w * .4} ${h * .68} T${w} ${h * .66} L${w} ${h} L0 ${h} Z" fill="#1f4f7a"/><path d="M0 ${h * .74} Q${w * .3} ${h * .70} ${w * .6} ${h * .75} T${w} ${h * .73} L${w} ${h} L0 ${h} Z" fill="#123252"/>`,
  emblem: (p) => `<g>
    <ellipse cx="0" cy="118" rx="160" ry="20" fill="#0a1a2e" opacity=".5"/>
    <path d="M-150 78 Q-100 112 0 112 Q90 112 150 70 L128 64 Q70 94 0 94 Q-70 94 -124 70 Z" fill="#3a2416"/>
    <path d="M-150 78 Q-100 112 0 112 Q90 112 150 70 L140 54 L-140 54 Z" fill="#5a3a24"/><rect x="-146" y="48" width="296" height="12" rx="4" fill="${p.accent}"/>
    <rect x="-110" y="2" width="8" height="52" fill="#3a2416"/><rect x="-8" y="-70" width="10" height="124" fill="#3a2416"/><rect x="86" y="-26" width="8" height="80" fill="#3a2416"/>
    <g fill="url(#sail)"><defs>${lin('sail', [[0, '#fff4d8'], [.6, '#e8c78e'], [1, '#b08450']])}</defs>
      <path d="M-104 4 Q-74 18 -46 4 L-46 44 Q-74 52 -104 42 Z"/><path d="M-104 -40 Q-74 -26 -46 -40 L-46 0 Q-74 8 -104 -2 Z"/>
      <path d="M-2 -64 Q40 -46 78 -64 L78 -20 Q40 -4 -2 -22 Z"/><path d="M-2 -16 Q40 2 78 -16 L78 30 Q40 44 -2 30 Z"/>
      <path d="M92 -22 Q120 -10 148 -22 L148 18 Q120 28 92 20 Z"/>
    </g>
    <g stroke="#1e120b" stroke-width="2" opacity=".6"><line x1="-110" y1="0" x2="-150" y2="54"/><line x1="-8" y1="-70" x2="-120" y2="48"/><line x1="-8" y1="-70" x2="120" y2="50"/><line x1="86" y1="-26" x2="140" y2="52"/></g>
    <path d="M-8 -70 L-8 -100 L26 -92 L-8 -84 Z" fill="#c8442e"/>
    <path d="M-46 112 Q-20 100 0 108 Q26 100 52 112" fill="none" stroke="#bfe4f7" stroke-width="5" opacity=".7"/>
  </g>`,
});

/* 12. Unknown Horizons */
GAMES.push({
  slug: 'unknown-horizons', dir: 'store', pal: { a: '#0f5a6a', b: '#3aa8a8', c: '#e0c48a', ink: '#1a2a26', accent: '#e07a3a', light: '#fff2c8' },
  back: (w, h) => `${lin('sky', [[0, '#0f5a6a'], [.45, '#3aa8a8'], [.75, '#f2d9a0'], [1, '#e0b07a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/><circle cx="${w * .8}" cy="${h * .2}" r="${h * .1}" fill="#fff2c8" opacity=".75"/>${glow(w * .8, h * .2, h * .3, 's5')}<defs>${rad('s5', [[0, '#fff2c8', .8], [1, '#fff2c8', 0]])}</defs><path d="M0 ${h * .62} Q${w * .25} ${h * .56} ${w * .5} ${h * .62} T${w} ${h * .6} L${w} ${h} L0 ${h} Z" fill="#2a9aa8"/><path d="M0 ${h * .72} Q${w * .3} ${h * .66} ${w * .6} ${h * .73} T${w} ${h * .7} L${w} ${h} L0 ${h} Z" fill="#1a6f80"/><g fill="none" stroke="#bfe8e0" stroke-width="3" opacity=".45"><path d="M${w * .1} ${h * .82} q30 -10 60 0 t60 0"/><path d="M${w * .55} ${h * .88} q30 -10 60 0 t60 0"/></g>`,
  emblem: (p) => `<g>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-160 100 L-80 66 L80 100 L0 140 Z" fill="#e0c48a"/>
      <path d="M-80 66 L80 100 L80 64 L-80 30 Z" fill="#3f8a4a"/>
      <path d="M-160 100 L-80 66 L-80 30 L-160 64 Z" fill="#5aa85a"/>
      <path d="M-80 30 L80 64 L80 64 L-80 30 Z" fill="#2f6a3a"/>
    </g>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-104" y="-36" width="64" height="66" fill="#f2e2c4"/><rect x="-112" y="-52" width="80" height="20" fill="#d96a3a"/><rect x="-88" y="-8" width="18" height="38" fill="#7a4a2a"/><rect x="-56" y="-18" width="16" height="16" fill="#bfe8f0"/>
      <rect x="-16" y="-72" width="40" height="102" fill="#f2e2c4"/><path d="M-24 -72 L4 -104 L32 -72 Z" fill="#d96a3a"/><rect x="0" y="-34" width="12" height="18" fill="#7a4a2a"/>
    </g>
    <g stroke="${p.ink}" stroke-width="4"><rect x="-130" y="94" width="300" height="10" fill="#7a4a2a" stroke="none"/></g>
    <g stroke="#1a5a1a" stroke-width="5" fill="none"><path d="M120 96 Q128 50 116 16"/></g>
    <g fill="#2f8a3a"><path d="M116 16 Q86 4 76 26 Q100 34 116 16 Z"/><path d="M118 22 Q146 10 158 30 Q134 40 118 22 Z"/><path d="M114 8 Q96 -16 112 -30 Q128 -16 114 8 Z"/><path d="M122 12 Q146 -10 162 -2 Q146 14 122 12 Z"/></g>
    <path d="M60 96 L60 4 L94 20 L60 34 Z" fill="#fff4d8" stroke="${p.ink}" stroke-width="3"/><rect x="56" y="96" width="42" height="14" rx="6" fill="#7a4a2a" stroke="${p.ink}" stroke-width="3"/>
  </g>`,
});

/* 13. Widelands */
GAMES.push({
  slug: 'widelands', dir: 'store', pal: { a: '#12261a', b: '#2f5a30', c: '#6a8a3a', ink: '#101810', accent: '#d9a441', light: '#f2e2a8' },
  back: (w, h) => `${lin('sky', [[0, '#12261a'], [.5, '#2f5a30'], [1, '#c9a45c']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .68, h * .5, h * .36, 's6')}<defs>${rad('s6', [[0, '#f2e2a8', .6], [.5, '#d9a441', .2], [1, '#d9a441', 0]])}</defs><path d="M0 ${h * .68} Q${w * .2} ${h * .58} ${w * .42} ${h * .68} T${w * .84} ${h * .64} L${w} ${h * .66} L${w} ${h} L0 ${h} Z" fill="#1f3a20"/><path d="M0 ${h * .78} Q${w * .3} ${h * .7} ${w * .6} ${h * .79} T${w} ${h * .76} L${w} ${h} L0 ${h} Z" fill="#152a18"/><g fill="#0e1c10">${Array.from({ length: 9 }, (_, i) => `<path d="M${w * .05 + i * w * .11} ${h * .78} l${h * .035} -${h * .14} l${h * .035} ${h * .14} Z"/><path d="M${w * .05 + i * w * .11 - h * .03} ${h * .74} l${h * .065} -${h * .12} l${h * .065} ${h * .12} Z" opacity=".85"/>`).join('')}</g>`,
  emblem: (p) => `<g>
    <ellipse cx="0" cy="118" rx="160" ry="22" fill="#000" opacity=".35"/>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-110" y="10" width="220" height="100" fill="#7a5a32"/><rect x="-110" y="10" width="220" height="18" fill="#5a3f22"/>
      <path d="M-130 10 L0 -66 L130 10 Z" fill="#4a6a2a"/><path d="M-130 10 L0 -66 L-60 -66 L-130 -10 Z" fill="#6a8a3a"/>
      <path d="M-130 10 L-110 10 L-110 110 L-90 110 L-90 10 L-60 10 L-60 110 L-40 110 L-40 10 L40 10 L40 110 L60 110 L60 10 L90 10 L90 110 L110 110 L110 10 L130 10 Z" fill="#6a8a3a" stroke="none"/>
      <rect x="-22" y="46" width="44" height="64" fill="#3a2414"/>
      <path d="M-12 -60 L-12 -118 L10 -118 L10 -60 Z" fill="#9a8a6a"/><path d="M-18 -118 L-1 -140 L16 -118 Z" fill="#5a3f22"/>
    </g>
    <g stroke="#e2c98a" stroke-width="3"><line x1="-16" y1="-84" x2="-50" y2="-58"/><line x1="16" y1="-84" x2="50" y2="-58"/></g>
    <g fill="#c9b48a" stroke="${p.ink}" stroke-width="3"><path d="M-64 -76 L-44 -86 L-44 -54 L-54 -44 L-64 -54 Z"/><path d="M64 -76 L44 -86 L44 -54 L54 -44 L64 -54 Z"/></g>
    <g transform="translate(0 -98)"><circle r="20" fill="#8a3a24" stroke="${p.ink}" stroke-width="4"/><circle r="10" fill="none" stroke="${p.accent}" stroke-width="4"/><rect x="-3" y="-16" width="6" height="32" fill="${p.accent}"/></g>
    <g fill="#3a2414"><rect x="-80" y="46" width="22" height="24"/><rect x="58" y="46" width="22" height="24"/></g>
  </g>`,
});

/* 14. Xonotic */
GAMES.push({
  slug: 'xonotic', dir: 'store', pal: { a: '#0b0b12', b: '#2a1424', c: '#6a2a3a', ink: '#0a0a10', accent: '#ff5a2a', light: '#62e8ff' },
  back: (w, h) => `${lin('sky', [[0, '#0b0b12'], [.55, '#2a1424'], [1, '#6a2a3a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .72, h * .5, h * .42, 's7')}<defs>${rad('s7', [[0, '#62e8ff', .45], [.5, '#ff5a2a', .2], [1, '#ff5a2a', 0]])}</defs><g stroke="#62e8ff" stroke-width="2" opacity=".22">${Array.from({ length: 10 }, (_, i) => `<line x1="${w * i / 10}" y1="${h * .35}" x2="${w * (i - 2) / 6}" y2="${h}"/>`).join('')}</g><g stroke="#ff5a2a" stroke-width="1" opacity=".25">${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${h * .4 + i * h * .07}" x2="${w}" y2="${h * .4 + i * h * .07}"/>`).join('')}</g><path d="M0 ${h * .78} L${w * .22} ${h * .72} L${w * .5} ${h * .8} L${w * .78} ${h * .7} L${w} ${h * .78} L${w} ${h} L0 ${h} Z" fill="#12101a"/>`,
  emblem: (p) => `<g>
    <g fill="none" stroke="${p.light}" stroke-width="6" opacity=".85"><circle r="112" stroke-dasharray="160 44"/><circle r="72" stroke-width="3" opacity=".6"/></g>
    <g stroke="${p.accent}" stroke-width="8" stroke-linecap="round"><line x1="-150" y1="0" x2="-86" y2="0"/><line x1="86" y1="0" x2="150" y2="0"/><line x1="0" y1="-150" x2="0" y2="-86"/><line x1="0" y1="86" x2="0" y2="150"/></g>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-110 -30 L40 -54 L124 -20 L40 6 L-70 14 Z" fill="#3a4454"/><path d="M-110 -30 L40 -54 L50 -38 L-80 -10 Z" fill="#5a6878"/>
      <path d="M-20 4 L24 0 L18 46 L-12 52 Z" fill="#2a303c"/><rect x="-70" y="8" width="26" height="14" rx="4" fill="${p.accent}"/>
      <path d="M124 -20 L150 -30 L156 -14 L128 -6 Z" fill="${p.light}"/>
    </g>
    <g fill="${p.light}"><circle cx="-84" cy="-4" r="6"/><circle cx="6" cy="-28" r="9" opacity=".9"/></g>
    <g fill="none" stroke="${p.accent}" stroke-width="5" opacity=".8"><path d="M-120 60 Q-60 100 0 56 T130 60"/><path d="M120 -70 Q60 -100 10 -76"/></g>
    <g fill="${p.light}" opacity=".5"><circle cx="-130" cy="-84" r="4"/><circle cx="140" cy="90" r="5"/><circle cx="70" cy="-118" r="3"/></g>
  </g>`,
});

/* 15. BZFlag */
GAMES.push({
  slug: 'bzflag', dir: 'store', pal: { a: '#3a5a8a', b: '#8aaad0', c: '#d9c08a', ink: '#1a1a1e', accent: '#2f6fd9', light: '#ff6a4a' },
  back: (w, h) => `${lin('sky', [[0, '#3a5a8a'], [.6, '#8aaad0'], [.85, '#f2d9b0']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .76, h * .5, h * .4, 's8')}<defs>${rad('s8', [[0, '#fff2c8', .8], [.5, '#ffb347', .25], [1, '#ffb347', 0]])}</defs><g fill="#fff" opacity=".7"><ellipse cx="${w * .22}" cy="${h * .16}" rx="${w * .16}" ry="${h * .045}"/><ellipse cx="${w * .7}" cy="${h * .12}" rx="${w * .12}" ry="${h * .04}"/></g><path d="M0 ${h * .66} L${w * .3} ${h * .6} L${w * .6} ${h * .68} L${w} ${h * .62} L${w} ${h} L0 ${h} Z" fill="#c9b07a"/><g stroke="#a88c5a" stroke-width="2" opacity=".6">${Array.from({ length: 9 }, (_, i) => `<line x1="${w * .5}" y1="${h * .68}" x2="${w * (i / 8 - .4) + w * .5}" y2="${h}"/>`).join('')}<line x1="0" y1="${h * .78}" x2="${w}" y2="${h * .78}"/><line x1="0" y1="${h * .9}" x2="${w}" y2="${h * .9}"/></g>`,
  emblem: (p) => `<g>
    <ellipse cx="0" cy="108" rx="150" ry="24" fill="#3a2a1a" opacity=".35"/>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-34" y="-46" width="120" height="40" rx="12" fill="#4a7ad9"/><rect x="-34" y="-46" width="120" height="14" rx="7" fill="#7aa4f2"/>
      <path d="M-90 30 L-50 -20 L70 -20 L110 30 L80 70 L-64 70 Z" fill="#2f5fb9"/>
      <g transform="translate(10 -14)"><rect x="-14" y="6" width="74" height="44" rx="10" fill="#3a6ad0"/><rect x="0" y="26" width="70" height="14" rx="7" fill="#26324a"/><rect x="46" y="6" width="66" height="16" rx="8" fill="#26324a"/></g>
      <rect x="-78" y="70" width="170" height="20" rx="10" fill="#26324a"/>
      <g fill="#ff6a4a"><rect x="-114" y="34" width="38" height="48" rx="12"/></g><rect x="-112" y="18" width="34" height="20" rx="8" fill="#ffb03a"/>
    </g>
    <g fill="${p.ink}"><circle cx="-40" cy="60" r="10"/><circle cx="-16" cy="60" r="10"/><circle cx="64" cy="60" r="10"/><circle cx="88" cy="60" r="10"/></g>
    <rect x="128" y="-160" width="8" height="250" fill="#3a2a1a"/><path d="M136 -160 L220 -146 L136 -118 Z" fill="${p.light}"/><rect x="136" y="-160" width="84" height="8" fill="#fff" opacity=".3"/>
    <g fill="none" stroke="${p.light}" stroke-width="5" opacity=".8"><path d="M-130 -72 Q-60 -100 -14 -52"/><path d="M-130 -56 Q-70 -80 -30 -46"/></g>
    <g fill="${p.light}"><circle cx="-128" cy="-70" r="7"/><circle cx="-130" cy="-54" r="6"/></g>
  </g>`,
});

/* 16. Teeworlds */
GAMES.push({
  slug: 'teeworlds', dir: 'store', pal: { a: '#4a2a16', b: '#9a6a3a', c: '#e0b07a', ink: '#2a160a', accent: '#2fbfb5', light: '#ffe9c4' },
  back: (w, h) => `${lin('sky', [[0, '#4a2a16'], [.55, '#9a6a3a'], [1, '#e0b07a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .7, h * .42, h * .45, 's9')}<defs>${rad('s9', [[0, '#ffe9c4', .55], [1, '#ffe9c4', 0]])}</defs><g fill="#3a2210" opacity=".85"><path d="M0 ${h * .66} L${w * .18} ${h * .5} L${w * .34} ${h * .66} L${w * .5} ${h * .54} L${w * .7} ${h * .68} L${w * .86} ${h * .52} L${w} ${h * .66} L${w} ${h} L0 ${h} Z"/></g><path d="M0 ${h * .78} Q${w * .25} ${h * .74} ${w * .5} ${h * .78} T${w} ${h * .76} L${w} ${h} L0 ${h} Z" fill="#2a170c"/><g fill="#1e1008" opacity=".7"><rect x="${w * .1}" y="${h * .84}" width="${w * .12}" height="${h * .03}"/><rect x="${w * .66}" y="${h * .88}" width="${w * .16}" height="${h * .03}"/></g>`,
  emblem: (p) => `<g>
    <g stroke="${p.ink}" stroke-width="4">
      <circle cx="-72" cy="10" r="64" fill="#c98a4a"/><ellipse cx="-72" cy="26" rx="30" ry="26" fill="${p.light}"/>
      <circle cx="-92" cy="-2" r="9" fill="#fff"/><circle cx="-90" cy="0" r="4" fill="${p.ink}"/><circle cx="-56" cy="-2" r="9" fill="#fff"/><circle cx="-58" cy="0" r="4" fill="${p.ink}"/>
      <ellipse cx="-72" cy="64" rx="34" ry="14" fill="${p.ink}"/><rect x="-104" y="84" width="20" height="22" rx="8" fill="${p.ink}"/><rect x="-60" y="84" width="20" height="22" rx="8" fill="${p.ink}"/>
      <circle cx="76" cy="34" r="56" fill="${p.accent}"/><ellipse cx="76" cy="48" rx="26" ry="22" fill="#cffaf5"/>
      <circle cx="58" cy="24" r="8" fill="#fff"/><circle cx="60" cy="26" r="4" fill="${p.ink}"/><circle cx="92" cy="24" r="8" fill="#fff"/><circle cx="90" cy="26" r="4" fill="${p.ink}"/>
      <ellipse cx="76" cy="82" rx="30" ry="12" fill="${p.ink}"/><rect x="48" y="100" width="18" height="20" rx="7" fill="${p.ink}"/><rect x="88" y="100" width="18" height="20" rx="7" fill="${p.ink}"/>
    </g>
    <path d="M-16 -8 L76 -36" stroke="${p.light}" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="M76 -36 L110 -64" stroke="${p.ink}" stroke-width="5" stroke-dasharray="2 8" stroke-linecap="round" fill="none"/>
    <circle cx="114" cy="-68" r="9" fill="${p.light}" stroke="${p.ink}" stroke-width="3"/>
    <g fill="#e05a6a"><path d="M-8 -64 q8 -12 16 0 q-8 12 -16 0 Z"/><path d="M8 -48 q7 -10 14 0 q-7 10 -14 0 Z"/></g>
    <g fill="none" stroke="${p.light}" stroke-width="4" opacity=".65"><path d="M-140 70 Q-120 54 -100 70"/><path d="M110 96 Q130 80 150 96"/></g>
  </g>`,
});

/* 17. FlightGear */
GAMES.push({
  slug: 'flightgear', dir: 'store', pal: { a: '#1f5a9a', b: '#6ab0e8', c: '#cfe4f5', ink: '#10202a', accent: '#d94a2a', light: '#ffffff' },
  back: (w, h) => `${lin('sky', [[0, '#1f5a9a'], [.55, '#6ab0e8'], [.82, '#cfe4f5'], [1, '#f2d9b0']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .78, h * .3, h * .34, 's10')}<defs>${rad('s10', [[0, '#fff8dc', .85], [.4, '#ffe2a0', .3], [1, '#ffe2a0', 0]])}</defs><circle cx="${w * .78}" cy="${h * .3}" r="${h * .065}" fill="#fff8dc"/><g fill="#fff" opacity=".85"><ellipse cx="${w * .18}" cy="${h * .62}" rx="${w * .2}" ry="${h * .05}"/><ellipse cx="${w * .3}" cy="${h * .56}" rx="${w * .14}" ry="${h * .04}"/><ellipse cx="${w * .72}" cy="${h * .74}" rx="${w * .24}" ry="${h * .06}"/></g><path d="M0 ${h * .74} L${w * .16} ${h * .56} L${w * .3} ${h * .7} L${w * .46} ${h * .54} L${w * .62} ${h * .74} L${w * .8} ${h * .62} L${w} ${h * .76} L${w} ${h} L0 ${h} Z" fill="#2f5a3a" opacity=".8"/><path d="M0 ${h * .84} Q${w * .3} ${h * .76} ${w * .6} ${h * .86} T${w} ${h * .82} L${w} ${h} L0 ${h} Z" fill="#1f3a26"/>`,
  emblem: (p) => `<g>
    <g transform="rotate(-18)">
      <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
        <path d="M-170 8 Q-90 -18 40 -14 L170 2 L40 22 Q-90 22 -170 8 Z" fill="#e8eef2"/>
        <path d="M-170 8 Q-90 -18 40 -14 L40 2 Q-90 8 -160 14 Z" fill="#ffffff"/>
        <path d="M-20 -10 L40 -100 L70 -96 L46 -10 Z" fill="#c8d4dc"/><path d="M6 -30 L40 -100 L56 -98 L34 -28 Z" fill="#e8eef2"/>
        <path d="M40 -14 L-30 -96 L-58 -92 L-14 -14 Z" fill="#a8b8c4"/>
        <path d="M-20 16 L64 92 L94 86 L44 16 Z" fill="#b8c8d4"/><path d="M4 30 L78 90 L92 86 L46 18 Z" fill="#e8eef2"/>
        <path d="M-150 8 L-184 -6 L-184 12 L-156 16 Z" fill="${p.accent}"/><rect x="-130" y="-4" width="40" height="10" rx="4" fill="${p.accent}"/>
        <circle cx="40" cy="-4" r="26" fill="#5a6a78" opacity=".85"/><circle cx="40" cy="-4" r="10" fill="#c8d4dc"/>
        <rect x="18" y="-104" width="80" height="9" rx="4" fill="#3a4450"/><rect x="18" y="-104" width="80" height="9" rx="4" fill="#3a4450" transform="rotate(8 58 -100)"/>
        <circle cx="52" cy="-104" r="10" fill="#3a4450"/>
      </g>
      <g fill="#fff" opacity=".6"><path d="M-10 -8 L60 -8 L60 -4 L-10 -4 Z"/></g>
    </g>
    <g transform="translate(132 88)" fill="none" stroke="${p.light}" stroke-width="4" opacity=".85"><circle r="24"/><path d="M0 -34 L0 -22 M0 22 L0 34 M-34 0 L-22 0 M22 0 L34 0 M0 0 L12 -14"/></g>
    <g fill="#fff" opacity=".7"><ellipse cx="150" cy="-116" rx="40" ry="10"/><ellipse cx="176" cy="-132" rx="26" ry="8"/></g>
  </g>`,
});

/* 18. Pioneer */
GAMES.push({
  slug: 'pioneer', dir: 'store', pal: { a: '#070818', b: '#1e1544', c: '#5a2a6a', ink: '#0c0a1e', accent: '#ffb24a', light: '#7ae8e0' },
  back: (w, h) => `${lin('sky', [[0, '#070818'], [.5, '#1e1544'], [1, '#5a2a6a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(80, w, h * .95, '#fff', 51)}${stars(24, w, h * .95, '#bff0ff', 57)}<circle cx="${w * .22}" cy="${h * .76}" r="${h * .16}" fill="#2a5a7a" opacity=".55"/>`,
  emblem: (p) => `<g>
    <circle cx="-10" cy="10" r="96" fill="url(#planet)"/>
    <defs>${lin('planet', [[0, '#ffb24a'], [.45, '#c05a5a'], [1, '#3a1f5a']], false)}</defs>
    <g fill="none" stroke="${p.light}" stroke-width="6" opacity=".7"><ellipse cx="-10" cy="10" rx="160" ry="40" transform="rotate(-18 -10 10)"/></g>
    <path d="M-160 30 Q-10 -80 140 -20" fill="none" stroke="${p.accent}" stroke-width="10" opacity=".5" transform="rotate(-18 -10 10)"/>
    <g transform="translate(88 -78) rotate(-14)" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round">
      <path d="M-74 0 L-20 -22 L36 -10 L74 12 L20 22 L-30 18 Z" fill="#c8d4e0"/><path d="M-74 0 L-20 -22 L-6 -4 L-48 8 Z" fill="#eef4fa"/><path d="M20 22 L74 12 L36 -10 L12 0 Z" fill="#6a7a94"/>
      <path d="M-16 -20 L4 -52 L28 -46 L34 -10 Z" fill="${p.light}"/><path d="M-44 12 L-52 34 L-26 22 Z" fill="${p.accent}"/><rect x="-62" y="6" width="12" height="8" rx="3" fill="${p.accent}"/>
    </g>
    <g fill="${p.light}"><circle cx="-130" cy="-92" r="5"/><circle cx="136" cy="52" r="4"/><circle cx="-108" cy="98" r="3"/></g>
    <g fill="#fff" opacity=".25"><circle cx="-10" cy="10" r="96" fill="none" stroke="#fff" stroke-width="2"/></g>
  </g>`,
});

/* 19. Speed Dreams */
GAMES.push({
  slug: 'speed-dreams', dir: 'store', pal: { a: '#120c10', b: '#4a1420', c: '#c04a2a', ink: '#0c0a0e', accent: '#ffb02a', light: '#ffffff' },
  back: (w, h) => `${lin('sky', [[0, '#120c10'], [.5, '#4a1420'], [1, '#c04a2a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${glow(w * .7, h * .58, h * .42, 's11')}<defs>${rad('s11', [[0, '#ffd27a', .75], [.4, '#ff8a2a', .3], [1, '#ff8a2a', 0]])}</defs><g fill="#1a1014"><rect x="${w * .08}" y="${h * .44}" width="${w * .05}" height="${h * .26}"/><rect x="${w * .16}" y="${h * .5}" width="${w * .07}" height="${h * .2}"/><rect x="${w * .78}" y="${h * .46}" width="${w * .05}" height="${h * .24}"/><rect x="${w * .86}" y="${h * .52}" width="${w * .06}" height="${h * .18}"/></g><path d="M0 ${h * .7} Q${w * .25} ${h * .64} ${w * .5} ${h * .7} T${w} ${h * .68} L${w} ${h} L0 ${h} Z" fill="#222"/>`,
  emblem: (p) => `<g>
    <g opacity=".7"><rect x="-250" y="-60" width="180" height="10" rx="5" fill="${p.accent}"/><rect x="-280" y="-20" width="200" height="10" rx="5" fill="${p.light}"/><rect x="-240" y="24" width="160" height="10" rx="5" fill="${p.accent}"/></g>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-170 52 L-120 6 L70 -4 L120 26 L190 34 L180 74 L-170 74 Z" fill="#d83a2a"/>
      <path d="M-120 6 L70 -4 L40 26 L-132 36 Z" fill="#f2603a"/><path d="M70 -4 L120 26 L60 36 L40 26 Z" fill="#8a1a14"/>
      <rect x="-150" y="42" width="300" height="20" rx="8" fill="${p.ink}"/>
      <path d="M150 34 L200 20 L204 40 L180 46 Z" fill="${p.ink}"/><rect x="150" y="0" width="10" height="46" fill="${p.ink}"/><rect x="138" y="-8" width="56" height="12" rx="3" fill="${p.accent}"/>
      <circle cx="-90" cy="76" r="40" fill="${p.ink}"/><circle cx="-90" cy="76" r="20" fill="${p.accent}"/><circle cx="-90" cy="76" r="7" fill="${p.light}"/>
      <circle cx="96" cy="76" r="40" fill="${p.ink}"/><circle cx="96" cy="76" r="20" fill="${p.accent}"/><circle cx="96" cy="76" r="7" fill="${p.light}"/>
      <rect x="-30" y="8" width="70" height="16" rx="5" fill="${p.light}" opacity=".8"/>
    </g>
    <g fill="#fff" opacity=".85"><rect x="130" y="48" width="18" height="8"/><rect x="148" y="48" width="18" height="8"/><rect x="166" y="48" width="18" height="8"/><rect x="130" y="56" width="18" height="8" fill="${p.ink}"/><rect x="148" y="56" width="18" height="8" fill="${p.ink}"/><rect x="166" y="56" width="18" height="8" fill="${p.ink}"/></g>
  </g>`,
});

/* 20. Frozen Bubble */
GAMES.push({
  slug: 'frozen-bubble', dir: 'store', pal: { a: '#0f2a5a', b: '#2f7ac9', c: '#bfe8f5', ink: '#10203a', accent: '#ff5a8a', light: '#fff07a' },
  back: (w, h) => `${lin('sky', [[0, '#0f2a5a'], [.55, '#2f7ac9'], [1, '#bfe8f5']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(40, w, h * .4, '#fff', 61)}<g fill="#fff" opacity=".85"><circle cx="${w * .18}" cy="${h * .2}" r="${h * .035}"/><circle cx="${w * .78}" cy="${h * .14}" r="${h * .05}"/><circle cx="${w * .62}" cy="${h * .3}" r="${h * .025}"/></g><g fill="#bfe8f5" opacity=".8"><path d="M${w * .06} ${h * .7} L${w * .12} ${h * .58} L${w * .18} ${h * .7} Z"/><path d="M${w * .84} ${h * .72} L${w * .9} ${h * .6} L${w * .96} ${h * .72} Z"/></g><path d="M0 ${h * .74} Q${w * .25} ${h * .68} ${w * .5} ${h * .75} T${w} ${h * .72} L${w} ${h} L0 ${h} Z" fill="#e2f4fa"/><path d="M0 ${h * .86} Q${w * .3} ${h * .8} ${w * .6} ${h * .87} T${w} ${h * .84} L${w} ${h} L0 ${h} Z" fill="#9fd4ea"/>`,
  emblem: (p) => {
    const b = (cx, cy, r, c) => `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/><circle cx="${cx - r * .3}" cy="${cy - r * .3}" r="${r * .28}" fill="#fff" opacity=".6"/><path d="M${cx - r * .7} ${cy + r * .35} Q${cx} ${cy + r * .95} ${cx + r * .7} ${cy + r * .35}" fill="none" stroke="#fff" stroke-width="${r * .12}" opacity=".35"/></g>`;
    return `<g stroke="${p.ink}" stroke-width="4">
      ${b(0, -30, 56, '#4aa8f2')}${b(-98, 14, 52, '#ff5a8a')}${b(98, 14, 52, '#ffd24a')}${b(-52, 96, 50, '#5ad97a')}${b(54, 98, 50, '#b07af2')}${b(0, 52, 46, '#ff8a3a')}${b(-150, 104, 36, '#4aa8f2')}${b(152, 106, 36, '#ff5a8a')}
    </g>
    <g fill="#fff" opacity=".85"><path d="M-176 -116 l8 18 l18 8 l-18 8 l-8 18 l-8 -18 l-18 -8 l18 -8 Z"/><path d="M150 -124 l6 14 l14 6 l-14 6 l-6 14 l-6 -14 l-14 -6 l14 -6 Z"/></g>
    <g fill="none" stroke="${p.light}" stroke-width="5" stroke-linecap="round"><line x1="-40" y1="150" x2="-40" y2="182"/></g>
    <g fill="none" stroke="#fff" stroke-width="3" opacity=".45"><circle cx="0" cy="20" r="150" stroke-dasharray="6 14"/></g>`;
  },
});

/* 21. Road to Jerusalem (Caravan Games) */
GAMES.push({
  slug: 'jerusalem', dir: 'app/ui/art/covers', pal: { a: '#0b1626', b: '#1d3150', c: '#d98b4f', ink: '#2a1810', accent: '#d9a94a', light: '#ffe7a6' },
  back: (w, h) => `${lin('sky', [[0, '#0b1626'], [.32, '#1d3150'], [.58, '#7a4a45'], [.78, '#d98b4f'], [1, '#f3c06a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(22, w, h * .3, '#fff7dc', 71)}${glow(w * .55, h * .62, h * .42, 'sun')}<defs>${rad('sun', [[0, '#ffe2a0', .9], [.35, '#ffd27a', .5], [1, '#ffb347', 0]])}</defs><circle cx="${w * .55}" cy="${h * .62}" r="${h * .075}" fill="#ffe7a6" opacity=".95"/><path d="M0 ${h * .68} Q${w * .2} ${h * .6} ${w * .45} ${h * .68} T${w} ${h * .64} L${w} ${h} L0 ${h} Z" fill="#3b2434" opacity=".6"/><path d="M0 ${h * .78} Q${w * .28} ${h * .72} ${w * .55} ${h * .8} T${w} ${h * .76} L${w} ${h} L0 ${h} Z" fill="#8f5a33"/><path d="M0 ${h * .88} Q${w * .3} ${h * .82} ${w * .62} ${h * .9} T${w} ${h * .86} L${w} ${h} L0 ${h} Z" fill="#3a2418"/>`,
  emblem: (p) => `<g>
    <rect x="-130" y="40" width="260" height="96" fill="#8a5a30"/>
    <g fill="#5a3520"><rect x="-130" y="28" width="18" height="14"/><rect x="-96" y="28" width="18" height="14"/><rect x="-62" y="28" width="18" height="14"/><rect x="-28" y="28" width="18" height="14"/><rect x="6" y="28" width="18" height="14"/><rect x="40" y="28" width="18" height="14"/><rect x="74" y="28" width="18" height="14"/><rect x="108" y="28" width="18" height="14"/></g>
    <rect x="-140" y="-4" width="44" height="140" fill="#6d4327"/><rect x="-146" y="-18" width="12" height="16" fill="#5a3520"/><rect x="-126" y="-18" width="12" height="16" fill="#5a3520"/><rect x="-106" y="-18" width="12" height="16" fill="#5a3520"/>
    <rect x="96" y="8" width="44" height="128" fill="#6d4327"/><rect x="90" y="-6" width="12" height="16" fill="#5a3520"/><rect x="110" y="-6" width="12" height="16" fill="#5a3520"/><rect x="130" y="-6" width="12" height="16" fill="#5a3520"/>
    <path d="M-38 136 L-38 76 Q-10 44 18 76 L18 136 Z" fill="#2a1810"/><path d="M-30 136 L-30 82 Q-10 58 10 82 L10 136 Z" fill="#3d2416"/>
    <rect x="-46" y="-66" width="128" height="70" fill="#8a5a30"/><rect x="-54" y="-78" width="144" height="14" fill="#6d4327"/>
    <path d="M-36 -78 Q20 -160 76 -78 Z" fill="url(#dome)"/><defs>${lin('dome', [[0, '#ffe9a8'], [.45, '#d9a94a'], [1, '#7a5320']], false)}</defs>
    <path d="M20 -140 Q8 -108 -2 -80" fill="none" stroke="#fff0c0" stroke-width="3" opacity=".55"/>
    <path d="M20 -164 L12 -152 L20 -156 L28 -152 Z" fill="#e9c271"/><circle cx="20" cy="-172" r="7" fill="#ffe7a6"/>
    <g fill="#3a2114" opacity=".8"><rect x="-32" y="-42" width="11" height="28" rx="5"/><rect x="-10" y="-42" width="11" height="28" rx="5"/><rect x="12" y="-42" width="11" height="28" rx="5"/><rect x="34" y="-42" width="11" height="28" rx="5"/><rect x="56" y="-42" width="11" height="28" rx="5"/></g>
    <g fill="#2f2a1c"><path d="M-116 40 Q-120 -6 -104 -30 Q-88 -6 -92 40 Z"/><path d="M108 52 Q104 12 118 -10 Q132 12 128 52 Z"/></g>
    <g fill="#1e120b" transform="translate(-70 128) scale(.62)">
      <ellipse cx="58" cy="8" rx="34" ry="14"/><path d="M50 -4 Q58 -28 70 -8 Z"/><path d="M78 0 Q102 -18 108 -46 Q112 -60 120 -54 Q114 -40 114 -16 Q110 8 86 16 Z"/><path d="M104 -50 Q112 -62 124 -52 L118 -44 Z"/>
      <rect x="34" y="12" width="6" height="40"/><rect x="46" y="10" width="6" height="42"/><rect x="76" y="10" width="6" height="40"/><rect x="86" y="12" width="6" height="38"/>
    </g>
  </g>`,
});

/* 22. Age of Sail (Caravan Games) */
GAMES.push({
  slug: 'age-of-sail', dir: 'app/ui/art/covers', pal: { a: '#081322', b: '#15304f', c: '#d7804a', ink: '#1e120b', accent: '#c9a45c', light: '#fff4d8' },
  back: (w, h) => `${lin('sky', [[0, '#081322'], [.3, '#15304f'], [.56, '#6c4a52'], [.74, '#d7804a'], [.88, '#f5c56a']])}<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars(20, w, h * .3, '#fff7dc', 81)}${glow(w * .3, h * .66, h * .4, 'sun')}<defs>${rad('sun', [[0, '#fff3cf', .95], [.4, '#ffd27a', .5], [1, '#ffb347', 0]])}</defs><circle cx="${w * .3}" cy="${h * .66}" r="${h * .07}" fill="#ffe8ab"/><g fill="#2b2238" opacity=".5"><ellipse cx="${w * .2}" cy="${h * .28}" rx="${w * .16}" ry="${h * .02}"/><ellipse cx="${w * .72}" cy="${h * .22}" rx="${w * .2}" ry="${h * .022}"/></g><rect y="${h * .68}" width="${w}" height="${h * .32}" fill="#123252"/><path d="M0 ${h * .68} Q${w * .25} ${h * .66} ${w * .5} ${h * .68} T${w} ${h * .68} L${w} ${h * .7} L0 ${h * .7} Z" fill="#f5c56a" opacity=".4"/><g fill="#ffd27a" opacity=".55"><rect x="${w * .2}" y="${h * .72}" width="${w * .2}" height="${h * .014}" rx="6"/><rect x="${w * .23}" y="${h * .77}" width="${w * .14}" height="${h * .01}" rx="5"/><rect x="${w * .25}" y="${h * .82}" width="${w * .1}" height="${h * .008}" rx="4"/></g><path d="M0 ${h * .9} Q${w * .2} ${h * .86} ${w * .45} ${h * .9} T${w} ${h * .88} L${w} ${h} L0 ${h} Z" fill="#081422" opacity=".8"/>`,
  emblem: (p) => `<g>
    <ellipse cx="0" cy="150" rx="160" ry="22" fill="#081422" opacity=".5"/>
    <g stroke="${p.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-150 92 Q-110 136 0 136 L160 136 Q120 112 100 88 L80 88 Q96 112 130 120 L20 120 Q-80 120 -118 88 Z" fill="url(#hull)"/>
      <path d="M-150 92 L-112 88 L-96 112 L20 112 L96 80 L122 84 Q110 116 70 122 L-70 124 Q-116 118 -150 92 Z" fill="#2b1810" opacity=".8"/>
      <rect x="-96" y="82" width="210" height="10" rx="3" fill="${p.accent}"/>
      <path d="M70 82 L86 24 L150 24 L160 82 Z" fill="#4a2e1a"/><rect x="98" y="38" width="12" height="14" rx="2" fill="#ffd27a"/><rect x="122" y="38" width="12" height="14" rx="2" fill="#ffd27a"/>
      <path d="M86 24 L118 8 L150 24 Z" fill="#2b1810"/><path d="M118 8 L118 -10 L140 -2 L118 6 Z" fill="#8d2f24"/>
      <rect x="-48" y="-120" width="8" height="204" fill="#3a2416"/><rect x="26" y="-136" width="9" height="220" fill="#3a2416"/><rect x="106" y="-100" width="8" height="184" fill="#3a2416"/>
      <g stroke="#3a2416" stroke-width="6" stroke-linecap="round"><line x1="-116" y1="-64" x2="20" y2="-64"/><line x1="-118" y1="-14" x2="22" y2="-14"/><line x1="-40" y1="-92" x2="94" y2="-92"/><line x1="-42" y1="-40" x2="96" y2="-40"/><line x1="108" y1="-64" x2="196" y2="-64"/><line x1="108" y1="-16" x2="198" y2="-16"/></g>
      <g fill="url(#sail)"><defs>${lin('sail', [[0, '#fff4d8'], [.55, '#e8c78e'], [1, '#b08450']])}</defs>
        <path d="M-108 -62 Q-48 -40 12 -62 L12 -18 Q-48 2 -112 -16 Z"/><path d="M-110 -12 Q-48 10 14 -12 L14 30 Q-48 50 -114 32 Z"/>
        <path d="M-36 -90 Q28 -70 86 -90 L86 -46 Q28 -28 -38 -44 Z"/><path d="M-38 -38 Q28 -18 88 -38 L88 6 Q28 24 -40 8 Z"/>
        <path d="M114 -62 Q156 -46 190 -62 L190 -22 Q156 -8 114 -22 Z"/><path d="M114 -14 Q156 2 194 -14 L194 22 Q156 34 114 22 Z"/>
      </g>
      <path d="M-52 -72 L-128 70 L-54 58 Z" fill="url(#sail)" opacity=".92"/><path d="M-52 -20 L-110 92 L-52 80 Z" fill="url(#sail)" opacity=".86"/>
      <g stroke="#1e120b" stroke-width="2" opacity=".6"><line x1="-44" y1="-116" x2="-140" y2="84"/><line x1="30" y1="-132" x2="-88" y2="86"/><line x1="30" y1="-132" x2="70" y2="78"/><line x1="30" y1="-132" x2="152" y2="26"/></g>
      <path d="M-48 -118 L-48 -140 L-16 -132 L-48 -126 Z" fill="${p.accent}"/><path d="M26 -134 L26 -152 L62 -144 L26 -136 Z" fill="#8d2f24"/>
    </g>
    <g fill="none" stroke="#1e120b" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M-150 -110 q12 -14 24 0 q12 -14 24 0"/><path d="M130 -128 q9 -10 18 0 q9 -10 18 0"/></g>
  </g>`,
});

/* ---------- soft light, haze, ground shadow: depth shared by every cover and banner ---------- */
function depthDefs(w, h, p) {
  const blur = Math.max(5, Math.round(h * .016));
  return `<defs>
    ${rad('coverLight', [[0, p.light, .46], [.42, p.light, .18], [1, p.light, 0]])}
    ${rad('coverMist', [[0, '#ffffff', .24], [1, '#ffffff', 0]])}
    ${lin('coverFloor', [[0, p.ink, 0], [.55, p.ink, .4], [1, p.ink, .74]])}
    ${lin('coverHaze', [[0, p.c, 0], [.5, p.c, .3], [1, p.c, 0]])}
    ${rad('coverShadow', [[0, '#000', .62], [.58, '#000', .3], [1, '#000', 0]])}
    ${rad('emblemGlow', [[0, p.light, .24], [.6, p.light, .08], [1, p.light, 0]])}
    <filter id="coverDrop" x="-40%" y="-40%" width="180%" height="200%"><feDropShadow dx="0" dy="${Math.round(h * .024)}" stdDeviation="${blur}" flood-color="#000" flood-opacity=".5"/></filter>
  </defs>`;
}
function depthLayer(w, h, wide) {
  const lx = w * .74, ly = h * (wide ? .16 : .18), lr = h * .62;
  return `<circle cx="${lx}" cy="${ly}" r="${lr}" fill="url(#coverLight)"/>
  <rect x="0" y="${h * .48}" width="${w}" height="${h * .16}" fill="url(#coverHaze)"/>
  <ellipse cx="${w * .2}" cy="${h * .56}" rx="${w * .3}" ry="${h * .05}" fill="url(#coverMist)"/>
  <ellipse cx="${w * .78}" cy="${h * .42}" rx="${w * .24}" ry="${h * .04}" fill="url(#coverMist)" opacity=".7"/>
  <rect x="0" y="${h * .62}" width="${w}" height="${h * .38}" fill="url(#coverFloor)"/>`;
}

/* ---------- write the files ---------- */
let made = 0;
for (const g of GAMES) {
  const p = g.pal;
  const outDir = path.join(ROOT, g.dir, ...(g.dir === 'store' ? ['art', g.slug] : []));
  fs.mkdirSync(outDir, { recursive: true });
  const big = g.slug === 'jerusalem' || g.slug === 'age-of-sail';
  const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${g.slug} cover art">
${depthDefs(600, 800, p)}
${g.back(600, 800)}
${depthLayer(600, 800, false)}
<circle cx="300" cy="372" r="252" fill="url(#emblemGlow)"/>
<ellipse cx="300" cy="604" rx="228" ry="40" fill="url(#coverShadow)"/>
<g transform="translate(300 360) scale(${big ? 1.12 : 1.05})" filter="url(#coverDrop)">${g.emblem(p)}</g>
${vignette(600, 800)}
${frame(600, 800, p.light)}
</svg>
`;
  const banner = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${g.slug} banner art">
${depthDefs(1280, 720, p)}
${g.back(1280, 720)}
${depthLayer(1280, 720, true)}
<circle cx="900" cy="388" r="322" fill="url(#emblemGlow)"/>
<ellipse cx="900" cy="660" rx="306" ry="50" fill="url(#coverShadow)"/>
<g transform="translate(900 380) scale(1.42)" filter="url(#coverDrop)">${g.emblem(p)}</g>
${vignette(1280, 720)}
</svg>
`;
  if (g.dir === 'store') {
    fs.writeFileSync(path.join(outDir, 'cover.svg'), cover);
    fs.writeFileSync(path.join(outDir, 'banner.svg'), banner);
    made += 2;
  } else {
    fs.writeFileSync(path.join(outDir, g.slug + '.svg'), cover);
    // the website and the phone app use the same Caravan covers
    const siteDir = path.join(ROOT, 'site', 'art', 'covers');
    fs.mkdirSync(siteDir, { recursive: true });
    fs.writeFileSync(path.join(siteDir, g.slug + '.svg'), cover);
    made += 2;
  }
}
console.log('wrote', made, 'svg art files');
