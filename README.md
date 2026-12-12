# ShakeCraft

**A dockable shake and transition toolkit for EffectCraft.** Camera shakes, whip pans, zooms, spins and glitch cuts, all built as smooth keyframes with motion-aligned blur.

## What's in the box

| File | What it does |
| --- | --- |
| `ShakeCraft.jsx` | The dockable panel: shake builder, shake library, transition library. |
| `ShakeCraft_AutoEdit.jsx` | One-click script that builds a promo video about ShakeCraft (title cards, transitions, shakes, fade-out). |
| `README.md` | This file. |
| `LICENSE` | MIT license. |

## Features

- **84 shake presets** in 6 categories: Impacts & Hits (16), Camera & Handheld (16), Directional & Bounce (14), Glitch & Stylized (14), Skew & Warp (14), Rhythm & Pulse (10).
- **101 transitions** in 6 categories: Zooms (17), Whip Pans (38), Slides & Pushes (12), Spins & Rotations (14), Flashes & Stylized (11), Glitch Cuts (9).
- **Custom Shake Builder** with amplitude, frequency, decay, X/Y axis balance, rotation, zoom bounce, skew, motion blur, hold FPS, six noise styles (smooth, rough, sine, random steps, bounce, pendulum), mirror edges and impact flash.
- **Smooth transitions.** Every transition is sampled per frame along bezier easing curves (linear, soft, smooth, expo, back) and previewed as a motion graph before you apply it.
- **Blur that follows the motion.** Directional blur takes its angle and length from the per-frame velocity of the move. Zooms get radial zoom blur, spins get radial spin blur.
- **Transitions on adjustment layers**, centred on the playhead and pre-trimmed.
- **Futuristic glossy UI** with neon gradients, glow graphs and a status line.
- Every action is wrapped in an undo group (`ShakeCraft`), and the panel alerts you if there is no comp or no selected layer.

## Install and run

1. Copy `ShakeCraft.jsx` and `ShakeCraft_AutoEdit.jsx` somewhere EffectCraft can reach them. To get a dockable panel, put `ShakeCraft.jsx` in EffectCraft's ScriptUI Panels folder. You can also run it from the script runner as a floating window.
2. Open `ShakeCraft` from the Window menu or script runner. It shows up as **ShakeCraft**.

### Using the panel

- **Builder tab.** Select a layer, set the sliders, press **APPLY CUSTOM SHAKE**.
- **Shakes tab.** Pick a category, search or choose a preset, set Intensity and Length, press **APPLY PRESET**.
- **Transitions tab.** Move the playhead to the cut, pick a transition, choose Easing, Duration and Blur, press **CREATE TRANSITION**.

### Auto Edit (promo video)

`ShakeCraft_AutoEdit.jsx` builds a short promo video about ShakeCraft in one click, made with ShakeCraft's own shakes and transitions.

1. Open a project and run `ShakeCraft_AutoEdit.jsx`.
2. Choose the seconds per scene (default 2.4) and press **Build Edit**.

It creates a 1920x1080, 30 fps comp called `ShakeCraft Promo` (about 23 seconds) with nine title cards: the ShakeCraft intro, 84 shakes, 101 transitions, 38 whip pans, smooth easing, skew and warp, the custom builder, auto edit, and an outro. Each card has a coloured background, an accent bar, a title and a subtitle that fade in. Whip pans, crash zooms, a spin and a glitch cut sit on every cut, each card gets its own shake, and the video ends with a fade to black. The whole build is one undo step.

To change the wording or the order, edit the `SCENES` list near the bottom of the script. Text styling (font size and colour) depends on EffectCraft's text support. If it is not available the titles use the default text style, and you are told so.

## How it works

Everything is baked into plain keyframes instead of expressions, so it does not depend on the host's expression engine. Shakes sample noise per frame and write position, rotation, zoom and (through a Transform effect) skew. Transitions sample position, scale, rotation, skew, exposure and blur tracks per frame along their easing curves. If an effect is missing, ShakeCraft tries alternative effect names, then falls back (for example to a box blur, or to keyframing the layers directly) and tells you what it did.

## Settings you may want to change

Both are constants near the top of the script:

- `BLUR_ANGLE_OFFSET` (default `0`). In After Effects, Directional Blur at 0 degrees is vertical. If blur looks 90 degrees off in EffectCraft, set it to `90`.
- `TOP_PAD` (default `40`). Extra space under the tab strip. Raise it if tab content overlaps the tabs.

## Troubleshooting

- **Press the Diagnostics button** in the Builder tab. It tests which effects and properties EffectCraft supports and shows a report you can copy.
- **Nothing happens, or only exposure changes.** Check the Diagnostics report for a missing Transform effect. ShakeCraft will fall back to keyframing the layers, but skew needs the effect.
- **No gloss or gradients.** The decoration uses custom drawing that some hosts ignore. Only the looks are affected. All buttons and controls still work.
- **Blur looks wrong or missing.** See `BLUR_ANGLE_OFFSET` above, and check the Diagnostics report for Directional Blur and Radial Blur.

## Compatibility notes

ShakeCraft was written against the After Effects scripting DOM that EffectCraft emulates and tested against a simulated copy of it, not inside EffectCraft itself. Effect match names and how custom UI drawing renders can differ in a real install, which is what the fallbacks and the Diagnostics button are for. If something behaves differently in your install, the Diagnostics report is the quickest way to see why.

## License

MIT. See `LICENSE`.
