'use strict';
/* The Oasis store catalogue: store/games.json plus the art and licence files beside it. */
const fs = require('fs');
const path = require('path');

function storeDir() {
  const tries = [process.env.OASIS_STORE_DIR, path.join(__dirname, 'store'), path.join(__dirname, '..', 'store'),
    process.resourcesPath ? path.join(process.resourcesPath, 'app', 'store') : ''].filter(Boolean);
  return tries.find(d => fs.existsSync(path.join(d, 'games.json'))) || path.join(__dirname, '..', 'store');
}
let cache = null;
function load() {
  if (cache) return cache;
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(storeDir(), 'games.json'), 'utf8'));
    cache = raw.games || [];
  } catch { cache = []; }
  return cache;
}
const asset = rel => (rel ? 'store://' + String(rel).replace(/^\/+/, '') : '');
/** Store game as the launcher UI needs it. */
function storeGame(g) {
  const downloads = {};
  for (const k of ['mac', 'win', 'linux']) downloads[k] = g.downloads?.[k] || { status: 'pending', note: 'No build found. See ' + g.projectUrl };
  return {
    id: g.id, kind: 'store', slug: g.slug, name: g.name, developer: g.developer, authors: g.authors,
    shortDescription: g.shortDescription, description: g.description, blurb: g.shortDescription,
    tags: g.tags || [], features: g.features || [], license: g.license, licenseUrl: g.licenseUrl,
    projectUrl: g.projectUrl, sourceUrl: g.sourceUrl, controllerSupport: g.controllerSupport || 'unknown',
    steamDeck: g.steamDeck || 'unknown', downloads, icon: asset(g.icon), screenshots: (g.screenshots || []).map(asset),
    art: asset(g.icon), cover: asset(g.cover || g.icon), banner: asset(g.banner || g.cover || g.icon), licenseFile: asset(g.licenseFile), free: true, by: 'Oasis Store', verifiedAt: g.verifiedAt, notes: g.notes || '',
  };
}
function list() { return load().map(storeGame); }
function find(id) { return list().find(g => g.id === id || g.slug === id); }
function license(game) {
  const dir = storeDir();
  const rel = String(game.licenseFile || '').replace(/^store:\/\//, '');
  const file = path.resolve(dir, rel);
  if (!file.startsWith(path.resolve(dir) + path.sep)) return '';
  try { return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}
module.exports = { storeDir, list, find, license };
