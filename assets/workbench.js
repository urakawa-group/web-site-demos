/**
 * The workbench: what every page with cases or inputs shares on a wide
 * screen. Settings left, values right, the centre scrolling on its own and
 * the plots in it sized to the window. See AGENTS.md for the rules it keeps.
 *
 * A page provides the markup (ids below) and its engine; this module wires:
 *
 *   fitWorkbench()          the heights: workbench to the window, stage to the centre
 *   initWorkbench(o)        footer into the centre, resize, panel collapse and rail
 *   valueControls(o)        sliders with a typed number, ↺ to the case, double-click default
 *   foldingGroups(sum)      left-panel groups that fold on their heading
 *   caseSelector(o)         the case (or input) button, menu and hover texts
 *   tooltip                 one floating tooltip, for case texts and points in a plot
 *   setSeg(el, v)           mark the chosen button of a segmented control
 *   markMaxima(p, …)        drop lines and labels for maxima in a phase-domain plot
 *   layout()                the frame of the page, built around the parts the page's HTML holds
 *   casePage(o)             the life of a page with cases: pick, reset, changed mark, address, texts
 *   segClick(id, fn)        a click on a segmented control
 *   speciesCards(o)         the cards of the species, the same on every page
 *   tipRow(…), tableHead(t) a row of a values table with its tooltip, and a heading row
 *
 * layout() makes the ids the rest expects: workbench, left, leftToggle, rail,
 * wbMain, stage, below, general, equations, refs, right, rightToggle,
 * caseSelect, caseBtn, caseMenu, resetCase, caseTexts, tip.
 * Groups are `.sgroup[data-g]` with `.sg-toggle` and `.sg-sum`; value
 * controls are `.vctl[data-k]`.
 */
import { C, CHART } from './tokens.js';
import { richText } from './plot.js';
import { renderCitations } from './cite.js';
import { clamp, clone, shortName, plainName } from './util.js';

/** The element with this id. */
export const $ = id => document.getElementById(id);
export { clamp };
/**
 * Text scale of the plots in the centre: CHART.workbenchScale on a wide screen, where they fill the window,
 * down to CHART.workbenchScaleLow on a low one (a 16:9 screen), so the larger text does not take the plots' room.
 */
export const SC = () => {
  if (document.documentElement.dataset.w !== 'wide') return 1;
  const { workbenchScale: hi, workbenchScaleLow: lo, workbenchTall: tall, workbenchLow: low } = CHART;
  return lo + (hi - lo) * clamp((window.innerHeight - low) / (tall - low), 0, 1);
};

export function setSeg(el, v) {
  el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
}

/** A click on a button of the segmented control `id` calls fn with its data-v. */
export const segClick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) fn(b.dataset.v); });

/* ---------------------------------------------------------------------------
   The frame of a page. The page's HTML holds only what is its own, as
   children of <main class="page-wb" data-word="case">:
     .wb-head     crumbs, title and lead
     .side-open   its groups of settings (the case group is added in front)
     .wb-center   its panels
     .wb-right    what the right panel shows, starting with a .side-title
     .note        the "all numbers illustrative" line
   layout() builds the workbench around them: the left panel with the case
   group and the rail, the centre with the head and panels over the texts and
   references, the right panel with its toggle. data-word is what a stored
   set of values is called on the page ("case" or "input").
   Every page gets its frame here and nowhere else.
   --------------------------------------------------------------------------- */
export function layout() {
  const main = document.querySelector('main.page-wb'), word = main.dataset.word ?? 'case', Word = word[0].toUpperCase() + word.slice(1);
  const part = sel => main.querySelector(`:scope > ${sel}`);
  const head = part('.wb-head'), groups = part('.side-open'), center = part('.wb-center'), right = part('.wb-right'), note = part('.note');
  main.insertAdjacentHTML('afterbegin', `<div class="workbench" id="workbench">
    <aside class="wb-side wb-left" id="left" aria-label="Settings"><div class="rail" id="rail" aria-label="Quick switches"></div></aside>
    <div class="wb-main" id="wbMain">
      <div class="wb-stage" id="stage"></div>
      <div class="wb-below" id="below">
        <section class="explain"><article id="general"></article><article id="equations"></article></section>
        <section class="refs-section"><h2>References</h2><ol class="refs" id="refs"></ol></section>
      </div>
    </div>
  </div>
  <div id="caseTexts" hidden></div>
  <div class="tip" id="tip" role="tooltip" hidden></div>`);
  groups.insertAdjacentHTML('afterbegin', `<section class="sgroup" data-g="case" id="caseSelect">
    <div class="sg-head">
      <button type="button" class="sg-toggle" aria-expanded="true" title="The ${word}: a stored set of values for every setting below. Click to fold"><span class="sg-name">${word}</span><span class="sg-sum"></span></button>
      <span class="changed-mark" title="A setting differs from the ${word}">changed</span>
      <button type="button" class="side-toggle" id="leftToggle" title="Collapse the settings to quick switches">◀</button>
    </div>
    <div class="sg-body">
      <div class="case-select">
        <button type="button" id="caseBtn" aria-haspopup="listbox" aria-expanded="false"></button>
        <ul id="caseMenu" role="listbox" aria-label="${Word}" hidden></ul>
      </div>
      <button class="btn" id="resetCase" type="button" disabled>reset to the ${word}</button>
    </div>
  </section>`);
  $('left').prepend(groups);
  $('stage').append(head, center);
  document.querySelector('#below .refs-section').append(note);
  const title = right.querySelector(':scope > .side-title');
  right.id = 'right';
  right.insertAdjacentHTML('afterbegin', '<div class="side-head"><button type="button" class="side-toggle" id="rightToggle" title="Hide the values">▶</button></div>');
  right.firstElementChild.prepend(title);
  $('workbench').append(right);
  // every title sits in a row of its own, with or without a view switch beside it
  for (const h3 of center.querySelectorAll(':scope > .panel > h3')) {
    const row = document.createElement('div');
    row.className = 'title-row';
    h3.before(row); row.append(h3);
  }
  // the mark that says a panel has a subtitle, beside its title: a ring of the same size and height as the "=" of its equations
  for (const h3 of center.querySelectorAll(':scope > .panel h3')) h3.insertAdjacentHTML('afterend', '<span class="sub-i" aria-hidden="true">i</span>');
  // a legend the plot does not need at first sight (.legend-key) waits behind a ring beside the title, after the
  // "i" and the "=", and shows like a tooltip while the pointer is on the ring; the page fills it with legend() as usual
  for (const panel of center.querySelectorAll(':scope > .panel')) {
    const key = panel.querySelector(':scope > .legend-key');
    if (!key) continue;
    key.hidden = true;
    const ring = document.createElement('button');
    ring.type = 'button'; ring.className = 'key-go'; ring.textContent = '∼'; ring.setAttribute('aria-label', 'legend of this panel');
    const html = () => `<div class="tip-title">Legend</div><div class="legend tip-legend">${key.innerHTML}</div>`;
    ring.addEventListener('mouseenter', e => tooltip.show(html(), e.clientX, e.clientY));
    ring.addEventListener('mousemove', e => tooltip.show(html(), e.clientX, e.clientY));
    ring.addEventListener('focus', () => { const r = ring.getBoundingClientRect(); tooltip.show(html(), r.right, r.bottom); });
    for (const ev of ['mouseleave', 'blur']) ring.addEventListener(ev, () => tooltip.hide());
    (panel.querySelector('.sub-i') ?? panel.querySelector('h3')).after(ring);
  }
  main.classList.add('built');
}

