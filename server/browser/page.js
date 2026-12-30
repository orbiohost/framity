// What runs inside a website that is open here (browser.js). These functions are sent as text, so
// they use nothing from outside. What they return was written by a stranger: browser.js cuts it to size.

/** Before the page's own code: one window only, and no cookie boxes of the usual makers in the picture. */
export function onNewPage() {
  window.open = (u) => { if (u) location.href = new URL(u, location.href).href; return null; };
  addEventListener('click', (e) => {
    const a = e.target?.closest?.('a[target]');
    if (a) a.target = '_self';
  }, true);
  const css = ['#onetrust-consent-sdk', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay', '.fc-consent-root', '#usercentrics-root', '#usercentrics-cmp-ui', '#didomi-host', '.qc-cmp2-container', '#truste-consent-track', '.truste_overlay', '.truste_box_overlay', '#cookie-law-info-bar', '.cky-consent-container', '.cky-overlay', '#iubenda-cs-banner', '.cc-window', '.cc-banner', '#hs-eu-cookie-confirmation', '.osano-cm-window', '#klaro', '#cmplz-cookiebanner-container', '#shopify-pc__banner', '.termly-styles-root', '#gdpr-cookie-message', '#cookie-notice', '#ketch-consent-banner', '#axeptio_overlay', '#transcend-consent-manager'].join(',');
  const add = () => {
    const s = document.createElement('style');
    s.textContent = `${css}{display:none!important}`;
    (document.head || document.documentElement).append(s);
  };
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add);
}

/** Down the page and back up, so that pictures which wait for the reader load. */
export async function wakeUp(most) {
  const step = innerHeight * 0.8, wait = (ms) => new Promise((r) => setTimeout(r, ms)), from = scrollY;
  const end = Math.min(most, document.documentElement.scrollHeight);
  for (let y = 0, n = 0; y < end && n < 24; y += step, n++) {
    scrollTo({ top: y, behavior: 'instant' });
    await wait(90);
  }
  const late = Date.now() + 2500;
  while (Date.now() < late && [...document.images].some((i) => !i.complete)) await wait(100);
  scrollTo({ top: from, behavior: 'instant' });
  await wait(250);
}

export function jumpTo(y) {
  scrollTo({ top: y, behavior: 'instant' });
  return scrollY;
}

/** What sticks to the screen and covers the page (offers, chats, cookies): out of an assistant's pictures. A bar at the top stays. */
export function tidy() {
  const all = document.body.innerText.length;
  for (const el of document.querySelectorAll('body *')) {
    if (!['fixed', 'sticky'].includes(getComputedStyle(el).position)) continue;
    const r = el.getBoundingClientRect();
    if (getComputedStyle(el).position === 'fixed' && r.height > 0 && (r.top > innerHeight * 0.35 || r.height > innerHeight * 0.6) && r.bottom <= innerHeight + 40 && el.innerText.length < all * 0.4) el.style.setProperty('display', 'none', 'important');
  }
}

/** What the page says and looks like: for an AI assistant that makes a video of it. */
export function readPage() {
  const clean = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const meta = (n) => document.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.content;
  const seen = (el) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const headings = [...document.querySelectorAll('h1,h2,h3')].filter(seen).slice(0, 80).map((h) => {
    let text = '';
    for (let n = h.nextElementSibling, i = 0; n && i < 3 && !text; n = n.nextElementSibling, i++) if (/^(P|DIV|SPAN)$/.test(n.tagName)) text = clean(n.innerText, 200);
    return { level: Number(h.tagName[1]), title: clean(h.innerText, 140), text, y: Math.round(h.getBoundingClientRect().top + scrollY) };
  }).filter((h) => h.title);
  const hex = (c) => {
    const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c);
    return m && m[4] !== '0' ? `#${m.slice(1, 4).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}` : '';
  };
  const colours = new Map(), count = (c, by) => c && colours.set(c, (colours.get(c) || 0) + by);
  for (const b of [...document.querySelectorAll('a,button')].filter(seen).slice(0, 200)) count(hex(getComputedStyle(b).backgroundColor), 3);
  const paper = [document.body, document.documentElement].map((e) => hex(getComputedStyle(e).backgroundColor)).find(Boolean) || '#ffffff';
  const h1 = document.querySelector('h1,h2') || document.body;
  const links = [];
  for (const a of document.querySelectorAll('a[href]')) {
    const text = clean(a.innerText, 60);
    let u;
    try { u = new URL(a.href); } catch { continue; }
    u.hash = '';
    if (!text || u.host !== location.host || u.href.length > 300 || u.href === location.href.split('#')[0] || links.some((l) => l.url === u.href)) continue;
    links.push({ text, url: u.href });
    if (links.length >= 25) break;
  }
  return {
    title: clean(document.title, 200), site: clean(meta('og:site_name'), 80), description: clean(meta('description') || meta('og:description'), 400),
    headings, links, text: clean(document.body?.innerText, 5000),
    look: { background: paper, text: hex(getComputedStyle(h1).color), buttons: [...colours].filter(([c]) => c !== paper).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c), font: clean(getComputedStyle(h1).fontFamily.split(',')[0].replace(/["']/g, ''), 60) },
  };
}
