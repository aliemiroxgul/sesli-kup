declare module 'cubejs' {
  export default class Cube {
    constructor(state?: unknown);
    static fromString(facelets: string): Cube;
    static initSolver(): void;
    move(algorithm: string): this;
    asString(): string;
    solve(maxDepth?: number): string;
    /** F hamlesi içermeyen çözüm (src/solver/vendor/no-front.js yüklüyse); bulunamazsa null. */
    solveNoFront(maxDepth?: number): string | null;
  }
}
