# AGENTS.md

Rules for working in this repository, for people and coding assistants alike.
What the repository is and how it is laid out is in [`README.md`](README.md);
the look is in [`style-guide.html`](style-guide.html), rendered from
[`assets/tokens.js`](assets/tokens.js). This file does not repeat either.

## What a demo is

A demo explains *how something works*: a method, a concept, a piece of maths,
an instrument. It does not show results or data from a project. The reader
should understand the idea by changing something and watching the response.

- **Concept first.** Show the idea in its most basic form: the equations as the
  concept is known by (textbook or original-paper formulation, with its
  symbols), and the simplest numbers that make the point.
- **A topic gets a hub and one page per question.** A method is a folder
  with a short hub page (one card per sub-page, numbered in reading order)
  and its sub-pages. Every sub-page is a workbench with a selector of stored
  sets of values (cases, or inputs). The usual two, in this order:
  - *Transformation* (MES-PSD) or *Solving* (MCR-ALS): the core operation,
    taken apart, with an input selector (the simplest input first). It
    answers "what does the method do". Views of one result share a panel
    behind a view switch (cosine or phasor; bars or a map) rather than each
    taking a panel of its own.
  - *Cases*: the method as it is used, on realistic spectra, with every
    setting on screen (see below). Cases are ordered from the simplest to
    the realistic ones, and stay with what really occurs in a measurement
    (noise, a drifting baseline, overlapping bands).
  A topic may add pages for a question of its own: one page per technique
  with a switch that carries the data across (Rank: SVD, PCA, EFA), why the
  answer is not unique (MCR-ALS | Ambiguity), methods side by side
  (MCR-ALS | Solvers Compared).
- **A page that walks through steps shows where it is.** The steps of a
  round are big blocks in the right panel (`.stepper`), the one in turn
  highlighted, with one explanation under them; the panel a step acts on
  takes the same highlight (`.panel.acting`), and a block of a matrix view
  the step acts on gets a frame in it (`mark` in `drawBlocks`). The tempo is
  a control.
- **A comparison overlays, it does not repeat.** One plot per aspect (at
  most four), every method a line in each, one colour per method on the
  whole page. Never the same plot once per method.
- **A written-out matrix is a matrix.** `mat()` in `assets/formulas.js`
  sets rows and columns between brackets; a quotient is `frac()`, a proper
  fraction. Every formula box is a `callout()` from there; a page never
  writes its own. A formula drawn on a canvas stacks its fractions too
  (`{ n, d }` in `drawParts`, dual-numbers/parts.js); a slash divides only
  in running text and in an axis label.
  A case or an input explains one idea in at most 130 words. A small topic
  with nothing to transform can stay one page.
- **Every setting is always there; a case only sets values.** Every value the
  engine reads has a control, the structure of the sample included: species
  are a fixed set of slots, each switched on or off. The one exception: the
  reader may add species below the fixed slots with a button, and remove
  those again; a case never relies on them.
  A case is a stored set of values for those controls plus a title and a
  text. Picking it changes the values; it never adds, hides or removes a
  control. The selector marks the case as changed once a value differs.
- **Every value can be typed and reset.** A slider shows its value as a
  number field: type to set it. A small ↺ beside it appears only while the
  value differs from the case and puts the case's value back; a
  double-click on the slider sets the page default (noise 0, φ 0°, …). A
  group of values (a species slot) gets one ↺ for the whole group.
- **The workbench layout, on a wide screen.** An app layout under the site
  header, as tall as the window: the settings in a full-height panel flush
  with the left edge (case selector first), the values as a table in one
  flush with the right edge, the centre between them. Each of the three
  scrolls on its own; scrolling the centre never moves a side panel. The
  centre holds first the head (breadcrumb, title, a lead of at most 50
  words) and the plots, sized so every one is in view without scrolling,
  then the explanation, the equations and the reference list. Text in the
  centre is at `CHART.workbenchScale` (1.5×), going down to
  `workbenchScaleLow` (1.25×) on a low window such as a 16:9 screen. Narrower, head and plots come
  first, then the settings, then the values, and the page scrolls as usual.
- **Both panels collapse, the same way.** Each shrinks to a narrow strip at
  its edge whose button opens it again. On the left that strip is a rail of
  quick switches, as IR-bands does: the case, its reset, the stimulus, k, all φ, the sweep, the
  noise, and one switch per species slot; a button names itself on hover,
  and a few open a small menu.
