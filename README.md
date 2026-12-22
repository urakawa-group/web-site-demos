# web-site-demos

Interactive browser demos from the Urakawa group at TU Delft: spectroscopy,
thermodynamics, characterisation, mathematics, kinetics, reactors and instruments, explained by playing with them.

Each demo is a web page. Open it, pick a case, move the sliders, watch what
happens. Nothing to install, no account, no build step.

**Live: <https://urakawa-group.github.io/web-site-demos/>**

## Demos

| demo | field | what it shows |
|---|---|---|
| [MES-PSD](demos/spectroscopy/mes-psd/index.html) | spectroscopy | modulation excitation and phase-sensitive detection. [Transformation](demos/spectroscopy/mes-psd/transformation/index.html): one period turned into the phase domain (signal · reference, running integral, phase domain as cosine or phasor, harmonics or the whole spectrum as a map), seven inputs, four stimulus shapes, disturbances. [Cases](demos/spectroscopy/mes-psd/cases/index.html): every setting on a control, nine stored cases from one band without delay to a sequence of species with a spectator |
| [Rank](demos/spectroscopy/rank/index.html) | spectroscopy | how many components a series of mixture spectra holds, the step before MCR-ALS, three ways on the same mock data (generic, IR or XAS axis; a technique switch carries the data across). [SVD](demos/spectroscopy/rank/svd/index.html): scree plot with the noise level, Malinowski's F-test or the OPALS eigenvector comparison, loadings, scores, the matrix operation as blocks or numbers, residual and residual error; twelve cases up to rank deficiency (co-evolving or parallel products) and rank inflation; every species card sets where its species comes from (start, formed from another at its own rate, ramp, or a copy). [PCA](demos/spectroscopy/rank/pca/index.html): centring and autoscaling, two points as a cloud, closure costing a component. [EFA](demos/spectroscopy/rank/efa/index.html): forward and backward or a fixed-size moving window, windows first in first out, profiles C = UR against the truth, selective regions in the latent-projective graph of HELP |
| [MCR-ALS](demos/spectroscopy/mcr-als/index.html) | spectroscopy | resolving a series of mixture spectra into concentration profiles and pure spectra, on the mock data of Rank (a button on the Rank pages carries the data and the number of components over to the Cases page). [Solving](demos/spectroscopy/mcr-als/solving/index.html): four solvers one sub-step at a time (ALS with negatives set to zero, ALS with non-negative least squares, projected gradient, ALS with a minimum-volume term), from an initial guess taken from the data, EFA, the SVD or random numbers; the four steps of a round as blocks with what each does, one spectrum taken apart, the model as matrices with its residual, the residual error over the run, a tempo for playing it; nine inputs. [Solvers Compared](demos/spectroscopy/mcr-als/compare/index.html): the four solvers in the same plots on the same data, guess and budget of rounds: residual error and likeness to the truth over the run, the spectrum or profile each gives one species, and where each ends from five initial guesses; four cases. [Ambiguity](demos/spectroscopy/mcr-als/ambiguity/index.html): two species mixed by a matrix T that leaves the fit untouched, the plane of its two elements with the area non-negativity allows, the band each profile and spectrum can lie in; eight cases. [Cases](demos/spectroscopy/mcr-als/cases/index.html): the run to its stop with closure, unimodality, EFA windows, known spectra, a kinetic model with fitted rate constants, a baseline taken off or held as a component, a stop tolerance, and the range of answers over eight initial guesses; residual error per round, residual map; seventeen cases, from noise, similar species and a drifting baseline to constraints that are wrong |
| [PC-SAFT](demos/thermodynamics/pc-saft/index.html) | thermodynamics | an equation of state from chains of spheres. [Building the Model](demos/thermodynamics/pc-saft/building/index.html): from the ideal gas to hard spheres, chains, dispersion, hydrogen bonds (2B), a quadrupole and a dipole, each term a switch that takes along what it needs, on one molecule; the molecule, the pair potential with d(T), every term of the Helmholtz energy or of Z over density, the phase envelope or an isotherm with the step before dashed; seven cases. [Pure Substances](demos/thermodynamics/pc-saft/pure/index.html): argon, methane, hydrogen, nitrogen, carbon dioxide, water, methanol, acetone and dimethyl ether, each with one or more published parameter sets to pick (four for CO₂ and N₂, two for argon, a 4C water), the other sets dotted; vapour pressure, phase envelope, isotherm, factors on m, σ and ε against the published fit; nine cases. [Mixtures](demos/thermodynamics/pc-saft/mixtures/index.html): CO₂ + methanol, methanol + water (cross-association) CO₂ + N₂ (two quadrupoles), and CO₂ + H₂ and CO₂ + Ar with the sets and fitted k₁₂ of Raju et al. 2026, from the pure parameters and the combining rules, the pair from the case and one published set per component to pick; the three pair potentials, the p-x-y diagram with the tie line at p, the fugacity coefficients of the feed from 0.1 to 1000 bar, the y-x diagram, a k₁₂ slider; five cases, one per mixture (engine mixture.js). [Interfaces](demos/thermodynamics/pc-saft/interface/index.html): the planar vapour-liquid interface from the density functional of Sauer and Gross 2017 (White Bear FMT, Tripathi-Chapman chain, weighted-density dispersion and polar terms, Yu-Wu association), run in a worker; the density profile, the grand potential density whose area is the surface tension, profiles towards the critical point, the surface tension over T; four cases (engine dft.js). State at T and p (the stable phase, Z, fugacity, residual enthalpy and entropy, enthalpy of vaporisation, second virial coefficient, isothermal compressibility and thermal expansion); temperature in °C by default or K, and pressure in bar or MPa (click the unit). Equations are numbered, and a panel's = lists its own. The engines, pure and mixture, are checked against FeOs (tests/pcsaft-feos.json), CO₂ + H₂ and CO₂ + Ar also against the data files of Raju et al. [Confinement](demos/thermodynamics/pc-saft/confinement/index.html): a fluid in a slit, a cylinder or a sphere with a hard, a Lennard-Jones 9-3 or a Steele 10-4-3 wall, from the same density functional; the pore to scale, the wall potential, the density profile with the metastable state, the isotherm with its filling and emptying branch; seven cases. [The Substances at a Glance](demos/thermodynamics/pc-saft/overview/index.html): the nine substances on one page, in four sections by what the molecule carries, each drawn as the model sees it with the parameters it reads and the critical and boiling point they give, and a link to its case. |
| [N₂ Physisorption](demos/characterisation/physisorption/index.html) | characterisation | the nitrogen isotherm of a porous solid at 77 K in the classical (Kelvin) picture, and its analysis; a switch carries the solid between the two pages. [From Pores to Isotherm](demos/characterisation/physisorption/isotherm/index.html): a made-up solid of an open surface (a Harkins-Jura film, a weak BET film or layer by layer), one or two groups of micropores (Langmuir terms) and three populations of cylinders with a log-normal distribution of widths, open at both ends, closed at one end or behind necks with a distribution of their own; the pore size distribution with the IUPAC classes and the width that fills or empties at the pressure of the ruler, the open surface and one pore of each population to scale with film and core, the isotherm with both branches on a linear or log pressure axis, and the parts it is the sum of; sixteen cases: the isotherm types I(a), I(b), II, III, IV(a), IV(b), V and VI, the loops H1, H2(a), H2(b), H3, H4 and H5, a bimodal and a micro-, meso- and macroporous solid, and macropores. [From Isotherm to Pores](demos/characterisation/physisorption/analysis/index.html): the measured points and what an instrument report computes from them, in the forms and with the constants of a TriStar report: BET, Langmuir, Freundlich or Temkin as a line over a range to drag, each with its own range and its curve drawn back over the points, BET with the two criteria and two checks of Rouquerol; the t-plot with the Harkins-Jura or Halsey thickness curve; the total pore volume and 4V/a; BJH on either branch with a hemispherical or cylindrical meniscus and a chosen starting point, drawn over the pores the solid has, each population as a line or stacked; the condensation step and the loop read off the isotherm; the highest pressure of the measurement as a setting; every value with the field of lab-data-parser that holds it; seventeen cases, among them the false BJH peak of cavitation, BET and Langmuir with micropores, a measurement with noise, one that stops short of saturation and a report whose BJH starts at x = 0.90 (engines sorption.js and methods.js) [How the Numbers Are Made](demos/characterisation/physisorption/steps/index.html): each method of the report taken apart into its steps (BET with Rouquerol's criteria, Langmuir, Freundlich, Temkin, the t-plot, the pore volume with 4V/a, BJH class by class), each step written out as equations with the numbers of one point or class, the points it uses marked in the isotherm and a sketch of what it means for the solid; eight cases. [Types and Loops at a Glance](demos/characterisation/physisorption/overview/index.html): the eight isotherm types and six hysteresis loops of the IUPAC classification as small computed plots on one page, each a link to its case. |
| [Generalized Complex Numbers](demos/mathematics/dual-numbers/index.html) | mathematics | numbers a + b x with one unit beside the reals, and the derivative a dual number carries. [Three Number Systems](demos/mathematics/dual-numbers/systems/index.html): the relation x² = q x + p as a point to drag in the (q, p) plane, with the parabola q² + 4p = 0 between complex and split-complex numbers; the path of e^(xθ) with the numbers of norm 1 and of norm 0; a square multiplied by e^(xθ) (rotation, shear, hyperbolic rotation); a product term by term; six cases. [Arithmetic, Step by Step](demos/mathematics/dual-numbers/steps/index.html): a function as its elementary operations, a dual or complex number sent through them one at a time with play and tempo; each intermediate over x with its tangent, the step as 2 × 2 matrices, the second part after every step; five cases (engines numbers.js and functions.js: every function is written once against the operations of a number). [1st Derivative from One Evaluation](demos/mathematics/dual-numbers/derivative/index.html): forward and central difference, complex step and dual number on one function; what one complex and one dual evaluation return; the relative error of each over the step size down to 10⁻³⁰⁰; the four ways with their formulas; six cases, among them truncation, cancellation, the example of Martins et al. 2003 and an absolute value on which the complex step fails. [2nd Derivative with Hyper-Dual Numbers](demos/mathematics/dual-numbers/second/index.html): a hyper-dual number with two dual units returns the function, the slope and the second derivative, or the mixed derivative of a function of two variables, against a central difference and the complex step over the step size. [An Equation of State](demos/mathematics/dual-numbers/state/index.html): the Peng-Robinson Helmholtz energy of propane evaluated with hyper-dual numbers; pressure, compressibility, thermal expansion and the sign of the Joule-Thomson effect, checked against derivatives taken by hand. |
| [Lineshapes](demos/mathematics/lineshapes/index.html) | mathematics | the shape of a line or a distribution along one axis; every shape from `assets/lineshapes.js`, the twin of `lab_data_parser.kernels`. [At a Glance](demos/mathematics/lineshapes/overview/index.html): every case of the three pages as a small plot, in three sections. [The Shapes](demos/mathematics/lineshapes/shapes/index.html): Gaussian, Lorentzian, pseudo-Voigt, Voigt (Faddeeva function, Weideman 1994), GL(m), EMG, log-normal and LA(α, β, n) at one position and width, scaled to height or area; the line with a sweep of one parameter (play), on a log axis, the area beyond each distance, and the height at area 1 and area beyond 2w over the parameter; nine cases. [When Lines Overlap](demos/mathematics/lineshapes/overlap/index.html): two lines of any shape and their sum; over the distance (play) the dip between the maxima against a Gaussian and a Lorentzian pair, the maxima against the true positions, and the drop-line areas; six cases. [In Practice](demos/mathematics/lineshapes/practice/index.html): GC, DRIFTS, XPS, XRD, counted particles and a pore size distribution, measured with noise or counted, fitted by least squares (Levenberg-Marquardt) with the true or another shape; residual against the noise and fitted against true; play moves line B; six cases. |

## Layout

```
index.html                          landing page, one card per demo
impressum.html                      who is responsible, privacy, credits
style-guide.html                    the design system, rendered from assets/tokens.js
references.bib                      every reference any demo cites (Zotero export)
assets/tokens.js                    design tokens: the single source of every colour, size, rule
assets/site.css                     the styles, built only from tokens
assets/shell.js                     header, footer, width steps, the two views
assets/plot.js                      canvas plots with the chart conventions built in
assets/formulas.js                  formula boxes: fraction, matrix, sum, integral, callout
assets/cite.js                      [@alias, locator] markers → numbered citations from references.bib
assets/workbench.js                 the workbench of a page with cases: its frame, the case logic, panels, rail, value controls, rows of the values table
assets/background.js                slow work of a page in a Web Worker, with the busy line of its banner
assets/linalg.js                    small maths for the demos: dense linear algebra (eigenvalues, SVD), noise, a band
assets/util.js                      clamp and clone, for engines and pages alike
assets/fonts/                       Source Sans 3 (OFL), served from here
demos/<field>/<demo>/index.html     one demo: its page,
demos/<field>/<demo>/<demo>.js      its state, controls and drawing,
demos/<field>/<demo>/model.js       and its settings, cases and maths, which run without a browser
demos/<field>/<topic>/index.html    or a topic with sub-pages: a hub with one card each,
demos/<field>/<topic>/<page>/       and each sub-page laid out like a demo
demos/<field>/_<name>/              code several topics share (_matrix: the mock mixture of Rank and MCR-ALS)
tests/                              checks of the engines and of what the case texts say, run by hand with node; pages.html clicks through every page in the browser
```

## Running it locally

The pages load `references.bib` and their scripts as modules, which browsers
only allow over http. Double-clicking a file does not work; serve the
repository instead:

```
python -m http.server 8000
```

and open <http://localhost:8000>. GitHub Pages serves `main` as it is (no
build, `.nojekyll` switches Jekyll off), so a push to `main` is a release,
usually live within a minute. Every demo has its own address,
`https://urakawa-group.github.io/web-site-demos/demos/<field>/<demo>/`.

After a change to an engine or a case, run the checks (plain node, nothing to
install):

```
node tests/engines.mjs
node tests/claims.mjs
```

A page that breaks is not seen by those two. `tests/pages.html` opens every
demo page in the browser, goes through its cases and presses every switch:
start `python -m http.server` in the repository root, open
`http://localhost:8000/tests/pages.html` and wait for the last line (a few
minutes).

## Links to a case

A page with cases takes `?case=<id>`, the transformation page `?input=<id>`.

## Adding a demo

The rules are in [`AGENTS.md`](AGENTS.md), for people and coding assistants
alike, and the look is in the [style guide](style-guide.html). In short: one
folder, the concept from its simplest case up, every number with its source
from `references.bib`, no colour or size outside `tokens.js`, and an entry in
the table above and on the landing page.

## Contact

Maintained by Julius Sommer. Questions or ideas for a demo: open an issue.

## Acknowledgement

The demos and this repository were written with the help of
[Claude](https://claude.ai) (Anthropic) as a coding assistant. The maintainer
checked and is responsible for every commit.
