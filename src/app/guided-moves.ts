import type { Rgb } from '../cube/colors';
import type { Facelets } from '../cube/facelets';
import { applyMove, type Move } from '../cube/moves';
import { FaceStabilizer } from '../scan/stabilizer';
import { cameraView, judgeMove, viewCost, type Palette, type TexturePalette, type TextureView } from '../scan/verify';
import type { FaceReading } from '../vision/read-face';
import { mergeTextures, type CellTexture } from '../vision/texture';

// Kameranın gördüğü yüz bu kadar yakınsa beklenen yüz sayılır.
export const MATCH_COST = 20;
// Açıklanamayan yüz art arda bu kadar görülürse küp baştan taranır.
export const MAX_STRIKES = 4;

/** Kamera bir hamle beklerken ne gördü. */
export type MoveEvent =
  | { kind: 'none' }
  | { kind: 'done' }
  | { kind: 'other'; move: Move }
  /** Açıklanamayan yüz art arda görüldü: küp yeniden taranmalı. */
  | { kind: 'lost' };

/** Hamle kameraya bakan yüzü değiştirmiyorsa kamera onu göremez. */
export function blindMove(cube: Facelets, move: Move): boolean {
  return cameraView(applyMove(cube, move)) === cameraView(cube);
}

/**
 * Söylenen hamleyi kamerayla izler (taslak 6.5, 7.6). Çöz ve Öğren modları ortak kullanır:
 * okumaları kararlı bir yüze indirger, beklenen hamleyi, başka bir hamleyi ya da
 * açıklanamayan yüzü ayırt eder.
 */
export class MoveWatcher {
  private readonly stabilizer = new FaceStabilizer();
  private strikes = 0;
  private textures: CellTexture[][] = [];
  /** Altı yüzeyin dokusu; verilirse hamle denetimi renkle birlikte dokuya da bakar. */
  texturePalette: TexturePalette | undefined;

  constructor(private readonly now: () => number) {}

  /** Yarım kalan okumayı unutur; açıklanamayan yüz sayısı korunur. */
  clear(): void {
    this.stabilizer.reset();
    this.textures = [];
  }

  /** Açıklanamayan yüz sayısını sıfırlar. */
  forgive(): void {
    this.strikes = 0;
  }

  /** Yeni hamleye geçerken ikisini birden sıfırlar. */
  reset(): void {
    this.clear();
    this.forgive();
  }

  /** Okumayı ekler; yüz yeterince uzun aynı göründüyse renklerini döner, yoksa null. */
  settle(reading: FaceReading | null): Rgb[] | null {
    if (!reading) {
      this.clear();
      return null;
    }
    if (reading.textures) this.textures = [...this.textures.slice(-4), reading.textures];
    return this.stabilizer.push(reading.samples, this.now());
  }

  private textureView(): TextureView | undefined {
    const cells = mergeTextures(this.textures);
    return cells && this.texturePalette ? { cells, palette: this.texturePalette } : undefined;
  }

  /** Kamera, küp bu durumdayken beklenen yüzü mü görüyor? */
  sees(samples: readonly Rgb[], cube: Facelets, palette: Palette): boolean {
    return viewCost(samples, cameraView(cube), palette, this.textureView()) <= MATCH_COST;
  }

  /** Kararlı yüze bakarak beklenen hamlenin yapılıp yapılmadığına karar verir. */
  judge(samples: readonly Rgb[], cube: Facelets, expected: Move, palette: Palette): MoveEvent {
    const verdict = judgeMove(cube, expected, samples, palette, MATCH_COST, this.textureView());
    if (verdict.kind === 'waiting') {
      this.strikes = 0;
      return { kind: 'none' };
    }
    if (verdict.kind === 'done') return { kind: 'done' };
    if (verdict.kind === 'other') return { kind: 'other', move: verdict.move };
    return ++this.strikes >= MAX_STRIKES ? { kind: 'lost' } : { kind: 'none' };
  }
}