- **Nothing moves when a setting changes.** No button, control or panel
  shifts: a mark that comes and goes (changed, ↺) keeps its space and sits
  where it cannot push anything (the "changed" mark beside the selector's
  label, not inside the button), a card switched off greys out but keeps
  its size and never opens on hover, subtitles keep a fixed height (a
  legend is as tall as its lines; the plots of its row follow), panel titles stay on one line. Scrolling a panel scrolls only that
  panel.
- **Case texts are tooltips; the text below is general.** Hovering a case
  in the selector shows its text. The explanation under the plots is the
  same for every case: what the page shows and how to read and use it.
- **Plots answer the pointer where a point means something.** A marked
  point (a maximum, a zero) shows what it means on hover, previews its
  effect in the other plots, and is kept on click. A ruler that sets a value
  (the phase angle) is drawn dashed with a grip and moves only when grabbed;
  a click anywhere else in the plot does nothing.
- **One species card on every page** (`speciesCards()` in `workbench.js`):
  switch, line sample, name, fold, ↺ in the row that is always there; then
  what the species comes from or follows, as the first control; then the
  page's own controls. A name is the label the reader can type plus a tail
  the page derives from the source ("B, from A"; "C, slow species, from B").
  A page supplies the words, the options and its controls, never its own
  card.
- **Case texts state what happens, in plain words.** What the case sets up,
  what the plots show, one thing to change. No figures of speech, no verdicts
  ("honest", "selling point"), no address to the reader beyond an
  instruction. Every sentence that states a number or a comparison has a
  check in `tests/claims.mjs`.
- **The left panel folds by group.** Each group (case, measurement,
  demodulation, species) folds on its heading and then shows what it is set
  to; each species card folds to its name row. The page opens with measurement
  folded; case, demodulation and species open; every species card
  folded. A folded card opens on a click anywhere but its switch; its name
  can be edited only while it is open. The case heading also holds
  the "changed" mark and the button that collapses the whole panel.
- **Labels in a plot set quantities in italic** (`*φ*`, `*T*`) and subscripts
  as subscripts (`*φ*_max_`), through `plot.js`. In Source Sans 3 the
  italic φ is the looped form, as in the text. Values read off a plot are
  written in it, beside what they belong to, not in a key.
- **The plots carry the page; text waits until asked.** On a wide screen the
  subtitle of a panel is not on the page: it comes up under the title while
  the pointer is on it (the small "i" says there is one). A title is never
  cut; a view switch that does not fit beside it takes the next line, and
  all four plots keep one height. A window too low for four readable plots
  first moves the lead into a popup on the page title, then lets the centre
  scroll instead of squeezing them (`MIN_PLOT`, in proportion to the text
  scale), and one
  too narrow for both side panels opens with the values folded away
  (`ROOMY`, both in `workbench.js`).
- **One equation, one box.** An equation that appears on more than one page
  is defined once (`_matrix/formulas.js`, `mes-psd/formulas.js`) and reads
  the same everywhere, title, text and symbols; a page ties it to its panel
  with `onPanel`. If a page needs it differently, that is a second equation
  with its own title. No equation scrolls sideways: it breaks at an `&emsp;`,
  or `math` is a list of lines.
- **Each equation on its own line, aligned.** Inside a box every equation
  gets a line: `callout` starts a new one at a comma followed by `&emsp;`,
  so equations are never strung together with commas. Only what specifies an
  equation shares its line (a label before it, a condition after it), set
  off by `&emsp;` without a comma. The lines of a box are aligned at their
  first equals sign; a `&&` in a line sets another place, for a
  continuation that starts with an operator.
- **Every page is in the site tree.** `assets/sitemap.js` lists field, topic
  and page; the tree behind the button in the header and the page lists on
  the landing cards are drawn from it. A new page gets one line there;
  `tests/engines.mjs` fails if a page folder is missing.
- **A mark is never in a species colour.** What the reader picks or a method
  marks (fitted points, a chosen range, a ruler) is green or dark, and never
  the colour of a species or population that is, or can be, in the same
  plot or on the same page.
- **Sketches: a pale fill per phase, a line only where phases meet.** In a
  drawn sketch (a pore, a surface, a film) each phase is a pale, less
  saturated fill of its colour. A line in the full colour is drawn where two
  phases touch: solid for the surface of a solid, dashed for a liquid-gas
  interface. Where the sketch only cuts through a phase (the end of a slab,
  the outside of a pore wall) there is no line.
- **Derivation or definition.** A derivation is a chain of steps: one per
  line, aligned at the equals sign, and right of a line, after a bar, the
  rule applied to it (`… + bd x² &emsp; | x² = q x + p`), never a sentence
  between the lines. This holds for a derivation drawn in a panel too
  (panel 4 of Three Number Systems). A definition is one equation with its
  symbols listed under it.
