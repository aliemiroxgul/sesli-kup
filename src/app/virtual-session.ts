import { SOLVED, type Facelets } from '../cube/facelets';
import { applyMove, applyMoves, type Move } from '../cube/moves';

export interface VirtualState {
  cube: Facelets;
  solution: readonly Move[];
  cursor: number;
  moveCount: number;
  phase: 'ready' | 'solving' | 'animating';
  playing: boolean;
  error: boolean;
  note: string;
  lastMove?: Move;
}
interface VirtualDeps {
  solve(cube: Facelets): Promise<Move[]>;
  animate(move: Move, before: Facelets, after: Facelets): Promise<void>;
  changed(state: VirtualState): void;
}

/** Cube truth is independent of the orbit camera, DOM and spoken instructions. */
export class VirtualCubeSession {
  private revision = 0;
  private disposed = false;
  private current: VirtualState = {
    cube: SOLVED, solution: [], cursor: 0, moveCount: 0, phase: 'ready',
    playing: false, error: false, note: 'Küp hazır. Karıştır veya bir yüzü çevirerek başla.',
  };
  constructor(private readonly deps: VirtualDeps) {}

  get state(): VirtualState {
    return { ...this.current, solution: this.current.solution.map(move => ({ ...move })) };
  }

  shuffle(moves: readonly Move[]): void {
    if (this.disposed || this.current.phase === 'animating') return;
    this.replace(applyMoves(SOLVED,moves), 'Küp karıştırıldı. Kendin dene veya çözümü birlikte izleyelim.');
  }

  reset(): void {
    if (this.disposed || this.current.phase === 'animating') return;
    this.replace(SOLVED, 'Küp başlangıç durumuna döndü. Yeniden deneyebilirsin.');
  }

  async turn(move: Move): Promise<void> {
    if (this.disposed || this.current.phase !== 'ready' || this.current.playing) return;
    this.current.solution = [];
    this.current.cursor = 0;
    await this.perform(move);
  }

  async prepare(): Promise<void> {
    if (this.disposed || this.current.phase !== 'ready' || this.current.playing) return;
    if (this.current.cube === SOLVED) {
      this.current.note = 'Küp zaten çözülmüş. Karıştırarak yeni bir deneme başlat.';
      this.emit(); return;
    }
    const revision = ++this.revision;
    const cube = this.current.cube;
    this.current.phase = 'solving';
    this.current.error = false;
    this.current.note = 'Çözüm hesaplanıyor. İlk hazırlık biraz sürebilir.';
    this.emit();
    try {
      const moves = await this.deps.solve(cube);
      if (this.disposed || revision !== this.revision) return;
      if (moves.length === 0 || applyMoves(cube,moves) !== SOLVED) throw new Error('invalid solution');
      this.current.solution = moves.map(move => ({ ...move }));
      this.current.cursor = 0;
      this.current.note = `${moves.length} hamlelik çözüm hazır. Adım adım ilerle veya oynat.`;
    } catch {
      if (this.disposed || revision !== this.revision) return;
      this.current.solution = [];
      this.current.cursor = 0;
      this.current.error = true;
      this.current.note = 'Çözüm hazırlanamadı. Küpün korunuyor; “Çözüm bul” ile yeniden dene.';
    }
    this.current.phase = 'ready';
    this.emit();
  }

  async next(): Promise<void> {
    if (this.disposed || this.current.phase !== 'ready' || this.current.playing) return;
    await this.step();
  }

  async togglePlay(): Promise<void> {
    if (this.current.playing) { this.pause(); return; }
    if (this.disposed || this.current.phase !== 'ready') return;
    if (!this.current.solution.length) await this.prepare();
    if (this.disposed || this.current.phase !== 'ready' || this.current.error || this.current.cursor >= this.current.solution.length) return;
    this.current.playing = true;
    this.emit();
    while (this.current.playing && !this.disposed && this.current.cursor < this.current.solution.length) {
      if (!await this.step()) break;
    }
    this.current.playing = false;
    this.emit();
  }

  pause(): void {
    if (!this.current.playing) return;
    this.current.playing = false;
    this.current.note = this.current.phase === 'animating' ? 'Bu hamle tamamlanınca duracak.' : 'Duraklatıldı. Hazır olduğunda devam edebilirsin.';
    this.emit();
  }

  dispose(): void { this.disposed = true; this.revision++; this.current.playing = false; }

  private replace(cube: Facelets, note: string): void {
    this.revision++;
    this.current = { cube, note, solution: [], cursor: 0, moveCount: 0, phase: 'ready', playing: false, error: false };
    this.emit();
  }

  private async step(): Promise<boolean> {
    const move = this.current.solution[this.current.cursor];
    if (!move) return false;
    const completed = await this.perform(move);
    if (completed) { this.current.cursor++; this.emit(); }
    return completed;
  }

  private async perform(move: Move): Promise<boolean> {
    const before = this.current.cube, after = applyMove(before,move);
    this.current.phase = 'animating';
    this.current.lastMove = { ...move };
    this.current.error = false;
    this.emit();
    try {
      await this.deps.animate(move,before,after);
      if (this.disposed) return false;
      this.current.cube = after;
      this.current.moveCount++;
      this.current.note = after === SOLVED ? 'Tebrikler, küp çözüldü. Her yüz kendi rengine kavuştu.' : 'Hamle tamamlandı. Kendi hızında devam et.';
    } catch {
      if (this.disposed) return false;
      this.current.error = true;
      this.current.note = 'Hamle tamamlanamadı. Küp önceki durumda; yeniden deneyebilirsin.';
      this.current.playing = false;
    }
    this.current.phase = 'ready';
    this.emit();
    return !this.current.error;
  }

  private emit(): void { if (!this.disposed) this.deps.changed(this.state); }
}