/* ---------------------------------------------------------------------------
   Heights and panels
   --------------------------------------------------------------------------- */
/** Per panel of the centre: the panel, its first row (the title) and its plot. */
const headsOf = () => [...document.querySelectorAll('.wb-center > .panel')].map(panel => ({ panel, first: panel.firstElementChild, canvas: panel.querySelector('canvas') })).filter(h => h.canvas);
export function fitWorkbench() {
  const wb = $('workbench'), stage = $('stage'), wide = document.documentElement.dataset.w === 'wide';
  // an equation part wider than its box is set smaller, so nothing scrolls sideways
  document.querySelectorAll('.eq-part').forEach(el => { el.style.fontSize = ''; const room = el.parentElement.clientWidth; if (el.offsetWidth > room) el.style.fontSize = `${Math.floor(100 * room / el.offsetWidth)}%`; });
  document.body.classList.toggle('wb-locked', wide);
  document.documentElement.style.setProperty('--wb-text-scale', SC());   // titles and legends follow the plots (site.css)
  const head = document.querySelector('.wb-head');
  head.classList.remove('lead-tip');
  if (!wide) { wb.style.height = ''; stage.style.height = ''; headsOf().forEach(h => { h.first.style.minHeight = ''; }); return; }
  wb.style.height = `${Math.max(560, window.innerHeight - wb.offsetTop)}px`;
  const fit = () => { stage.style.height = `${$('wbMain').clientHeight}px`; fitHeads(); return Math.min(...headsOf().map(h => h.canvas.clientHeight)); };
  let low = fit();
  // a low window first gives up the lead: it comes up under the title on hover, as a panel's subtitle does
  const floor = MIN_PLOT * SC() / CHART.workbenchScale;   // smaller text needs less height to read
  if (low < floor) { head.classList.add('lead-tip'); low = fit(); }
  // still too low: the plots keep a height one can read, and the centre scrolls to the second row instead
  if (low < floor) stage.style.height = `${$('wbMain').clientHeight + 2 * (floor - low)}px`;
}
const MIN_PLOT = 250;   // px, the least height of a plot in the workbench at 1.5× text: lower, the plot is squeezed; in proportion for smaller text
function fitHeads() {
  // the plots of one row keep one height: what stands above a plot (title, a control that wrapped to a second
  // line) is made as tall in both panels of the row as in the taller one. Rows may differ.
  const heads = headsOf();
  heads.forEach(h => { h.first.style.minHeight = ''; });
  const above = h => h.canvas.offsetTop - h.first.offsetTop;
  const tall = h => Math.max(...heads.filter(o => o.panel.offsetTop === h.panel.offsetTop).map(above));
  const need = heads.map(h => h.first.offsetHeight + tall(h) - above(h));
  heads.forEach((h, i) => {
    h.first.style.minHeight = `${need[i]}px`;
    h.panel.style.setProperty('--title-h', `${h.first.offsetHeight}px`);   // where the subtitle comes up (site.css)
  });
}

/**
 * initWorkbench({ redraw, renderRail }): the footer goes under the text in the
 * centre, the two panels collapse (right: gone, a tab brings it back; left:
 * to the rail the page draws in renderRail()), and every resize refits and
 * redraws. Returns the panel state, { left, right, set() }.
 */