- **Species go by their short name** (A, B, C) in legends, plots and tables;
  the full name ("B, from A", "D, static") is the tooltip. Red and blue are
  "positive" and "negative" in every legend.
- **An equation and its plot name each other.** A `callout({ panel: 2 })`
  (or `onPanel(EQ_BILINEAR, 1)`) gets a square mark with the panel number that highlights the
  panel and goes up to it; the panel title gets a round "=", which goes down to
  its first equation. Every equation that is drawn in a panel says so.
- **A static species is never the first.** Species that follow the stimulus
  take the first slots (A, B, …); static ones (support, spectators) come
  after them, so the first colours of the palette go to what moves.
- **The address is not trusted.** A link can carry data (`?data=`). It is
  fitted to the shape of the default data before use (`shapedLike` in
  `assets/util.js`), and names are kept plain (`plainName`), because legends
  and tables are written as HTML. A new setting that comes by the address
  goes through the same door.
- **A page preloads its modules.** The head of a page lists every module it
  loads, directly or through another, as `<link rel="modulepreload">`, so
  the browser fetches them at once and not one after the other. A new import
  gets its line; a missing line only makes the page slower.
- **Names on the plot before any legend.** A line, area or mark carries its
  name in its own colour as close to it as it can sit, and the same thing is
  named the same way in every panel (the shape being looked at in the top
  left corner in orange, references such as Gaussian and Lorentzian beside
  their lines). In-plot text has no background box. A legend is the
  exception, for what cannot carry its name (many lines, marks too small or
  too close); it then goes behind the key ring (below), and only where even
  that does not fit, above the plot.
- **The plots of an overview row line up.** The cards of an "At a Glance" page
  (`.minis` with `a.mini`) span three rows of a subgrid: title, plot, text.
  A title that wraps makes its whole row of titles taller, so every plot of
  the row starts at the same height. Keep that structure in a new overview.
- **Every plot has a proper legend and a one-sentence subtitle.** What a
  line, area or mark means and cannot say on the plot goes in the legend (`.legend` with
  `dashed`, `rb`, `bar`, `outline`, `tick`, `dot`, `ring`), never spelled out
  in the subtitle. One look per kind of line on a page: stimulus grey dashed,
  signal solid in its colour, reference and chosen φ green dashed (grabbable,
  with a grip, wherever they appear, maps included), product ink solid with
  its area red where positive and blue where negative, summed harmonics ink
  dashed, clean signal faint grey.
- **A legend the plot does not need at first sight waits behind the key ring.**
  Lines that can carry their name do so, in their colour, on the plot (the
  populations of a pore size distribution on their peaks). What is left goes
  into a `.legend.legend-key` in the panel instead of the `.legend` above the
  plot: `layout()` hides it and puts a ring (∼) beside the title, after the
  "i" and the "=", that shows it like a tooltip. A legend of names only is
  written in the colour of each name, without a sample (`label`).
- **Figure 3 of a PSD page offers three views of the demodulated spectra.**
  Phase-resolved (the set over φ) or the averaged period; the amplitude
  |A_k| = √(I² + Q²) as the envelope no φ exceeds; and the harmonic k alone or
  1 … k summed, each harmonic at the phase of the same moment
  (t = (90° − φ)/360° · T, φ_h = 90° − h (90° − φ)), which rebuilds the
  averaged period and comes closer to its shape with every harmonic added.
- **The harmonic is *k* wherever the reader sees it**: on axes, in legends,
  in the table and the texts, also where it runs ("harmonic *k*" on the bar
  chart, "Σ *A*_k, *k* ≤ 3" with the bound as a number). No second letter for
  the same thing; *h* is only an index inside the code.
- **Names in a case.** Species are lettered in drive order, A first
  (`A, gas in the cell`, `B, fast species`). A quantity a reader may know
  from another method is named generically: the signal, not the band
  height.
- **Plot limits are fixed per case.** They follow from the bands, never from
  a slider or the phase angle, so nothing rescales while the reader changes a
  setting or sweeps φ. The one exception is the harmonic: the axes of
  demodulated signals follow k (1/k for a square wave), or harmonics above
  the first look empty.

## How a demo is built

- One folder `demos/<field>/<demo>/`: an `index.html` for the markup and a
  `<demo>.js` module for the engine. Data the demo needs sits next to them.
  A topic with sub-pages is `demos/<field>/<topic>/index.html` (the hub) plus
  one folder per sub-page, `<topic>/<page>/index.html` and `<page>.js`. A
  sub-page carries a breadcrumb above its title back to the hub.
