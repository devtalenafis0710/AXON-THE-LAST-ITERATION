import type { AbilityAudioCue } from '../abilities/AbilityTypes';
import type {
  AnchorAudioCue,
  AnchorActionType,
  AnchorLifecycleState,
  AnchorTargetInfo,
} from '../anchors/AnchorTypes';
import type { StructureTransformActionType } from '../bosses/arena/ArenaStructureTypes';
import type {
  BossAudioCue,
  BossId,
  BossLifecycleState,
  DimensionalAlignmentState,
  GuardianCoreId,
} from '../bosses/BossTypes';
import type {
  CombatAudioCue,
  DamageResult,
  EntityCategory,
  RealityVulnerabilityPolicy,
} from '../combat/CombatTypes';
import type { HealthChangedPayload } from '../combat/HealthComponent';
import type { EnemyAudioCue, EnemyClassId, EnemyStateId } from '../enemies/EnemyTypes';
import type { PuzzleAudioCue, PuzzleProgress, PuzzleState } from '../puzzles/PuzzleTypes';
import type {
  CausalBackupPowerState,
  CausalCircuitCondition,
  CausalGridCondition,
  CausalMachineryState,
  CausalOutcomeKind,
  CausalitySnapshot,
  CausalityTargetInfo,
} from '../causality/CausalityTypes';
import type { RealityAudioCue, RealityMode } from '../reality/RealityTypes';
import type {
  UnrenderPowerStationTargetInfo,
  UnrenderSnapshot,
  UnrenderState,
} from '../reality/UnrenderTypes';
import type {
  CampaignAudioCue,
  CampaignStoryTriggerId,
  ChapterId,
} from '../campaign/CampaignTypes';
import type {
  CommunicationChannel,
  NarrativeAudioCue,
  NarrativeDiscoveryFlag,
  NarrativeSpeakerId,
} from '../narrative/NarrativeTypes';
import type {
  AdaptiveMusicStateHint,
  AudioChannelId,
  AudioSettingsSnapshot,
} from '../audio/AudioTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { InputModePreference, ResolvedInputMode } from '../player/input/InputTypes';
import type { CampaignChapterId, WorldAmbienceCue, WorldRegionId } from '../world/WorldTypes';
import type {
  WeaponId,
  WeaponReloadCancelReason,
  WeaponState,
} from '../weapons/WeaponTypes';

export type GameState = 'BOOT' | 'READY' | 'PLAYING' | 'PAUSED' | 'DEFEATED' | 'COMPLETED' | 'ERROR';

export type StoryTriggerId =
  | 'axon:chamber_entered'
  | 'axon:introduction'
  | 'axon:phase_creator'
  | 'axon:phase_architect'
  | 'axon:phase_unrendered'
  | 'axon:phase_last_iteration'
  | 'axon:core_sync_access'
  | 'axon:core_sync_form'
  | 'axon:core_sync_continuity'
  | 'axon:core_overload_ready'
  | 'axon:core_overload_activated'
  | 'axon:defeated'
  | 'axon:finale_conclusion';

