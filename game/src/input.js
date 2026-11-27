// Keyboard + mouse input, decoupled from the game loop.
// The game polls `pressed` edges (jump/dash/restart) and `held` states
// (slide), and registers click zones for the on-screen buttons.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.queued = []; // edge-triggered actions, consumed once per frame
    this.clicks = []; // {x, y} in canvas coordinates, consumed once per frame
    this.onKey = this.onKey.bind(this);
    this.onMouse = this.onMouse.bind(this);
    window.addEventListener('keydown', this.onKey);
    canvas.addEventListener('mousedown', this.onMouse);
  }

  onKey(event) {
    const key = event.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    const code = key.toLowerCase();
    this.held.add(code);
    if (code === ' ' || code === 'arrowup' || code === 'w') this.queued.push('jump');
    if (code === 'shift' || code === 'x' || code === 'k') this.queued.push('dash');
    if (code === 'enter') this.queued.push('start');
    if (code === 'r') this.queued.push('restart');
    if (code === 'p' || code === 'escape') this.queued.push('pause');
    if (code === 'm') this.queued.push('mute');
  }

  onMouse(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
    this.clicks.push({ x, y });
    this.queued.push('click');
  }

  sliding() {
    return this.held.has('arrowdown') || this.held.has('s') || this.held.has('control');
  }

  // Consume all queued actions for this frame; returns a Set of action names.
  takeActions() {
    const actions = new Set(this.queued);
    this.queued.length = 0;
    return actions;
  }

  takeClicks() {
    const clicks = this.clicks.slice();
    this.clicks.length = 0;
    return clicks;
  }

  releaseAll() {
    this.held.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this.onKey);
    this.canvas.removeEventListener('mousedown', this.onMouse);
  }
}

// Hit test for a rectangular button in canvas coordinates.
export function inRect(click, rect) {
  return click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}
