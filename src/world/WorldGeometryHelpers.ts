import type { LabBoxDefinition, QuatTuple } from './GreyboxLabLayout';

/** Create a quaternion for rotation around the X axis. */
export function quatFromAxisX(radians: number): QuatTuple {
  const half = radians * 0.5;
  return { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) };
}

/** Create a quaternion for rotation around the Z axis. */
export function quatFromAxisZ(radians: number): QuatTuple {
  const half = radians * 0.5;
  return { x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) };
}

/**
 * Create a flush sloped ramp ascending toward -Z from (zStart, yBottom)
 * up to (zStart - run, yBottom + height).
 */
export function createNorthRamp(
  id: string,
  centerX: number,
  width: number,
  yBottom: number,
  height: number,
  zStart: number,
  run: number,
  thickness = 0.24,
): LabBoxDefinition {
  const angle = Math.atan2(height, run);
  const length = Math.hypot(run, height);
  const halfThick = thickness * 0.5;
  const zEnd = zStart - run;

  return {
    id,
    center: {
      x: centerX,
      y: yBottom + height * 0.5 - halfThick * Math.cos(angle),
      z: (zStart + zEnd) * 0.5 - halfThick * Math.sin(angle),
    },
    size: {
      x: width,
      y: thickness,
      z: length,
    },
    rotation: quatFromAxisX(angle),
    material: 'ramp',
  };
}

/**
 * Create a flush sloped ramp ascending toward +X from (xStart, yBottom)
 * up to (xStart + run, yBottom + height).
 */
export function createEastRamp(
  id: string,
  centerZ: number,
  depth: number,
  yBottom: number,
  height: number,
  xStart: number,
  run: number,
  thickness = 0.24,
): LabBoxDefinition {
  const angle = Math.atan2(height, run);
  const length = Math.hypot(run, height);
  const halfThick = thickness * 0.5;
  const xEnd = xStart + run;

  return {
    id,
    center: {
      x: (xStart + xEnd) * 0.5 + halfThick * Math.sin(angle),
      y: yBottom + height * 0.5 - halfThick * Math.cos(angle),
      z: centerZ,
    },
    size: {
      x: length,
      y: thickness,
      z: depth,
    },
    rotation: quatFromAxisZ(angle),
    material: 'ramp',
  };
}