- Plain HTML, CSS and JavaScript modules. No framework, no npm, no build step.
  A library that is really needed is a pinned copy in the repository, never a
  CDN link.
- Every page uses the shared layer in `assets/`: `shell.js` (tokens, header,
  footer, width steps), `site.css`, `plot.js` for canvases and
  `cite.js` for references, `formulas.js` for formula boxes. Legends and
  heat maps are in `plot.js`. A demo calls `initShell({ page: 'demo' })`.
- **A workbench page holds only what is its own.** Its `index.html` has, as
  children of `<main class="page-wb" data-word="case">`: the head
  (`.wb-head`), its groups of settings (`.side-open`), its panels
  (`.wb-center`), what the right panel shows (`.wb-right`) and the note.
  `layout()` in `assets/workbench.js` builds the frame around them (case
  group, rail, texts, references, toggles); `casePage()` runs the life of
  the cases (pick, reset, the changed mark, the address, the texts). A page
  module supplies the cases (from its `model.js`), `apply()` (new values: compute, set limits),
  `draw()`, its rail and its controls. The frame and the case logic are
  never copied into a page.
- **Code several topics share sits in a folder beside them**, named with an
  underscore: `demos/spectroscopy/_matrix/` holds the mock mixture, its
  controls, the data panel, the shared equations and EFA for the Rank and
  MCR-ALS pages. What only one topic uses stays in that topic (`rank/rank.js`,
  `rank/technique.js`, `mcr-als/als.js`, `mes-psd/stimulus.js`). Noise (`rng`) is in `assets/linalg.js`;
  every lineshape (a Gaussian band, a log-normal population, an error-function edge) is in
  `assets/lineshapes.js`, the twin of `lab_data_parser.kernels`, and nowhere else. A general drawing helper goes to `assets/plot.js`.
- **Slow work runs in a worker.** What can take longer than about 0.1 s
  does not run on the page's thread: a `worker.js` beside the page calls its
  `model.js`, and `background()` in `assets/background.js` posts the job,
  stops a running one when a setting changes, fades the plots and writes the
  current task into the busy line of the page's banner (`.wb-banner` with
  `#busy`, its "i" saying what takes the time). The page draws when the
  result comes and keeps the last one until then. A result comes back as a
  copy: a page finds a species by its key, never by the object.
- **An engine knows no page.** The maths of a topic is a module without
  `document` in it (`als.js`, `rotate.js`, `rank/rank.js`, `_matrix/efa.js`,
  `_matrix/mixture.js`, `mes-psd/stimulus.js`). Every workbench page has a
  `model.js` beside it with its settings, its cases (titles and texts) and
  `solve(settings, seed)`, which turns settings into the result the page
  draws; the page module holds state, controls and drawing and calls
  `solve()`. A model returns numbers; the page gives them colours. So every
  case can be run without a browser. `clamp` and `clone` for both sides are
  in `assets/util.js`; `$` is the workbench's.
- **Tests are run by hand with node**, from the repository root, after a
  change to an engine or to a case:
  `node tests/engines.mjs` (what must always hold: the linear algebra, the
  mock data, the solvers and their constraints) and `node tests/claims.mjs`
  (what the case and input texts of every page say; `-v` prints the
  numbers). A
  failing claim means the engine changed or the text has to. A new case
  whose text states a number, a comparison or "at the noise level" gets a
  check there.
- No analytics, no cookies, no tracking, no requests to another server. The
  font is Source Sans 3 from `assets/fonts/`, never Google Fonts.
- It is served over http (GitHub Pages, or `python -m http.server` locally):
  modules and `references.bib` do not load from `file://`.
- It works on a phone width as well as a desktop.
- `index.html` starts with a comment block: what the demo shows, the model and
  equations behind it, its sources, its URL parameters, author and date. Not
  the layout and not where the code is: the workbench and the imports say that.

## The design system

`assets/tokens.js` is the single source of truth for every colour, type role,
radius, spacing step, chart constant, writing rule and
editorial limit. `installTokens()` writes them into `:root` before anything
renders, and the style guide renders itself from the same objects, so the
guide cannot drift from the site.

- **Never hard-code a colour, font size or font weight** in a page, a demo or
  `site.css`. CSS uses `var(--token)`; a canvas imports `C`, `CHART` or
  `typeFont()` from `tokens.js`.
