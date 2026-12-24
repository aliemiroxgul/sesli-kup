import { describe, expect, it } from 'vitest';
import { parseMoves } from '../cube/moves';
import { buildSteps, GuideSession } from './session';

describe('buildSteps', () => {
  it('her hamleye cümlesini ekler', () => {
    expect(buildSteps(parseMoves('R U2'))).toEqual([
      { move: { face: 'R', turns: 1 }, text: 'Sağ katmanı yukarı çevir, sana bakan tarafı yukarı kalksın. Bir tık.' },
      { move: { face: 'U', turns: 2 }, text: 'Üst katmanı iki tık çevir, yönü fark etmez.' },
    ]);
  });
});

describe('GuideSession', () => {
  it('ilk adımla başlar', () => {
    const session = new GuideSession(buildSteps(parseMoves('R U F')));
    expect(session.total).toBe(3);
    expect(session.stepNumber).toBe(1);
    expect(session.finished).toBe(false);
    expect(session.current()?.move).toEqual({ face: 'R', turns: 1 });
  });

  it('advance sıradaki adımı döner', () => {
    const session = new GuideSession(buildSteps(parseMoves('R U F')));
    expect(session.advance()?.move).toEqual({ face: 'U', turns: 1 });
    expect(session.stepNumber).toBe(2);
  });

  it('son adımdan sonra biter ve undefined döner', () => {
    const session = new GuideSession(buildSteps(parseMoves('R U')));
    session.advance();
    expect(session.advance()).toBeUndefined();
    expect(session.finished).toBe(true);
    expect(session.current()).toBeUndefined();
    expect(session.advance()).toBeUndefined();
    expect(session.stepNumber).toBe(3);
  });

  it('boş dizi baştan bitmiştir', () => {
    const session = new GuideSession([]);
    expect(session.finished).toBe(true);
    expect(session.current()).toBeUndefined();
  });
});
