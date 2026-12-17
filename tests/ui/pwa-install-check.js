'use strict';
/* Round 14: check the phone app is installable from the browser and the web polish is in place.
   Run: node tests/ui/pwa-install-check.js [base-url] [path-to-playwright] */
const path = require('path');
const BASE = (process.argv[2] || 'http://127.0.0.1:8899').replace(/\/$/, '');
const pw = require(process.argv[3] || '/tmp/tools/node_modules/playwright');
let problems = 0;
const ok = (name, cond, extra = '') => { if (cond) console.log('ok   ' + name); else { problems++; console.log('FAIL ' + name + (extra ? ': ' + extra : '')); } };

(async () => {
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  try {
    // ---------- phone app ----------
    await page.goto(BASE + '/app/', { waitUntil: 'networkidle' });
    const sw = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return '';
      const ready = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 5000))]);
      return ready && ready.active ? ready.active.scriptURL : '';
    });
    ok('phone app service worker is active', sw.endsWith('/app/sw.js'), sw);
    const cdp = await ctx.newCDPSession(page);
    let install = { installabilityErrors: ['CDP not available'] };
    try { install = await cdp.send('Page.getInstallabilityErrors'); } catch { /* older browser */ }
    ok('browser reports no installability errors', Array.isArray(install.installabilityErrors) && install.installabilityErrors.length === 0, JSON.stringify(install));
    const pwa = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      const reply = await fetch(link.href);
      const manifest = await reply.json();
      const heads = {
        title: document.title,
        desc: (document.querySelector('meta[name="description"]') || {}).content || '',
        theme: (document.querySelector('meta[name="theme-color"]') || {}).content || '',
        apple: (document.querySelector('link[rel="apple-touch-icon"]') || {}).href || '',
      };
      const icons = [];
      for (const icon of manifest.icons || []) {
        const r = await fetch(new URL(icon.src, link.href));
        let size = null;
        if (r.ok) { const blob = await r.blob(); const bmp = await createImageBitmap(blob); size = [bmp.width, bmp.height]; }
        icons.push({ src: icon.src, status: r.status, type: r.headers.get('content-type') || '', size, sizes: icon.sizes, purpose: icon.purpose || '' });
      }
      const appleReply = await fetch(heads.apple);
      const ico = document.querySelector('link[rel="icon"]');
      const icoReply = ico ? await fetch(ico.href) : { status: 0 };
      return { status: reply.status, manifest, heads, icons, appleStatus: appleReply.status, iconStatus: icoReply.status };
    });
    ok('phone app manifest loads', pwa.status === 200 && pwa.manifest.name && pwa.manifest.short_name && pwa.manifest.start_url && pwa.manifest.display === 'standalone', JSON.stringify(pwa.manifest));
    ok('phone app manifest has 192 and 512 icons plus maskable', pwa.icons.some(i => i.sizes === '192x192' && i.purpose.includes('any') && i.size && i.size[0] === 192) && pwa.icons.some(i => i.sizes === '512x512' && i.purpose.includes('any') && i.size && i.size[0] === 512) && pwa.icons.some(i => i.sizes === '512x512' && i.purpose.includes('maskable') && i.size && i.size[0] === 512));
    ok('phone app icons are real PNG files', pwa.icons.every(i => i.status === 200 && /image\/png/.test(i.type) && i.size && i.size[0] > 0), JSON.stringify(pwa.icons));
    ok('phone app theme colour matches the manifest', pwa.heads.theme && pwa.heads.theme.toLowerCase() === (pwa.manifest.theme_color || '').toLowerCase(), pwa.heads.theme + ' vs ' + pwa.manifest.theme_color);
    ok('phone app has a page title and description', /Oasis/.test(pwa.heads.title) && pwa.heads.desc.length > 20, pwa.heads.title);
    ok('phone app apple touch icon and favicon load', pwa.appleStatus === 200 && pwa.iconStatus === 200, pwa.appleStatus + '/' + pwa.iconStatus);

    // ---------- website ----------
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    const site = await page.evaluate(async () => {
      const get = async u => { const r = await fetch(u); return { status: r.status, type: r.headers.get('content-type') || '' }; };
      const attr = s => { const el = document.querySelector(s); return el ? (el.content || el.href || '') : ''; };
      const man = attr('link[rel="manifest"]');
      let manifest = null; if (man) { const r = await fetch(man); if (r.ok) manifest = await r.json(); }
      const ogImage = attr('meta[property="og:image"]');
      let share = { status: 0, size: null };
      // Local test servers are not https://caravan-game.onrender.com, so check the same path locally.
      const localShare = new URL('/share.png', location.origin).href;
      const r = await fetch(localShare);
      if (r.ok) { const bmp = await createImageBitmap(await r.blob()); share = { status: r.status, size: [bmp.width, bmp.height] }; }
      const icons = [];
      for (const icon of (manifest && manifest.icons) || []) icons.push(await get(new URL(icon.src, new URL(man, location.origin)).href));
      return {
        title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content || '',
        ogTitle: attr('meta[property="og:title"]'), ogDesc: attr('meta[property="og:description"]'), ogImage, ogUrl: attr('meta[property="og:url"]'),
        twitter: attr('meta[name="twitter:card"]'), manifest, manifestStatus: man ? (await fetch(man)).status : 0, share, icons,
        fav: await get(attr('link[rel="icon"]')), apple: await get(attr('link[rel="apple-touch-icon"]')), theme: attr('meta[name="theme-color"]'),
      };
    });
    ok('website has a descriptive title and description', /Oasis/.test(site.title) && site.desc.length > 40, site.title);
    ok('website has a share preview', !!site.ogTitle && !!site.ogDesc && site.ogImage === 'https://caravan-game.onrender.com/share.png' && site.ogUrl === 'https://caravan-game.onrender.com/' && site.twitter === 'summary_large_image', JSON.stringify({ ogTitle: site.ogTitle, ogImage: site.ogImage, twitter: site.twitter }));
    ok('website share image is 1200x630', site.share.status === 200 && site.share.size && site.share.size[0] === 1200 && site.share.size[1] === 630, JSON.stringify(site.share));
    ok('website manifest loads with icons', site.manifestStatus === 200 && site.manifest && site.manifest.start_url === '/' && site.icons.length === 3 && site.icons.every(i => i.status === 200 && /image\/png/.test(i.type)), JSON.stringify(site.icons));
    ok('website favicon and apple touch icon load', site.fav.status === 200 && /image\/png/.test(site.fav.type) && site.apple.status === 200, site.fav.status + '/' + site.apple.status);

    // ---------- 404 page and redirect ----------
    const miss = await page.evaluate(async () => {
      const r = await fetch('/no-such-page-' + Date.now());
      const text = await r.text();
      return { status: r.status, type: r.headers.get('content-type') || '', backToStore: text.includes('href="/#store"'), home: text.includes('href="/"'), title: (text.match(/<title>([^<]+)<\/title>/) || [])[1] || '' };
    });
    ok('missing page answers 404 with the 404 page', miss.status === 404 && /text\/html/.test(miss.type) && /Page not found/.test(miss.title), JSON.stringify(miss));
    ok('404 page leads back to the store', miss.backToStore && miss.home);
    const redir = await page.evaluate(async () => { const r = await fetch('/app', { redirect: 'follow' }); return { status: r.status, url: r.url }; });
    ok('/app redirects to /app/', redir.status === 200 && redir.url.endsWith('/app/'), JSON.stringify(redir));
  } catch (e) {
    problems++; console.log('FAIL ' + e.message);
  } finally {
    if (errors.length) { problems += errors.length; console.log(errors.join('\n')); }
    await browser.close();
  }
  console.log('pwa install check. problems: ' + problems + ' page errors: ' + (errors.length ? errors.length : 'none'));
  process.exit(problems ? 1 : 0);
})();