const ROOMY = 1600;   // px of window width from which both side panels open with the page: the centre keeps about 1000 px
export function initWorkbench({ redraw, renderRail }) {
  $('below').append(document.querySelector('.site-footer'));
  // on a window too narrow for both panels beside four plots, the values start folded
  const panels = { left: true, right: window.innerWidth >= ROOMY };
  // the values fold the way the settings do: to a narrow strip at the edge whose button opens them again
  const foldRight = () => {
    $('workbench').classList.toggle('right-closed', !panels.right);
    const t = $('rightToggle');
    t.textContent = panels.right ? '▶' : '◀'; t.title = panels.right ? 'Hide the values' : 'Show the values';
    t.classList.toggle('rail-btn', !panels.right);
  };
  foldRight();
  panels.set = () => {
    $('workbench').classList.toggle('left-closed', !panels.left);
    foldRight();
    renderRail();
    fitWorkbench(); redraw();
  };
  $('leftToggle').addEventListener('click', () => { panels.left = false; panels.set(); });
  $('rightToggle').addEventListener('click', () => { panels.right = !panels.right; panels.set(); });
  window.addEventListener('shell:resize', () => { fitWorkbench(); redraw(); });
  // a legend is as tall as its lines. Where one gains or loses a line (another view, a species more), the plots
  // of its row get their new height and are drawn again
  const legends = [...document.querySelectorAll('.wb-center .legend')];
  let legendH = legends.map(l => l.offsetHeight).join();
  const watch = new ResizeObserver(() => {
    const now = legends.map(l => l.offsetHeight).join();
    if (now === legendH) return;
    legendH = now; fitWorkbench(); redraw();
  });
  legends.forEach(l => watch.observe(l));
  // a header banner keeps its one line; what lies behind it shows on its "i"
  document.querySelectorAll('.wb-banner .term-i').forEach(ib => {
    const more = ib.parentElement.querySelector('.wb-more');
    const show = e => tooltip.show(more.innerHTML, e.clientX, e.clientY);
    ib.addEventListener('mouseenter', show); ib.addEventListener('mousemove', show);
    ib.addEventListener('mouseleave', () => tooltip.hide());
  });
  return panels;
}

/* ---------------------------------------------------------------------------
   The rail: small buttons, some with a menu on hover
   --------------------------------------------------------------------------- */
export const rail = {
  open: null,
  btn: (id, text, title, o = {}) => `<button type="button" class="rail-btn${o.on ? ' on' : ''}${o.text ? ' is-text' : ''}" data-r="${id}"${o.v != null ? ` data-v="${o.v}"` : ''} title="${title}"${o.style ? ` style="${o.style}"` : ''}${o.disabled ? ' disabled' : ''}>${text}</button>`,
  fly: (id, btn, items) => `<div class="rail-wrap" data-fly="${id}">${btn}<div class="fly"${rail.open === id ? '' : ' hidden'}>${items}</div></div>`,
  item: (r, v, text, on) => `<button type="button" class="fly-item${on ? ' fly-on' : ''}" data-r="${r}" data-v="${v}">${text}</button>`,
  rule: '<hr class="rail-rule">',
};
{
  let timer = null;
  document.addEventListener('mouseover', e => {
    const w = e.target.closest?.('#rail [data-fly]');
    if (!w) return;
    if (timer) { clearTimeout(timer); timer = null; }
    rail.open = w.dataset.fly;
    document.querySelectorAll('#rail .fly').forEach(f => { f.hidden = f.parentElement.dataset.fly !== rail.open; });
  });
  document.addEventListener('mouseout', e => {
    const w = e.target.closest?.('#rail [data-fly]');
    if (!w || (e.relatedTarget && e.relatedTarget.closest?.('[data-fly]') === w)) return;
    timer = setTimeout(() => { rail.open = null; document.querySelectorAll('#rail .fly').forEach(f => { f.hidden = true; }); }, 180);
  });
}

/* ---------------------------------------------------------------------------
   Tooltip
   --------------------------------------------------------------------------- */
export const tooltip = {
  show(html, x, y, place = 'cursor') {
    const tip = $('tip');
    tip.innerHTML = html; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    let left = x + 14, top = place === 'right' ? y : y + 14;
    if (left + w > vw - 8) left = Math.max(8, x - w - 14);
    if (top + h > vh - 8) top = Math.max(8, vh - h - 8);
    tip.style.left = `${left}px`; tip.style.top = `${top}px`;
  },
  hide() { $('tip').hidden = true; },
};

/* ---------------------------------------------------------------------------
   Case (or input) selector: one button, a menu, the texts on hover
   --------------------------------------------------------------------------- */
export function caseSelector({ list, onSelect }) {
  $('caseMenu').innerHTML = list.map((c, i) => `<li role="option" tabindex="-1" data-i="${i}"><span class="n">${i + 1}</span>${c.title}</li>`).join('');
  const isOpen = () => !$('caseMenu').hidden;
  const textOf = i => `<div class="tip-title">${list[i].title}</div>${$('caseTexts').children[i].innerHTML}`;
  const beside = (el, i) => { const r = el.getBoundingClientRect(); tooltip.show(textOf(i), r.right, r.top, 'right'); };
  let current = 0;
  const open = on => {
    $('caseMenu').hidden = !on;
    $('caseBtn').setAttribute('aria-expanded', String(on));
    if (!on) tooltip.hide();
    if (on) (document.querySelector('#caseMenu li[aria-selected="true"]') ?? document.querySelector('#caseMenu li')).focus();
  };
  $('caseBtn').addEventListener('click', () => open(!isOpen()));
  $('caseBtn').addEventListener('mouseenter', e => { if (!isOpen()) beside(e.currentTarget, current); });
  $('caseBtn').addEventListener('mouseleave', () => { if (!isOpen()) tooltip.hide(); });
  $('caseMenu').addEventListener('mouseover', e => { const li = e.target.closest('li'); if (li) beside(li, +li.dataset.i); });
  $('caseMenu').addEventListener('focusin', e => { const li = e.target.closest('li'); if (li) beside(li, +li.dataset.i); });
  $('caseMenu').addEventListener('mouseleave', () => tooltip.hide());
  $('caseMenu').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (!li) return;
    open(false); $('caseBtn').focus();
    onSelect(+li.dataset.i);
  });
  $('caseMenu').addEventListener('keydown', e => {
    const items = [...document.querySelectorAll('#caseMenu li')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, i - 1)].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); open(false); $('caseBtn').focus(); }
  });
  document.addEventListener('click', e => { if (isOpen() && !e.target.closest('#caseSelect')) open(false); });
  return {
    /** Show case i as the current one in the button and the menu. */
    mark(i) {
      current = i;
      $('caseBtn').innerHTML = `<span class="n">${i + 1}</span>${list[i].title}<span class="caret" aria-hidden="true">▾</span>`;
      document.querySelectorAll('#caseMenu li').forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    },
    /** The "changed" mark and the reset button. */
    changed(on) {
      $('caseSelect').classList.toggle('changed', on);
      $('resetCase').disabled = !on;
    },
  };
}

