/** strings-en.js — Los textos que arma el código, en inglés. Qué recibe cada uno está explicado en strings-es.js. */

import {subscript} from '../core/knots/digits.js';
import {COLORS} from '../core/topology/coloring.js';
import {MINUS, plural, PRINTABLE_GAP, signed} from './string-parts.js';

/** @param {number} count — de coloreos, contando los de un solo color */
const coloringsText = (count) => (count > COLORS ? `Yes, in ${count - COLORS} ways` : 'No');

/** @param {number} n — con un decimal */
const tenths = (n) => n.toLocaleString('en', {minimumFractionDigits: 1, maximumFractionDigits: 1});
/** Con el signo menos de verdad, que se distingue del guion. @param {number} n @param {number} least — decimales */
const amount = (n, least) => n.toLocaleString('en', {
    minimumFractionDigits: least, maximumFractionDigits: 2, signDisplay: 'negative',
}).replace('-', MINUS);
/** @param {number} n */
const millimeters = (n) => `${n.toLocaleString('en', {maximumFractionDigits: 1})} mm`;

const NO_PROOF = 'Most likely that is the one, but this is not a proof.';

export const ENGLISH = Object.freeze({
    startError: 'Could not start: a browser with WebGL2 is required.',
    knots: Object.freeze({
        trefoil: {name: 'Trefoil', note: 'The simplest knot: it cannot be undone without cutting the rope.'},
        figureEight: {name: 'Figure eight', note: 'The only one with four crossings. It equals its mirror image.'},
        cinquefoil: {name: 'Cinquefoil', note: 'Winds five times around a torus, as the trefoil does three times.'},
        threeTwist: {name: 'Three-twist', note: 'A loop with three twists, closed by a clasp.'},
        stevedore: {name: 'Stevedore', note: 'The stopper knot used by stevedores, with its ends joined.'},
        sixThree: {name: 'Six three', note: 'Six crossings, and it also equals its mirror image.'},
        torus34: {name: 'Torus (3, 4)', note: 'Three turns one way around the torus and four the other way.'},
        hopf: {name: 'Hopf link', note: 'Two linked rings: the simplest link.'},
        whitehead: {name: 'Whitehead link', note: 'Its linking number is zero, yet the rings do not come apart.'},
        borromean: {name: 'Borromean rings', note: 'All three are held together, although no two are linked.'},
        brunnianChain: {
            name: 'Brunnian chain', note: 'Like a rubber band bracelet: remove any one and they all come apart.',
        },
        tangledCircle: {
            name: 'Tangled circle',
            note: 'It looks like a knot, but it is not. With far repulsion it comes undone by itself.',
        },
        'sum-3-1-3-1': {name: 'Granny knot', note: 'Two identical trefoils, tied one after the other.'},
        'sum-3-1-3-1e': {name: 'Square knot', note: 'A trefoil and its mirror image, tied in the same rope.'},
    }),
    phases: Object.freeze({
        relaxing: 'Relaxing', settled: 'Settled', paused: 'Paused', held: 'Held at a move',
        searching: 'Looking for a new balance',
        four: 'Rotating in 4D, not relaxing', untangling: 'Untying in 4D', untangled: 'Untied in 4D',
        changing: 'Changing a crossing', loosening: 'Coming apart',
    }),
    keys: Object.freeze({
        choose: 'Arrows: rotate the view · With Alt: rotate the knot · With Shift: move along the rope · Enter: grab '
            + 'it',
        pull: 'Arrows: pull the rope · Enter: let go',
        four: 'Arrows: rotate the view · With Alt: rotate the knot · In 4D the rope cannot be pulled',
        ride: 'Arrows: look around · + and −: closer to or farther from the marble · Esc: end the trip',
    }),
    steps: (n) => `${n.toLocaleString('en')} steps`,
    wall: ({axis, crossings, uncolored, signSum, linked, modulus, broken, gaveUp}) => [
        axis,
        plural(crossings, 'crossing', 'crossings'),
        ...(signSum === null ? [] : [`${linked ? 'sum between ropes' : 'sum'} ${signed(signSum)}`]),
        ...(uncolored ? ['not colorable'] : []),
        ...(modulus === null ? [] : [modulus === 1 ? 'only with a single number'
            : Number.isFinite(modulus) ? `N = ${modulus}` : 'N too large']),
        ...(broken ? [`off at ${broken}`] : []),
        ...(gaveUp ? ['did not get there alone'] : []),
    ].join(' · '),
    move: (type, change) => (change === 0 ? `R${type}` : `R${type} ${signed(change)}`),
    surface: ({pieces, genus}, minimum) => {
        if (pieces > 1) return `Now: ${pieces} separate pieces, with total genus ${genus}.`;
        if (genus === minimum) return `Now: genus ${genus}, the lowest possible.`;
        return `Now: genus ${genus}.${minimum === null ? '' : ` None can have less than ${minimum}.`}`;
    },
    arcs: Object.freeze({
        count: (arcs) => (arcs ? plural(arcs.rows.length, 'arc', 'arcs') : '—'),
        label: (count) => `Presentation with ${count} arcs: a grid with ${count} rows and ${count} columns`,
    }),
    linking: (numbers) => (numbers.length ? numbers.map(signed).join(', ') : '—'),
    colorings: coloringsText,
    alexander: Object.freeze({
        arcs: (arcs, crossings) => (crossings === 0
            ? 'Seen this way there are no crossings: the diagram is a single arc.'
            : `Seen this way it has ${plural(crossings, 'crossing', 'crossings')}. The strand underneath is cut at `
            + `each one, leaving ${plural(arcs, 'arc', 'arcs')}: each arc goes from one cut to the next.`),
        unknowns: 'Each arc is given an unknown: x₁, x₂… Each crossing will give an equation relating the three arcs '
            + 'that meet there.',
        manyCrossings: Object.freeze({
            from: 10,
            text: 'That is a lot of crossings. Let the knot relax and open this window again: there will be fewer.',
        }),
        equation: Object.freeze({
            over: {join: ' ', factor: '(1 − t) '}, right: {join: ' + ', factor: 't '},
            left: {join: ' − ', factor: ''}, end: ' = 0',
        }),
        emptyCell: '·',
        noCrossings: 'With no crossings there are no equations.',
        unknown: (arc) => `x${subscript(arc)}`,
        rule: 'Stand on the arc that passes over, facing the way its arrow points. That arc gets 1 − t, the one on the '
            + 'right gets t, and the one on the left, −1.',
        repeated: 'Here the same arc appears twice: in the matrix, its terms are added together.',
        matrix: 'With one row per crossing and one column per arc, the equations form a matrix.',
        struck: 'Each row adds up to zero, so the determinant of the whole matrix is always 0 and says nothing. That '
            + 'is why one row and one column are struck out. Any will do: here, the last ones.',
        determinant: (size) => `The determinant of what is left, ${size} × ${size}:`,
        emptyDeterminant: 'After striking out a row and a column nothing is left. The determinant of an empty matrix '
            + 'is 1:',
        factor: 'Choosing another row, another column or another side to look from can only change its sign or '
            + 'multiply it by a power of t. Leaving that aside, what remains is the Alexander polynomial:',
        zero: 'The Alexander polynomial is 0. This happens, for example, when the ropes can be separated.',
        views: 'The same calculation from the three axes. The crossings and the determinant change; the polynomial '
            + 'does not.',
        viewColumns: Object.freeze(['From', 'Crossings', 'Determinant', 'Polynomial']),
        colors: (value) => `At t = −1 the polynomial is ${value}, ignoring the sign: that is the “Determinant” in `
            + 'Data. And each equation now says that twice the arc on top is the sum of the other two, which is the '
            + 'three-color rule. That is why a knot can be colored exactly when that number is a multiple of 3: '
            + `this one ${value % COLORS ? 'is not' : 'is'}.`,
        limits: 'If two knots have different polynomials, they are different. The converse fails: there are different '
            + 'knots with the same polynomial.',
    }),
    layers: Object.freeze({
        marble: 'Marble', ride: 'Traveling', orientation: 'Orientation', 'auto-rotate': 'Rotating', wave: 'Waves',
        'color-arcs': 'Three colors', 'balanced-numbers': 'Numbers', signs: 'Signs',
        pinning: 'Pin points', gravity: 'Gravity',
        'change-crossings': 'Change crossings',
        moves: 'Reidemeister', seifert: 'Surface', four: 'Rotate in 4D', untangle: 'Untie in 4D',
    }),
    shape: Object.freeze({
        names: Object.freeze({
            crossings: 'Average crossings', turns: 'Total curvature', writhe: 'Writhe', twist: 'Twist',
        }),
        amounts: Object.freeze({
            crossings: tenths, turns: (n) => `${tenths(n)} turns`,
            writhe: (n) => amount(n, 2), twist: (n) => amount(n, 2),
        }),
        sum: (sum, several) => `${several ? 'Over all the ropes, they' : 'They'} add up to ${amount(sum, 0)}. `
            + 'Moving does not change that.',
        floors: Object.freeze({
            crossings: (floor) => (!floor ? '' : `Never less than ${floor}.`),
            turns: (floor, knotted) => (knotted ? `Always more than ${floor}.` : `Never less than ${floor}.`),
        }),
        atStep: (step) => `Step ${step.toLocaleString('en')}`,
        note: (first, floor) => `Started at ${first}. ${floor}`,
    }),
    drawing: Object.freeze({
        name: 'Your drawing',
        empty: 'Draw the rope in a single stroke: it closes itself when you let go. Each new stroke is another rope.',
        rejected: (most) => `That stroke could not be added: it makes more than ${most} crossings, or touches another `
            + 'strand without crossing it. Try again.',
        tooShort: 'Too short for a rope. Try a bigger one.',
        marking: (count, closable) => `${plural(count, 'point marked', 'points marked')}. `
            + (closable ? 'Enter again in the same place closes the rope.' : 'Not enough to close it yet.'),
        tooClose: 'Some strands are too close together to build it in 3D. Try a more open drawing.',
        flip: (name) => `Crossing ${name}: change which strand passes over`,
    }),
    braid: Object.freeze({name: 'Your closed braid'}),
    celtic: Object.freeze({
        name: 'Your Celtic knot',
        axes: Object.freeze({
            panel: [(n) => plural(n, 'column', 'columns'), (n) => plural(n, 'row', 'rows')],
            wheel: [(n) => plural(n, 'sector', 'sectors'), (n) => plural(n, 'ring', 'rings')],
        }),
        spot: (number, mark) => `Spot ${number}: ${['crossing', 'upright wall', 'flat wall'][mark]}`,
        summary: (ropes, crossings) => `${plural(ropes, 'rope', 'ropes')}, ${
            plural(crossings, 'crossing', 'crossings')}.`,
        tooClose: 'Some strands are too close together to build it in 3D. Try other walls.',
    }),
    identity: Object.freeze({
        unlinked: 'Its polynomials are those of loose ropes: they can probably be separated.',
        unknownLink: 'It is a link that is not in the catalog.',
        unknownKnot: (crossings) => `It is not any knot with up to ${crossings} crossings: it needs more.`,
        circle: 'It is not knotted: it is a circle.',
        likelyCircle: 'It looks like an unknotted circle.',
        names: (names) => names.join(' + ') + (names.length > 1 ? ', tied one after the other' : ''),
        or: ', or ',
        oneOf: (names) => `It has the same polynomials as ${names}: that alone does not tell which one it is.`,
        certain: (names) => `This is it: ${names}.`,
        likelyKnot: (names) => `It has the same polynomials as ${names}. ${NO_PROOF}`,
        likelyLink: (names) => `It has the same Jones polynomial and linking number as ${names}. ${NO_PROOF}`,
        manyPieces: (count) => `It is ${count} separate pieces.`,
        pieces: (texts) => `There are ${texts.length} loose pieces. ${texts.map((text, k) => `${k + 1}: ${text}`)
            .join(' ')}`,
    }),
    waveRope: (number) => `Waves along rope ${number}`,
    removal: Object.freeze({
        button: (number) => `Remove rope ${number}`,
        refused: 'What would be left is too tangled to tell what it is. If it is still settling, wait.',
    }),
    changed: Object.freeze({
        button: Object.freeze({
            pass: (wall) => `Change this crossing, on wall ${'xyz'[wall]}`,
            left: (wall) => `Join the strands of this crossing, turning left, on wall ${'xyz'[wall]}`,
            right: (wall) => `Join the strands of this crossing, turning right, on wall ${'xyz'[wall]}`,
        }),
        refused: 'There is no room here for the rope to pass. Try another crossing, or wait until it settles.',
        notJoined: 'There is no room here to join the strands. Try another crossing, or wait until it settles.',
        circle: 'Circle',
        other: (components) => (components > 1 ? 'Another link' : 'Another knot'),
        loose: 'Loose ropes',
        circles: (total) => `${total} separate circles are left.`,
        note: (from, {count, joined, removed}) => [
            `It was “${from}”`, count && `with ${plural(count, 'crossing changed', 'crossings changed')}`,
            joined && `with the strands joined at ${plural(joined, 'crossing', 'crossings')}`,
            removed && `without ${plural(removed, 'rope', 'ropes')}`,
        ].filter(Boolean).join(', ') + '.',
    }),
    /** @param {number} halfTurns @param {boolean} crossed @param {boolean} link */
    ribbon: (halfTurns, crossed, link) => {
        const count = Math.abs(halfTurns), odd = count % 2 === 1;
        const turns = count === 0 ? 'No half twists' : count === 1 ? 'One half twist' : `${count} half twists`;
        const side = count === 0 ? '' : halfTurns > 0 ? ' to the right' : ' to the left';
        const each = crossed ? 'each plane has ' : link ? 'each ribbon has ' : '';
        return `${turns}${side}: ${each}${odd
            ? 'a single side and a single edge. It is a Möbius band.'
            : 'two sides and two edges.'}`;
    },
    /** @param {number} lap @param {number} laps @param {boolean} crossed */
    marbleHints: Object.freeze({
        tube: 'It goes inside. To see it from outside, lower the opacity.',
        beads: 'It goes from bead to bead, covering them.',
        ribbon: 'It rolls without ever crossing the edge. If the ribbon has a single side, after one lap it goes past '
            + 'the other side of its own trail.',
    }),
    marble: (lap, laps, crossed) => {
        if (laps === 1) return 'Marble: after one lap it is back as it started.';
        if (lap === 0) return `Marble: first lap, ${crossed ? 'along one corner' : 'on one side'}.`;
        return `Marble: second lap, ${crossed ? 'along the opposite corner' : 'on the other side'}.`;
    },
    diagnostics: Object.freeze({
        about: 'Nudario report, for analyzing a glitch in the drawing or in the relaxation. Each row in “rows” is a '
            + 'frame, with the data listed in “fields”, in that order. Distances are in edges: an edge at rest is 1. '
            + 'To replay the glitch with the project’s code: node tools/diagnose.mjs report.json',
        fields: Object.freeze({
            time: 'Milliseconds since the page was opened', step: 'Step', longest: 'Longest edge',
            longestAt: 'Vertex of the longest edge', shortest: 'Shortest edge', sharp: 'Spikes',
            sharpest: 'Tightest bend, in radians', sharpestAt: 'Vertex of the tightest bend',
            clearance: 'Closest strands', movement: 'Movement per step', rest: 'Resting distance',
            shapeStrength: 'Repulsion strength', pullStrength: 'Hand strength',
            vertex: 'Vertex in hand', x: 'Where the hand pulls to, in x', y: 'Same, in y', z: 'Same, in z',
            touchedAt: 'Step at which the hand’s last action took effect',
            frames: 'Frames of 1/60 s since the previous one', simulationMs: 'Milliseconds spent simulating',
            wallsMs: 'Same, building the walls',
            drawingMs: 'Same, preparing the drawing', restMs: 'Same, everything else',
        }),
        events: Object.freeze({
            knot: 'Another knot', grab: 'Rope grabbed', release: 'Rope released', setup: 'An option changed',
            stretched: 'An edge stretched', spikes: 'Spikes appeared', squeezed: 'It got stuck, squeezed',
            shaking: 'It shakes by itself', broken: 'The knot changed', invalid: 'Invalid positions',
        }),
        /** @param {string} text @param {number} step @param {number|null} vertex */
        event: (text, step, vertex) => `Step ${step}: ${text}${vertex === null ? '' : ` (vertex ${vertex})`}`,
        idle: 'Nothing is measured in 4D.',
        copied: 'Summary copied.',
        notCopied: 'Could not copy it. Download the report.',
        file: 'nudario-diagnostics',
    }),
    benchmark: Object.freeze({
        title: 'Nudario performance test',
        about: 'Each scene runs the same on any device. fps: frames per second. interval: milliseconds between frames. '
            + 'parts: milliseconds per frame spent simulating (simulation), building the walls (walls), preparing the '
            + 'drawing (drawing) and on everything else (rest); gpu is the wait for the graphics card, measured in '
            + 'separate frames. busy: the sum, without gpu. stepMs: milliseconds per relaxation step. speed: steps '
            + 'taken over steps due, 1 is normal speed. gpuQuarter: gpu with a quarter of the pixels. limit: '
            + 'what makes it less smooth. budget: milliseconds per frame for simulating, 9 is normal. pace: '
            + 'why the knot is not at its speed. refresh: frames per second of the screen. '
            + 'threaded: it was simulated on another thread. clockMs: clock precision.',
        length: (seconds) => `It takes about ${seconds} seconds.`,
        scenes: Object.freeze({
            idle: 'Idle screen', simple: 'Trefoil with waves', tube: 'Torus T(7,10), tube without walls',
            walls: 'Torus T(7,10), tube with walls', ribbon: 'Torus T(7,10), ribbon with walls',
            simpleThread: 'Trefoil with waves, on another thread',
            tubeThread: 'Torus T(7,10), tube without walls, on another thread',
            wallsThread: 'Torus T(7,10), tube with walls, on another thread',
            ribbonThread: 'Torus T(7,10), ribbon with walls, on another thread',
        }),
        limits: Object.freeze({
            none: 'smooth', other: 'slowed by something outside the app', simulation: 'slowed by the simulation',
            walls: 'slowed by the walls', drawing: 'slowed by preparing the drawing',
            gpu: 'slowed by the graphics card', rest: 'slowed by the data and the rest of the page',
        }),
        paces: Object.freeze({
            none: '', simulation: ', because no more steps fit', frames: ', because there are few frames',
        }),
        result: ({
                     fps,
                     speed,
                     limit,
                     pace
                 }) => `${Math.round(fps)} frames per second: ${ENGLISH.benchmark.limits[limit]}. `
            + `The knot goes at ${Math.round(100 * speed)}% of its speed${ENGLISH.benchmark.paces[pace]}.`,
        parts: ({
                    parts: {simulation, walls, drawing, rest, gpu},
                    gpuQuarter,
                    stepMs
                }) => `ms per frame: simulating ${simulation}, `
            + `walls ${walls}, drawing ${drawing}, rest ${rest}, graphics card ${gpu} (with a quarter of `
            + `the pixels, ${gpuQuarter}); ${stepMs} per step`,
        device: ({model, platform, userAgent, cores, memory, gpu, screen, pixelRatio, canvas}) => [
            model, platform ?? userAgent, cores && `${cores} threads`,
            memory && `${memory} GB of memory${memory < 8 ? '' : ' or more'}`, gpu,
            `${screen.join(' × ')} screen at ${pixelRatio}`, `${canvas.join(' × ')} canvas`,
        ].filter(Boolean).join(' · '),
        refresh: (refresh) => `Screen: ${Math.round(refresh)} frames per second`,
        interrupted: 'It was interrupted: the page has to stay in view until the end.',
        copied: 'Report copied.',
        notCopied: 'Could not copy it. Download the report.',
        file: 'nudario-performance',
    }),
    export: Object.freeze({
        sizes: ({size, thickness, gap, width = 0}) => [
            `The longest side measures ${size} mm, and the ${width === 0 ? 'rope is '
                : `ribbon is ${millimeters(width)} wide and `}${millimeters(thickness)} thick.`,
            gap === Infinity ? '' : gap < 0 ? 'Some strands overlap: they will be printed fused together.'
                : gap < PRINTABLE_GAP ? 'Some strands almost touch: they may be printed fused together.'
                    : `There are at least ${millimeters(gap)} between strands.`,
            gap < PRINTABLE_GAP
                ? `To separate them, reduce the ${width === 0 ? 'thickness' : 'width'} or use near repulsion.` : '',
        ].filter(Boolean).join(' '),
    }),
    tours: Object.freeze({
        trefoil: {
            title: 'Why can’t the trefoil be untied?',
            steps: [
                'Pull the rope as much as you like: it changes shape, but does not come loose. Are we just not patient '
                + 'enough? Trying is not enough: we need a proof.',
                'Each wall shows its diagram. However you move the rope, it can only change in three ways: R1, R2 and '
                + 'R3. Pull it and you will see where they happen.',
                'Now, three colors: at each crossing, the three arcs are all the same or all different. The trefoil '
                + 'can be painted using all three, and none of those moves changes that.',
                'This is a tangled circle. A circle with no crossings has a single color, and however much you tangle '
                + 'it that stays true: it cannot be colored. The trefoil can. So it can never become a circle.',
            ],
        },
        circle: {
            title: 'Is it a knot, or does it just look like one?',
            steps: [
                'It has many crossings and looks well knotted. You cannot tell by eye. There is a clue in the data: '
                + 'its Alexander polynomial is 1, the same as a circle’s.',
                'With far repulsion, every part of the rope moves away from the others. In a few seconds it opens up '
                + 'by itself: it was a tangled circle.',
                'This is the figure eight. Its polynomial is not 1, and that is enough to know it cannot be undone. '
                + 'The converse fails: there are real knots that also give 1.',
            ],
        },
        rings: {
            title: 'What holds the rings together?',
            steps: [
                'Two linked rings. The signs of the crossings between them add up to the same on all three walls, and '
                + 'not to zero: that is why they cannot be separated.',
                'In the Whitehead link the sum is zero, and yet the rings do not come apart either. A zero proves '
                + 'nothing: we have to look at another invariant.',
                'In the Borromean rings, no two are linked. Take any one away and the other two are free: try it with '
                + 'the colors in “Remove a rope”. The three together cannot be separated.',
            ],
        },
        four: {
            title: 'And with one more dimension?',
            steps: [
                'In three dimensions the trefoil cannot be undone without cutting it: two stretches of rope would have '
                + 'to pass through each other.',
                'This is the same trefoil rotating in four dimensions. It seems to pass through itself, but what you '
                + 'see is its projection: in 4D it never touches.',
                'With that extra room, two stretches avoid each other by passing at different heights in the fourth '
                + 'dimension, shown by the color. That way every knot can be untied.',
            ],
        },
        loose: {
            title: 'What does it take to set it free?',
            steps: [
                'Moving the rope does not untie the trefoil. What if one strand could pass through another? Tap one of '
                + 'the three crossings on wall z.',
                'For the cinquefoil, one change is not enough. Tap a crossing on wall z, see which knot is left, and '
                + 'go on. How many does it take to reach the circle?',
                'In a link you can also take away a rope. In this chain any of them will do: try a color in “Remove a '
                + 'rope”, and they all come apart.',
            ],
        },
        shake: {
            title: 'Can you untie it by shaking it?',
            steps: [
                'This tangle looks like a knot. Two waves run along the rope and shake it: wait a few seconds, and '
                + 'watch it loosen.',
                'Now far repulsion also pushes the parts of the rope away from each other. Within seconds it opens up: '
                + 'it was a circle, with nothing tied.',
                'The trefoil, with the same waves. It moves just as much, but it never comes loose however long '
                + 'you wait: without cutting the rope there is no way.',
                'With the shortest period the rope vibrates, and now and then the knot tightens into a short stretch. '
                + 'Turn off “Waves”: it slowly loosens, but it is still tied.',
            ],
        },
    }),
    tourStep: (step, total) => `${step} of ${total}`,
    tourNext: 'Next',
    tourEnd: 'Finish',
    unknotting: Object.freeze({
        count: (count) => plural(count, 'change', 'changes'),
        level: (symbol, solved) => (solved ? `${symbol} ✓` : symbol),
        levelLabel: (name, solved) => (solved ? `${name}, solved` : name),
        progress: Object.freeze({
            start: () => 'Tap a crossing: the strand on top goes underneath. What is the smallest number of changes '
                + 'that leaves a circle?',
            knotted: () => 'It is still knotted. Not every crossing helps: some tangle it further.',
            joined: () => 'You joined two strands, which cuts the rope: that does not count here. “Try again” '
                + 'starts over.',
            minimum: (count) => `It is a circle! It took ${plural(count, 'change', 'changes')}, and it cannot be done `
                + 'with fewer.',
            more: (count) => `It is a circle! It took ${plural(count, 'change', 'changes')}, but it can be done with `
                + 'fewer.',
        }),
    }),
    turnOff: (name) => `Turn off: ${name}`,
    overlay: Object.freeze({
        encyclopedia: 'Catalog of knots and links', 'practical-knots': 'Practical knots',
        'decorative-knots': 'Decorative knots',
        game: 'To Knot or Not to Knot, a game', theory: 'The theory behind knots',
    }),
    game: Object.freeze({
        error: 'The game could not be shown in this browser.',
        crossings: (count) => `${count} crossings`,
        role: Object.freeze({knot: 'The knotter', unknot: 'The unknotter'}),
        turn: Object.freeze({knot: 'The knotter plays', unknot: 'The unknotter plays'}),
        yourTurn: 'Your turn',
        thinking: 'The computer is playing…',
        goal: Object.freeze({
            knot: 'Make sure there is a knot at the end. Choose a crossing.',
            unknot: 'Make sure it can be untied at the end. Choose a crossing.',
        }),
        chosen: 'This is how it would look. Tap the crossing again to flip it.',
        over: Object.freeze({won: 'You won!', lost: 'The computer won'}),
        wins: Object.freeze({knot: 'The knotter won', unknot: 'The unknotter won'}),
        settled: Object.freeze({
            knot: 'It is knotted: the crossings that are left cannot change that.',
            unknot: 'It can be untied: the crossings that are left cannot change that.',
        }),
        favorite: Object.freeze({
            knot: 'If nobody makes a mistake, the knotter wins.',
            unknot: 'If nobody makes a mistake, the unknotter wins.',
        }),
        crossing: (number, level, isChosen) => `Crossing ${number}, ${['undecided',
            'the first pass goes over', 'the first pass goes under'][level]}${isChosen ? ', chosen' : ''}`,
    }),
    decorative: Object.freeze({
        error: 'The knot could not be shown: a browser with WebGL2 is needed.',
        knots: Object.freeze({
            triquetra: {
                name: 'Triquetra',
                origin: 'Three interlaced arcs. It is common in the art of the British Isles from about the 7th '
                    + 'century, in manuscripts and on stone crosses.',
                inside: 'It is the trefoil, the simplest of all knots. The three points were just a way of '
                    + 'drawing it.',
            },
            solomon: {
                name: 'Solomon’s knot',
                origin: 'Two linked ovals. It appears in many Roman mosaics, and also in Yoruba and Islamic art.',
                inside: 'It is not a knot but a link: two ropes that hook each other twice. Each one, on its '
                    + 'own, is a circle.',
            },
            endless: {
                name: 'Endless knot',
                origin: 'One of the eight auspicious symbols of Tibetan Buddhism. It is also a sign in Hinduism '
                    + 'and Jainism.',
                inside: 'This is its simplest version, and it is a knot with seven crossings, 7₄. More woven '
                    + 'ones have more crossings.',
            },
            valknut: {
                name: 'Valknut',
                origin: 'Three interlaced triangles, on Viking and Anglo-Saxon stones and objects. The name is '
                    + 'modern: nobody knows what they called it.',
                inside: 'These are the Borromean rings: no two are linked, yet the three do not come apart.',
            },
            stafford: {
                name: 'Stafford knot',
                origin: 'The emblem of Staffordshire, in England. The Stafford family has used it since at '
                    + 'least the 15th century, on the seal of Joan de Stafford.',
                inside: 'It is the overhand knot, the one anybody ties without thinking. With its ends joined '
                    + 'it becomes the trefoil.',
            },
            savoy: {
                name: 'Savoy knot',
                origin: 'The badge of the house of Savoy, which reigned in Italy. Its motto says that it '
                    + 'tightens but does not constrain.',
                inside: 'It is the figure-eight knot, the same one used as a stopper. With its ends joined it '
                    + 'has four crossings.',
            },
            bowen: {
                name: 'Bowen knot',
                origin: 'A square with a loop at each corner, from Welsh heraldry. It is named after James '
                    + 'Bowen, who died in 1629.',
                inside: 'It is no knot at all: the four loops come undone and a circle is left. Its crossings '
                    + 'were pure ornament.',
            },
            isfahan: {
                name: 'Isfahan medallion',
                origin: 'It is on the lid of a box with a combination lock, in silver and copper. It was made in 1200 '
                    + 'or 1201 by Muhammad ibn Hamid al-Asturlabi al-Isfahani, a maker of astrolabes, perhaps in '
                    + 'Isfahan, Iran. It is kept in the David Collection, in Copenhagen.',
                inside: 'It is a link of five ropes and 84 crossings, and it cannot be drawn with fewer. Four are '
                    + 'circles; the fifth, six trefoils in a row.',
            },
            cloverleaf: {
                name: 'Cloverleaf knot',
                origin: 'One of the basic knots of the Chinese art of knotting. It is also made in Japan '
                    + 'and Korea. Its Chinese name is that of a plant, the wood sorrel.',
                inside: 'It has nothing to do with the trefoil knot. With its ends joined it is a knot with '
                    + 'more than ten crossings, which is not in the tables.',
            },
            'pan-chang': {
                name: 'Pan Chang',
                origin: 'The endless knot, tied in rope: a cycle with no beginning and no end. It appears '
                    + 'in a painting of a Chinese emperor of the Southern Song dynasty.',
                inside: 'It is still a knot, and a very tangled one: it loosens, but does not come undone. '
                    + 'It has too many crossings to look it up in the tables.',
            },
            'turks-head': {
                name: 'Turk’s head',
                origin: 'A weave made by sailors, around a pole or flat, as a mat. On a ship’s wheel it marked '
                    + 'the spoke that points up when going straight.',
                inside: 'It is a braid closed into a circle. No crossing is wasted, so it does not get simpler: '
                    + 'it only settles.',
            },
            'monkeys-fist': {
                name: 'Monkey’s fist',
                origin: 'It goes at the end of a light rope, to give it weight so that it can be thrown '
                    + 'from ship to dock. It is also an ornament, on cufflinks.',
                inside: 'It is three coils of three turns, all of the same rope. With its ends joined it '
                    + 'does not come undone, and they stay hooked together.',
            },
            'true-lovers': {
                name: 'True lover’s knot',
                origin: 'Two overhand knots that embrace. Several knots share this name. Sailors wore it in '
                    + 'wedding rings, made of gold wire.',
                inside: 'With its ends joined it is 8₁₉, a knot with eight crossings. Although it is made '
                    + 'of two overhand knots, they can no longer be told apart.',
            },
        }),
        states: Object.freeze({
            drawn: 'In its traditional shape', closing: 'The ends are joining', loosening: 'Settling by itself',
            settled: 'Settled',
        }),
        drawn: Object.freeze({
            closed: 'When you release it, the rope loosens and finds its place, without passing through itself. '
                + 'That shows which knot lies beneath.',
            ends: 'It has two ends. When you release it they join first, so that the knot cannot escape, and '
                + 'then it settles.',
        }),
        release: 'Release',
        restore: 'Set it up again',
        weave: ({leads, bights, ropes, crossings}) => `${leads} × ${bights}: ${crossings} crossings and ${plural(ropes,
            'rope', 'ropes')}. ${ropes === 1 ? 'One is enough because the two numbers have no common divisor.'
            : `There are ${ropes} because it is the greatest common divisor of the two numbers.`}`,
    }),
    practical: Object.freeze({
        error: 'The knot could not be shown: a browser with WebGL2 is needed.',
        knots: Object.freeze({
            reef: {
                name: 'Reef knot',
                note: 'Two half knots, the second tied the other way round. It is meant to bind something with '
                    + 'both ends of one rope. To join two ropes there are safer knots, such as the sheet bend.',
                steps: Object.freeze([
                    'The two ropes, facing each other. They are tied together with both working ends at once.',
                    'The first half knot: each working end makes a turn around the other rope.',
                    'The working ends come back and make the second half knot, the other way round.',
                    'Each end comes out next to the standing part of its own rope. That is how to recognize a'
                    + ' reef knot.',
                ]),
            },
            granny: {
                name: 'Granny knot',
                note: 'A reef knot gone wrong: both half knots go the same way. They look very much alike. '
                    + 'Compare how well each one holds.',
                steps: Object.freeze([
                    'The two ropes, facing each other, as in the reef knot.',
                    'The first half knot: the same as in the reef knot.',
                    'The second half knot goes the same way as the first. That is the only difference.',
                    'It looks like a reef knot, but the turns do not oppose each other.',
                ]),
            },
            thief: {
                name: 'Thief knot',
                note: 'It looks like a reef knot, but the two tails come out diagonally, not on the same '
                    + 'side. It needs more friction than the reef knot to hold.',
                steps: Object.freeze([
                    'The two ropes, facing each other.',
                    'One of them bends back: that curve is called a bight.',
                    'The other one goes into the bight, and around both of its legs.',
                    'It passes through the bight again. Its end comes out diagonally from the other one: in'
                    + ' the reef knot, both come out on the same side.',
                ]),
            },
            grief: {
                name: 'Grief knot',
                note: 'It combines both flaws: the half knots of the granny and the diagonal tails of the thief '
                    + 'knot. When pulled, the two ropes turn like cogs, and it comes undone. The name joins “granny” '
                    + 'and “thief”.',
                steps: Object.freeze([
                    'The two ropes, facing each other.',
                    'One of them bends back: that curve is called a bight.',
                    'The other one goes into the bight, and around both of its legs.',
                    'It passes through the bight again, but the other way round than in the thief knot. The tails '
                    + 'come out diagonally.',
                ]),
            },
            sheet: {
                name: 'Sheet bend',
                note: 'It joins two ropes, even of different thickness. It is made like the bowline, but '
                    + 'with two ropes. Slack, with no load, it tends to work loose.',
                steps: Object.freeze([
                    'The two ropes, facing each other.',
                    'The first one bends back: that curve is called a bight.',
                    'The second one goes into the bight.',
                    'It goes around both legs of the bight.',
                    'It crosses its own standing part, and is pressed against the bight.',
                ]),
            },
            fisherman: {
                name: 'Double fisherman’s knot',
                note: 'It joins two ropes: each one is tied around the other. Under load, the two knots '
                    + 'come together. It is one of those that hold with the least friction, and afterwards '
                    + 'it is very hard to untie.',
                steps: Object.freeze([
                    'The two ropes, side by side, coming from opposite ends.',
                    'The first one makes two turns around the other and around itself.',
                    'It goes back through its own turns, and comes out.',
                    'The second one does the same on the other side. Under load, the two knots come together.',
                ]),
            },
            zeppelin: {
                name: 'Zeppelin bend',
                note: 'It joins two ropes with two interlinked overhand knots. It holds with very little '
                    + 'friction, and in reality it is easy to untie even after a heavy load.',
                steps: Object.freeze([
                    'The two ropes, facing each other.',
                    'The first one makes a loop, like a 6: the working end crosses over its standing part.',
                    'The second one makes another loop underneath, like a 9: the working end crosses under its '
                    + 'standing part.',
                    'The first end goes down, around the edges of both loops, and up through the hole they share.',
                    'The second one does the opposite: up, around the edges, and down through the hole.',
                ]),
            },
            butterfly: {
                name: 'Butterfly bend',
                note: 'It joins two ropes, and it is the climbers’ butterfly loop, cut open. It resembles the '
                    + 'Zeppelin bend, because it is also made of two interlinked overhand knots, but it needs more '
                    + 'friction.',
                steps: Object.freeze([
                    'The two ropes, facing each other.',
                    'They twist around each other one full turn, which leaves two crossings with an eye between '
                    + 'them.',
                    'Both working ends bend back and come down the front, on either side of the eye.',
                    'They go behind the standing parts and come out through the eye, toward the front.',
                ]),
            },
            carrick: {
                name: 'Carrick bend',
                note: 'It joins thick ropes, which are hard to bend. At its eight crossings, each rope goes over '
                    + 'once and under the next time. Under load it changes shape, and slips a good deal before it '
                    + 'tightens.',
                steps: Object.freeze([
                    'The two ropes, facing each other.',
                    'The first one makes a loop: the working end crosses over its standing part.',
                    'The second one crosses over the loop, goes under the standing part of the first, and over '
                    + 'its tail.',
                    'It comes back through the loop: under one edge, over itself, and under the other. The tails '
                    + 'are on a diagonal.',
                ]),
            },
            clove: {
                name: 'Clove hitch',
                note: 'Two turns around the post that cross on top. The diagonal presses both parts of the '
                    + 'rope.',
                steps: Object.freeze([
                    'The working end reaches the post.',
                    'One turn around the post.',
                    'The working end crosses over the first turn.',
                    'Another turn, the same way, higher up.',
                    'The working end goes under its own crossing, and comes out next to the beginning.',
                ]),
            },
            cow: {
                name: 'Cow hitch',
                note: 'A clove hitch with its second turn the other way round. It is made for pulling on both '
                    + 'ends at once. Here only one is loaded, and it needs more friction than the clove hitch.',
                steps: Object.freeze([
                    'The working end reaches the post.',
                    'One turn around the post.',
                    'The working end goes up the front, over the rope: this stretch is the bridge.',
                    'Another turn, but the opposite way.',
                    'The working end comes out under the bridge, next to the beginning.',
                ]),
            },
            constrictor: {
                name: 'Constrictor knot',
                note: 'A clove hitch whose two ends also twist around each other under the diagonal. It is '
                    + 'meant to bind something: it is tightened by pulling both ends, and afterwards it is '
                    + 'very hard to untie.',
                steps: Object.freeze([
                    'The working end reaches the post.',
                    'One turn around the post.',
                    'The working end crosses over the first turn. Up to here, it is the same as the clove hitch.',
                    'Another turn, the same way, higher up.',
                    'The working end goes under the diagonal, and there it twists around the beginning of '
                    + 'the rope. Pulling both tightens it.',
                ]),
            },
            turns: {
                name: 'Two turns around the post',
                note: 'Not a knot: the rope just goes around the post. Compare it with the clove hitch, which '
                    + 'also makes two turns.',
                steps: Object.freeze([
                    'The working end reaches the post.',
                    'One turn.',
                    'Another turn, next to the first.',
                    'The end comes out. Nothing presses on it: someone has to hold it.',
                ]),
            },
            'half-hitches': {
                name: 'Round turn and two half hitches',
                note: 'The rope goes around the post one and a half times, and is tied to itself with two half '
                    + 'hitches. The turns around the post take most of the load, and little of it reaches the '
                    + 'hitches.',
                steps: Object.freeze([
                    'The working end reaches the post.',
                    'It goes around one and a half times: that is the round turn.',
                    'It comes back toward the standing part of the rope.',
                    'It goes around the standing part and crosses over itself: that is the first half hitch.',
                    'Another turn the same way, farther from the post, and out under its own crossing: the second '
                    + 'half hitch.',
                ]),
            },
            noose: {
                name: 'Noose',
                note: 'The working end is tied with an overhand knot around the rope itself, which passes '
                    + 'inside. When the tail is let go, the loop runs until it closes on the post.',
                steps: Object.freeze([
                    'The working end reaches the post.',
                    'It goes around the post and back toward the standing part.',
                    'It runs next to the standing part, and starts to go around both.',
                    'It finishes the turn around both.',
                    'It goes through that turn. The standing part is still free to run.',
                ]),
            },
            overhand: {
                name: 'Overhand knot',
                note: 'The most basic one, and a stopper that keeps the rope from slipping out of a hole. It '
                    + 'tightens when both ends are pulled.',
                steps: Object.freeze([
                    'A rope, with nothing on it.',
                    'The working end crosses over the rope, which leaves a loop.',
                    'It goes around the back, and shows up through the loop.',
                    'It leaves the loop over the top. Pulling on both ends tightens it.',
                ]),
            },
            bowline: {
                name: 'Bowline',
                note: 'A loop that does not slip. The standing part makes a turn, and the working end goes in through '
                    + 'it, passes behind the standing part and goes back out the way it came.',
                steps: Object.freeze([
                    'The standing part comes from the load.',
                    'Before reaching the post, it makes a small loop that crosses over itself.',
                    'The working end goes around the post.',
                    'It enters the small loop from below.',
                    'It goes behind the standing part.',
                    'It goes back down through the same small loop. The end stays inside the big one.',
                ]),
            },
            'eight-loop': {
                name: 'Figure-eight loop',
                note: 'A loop that does not slip: the working end follows the same figure eight twice. It is the '
                    + 'knot that ties the rope to a climbing harness. After a heavy load it is hard to untie.',
                steps: Object.freeze([
                    'The rope, with nothing on it.',
                    'A loose figure eight is made, with a long working end.',
                    'The working end goes around the post.',
                    'It goes back into the figure eight where it came out, next to the first strand.',
                    'It follows that strand all the way, and comes out next to the standing part.',
                ]),
            },
            eight: {
                name: 'Figure-eight knot',
                note: 'A stopper with half a turn more than the overhand knot, and bigger.',
                steps: Object.freeze([
                    'A rope, with nothing on it.',
                    'The working end crosses over the rope, which leaves a loop.',
                    'It keeps going, around the outside of the loop.',
                    'It enters the loop from above.',
                    'It leaves under the loop, and crosses over its own turn.',
                ]),
            },
            prusik: {
                name: 'Prusik',
                note: 'A cord wrapped around a thicker rope. Loaded, it grips; unloaded, the hand slides it. Here the '
                    + 'thick rope is rigid, with a crossbar at each end.',
                steps: Object.freeze([
                    'The working end of the cord reaches the thick rope.',
                    'Two wraps going up.',
                    'It comes down over the wraps: this stretch is the bridge.',
                    'Two more wraps, from the bottom toward the middle.',
                    'The end comes out under the bridge, next to the other one. If the cord is a ring, it is '
                    + 'passed through itself.',
                ]),
            },
            klemheist: {
                name: 'Klemheist',
                note: 'Also called the French Machard knot. It does the same as the Prusik: loaded, it grips the '
                    + 'thick rope; unloaded, the hand slides it. But all its wraps go the same way, and the load '
                    + 'hangs from the bight at the top.',
                steps: Object.freeze([
                    'The working end of the cord reaches the thick rope.',
                    'One and a half wraps going up.',
                    'It bends back: that bight goes around the other part of the cord.',
                    'It goes down next to the first strand, along the same path.',
                    'It goes up on the outside and through the bight, next to the other one. If the cord is a '
                    + 'ring, both strands are made at once.',
                ]),
            },
            'taut-line': {
                name: 'Taut-line hitch',
                note: 'The one for the guy lines of a tent. It is tied to its own rope: loaded, it grips; '
                    + 'unloaded, the hand slides it, to tighten the line or to loosen it.',
                steps: Object.freeze([
                    'The working end reaches the post.',
                    'It goes around and back toward the standing part of the rope.',
                    'Two turns around the standing part, moving toward the post.',
                    'It crosses over both turns, to the other side.',
                    'One more turn, outside the loop, and out under its own crossing.',
                ]),
            },
        }),
        tying: Object.freeze({
            step: (number, count) => `Step ${number} of ${count}`, next: 'Next', load: 'Load it',
        }),
        outcomes: Object.freeze({
            rest: 'No load', slips: 'Slipping…', held: 'Still', holds: 'It holds', loose: 'It came undone',
            tied: 'Still tied', opens: 'Opening', slides: 'It slides', blocked: 'It hit the crossbar',
            stopped: 'The crossbar stops it',
        }),
        details: Object.freeze({
            rest: 'Raise the load to pull on the rope.',
            slips: 'Friction is not enough to stop the rope.',
            holds: 'Nobody holds the tail: friction is enough.',
            loose: 'There was not enough friction. Try more, or another knot.',
            tight: 'Let go of the ends to see if it stays tied.',
            tied: 'Nobody pulls, and friction keeps it from opening.',
            opens: 'Without enough friction, the rope straightens and the knot loosens.',
        }),
        pulling: (times) => (times > 1 ? `The load is ${times.toLocaleString('en', {maximumFractionDigits: 1})} times `
            + 'the pull of the hand on the tail. Let go of it.' : 'The hand on the tail pulls as hard as the load.'),
        tail: Object.freeze({release: 'Let go of the tail', hold: 'Hold the tail'}),
        tails: Object.freeze({release: 'Let go of the tails', hold: 'Hold the tails'}),
        stopper: Object.freeze({release: 'Let go of the ends', hold: 'Pull the ends'}),
        grip: Object.freeze({
            release: 'Remove the load and push', hold: 'Load it again',
            details: Object.freeze({
                rest: 'Raise the load to pull on the cord.',
                pushed: 'The hand pushes the knot along the thick rope.',
                slips: 'Friction is not enough to stop the cord.',
                holds: 'The load tightens the wraps. Remove it to see if the knot can be moved.',
                slides: 'Without a load, the wraps loosen and the hand moves it. Load it again.',
                blocked: 'The hand pushes, but the wraps cannot get past the crossbar. Load it again.',
            }),
            stopped: (share) => (share >= 1 ? 'It slid to the bottom, and the crossbar carries the whole load.'
                : `It slid to the bottom: the crossbar carries about ${Math.round(100 * share)}% of the load, and `
                + 'friction, the rest.'),
        }),
        tensioner: Object.freeze({
            rest: 'Raise the load to pull on the rope.',
            held: 'The hand snugs the knot by pulling the tail, while the load rises.',
            pushed: 'The hand pushes the knot along the standing part.',
            slips: 'There is not enough friction: the knot slides along the standing part.',
            holds: 'The load presses the turns against the standing part. Remove it to see if the knot can be moved.',
            slides: 'Without a load, the hand slides it and the loop changes size. Load it again.',
        }),
    }),
    theory: Object.freeze({
        error: 'The diagrams and tables could not be calculated. The text is complete.',
        view: (crossings) => plural(crossings, 'crossing', 'crossings'),
        linkingColumns: Object.freeze(['Link', 'Crossings between ropes', 'Linking number']),
        jonesColumns: Object.freeze(['Knot', 'Jones polynomial', 'That of its mirror image']),
        chirality: Object.freeze({
            name: (sum) => `${sum > 0 ? 'Right-handed trefoil: three +' : 'Left-handed trefoil: three −'} crossings`,
            turn: 'Rotate',
            turnOne: (name) => `Rotate. ${name}`,
            stages: Object.freeze({
                rest: 'Each one is the image of the other in a mirror placed between them.',
                turning: 'Rotating…',
                half: 'Half a turn: now both outlines are the same, but at each crossing the other strand is on top.',
                done: 'It is back in place, and at no point was it the same as the one next to it.',
            }),
        }),
        perko: Object.freeze({
            play: 'Move',
            pause: 'Pause',
            name: (symbol) => `${symbol} in Rolfsen’s table`,
            state: ({crossings, sum, counts, last}) => [
                `${plural(crossings, 'crossing', 'crossings')}, and their signs add up to ${sum}.`,
                counts.some(Boolean) ? `Moves: ${counts[0]} of R1, ${counts[1]} of R2 and ${counts[2]} of R3.`
                    : 'No moves yet.',
                last ? 'Done: both are the same knot.' : '',
            ].filter(Boolean).join(' '),
        }),
        alternation: (symbol, repeats) => (repeats === 0 ? `${symbol}: it always alternates`
            : `${symbol}: ${plural(repeats, 'time', 'times')} it goes over two crossings in a row`),
        arcs: (symbol, count, pairs) => `${symbol}, with ${count}: ${pairs}`,
        braid: (symbol, word, strands) => `${symbol}, with ${strands} strands: ${word}`,
        braidBench: Object.freeze({
            strands: (count) => `${count} strands`,
            add: (letter) => `Add ${letter}`,
            flip: (number, letter) => `Crossing ${number}, ${letter}: flip it`,
            empty: (strands) => `With no crossings, closing it leaves ${strands} separate circles.`,
        }),
        capstanColumn: 'Around the post',
        capstanRow: (turns) => (turns < 1 ? 'Half a turn' : plural(turns, 'turn', 'turns')),
        times: (value) => value.toLocaleString('en', {maximumFractionDigits: value < 10 ? 1 : 0}),
        celtic: Object.freeze({
            plain: Object.freeze({
                panel: (columns, rows, ropes, summary) => `No walls, gcd(${columns}, ${rows}) = ${ropes}: ${summary}`,
                wheel: (sectors, rings, ropes, summary) => `No walls, gcd(${sectors}, 2 · ${rings}) = ${ropes}: ${
                    summary}`,
            }),
            walls: (count, before, summary) => `With ${plural(count, 'wall', 'walls')}: ${
                summary} Without walls it was ${plural(before, 'rope', 'ropes')}.`,
        }),
        automaton: Object.freeze({
            run: 'Run',
            pause: 'Pause',
            t: (t) => `t = ${String(t).replace('-', MINUS)}`,
            modulus: (n) => `N = ${n}`,
            arc: (number, value) => `Arc ${number}, value ${value}`,
            state: ({steps, crossing, broken, singleValue, period}) => {
                const repaired = crossing === null ? '' : `Step ${steps}: ${crossing} was corrected. `;
                if (broken === 0) {
                    return `${repaired}Balanced, ${singleValue ? 'with the same number on every arc'
                        : 'and with more than one number'}.`;
                }
                const left = `${plural(broken, 'crossing fails', 'crossings fail')}.`;
                return repaired + (period === null ? left
                    : `It is a cycle: every ${period} steps it returns to the same state, and it never balances.`);
            },
        }),
        catalogColumns: Object.freeze(
            ['Knot', 'Symbol', 'Polynomial', 'Determinant', 'Three-colorable', 'Minimum genus']),
        arc: (number, color) => `Arc ${number}, ${color === null ? 'unpainted' : `color ${color + 1}`}`,
        coloring: ({missing, wrong, single, solvable}) => {
            const left = `${plural(missing, 'arc', 'arcs')} left to paint.`;
            if (wrong) {
                const where = wrong === 1 ? 'the marked crossing' : `the ${wrong} marked crossings`;
                const rest = missing ? left : solvable ? 'Try another combination.'
                    : 'In this knot it cannot be done with more than one color.';
                return `The rule fails at ${where}: there are exactly two colors. ${rest}`;
            }
            if (missing) return left;
            return single ? 'The rule holds, but with a single color it always does. Try using more.'
                : 'The rule holds, and with more than one color! So this knot cannot be undone.';
        },
    }),
    unnamed: ({symbol, components, crossings, torus}) => ({
        name: torus ? `Torus ${components > 1 ? 'link' : 'knot'} ${symbol}`
            : `${components > 1 ? 'Link' : 'Knot'} ${symbol}`,
        note: crossings === 0 && components > 1 ? `From the catalog: ${components} separate circles, with no crossings.`
            : `From the catalog: at least ${plural(crossings, 'crossing', 'crossings')}.`,
    }),
    encyclopedia: Object.freeze({
        error: 'The catalog could not be built: a newer browser is required.',
        shortName: ({id, known, crossings, components, same}) => (ENGLISH.knots[known ?? id]?.name
            ?? (crossings === 0 ? (components > 1 ? 'Separate circles' : 'Circle') : same ? `= ${same}` : '')),
        title: (entry) => [entry.symbol, ENGLISH.encyclopedia.shortName(entry)].filter(Boolean)
            .join(entry.same ? ' ' : ' · '),
        measuring: 'Calculating…',
        shown: (shown, all) => (shown === all ? `All ${all} are shown.` : shown === 0
            ? 'None matches all the filters.' : `Showing ${shown} of ${all}.`),
        count: (items) => {
            const links = items.filter(({entry}) => entry.components > 1).length, knots = items.length - links;
            return [knots && plural(knots, 'knot', 'knots'), links && plural(links, 'link', 'links')]
                .filter(Boolean).join(' and ');
        },
        any: 'All',
        filters: Object.freeze({
            crossings: 'Crossings', components: 'Ropes', alternating: 'Alternation', tricolor: 'Three colors',
            mirror: 'Chirality', prime: 'Prime knots', bridges: 'Bridges',
        }),
        choices: Object.freeze({
            crossings: String, components: String, bridges: String,
            alternating: (value) => (value === 0 ? 'Alternating' : 'Non-alternating'),
            tricolor: (value) => (value === 0 ? 'Three-colorable' : 'Not three-colorable'),
            mirror: (value) => (value === 0 ? 'Same as mirror image' : 'Chiral'),
            prime: (value) => ['Prime', 'Composite', 'Neither'][value],
        }),
        explanations: Object.freeze({
            crossings: 'The smallest number of crossings it can be drawn with. This is the classic classification: the '
                + 'large number in the symbol.',
            components: 'How many closed ropes it has. With just one it is a knot; with more, a link.',
            determinant: 'The absolute value of the Alexander polynomial at t = −1. For a knot it is always odd; for '
                + 'a link, even.',
            genus: 'The number of holes in the simplest surface that has the rope as its edge. For a link it depends '
                + 'on the direction of each rope: here, the one it comes with, and it is the bound given by the '
                + 'Alexander polynomial.',
            bridges: 'Seen from the side, the rope goes up and down: this is the smallest number of maxima that can be '
                + 'achieved.',
            colorings: 'In how many ways its arcs can be painted with more than one color, following the three-color '
                + 'rule.',
            alternating: 'Whether it has a diagram where each rope always goes over one time and under the next. '
                + 'Those that do not first appear at six crossings among links, and at eight among knots.',
            mirror: 'Whether it can be turned into its mirror image by moving the rope, regardless of the direction in '
                + 'which it is traversed.',
            prime: 'A knot is prime if it cannot be obtained by tying two others one after the other. If it can, it '
                + 'is composite: the symbol says of which primes, and an asterisk, that the mirror image is used. The '
                + 'circle is neither, like 1 among numbers. Nor are several separate circles.',
        }),
        groups: Object.freeze({
            crossings: (n) => plural(n, 'crossing', 'crossings'),
            components: (n) => plural(n, 'rope', 'ropes'),
            determinant: (n) => `Determinant ${n}`,
            genus: (n) => `Genus ${n}`,
            bridges: (n) => plural(n, 'bridge', 'bridges'),
            colorings: (n) => (n > COLORS ? `Colorable in ${n - COLORS} ways` : 'Not colorable'),
            alternating: (value) => (value === 0 ? 'Alternating' : 'Non-alternating'),
            mirror: (value) => (value === 0 ? 'Same as their mirror image' : 'Different from their mirror image'),
            prime: (value) => ['Prime', 'Composite', 'Neither prime nor composite'][value],
        }),
        details: ({entry, invariants, alexander, jones}) => [
            ['Crossings', String(entry.crossings)],
            ...(entry.components > 1 ? [
                ['Ropes', String(entry.components)],
                ['Linking number', invariants.linking.map(signed).join(', ')],
            ] : []),
            ...(entry.same ? [['In the tables', entry.same]] : []),
            ...(entry.notation ? [['Conway notation', entry.notation.replaceAll('-', MINUS)]] : []),
            ['Alexander polynomial', alexander],
            ['Jones polynomial', jones],
            ['Determinant', String(invariants.determinant)],
            ['Genus', String(invariants.genus)],
            ['Bridges', String(entry.bridges)],
            ...(entry.primes ? [['Prime', entry.primes === 1 ? 'Yes' : `No: it is the sum of ${entry.primes}`]] : []),
            ['Three-colorable', coloringsText(invariants.colorings)],
            ['Alternating', invariants.alternating ? 'Yes' : 'No'],
            ['Same as its mirror image', invariants.mirrored ? 'Yes' : 'No'],
        ],
    }),
    halfPowers: ', with s = √t',
    pause: 'Pause',
    relax: 'Relax',
    /** Al pasar por encima del botón: lo que hace, y su tecla. */
    relaxHint: (action) => `${action} (Space)`,
    intact: 'Yes',
    broken: 'No: the rope passed through itself',
    untangled: 'No: it was untied in 4D',
});
