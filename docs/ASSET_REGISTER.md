# AXON: THE LAST ITERATION — Asset Register

**Document ID:** `ASSET-009`  
**Phase:** `00 — Production Foundation`  
**Status:** Production & Pipeline Inventory  

> **Guiding Principle:** Prioritize **modular procedural/shader assets** inside Three.js so the Competition Build loads fast on Vercel with zero external asset bottlenecks, while maintaining clean logical IDs (`AssetRegistry`) that allow drop-in `.glb` / `.ogg` upgrades in later campaign phases.

---

## 1. Asset Priority Tiers

- **`[TIER-A: COMPETITION]`** Required for the 12-hour Competition Build.
- **`[TIER-B: CAMPAIGN]`** Required for Chapters 02–04 of the Full Campaign.

---

## 2. 3D Geometry & Architecture Assets

| Asset ID | Description | Production Method | Tier |
| :--- | :--- | :--- | :--- |
| `geo.arch.modular_kit` | Floors, walls, angled trim panels, pillars, low cover blocks, blast gates | Modular Three.js `BoxGeometry`/`BufferGeometry` + `InstancedMesh` `[PROPOSED]` | `[TIER-A]` |
| `geo.prop.anchor_node` | Octahedral Geometry Anchor core + orbiting telemetry ring | Procedural composite mesh + rotation/pulse animation `[PROPOSED]` | `[TIER-A]` |
| `geo.prop.conduit_line` | Visual linkage lines connecting Anchors to Bridges/Gates/Boss Pylons | `THREE.LineSegments` / thin emissive tubes `[PROPOSED]` | `[TIER-A]` |
| `geo.prop.core_pedestal` | Guardian Core collectible & pedestal (`Access`, `Form`, `Continuity`) | Composite procedural crystal + containment rings | `[TIER-A]` |
| `geo.prop.archival_terminal` | Dr. Mira Sen archival log kiosk (`[E]` interactable) | Modular console mesh + emissive screen | `[TIER-B]` *(Stretch in Tier-A)* |
| `geo.weapon.pulse_emitter` | First-person Energy Pulse gauntlet/emitter viewmodel | Stylized low-poly/composite Three.js rig with emissive recoil rail | `[TIER-A]` |
| `geo.vfx.pulse_bolt` | Player & enemy energy projectiles + impact spark pool | Instanced/pooled glowing capsule/sphere meshes | `[TIER-A]` |

---

## 3. Character, Enemy & Boss Visual Assets

| Asset ID | Entity | Visual Structure | Tier |
| :--- | :--- | :--- | :--- |
| `char.enemy.fragment` | `FRAGMENTS` | Floating angular drone shell + central stabilizer core (weak point in Diagnostic) | `[TIER-A]` |
| `char.enemy.warden` | `WARDENS` | Heavy bipedal/chassis silhouette + front Energy Structural Shield + rear emitter | `[TIER-B]` |
| `char.enemy.glitch_stalker` | `GLITCH STALKERS` | Sleek asymmetric hunter chassis + phase-shimmer trail | `[TIER-B]` |
| `char.boss.sentinel` | `SENTINEL` | Tall hovering gate-monolith with rotating access plates & central optical eye | `[TIER-A]` |
| `char.boss.mason` | `MASON` | Articulated brutalist colossus armored with detachable arena slabs | `[TIER-B]` |
| `char.boss.paradox` | `PARADOX` | Fractured dual-state geometric core with orbiting phase shards | `[TIER-B]` |
| `char.boss.axon` | `AXON` | Central nested polyhedral core + multi-ring containment array | `[TIER-B]` |

---

## 4. Materials & Shaders (`RealityRenderRegistry`)

| Material ID | Rendered Mode Appearance | Diagnostic Mode Appearance | Tier |
| :--- | :--- | :--- | :--- |
| `mat.world.structural` | Matte dark slate/carbon with subtle procedural grid normal/roughness `[PROPOSED]` | Deep obsidian fill + bright cyan wireframe edge shader | `[TIER-A]` |
| `mat.world.rendered_only` | Solid physical barrier/wall | Ghosted faint dashed outline (non-blocking or hazard-marked) | `[TIER-A]` |
| `mat.world.diagnostic_only` | Invisible / disabled | Solid translucent cyan/teal grid platform | `[TIER-A]` |
| `mat.anchor.active` | Dormant dark fixture or hidden | Glowing amber/gold (idle) → bright emerald/cyan (active) | `[TIER-A]` |
| `mat.enemy.weakpoint` | Blended into standard chassis armor | High-contrast pulsing crimson/amber emissive target | `[TIER-A]` |
| `mat.boss.shield` | Semi-opaque hexagonal/planar energy wall | Displays tether line back to powering Arena Anchor | `[TIER-A]` |

---

## 5. Audio Assets (`AudioEngine`)

| Audio ID | Category | Implementation Strategy | Tier |
| :--- | :--- | :--- | :--- |
| `amb.rendered_hum` | Ambience | Procedural Web Audio filtered drone loop | `[TIER-A]` |
| `sfx.reality_switch` | Reality FX | Bandpass sweep + harmonic chime (`Q` toggle) | `[TIER-A]` |
| `sfx.footstep` / `dash` / `jump` | Movement | Synthesized percussive transients + phase whoosh | `[TIER-A]` |
| `sfx.pulse_fire` / `hit` / `crit` | Combat | Sharp plasma transient + pitch-shifted impact / weak-point ping | `[TIER-A]` |
| `sfx.anchor_activate` | Puzzle | Resonant lock-in chord + mechanical slide | `[TIER-A]` |
| `sfx.fragment_alert` / `shot` | Enemy | Drone chirp + laser charge zip | `[TIER-A]` |
| `sfx.warden_*` / `stalker_*` | Enemy | Shield clang/shatter & phase-blink tear | `[TIER-B]` |
| `sfx.sentinel_*` | Boss | Sweep beam hum, barrier lock slam, stagger power-down | `[TIER-A]` |
| `mus.adaptive_core` | Music | Layered procedural/stem loop (`Explore` / `Boss`) | `[TIER-A]` |
| `vo.eve_slice_*` / `vo.sentinel_*` | Voice / Radio | Radio chirp/voice synthesis or short compressed clips + Subtitles | `[TIER-A]` |
| `vo.campaign_full_*` | Voice / Radio | Full voice sets for EVE, AXON, Guardians, Dr. Mira Sen | `[TIER-B]` |

---

## 6. UI & HUD Assets

| Asset ID | Description | Format | Tier |
| :--- | :--- | :--- | :--- |
| `ui.reticle_svg` | Dual-state SVG reticle (dot/brackets in Rendered; telemetry ticks in Diagnostic) | Inline SVG/CSS | `[TIER-A]` |
| `ui.hud_styles` | Integrity bar, Phase Dash indicator, Reality badge, Boss bar, Radio caller card | CSS + DOM | `[TIER-A]` |
| `ui.subtitles` | Accessible 2-line subtitle container with speaker color tags | CSS + DOM | `[TIER-A]` |
| `ui.menus` | Title screen, Pause/Audio Sliders overlay, Victory/End screen | CSS + DOM | `[TIER-A]` |
| `ui.archive_reader` | Dr. Mira Sen archival log modal / transcript viewer | CSS + DOM | `[TIER-B]` |
