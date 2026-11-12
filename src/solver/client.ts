import type { Facelets } from '../cube/facelets';
import type { Move } from '../cube/moves';

export interface SolveRequest {
  id: number;
  facelets: Facelets;
}

export type SolveResponse = { id: number; moves: Move[] } | { id: number; error: string };

export interface SolverClient {
  solve(facelets: Facelets): Promise<Move[]>;
  /** Worker'dan gelen her yanıt buraya verilir. */
  receive(response: SolveResponse): void;
}

/** Worker ile konuşmayı söz (Promise) tabanlı bir arayüze çevirir. */
export function createSolverClient(post: (request: SolveRequest) => void): SolverClient {
  let nextId = 1;
  const pending = new Map<number, { resolve: (moves: Move[]) => void; reject: (error: Error) => void }>();

  return {
    solve(facelets) {
      const id = nextId++;
      return new Promise<Move[]>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        post({ id, facelets });
      });
    },
    receive(response) {
      const waiting = pending.get(response.id);
      if (!waiting) return;
      pending.delete(response.id);
      if ('error' in response) waiting.reject(new Error(response.error));
      else waiting.resolve(response.moves);
    },
  };
}
