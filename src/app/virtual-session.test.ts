import { describe, expect, it } from 'vitest';
import { SOLVED } from '../cube/facelets';
import { applyMove, applyMoves, invertMoves, parseMoves, type Move } from '../cube/moves';
import { VirtualCubeSession } from './virtual-session';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function setup(options: { solve?: (cube: string) => Promise<Move[]>; animate?: (move: Move, before: string, after: string) => Promise<void> } = {}) {
  const frames: { move: Move; before: string; after: string }[] = [];
  const session = new VirtualCubeSession({
    solve: options.solve ?? (async () => []),
    animate: async (move, before, after) => { frames.push({ move, before, after }); await options.animate?.(move, before, after); },
    changed: () => {},
  });
  return { session, frames };
}

describe('virtual cube', () => {
  it('starts solved, applies manual moves and their inverse to the same logical cube', async () => {
    const { session, frames } = setup();
    expect(session.state.cube).toBe(SOLVED);
    const moves = parseMoves('R U F2');
    for (const move of moves) await session.turn(move);
    expect(session.state.cube).toBe(applyMoves(SOLVED, moves));
    expect(frames[0]).toEqual({ move: moves[0], before: SOLVED, after: applyMove(SOLVED, moves[0]!) });
    for (const move of invertMoves(moves)) await session.turn(move);
    expect(session.state.cube).toBe(SOLVED);
  });
  it('does not allow a second move to race an unfinished animation', async () => {
    const gate = deferred<void>();
    const { session } = setup({ animate: () => gate.promise });
    const first = session.turn({ face: 'R', turns: 1 });
    await session.turn({ face: 'U', turns: 1 });
    expect(session.state.phase).toBe('animating');
    gate.resolve(); await first;
    expect(session.state.cube).toBe(applyMoves(SOLVED, parseMoves('R')));
    expect(session.state.moveCount).toBe(1);
  });
  it('prepares and steps through a verified solution to completion', async () => {
    const scramble = parseMoves('R U F2');
    const { session } = setup({ solve: async cube => {
      expect(cube).toBe(applyMoves(SOLVED, scramble));
      return invertMoves(scramble);
    } });
    session.shuffle(scramble);
    await session.prepare();
    expect(session.state.solution).toHaveLength(3);
    expect(session.state.cube).toBe(applyMoves(SOLVED, scramble));
    await session.next(); await session.next(); await session.next();
    expect(session.state.cube).toBe(SOLVED);
    expect(session.state.cursor).toBe(3);
  });
  it('discards a solver response after reset', async () => {
    const result = deferred<Move[]>();
    const { session } = setup({ solve: () => result.promise });
    session.shuffle(parseMoves('R'));
    const solve = session.prepare();
    session.reset();
    result.resolve(parseMoves("R'")); await solve;
    expect(session.state.cube).toBe(SOLVED);
    expect(session.state.solution).toHaveLength(0);
    expect(session.state.phase).toBe('ready');
  });
  it('reports rejected or invalid solutions without changing the cube', async () => {
    for (const solve of [async () => parseMoves('U'), async () => { throw new Error('worker failed'); }]) {
      const { session } = setup({ solve });
      session.shuffle(parseMoves('R'));
      await session.prepare();
      expect(session.state.cube).toBe(applyMoves(SOLVED, parseMoves('R')));
      expect(session.state.solution).toHaveLength(0);
      expect(session.state.error).toBe(true);
      expect(session.state.phase).toBe('ready');
    }
  });
  it('pauses after the current move without skipping or replaying it', async () => {
    const gate = deferred<void>();
    const { session } = setup({ solve: async () => parseMoves("U' R'"), animate: () => gate.promise });
    session.shuffle(parseMoves('R U'));
    await session.prepare();
    const play = session.togglePlay();
    expect(session.state.playing).toBe(true);
    session.pause(); gate.resolve(); await play;
    expect(session.state.cursor).toBe(1);
    expect(session.state.cube).toBe(applyMoves(SOLVED, parseMoves('R')));
    expect(session.state.playing).toBe(false);
    await session.next();
    expect(session.state.cube).toBe(SOLVED);
  });
  it('manual moves invalidate a prepared solution', async () => {
    const { session } = setup({ solve: async () => parseMoves("R'") });
    session.shuffle(parseMoves('R')); await session.prepare();
    await session.turn({ face: 'U', turns: 1 });
    expect(session.state.solution).toHaveLength(0);
    expect(session.state.cursor).toBe(0);
  });
  it('recovers animation failures without committing an unshown move', async () => {
    const { session } = setup({ animate: async () => { throw new Error('animation canceled'); } });
    await session.turn({ face: 'R', turns: 1 });
    expect(session.state.cube).toBe(SOLVED);
    expect(session.state.error).toBe(true);
    expect(session.state.phase).toBe('ready');
  });
});
