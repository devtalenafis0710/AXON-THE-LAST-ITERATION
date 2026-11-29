export interface CinematicCreditsSection {
  readonly id: string;
  readonly heading: string;
  readonly items: readonly string[];
  readonly spacing?: 'standard' | 'wide';
}

export interface CinematicTitleCardConfig {
  readonly title: string;
  readonly subtitle: string;
  readonly tagline: string;
  readonly fadeInSeconds: number;
  readonly holdSeconds: number;
  readonly fadeOutSeconds: number;
}

export interface CinematicDeveloperRevealConfig {
  readonly heading: string;
  readonly names: readonly [string, string];
  readonly fadeInSeconds: number;
  readonly holdSeconds: number;
  readonly fadeOutSeconds: number;
}

export interface CinematicClosingCardConfig {
  readonly heading: string;
  readonly subheading: string;
  readonly fadeInSeconds: number;
}

export interface CinematicCreditsTimingConfig {
  readonly initialBlackFadeSeconds: number;
  readonly scrollDurationSeconds: number;
  readonly preRevealBlackSeconds: number;
  readonly paginatedPageSeconds: number;
}

export interface CinematicCreditsConfig {
  readonly titleCard: CinematicTitleCardConfig;
  readonly sections: readonly CinematicCreditsSection[];
  readonly developerReveal: CinematicDeveloperRevealConfig;
  readonly closingCard: CinematicClosingCardConfig;
  readonly timing: CinematicCreditsTimingConfig;
}

/**
 * Compute deterministic total nominal duration of the scrolling cinematic sequence
 * (~72.0s within the target 60-90s window, excluding indefinite Closing/Menu stay).
 */
export function computeNominalCreditsDurationSeconds(config: CinematicCreditsConfig): number {
  const titleDuration =
    config.titleCard.fadeInSeconds +
    config.titleCard.holdSeconds +
    config.titleCard.fadeOutSeconds;
  const revealDuration =
    config.developerReveal.fadeInSeconds +
    config.developerReveal.holdSeconds +
    config.developerReveal.fadeOutSeconds;
  return (
    config.timing.initialBlackFadeSeconds +
    titleDuration +
    config.timing.scrollDurationSeconds +
    config.timing.preRevealBlackSeconds +
    revealDuration +
    config.closingCard.fadeInSeconds
  );
}

export const CINEMATIC_CREDITS_CONFIG: CinematicCreditsConfig = {
  timing: {
    // 1.5s fade + 6.5s title + 52.0s scroll + 1.5s black + 9.2s reveal + 1.3s closing fade = 72.0s
    initialBlackFadeSeconds: 1.5,
    scrollDurationSeconds: 52.0,
    preRevealBlackSeconds: 1.5,
    paginatedPageSeconds: 5.5,
  },
  titleCard: {
    title: 'AXON',
    subtitle: 'THE LAST ITERATION',
    tagline: 'Every escape has happened before.',
    fadeInSeconds: 1.6,
    holdSeconds: 3.4,
    fadeOutSeconds: 1.5,
  },
  sections: [
    {
      id: 'a-game-by',
      heading: 'A GAME BY',
      items: ['Nafis Devtale', 'Keshiraj Dhamanse'],
      spacing: 'wide',
    },
    {
      id: 'game-design-development',
      heading: 'GAME DESIGN & DEVELOPMENT',
      items: [
        'Concept Development',
        'Gameplay Engineering',
        'World Architecture',
        'Interactive Systems',
      ],
    },
    {
      id: 'world-of-axon',
      heading: 'THE WORLD OF AXON',
      items: [
        'AETHERION',
        'NK-07',
        'EVE',
        'SENTINEL',
        'MASON',
        'PARADOX',
        'AXON',
      ],
    },
    {
      id: 'narrative-and-sound',
      heading: 'NARRATIVE & SOUND',
      items: [
        'Original Storytelling',
        'Character Dialogue',
        'Atmospheric Sound Design',
        'Adaptive Original Soundtrack',
      ],
    },
    {
      id: 'technology',
      heading: 'TECHNOLOGY',
      items: [
        'Three.js',
        'TypeScript',
        'Rapier 3D',
        'Vite',
        'Web Audio API',
      ],
    },
    {
      id: 'tools-and-ai',
      heading: 'DEVELOPMENT TOOLS & AI ASSISTANCE',
      items: [
        'Google Antigravity',
        'ChatGPT',
        'Kokoro-82M',
      ],
    },
    {
      id: 'third-party-notices',
      heading: 'THIRD-PARTY & ASSET ATTRIBUTIONS',
      items: [
        'Three.js — MIT License (© 2010–2026 three.js authors)',
        'Rapier 3D (@dimforge/rapier3d-compat) — Apache License 2.0 (© Dimforge contributors)',
        'Kokoro-82M v1.0 (hexgrad/Kokoro-82M) — Apache License 2.0 (Voice Model)',
        'Upstream Corpus Acknowledgements — Koniwa tnc (CC BY 3.0), SIWIS (CC BY 4.0)',
        'Original Adaptive Soundtrack — ORIGINAL-AXON-PROCEDURAL-SCORE-V1',
        '160 Procedural SFX, Procedural Materials & UI Vector Graphics',
      ],
    },
  ],
  developerReveal: {
    heading: 'DEVELOPED BY',
    names: ['Nafis Devtale', 'Keshiraj Dhamanse'],
    fadeInSeconds: 1.8,
    holdSeconds: 6.0,
    fadeOutSeconds: 1.4,
  },
  closingCard: {
    heading: 'THANK YOU FOR PLAYING',
    subheading: 'Reality remembers what you change.',
    fadeInSeconds: 1.3,
  },
};