/* ---------------------------------------------------------------------------
   Equations and their plots. Every equation box gets its number, (1), (2), …,
   in front of its title. A box that names its panel (data-panel, from
   callout({ panel })) gets a square mark with the number of the panel: on it,
   the panel is highlighted, and a click goes up to it. The title of such a
   panel gets a round mark "=": a click goes to its first equation, and on
   hover it lists every equation of the panel, by number and title, to pick.
   --------------------------------------------------------------------------- */
function linkEquations() {
  const panels = [...document.querySelectorAll('.wb-center > .panel')];
  const flash = el => { el.classList.add('acting'); setTimeout(() => el.classList.remove('acting'), 1600); };
  const show = el => { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(el); };
  const boxes = [...document.querySelectorAll('#equations .eq-callout')];
  boxes.forEach((box, i) => {
    const head = box.querySelector('.eq-head');
    box.dataset.title = head.textContent.trim();
    box.dataset.n = i + 1;
    const num = document.createElement('span');
    num.className = 'eq-num'; num.textContent = `(${i + 1})`;
    head.prepend(num);
  });
  // an equation line in a panel subtitle (eqLine in formulas.js): its "Eq. n" goes down to the box
  document.querySelector('.wb-center')?.addEventListener('click', e => {
    const go = e.target.closest('.sub-eq-go'), box = go && boxes.find(b => b.dataset.title === go.dataset.eq);
    if (box) show(box);
  });
  const ofPanel = new Map();
  for (const box of boxes) {
    if (!box.dataset.panel) continue;
    for (const n of box.dataset.panel.split(' ').map(Number)) {
      const panel = panels[n - 1];
      if (!panel) continue;
      const mark = document.createElement('button');
      mark.type = 'button'; mark.className = 'eq-mark'; mark.textContent = n; mark.setAttribute('aria-label', `panel ${n}`);
      mark.title = `Drawn in panel ${n}, ${panel.querySelector('h3').textContent.replace(/^\d+\.\s/, '')}: click to go there`;
      mark.addEventListener('mouseenter', () => panel.classList.add('acting'));
      mark.addEventListener('mouseleave', () => panel.classList.remove('acting'));
      mark.addEventListener('click', () => { $('wbMain').scrollTo({ top: 0, behavior: 'smooth' }); flash(panel); });
      box.querySelector('.eq-head').append(mark);
      if (!ofPanel.has(panel)) ofPanel.set(panel, []);
      ofPanel.get(panel).push(box);
    }
  }
  for (const [panel, list] of ofPanel) {
    const down = document.createElement('button');
    down.type = 'button'; down.className = 'eq-go'; down.textContent = '='; down.setAttribute('aria-label', 'equations of this panel');
    down.addEventListener('click', () => show(list[0]));
    const menu = document.createElement('div');
    menu.className = 'eq-list'; menu.hidden = true;
    menu.innerHTML = `<div class="eq-list-title">Equations of this panel</div>${list.map(b => `<button type="button" data-n="${b.dataset.n}"><span class="eq-num">(${b.dataset.n})</span>${b.dataset.title}</button>`).join('')}`;
    menu.addEventListener('click', e => { const it = e.target.closest('button'); if (it) { menu.hidden = true; show(boxes[+it.dataset.n - 1]); } });
    let timer = null;
    const open = () => {
      clearTimeout(timer);
      menu.style.left = `${down.offsetLeft}px`; menu.style.top = `${down.offsetTop + down.offsetHeight + 4}px`;
      menu.hidden = false;
    };
    const close = () => { timer = setTimeout(() => { menu.hidden = true; }, 200); };
    for (const el of [down, menu]) { el.addEventListener('mouseenter', open); el.addEventListener('mouseleave', close); }
    down.addEventListener('focus', open); down.addEventListener('blur', close);
    (panel.querySelector('.sub-i') ?? panel.querySelector('h3')).after(down);
    panel.append(menu);
  }
}

/* ---------------------------------------------------------------------------
   A page with cases. A case is a stored set of values for every setting;
   picking one copies it into state.s, and the page is "changed" when state.s
   differs from it in a key that is not display only.

   casePage({
     state         the page's state; casePage owns state.idx and state.s
     cases         [{ id, title, s, text }]
     displayOnly   keys of s that never count as changed (views, rulers)
     param         what a case is called in the address and in the rail ('case'; 'input')
     dropParams    address keys removed when a case is picked (carried data)
     apply(carried)  state.s is new: clamp, compute, set limits (no drawing)
     draw()        draw everything
     changed()     more to refresh with the changed mark
     renderRail()  the quick switches of the collapsed left panel
     onRail(r, b)  a click on a rail button other than open, case and reset
     general, equations, sources   the texts under the plots and their references
     cite          more elements with citation markers, numbered after the general text
   })
   returns { panels, selector, select(idx, push, carried), markChanged(), start(carried, carriedIdx) }.
   start() opens the case named in the address (?case=…), or carriedIdx when
   data came along, once the fonts are there.
   --------------------------------------------------------------------------- */
