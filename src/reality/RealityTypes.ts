export type RealityMode = 'RENDERED' | 'DIAGNOSTIC';

export type RealityVisibility = 'BOTH' | 'RENDERED_ONLY' | 'DIAGNOSTIC_ONLY';

export type RealityCollisionMode =
  | 'ALWAYS'
  | 'RENDERED_ONLY'
  | 'DIAGNOSTIC_ONLY'
  | 'ANCHOR_ACTIVATED';

export type RealityAudioCue =
  | 'reality:switch_diagnostic'
  | 'reality:switch_rendered'
  | 'reality:switch_rejected';

export interface RealityTransitionCheck {
  readonly allowed: boolean;
  readonly reason?: string;
}

export interface RealitySwitchResult {
  readonly switched: boolean;
  readonly previousMode: RealityMode;
  readonly currentMode: RealityMode;
  readonly rejectedReason?: string;
}
