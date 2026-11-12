export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
export type Face = (typeof FACES)[number];

/** 54 karakter, yüz sırası U R F D L B, her yüz satır satır 9 kare. */
export type Facelets = string;

export const SOLVED: Facelets = FACES.map((face) => face.repeat(9)).join('');

export function isFace(value: string): value is Face {
  return (FACES as readonly string[]).includes(value);
}