export function casePage({ state, cases, displayOnly = [], param = 'case', dropParams = [], apply, draw, changed = () => {}, renderRail = () => {}, onRail = () => {}, general, equations, sources, cite = [] }) {
  const snap = s => JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k]) => !displayOnly.includes(k))));
  const panels = initWorkbench({ redraw: draw, renderRail });
  const selector = caseSelector({ list: cases, onSelect: i => select(i) });
  function markChanged() { selector.changed(snap(state.s) !== snap(cases[state.idx].s)); changed(); renderRail(); }
  function select(idx, push = true, carried = null) {
    state.idx = idx;
    state.s = { ...clone(cases[idx].s), ...(carried ? clone(carried) : {}) };
    selector.mark(idx);
    apply(carried);
    if (push) {
      try {
        const u = new URL(location.href);
        u.searchParams.set(param, cases[idx].id);
        for (const k of dropParams) u.searchParams.delete(k);
        history.replaceState(null, '', u);
      } catch { /* not essential */ }
    }
    draw(); markChanged();
  }
  $('resetCase').addEventListener('click', () => select(state.idx, false));
  $('rail').addEventListener('click', e => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    const r = b.dataset.r;
    rail.open = null;
    if (r === 'open') { panels.left = true; panels.set(); } else if (r === param) select(+b.dataset.v);
    else if (r === 'reset') select(state.idx, false);
    else onRail(r, b);
  });
  $('general').innerHTML = general;
  $('equations').innerHTML = `<h2>Equations</h2>${equations.join('')}`;
  $('caseTexts').innerHTML = cases.map(c => `<div>${c.text}</div>`).join('');
  linkEquations();
  state.s = clone(cases[state.idx].s);
  function start(carried = null, carriedIdx = state.idx) {
    const wanted = cases.findIndex(c => c.id === new URLSearchParams(location.search).get(param));
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
      fitWorkbench();
      select(wanted >= 0 ? wanted : carried ? carriedIdx : state.idx, false, carried);
      renderCitations([$('general'), ...cite, $('equations'), $('caseTexts')], $('refs'), sources);
    });
  }
  return { panels, selector, select, markChanged, start };
}

/* ---------------------------------------------------------------------------
   Groups of the left panel: fold on the heading, a summary when folded
   --------------------------------------------------------------------------- */
export function foldingGroups(summaries) {
  document.querySelectorAll('.sg-toggle').forEach(b => b.addEventListener('click', () => {
    const g = b.closest('.sgroup'), closed = g.classList.toggle('closed');
    b.setAttribute('aria-expanded', String(!closed));
  }));
  return () => {
    for (const [g, html] of Object.entries(summaries())) {
      const el = document.querySelector(`.sgroup[data-g="${g}"] .sg-sum`);
      if (el) el.innerHTML = html;
    }
  };
}

/* ---------------------------------------------------------------------------
   Species cards, the same on every page. A card is one species of the sample:

     [switch] [line] name ............ [▸] [↺]      the row that is always there
       comes from  [ select ]                        what it follows, first in the body
       … the page's own controls …

   The name is the label the reader can type (shown as a field while the card
   is open) plus a tail the page derives from the source (", from A"); folded,
   the card shows both. A folded card opens on a click anywhere but its
   switch and buttons.

   speciesCards({
     host          the element the cards are drawn in
     items()       the species, each with a stable `key`
     describe(s, i) → {
       label, tail,          the typed name and what the source adds to it
       color, dashed,        of its line (dashed: a signal without a band)
       on, switchTitle,      the switch and what it says on hover
       source: { word, value, options: [[value, text, disabled?]], title } or null,
       body,                 HTML of the page's own controls
       changed,              true: ↺ shows (the card differs from the case); null: no ↺
       removable,            true: × instead of ↺ (a species the reader added)
     }
     act: { toggle(i, on), rename(i, text), source(i, value), reset(i), remove(i) }
                   what the page does; it changes its state and calls render() or refresh() itself
     drawn()       after the cards are in the document (fill the value controls)
     startFolded   true: every card folded when the page opens
   })
   returns { render(), refresh() }: refresh() updates names, the off state and ↺ without redrawing.
   --------------------------------------------------------------------------- */
export function speciesCards({ host, items, describe, act, drawn = () => {}, startFolded = true }) {
  const folded = new Set();
  let first = true;
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function card(s, i) {
    const d = describe(s, i), f = folded.has(s.key), src = d.source;
    const options = src ? src.options.map(([v, t, off]) => `<option value="${esc(v)}"${src.value === v ? ' selected' : ''}${off ? ' disabled' : ''}>${esc(t)}</option>`).join('') : '';
    return `<div class="sp-card${d.on ? '' : ' off'}${f ? ' folded' : ''}" data-i="${i}" style="--c:${d.color}">
      <div class="sp-top">
        <label class="switch" title="${esc(d.switchTitle ?? '')}"><input type="checkbox" data-sp="on"${d.on ? ' checked' : ''}><span></span></label>
        <span class="sp-swatch${d.dashed ? ' dashed' : ''}"></span>
        ${f ? `<span class="sp-label" title="${esc(d.label + (d.tail ?? ''))}">${esc(shortName(d.label))}</span>` : `<input type="text" data-sp="label" value="${esc(d.label)}" aria-label="name" title="The name of this species${d.tail ? '; what it comes from is added to it' : ''}">`}
        <button type="button" class="sp-fold" data-sp="fold" aria-expanded="${!f}" title="${f ? 'Show the settings of this species' : 'Fold this species to its name'}">${f ? '▸' : '▾'}</button>
        ${d.removable ? '<button type="button" class="sp-x" data-sp="remove" title="remove this added species">×</button>'
          : d.changed == null ? '' : `<button type="button" class="rst" data-sp="reset" title="this species back to the case"${d.changed ? '' : ' hidden'}>↺</button>`}
      </div>
      <div class="sp-body">
        ${src ? `<label class="ctl wide"${src.title ? ` title="${esc(src.title)}"` : ''}><span>${src.word}</span><select data-sp="source">${options}</select></label>` : ''}
        ${d.body}
      </div>
    </div>`;
  }
  function render() {
    const list = items();
    if (first && startFolded) list.forEach(s => folded.add(s.key));
    first = false;
    host.innerHTML = list.map(card).join('');
    drawn();
  }
  function refresh() {
    const list = items();
    host.querySelectorAll('.sp-card').forEach((el, i) => {
      if (!list[i]) return;
      const d = describe(list[i], i);
      el.classList.toggle('off', !d.on);
      const lab = el.querySelector('.sp-label'); if (lab) { lab.textContent = shortName(d.label); lab.title = d.label + (d.tail ?? ''); }
      const rst = el.querySelector('[data-sp="reset"]'); if (rst) rst.hidden = !d.changed;
    });
  }
  const at = e => { const el = e.target.closest('.sp-card'); return el ? +el.dataset.i : -1; };
  host.addEventListener('input', e => { if (e.target.dataset.sp === 'label') act.rename(at(e), plainName(e.target.value)); });
  host.addEventListener('change', e => {
    const what = e.target.dataset.sp;
    if (what === 'on') act.toggle(at(e), e.target.checked);
    else if (what === 'source') act.source(at(e), e.target.value);
  });
  host.addEventListener('click', e => {
    const i = at(e);
    if (i < 0) return;
    const key = items()[i].key, what = e.target.closest('[data-sp]')?.dataset.sp;
    if (what === 'fold') { if (folded.has(key)) folded.delete(key); else folded.add(key); render(); }
    else if (what === 'reset') act.reset(i);
    else if (what === 'remove') act.remove(i);
    else if (folded.has(key) && !e.target.closest('.switch, button')) { folded.delete(key); render(); }
  });
  return { render, refresh };
}

