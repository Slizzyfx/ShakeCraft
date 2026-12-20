# ShakeCraft update

**Summary:** A tighter, cleaner ShakeCraft: a much shorter panel, a real Time Slice, smoother shakes and a Report issue button.

## What's new

- **Compact UI.** The panel is much shorter. Advanced mode now has four tabs: Shakes, Transitions, Studio and Builder. Studio and Builder use a section dropdown so nothing overlaps.
- **Real Time Slice.** The frame is split into bands and each band shows a different moment in time. It uses Time Displacement plus one hidden gradient map layer, so it needs 2 layers instead of a pile of strips. 12 presets: vertical, horizontal, diagonal and radial, plus reverse, long-echo and quick-glitch versions.
- **Shakes end at rest.** The auto zoom that hides edges now eases in and out, so every shake starts and ends at 100% scale with no pop.
- **Fisheye fixed.** Fisheye uses real lens distortion and has 8 whip directions.
- **Shakes start on the first frame** of the clip, with a "Shake starts at" option.
- **Report issue** button with contact details (Discord: slizzy1234 / Slizzy, GitHub: Slizzyfx/ShakeCraft).

## Description

ShakeCraft is a dockable shake and transition toolkit for EffectCraft. Basic mode gives one-click presets with three macro sliders. Advanced mode adds the full shake and transition libraries, a Studio for stacking warp, chroma and mirrored-edge effects, and a Builder for making your own. Everything is baked as keyframes on adjustment layers, so it stays editable and undo works in one step.

Found a bug? Use **Report issue** in the panel or open an issue at https://github.com/Slizzyfx/ShakeCraft.
