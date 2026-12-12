// Keyboard and mouse, translated into plain intentions for main.js.
// Held keys are state; clicks, chalk and toggles arrive as callbacks.

const KEY_DIRECTIONS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export class Input {
  constructor(canvas, view, handlers) {
    this.canvas = canvas;
    this.view = view;
    this.handlers = handlers;
    this.held = new Set();
    this.mouse = { x: view.width * 0.62, y: view.height * 0.42, inside: true };
    this.sprinting = false;

    window.addEventListener("keydown", (event) => {
      if (KEY_DIRECTIONS[event.code] || event.code === "Space") event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") this.sprinting = true;
      handlers.onKey(event.code);
    });
    window.addEventListener("keyup", (event) => {
      this.held.delete(event.code);
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") this.sprinting = false;
    });
    window.addEventListener("blur", () => {
      this.held.clear();
      this.sprinting = false;
    });

    const toView = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * view.width,
        y: ((event.clientY - rect.top) / rect.height) * view.height,
      };
    };
    canvas.addEventListener("pointermove", (event) => {
      const point = toView(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
      this.mouse.inside = true;
    });
    canvas.addEventListener("pointerdown", (event) => {
      canvas.focus?.();
      const point = toView(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
      handlers.onPointer(point.x, point.y, event.button);
    });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  // Current walk intention as a unit vector, or null when standing still.
  direction() {
    let dx = 0;
    let dy = 0;
    for (const code of this.held) {
      const step = KEY_DIRECTIONS[code];
      if (step) {
        dx += step[0];
        dy += step[1];
      }
    }
    if (!dx && !dy) return null;
    const length = Math.hypot(dx, dy);
    return { x: dx / length, y: dy / length };
  }
}
