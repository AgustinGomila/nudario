# Nudario

<a href="README.md" hreflang="es"><img alt="Leer en español" height="20" src="docs/flags/es.svg"
title="Leer en español"></a>

Mathematical knots in 3D, in the browser: choose one, watch it relax and pull the rope with the mouse. The rope never
passes through itself, so it is always the same knot, and the Alexander polynomial checks it live.

**[Open Nudario in the browser](https://agustingomila.github.io/nudario/en/)**, nothing to install.

JavaScript with ES Modules and WebGL2. No dependencies, no build step.

## Usage

```bash
npm start          # http://localhost:8080 (another port: npm start 3000)
npm test           # tests, with the Node test runner (22 or later)
```

It needs a browser with WebGL2 from 2024 onwards: Chrome or Edge 123, Firefox 125, Safari 17.5.

| Action           | How                     |
|------------------|-------------------------|
| Pull the rope    | Drag it                 |
| Rotate the view  | Drag the background     |
| Rotate the knot  | <kbd>Alt</kbd> and drag |
| Zoom             | Wheel, or two fingers   |
| Pause or relax   | <kbd>Space</kbd>        |
| Restart the knot | <kbd>R</kbd>            |
| Recenter         | <kbd>C</kbd>            |

You can also pull the rope, rotate and draw using only the keyboard: the keys are listed under “Help”.

## On your phone

It can be installed from [the page](https://agustingomila.github.io/nudario/en/): it gets its own icon, opens full
screen and works offline.

- **Android**, with Chrome: “Help” → “Install”, or the browser menu → “Add to Home screen”.
- **iPhone and iPad**: Share → “Add to Home Screen”.

## What it includes

- Twelve knots and links, all built from our own curves: from the trefoil to the Borromean rings and a chain of four
  ropes, plus a tangled circle that looks like a knot but is not.
- Relaxation with three repulsions: *near*, which gives compact shapes; *far*, which helps untangle, and *even*,
  which keeps the ropes of a link at similar distances.
  Its strength and the inertia of the rope can be changed, and waves can be sent
  traveling along it.
- Three walls behind the knot, one per axis, with the flat diagram seen from each one and its number of crossings.
  The opacity of the walls can be changed, and the diagrams can be drawn in a single color.
- Changing crossings on the walls: one strand passes through the other, and the app says which knot is left.
- Opening crossings: both strands are cut and joined to each other, turning left or right.
- Pinning points: the rope stays fixed where you let go of it, to open up a knot bit by bit.
- Gravity: the knot falls to the floor and flattens, or hangs from the pinned points.
- Removing a rope from a link, to see whether the others come apart, as in the Borromean rings.
- A challenge: unknotting ten knots with the fewest changes.
- A live chart of how it settles: the average crossings and the total curvature, with their theoretical minimum.
- The rope as a ribbon, with as many half twists as one likes: with an odd number it is a Möbius band.
  A marble travels along it and leaves a trail, to show that it has a single side.
- The rope as a tube, as beads and sticks or as a ribbon, with adjustable opacity. A marble travels along it, and you
  can go with it and see the knot from there.
- How much the rope coils and how much the ribbon twists, live: what one loses, the other gains.
- The rope colored by how much it bends, and with arrows that show its orientation.
- Coloring of the diagrams with three colors, to see why the trefoil cannot be undone.
- Balanced numbers on the diagrams, which follow the knot as it moves. If a crossing is changed, an automaton looks for
  a new balance in plain sight.
- Crossing signs and linking number, with the sum seen from each wall.
- Reidemeister moves, marked on the walls as they happen.
- A translucent Seifert surface, with adjustable opacity and its genus: it follows the knot as it moves.
- Rotation in four dimensions, seen in projection, with its diagrams and its surface.
- Untying in four dimensions: there every knot comes undone without cutting the rope, and the color shows the height in
  the fourth.
- Rotation of the knot around the axis of your choice, or several at once, and tumbling to see every side of it. Both
  rotations have adjustable speed.
- The Alexander polynomial step by step: arcs, one equation per crossing, matrix and determinant, on the knot as it is.
- Arc presentation of the knot in view: the same knot on a grid, with horizontal and vertical stretches, and the
  vertical ones always on top.
- A catalog with the knots with up to ten crossings, prime and composite, the prime links with up to nine and the torus
  knots with up to sixty. They can be filtered and grouped by primality, alternation, three-colorability, chirality and
  other invariants. Each one opens in 3D.
- Drawing a knot by hand: the page says which one it is, shows it in 3D, and it can be shared through its address.
- Building Celtic knots on a regular or circular grid, replacing crossings with walls. It also says which knot they are,
  shows them in 3D, and they can be shared through their address.
- Exporting the knot as it looks, to STL for 3D printing or to OBJ for another program, with its measurements in
  millimeters.
- Short tours to get started, such as “Why can’t the trefoil be untied?”.
- Practical knots, with ends and friction: the reef knot, the granny, the thief knot, the grief knot, the sheet
  bend, the double fisherman’s, the Zeppelin bend, the butterfly bend, the Carrick bend, the clove hitch, the cow hitch,
  the constrictor,
  two turns around a post, the round turn and two half hitches, the noose, the bowline, the
  figure-eight loop, the overhand knot, the figure eight, the Prusik, the Klemheist and the taut-line hitch. Tie one
  step by step, load it, let go of the tail and see which ones hold
  and which
  ones slip. It is a model to understand and compare them, not to trust with a load.
- Decorative knots: the triquetra, Solomon’s knot, the endless knot, the valknut, the Stafford knot, the Savoy knot, the
  Bowen knot, the medallion on a Persian box from 1200, two Chinese knots, the Turk’s head, the monkey’s fist and the
  true lover’s knot, with their history.
  Release them and they settle, showing the knot beneath.
- *To Knot or Not to Knot*, a game against the computer or between two people on the same device: players take turns
  deciding which strand goes over at each crossing; one wants a knot, and the other wants it to come undone.
- A theory page, with diagrams to color by hand, Kauffman’s knot automata, a trefoil and its mirror image to rotate and
  compare, the Perko pair
  to see that they are the same knot, braids to make and close into a knot, a grid for Celtic knots, and tables
  calculated on the spot.
- Alexander polynomial and determinant, calculated from the current position of the rope.

In Spanish and English: the first time it follows the browser, and it can be changed in the top bar. Light and dark
theme: it follows the system, or is chosen in the same bar. The panel options are saved in the browser for next time.

## Structure

```
src/
  core/        Pure mathematics, no browser
    geometry/  Curves and distance between segments
    knots/     Knot, generators, catalog; hand drawings, Celtic knots and identification
    topology/  Crossings, diagrams, colorings, linking number, Alexander and Jones polynomials,
                 Reidemeister moves, Seifert surface, arc presentation
    dynamics/  Relaxation that preserves the knot, and untying in 4D
    rope/      Practical knots: open rope with tension, twist and friction
    games/     To Knot or Not to Knot: rules, winner and computer moves
  render/      Camera, tube, walls with diagrams, WebGL2, thumbnails, STL and OBJ files
  ui/          Topic bar, panel, windows, tours, theory, catalog, practical and decorative knots and game pages,
                 texts by language and theme
  app/         Session, pointer, page address and frame loop
en/            The five pages in English; the Spanish ones are in the root
icons/         The icons of the installed app
sw.js          The copy that opens it offline
tests/         Tests for each layer and for the architecture
tools/         Development server, the page's module list, JSDoc reader for the tests and diagnostic report
               reader
```

Besides `npm test`, there are tests that open the app in Chrome and compare it against another revision, with
screenshots: `node .claude/skills/test-app/run.mjs`. They are explained in
[their guide](.claude/skills/test-app/SKILL.md), in Spanish.

The code comments and the design document, [docs/architecture.md](docs/architecture.md), are also in Spanish.

## License

[MIT](LICENSE).
