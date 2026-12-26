# Compare local drafts

Use [compare.cjs](../scripts/compare.cjs) for stable, trusted local HTML prototypes. For authenticated screens, an app server, scripted gestures or mid-animation frames, use the host's browser tests instead.

Run from a directory whose installed dependencies include Playwright and a browser. Set SKILL to the directory containing this skill's SKILL.md. Give the helper a new output directory under an existing parent. It leaves existing directories alone.

```sh
node "$SKILL/scripts/compare.cjs" review-passport \
  'A · Album=draft.html#a/passport' \
  'B · Diary=draft.html#b/passport' \
  'C · Route=draft.html#c/passport'
```

The first equals sign separates a label and a file path. Each path can be a different file. A hash can select a route, theme, fixture or state if the prototype supports it. Give each fresh load the same record and clock. The helper starts a clean browser context for each view, blocks HTTP(S) requests and requests reduced motion. Use only trusted files. It is a preview tool, not a sandbox.

- `ENGINE=webkit` runs another browser. The default is Chromium.
- `THEME=dark` sets the browser preference. For an app-owned appearance switch, provide a direct route or use the app test harness.
- `READY='[data-preview-ready]'` optionally waits for a visible selector. Make the selector appear only after late data, CSS background art and any entrance work settle.

Open the three compare images. Each shows the first viewport of all candidates with labels at 390 × 844, 320 × 568 or 1440 × 960 CSS pixels. Inspect the numbered images at actual size. On the short phone, check what remains visible above persistent bars. Page errors, failed requests, broken visible images and document overflow set a nonzero exit status. A passing run can still have a cropped face, a sticky bar hiding an action, a cramped translation, or a weak first decision.

Use the same inputs on all requested pages. Compare a populated view with an empty one separately. Check reachable states by interacting with the artifact, including what happens after switching designs mid-task. Capture motion separately at normal speed. Share the boards that explain the choice.
