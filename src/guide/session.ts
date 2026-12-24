import type { Move } from '../cube/moves';
import { moveToPhrase } from './phrase';
import { tr, type Phrases } from './phrases.tr';

export interface Step {
  move: Move;
  text: string;
}

export function buildSteps(moves: readonly Move[], phrases: Phrases = tr): Step[] {
  return moves.map((move) => ({ move, text: moveToPhrase(move, phrases) }));
}

/** Bir hamle dizisinde nerede olduğumuzu tutar. */
export class GuideSession {
  private position = 0;

  constructor(private readonly steps: readonly Step[]) {}

  get total(): number {
    return this.steps.length;
  }

  /** Şu anki adımın 1'den başlayan sırası; dizi bitince total + 1. */
  get stepNumber(): number {
    return this.position + 1;
  }

  get finished(): boolean {
    return this.position >= this.steps.length;
  }

  current(): Step | undefined {
    return this.steps[this.position];
  }

  /** Sıradaki adıma geçer ve onu döner; dizi bittiyse undefined döner. */
  advance(): Step | undefined {
    if (!this.finished) this.position++;
    return this.current();
  }
}
