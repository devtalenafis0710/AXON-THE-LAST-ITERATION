# Documentation Index — AXON: THE LAST ITERATION

Complete directory of player guides, game design records, special mechanism documentation, technical architecture, QA reports, and historical development milestones.

---

## Player Guides
- [Player Guide](./PLAYER_GUIDE.md) — Core loop, controls, UNRENDER usage, Causality Protocol overview, combat, and difficulty modes
- [Accessibility Guide](./ACCESSIBILITY_GUIDE.md) — Subtitles, high contrast, reduced motion/shake/flash, Hold/Toggle Crouch, Invert-Y
- [Graphics Settings Guide](./GRAPHICS_SETTINGS.md) — Presets (`LOW`–`ULTRA`), render scaling, shadow quality, FOV

## Gameplay Design
- [Game Design Document](./GAME_DESIGN_DOCUMENT.md) — High-concept pillars, cast overview, dual-reality loop, and feature summary
- [Gameplay Mechanics](./GAMEPLAY_MECHANICS.md) — Movement, jumping, crouching, weapons, Vitality Recovery, UNRENDER, and Geometry Anchors
- [Level Design](./LEVEL_DESIGN.md) — Five interconnected sectors (`Awakening` through `Central Core`), terminals, crates, and energy stations
- [Difficulty Configuration](./DIFFICULTY_CONFIGURATION.md) — `STORY`, `STANDARD`, and `HARD` multipliers including UNRENDER drain rates
- [Gameplay Balancing](./GAMEPLAY_BALANCING.md) — Combat, weapon damage, health/recovery, boss HP, and energy parameters
- [Enemy and Boss Design](./ENEMY_AND_BOSS_DESIGN.md) — `FRAGMENT`, `WARDEN`, `GLITCH_STALKER`, and 4 multi-phase Guardians
- [Character Design](./CHARACTER_DESIGN.md) & [Story Bible](./STORY_BIBLE.md) *(contains campaign narrative & ending details)*
- [Campaign Content Inventory](./CAMPAIGN_CONTENT_INVENTORY.md) & [Dialogue Script](./DIALOGUE_SCRIPT.md) & [Narrative Trigger Map](./NARRATIVE_TRIGGER_MAP.md)

## Technical Architecture
- [Technical Architecture](./TECHNICAL_ARCHITECTURE.md) — Subsystem architecture across rendering, Rapier 3D physics, unified input, performance telemetry, weapons, UNRENDER, Causality, bosses, and audio
- [Performance Optimization Report](./PERFORMANCE_OPTIMIZATION_REPORT.md) — Phase 23 root-cause fixes (`AUTO` preset, Retina DPR caps, light pooling, shadow dirty flags, sector culling, render interpolation, zero-alloc telemetry)
- [Cross-Platform UX Optimization Report](./CROSS_PLATFORM_UX_OPTIMIZATION_REPORT.md) — Phase 24 unified desktop/touch input, mobile controls, minimalist HUD, centralized notifications, and mobile rendering/audio stabilization
- [Developer Guide](./DEVELOPER_GUIDE.md) — Repository layout, init lifecycle, chunk splitting, and build scripts
- [UI & UX Design](./UI_UX_DESIGN.md) — Palette, HUD hierarchy, Contextual Causality Card, Settings/Journal modals
- [Animation and Effects](./ANIMATION_AND_EFFECTS.md) & [Visual Design Guide](./VISUAL_DESIGN_GUIDE.md) & [Visual Asset Manifest](./VISUAL_ASSET_MANIFEST.md)
- [Asset Register](./ASSET_REGISTER.md) & [Audio Event Map](./AUDIO_EVENT_MAP.md) & [Audio Design](./AUDIO_DESIGN.md)

## Special Mechanism — The Domino Protocol
- [Domino Protocol Implementation Report](../DOMINO_PROTOCOL_IMPLEMENTATION_REPORT.md) — Architecture, 7 interconnected systems, Outcome A/B chains, verified Tests A–K, manual instructions
- [README Special Mechanism Section](../README.md#special-mechanism--the-domino-protocol) — Public competition overview & Mermaid causal flowchart

## Testing and Quality Assurance
- [Regression Test Report](./REGRESSION_TEST_REPORT.md) — Complete `54 / 54` file (`148 / 148` tests) matrix
- [Testing Strategy](./TESTING_STRATEGY.md) & [QA Baseline](./QA_BASELINE.md) & [Bug Tracker](./BUG_TRACKER.md)
- [Manual Playtest Guide](./MANUAL_PLAYTEST_GUIDE.md) — Step-by-step desktop browser verification checklist
- [Browser Compatibility Matrix](./BROWSER_COMPATIBILITY_MATRIX.md) & [Performance Benchmarks](./PERFORMANCE_BENCHMARKS.md)
- [Pre-Release Gap Audit](./PRE_RELEASE_GAP_AUDIT.md) & [Final Repository Audit](./FINAL_REPOSITORY_AUDIT.md)
- [Competition Evaluation](./COMPETITION_EVALUATION.md) & [Final Submission Checklist](./FINAL_SUBMISSION_CHECKLIST.md)

## Deployment and Release
- [Deployment Guide](./DEPLOYMENT_GUIDE.md) — Vercel static hosting, headers, rollback workflow
- [Release Checklist](./RELEASE_CHECKLIST.md) & [Known Limitations](./KNOWN_LIMITATIONS.md)
- [Release Notes](../RELEASE_NOTES.md) & [Changelog](../CHANGELOG.md)
- [Release Asset Manifest](./RELEASE_ASSET_MANIFEST.json)

## Audio and Asset Provenance
- [Third-Party Notices](../THIRD_PARTY_NOTICES.md) & [Asset Licensing Report](./ASSET_LICENSING_REPORT.md)
- [Voice Production Workflow](./VOICE_PRODUCTION_WORKFLOW.md), [Voice Asset Licenses](./VOICE_ASSET_LICENSES.md), [Voice Coverage Report](./VOICE_COVERAGE_REPORT.md), [Voice Pronunciation Guide](./VOICE_PRONUNCIATION_GUIDE.md), [Voice Manifest CSV](./VOICE_ACTING_MANIFEST.csv)
- [Music Production Workflow](./MUSIC_PRODUCTION_WORKFLOW.md), [Music Asset Licenses](./MUSIC_ASSET_LICENSES.md), [Music Coverage Report](./MUSIC_COVERAGE_REPORT.md), [Music Event Map](./MUSIC_EVENT_MAP.md), [Original Soundtrack](./ORIGINAL_SOUNDTRACK.md), [Music Manifest CSV](./MUSIC_ASSET_MANIFEST.csv)
- [Sound Effects Catalog](./SOUND_EFFECTS_CATALOG.md) — `160` procedural Web Audio sound definitions

## Historical Development Records
- [Historical Reports Archive Index](./history/README.md) — Preserved phase completion & milestone reports (`Phase 00` through `v1.0.0-rc.4`)
- [Original 12-Hour Vertical Slice Scope](./COMPETITION_BUILD_SCOPE.md) *(preserved Phase 00 planning baseline)*
- [Development Roadmap](./DEVELOPMENT_ROADMAP.md)
