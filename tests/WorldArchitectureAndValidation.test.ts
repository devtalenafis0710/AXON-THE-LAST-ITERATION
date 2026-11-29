import { describe, expect, it } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { getSectorLightingProfile } from '../src/render/environment/EnvironmentLightingRegistry';
import { PROTECTED_ANCHOR_IDS, createWorldLayout } from '../src/world/WorldLayout';
import { WorldRegionRegistry } from '../src/world/WorldRegionRegistry';
import { validateWorldArchitecture } from '../src/world/WorldValidation';

describe('Phase 04 World Architecture, Validation, and Region Registry', () => {
  it('validates the full 5-sector AETHERION facility graph with zero errors and preserves all 23 anchors', () => {
    const bundle = createWorldLayout();

    expect(bundle.validationReport.valid).toBe(true);
    expect(bundle.validationReport.issues).toHaveLength(0);
    expect(bundle.regions.map((r) => r.id)).toEqual([
      'awakening-sector',
      'research-sector',
      'structural-sector',
      'dimensional-sector',
      'central-core-sector',
    ]);
    expect(bundle.regions.map((r) => r.chapter)).toEqual([
      'PROLOGUE',
      'CHAPTER_01',
      'CHAPTER_02',
      'CHAPTER_03',
      'CHAPTER_04',
    ]);

    // Preserve exact core research spawn coordinate and all 23 gameplay/boss anchors
    expect(bundle.layout.spawnPoint).toEqual({ x: 0, y: 0.9, z: 11.0 });
    expect(bundle.layout.anchorMarkers).toHaveLength(PROTECTED_ANCHOR_IDS.length);
    const anchorIds = new Set(bundle.layout.anchorMarkers.map((a) => a.id));
    for (const protectedId of PROTECTED_ANCHOR_IDS) {
      expect(anchorIds.has(protectedId)).toBe(true);
    }

    // Distinct calibrated lighting profiles exist for all 5 sectors
    const bgHexes = new Set(
      bundle.regions.map((region) => getSectorLightingProfile(region.id).renderedBgHex),
    );
    expect(bgHexes.size).toBe(5);
  });

  it('detects structural validation errors cleanly (duplicates, broken connectivity, missing anchor, narrow portal)', () => {
    const bundle = createWorldLayout();
    const disconnectedConnections = bundle.connections.filter(
      (c) => c.id !== 'conn-dimensional-to-central-core',
    );
    const narrowConnection = {
      ...bundle.connections[0]!,
      clearWidth: 0.9,
    };

    const report = validateWorldArchitecture({
      layout: {
        ...bundle.layout,
        boxes: [...bundle.layout.boxes, bundle.layout.boxes[0]!],
      },
      sectors: [...bundle.sectors, bundle.sectors[0]!],
      connections: [narrowConnection, ...disconnectedConnections.slice(1)],
      protectedAnchorIds: [...PROTECTED_ANCHOR_IDS, 'anchor-non-existent-required'],
    });

    expect(report.valid).toBe(false);
    const codes = new Set(report.issues.map((i) => i.code));
    expect(codes.has('DUPLICATE_REGION_ID')).toBe(true);
    expect(codes.has('DUPLICATE_GEOMETRY_ID')).toBe(true);
    expect(codes.has('INSUFFICIENT_PORTAL_CLEARANCE')).toBe(true);
    expect(codes.has('UNREACHABLE_REGION')).toBe(true);
    expect(codes.has('MISSING_PROTECTED_ANCHOR')).toBe(true);
  });

  it('tracks region transitions across all 5 chapters without duplicate transition events', () => {
    const bundle = createWorldLayout();
    const eventBus = new TypedEventBus<EngineEventMap>();
    const registry = new WorldRegionRegistry(bundle.regions, eventBus);

    const entered: string[] = [];
    const exited: string[] = [];
    const changed: string[] = [];

    eventBus.on('world:regionEntered', (p) => entered.push(p.regionId));
    eventBus.on('world:regionExited', (p) => exited.push(p.regionId));
    eventBus.on('world:regionChanged', (p) => changed.push(`${p.from ?? 'null'}->${p.to}`));

    // Move inside Awakening Sector repeatedly -> emit entry once
    registry.updatePlayerPosition({ x: 2.8, y: 0.9, z: 37.5 });
    registry.updatePlayerPosition({ x: -14.0, y: 0.9, z: 26.0 });
    expect(entered).toEqual(['awakening-sector']);
    expect(exited).toEqual([]);

    // Walk across portals into each progressive sector
    registry.updatePlayerPosition({ x: -14.0, y: 0.9, z: 16.0 });
    registry.updatePlayerPosition({ x: 0, y: 0.9, z: -58.0 });
    registry.updatePlayerPosition({ x: 0, y: 0.9, z: -97.0 });
    registry.updatePlayerPosition({ x: 0, y: 0.9, z: -140.0 });

    expect(entered).toEqual([
      'awakening-sector',
      'research-sector',
      'structural-sector',
      'dimensional-sector',
      'central-core-sector',
    ]);
    expect(exited).toEqual([
      'awakening-sector',
      'research-sector',
      'structural-sector',
      'dimensional-sector',
    ]);
    expect(changed).toHaveLength(5);

    const snap = registry.getSnapshot();
    expect(snap.activeRegionId).toBe('central-core-sector');
    expect(snap.activeChapter).toBe('CHAPTER_04');
    expect(snap.visitedRegions).toHaveLength(5);

    registry.reset();
    expect(registry.getSnapshot().activeRegionId).toBeNull();
    expect(registry.getSnapshot().visitedRegions).toHaveLength(0);
  });
});
