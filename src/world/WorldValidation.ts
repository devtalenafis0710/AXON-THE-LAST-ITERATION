import type { GreyboxLabLayout, LabBoxDefinition } from './GreyboxLabLayout';
import type {
  WorldConnectionDefinition,
  WorldRegionDefinition,
  WorldRegionId,
  WorldSectorDefinition,
  WorldValidationIssue,
  WorldValidationReport,
} from './WorldTypes';

export interface WorldValidationInput {
  readonly layout: GreyboxLabLayout;
  readonly sectors: readonly WorldSectorDefinition[];
  readonly connections: readonly WorldConnectionDefinition[];
  /**
   * Optional list of required anchor IDs and spawn/checkpoint coordinates whose exact
   * identity and walkability must remain preserved across world expansions.
   */
  readonly protectedAnchorIds?: readonly string[];
}

function collectDuplicateIds(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      duplicates.add(id);
    } else {
      seen.add(id);
    }
  }
  return [...duplicates];
}

function hasPositiveDimensions(box: LabBoxDefinition): boolean {
  return box.size.x > 0 && box.size.y > 0 && box.size.z > 0;
}

function isReachableGraph(
  regions: readonly WorldRegionDefinition[],
  connections: readonly WorldConnectionDefinition[],
  rootId: WorldRegionId,
): WorldRegionId[] {
  const adjacency = new Map<WorldRegionId, Set<WorldRegionId>>();
  for (const r of regions) {
    adjacency.set(r.id, new Set());
  }
  for (const conn of connections) {
    adjacency.get(conn.fromRegion)?.add(conn.toRegion);
    if (conn.bidirectional) {
      adjacency.get(conn.toRegion)?.add(conn.fromRegion);
    }
  }

  const visited = new Set<WorldRegionId>();
  const queue: WorldRegionId[] = [];
  if (adjacency.has(rootId)) {
    visited.add(rootId);
    queue.push(rootId);
  }
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of adjacency.get(current) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return regions.filter((r) => !visited.has(r.id)).map((r) => r.id);
}

/**
 * Validate structural integrity, unique identifiers, sector graph reachability,
 * doorway clearances, and protected anchor invariants across all AETHERION sectors.
 */
export function validateWorldArchitecture(input: WorldValidationInput): WorldValidationReport {
  const issues: WorldValidationIssue[] = [];
  const { layout, sectors, connections, protectedAnchorIds = [] } = input;
  const regions = sectors.map((s) => s.region);

  // 1. Duplicate region, collider, realityBox, anchor, prop, signage, and connection IDs
  for (const dup of collectDuplicateIds(regions.map((r) => r.id))) {
    issues.push({
      severity: 'ERROR',
      code: 'DUPLICATE_REGION_ID',
      message: `Duplicate WorldRegionId detected: ${dup}`,
    });
  }

  for (const dup of collectDuplicateIds(connections.map((c) => c.id))) {
    issues.push({
      severity: 'ERROR',
      code: 'DUPLICATE_CONNECTION_ID',
      message: `Duplicate connection ID detected: ${dup}`,
    });
  }

  const allBoxIds = [
    ...layout.boxes.map((b) => b.id),
    ...layout.realityBoxes.map((b) => b.id),
    ...(layout.kinematicBoxes ?? []).map((b) => b.id),
  ];
  for (const dup of collectDuplicateIds(allBoxIds)) {
    issues.push({
      severity: 'ERROR',
      code: 'DUPLICATE_GEOMETRY_ID',
      message: `Duplicate world geometry ID detected: ${dup}`,
    });
  }

  for (const dup of collectDuplicateIds(layout.anchorMarkers.map((a) => a.id))) {
    issues.push({
      severity: 'ERROR',
      code: 'DUPLICATE_ANCHOR_ID',
      message: `Duplicate anchor marker ID detected: ${dup}`,
    });
  }

  const propIds = sectors.flatMap((s) => s.decorativeProps.map((p) => p.id));
  for (const dup of collectDuplicateIds(propIds)) {
    issues.push({
      severity: 'ERROR',
      code: 'DUPLICATE_PROP_ID',
      message: `Duplicate decorative prop ID detected: ${dup}`,
    });
  }

  const signageIds = sectors.flatMap((s) => s.signage.map((sign) => sign.id));
  for (const dup of collectDuplicateIds(signageIds)) {
    issues.push({
      severity: 'ERROR',
      code: 'DUPLICATE_SIGNAGE_ID',
      message: `Duplicate signage ID detected: ${dup}`,
    });
  }

  // 2. Degenerate geometry dimensions check
  for (const box of [...layout.boxes, ...layout.realityBoxes, ...(layout.kinematicBoxes ?? [])]) {
    if (!hasPositiveDimensions(box)) {
      issues.push({
        severity: 'ERROR',
        code: 'DEGENERATE_BOX_DIMENSIONS',
        message: `Geometry element "${box.id}" has non-positive size dimensions.`,
      });
    }
  }

  // 3. Connection references & player clearance checks (KCC capsule diameter ~0.8m, height ~1.8m)
  const regionSet = new Set(regions.map((r) => r.id));
  for (const conn of connections) {
    if (!regionSet.has(conn.fromRegion) || !regionSet.has(conn.toRegion)) {
      issues.push({
        severity: 'ERROR',
        code: 'INVALID_CONNECTION_REGION',
        message: `Connection "${conn.id}" references unknown region(s): ${conn.fromRegion} -> ${conn.toRegion}`,
      });
    }
    if (conn.clearWidth < 1.6 || conn.clearHeight < 2.4) {
      issues.push({
        severity: 'ERROR',
        code: 'INSUFFICIENT_PORTAL_CLEARANCE',
        message: `Connection "${conn.id}" portal (${conn.clearWidth}x${conn.clearHeight}m) is below minimum traversal clearance.`,
      });
    }
  }

  // 4. Full world connectivity from awakening-sector through central-core-sector
  if (regions.length > 0 && regions[0]) {
    const rootRegion: WorldRegionId = regionSet.has('awakening-sector')
      ? 'awakening-sector'
      : regions[0].id;
    const unreachable = isReachableGraph(regions, connections, rootRegion);
    for (const regionId of unreachable) {
      issues.push({
        severity: 'ERROR',
        code: 'UNREACHABLE_REGION',
        message: `Region "${regionId}" is not reachable from "${rootRegion}" via defined world connections.`,
      });
    }
  }

  // 5. Protected anchor preservation
  const anchorSet = new Set(layout.anchorMarkers.map((a) => a.id));
  for (const requiredId of protectedAnchorIds) {
    if (!anchorSet.has(requiredId)) {
      issues.push({
        severity: 'ERROR',
        code: 'MISSING_PROTECTED_ANCHOR',
        message: `Protected anchor "${requiredId}" is missing from composed layout.`,
      });
    }
  }

  // 6. Verify every region contains at least one walkable floor surface
  for (const sector of sectors) {
    const hasFloor = sector.boxes.some((b) => b.material === 'floor' || b.material === 'platform');
    if (!hasFloor) {
      issues.push({
        severity: 'WARNING',
        code: 'SECTOR_MISSING_FLOOR',
        message: `Sector "${sector.region.id}" defines no floor or platform surface.`,
      });
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'ERROR').length;
  return {
    valid: errorCount === 0,
    regionCount: regions.length,
    connectionCount: connections.length,
    colliderCount: layout.boxes.length,
    realityBoxCount: layout.realityBoxes.length,
    anchorCount: layout.anchorMarkers.length,
    issues,
  };
}
