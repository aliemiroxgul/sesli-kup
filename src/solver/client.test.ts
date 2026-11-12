import { describe, expect, it } from 'vitest';
import { SOLVED } from '../cube/facelets';
import { createSolverClient, type SolveRequest } from './client';

describe('createSolverClient', () => {
  it('isteği numaralayıp gönderir ve yanıtla çözülür', async () => {
    const sent: SolveRequest[] = [];
    const client = createSolverClient((request) => sent.push(request));
    const promise = client.solve(SOLVED);
    expect(sent).toEqual([{ id: 1, facelets: SOLVED }]);
    client.receive({ id: 1, moves: [{ face: 'R', turns: 1 }] });
    await expect(promise).resolves.toEqual([{ face: 'R', turns: 1 }]);
  });

  it('yanıtları numarasına göre eşler', async () => {
    const client = createSolverClient(() => {});
    const first = client.solve(SOLVED);
    const second = client.solve(SOLVED);
    client.receive({ id: 2, moves: [{ face: 'U', turns: 2 }] });
    client.receive({ id: 1, moves: [] });
    await expect(first).resolves.toEqual([]);
    await expect(second).resolves.toEqual([{ face: 'U', turns: 2 }]);
  });

  it('hata yanıtında reddeder', async () => {
    const client = createSolverClient(() => {});
    const promise = client.solve(SOLVED);
    client.receive({ id: 1, error: 'invalid cube: counts' });
    await expect(promise).rejects.toThrow('invalid cube: counts');
  });

  it('bilinmeyen numaralı yanıtı yok sayar', () => {
    const client = createSolverClient(() => {});
    expect(() => client.receive({ id: 99, moves: [] })).not.toThrow();
  });
});
