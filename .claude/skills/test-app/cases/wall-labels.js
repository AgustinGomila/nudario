/** Los textos de las paredes van escritos sobre ellas, contra la esquina libre, desde cualquier lado. */
export default async (p) => {
    const {app} = p, {camera, room} = app, output = {};
    p.load('borromean');
    p.frames(200);
    const labels = () => [...document.querySelectorAll('#wall-labels > span')];
    for (const [yaw, pitch] of [[0.75, 0.5], [2.6, 0.3], [4, -0.5]]) {
        Object.assign(camera, {yaw, pitch});
        p.frames(2);
        const stage = app.renderer.canvas.getBoundingClientRect();
        for (const [axis, label] of labels().entries()) {
            const box = label.getBoundingClientRect(), corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => {
                const point = [a, a, a].map((v, c) => (c === (axis + 1) % 3 ? b : v) * room.halfSize);
                point[axis] = -room.walls[axis].side * room.halfSize;
                const {x, y} = camera.project(point);
                return [stage.left + stage.width * (x + 1) / 2, stage.top + stage.height * (1 - y) / 2];
            }));
            const [xs, ys] = [0, 1].map((c) => corners.map((corner) => corner[c]));
            p.expect(box.width > 20 && box.left > Math.min(...xs) - 1 && box.right < Math.max(...xs) + 1
                && box.top > Math.min(...ys) - 1 && box.bottom < Math.max(...ys) + 1,
                `el de la pared ${axis} no se sale de ella, desde ${yaw}`);
        }
        output[yaw] = p.snapshot();
    }
    return output;
};
