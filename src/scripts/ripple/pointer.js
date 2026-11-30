// pointer.js
// Mouse, touch and pen input for both ripple views via Pointer Events.
// A press makes a full-strength splash; dragging keeps painting lighter
// splashes, but only when the pointer reaches a new grid cell so a held,
// still finger doesn't keep pumping energy into one spot.

const DRAG_STRENGTH = 0.35; // fraction of splash strength used while dragging

/**
 * @param {HTMLElement} el element receiving input (needs touch-action: none)
 * @param {(e: PointerEvent) => {x: number, y: number} | null} toGrid
 *   maps an event to a grid cell, or null when it misses the water
 * @param {(gx: number, gy: number, strengthScale: number) => void} onSplash
 * @returns {() => void} detach
 */
export function attachPointer(el, toGrid, onSplash) {
  let activeId = null;
  let lastX = -1;
  let lastY = -1;

  const down = (e) => {
    if (activeId !== null) return; // one finger at a time
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const cell = toGrid(e);
    if (!cell) return;
    activeId = e.pointerId;
    lastX = cell.x;
    lastY = cell.y;
    onSplash(cell.x, cell.y, 1);
    e.preventDefault();
    try {
      // keep receiving moves if the finger slides off the canvas edge
      el.setPointerCapture(e.pointerId);
    } catch {
      // pointer already gone (or synthetic); dragging still works without it
    }
  };

  const move = (e) => {
    if (e.pointerId !== activeId) return;
    const cell = toGrid(e);
    if (!cell || (cell.x === lastX && cell.y === lastY)) return;
    lastX = cell.x;
    lastY = cell.y;
    onSplash(cell.x, cell.y, DRAG_STRENGTH);
  };

  const up = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null;
  };

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  return () => {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
  };
}
