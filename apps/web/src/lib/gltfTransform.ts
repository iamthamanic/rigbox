/**
 * glTF / Babylon handedness and coordinate conversion. Single place for transform logic (DRY).
 * Babylon: left-handed, Y-up. glTF: right-handed, Y-up.
 */

/** Scale factor for right-to-left handedness (flip one axis). */
export const GLTF_TO_BABYLON_SCALE: [number, number, number] = [1, 1, -1];

/** Convert position from glTF-style to Babylon (e.g. flip Z if needed). */
export function gltfPositionToBabylon(
  x: number,
  y: number,
  z: number
): [number, number, number] {
  return [x, y, -z];
}

/** Convert position from Babylon to glTF-style. */
export function babylonPositionToGltf(
  x: number,
  y: number,
  z: number
): [number, number, number] {
  return [x, y, -z];
}
