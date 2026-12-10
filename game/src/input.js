// Keyboard input for a turn-based game: one keypress is one turn, so presses are queued
// and taken one at a time by the loop, never lost and never doubled. Arrows and WASD move,
// 1-4 answer an encounter, E eats a food ration, R restarts, Space starts.

export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const CHOICES = { Digit1: 'fight', Digit2: 'slip', Digit3: 'lure', Digit4: 'gear' };
const CONFIRM = new Set(['Space', 'Enter']);
const RESTART = new Set(['KeyR']);
const WAIT = new Set(['Period']);
const EAT = new Set(['KeyE']);

export function createInput(target) {
  const moves = [];
  const choices = [];
  let actions = 0;
  let waitQueued = false;
  let eatQueued = false;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code]) {
      moves.push(MOVES[event.code]);
    } else if (CHOICES[event.code]) {
      choices.push(CHOICES[event.code]);
    } else if (CONFIRM.has(event.code)) {
      actions |= ACTION_CONFIRM;
    } else if (RESTART.has(event.code)) {
      actions |= ACTION_RESTART;
    } else if (WAIT.has(event.code)) {
      waitQueued = true;
    } else if (EAT.has(event.code)) {
      eatQueued = true;
    } else {
      return;
    }
    event.preventDefault();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The next queued move, or null. */
    takeMove() {
      return moves.shift() || null;
    },
    /** The next queued encounter choice, or null. */
    takeChoice() {
      return choices.shift() || null;
    },
    takeWait() {
      const taken = waitQueued;
      waitQueued = false;
      return taken;
    },
    takeEat() {
      const taken = eatQueued;
      eatQueued = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
