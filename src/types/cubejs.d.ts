declare module 'cubejs' {
  export default class Cube {
    constructor(state?: unknown);
    static fromString(facelets: string): Cube;
    static initSolver(): void;
    move(algorithm: string): this;
    asString(): string;
    solve(maxDepth?: number): string;
  }
}
