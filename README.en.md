# Winter Deck · 2.0.0

[Download v2.0.0](https://github.com/qwbwj3/winter-deck-skill/releases/download/v2.0.0/Winter-Deck-2.0.0.zip) · [Try the standalone workshop](https://github.com/qwbwj3/winter-deck-skill/releases/download/v2.0.0/Winter-Deck-Annual.html) · [Quick start in Chinese](docs/guide.md)

Extract the ZIP. In the directory containing `install.mjs`, use Node.js 18+ to run `node install.mjs --codex` or `node install.mjs --claude`. Use the same command from a fresh archive to update. The installer keeps the last three backups outside the skills directory. Verify version 2.0.0, start a new session and ask your agent for three samples using your outline. Export HTML, not PPTX. For Edition, open the page menu at bottom left, edit, apply and save a new HTML. Test the actual presentation device: Classic and Cover Space require WebGL 2 and hardware acceleration.

[Cover Space](skills/winter-deck/references/cover-space.md) adds a native WebGL 2 collection to the same offline Edition player. The [teaching sample](skills/winter-deck/examples/cover-space.json) is fictional and contains no personal collection. Annual claims keep recognized qualifications on the same slide; group names are checked after interpolation.

For a short work outline, open the local [annual workshop](showcase/annual.html). Paste text or load a UTF-8 file, inspect three sample directions, then choose one and download a self-contained HTML deck and its JSON brief. The three job examples are fictional. No metrics are inferred from prose; a count-to-contribution chart requires explicit comparable records. See the [authoring guide](skills/winter-deck/references/annual.md) and [editing contract](skills/winter-deck/references/audience.md) in Chinese.

Open [the selector](showcase/index.html) locally. Compare the same material in three directed samples; choose before building, then save an offline HTML file and its editable JSON. No live theme cycling. Try [the review desk](showcase/v2-pro/index.html) to compare data tables and actual A/B players. [Authoring and recovery](skills/winter-deck/references/edition.md).


[中文说明、安装与用法](README.md)

Version 1.4 adds native, offline storyboard playback with hinged SVG rulers, identity-preserving ticket counts and interruptible scene direction ([guide](skills/winter-deck/references/performance.md)).

Version 1.3 adds an optional storyboard review stage: authored keyframes, a contact sheet, and adjacent cut strips. Build and review a new subject before changing its playback runtime ([guide](skills/winter-deck/references/storyboard.md), [example](skills/winter-deck/examples/storyboard-other.json)).

Studio 1.2 adds a spatial dispatch table, optional cross-layout identity ports, document face stamps, and count-preserving transitions from real sorted records to a comparison bar. Use the camera audit CLI to inspect every boundary, including intentional cuts.

## 1.6 — grouped profiles
Data is the shape: an ordered sample axis, independent group depth, and a shared value scale. A final orthographic overlay supports precise two-group comparisons. [Brief, limits, and validation](skills/winter-deck/references/profiles.md).

3D camera component: [three-mask intersection](skills/winter-deck/references/three-mask.md). Align three membership lists head-on to reveal their shared items, then orbit a near miss to see exactly which layer blocks it. [Editable brief](skills/winter-deck/examples/three-mask-fixture.json).

Interactive data layout: [weighted rate center](skills/winter-deck/references/rate-center.md). Its fixed percentage scale and adjustable weights explain a pooled rate. It is not a 3D camera layout.

Optional, by request: [blue interval arcs](skills/winter-deck/references/interval-arcs.md) for a three-view overlap demonstration.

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

Choose a Classic preset before building. The generated presentation and its saved copies keep that preset.

![Style preview](media/styles.png)
