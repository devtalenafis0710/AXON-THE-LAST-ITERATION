import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RealityRenderRegistry } from '../src/reality/RealityRenderRegistry';

describe('RealityRenderRegistry visibility & material restoration', () => {
  it('controls BOTH, RENDERED_ONLY, and DIAGNOSTIC_ONLY visibility and restores exact original materials', () => {
    const registry = new RealityRenderRegistry();

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const matRenderedBoth = new THREE.MeshStandardMaterial({ color: 0x334455 });
    const matDiagnosticSwap = new THREE.MeshStandardMaterial({ color: 0x051018 });
    const matRenderedOnly = new THREE.MeshStandardMaterial({ color: 0x556677 });
    const matDiagnosticOnly = new THREE.MeshBasicMaterial({ color: 0x44e5ff });
    const outlineMat = new THREE.LineBasicMaterial({ color: 0x44e5ff });

    const meshBoth = new THREE.Mesh(geo, matRenderedBoth);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geo), outlineMat);
    meshBoth.add(outline);

    const meshRenderedOnly = new THREE.Mesh(geo, matRenderedOnly);
    const meshDiagnosticOnly = new THREE.Mesh(geo, matDiagnosticOnly);

    const instancedMatRendered = new THREE.MeshStandardMaterial({ color: 0x112233 });
    const instancedMatDiag = new THREE.MeshBasicMaterial({ color: 0x2288ff, wireframe: true });
    const instanced = new THREE.InstancedMesh(geo, instancedMatRendered, 3);

    registry.register({
      object: meshBoth,
      visibility: 'BOTH',
      diagnosticMaterial: matDiagnosticSwap,
      diagnosticOutline: outline,
    });
    registry.register({
      object: meshRenderedOnly,
      visibility: 'RENDERED_ONLY',
    });
    registry.register({
      object: meshDiagnosticOnly,
      visibility: 'DIAGNOSTIC_ONLY',
    });
    registry.register({
      object: instanced,
      visibility: 'BOTH',
      diagnosticMaterial: instancedMatDiag,
    });

    // Initial RENDERED mode
    expect(meshBoth.visible).toBe(true);
    expect(meshBoth.material).toBe(matRenderedBoth);
    expect(outline.visible).toBe(false);
    expect(meshRenderedOnly.visible).toBe(true);
    expect(meshDiagnosticOnly.visible).toBe(false);
    expect(instanced.material).toBe(instancedMatRendered);

    // Switch to DIAGNOSTIC mode
    registry.applyMode('DIAGNOSTIC');
    expect(meshBoth.visible).toBe(true);
    expect(meshBoth.material).toBe(matDiagnosticSwap);
    expect(outline.visible).toBe(true);
    expect(meshRenderedOnly.visible).toBe(false);
    expect(meshDiagnosticOnly.visible).toBe(true);
    expect(instanced.material).toBe(instancedMatDiag);

    // Switch back to RENDERED mode -> exact original material references restored
    registry.applyMode('RENDERED');
    expect(meshBoth.visible).toBe(true);
    expect(meshBoth.material).toBe(matRenderedBoth);
    expect(outline.visible).toBe(false);
    expect(meshRenderedOnly.visible).toBe(true);
    expect(meshDiagnosticOnly.visible).toBe(false);
    expect(instanced.material).toBe(instancedMatRendered);

    geo.dispose();
    outline.geometry.dispose();
    matRenderedBoth.dispose();
    matDiagnosticSwap.dispose();
    matRenderedOnly.dispose();
    matDiagnosticOnly.dispose();
    outlineMat.dispose();
    instancedMatRendered.dispose();
    instancedMatDiag.dispose();
  });
});
