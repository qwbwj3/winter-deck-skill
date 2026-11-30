# winter-deck

## Red Fold · 11-page offline template

[Download the playable HTML](https://raw.githubusercontent.com/qwbwj3/winter-deck-skill/feat/red-fold-template/demos/red-fold-11.html) (save and open locally), or duplicate the [editable brief](skills/winter-deck/examples/red-fold-11/brief.json). From the repository root run `node skills/winter-deck/scripts/red-fold.mjs skills/winter-deck/examples/red-fold-11/brief.json --out out/red-demo`. The two public examples use original fictional material. This is a fixed narrative template, not a generic red theme. [Authoring guide (Chinese)](skills/winter-deck/references/red-fold-11.md).


[中文说明、安装与用法](README.md)

Version 1.4 adds native, offline storyboard playback with hinged SVG rulers, identity-preserving ticket counts and interruptible scene direction ([guide](skills/winter-deck/references/performance.md)).

Version 1.3 adds an optional storyboard review stage: authored keyframes, a contact sheet, and adjacent cut strips. Build and review a new subject before changing its playback runtime ([guide](skills/winter-deck/references/storyboard.md), [example](skills/winter-deck/examples/storyboard-other.json)).

Studio 1.2 adds a spatial dispatch table, optional cross-layout identity ports, document face stamps, and count-preserving transitions from real sorted records to a comparison bar. Use the camera audit CLI to inspect every boundary, including intentional cuts.

## 1.6 — grouped profiles
Data is the shape: an ordered sample axis, independent group depth, and a shared value scale. A final orthographic overlay supports precise two-group comparisons. [Brief, limits, and validation](skills/winter-deck/references/profiles.md).

## 1.5 — reusable card sets and registered originals
A record can leave and return to its numbered slot. Its original is marked before zooming, and its fit restored before the card returns. Use either object alone or compare two compiled briefs in one offline player. No new visual direction. [Authoring and verification](skills/winter-deck/references/objects.md)

## Studio: choose an art direction before building

Object Theatre, Field Notes and Signal Room have separate compositions and scene motion. The same offline file can combine non-numeric spatial layers, a guided journey, source-image focus stops and numeric comparisons. Studio is SVG/DOM-based and does not require WebGL 2. Classic inputs and charts are unchanged. See [Studio schema & sample](skills/winter-deck/references/studio.md).

> [!IMPORTANT]
> **Classic Playback Compatibility (WebGL 2 Required):** 3D slides render live via **WebGL 2** in Chrome or Edge with hardware/graphics acceleration enabled. Older PCs (legacy GPUs/drivers), browsers with hardware acceleration disabled, or GPU-restricted VDI/remote desktops may fail to launch and will **not** automatically fall back to a static 2D deck. Always test your exported HTML on the actual presentation machine beforehand (`chrome://gpu` → `WebGL2: Hardware accelerated`), and press **Q** to lower 3D quality if playback feels sluggish.

## 4 styles, each in dark and light

| Style | Composition | Best for | Preset IDs |
|---|---|---|---|
| Keynote | A judgment-led headline, generous whitespace, focus on the item being discussed | Product launches, technology, public talks, pitches | `keynote-dark`, `keynote-light` |
| Journal | Mastheads, columns, source footnotes | Consulting, research, business reviews | `journal-dark`, `journal-light` |
| Pinboard | The current item expands into the main card | Training, retrospectives, workshops, brainstorming | `pinboard-dark`, `pinboard-light` |
| Isoplan | Items become modules with visible structural relationships | Processes, architecture, organizational mechanisms, spatial topics | `isoplan-dark`, `isoplan-light` |

When no more specific setting is given, recommend Keynote for external talks, Journal for internal reports, and Pinboard for training.

Press **P** to switch dark/light and **T** to cycle styles during a presentation.

![Style preview](media/styles.png)
