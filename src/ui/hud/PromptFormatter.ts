import type { ResolvedInputMode } from '../../player/input/InputTypes';
import {
  DEFAULT_DESKTOP_KEYBINDINGS,
  getMovementGroupLabel,
  getPrimaryBindingLabel,
  type DesktopBindableActionId,
  type DesktopKeybindingMap,
} from '../../player/input/KeybindingConfig';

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
    prompt: 'Move with [WASD], look with Mouse, Jump with [SPACE], and interact with [E].',
  },
  'tut-reality-shift': {
    title: 'UNRENDER Ability',
    prompt: 'Press [Q] to enter Diagnostic Mode, inspect hidden paths, and press [Q] again to conserve energy.',
  },
  'tut-interact-anchor': {
    title: 'Geometry Anchors',
    prompt: 'Use [Q] near amber anchors, press [E] to stabilize them, then return to Rendered Mode.',
  },
  'tut-energy-pulse': {
    title: 'Weapon & Aim',
    prompt: 'Fire with [LMB], aim with [RMB], reload with [R], and resupply at Ammo Stations with [E].',
  },
  'tut-sprint-dash': {
    title: 'Mobility & Recovery',
    prompt: 'Hold [SHIFT] to Sprint, [CTRL] to Crouch, [F] to Phase Dash, and [H] for Vitality Recovery.',
  },
  'tut-warden-shield': {
    title: 'Warden Shields',
    prompt: 'Warden shields block frontal fire; activate their Diagnostic ([Q]) conduit with [E].',
  },
  'tut-glitch-stalker': {
    title: 'Dimensional Tracking',
    prompt: 'Match the stalker reality with [Q] before striking.',
  },
  'tut-core-sync': {
    title: 'Core Synchronization',
    prompt: 'Stabilize all three Guardian Core anchors with [E] during AXON’s final phase.',
  },
};

const TOKEN_ACTION_MAP: Readonly<Record<string, DesktopBindableActionId | 'MOVEMENT_GROUP'>> = {
  '[E]': 'INTERACT',
  '[Q]': 'UNRENDER',
  '[R]': 'RELOAD',
  '[H]': 'HEAL',
  '[F]': 'PHASE_DASH',
  '[LMB]': 'PRIMARY_FIRE',
  '[RMB]': 'SECONDARY_AIM',
  '[SPACE]': 'JUMP',
  '[LEFT CTRL]': 'CROUCH',
  '[CTRL]': 'CROUCH',
  '[SHIFT]': 'SPRINT',
  '[1]': 'WEAPON_SLOT_1',
  '[2]': 'WEAPON_SLOT_2',
  '[ESC]': 'PAUSE',
  '[WASD]': 'MOVEMENT_GROUP',
};

const TOKEN_REGEX =
  /\[(E|Q|R|H|F|LMB|RMB|SPACE|LEFT CTRL|CTRL|SHIFT|WASD|1|2|ESC)\]/g;

/**
 * Format contextual interaction prompts cleanly for either Desktop (configured keybindings)
 * or Touch (on-screen controls) using single-pass replacement to avoid double-substitution.
 */
export function formatPromptForInputMode(
  rawPrompt: string,
  mode: ResolvedInputMode,
  keybindings: DesktopKeybindingMap = DEFAULT_DESKTOP_KEYBINDINGS,
): string {
  if (mode === 'DESKTOP') {
    if (keybindings === DEFAULT_DESKTOP_KEYBINDINGS) {
      return rawPrompt;
    }
    return rawPrompt.replace(TOKEN_REGEX, (match) => {
      const mapping = TOKEN_ACTION_MAP[match];
      if (!mapping) return match;
      if (mapping === 'MOVEMENT_GROUP') {
        return `[${getMovementGroupLabel(keybindings)}]`;
      }
      if (
        match === '[LEFT CTRL]' &&
        keybindings.CROUCH[0] === DEFAULT_DESKTOP_KEYBINDINGS.CROUCH[0] &&
        keybindings.CROUCH[1] === DEFAULT_DESKTOP_KEYBINDINGS.CROUCH[1]
      ) {
        return match;
      }
      return `[${getPrimaryBindingLabel(keybindings, mapping)}]`;
    });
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
    .replace(/\[SHIFT\]/g, 'SPRINT')
    .replace(/\[WASD\]/g, 'Left Stick')
    .replace(/\[ESC\]/g, 'PAUSE')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Return concise, human-readable tutorial title & prompt matched to active input mode & bindings. */
export function formatTutorialForInputMode(
  tutorial: TutorialDisplayInput,
  mode: ResolvedInputMode,
  keybindings: DesktopKeybindingMap = DEFAULT_DESKTOP_KEYBINDINGS,
): { readonly title: string; readonly prompt: string } {
  if (mode === 'TOUCH') {
    return (
      TOUCH_TUTORIAL_COPY[tutorial.id] ?? {
        title: tutorial.title,
        prompt: formatPromptForInputMode(tutorial.prompt, 'TOUCH', keybindings),
      }
    );
  }

  const base = DESKTOP_TUTORIAL_COPY[tutorial.id];
  if (!base) {
    return {
      title: tutorial.title,
      prompt: formatPromptForInputMode(tutorial.prompt, 'DESKTOP', keybindings),
    };
  }
  return {
    title: base.title,
    prompt: base.prompt.replace(TOKEN_REGEX, (match) => {
      const mapping = TOKEN_ACTION_MAP[match];
      if (!mapping) return match;
      return mapping === 'MOVEMENT_GROUP'
        ? getMovementGroupLabel(keybindings)
        : getPrimaryBindingLabel(keybindings, mapping);
    }),
  };
}
