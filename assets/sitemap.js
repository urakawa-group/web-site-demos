/**
 * The pages of the site as a tree: field, topic, page. The header's tree of all demos (shell.js) and the page
 * lists on the landing cards are drawn from it, so a new page gets one line here. Paths are from the site root.
 * tests/engines.mjs checks that every page folder under demos/ is in it.
 */
export const SITE = [
  {
    field: 'Spectroscopy', topics: [
      {
        title: 'Modulation Excitation and Phase-Sensitive Detection', href: 'demos/spectroscopy/mes-psd/index.html', pages: [
          { title: 'The Transformation', href: 'demos/spectroscopy/mes-psd/transformation/index.html' },
          { title: 'Cases', href: 'demos/spectroscopy/mes-psd/cases/index.html' },
        ],
      },
      {
        title: 'Rank', href: 'demos/spectroscopy/rank/index.html', pages: [
          { title: 'SVD', href: 'demos/spectroscopy/rank/svd/index.html' },
          { title: 'PCA', href: 'demos/spectroscopy/rank/pca/index.html' },
          { title: 'EFA', href: 'demos/spectroscopy/rank/efa/index.html' },
        ],
      },
      {
        title: 'MCR-ALS', href: 'demos/spectroscopy/mcr-als/index.html', pages: [
          { title: 'Solving', href: 'demos/spectroscopy/mcr-als/solving/index.html' },
          { title: 'Solvers Compared', href: 'demos/spectroscopy/mcr-als/compare/index.html' },
          { title: 'Ambiguity', href: 'demos/spectroscopy/mcr-als/ambiguity/index.html' },
          { title: 'Cases', href: 'demos/spectroscopy/mcr-als/cases/index.html' },
        ],
      },
    ],
  },
  {
    field: 'Thermodynamics', topics: [
      {
        title: 'PC-SAFT', href: 'demos/thermodynamics/pc-saft/index.html', pages: [
          { title: 'The Substances at a Glance', href: 'demos/thermodynamics/pc-saft/overview/index.html' },
          { title: 'Building the Model', href: 'demos/thermodynamics/pc-saft/building/index.html' },
          { title: 'Pure Substances', href: 'demos/thermodynamics/pc-saft/pure/index.html' },
          { title: 'Mixtures', href: 'demos/thermodynamics/pc-saft/mixtures/index.html' },
          { title: 'Interfaces', href: 'demos/thermodynamics/pc-saft/interface/index.html' },
          { title: 'Confinement', href: 'demos/thermodynamics/pc-saft/confinement/index.html' },
        ],
      },
    ],
  },
  {
    field: 'Characterisation', topics: [
      {
        title: 'N₂ Physisorption', href: 'demos/characterisation/physisorption/index.html', pages: [
          { title: 'Types and Loops at a Glance', href: 'demos/characterisation/physisorption/overview/index.html' },
          { title: 'From Pores to Isotherm', href: 'demos/characterisation/physisorption/isotherm/index.html' },
          { title: 'From Isotherm to Pores', href: 'demos/characterisation/physisorption/analysis/index.html' },
          { title: 'How the Numbers Are Made', href: 'demos/characterisation/physisorption/steps/index.html' },
        ],
      },
    ],
  },
  {
    field: 'Mathematics', topics: [
      {
        title: 'Generalized Complex Numbers', href: 'demos/mathematics/dual-numbers/index.html', pages: [
          { title: 'Three Number Systems', href: 'demos/mathematics/dual-numbers/systems/index.html' },
          { title: 'Arithmetic, Step by Step', href: 'demos/mathematics/dual-numbers/steps/index.html' },
          { title: '1st Derivative from One Evaluation', href: 'demos/mathematics/dual-numbers/derivative/index.html' },
          { title: '2nd Derivative with Hyper-Dual Numbers', href: 'demos/mathematics/dual-numbers/second/index.html' },
          { title: 'An Equation of State', href: 'demos/mathematics/dual-numbers/state/index.html' },
        ],
      },
      {
        title: 'Lineshapes', href: 'demos/mathematics/lineshapes/index.html', pages: [
          { title: 'At a Glance', href: 'demos/mathematics/lineshapes/overview/index.html' },
          { title: 'The Shapes', href: 'demos/mathematics/lineshapes/shapes/index.html' },
          { title: 'When Lines Overlap', href: 'demos/mathematics/lineshapes/overlap/index.html' },
          { title: 'In Practice', href: 'demos/mathematics/lineshapes/practice/index.html' },
        ],
      },
    ],
  },
];