/* ---------------------------------------------------------------------------
   Value controls. A binding describes one value:
     { label, unit, min, max, step, get(), set(v), toR(v), fromR(r), fmt(v),
       caseV(), def, off(), redraw: 'update' | 'draw' | 'none' }
   bindOf(key) returns it for the data-k of a `.vctl`. The slider stands for
   the value; the number beside it can be typed; ↺ shows while the value
   differs from the case and puts it back; a double-click on the slider sets
   the default.
   --------------------------------------------------------------------------- */
/** Slider scales for a binding: linear with d decimals, or logarithmic between lo and hi in 40 steps. */
export const lin = (min, max, step, d) => ({ min, max, step, toR: v => v, fromR: r => r, fmt: v => (+v).toFixed(d) });
export const log = (lo, hi, digits = 2) => {
  const a = Math.log10(lo), span = Math.log10(hi) - a;
  return { min: 0, max: 40, step: 1, toR: v => Math.round(40 * (Math.log10(clamp(v, lo, hi)) - a) / span), fromR: r => 10 ** (a + span * r / 40), fmt: v => (Math.abs(v) >= 10 ** digits ? String(Math.round(v)) : (+v).toPrecision(digits)) };   // no 5.00e+3 in a field
};
export function valueControls({ bindOf, update, draw, after = () => {}, onUnit = () => {} }) {
  // a binding may list units: [{ u, to, from }], the first the one the value is held in, and unitStart: the one
  // shown until the reader picks another (0 by default); a click on the unit picks
  const chosen = new Map();
  const same = { to: v => v, from: v => v };
  const unit = key => { const b = bindOf(key); return b.units ? b.units[chosen.get(key) ?? b.unitStart ?? 0] : { u: b.unit, ...same }; };
  const refresh = () => {
    document.querySelectorAll('.vctl').forEach(el => {
      const b = bindOf(el.dataset.k), v = b.get(), off = b.off?.() ?? false, u = unit(el.dataset.k);
      const range = el.querySelector('input[type=range]'), val = el.querySelector('.val'), rst = el.querySelector('.rst');
      if (!range) return;
      range.value = b.toR(v);
      range.disabled = off; val.disabled = off;
      if (document.activeElement !== val) val.value = off ? '–' : b.fmt(u.to(v));
      const vu = el.querySelector('.vunit'); if (vu && b.units) vu.textContent = u.u;
      rst.hidden = off || b.fmt(v) === b.fmt(b.caseV());
    });
    after();
  };
  const fill = root => {
    root.querySelectorAll('.vctl').forEach(el => {
      const b = bindOf(el.dataset.k);
      const unitEl = b.units ? `<button type="button" class="vunit pick" title="click: show in another unit">${unit(el.dataset.k).u}</button>` : b.unit ? `<span class="vunit">${b.unit}</span>` : '';
      // b.info: html for a tooltip, behind a small "i" left of the name
      const info = b.info ? '<button type="button" class="term-i vinfo" aria-label="about this value">i</button>' : '';
      el.innerHTML = `<span class="vlab">${info}${b.label}
          <input class="val" type="text" inputmode="decimal" aria-label="${el.dataset.k} value">${unitEl}
          <button type="button" class="rst" title="back to the case's value; double-click the slider for the default">↺</button></span>
        <input type="range" min="${b.min}" max="${b.max}" step="${b.step}" title="double-click: default">`;
      const ib = el.querySelector('.vinfo');
      if (ib) {
        const show = e => tooltip.show(bindOf(el.dataset.k).info, e.clientX, e.clientY);
        ib.addEventListener('mouseenter', show); ib.addEventListener('mousemove', show); ib.addEventListener('mouseleave', () => tooltip.hide());
      }
    });
    refresh();
  };
  // the list of units under a unit that was clicked
  let menu = null;
  const close = () => { menu?.remove(); menu = null; };
  document.addEventListener('click', e => {
    const pick = e.target.closest?.('.vunit.pick'), item = e.target.closest?.('.unit-menu button');
    if (item) {
      const k = menu.dataset.k; chosen.set(k, +item.dataset.i); close(); refresh(); onUnit(k, unit(k)); return;
    }
    if (!pick) { close(); return; }
    const k = pick.closest('.vctl').dataset.k, b = bindOf(k);
    if (menu?.dataset.k === k) { close(); return; }
    close();
    menu = document.createElement('div');
    menu.className = 'unit-menu'; menu.dataset.k = k;
    menu.innerHTML = b.units.map((u, i) => `<button type="button" data-i="${i}" class="${i === (chosen.get(k) ?? b.unitStart ?? 0) ? 'on' : ''}">${u.u}</button>`).join('');
    pick.after(menu);
  });
  const apply = (key, v) => {
    const b = bindOf(key);
    b.set(v);
    if (b.redraw === 'update') update(); else if (b.redraw === 'draw') draw(); else refresh();
  };
  document.addEventListener('input', e => {
    const el = e.target.closest?.('.vctl');
    if (el && e.target.type === 'range') apply(el.dataset.k, bindOf(el.dataset.k).fromR(+e.target.value));
  });
  document.addEventListener('change', e => {
    const el = e.target.closest?.('.vctl');
    if (!el || !e.target.classList.contains('val')) return;
    const v = parseFloat(e.target.value.replace(',', '.'));
    if (Number.isFinite(v)) apply(el.dataset.k, unit(el.dataset.k).from(v));
    e.target.blur(); refresh();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.classList?.contains('val')) e.target.dispatchEvent(new Event('change', { bubbles: true }));
  });
  document.addEventListener('click', e => {
    const r = e.target.closest?.('.vctl .rst');
    if (r) { const k = r.closest('.vctl').dataset.k; apply(k, bindOf(k).caseV()); }
  });
  document.addEventListener('dblclick', e => {
    const el = e.target.closest?.('.vctl');
    if (el && e.target.type === 'range') apply(el.dataset.k, bindOf(el.dataset.k).def);
  });
  return { fill, refresh, apply, unit };
}

