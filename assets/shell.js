/**
 * The shell every page shares: tokens, header, footer and width steps.
 *
 *   import { initShell } from '<root>/assets/shell.js';
 *   initShell({ page: 'demo' });
 *
 * `page` marks the active header link ('demos', 'impressum', 'styleguide' or
 * 'demo'). The page fires a 'shell:resize' event on window whenever the width
 * changes, so a canvas can redraw.
 * The button left of the wordmark opens the tree of all pages (sitemap.js) as a
 * panel over the left edge; it closes on Escape, on a click outside it, or on
 * the button again.
 */
import { installTokens, widthClass } from './tokens.js';
import { SITE } from './sitemap.js';

export const ROOT = new URL('../', import.meta.url).href;
const REPO = 'https://github.com/urakawa-group/web-site-demos';

function header(page) {
  const h = document.createElement('header');
  h.className = 'site-header';
  const link = (key, href, text) =>
    `<a href="${ROOT}${href}"${page === key ? ' aria-current="page"' : ''}>${text}</a>`;
  h.innerHTML = `
    <button type="button" class="tree-toggle" aria-expanded="false" aria-controls="siteTree" title="All demos, as a tree"><span aria-hidden="true">☰</span><span class="sr">All demos</span></button>
    <a class="wordmark" href="${ROOT}index.html">Urakawa Group Demos</a>
    <nav>
      ${link('demos', 'index.html', 'Demos')}
      ${link('impressum', 'impressum.html', 'Impressum')}
    </nav>`;
  return h;
}

/** The tree of all pages: field, topic, page, each a link; the page one is on is marked. */
function siteTree() {
  const here = location.href.split(/[?#]/)[0].replace(/\/$/, '/index.html');
  const a = (href, text, cls = '') => `<a href="${ROOT}${href}"${cls ? ` class="${cls}"` : ''}${ROOT + href === here ? ' aria-current="page"' : ''}>${text}</a>`;
  const t = document.createElement('aside');
  t.className = 'site-tree'; t.id = 'siteTree'; t.hidden = true; t.setAttribute('aria-label', 'All demos');
  t.innerHTML = SITE.map(f => `<div class="tree-field">${f.field}</div><ul>${f.topics.map(x => `<li>${a(x.href, x.title, 'tree-topic')}<ul>${x.pages.map(q => `<li>${a(q.href, q.title)}</li>`).join('')}</ul></li>`).join('')}</ul>`).join('');
  return t;
}
/** Opens and closes the tree with its button; Escape and a click outside close it. */
function wireTree(tree) {
  const btn = document.querySelector('.tree-toggle');
  const set = open => { tree.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(tree.hidden));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !tree.hidden) set(false); });
  document.addEventListener('pointerdown', e => { if (!tree.hidden && !tree.contains(e.target) && !btn.contains(e.target)) set(false); });
}

function footer() {
  const f = document.createElement('footer');
  f.className = 'site-footer';
  f.innerHTML = `Urakawa group, CaSE section, TU Delft |
    <a href="${ROOT}impressum.html">Impressum</a> |
    <a href="${ROOT}style-guide.html">Style guide</a> |
    <a href="${REPO}">Source on GitHub</a>`;
  return f;
}

function stampWidth() {
  const w = widthClass(window.innerWidth);
  document.documentElement.dataset.w = w;
  if (w === 'wide') delete document.documentElement.dataset.narrow;
  else document.documentElement.dataset.narrow = '';
}

function announce() {
  stampWidth();
  window.dispatchEvent(new CustomEvent('shell:resize'));
}

export function initShell({ page = '' } = {}) {
  installTokens();
  document.body.prepend(header(page));
  { const tree = siteTree(); document.body.append(tree); wireTree(tree); }
  document.body.append(footer());
  window.addEventListener('resize', announce);
  announce();
}
