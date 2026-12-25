// The projects, in the order they appear. The build turns this into the
// Projects page and the homepage's four; edit here to add or change one.
//
//   home: true        show it on the homepage as well
//   demo              what runs beside it (demos.js), on the Projects page
//   figure            a drawing made at build time instead (scripts/figures.mjs,
//                     which also has the homepage's covers)
//   was               ids it used to have, so old links still land

export const PROJECTS = [
  {
    id: 'hash-map', was: ['kairos'], home: true,
    name: 'A hash map without the resize pause', lang: 'C++20', repo: 'KAIROS',
    one: 'Growing the table is spread over many inserts, so the slowest one waits 215 µs instead of 742.',
    about: [
      'When a hash table fills up it normally rehashes everything at once, and whoever made that insert waits. KAIROS moves at most three entries per insert instead, and every entry keeps a stable address while it happens.',
      'In 16 matched runs of 100,000 string inserts, its slowest insert had a median of 215 µs, against 742 µs for libc++, 972 µs for Abseil and 1,400 µs for Boost. The cost is the ordinary case: its p99.9 was the highest of the four, at 1.94 µs. If you know the final size, calling reserve gets rid of most of the difference.'
    ],
    points: [
      'Tested against a reference map with random operations, and with allocation failures injected',
      'Address and undefined-behaviour sanitizer builds',
      'Header-only, with no dependencies beyond the standard library'
    ],
    demo: 'tail',
    links: [{ label: 'Read the research', href: 'research/kairos/' }], note: 'The code isn’t public yet. Release coming soon.'
  },
  {
    id: 'order-book', was: ['event-replay'], home: true,
    name: 'Limit order book and matching engine', lang: 'C++20', repo: 'lowlat',
    one: 'Matches buyers with sellers by best price, then by who came first. You can send it orders.',
    about: [
      'It handles one instrument, with add, cancel and modify. Each side is an ordered map from price to a queue of orders, with an index from order id straight to its place in the queue. A cancel never has to search the book.',
      'The panel follows the same matching rules in JavaScript. Each block is one resting order, and the leftmost at each price trades first.'
    ],
    points: [
      'Orders at the same price trade in the order they arrived',
      'Shrinking an order keeps its place in the queue; changing its price sends it to the back',
      'The same repository has a ring buffer, a vector and an LRU cache, each written from scratch'
    ],
    demo: 'book',
    links: [{ label: 'Source', href: 'https://github.com/YashIsACoder/lowlat/tree/main/MatchingEngine' }]
  },
  {
    id: 'karp', was: ['3821-viz', 'dmdp'], home: true,
    name: 'Pruning Karp’s algorithm', lang: 'C++, TypeScript', repo: 'dmdp',
    one: 'A test that lets Karp’s algorithm skip parts of a graph and still return the exact answer.',
    about: [
      'Karp’s algorithm finds the cycle with the best average weight, one strongly connected component at a time. Many components can’t beat what you already get by leaving them. Our test spots that from rows the algorithm has already filled in, and stops early.',
      'We proved it never changes an answer, then checked it: 136 graphs with every solver agreeing, and no wrong skips out of 3,037. On graphs built to be hard for Howard’s method it was up to 411 times faster. On real circuits Howard’s method still wins, and the write-up says why.'
    ],
    points: [
      'Research for COMP3821 with Khoi Nguyen Nguyen, Trung Hieu Nguyen and Ting Bai',
      'I wrote the C++ library, designed the test and proved its skip condition',
      'Exact fractions throughout, so solvers are compared for equality and not within a tolerance'
    ],
    demo: 'cycle',
    links: [{ label: 'Read the research', href: 'research/karp/' }, { label: 'Watch the solvers race', href: 'https://yashisacoder.github.io/3821-viz/compare.html' }]
  },
  {
    id: 'solar', was: ['ecm', 'solarroute', 'solar-ecm-cpp'], home: true,
    name: 'Solar race simulator', lang: 'C++20, Python', repo: 'ecm',
    one: 'How fast should a solar car drive? It tests pacing plans against thousands of weather draws.',
    about: [
      'Drive too fast and air drag empties the battery; too slow and you run out of daylight. The library models where the energy goes on each stretch of road, then compares pacing plans under the same simulated weather so that luck cancels out.',
      'It runs 100,000 weather draws for three pacing plans over a 28-leg route in 1.5 seconds on a laptop. It grew out of strategy work at Sunswift Racing. The routes are synthetic.'
    ],
    points: [
      'Four energy models, from a fixed cruising speed to gusting wind',
      'Paired experiments with confidence intervals on the difference between plans',
      'CMake package and Python bindings built from the same code'
    ],
    demo: 'ecm',
    links: [{ label: 'Replay Darwin to Adelaide', href: 'labs/ecm/index.html' }, { label: 'Source', href: 'https://github.com/YashIsACoder/ecm' }]
  },
  {
    id: 'bond-auctions', was: ['stage-bond'],
    name: 'Learning from bond auctions', lang: 'JavaScript',
    one: 'A Gaussian process works out how demand moves the price, one simulated tender at a time.',
    about: [
      'Bids fill from the lowest yield up until the offer runs out. Each result becomes one point on the right, and the band shows how unsure the model still is.',
      'I used the same kind of model on government bond auctions at the Commonwealth Bank. Everything here is simulated, and none of it is the bank’s data.'
    ],
    points: [], demo: 'bond', links: []
  },
  {
    id: 'options', was: ['payoff-lab'],
    name: 'Options payoff simulator', lang: 'TypeScript, React',
    one: 'Build a book of calls, puts and futures and watch its value and Greeks move.',
    about: [
      'I wanted to see why a butterfly’s value sharpens as expiry approaches, instead of memorising it. Change the volatility or the time left and the value, the payoff and each Greek move together.',
      'Built for MATH2991, Data and Algorithms in Trading, which UNSW teaches with Optiver.'
    ],
    points: [], figure: 'butterflySpread',
    caption: 'A 90, 100, 110 call butterfly from six months to expiry, at 20% volatility.',
    links: [{ label: 'Open the simulator', href: 'labs/payoff/index.html' }]
  },
  {
    id: 'mental-arithmetic', was: ['quantsprint'],
    name: 'Mental arithmetic trainer', lang: 'TypeScript', repo: 'mathblitz',
    one: 'Timed arithmetic drills that show which sums slow you down.',
    about: ['Trading firms test fast arithmetic, so I built the drill I practise with. It moves on the moment your answer is right and keeps the time for every question.'],
    points: [], demo: 'sprint',
    links: [{ label: 'Source', href: 'https://github.com/YashIsACoder/mathblitz' }]
  },
  {
    id: 'neural-network', was: ['cpp-mlp'],
    name: 'Neural network from scratch', lang: 'C++17, Eigen', repo: 'cpp-mlp',
    one: 'Dense layers, activations and backpropagation written by hand, with MNIST as the example.',
    about: ['I wanted to know what a framework does for you, so I wrote the layers and the gradients myself on top of Eigen matrices.'],
    points: [], links: [{ label: 'Source', href: 'https://github.com/YashIsACoder/cpp-mlp' }]
  },
  {
    id: 'random-walks', was: ['random-walk-sim'],
    name: 'Random walk simulator', lang: 'C++17, SFML', repo: 'random-walk-sim',
    one: 'Seeded walks in one, two or three dimensions, drawn as they run, with CSV export.',
    about: ['Every run can be reproduced from its seed and exported for analysis.'],
    points: [], links: [{ label: 'Source', href: 'https://github.com/YashIsACoder/random-walk-sim' }]
  }
];