/* ---------------------------------------------------------------------------
   Maxima in a phase-domain plot, read off in the plot itself: a drop line to
   the φ axis carrying φmax (turned, near the axis, all labels ending at one
   height so the digits line up) and a line to the right edge carrying the
   lag δ = 360° − φmax (on the line halfway, left of the dot where the line is
   short, beside the dot where δ = 0). Labels never overlap.
   maxima: [{ phi, y, delta, color }]; yr: the plot's y range.
   --------------------------------------------------------------------------- */
export function markMaxima(p, maxima, yr) {
  const { ctx, X, Y } = p, font = p.font('annotation'), sc = p.scale, placed = [];
  const boxOf = (txt, x, y, align) => {
    const w = richText(ctx, txt, 0, 0, font, 'left', false), h = 15 * sc;
    const l = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    return { l: l - 3, r: l + w + 3, t: y - 12 * sc, b: y - 12 * sc + h, w };
  };
  const hits = bx => placed.some(o => bx.l < o.r && bx.r > o.l && bx.t < o.b && bx.b > o.t);
  const ms = [...maxima].sort((a, b) => a.phi - b.phi);
  for (const q of ms) {
    p.line([q.phi, q.phi], [q.y, yr[0]], q.color, 1, [3, 3]);
    if (q.delta >= 0.5) p.line([q.phi, 360], [q.y, q.y], q.color, 1, [3, 3]);   // δ = 0: nothing, 360° is 0°
    placed.push({ l: X(q.phi) - 6, r: X(q.phi) + 6, t: Y(q.y) - 6, b: Y(q.y) + 6 });
  }
  const lineH = 15 * sc, endAt = richText(ctx, '360°', 0, 0, font, 'left', false) + 6;
  for (const q of ms) {
    const txt = `${q.phi.toFixed(0)}°`, w = richText(ctx, txt, 0, 0, font, 'left', false), y0 = p.inner.b - 4;
    const x = clamp(X(q.phi), p.inner.l + lineH / 2 + 2, p.inner.r - lineH / 2 - 2);
    ctx.save(); ctx.translate(x, y0); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = C.surface; ctx.globalAlpha = 0.85; ctx.fillRect(endAt - w - 3, -lineH / 2, w + 6, lineH); ctx.globalAlpha = 1;
    ctx.fillStyle = q.color; richText(ctx, txt, endAt, 4 * sc, font, 'right');
    ctx.restore();
    placed.push({ l: x - lineH / 2, r: x + lineH / 2, t: y0 - endAt - 3, b: y0 });
  }
  for (const q of ms) {
    const txt = `*δ* = ${q.delta.toFixed(0)}°`, w = richText(ctx, txt, 0, 0, font, 'left', false);
    const row = 17 * sc, xd = X(q.phi), yd = Y(q.y), room = X(360) - xd - 10;
    const on = [(xd + X(360)) / 2, yd - 4 * sc, 'center'], left = [xd - 9, yd + 5 * sc, 'right'], right = [xd + 9, yd + 5 * sc, 'left'];
    const firsts = q.delta < 0.5 ? [right, left] : room >= w + 6 ? [on, left] : [left];
    const cands = [];
    for (const dy of [0, -row, row, -2 * row, 2 * row]) for (const [x, y, al] of firsts) cands.push([x, y + dy, al]);
    const inFrame = bx => bx.t >= p.inner.t && bx.b <= p.inner.b && bx.l >= p.inner.l && bx.r <= p.inner.r;
    const pick = cands.find(c => { const bx = boxOf(txt, ...c); return inFrame(bx) && !hits(bx); }) ?? cands[0];
    const bx = boxOf(txt, ...pick);
    placed.push(bx);
    ctx.fillStyle = C.surface; ctx.globalAlpha = 0.85; ctx.fillRect(bx.l, bx.t, bx.r - bx.l, bx.b - bx.t); ctx.globalAlpha = 1;
    ctx.fillStyle = q.color; richText(ctx, txt, pick[0], pick[1], font, pick[2]);
  }
}

