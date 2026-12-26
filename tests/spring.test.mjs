import assert from "node:assert/strict";
import test from "node:test";
import { boundedDrag, FLICK, isAtRest, projectMomentum, SETTLE, sortIndex, stepSpring } from "../lib/spring.ts";

function simulate(state, target, config, seconds = 2) {
  const path = [state];
  for (let time = 0; time < seconds; time += 1 / 60) path.push(state = stepSpring(state, target, config, 1 / 60));
  return path;
}

test("sin impulso el resorte llega sin pasarse", () => {
  const path = simulate({ value: 100, velocity: 0 }, 0, SETTLE);
  assert.ok(isAtRest(path.at(-1), 0));
  assert.ok(path.every(({ value }) => value >= -0.1));
});

test("un lanzamiento conserva la dirección del dedo y termina en reposo", () => {
  const path = simulate({ value: 0, velocity: 900 }, 0, FLICK);
  assert.ok(path[1].value > 0);
  assert.ok(isAtRest(path.at(-1), 0));
});

test("cambiar el destino en pleno movimiento no produce saltos", () => {
  const middle = simulate({ value: 0, velocity: 0 }, 200, SETTLE, 0.1).at(-1);
  const next = stepSpring(middle, 0, SETTLE, 1 / 60);
  assert.ok(middle.velocity > 0);
  assert.ok(Math.abs(next.value - middle.value) < 40);
});

test("una pestaña pausada no dispara el resorte", () => {
  const next = stepSpring({ value: 100, velocity: 0 }, 0, SETTLE, 60);
  assert.ok(next.value > 0 && next.value < 100);
});

test("el arrastre sigue 1:1 dentro del rango y resiste fuera", () => {
  assert.equal(boundedDrag(40, 0, 100, 80), 40);
  const beyond = boundedDrag(200, 0, 100, 80);
  assert.ok(beyond > 100 && beyond < 200);
  assert.ok(boundedDrag(-100, 0, 100, 80) > -100);
});

test("la tarjeta toma el lugar al cruzar el centro de sus vecinas, aunque midan distinto", () => {
  const boxes = [{ top: 0, height: 80 }, { top: 88, height: 120 }, { top: 216, height: 80 }];
  assert.equal(sortIndex(boxes, 0, 0), 0);
  assert.equal(sortIndex(boxes, 0, 60), 0);
  assert.equal(sortIndex(boxes, 0, 75), 1);
  assert.equal(sortIndex(boxes, 0, 900), 2);
  assert.equal(sortIndex(boxes, 2, -900), 0);
  assert.ok(projectMomentum(1000) > 90 && projectMomentum(-1000) < -90);
});
