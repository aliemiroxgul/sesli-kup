import { alignmentHint, type Hint } from '../scan/alignment';
import type { FaceReading } from '../vision/read-face';
import {
  describeSurface,
  mergeCells,
  nearestSurface,
  surfaceDistance,
  toCells,
  type CellSample,
  type SurfaceSignature,
} from './signature';

export const SURFACE_COUNT = 6;
/** "Tamam" denince bu süre içindeki okumalar kullanılır (milisaniye). */
const WINDOW_MS = 1800;
const MIN_READINGS = 3;
/** Ortadaki kareye bu kadar yakın kareler aynı yüzeydir; küp karışıkken yalnızca orta kalır. */
const SAME_SURFACE = 16;
/** Kayıtlı bir yüzeye bu kadar yakın yüzey, büyük olasılıkla aynı yüzeydir. */
const DUPLICATE = 9;
/** Bu kadar yakın iki yüzey çözüm sırasında karışabilir; kullanıcı uyarılır. */
const CONFUSABLE = 16;

export type CaptureResult =
  | { kind: 'unseen'; hint: Hint }
  | { kind: 'duplicate'; of: number }
  | { kind: 'saved'; number: number; signature: SurfaceSignature };

export interface CalibrationReport {
  surfaces: SurfaceSignature[];
  /** Ayrılmış okumalardaki kareler ve doğru tanınanları. */
  total: number;
  correct: number;
  /** Birbirine benzeyen ilk iki yüzeyin sıraları (1 tabanlı). */
  confusable?: [number, number];
}

/**
 * Yüzey tanıtma: altı yüzeyin renk ve doku imzasını sırayla kaydeder. Bir yüzün ortası her zaman
 * kendi yüzeyidir; bu yüzden imza ortadan alınır, ona benzeyen kareler eklenir. Küp karışık olsa
 * da tanıtma çalışır.
 */
export class Calibrator {
  private readonly saved: { signature: SurfaceSignature; readings: CellSample[][] }[] = [];
  private recent: { at: number; cells: CellSample[] }[] = [];
  private lastHint: Hint = 'lost';
  private warnedDuplicate = false;

  /** Sıradaki yüzeyin 1'den başlayan numarası. */
  get number(): number {
    return this.saved.length + 1;
  }

  get complete(): boolean {
    return this.saved.length >= SURFACE_COUNT;
  }

  get hint(): Hint {
    return this.lastHint;
  }

  push(reading: FaceReading | null, now: number): void {
    this.lastHint = alignmentHint(reading);
    this.recent = this.recent.filter((entry) => now - entry.at < WINDOW_MS);
    if (!reading?.textures || this.lastHint !== 'ok') return;
    const cells = toCells(reading.samples, reading.textures);
    const center = cells[4] as CellSample;
    const own = cells.filter((cell) => cell === center || surfaceDistance(cell, center) < SAME_SURFACE);
    // Araya başka bir yüz girdiyse eski okumalar o yüzeye aittir.
    const previous = this.recent[this.recent.length - 1];
    if (previous && surfaceDistance(mergeCells(previous.cells), mergeCells(own)) > SAME_SURFACE) this.recent = [];
    this.recent.push({ at: now, cells: own });
  }

  /** Kullanıcı "tamam" dedi: görünen yüzeyi kaydeder. `name` söylendiyse yüzeyin adı olur. */
  capture(now: number, name?: string): CaptureResult {
    const readings = this.recent.filter((entry) => now - entry.at < WINDOW_MS).map((entry) => entry.cells);
    if (readings.length < MIN_READINGS) return { kind: 'unseen', hint: this.lastHint };
    const sample = mergeCells(readings.flat());
    const near = nearestSurface(sample, this.surfaces);
    if (near && near.distance < DUPLICATE && !this.warnedDuplicate) {
      this.warnedDuplicate = true;
      return { kind: 'duplicate', of: near.index + 1 };
    }
    this.warnedDuplicate = false;
    const signature = { name: this.uniqueName(name || describeSurface(sample)), ...sample };
    this.saved.push({ signature, readings });
    this.recent = [];
    return { kind: 'saved', number: this.saved.length, signature };
  }

  private get surfaces(): SurfaceSignature[] {
    return this.saved.map((entry) => entry.signature);
  }

  private uniqueName(name: string): string {
    const taken = this.surfaces.filter((surface) => surface.name === name || surface.name.startsWith(`${name} `)).length;
    return taken === 0 ? name : `${name} ${taken + 1}`;
  }

  /**
   * Doğruluk, imzaya girmeyen okumalarla ölçülür: imzalar tek sıradaki okumalardan kurulur,
   * çift sıradakiler tanınmaya çalışılır. Kaydedilen imza bütün okumaları kullanır.
   */
  report(): CalibrationReport {
    const half = (offset: number) => this.saved.map((entry) => entry.readings.filter((_, i) => i % 2 === offset).flat());
    const trained = half(0).map((cells, index) => ({ name: String(index), ...mergeCells(cells) }));
    let total = 0;
    let correct = 0;
    half(1).forEach((cells, index) => {
      for (const cell of cells) {
        total++;
        if (nearestSurface(cell, trained)?.index === index) correct++;
      }
    });
    const surfaces = this.surfaces;
    for (let a = 0; a < surfaces.length; a++) {
      for (let b = a + 1; b < surfaces.length; b++) {
        if (surfaceDistance(surfaces[a]!, surfaces[b]!) < CONFUSABLE) {
          return { surfaces, total, correct, confusable: [a + 1, b + 1] };
        }
      }
    }
    return { surfaces, total, correct };
  }
}