/** A ruler's grip: a small triangle on top of a vertical line at pixel x (axis 'y': at the right end of a horizontal line at pixel y). */
export function grip(p, x, color, axis = 'x') {
  const g = 6, { ctx, inner } = p;
  ctx.fillStyle = color;
  ctx.beginPath();
  if (axis === 'y') { ctx.moveTo(inner.r, x - g); ctx.lineTo(inner.r, x + g); ctx.lineTo(inner.r - g * 1.4, x); }
  else { ctx.moveTo(x - g, inner.t); ctx.lineTo(x + g, inner.t); ctx.lineTo(x, inner.t + g * 1.4); }
  ctx.closePath(); ctx.fill();
}

const escAttr = h => h.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
/**
 * One row of a values table with a tooltip: what the value is and the equation box it comes from, by its number
 * on the page. eq(title) gives that number (eqNumber over the page's boxes); a box the page does not have is
 * left out. more: a further line of the tooltip, as html (where else the value is found).
 */
export function tipRow(label, value, what, title = null, eq = null, more = '') {
  const n = title && eq ? eq(title) : 0;
  const tip = `<div class="tip-title">${label}</div><p>${what}</p>${n ? `<p class="tip-hint">Eq. ${n}: ${title}</p>` : ''}${more ? `<p class="tip-hint">${more}</p>` : ''}`;
  return `<tr data-tip="${escAttr(tip)}"><td><span class="row-i" aria-hidden="true">i</span>${label}</td><td>${value}</td></tr>`;
}
/** A heading row of a values table. */
/** A heading row of a values table; color (a token value), when given, ties it to the line of the same colour in a plot. */
export const tableHead = (text, color) => `<tr><th colspan="2"${color ? ` style="color: ${color}"` : ''}>${text}</th></tr>`;

/** Rows of a values table as one group; color (a token value), when given, draws the strip of that colour beside them, as on a marked control. */
export const tableGroup = (rows, color) => `<tbody${color ? ` class="mark" style="--c: ${color}"` : ''}>${rows}</tbody>`;

/** Tooltips for the rows of a values table: a row with data-tip shows it on hover. Set once; rows may be redrawn. */
export function rowTips(table) {
  const on = e => { const tr = e.target.closest('tr[data-tip]'); if (tr) tooltip.show(tr.dataset.tip, e.clientX, e.clientY); else tooltip.hide(); };
  table.addEventListener('mousemove', on);
  table.addEventListener('mouseleave', () => tooltip.hide());
}

/** Pointer position in a canvas's own CSS px. */
export function localIn(cv, e) {
  const r = cv.getBoundingClientRect(), f = cv.clientWidth / r.width;
  return { x: (e.clientX - r.left) * f, y: (e.clientY - r.top) * f };
}

/**
 * Double-click to jump: every ruler on a canvas registers how far a point is
 * from it (null when the point is not in its plot) and what to do there; a
 * double-click moves the closest one to the pointer.
 */
const JUMPS = new WeakMap();
export function onJump(cv, dist, act) {
  if (!JUMPS.has(cv)) {
    JUMPS.set(cv, []);
    cv.addEventListener('dblclick', e => {
      let best = null, bd = Infinity;
      for (const j of JUMPS.get(cv)) { const d = j.dist(e); if (d != null && d < bd) { bd = d; best = j; } }
      best?.act(e);
    });
  }
  JUMPS.get(cv).push({ dist, act });
}

/**
 * Make a canvas drag a value by a ruler: grabbed within 10 px of one of the
 * positions rulerXs() returns, it calls onDrag(position in canvas px) while
 * the pointer moves. A vertical ruler by default (positions are x); with
 * axis: 'y' a horizontal one (positions are y). hover(e) may claim the
 * pointer first (a point of interest) by returning true.
 */
export function dragRuler(cv, { rulerXs, plotOf, onDrag, hover = () => false, down = () => false, leave = () => {}, axis = 'x' }) {
  let dragging = false;
  const along = e => { const q = localIn(cv, e); return axis === 'y' ? q.y : q.x; };
  const near = e => {
    const p = plotOf(); if (!p) return false;
    const { x, y } = localIn(cv, e), at = axis === 'y' ? y : x;
    const inside = axis === 'y' ? x >= p.inner.l - 8 && x <= p.inner.r + 4 : y >= p.inner.t - 4 && y <= p.inner.b;
    return inside && rulerXs().some(r => Math.abs(at - r) <= 10);
  };
  cv.addEventListener('pointermove', e => {
    if (dragging) { onDrag(along(e)); return; }
    if (hover(e)) { cv.style.cursor = 'pointer'; return; }
    cv.style.cursor = near(e) ? (axis === 'y' ? 'ns-resize' : 'ew-resize') : 'default';
  });
  cv.addEventListener('pointerdown', e => {
    if (down(e)) return;
    if (!near(e)) return;
    dragging = true; cv.setPointerCapture(e.pointerId);
  });
  // a double-click anywhere in the plot moves the closest ruler there
  onJump(cv, e => {
    const p = plotOf(), rs = rulerXs(); if (!p || !rs.length) return null;
    const { x, y } = localIn(cv, e);
    if (x < p.inner.l || x > p.inner.r || y < p.inner.t || y > p.inner.b) return null;
    return Math.min(...rs.map(r => Math.abs((axis === 'y' ? y : x) - r)));
  }, e => { if (down(e)) return; onDrag(along(e)); });
  cv.addEventListener('pointerup', e => { dragging = false; try { cv.releasePointerCapture(e.pointerId); } catch { /* released */ } });
  cv.addEventListener('pointerleave', () => { if (!dragging) leave(); });
}
