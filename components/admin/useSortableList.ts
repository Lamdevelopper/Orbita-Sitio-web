"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent } from "react";
import { boundedDrag, FLICK, isAtRest, projectMomentum, SETTLE, sortIndex, stepSpring, type SpringConfig, type SpringState } from "../../lib/spring";

type Item = { element: HTMLElement; top: number; spring: SpringState; target: number; config: SpringConfig };
type Drag = { id: number; pointerId: number; startY: number; startOffset: number; samples: Array<{ y: number; time: number }> };

const VELOCITY_WINDOW_MS = 80;
/** A partir de aquí (px/s) soltar se siente como lanzar. */
const FLICK_SPEED = 300;

/**
 * Lista vertical que se ordena arrastrando. La tarjeta sigue al puntero 1:1
 * desde donde se tomó, las vecinas le abren paso y al soltar conserva la
 * velocidad. Todo parte de la posición visible, también cuando el orden cambia
 * con botones o por el servidor, y se puede volver a tomar en pleno movimiento.
 */
export function useSortableList(ids: readonly number[], onMove: (id: number, index: number) => void) {
  const items = useRef(new Map<number, Item>());
  const order = useRef(ids);
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  const lastFrame = useRef(0);
  const populated = useRef(false);

  const paint = (item: Item) => {
    item.element.style.transform = item.spring.value ? `translate3d(0, ${item.spring.value.toFixed(2)}px, 0)` : "";
  };

  const run = useCallback(() => {
    if (frame.current) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastFrame.current = performance.now();
    const tick = (now: number) => {
      const seconds = (now - lastFrame.current) / 1000;
      lastFrame.current = now;
      let moving = false;
      for (const [id, item] of items.current) {
        if (drag.current?.id === id) continue;
        item.spring = reduced ? { value: item.target, velocity: 0 } : stepSpring(item.spring, item.target, item.config, seconds);
        if (isAtRest(item.spring, item.target)) item.spring = { value: item.target, velocity: 0 };
        else moving = true;
        paint(item);
      }
      frame.current = moving ? window.requestAnimationFrame(tick) : 0;
    };
    frame.current = window.requestAnimationFrame(tick);
  }, []);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  const boxes = () => order.current.map((id) => {
    const item = items.current.get(id)!;
    return { top: item.top, height: item.element.offsetHeight };
  });

  /** Aparta a las vecinas según el lugar que ocuparía la tarjeta tomada. */
  const makeRoom = (from: number, to: number) => {
    const list = boxes();
    const gap = list.length > 1 ? list[1].top - list[0].top - list[0].height : 0;
    const shift = list[from].height + gap;
    order.current.forEach((id, index) => {
      const item = items.current.get(id)!;
      if (index === from) return;
      item.config = SETTLE;
      item.target = index > from && index <= to ? -shift : index < from && index >= to ? shift : 0;
    });
    run();
  };

  // Tras cada cambio de orden, la tarjeta sigue donde se veía y de ahí viaja a su lugar.
  const signature = ids.join();
  useLayoutEffect(() => {
    order.current = ids;
    populated.current = ids.length > 0;
    for (const id of items.current.keys()) if (!ids.includes(id)) items.current.delete(id);
    let moved = false;
    for (const item of items.current.values()) {
      const top = item.element.offsetTop;
      if (top !== item.top) {
        item.spring = { ...item.spring, value: item.spring.value + item.top - top };
        item.top = top;
        moved = true;
      }
      item.target = 0;
      paint(item);
    }
    if (moved) run();
    // `ids` es un arreglo nuevo en cada render; su contenido es la firma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, run]);

  const register = useCallback((id: number) => (element: HTMLElement | null) => {
    // React suelta y vuelve a dar la referencia en cada render: borrar aquí perdería
    // la posición y la velocidad en pleno movimiento. Se limpia al salir de la lista.
    if (!element) return;
    const known = items.current.get(id);
    if (known) known.element = element;
    else {
      // Solo la recién agregada se funde; la primera carga aparece completa. Es
      // opacidad pura: la posición ya la mueve el resorte.
      if (populated.current) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      items.current.set(id, { element, top: element.offsetTop, spring: { value: 0, velocity: 0 }, target: 0, config: SETTLE });
    }
  }, []);

  const release = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    const item = items.current.get(current.id);
    const from = order.current.indexOf(current.id);
    if (!item || from < 0) return;
    delete item.element.dataset.dragging;

    const recent = current.samples.filter(({ time }) => event.timeStamp - time <= VELOCITY_WINDOW_MS);
    const first = recent[0];
    const last = recent.at(-1);
    const velocity = !cancelled && first && last && last.time > first.time ? (last.y - first.y) / (last.time - first.time) * 1000 : 0;
    // Se elige el lugar hacia donde iba el gesto, no donde se levantó el dedo.
    const to = cancelled ? from : sortIndex(boxes(), from, item.spring.value + projectMomentum(velocity));
    item.spring = { ...item.spring, velocity };
    item.config = Math.abs(velocity) > FLICK_SPEED ? FLICK : SETTLE;
    item.target = 0;
    makeRoom(from, to);
    // El cambio de orden dispara el useLayoutEffect de arriba, que mantiene la continuidad.
    if (to !== from) onMove(current.id, to);
  };

  const handleProps = (id: number) => ({
    onPointerDown(event: PointerEvent<HTMLElement>) {
      const item = items.current.get(id);
      if (event.button !== 0 || drag.current || !item) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      for (const other of items.current.values()) other.top = other.element.offsetTop;
      item.element.dataset.dragging = "true";
      drag.current = {
        id, pointerId: event.pointerId, startY: event.pageY, startOffset: item.spring.value,
        samples: [{ y: event.pageY, time: event.timeStamp }],
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const current = drag.current;
      const item = items.current.get(id);
      const from = order.current.indexOf(id);
      if (!current || current.id !== id || current.pointerId !== event.pointerId || !item || from < 0) return;
      const list = boxes();
      const end = list[list.length - 1];
      const offset = boundedDrag(
        current.startOffset + event.pageY - current.startY,
        list[0].top - item.top,
        end.top + end.height - list[from].height - item.top,
        list[from].height,
      );
      item.spring = { value: offset, velocity: 0 };
      paint(item);
      current.samples.push({ y: event.pageY, time: event.timeStamp });
      if (current.samples.length > 12) current.samples.shift();
      makeRoom(from, sortIndex(list, from, offset));
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => release(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event, true),
  });

  return { register, handleProps };
}
