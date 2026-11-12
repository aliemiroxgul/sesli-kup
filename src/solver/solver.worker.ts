import type { SolveRequest, SolveResponse } from './client';
import { initSolver, solve } from './solve';

// Tablolar worker açılır açılmaz hazırlanır; kullanıcı girişi dinlerken iş biter.
initSolver();

self.onmessage = (event: MessageEvent<SolveRequest>) => {
  const { id, facelets } = event.data;
  let response: SolveResponse;
  try {
    response = { id, moves: solve(facelets) };
  } catch (error) {
    response = { id, error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(response);
};
