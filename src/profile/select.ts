import type { CubeProfile } from './profile';
import { standardCube } from './standard';
import { texturedCube } from './textured';

/** Adres kipinden küp profili: `?dokulu` dokulu küp, yoksa standart küp. */
export function selectProfile(params: URLSearchParams): CubeProfile {
  return params.has('dokulu') ? texturedCube : standardCube;
}
