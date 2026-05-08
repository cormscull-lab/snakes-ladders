# Design Brief

## Direction

Snakes & Ladders — A retro-futuristic cyberpunk board game with POV 3D isometric perspective, neon accents, and unlockable visual themes.

## Tone

Dark cosmic foundation with vibrant neon highlights — tech gaming UI aesthetic emphasizing polish and sci-fi immersion.

## Differentiation

Four unlockable board themes (Classic, Neon, Forest, Space) transform the visual identity while preserving consistent UI overlays and mechanics.

## Color Palette

| Token | Hex | Role |
|-------|-----|------|
| space-black | #0a0a1a | Primary background |
| deep-void | #1a1a3e | Card/secondary bg |
| nanobot-purple | #6c63ff | Primary accent |
| signal-cyan | #63e0ff | Neon highlight accent |
| warning-yellow | #ffcc44 | Success/coins |
| error-pink | #ff6b9d | Destructive/errors |
| ok-green | #7fff7f | Positive states |
| danger-coral | #ff6644 | Warnings |

## Board Theme Tokens (CSS Custom Properties)

| Theme | Board BG | Light Square | Dark Square | Snake Color | Ladder Color | Pawn Glow |
|-------|----------|--------------|-------------|-------------|--------------|----------|
| Classic | #2a2420 | #d4a574 | #8b7355 | #d4554d | #4d9d6f | #ffd700 |
| Neon | #0d0d1a | #1a1a2e | #16213e | #ff006e | #00f5ff | #00f5ff |
| Forest | #1a3a2a | #4a7c59 | #2d5a3d | #c1121f | #7cb342 | #9ccc65 |
| Space | #0a0e27 | #1a1a4d | #0d0d2b | #b800ff | #00d9ff | #ff00ff |

## Typography

- Display: Orbitron (via Google Fonts) — headings, UI labels, sci-fi tech aesthetic
- Body: Share Tech Mono (via Google Fonts) — monospace gameplay UI, stats, monospace precision
- Bundled fallbacks: Space Grotesk, General Sans (for theme variations or component flexibility)
- Scale: Game headers xl bold tracking-tight, level badges text-sm semibold uppercase, stats text-base monospace

## Elevation & Depth

Multi-layered surfaces with glow effects: UI overlays elevated with neon box-shadows; board zone recessed with subtle depth; interactive elements pulse with cyan/purple glows for feedback; theme colors define square depths.

## Structural Zones

| Zone | Background | Border | Notes |
|------|------------|--------|-------|
| Header | Card (deep-void) | Cyan neon accent | Difficulty selector, coins counter, theme switcher |
| Game Board | Board theme bg | Alternating squares | 10×10 grid with isometric perspective, pawn pieces, snakes/ladders |
| Stats Sidebar | Muted (235 30% 15%) | Purple border | Player score, win/loss record, level progress |
| Footer Controls | Card (deep-void) | Cyan border | Dice roller button, end turn, stats panel toggle |

## Spacing & Rhythm

Dense game board center with spacious UI borders; 16px gaps between major sections; 8px micro-spacing for button groups and labels; 4px gutter between board squares; alternating density creates visual hierarchy between game and UI zones.

## Component Patterns

- Buttons: Monospace font, glow-cyan/glow-purple shadow on hover, transition-smooth, neon borders
- Cards: Rounded lg (0.5rem), card background, shadow-xs, neon glow on focus
- Game Pieces: Pawn glows match theme (var(--pawn-glow)), subtle 3D tilt with transform
- Badges: Orbitron font, uppercase, yellow/purple palette, text-sm semibold

## Motion

- Entrance: slide-in 0.4s ease-out for new UI panels, fade-in for board updates
- Hover: transition-smooth (0.3s cubic-bezier) on all interactive elements, glow intensifies
- Decorative: spin-dice animation (0.6s spring curve) for dice rolls; pulse-glow (2s ease-in-out) on selected pieces; ladder/snake animations cascade from roll result

## Constraints

- Never mix color palettes — board themes override all board colors, UI overlay colors remain constant
- Glows use rgba values only (no hex) to ensure proper layering and opacity control
- Monospace fonts enforce readability in dense score/stat displays
- Max 3 simultaneous animations to preserve 60fps game performance

## Signature Detail

Neon-bordered dice spinner with cyan/purple glow effect spinning on roll — instantly recognizable as the game's tactile moment.