export interface EngineEventMap {
  'state:changed': { from: GameState; to: GameState };
  'engine:error': { message: string; error?: unknown };
  'player:grounded': { grounded: boolean };
  'player:jumped': { takeoffVelocityY: number; coyoteUsed: boolean };
  'player:landed': { impactSpeed: number; heavy: boolean };
  'player:crouchChanged': { crouched: boolean };
  'player:standBlocked': { reason: string };
  'weapon:fired': {
    weaponId: WeaponId;
    magazineRemaining: number;
    reserveRemaining: number;
    isAiming: boolean;
    impactPoint: Vec3Tuple;
    hitTargetId: string | null;
  };
  'weapon:empty': { weaponId: WeaponId; reserveRemaining: number };
  'weapon:reloadStarted': {
    weaponId: WeaponId;
    durationSeconds: number;
    magazine: number;
    reserve: number;
  };
  'weapon:reloadCompleted': {
    weaponId: WeaponId;
    loadedRounds: number;
    magazine: number;
    reserve: number;
  };
  'weapon:reloadCancelled': { weaponId: WeaponId; reason: WeaponReloadCancelReason };
  'weapon:switched': { fromWeaponId: WeaponId; toWeaponId: WeaponId };
  'weapon:unlocked': {
    weaponId: WeaponId;
    displayName: string;
    source: 'ARMORY_CLAIM' | 'SENTINEL_FALLBACK' | 'CHECKPOINT';
  };
  'weapon:ammoChanged': {
    weaponId: WeaponId;
    magazine: number;
    magazineCapacity: number;
    reserve: number;
    maxReserve: number;
  };
  'weapon:aimChanged': { weaponId: WeaponId; aiming: boolean };
  'weapon:stateChanged': { weaponId: WeaponId; from: WeaponState; to: WeaponState };
  'ammo:pickedUp': {
    stationId: string;
    stationName: string;
    handgunAdded: number;
    rifleAdded: number;
  };
  'terminal:activated': {
    terminalId: string;
    displayName: string;
    regionId: WorldRegionId;
    effectDescription: string;
  };
  'healing:started': { chargesRemaining: number; maxCharges: number; durationSeconds: number };
  'healing:completed': {
    restoredHealth: number;
    chargesRemaining: number;
    maxCharges: number;
  };
  'healing:interrupted': { reason: string; chargesRemaining: number; maxCharges: number };
  'healing:chargesChanged': { charges: number; maxCharges: number };
  'healing:stationRefilled': {
    stationId: string;
    stationName: string;
    charges: number;
    maxCharges: number;
  };
  'input:pointerlock': { locked: boolean };
  'input:sensitivity': { sensitivity: number };
  'input:modeChanged': {
    from: ResolvedInputMode;
    to: ResolvedInputMode;
    preference: InputModePreference;
  };
  'tutorial:reset': Record<string, never>;
  'reality:changed': { from: RealityMode; to: RealityMode };
  'reality:transitionRejected': {
    current: RealityMode;
    attempted: RealityMode;
    reason: string;
  };
  'unrender:stateChanged': {
    from: UnrenderState;
    to: UnrenderState;
    snapshot: UnrenderSnapshot;
  };
  'unrender:energyChanged': {
    energy: number;
    maxEnergy: number;
    normalized: number;
    drainPerSecond: number;
  };
  'unrender:lowEnergy': {
    energy: number;
    threshold: number;
    estimatedSecondsRemaining: number;
  };
  'unrender:criticalEnergy': {
    energy: number;
    threshold: number;
    estimatedSecondsRemaining: number;
  };
  'unrender:depleted': {
    safeReturnPending: boolean;
  };
  'unrender:safeReturnPending': {
    reason: string;
  };
  'unrender:safeReturnCompleted': {
    state: UnrenderState;
  };
  'unrender:rechargeStarted': {
    stationId: string;
    stationLabel: string;
    durationSeconds: number;
  };
  'unrender:rechargeCompleted': {
    stationId: string;
    stationLabel: string;
    energy: number;
  };
  'unrender:rechargeCancelled': {
    stationId: string;
    reason: string;
  };
  'unrender:emergencySurge': {
    amount: number;
    energy: number;
    source: 'BOSS_PHASE' | 'BOSS_EMERGENCY_CAPACITOR';
  };
  'unrender:stationTargeted': UnrenderPowerStationTargetInfo | null;
  'causality:terminalTargeted': CausalityTargetInfo | null;
  'causality:terminalActivated': {
    terminalId: string;
    circuitCondition: CausalCircuitCondition;
    activationCount: number;
  };
  'causality:powerTransferred': {
    target: 'MAIN' | 'BACKUP';
    faultDetected: boolean;
    gridCondition: CausalGridCondition;
  };
  'causality:circuitResolved': {
    circuitCondition: CausalCircuitCondition;
    source: 'ANCHOR_REPAIR' | 'SYSTEM_VALIDATION';
  };
  'causality:powerIsolated': {
    reason: string;
    gridCondition: CausalGridCondition;
  };
  'causality:backupActivated': {
    backupPowerState: CausalBackupPowerState;
    emergencyRechargeAvailable: boolean;
  };
  'causality:machineryChanged': {
    mainMachineryState: CausalMachineryState;
    shuttleOperational: boolean;
    backupPistonActive: boolean;
  };
  'causality:routeChanged': {
    route: 'MAIN' | 'MAINTENANCE';
    accessible: boolean;
  };
  'causality:objectiveResolved': {
    objectiveId: string;
    outcome: CausalOutcomeKind;
  };
  'causality:stateChanged': {
    snapshot: CausalitySnapshot;
  };
  'anchor:targeted': AnchorTargetInfo | null;
  'anchor:stateChanged': {
    anchorId: string;
    from: AnchorLifecycleState;
    to: AnchorLifecycleState;
  };
  'anchor:activated': {
    anchorId: string;
    displayName: string;
    actionType: AnchorActionType;
    targetIds: readonly string[];
  };
  'anchor:activationRejected': {
    anchorId: string;
    reason: string;
  };
  'anchor:actionCompleted': {
    anchorId: string;
    actionType: AnchorActionType;
    targetIds: readonly string[];
  };
  'puzzle:started': { puzzleId: string; name: string };
  'puzzle:progressChanged': {
    puzzleId: string;
    state: PuzzleState;
    progress: PuzzleProgress;
  };
  'puzzle:completed': { puzzleId: string; name: string };
  'puzzle:reset': { puzzleId: string };
  'dash:started': { direction: Vec3Tuple; duration: number; distance: number };
  'dash:ended': { distanceMoved: number; obstructed: boolean };
  'dash:blocked': { reason: string };
  'dash:cooldownStarted': { duration: number };
  'dash:ready': Record<string, never>;
  'combat:pulseFired': {
    origin: Vec3Tuple;
    direction: Vec3Tuple;
    impactPoint: Vec3Tuple;
    hitTargetId: string | null;
    reality: RealityMode;
    weaponId?: WeaponId;
  };
  'combat:hit': DamageResult;
  'combat:miss': { impactPoint: Vec3Tuple; hitGeometry: boolean };
  'combat:damageApplied': DamageResult;
  'combat:damageBlocked': DamageResult;
  'combat:weakPointHit': {
    targetId: string;
    appliedDamage: number;
    multiplier: number;
    impactPoint: Vec3Tuple;
  };
  'combat:shieldDisabled': { targetId: string; anchorId: string };
  'combat:targetDestroyed': {
    targetId: string;
    displayName: string;
    category: EntityCategory;
    position: Vec3Tuple;
  };
  'combat:playerDamaged': {
    sourceId: string;
    amount: number;
    remainingHealth: number;
    maxHealth: number;
    blockedByImmunity: boolean;
  };
  'combat:playerDefeated': { sourceId: string };
  'combat:calibrationProgress': { destroyed: number; total: number; completed: boolean };
  'combat:calibrationCompleted': { totalTargets: number };
  'health:changed': HealthChangedPayload;
  'enemy:spawned': {
    enemyId: string;
    classId: EnemyClassId;
    encounterId: string;
    position: Vec3Tuple;
  };
  'enemy:detected': {
    enemyId: string;
    classId: EnemyClassId;
    playerPosition: Vec3Tuple;
  };
  'enemy:stateChanged': {
    enemyId: string;
    from: EnemyStateId;
    to: EnemyStateId;
  };
  'enemy:attackStarted': { enemyId: string; classId: EnemyClassId };
  'enemy:attackCompleted': { enemyId: string; classId: EnemyClassId };
  'enemy:damaged': { enemyId: string; damageResult: DamageResult };
  'enemy:shieldDisabled': { enemyId: string; anchorId: string };
  'enemy:realityChanged': { enemyId: string; from: RealityMode; to: RealityMode };
  'enemy:defeated': {
    enemyId: string;
    classId: EnemyClassId;
    encounterId: string;
    position: Vec3Tuple;
  };
  'enemy:removed': { enemyId: string; encounterId: string };
  'encounter:started': { encounterId: string; name: string; totalEnemies: number };
  'encounter:progressChanged': {
    encounterId: string;
    name: string;
    remainingEnemies: number;
    totalEnemies: number;
  };
  'encounter:completed': { encounterId: string; name: string };
  'encounter:reset': { encounterId: string };
  'boss:started': { bossId: BossId; displayName: string; title: string };
  'boss:introductionStarted': { bossId: BossId; displayName: string; title: string };
  'boss:introductionCompleted': { bossId: BossId };
  'boss:stateChanged': {
    bossId: BossId;
    from: BossLifecycleState;
    to: BossLifecycleState;
  };
  'boss:phaseChanged': {
    bossId: BossId;
    fromPhase: number;
    toPhase: number;
    phaseName: string;
  };
  'boss:healthChanged': {
    bossId: BossId;
    currentHealth: number;
    maxHealth: number;
    phaseIndex: number;
  };
  'boss:abilityStarted': { bossId: BossId; abilityId: string; phaseIndex: number };
  'boss:abilityCompleted': { bossId: BossId; abilityId: string; phaseIndex: number };
  'boss:shieldChanged': {
    bossId: BossId;
    active: boolean;
    anchorId: string | null;
  };
  'boss:staggered': { bossId: BossId; duration: number };
  'boss:defeated': {
    bossId: BossId;
    displayName: string;
    coreId: GuardianCoreId | null;
    coreDropPosition: Vec3Tuple;
  };
  'boss:completed': { bossId: BossId };
  'boss:reset': { bossId: BossId };
  'boss:checkpointCreated': { bossId: BossId; arenaId: string };
  'boss:checkpointRestored': { bossId: BossId; arenaId: string };
  'guardianCore:available': {
    coreId: GuardianCoreId;
    bossId: BossId;
    displayName: string;
    position: Vec3Tuple;
  };
  'guardianCore:collected': {
    coreId: GuardianCoreId;
    bossId: BossId;
    displayName: string;
  };
  'arena:reconstructionStarted': {
    arenaId: string;
    bossId: string;
    configurationId: string;
  };
  'arena:structureTransformStarted': {
    arenaId: string;
    structureId: string;
    actionType: StructureTransformActionType;
  };
  'arena:structureTransformCompleted': {
    arenaId: string;
    structureId: string;
  };
  'arena:structureTransformBlocked': {
    arenaId: string;
    structureId: string;
    reason: string;
  };
  'arena:configurationChanged': {
    arenaId: string;
    configurationId: string;
    displayName: string;
  };
  'boss:structuralObjectiveChanged': {
    bossId: BossId;
    objectiveId: string;
    displayName: string;
    completedSteps: number;
    totalSteps: number;
    completed: boolean;
  };
  'boss:structuralObjectiveCompleted': {
    bossId: BossId;
    objectiveId: string;
    phaseIndex: number;
    displayName: string;
  };
  'boss:dimensionalStateChanged': {
    bossId: BossId;
    from: DimensionalAlignmentState;
    to: DimensionalAlignmentState;
    vulnerableReality: RealityMode | 'BOTH' | 'NONE';
  };
  'boss:vulnerabilityChanged': {
    bossId: BossId;
    policy: RealityVulnerabilityPolicy;
    shieldActive: boolean;
  };
  'boss:echoCreated': {
    echoId: string;
    parentBossId: BossId;
    reality: RealityMode;
    position: Vec3Tuple;
  };
  'boss:echoRemoved': {
    echoId: string;
    parentBossId: BossId;
    reason: 'EXPIRED' | 'PHASE_ENDED' | 'DEFEATED' | 'RESET';
  };
  'boss:continuityObjectiveChanged': {
    bossId: BossId;
    objectiveId: string;
    displayName: string;
    completedSteps: number;
    totalSteps: number;
    completed: boolean;
  };
  'boss:continuityObjectiveCompleted': {
    bossId: BossId;
    objectiveId: string;
    phaseIndex: number;
    displayName: string;
  };
  'boss:convergenceStarted': { bossId: BossId };
  'boss:convergenceCompleted': { bossId: BossId };
  'guardianCore:allCollected': {
    coreIds: readonly GuardianCoreId[];
  };
  'progression:centralCoreAuthorized': {
    coreIds: readonly GuardianCoreId[];
    gatewayId: string;
  };
  'boss:finalPhaseStarted': {
    bossId: BossId;
    phaseIndex: number;
    phaseName: string;
  };
  'guardianCore:synchronizationStarted': {
    stationId: string;
    coreId: GuardianCoreId;
    bossId: BossId;
  };
  'guardianCore:synchronized': {
    stationId: string;
    coreId: GuardianCoreId;
    synchronizedCount: number;
    totalCount: number;
  };
  'guardianCore:synchronizationCompleted': {
    bossId: BossId;
    synchronizedCount: number;
  };
  'coreOverload:ready': {
    bossId: BossId;
    terminalId: string;
  };
  'coreOverload:activated': {
    bossId: BossId;
    terminalId: string;
  };
  'coreOverload:completed': {
    bossId: BossId;
  };
  'game:completed': {
    bossId: BossId;
    collectedCores: readonly GuardianCoreId[];
    iterationComplete: true;
  };
  'story:finaleRequested': {
    trigger: StoryTriggerId;
    bossId: BossId;
    phaseIndex?: number;
    coreId?: GuardianCoreId;
    stationId?: string;
  };
  'world:regionEntered': {
    regionId: WorldRegionId;
    previousRegionId: WorldRegionId | null;
    chapter: CampaignChapterId;
    displayName: string;
  };
  'world:regionExited': {
    regionId: WorldRegionId;
    nextRegionId: WorldRegionId | null;
    chapter: CampaignChapterId;
  };
  'world:regionChanged': {
    from: WorldRegionId | null;
    to: WorldRegionId;
    chapter: CampaignChapterId;
    displayName: string;
    ambienceCue: WorldAmbienceCue;
  };
  'campaign:started': {
    sessionId: string;
    chapterId: ChapterId;
  };
  'campaign:reset': {
    sessionId: string;
  };
  'campaign:completed': {
    sessionId: string;
    completedChapters: readonly ChapterId[];
    collectedCores: readonly GuardianCoreId[];
  };
  'chapter:available': {
    sessionId: string;
    chapterId: ChapterId;
    title: string;
  };
  'chapter:started': {
    sessionId: string;
    chapterId: ChapterId;
    chapterIndex: number;
    title: string;
    subtitle: string;
  };
  'chapter:completed': {
    sessionId: string;
    chapterId: ChapterId;
    nextChapterId: ChapterId | null;
    title: string;
  };
  'objective:activated': {
    sessionId: string;
    chapterId: ChapterId;
    objectiveId: string;
    title: string;
    required: boolean;
  };
  'objective:progressChanged': {
    sessionId: string;
    chapterId: ChapterId;
    objectiveId: string;
    progress: number;
    total: number;
    label?: string;
  };
  'objective:completed': {
    sessionId: string;
    chapterId: ChapterId;
    objectiveId: string;
    title: string;
    required: boolean;
  };
  'tutorial:started': {
    sessionId: string;
    chapterId: ChapterId;
    tutorialId: string;
    title: string;
    prompt: string;
  };
  'tutorial:completed': {
    sessionId: string;
    chapterId: ChapterId;
    tutorialId: string;
  };
  'campaign:checkpointCreated': {
    sessionId: string;
    checkpointId: string;
    chapterId: ChapterId;
    label: string;
  };
  'campaign:checkpointRestored': {
    sessionId: string;
    checkpointId: string;
    chapterId: ChapterId;
  };
  'campaign:gateAuthorized': {
    sessionId: string;
    gateId: string;
    barrierId: string;
    chapterId: ChapterId;
    bossId: BossId;
  };
  'story:campaignTrigger': {
    sessionId: string;
    triggerId: CampaignStoryTriggerId;
    chapterId: ChapterId;
    locationId?: string;
  };
  'narrative:started': {
    sessionId: string;
  };
  'narrative:discoveryRecorded': {
    flag: NarrativeDiscoveryFlag;
    chapterId: ChapterId;
  };
  'narrative:sequenceQueued': {
    sequenceId: string;
    channel: CommunicationChannel;
    chapterId: ChapterId;
  };
  'narrative:sequenceStarted': {
    sequenceId: string;
    channel: CommunicationChannel;
    chapterId: ChapterId;
  };
  'narrative:sequenceCompleted': {
    sequenceId: string;
    channel: CommunicationChannel;
    chapterId: ChapterId;
  };
  'dialogue:lineStarted': {
    lineId: string;
    sequenceId: string;
    speaker: NarrativeSpeakerId;
    speakerLabel: string;
    channel: CommunicationChannel;
    text: string;
    subtitleSegments: readonly string[];
    durationSeconds: number;
    voiceAssetId: string;
    chapterId: ChapterId;
  };
  'dialogue:lineCompleted': {
    lineId: string;
    sequenceId: string;
    speaker: NarrativeSpeakerId;
  };
  'dialogue:lineInterrupted': {
    lineId: string;
    sequenceId: string;
    speaker: NarrativeSpeakerId;
    reason: 'preempted' | 'skipped' | 'reset';
  };
  'archive:discovered': {
    archiveId: string;
    title: string;
    speaker: NarrativeSpeakerId;
    chapterId: ChapterId;
    discoveredCount: number;
    totalCount: number;
  };
  'archive:opened': {
    archiveId: string;
    title: string;
    speaker: NarrativeSpeakerId;
    chapterId: ChapterId;
    replayed: boolean;
  };
  'archive:closed': {
    archiveId: string;
  };
  'narrative:endingStarted': {
    beatCount: number;
  };
  'narrative:endingCompleted': {
    skipped: boolean;
  };
  'credits:started': {
    source: 'CAMPAIGN_COMPLETION' | 'MAIN_MENU';
    reducedMotion: boolean;
  };
  'credits:pauseChanged': {
    paused: boolean;
  };
  'credits:completed': {
    source: 'CAMPAIGN_COMPLETION' | 'MAIN_MENU';
    skipped: boolean;
  };
  'narrative:reset': {
    mode: 'full' | 'boss-checkpoint';
  };
  'audio:cue': {
    cue:
      | RealityAudioCue
      | AnchorAudioCue
      | PuzzleAudioCue
      | AbilityAudioCue
      | CombatAudioCue
      | EnemyAudioCue
      | BossAudioCue
      | CampaignAudioCue
      | NarrativeAudioCue;
  };
  'audio:initialized': {
    sampleRate: number;
    available: boolean;
  };
  'audio:availabilityChanged': {
    available: boolean;
    state: 'UNINITIALIZED' | 'RUNNING' | 'SUSPENDED' | 'UNAVAILABLE' | 'DISPOSED';
  };
  'audio:settingsChanged': {
    settings: AudioSettingsSnapshot;
  };
  'audio:playbackStarted': {
    soundId: string;
    channel: AudioChannelId;
    ownerId?: string | undefined;
    instanceId: number;
    spatial: boolean;
  };
  'audio:playbackCompleted': {
    soundId: string;
    channel: AudioChannelId;
    ownerId?: string | undefined;
    instanceId: number;
  };
  'audio:playbackInterrupted': {
    soundId: string;
    channel: AudioChannelId;
    ownerId?: string | undefined;
    instanceId: number;
    reason: 'evicted' | 'stopped' | 'reset' | 'owner-cleared';
  };
  'audio:adaptiveStateHint': {
    hint: AdaptiveMusicStateHint;
    bossId?: BossId | undefined;
    phaseIndex?: number | undefined;
  };
  'voice:loadingStarted': {
    lineId: string;
    voiceAssetId: string;
    speakerId: NarrativeSpeakerId;
    assetPath: string;
  };
  'voice:ready': {
    lineId: string;
    voiceAssetId: string;
    actualDurationSeconds: number;
    fromCache: boolean;
  };
  'voice:playbackStarted': {
    lineId: string;
    voiceAssetId: string;
    speakerId: NarrativeSpeakerId;
    playbackInstanceId: number;
    sequenceId: string;
    sessionId: string;
    actualDurationSeconds: number;
    offsetSeconds: number;
  };
  'voice:playbackPaused': {
    lineId: string;
    playbackInstanceId: number;
    offsetSeconds: number;
  };
  'voice:playbackResumed': {
    lineId: string;
    playbackInstanceId: number;
    offsetSeconds: number;
  };
  'voice:playbackCompleted': {
    lineId: string;
    voiceAssetId: string;
    playbackInstanceId: number;
  };
  'voice:playbackInterrupted': {
    lineId: string;
    voiceAssetId: string;
    playbackInstanceId: number;
    reason: 'preempted' | 'skipped' | 'paused' | 'reset' | 'replaced';
  };
  'voice:playbackUnavailable': {
    lineId: string;
    voiceAssetId: string;
    reason: 'missing' | 'decode_failed' | 'audio_unavailable' | 'stale_request';
  };
  'audio:dialogueDuckingChanged': {
    active: boolean;
    ambienceGain: number;
    musicGain: number;
    sfxGain: number;
  };
  'music:stateChanged': {
    from: string;
    to: string;
    cueId: string | null;
    reason: string;
  };
  'music:cueStarted': {
    cueId: string;
    title: string;
    bpm: number;
    stemIds: readonly string[];
    startAudioTime: number;
  };
  'music:transitionScheduled': {
    fromCueId: string | null;
    toCueId: string;
    scheduledAudioTime: number;
    beatAligned: boolean;
  };
  'music:transitionCompleted': {
    cueId: string;
    state: string;
  };
  'music:unavailable': {
    cueId: string;
    reason: 'audio_unavailable' | 'missing' | 'decode_failed' | 'stale_request';
  };
}

export type EventListener<T> = (payload: T) => void;

/**
 * Lightweight, strictly-typed publish-subscribe event bus with safe iteration
 * and deterministic cleanup for decoupled engine subsystems.
 */
export class TypedEventBus<Events extends object = EngineEventMap> {
  private readonly listeners = new Map<keyof Events, Set<EventListener<never>>>();

  /** Register a listener and receive an unsubscribe callback. */
  on<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as EventListener<never>);
    return () => {
      this.off(event, listener);
    };
  }

  /** Register a listener invoked at most once for the next matching event. */
  once<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      listener(payload);
    });
    return unsubscribe;
  }

  /** Remove a specific listener from an event channel. */
  off<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(listener as EventListener<never>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  /** Emit an event synchronously to a snapshot of current subscribers. */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;

    const snapshot = Array.from(set) as Array<EventListener<Events[K]>>;
    for (const listener of snapshot) {
      listener(payload);
    }
  }

  /** Return the active subscriber count for a given event key. */
  listenerCount<K extends keyof Events>(event: K): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  /** Clear listeners for one event key or all channels. */
  clear(event?: keyof Events): void {
    if (event !== undefined) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.clear();
  }
}
