// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by the same
// autopilot the title screen uses, so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './game.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 60;

/**
 * Set `game` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, game) {
  const state = game.state;
  if (name !== 'play' && name !== 'end') {
    // Title screen with the attract ball already bouncing around the table.
    state.screen = SCREEN_TITLE;
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      game.step(STEP, { leftHeld: false, rightHeld: false, launchHeld: false });
    }
    return { screen: SCREEN_TITLE };
  }

  // A real game, played by the autopilot: sharp reactions for "play". For "end"
  // the autopilot plays well for the first 18 seconds, then stops flipping
  // entirely, so the balls drain one by one and the game runs out — a game over
  // the slow autopilot alone never reached, because a late flip still saves
  // almost every ball.
  const reactionY = 600;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  game.startGame();
  let elapsed = 0;
  for (let index = 0; index < limit / SAMPLE; index += 1) {
    const auto = name === 'end' && elapsed > 18 ? { left: false, right: false } : game.autopilot(reactionY);
    const input = { leftHeld: auto.left, rightHeld: auto.right, launchHeld: false };
    if (state.ballReady) {
      // Charge the plunger, then let go.
      if (state.table.plunger.charge < 0.75) {
        input.launchHeld = true;
      } else {
        input.launchHeld = false;
      }
    }
    game.step(SAMPLE, input);
    elapsed += SAMPLE;
    if (state.screen === SCREEN_OVER) break;
    if (elapsed > limit) break;
  }
  // For the play scene, keep the autopilot going in short bursts until the ball
  // is up the table, so the frame catches the game in full flight, not a ball
  // resting on a flipper.
  if (name === 'play' && state.screen === SCREEN_PLAY) {
    while (elapsed < 60 && (state.ball.y > 520 || state.ballReady)) {
      for (let index = 0; index < 2 / SAMPLE; index += 1) {
        const auto = game.autopilot(reactionY);
        const input = { leftHeld: auto.left, rightHeld: auto.right, launchHeld: false };
        if (state.ballReady) {
          if (state.table.plunger.charge < 0.75) input.launchHeld = true;
          else input.launchHeld = false;
        }
        game.step(SAMPLE, input);
        elapsed += SAMPLE;
        if (state.screen === SCREEN_OVER) break;
      }
      if (state.screen === SCREEN_OVER) break;
    }
  }
  const over = state.screen === SCREEN_OVER;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY };
}
