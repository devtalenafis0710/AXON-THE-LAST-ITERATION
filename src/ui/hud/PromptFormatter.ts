import type { ResolvedInputMode } from '../../player/input/InputTypes';

export interface TutorialDisplayInput {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
}

const TOUCH_TUTORIAL_COPY: Readonly<Record<string, { readonly title: string; readonly prompt: string }>> = {
  'tut-wasd-look': {
    title: 'Movement & Look',
    prompt: 'Use left joystick to move, drag right screen to look, and tap ACT on terminals.',
  },
  'tut-reality-shift': {
    title: 'UNRENDER Ability',
    prompt: 'Tap UNRENDER to reveal hidden structures, then tap again to conserve energy.',
  },
  'tut-interact-anchor': {
    title: 'Geometry Anchors',
    prompt: 'Activate UNRENDER near amber anchors, tap ACT to stabilize them, then return.',
  },
  'tut-energy-pulse': {
    title: 'Weapon & Aim',
    prompt: 'Tap FIRE to shoot, tap AIM for precision sights, and open MORE to reload.',
  },
  'tut-sprint-dash': {
    title: 'Mobility & Recovery',
    prompt: 'Use DASH to evade surges, CROUCH for low cover, and MORE -> HEAL to recover.',
  },
  'tut-warden-shield': {
    title: 'Warden Shields',
    prompt: 'Activate UNRENDER and stabilize the shield conduit with ACT to expose the target.',
  },
  'tut-glitch-stalker': {
    title: 'Dimensional Tracking',
    prompt: 'Match the stalker reality using UNRENDER before firing.',
  },
  'tut-core-sync': {
    title: 'Core Synchronization',
    prompt: 'Synchronize all three Guardian Core anchors during AXON’s final phase.',
  },
};

const DESKTOP_TUTORIAL_COPY: Readonly<Record<string, { readonly title: string; readonly prompt: string }>> = {
  'tut-wasd-look': {
    title: 'Movement & Look',
    prompt: 'Move with WASD, look with Mouse, Jump with Space, and interact with E.',
  },
  'tut-reality-shift': {
    title: 'UNRENDER Ability',
    prompt: 'Press Q to enter Diagnostic Mode, inspect hidden paths, and press Q again to conserve energy.',
  },
  'tut-interact-anchor': {
    title: 'Geometry Anchors',
    prompt: 'Use Q near amber anchors, press E to stabilize them, then return to Rendered Mode.',
  },
  'tut-energy-pulse': {
    title: 'Weapon & Aim',
    prompt: 'Fire with LMB, aim with RMB, reload with R, and resupply at Ammo Stations with E.',
  },
  'tut-sprint-dash': {
    title: 'Mobility & Recovery',
    prompt: 'Hold Shift to Sprint, Ctrl to Crouch, F to Phase Dash, and H for Vitality Recovery.',
  },
  'tut-warden-shield': {
    title: 'Warden Shields',
    prompt: 'Warden shields block frontal fire; activate their Diagnostic (Q) conduit with E.',
  },
  'tut-glitch-stalker': {
    title: 'Dimensional Tracking',
    prompt: 'Match the stalker reality with Q before striking.',
  },
  'tut-core-sync': {
    title: 'Core Synchronization',
    prompt: 'Stabilize all three Guardian Core anchors with E during AXON’s final phase.',
  },
};

/**
 * Format contextual interaction prompts cleanly for either Desktop (keyboard/mouse)
 * or Touch (on-screen controls) without displaying wrong keybindings on mobile.
 */
export function formatPromptForInputMode(rawPrompt: string, mode: ResolvedInputMode): string {
  if (mode === 'DESKTOP') {
    return rawPrompt;
  }
  return rawPrompt
    .replace(/\[E\]\s*/g, 'ACT · ')
    .replace(/\[Q\]/g, 'UNRENDER')
    .replace(/\[R\]/g, 'RELOAD')
    .replace(/\[H\]/g, 'HEAL')
    .replace(/\[F\]/g, 'DASH')
    .replace(/\[LMB\]/g, 'FIRE')
    .replace(/\[RMB\]/g, 'AIM')
    .replace(/\[SPACE\]/g, 'JUMP')
    .replace(/\[LEFT CTRL\]|\[CTRL\]/g, 'CROUCH')
    .replace(/\[WASD\]/g, 'Left Stick')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Return concise, human-readable tutorial title & prompt matched to active input mode. */
export function formatTutorialForInputMode(
  tutorial: TutorialDisplayInput,
  mode: ResolvedInputMode,
): { readonly title: string; readonly prompt: string } {
  const table = mode === 'TOUCH' ? TOUCH_TUTORIAL_COPY : DESKTOP_TUTORIAL_COPY;
  return table[tutorial.id] ?? {
    title: tutorial.title,
    prompt: formatPromptForInputMode(tutorial.prompt, mode),
  };
}
