/** El tiempo de la simulación: usa lo que sobra en cada cuadro, sin que los cuadros se alarguen. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FRAME_BUDGET_MS, SimulationBudget} from '../src/app/simulation-budget.js';

const REFRESH_MS = 1000 / 60;

/**
 * Corre en un equipo inventado, con lo que dura un paso, lo demás de la app, lo del navegador y la placa.
 * @returns {{fps: number, speed: number, longest: number}} al final: `speed`, pasos sobre los que tocaban
 */
function run({step, rest, browser = 1, gpu = 0, seconds = 20, budget = new SimulationBudget()}) {
    let time = 0, frames = 0, given = 0, wanted = 0, longest = 0, interval = REFRESH_MS;
    while (time < 1000 * seconds) {
        const due = Math.min(18, Math.round(6 * interval / REFRESH_MS));
        let steps = 0, simulation = 0;
        while (steps < due) {
            steps++;
            simulation += step;
            if (simulation >= budget.ms) break;
        }
        const busy = simulation + rest;
        interval = REFRESH_MS * Math.ceil(Math.max(busy + browser, gpu) / REFRESH_MS);
        budget.add({interval, busy, simulation, steps});
        time += interval;
        // Ya con todo probado
        if (time > 1000 * seconds / 2) {
            frames++;
            given += steps;
            wanted += 6 * interval / REFRESH_MS;
            longest = Math.max(longest, interval);
        }
    }
    return {fps: 1000 * frames / (1000 * seconds / 2), speed: given / wanted, longest};
}

/** Ídem, con el tiempo de siempre. */
const fixed = (machine) => run({...machine, budget: {ms: FRAME_BUDGET_MS, add: () => null}});

test('con cuadros largos y lugar de sobra da más pasos, y los cuadros duran lo mismo', () => {
    // El trébol en un celular lento
    const phone = {step: 2.6, rest: 9.5, gpu: 24}, before = fixed(phone), after = run(phone);
    assert.ok(after.speed > 1.5 * before.speed, `de ${before.speed} a ${after.speed}`);
    assert.equal(after.longest, before.longest);
});

test('si otro paso no entra, queda como estaba', () => {
    const heavy = {step: 15.6, rest: 19.5, gpu: 33};
    assert.deepEqual(run(heavy), fixed(heavy));
});

test('si lo que sobraba era del navegador, vuelve atrás', () => {
    const budget = new SimulationBudget(), machine = {step: 2.6, rest: 9.5, browser: 12, gpu: 24};
    const {fps} = run({...machine, budget, seconds: 60}), {fps: before} = fixed({...machine, seconds: 60});
    assert.ok(fps > 0.9 * before, `${fps}, y antes ${before}`);
});

test('donde se llega a 60, o ya da todos los pasos, no cambia', () => {
    for (const machine of [{step: 1.25, rest: 4}, {step: 3, rest: 5}, {step: 0.3, rest: 10, gpu: 30}]) {
        const budget = new SimulationBudget();
        run({...machine, budget});
        assert.equal(budget.ms, FRAME_BUDGET_MS, JSON.stringify(machine));
    }
});

test('una pausa no cuenta, y con otro nudo empieza de nuevo', () => {
    const budget = new SimulationBudget(), slow = {interval: 34, busy: 20, simulation: 10, steps: 4};
    budget.add({...slow, interval: 5000});
    for (let k = 0; k < 40; k++) budget.add(slow);
    assert.ok(budget.ms > 12 && budget.ms < 24, `${budget.ms}`);
    budget.reset();
    assert.equal(budget.ms, FRAME_BUDGET_MS);
    for (let k = 0; k < 18; k++) budget.add(slow);
    assert.equal(budget.ms, FRAME_BUDGET_MS, 'los primeros cuadros tienen la carga');
});
