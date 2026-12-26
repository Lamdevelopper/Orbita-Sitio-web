/**
 * Física mínima para gestos: un resorte que parte del valor y la velocidad
 * actuales, así que se puede interrumpir y redirigir en cualquier momento.
 */
export type SpringState = { value: number; velocity: number };
/** `damping` 1 = sin rebote; `response` = segundos aproximados para llegar. */
export type SpringConfig = { damping: number; response: number };

export const SETTLE: SpringConfig = { damping: 1, response: 0.32 };
/** Solo cuando el gesto traía impulso: el rebote continúa el lanzamiento. */
export const FLICK: SpringConfig = { damping: 0.8, response: 0.35 };

const SUBSTEP = 1 / 240;
/** Tras una pestaña en segundo plano, un salto de tiempo enorme no debe disparar el resorte. */
const MAX_FRAME = 1 / 15;

export function stepSpring({ value, velocity }: SpringState, target: number, { damping, response }: SpringConfig, seconds: number): SpringState {
  const omega = (2 * Math.PI) / response;
  let remaining = Math.min(seconds, MAX_FRAME);
  while (remaining > 0) {
    const dt = Math.min(remaining, SUBSTEP);
    velocity += (-omega * omega * (value - target) - 2 * damping * omega * velocity) * dt;
    value += velocity * dt;
    remaining -= dt;
  }
  return { value, velocity };
}

export function isAtRest({ value, velocity }: SpringState, target: number) {
  return Math.abs(value - target) < 0.3 && Math.abs(velocity) < 6;
}

/** Distancia que recorrería un lanzamiento antes de frenar (px, con velocidad en px/s). */
export function projectMomentum(velocity: number, decelerationRate = 0.99) {
  return (velocity / 1000) * decelerationRate / (1 - decelerationRate);
}

/** Pasado el límite, cada pixel del dedo mueve menos el elemento. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/** Dentro del rango sigue al dedo 1:1; fuera, resiste. */
export function boundedDrag(value: number, min: number, max: number, dimension: number) {
  if (value < min) return min + rubberband(value - min, dimension);
  if (value > max) return max + rubberband(value - max, dimension);
  return value;
}

export type SortBox = { top: number; height: number };

/** Índice que ocuparía la caja `from` desplazada `offset` px: cede el lugar al cruzar el centro de cada vecina. */
export function sortIndex(boxes: readonly SortBox[], from: number, offset: number) {
  const top = boxes[from].top + offset;
  const bottom = top + boxes[from].height;
  let index = from;
  while (index < boxes.length - 1 && bottom > boxes[index + 1].top + boxes[index + 1].height / 2) index += 1;
  if (index === from) while (index > 0 && top < boxes[index - 1].top + boxes[index - 1].height / 2) index -= 1;
  return index;
}
