/** Viajar mirando más o menos adelante de la canica, con cada forma y con el nudo girando. Con 0, siempre a ella. */
export default async (p) => {
    const {marbleCenter} = await import('/src/render/marble.js');
    const {app} = p, {ride, view, renderer} = app, output = {};
    p.$('topic-look-tab').click();
    p.load('figureEight');
    p.frames(200);
    p.change('marble', true);
    p.frames(1);
    p.expect(p.$('look-ahead').disabled, 'sin viaje no hay nada que centrar');
    p.change('ride', true);
    p.change('auto-rotate', true);
    p.frames(1);
    p.expect(!p.$('look-ahead').disabled && p.$('look-ahead').value === '5', 'de viaje, se puede elegir');
    /** A cuánto del centro está, en medias pantallas. */
    const offset = () => {
        const {x, y} = ride.project(marbleCenter(renderer._mesh, view.shape, app._reach, ride.component,
            app._marble.travelled));
        return Math.hypot(x, y);
    };
    p.change('look-ahead', 0);
    for (const shape of ['tube', 'beads', 'ribbon']) {
        p.choose('rope-shape', shape);
        p.frames(150);
        let farthest = 0;
        for (let k = 0; k < 100; k++) {
            p.frames(1);
            farthest = Math.max(farthest, offset());
        }
        p.expect(farthest < 0.001, `${shape}: no se mueve del centro, ${farthest}`);
        output[shape] = p.snapshot();
    }
    // El control de la distancia y la rueda mueven lo mismo
    p.change('ride-distance', 8);
    p.frames(1);
    p.expect(ride.distance === 8, 'el control aleja');
    ride.zoom(0.5);
    p.frames(1);
    p.expect(view.rideDistance === 4 && p.$('ride-distance').value === '4', 'la rueda también lo mueve');
    const places = [];
    for (const width of [1.8, 3]) {
        p.change('ribbon-width', width);
        p.frames(60);
        places.push(ride.behind);
        output[`width${width}`] = p.snapshot();
    }
    p.expect(Math.abs(places[0] - places[1]) < 1e-9, `ensanchar la cinta no la aleja: ${places}`);
    p.change('look-ahead', 5);
    p.frames(200);
    p.expect(offset() > 0.01, 'con 5 vuelve a mirar hacia adelante');
    p.change('look-ahead', 0);
    p.frames(150);
    return output;
};
