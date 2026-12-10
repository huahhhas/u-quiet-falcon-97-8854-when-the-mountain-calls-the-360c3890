// Boot and the one loop. The game is turn-based, so the loop polls the queued input once
// a frame and takes a single turn at a time: a move, an encounter answer, a wait, a meal.
// It moves between three screens: title, play and game over.
//
// ?seed=N fixes the pass. ?shot=start|play|return|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${world.seed}. Quest: ${world.quest.verb}.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_RESTART) {
        startGame();
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_RESTART) {
        startGame();
      } else if (world.encounter) {
        const choice = input.takeChoice();
        if (choice) world.resolveEncounter(choice);
      } else if (input.takeEat()) {
        world.eat();
      } else if (input.takeWait()) {
        world.wait();
      } else {
        const move = input.takeMove();
        if (move) world.move(move[0], move[1]);
      }
      if (world.dead || world.won) {
        screen = SCREEN_OVER;
        announce(world.won
          ? `You escaped the pass in ${world.turns} turns.`
          : `Dead: ${world.cause}. ${world.turns} turns, ${world.visited.size} of 9 regions.`);
      }
    }
    renderer.draw(world, screen);
  }

  announce('When the Mountain Calls. Press Space to begin the climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