- **A new token is added with a `usage` note.** The note is what the style
  guide shows next to it, so write it for a reader. A new text style is a new
  type role in `TYPE_GROUPS`, never a one-off size.
- **Colours come from the colour scheme** (`SCHEME` in `assets/tokens.js`);
  species and the highlight in a plot are the Okabe-Ito palette
  (`OKABE_ITO`), which colour-blind readers can tell apart. Data roles: A
  vermillion, B blue, C reddish purple, D orange, E sky blue; green is the
  highlight (the chosen angle, a ruler, the one trace to look at) and never
  a species; red shades the stimulus-on half, blue the off half. A page with
  a single signal draws it in A's vermillion.
  Signed values in a map, and the area under a product curve, use the
  diverging blue, white, red of cmocean balance (`map-neg-strong`,
  `map-neg`, white, `map-pos`, `map-pos-strong`). Because red and blue are
  also on and off, a plot that shows them as signs draws no on/off shading.
- **Responsive rules key off `<html data-w>`** (`compact`, `mid`, `wide`), set by
  the shell from the width it actually has, never off `@media (max-width)`.

## Numbers and references

- Every literature value, equation or claim taken from a paper is cited. Every
  made-up number sits on a page that says the numbers are illustrative.
- References live in [`references.bib`](references.bib), pasted from Zotero.
  Nothing on a page types a reference by hand.
- In text a citation is a marker, `[@alias]` or `[@alias, locator]`: the
  locator is where in the work (`Eq. 2`, `Fig. 42.1, p. 969`). An alias is a key
  of the demo's `SOURCES` map (a citekey plus, for a book, the chapter, and the
  group lead) or a citekey directly. `cite.js` turns markers into numbered
  superscripts and writes the list.
- The list entry leads with the group short form,
  `<first author> et al. (<group lead>), <journal ISO 4> <year>`, e.g.
  `Weyel et al. (Hess), Acc. Chem. Res. 2024`; the bracket is dropped when the
  first author is the group lead. Where Zotero gives the journal unabbreviated,
  the alias carries the ISO 4 form (`journal: 'Chem. Eng. Sci.'`).
- A locator is read from the source, never guessed. If the page is not known,
  give the figure or equation number alone.

## Text and plot style

The full list is `WRITING_RULES` in `tokens.js`, shown on the style guide. The
ones most often broken:

- No em dashes. A comma, a period or a separate sentence.
- The middle dot · is the multiplication sign and nothing else: `2 · 3`,
  `4 · 10⁸`, `(n/2) · 0.953 nm`. × only for dimensions (`2 × 2`, `q × m`).
  Lists and pairs of values are separated by `|`, numbered items take a full
  stop (`3. Panel Title`).
- Title Case for page, section, case and panel titles. Everything inside a plot
  is lowercase.
- Axis labels read `quantity / unit` (`time / T`, `wavenumber / cm⁻¹`); a
  dimensionless quantity gets an en dash (`absorbance / –`).
- Unicode for formulas in text (CO₂, cm⁻¹, A₁); `<sub>` only for a letter
  subscript Unicode lacks (t<sub>con</sub>, φ<sub>max</sub>).
- Quantities italic, units and words upright.

## Adding a demo, checklist

1. Create `demos/<field>/<demo>/index.html` and `<demo>.js` (or the hub and
   its sub-pages) following the rules above; add its references to
   `references.bib`.
2. Add a row to the table in [`README.md`](README.md) and a card on the landing
   page `index.html`.
3. Serve the repository and open the demo at desktop width and phone width;
   check every control does what the text says, and
   every number in the readout against the formula it claims to follow.
4. One demo per commit: `Add <field>/<demo> demo`, later changes as
   `<demo>: <what changed>`.

## Coding assistants

Coding assistants (Claude and others) are welcome here and are credited once,
in the acknowledgement of [`README.md`](README.md). Not in the history:

- No `Co-Authored-By` or other assistant trailers in commit messages, and no
  "generated with" lines in pull requests. The commit author is the person who
  checked the change and answers for it.
- Commit under the maintainer's name and e-mail, never as the assistant.

Two things enforce this, so it does not depend on anyone remembering:

- [`.claude/settings.json`](.claude/settings.json) switches Claude Code's commit
  and pull-request attribution off for this repository.
- The `commit-msg` hook in [`.githooks/`](.githooks/) deletes assistant
  `Co-Authored-By` and `Claude-Session` lines from every commit message, whoever
  or whatever writes it. Human co-authors stay. Git does not activate hooks from
  a clone by itself, so run this once after cloning:

  ```
  git config core.hooksPath .githooks
  ```
