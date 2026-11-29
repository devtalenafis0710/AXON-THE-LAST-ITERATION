import * as THREE from 'three';
import type { RealityMode, RealityVisibility } from './RealityTypes';

export interface RealityRenderDescriptor {
  readonly id?: string;
  readonly object: THREE.Object3D;
  readonly visibility: RealityVisibility;
  /** When true, keeps object hidden regardless of active RealityMode (e.g., unlocked barriers, disabled shields). */
  readonly hidden?: boolean;
  /** Pre-allocated material used in DIAGNOSTIC mode if this object swaps appearance. */
  readonly diagnosticMaterial?: THREE.Material | THREE.Material[];
  /** Optional wireframe/edge child overlay shown only in DIAGNOSTIC mode. */
  readonly diagnosticOutline?: THREE.Object3D;
}

export interface RealityRenderPatch {
  readonly visibility?: RealityVisibility;
  readonly hidden?: boolean;
  readonly renderedMaterial?: THREE.Material | THREE.Material[] | null;
  readonly diagnosticMaterial?: THREE.Material | THREE.Material[] | null;
  readonly diagnosticOutline?: THREE.Object3D | null;
}

interface InternalRenderEntry {
  readonly id: string | undefined;
  readonly object: THREE.Object3D;
  visibility: RealityVisibility;
  hidden: boolean;
  renderedMaterial: THREE.Material | THREE.Material[] | null;
  diagnosticMaterial: THREE.Material | THREE.Material[] | null;
  diagnosticOutline: THREE.Object3D | null;
}

function hasMaterialProperty(obj: THREE.Object3D): obj is THREE.Mesh {
  return 'material' in obj && (obj as THREE.Mesh).material !== undefined;
}

/**
 * Modular registry decoupling Three.js visual reality state from collision activation.
 * Swaps pre-allocated material variants and toggles visibility/outlines without
 * reconstructing meshes or recreating materials on reality switches.
 */
export class RealityRenderRegistry {
  private readonly entries: InternalRenderEntry[] = [];
  private readonly entriesById = new Map<string, InternalRenderEntry>();
  private activeMode: RealityMode = 'RENDERED';

  get count(): number {
    return this.entries.length;
  }

  get mode(): RealityMode {
    return this.activeMode;
  }

  /** Register a visual object (Mesh, InstancedMesh, LineSegments, or Group) as reality-aware. */
  register(descriptor: RealityRenderDescriptor): void {
    const renderedMaterial = hasMaterialProperty(descriptor.object)
      ? descriptor.object.material
      : null;

    const entryId = descriptor.id ?? (descriptor.object.name || undefined);
    const entry: InternalRenderEntry = {
      id: entryId,
      object: descriptor.object,
      visibility: descriptor.visibility,
      hidden: descriptor.hidden ?? false,
      renderedMaterial,
      diagnosticMaterial: descriptor.diagnosticMaterial ?? null,
      diagnosticOutline: descriptor.diagnosticOutline ?? null,
    };

    this.entries.push(entry);
    if (entryId) {
      this.entriesById.set(entryId, entry);
    }
    this.applyEntryState(entry, this.activeMode);
  }

  /** Dynamically update visibility or material variants for an anchor-controlled object. */
  updateEntry(id: string, patch: RealityRenderPatch): void {
    const entry = this.entriesById.get(id);
    if (!entry) return;

    if (patch.visibility !== undefined) {
      entry.visibility = patch.visibility;
    }
    if (patch.hidden !== undefined) {
      entry.hidden = patch.hidden;
    }
    if (patch.renderedMaterial !== undefined) {
      entry.renderedMaterial = patch.renderedMaterial;
    }
    if (patch.diagnosticMaterial !== undefined) {
      entry.diagnosticMaterial = patch.diagnosticMaterial;
    }
    if (patch.diagnosticOutline !== undefined) {
      entry.diagnosticOutline = patch.diagnosticOutline;
    }

    this.applyEntryState(entry, this.activeMode);
  }

  /** Apply the given RealityMode across all registered visual objects. */
  applyMode(mode: RealityMode): void {
    this.activeMode = mode;
    for (const entry of this.entries) {
      this.applyEntryState(entry, mode);
    }
  }

  /** Clear registered references (disposal of GPU assets remains owned by builders). */
  clear(): void {
    this.entries.length = 0;
    this.entriesById.clear();
    this.activeMode = 'RENDERED';
  }

  private applyEntryState(entry: InternalRenderEntry, mode: RealityMode): void {
    const isDiagnostic = mode === 'DIAGNOSTIC';

    if (entry.hidden || entry.object.userData.__regionHidden === true) {
      entry.object.visible = false;
      entry.object.userData.__realityVisible = !entry.hidden && (
        entry.visibility === 'BOTH' ||
        (entry.visibility === 'RENDERED_ONLY' ? !isDiagnostic : isDiagnostic)
      );
    } else {
      let realityVisible = true;
      switch (entry.visibility) {
        case 'BOTH':
          realityVisible = true;
          break;
        case 'RENDERED_ONLY':
          realityVisible = !isDiagnostic;
          break;
        case 'DIAGNOSTIC_ONLY':
          realityVisible = isDiagnostic;
          break;
      }
      entry.object.userData.__realityVisible = realityVisible;
      entry.object.visible = realityVisible;
    }

    if (hasMaterialProperty(entry.object)) {
      if (isDiagnostic && entry.diagnosticMaterial) {
        entry.object.material = entry.diagnosticMaterial;
      } else if (entry.renderedMaterial) {
        entry.object.material = entry.renderedMaterial;
      }
    }

    if (entry.diagnosticOutline) {
      entry.diagnosticOutline.visible = isDiagnostic && entry.object.visible;
    }
  }
}
