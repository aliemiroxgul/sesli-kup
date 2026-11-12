import { describe, expect, it } from 'vitest';
import { createVisionClient, type VisionRequest } from './client';
import type { Frame } from './frame';
import type { FaceReading } from './read-face';

function frame(): Frame {
  return { width: 2, height: 1, data: new Uint8ClampedArray(8) };
}

const READING = { size: 0.5 } as FaceReading;

describe('createVisionClient', () => {
  it('görüntüyü numaralayıp baytlarını devrederek gönderir', async () => {
    const sent: { request: VisionRequest; transfer: Transferable[] }[] = [];
    const client = createVisionClient((request, transfer) => sent.push({ request, transfer }));
    const image = frame();
    const promise = client.read(image);
    expect(sent[0]?.request).toEqual({ id: 1, width: 2, height: 1, buffer: image.data.buffer });
    expect(sent[0]?.transfer).toEqual([image.data.buffer]);
    client.receive({ id: 1, reading: READING });
    await expect(promise).resolves.toBe(READING);
  });

  it('yanıtları numarasına göre eşler', async () => {
    const client = createVisionClient(() => {});
    const first = client.read(frame());
    const second = client.read(frame());
    client.receive({ id: 2, reading: READING });
    client.receive({ id: 1, reading: null });
    await expect(first).resolves.toBeNull();
    await expect(second).resolves.toBe(READING);
  });

  it('bilinmeyen numaralı yanıtı yok sayar', () => {
    const client = createVisionClient(() => {});
    expect(() => client.receive({ id: 9, reading: null })).not.toThrow();
  });
});
