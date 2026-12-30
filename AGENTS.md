# Working on lostcoords-ui

The kit's own rules for agents and people who change it. The README has the rules an app follows.
They apply to the kit's examples too.

## Breaking changes

LOST COORDS' own apps are the kit's only users, so break freely: rename, reshape and remove without a
deprecation period, aliases or shims, on the Rails and the TypeScript side alike. The apps migrate
afterwards. What a break still owes them: a `removed` line naming the replacement (its error tells
whoever upgrades what to write instead), and its "find X, replace with Y" lines in the plan's upgrade
section, from which the CHANGELOG's Upgrade checklist is built.

## Checks

One command per job. Run the narrowest check that proves a change:

- `bin/test [paths]` runs the Ruby, bun and node tests by path (`test/foo_test.rb`, `packages/ui/jsx`,
  `test/unit`), and with no path all of them, side by side: four Ruby parts, bun and node, each in its own process,
  and with `COVERAGE=1` the Ruby parts' results merged (`SimpleCov.collate`) and held to the floor. A test that writes
  into the dummy app takes `DummyLock.exclusive` (`test/dummy_lock.rb`), because whatever boots the app meanwhile would
  load the file. A docs test that reads site pages includes `DocsPages` (`docs_page(path)`), so each page renders once
  per process, not once per test. The interop test also runs against tsf's own
  `Html` when a tsf checkout is beside this one (`../tsf`), and without it still holds the marker.
- `bin/check-quick` is the pre-integration pass for a workstream (about five minutes): `bin/lint`, the test files the
  change touched, both conformance runners when shared cases or contracts change,
  `bin/size-budget`, `bin/contract-check`, then `bin/browser-test --quick` (Chromium, the docs project
  and htmx; no WebKit or Firefox). Run it before landing, so integration is not the first time the docs specs run.
  `--no-browser` leaves the browser out.
- `bin/lint [step]` runs RuboCop, Biome, Stylelint, the house rules (`test/house_rules.rb`) and tsc
  (`bin/lint types`). A house rule that allows a reason takes an `exception:` comment on the line or
  just above it, such as a `max-*` viewport query or a transition of a layout property. Write why,
  not just `exception:`.
- `bin/build gem|npm` builds what a release publishes (`--output` picks where); `bin/browser-test`
  runs the browser specs; `bin/contract-check`, `bin/size-budget`, `bin/visual-diff`.
- `bin/ci` runs every check on a clean working copy at `main`, and on success it **pushes `main`**
  and signs the commit off on GitHub. Run it only when a push is intended. A step that passed on the same
  tree is skipped, so after a failure it reruns only what failed (`FRESH=1` runs every step). Fix a failure with
  the narrowest check first, not a whole `bin/ci`.
- `bin/size-budget` holds the built CSS and each module's JavaScript to `test/size_budget.yml`.
  Make the change lighter, or raise the line it names and say why in the commit.
- `bin/browser-test --project=htmx` builds the htmx site (the cases' pages, htmx and the entry bundled
  with splitting) itself and runs `test/browser/htmx` in Chromium, with no docs build. After a controller or a
  feature is added, renamed or removed, `bin/spec` rewrites the list the htmx host loads from.
- `bin/browser-test` builds the docs export and runs `test/browser` in Chromium, WebKit and
  Firefox. `RERUN_FAILED=1` runs a failed test once more. A test that passes only on the rerun is
  flaky: `test/dummy/tmp/flaky/tests.tsv` keeps it with its traces, to fix. In parallel
  workspaces, give each run its own `PORT` (4318 by default) and a lower `WORKERS` (default: the cores less two, and no
  more than a Mac's performance cores: more makes the engines time each other out). `--engines=differing` (or
  `ENGINES=differing`) runs a spec in WebKit and Firefox only when it can differ by engine: a spec whose first lines say
  `// engines: chromium: <why>` (pure DOM and request logic) stays in Chromium. The default is every engine, and `bin/ci`
  keeps it.
- `bin/contract-check` fails when a name the last release published is gone without a breaking
  version. In a breaking release it prints each removal, and the CHANGELOG entry names each one
  (`test/changelog_test.rb` checks).

## Test map

Each fact is tested once, in the layer that owns it; shared data plus one thin runner per runtime.

- `spec/components/*.yml` declare names, options, events, keys and ARIA (`spec_test.rb`, `generated_test.rb`).
- `spec/cases/*.yml` hold the markup: Ruby writes `expected/` (`bin/spec --expected`), bun holds the TSX renderer to
  it (`packages/ui/jsx/conformance.test.ts`, which fails on a case it can't render). `untested:` in a case file lists
  what no case gives yet, each with a reason.
- For an invalid option, use `invalid: <option>` in `spec/errors.yml`. Both runners read the allowed
  values from the component spec. Write out the error only for a custom refusal.
- `packages/ui/jsx/fuzz.test.ts` fuzzes both renderers against each other through `bin/spec --serve`: fixed seed in
  `bin/test`, random in `bin/ci`, `FUZZ_SEED=n FUZZ_RUNS=n` by hand. A failure prints a case to paste.
- `packages/ui/jsx/fuzz.test.ts` also runs a deterministic pairwise cover per helper (every pair of enum and flag values in
  some call, built from the hand-written case's parts; a pair no row renders is tried alone) in `bin/test`, so a bug on one
  value pair fails without luck. `FUZZ_REACH=1` (or `COVERAGE=1`) prints which pairs the cover and the random run reached,
  and which both renderers refuse.
- The gates are in `test/conformance_test.rb`: every option and value (parts' too), class, slot, attribute, controller,
  role and ARIA state is in some case or a browser spec, or `untested:` says why; every declared event is asserted by a
  browser spec or listed in `spec/untested.yml`.
- A case may also give `locale:` and `now:`, and `{ html: "…" }` or `{ time: "…" }` for markup or a moment in a prop. A
  refusal is a row of `spec/errors.yml` (`content:` when a part raises it), run by both renderers: a new helper test
  that renders HTML or raises ArgumentError is a case or a row, not a Ruby test.
- Behaviour a browser shows is `interactions:` in a case file (focus, click, hover, press, fill, expect, event, absent;
  `test/browser/cases.spec.js` runs them under Turbo and htmx, in the configured engines). The key and event gates count these
  interactions. Use a dedicated spec only when a case cannot express the behavior.
- `COVERAGE=1 bin/test` prints Ruby (SimpleCov) and bun coverage; `bin/ci` holds it to `test/coverage_floor.yml`: raise
  the floor with the number. `bin/mutation` (Stryker, once per release) lists what the cases don't catch: a survivor
  is a missing case.
- `bin/mutation` (Stryker, once per release, not in `bin/ci`) fails under `test/mutation_floor.yml`; a mutant no case can catch is listed with its reason in `test/mutation/equivalent.yml`.
- `test/browser/axe.spec.js` runs in Chromium alone: axe reads the DOM, ARIA and stylesheet, which don't differ by engine.
  WebKit and Firefox scan only colour contrast (computed colours differ by engine) on the pages it names. Other specs run
  in every engine; narrow one only with the reason written in the spec.
- Only what needs Rails stays in Ruby tests (the form builder, request, importmap, docs); browser specs hold what needs
  a browser; `test/unit` holds the plain JavaScript.

Hosted CI runs the three browser engines in shards on Linux. A separate unsharded
`bin/browser-test --benchmark --all-engines` verifies the protected register. The isolated
`@page-budget` job reports 50 ms cold-load tasks on shared runners. Size, layout shift, work
counts, Back navigation and the deliberately blocking tests still fail the build. To reproduce
timings strictly, run `bin/browser-test --project=chromium --project=htmx --workers=1 --trace=off -g @page-budget`
on an idle machine without `LCUI_REPORT_LOAD_TIMES`.

## Regression checks

- Start a bug fix with a failing case against the old behavior. Keep the smallest deterministic
  check that reproduces it. Record the failing observation and the passing command in the LCUI issue.
  If a device is essential, record its browser and the gap the automated check cannot reproduce.
- Exercise the interruption most likely to break the changed behavior. For example, edit while a
  save is pending, cancel a reset, replace the focused row or switch fields during composition.
  Check what the person sees, where focus lands and what the form submits when relevant. Hold and
  release a request or await observable state instead of sleeping. Include a normal path as a control.
- Prefer shared case interactions for both hosts. Keep races, viewport replay and platform behavior
  in the owning browser spec. For phone sheets, preserve B1–B9 with reduced viewport and event
  sequences in `test/browser/sheet_keyboard_traces.json`. Keep personal recordings out of the repo.
  Use a real device when behavior depends on the native keyboard or compositor.
- Route keyboard actions through the controller's `static on` map. A listener outside it checks
  `composing(event)` before it handles a key. Every shared `press:` step tries both `isComposing`
  and Safari's key code 229 before the real key, on both hosts.
- For text that triggers work, use `fieldComposition(page, browserName, field)` from
  `test/browser/ime.js`. It drives Chromium's IME and replays editing events elsewhere. Start
  conversion while work is pending. Advance the test clock past the delay, check that candidates
  stay local, then commit or cancel. Check the resulting value, focus and requests. A form sends
  all its fields, so exercise a timer started by another field too. Use `formEdits` for that gate.
- Protect a high-risk regression by appending a stable `@LCUI-<number>-<scenario>` tag to its test
  title or interaction name. Add the same tag to `test/interaction_benchmark.json` under `kit` for
  the three engines, `htmx` for that host, or both for a shared case. Keep one tag per scenario per
  project. When a behavior changes intentionally, explain what replaces its check in the issue.
- `bin/browser-test --benchmark` runs the protected checks in Chromium and htmx. Add
  `--all-engines` for WebKit and Firefox. For one issue use `bin/browser-test --quick -g @LCUI-138`.
  Unfiltered quick and full browser runs verify the same register in place, with results in
  `test/dummy/tmp/interaction-benchmark.json`. A missing, repeated, skipped or expected-failing
  scenario fails the check. Filtered runs only prove the selected cases.
- During a component audit, track the component, scenario, host, browser and evidence in LCUI.
  Separate page scans from exercised interactions. Prioritize uncovered behavior and mutation
  survivors. A passing baseline alone says nothing about untested sequences.

## The kit's examples

Keep evidence for shared defaults in `research/` (see the [choice study](research/choices.md)). Record the screen, options,
tradeoff and what would change the decision. Teach the current default in the showcase and its
source guide. Run `bin/spec` to update the copies consumed by apps and agents.

- In dense examples, align headings, tools and columns across states. Keep one primary action clear.
  Test a long record, a failure and an empty result. Before changing the palette, compare the same
  records with fewer tinted surfaces. Check selection, hover and keyboard focus together in each theme.

- Keep shared guides, generated instructions and examples portable. Use generic app paths and
  sample data. Put app-specific setup and conventions in the consuming app’s own instructions.
- Every helper has a showcase example: `Showcase.sections` in `test/dummy/app/models/showcase.rb`,
  and specimens in `test/dummy/app/views/showcase/specimens/`. Each helper is documented on exactly
  one page.
- The examples are what `api.json`, `llms.txt` and the bundled Markdown teach, so they keep the
  README's rules. Check them as an app would, with
  `Lostcoords::Ui::ViewCheck.new(root: "test/dummy")` or `assert_lc_views`.
- Options are strict. Each component declares its options and the element that `class:` and
  attributes land on. A renamed option gets a `removed` line naming its replacement. A component
  with a file in `spec/components/` declares them there (that file is the source: edit it, and keep
  its YAML.dump style, which `test/spec_test.rb` holds).
- `docs/` is a build product (`bin/rails kiln:build`, which `bin/browser-test` runs). Don't edit or
  commit it.

## Plans

- Future work, kit bugs and releases are issues in vostro project LCUI (`vostro next`). An
  app's adoption of a release is an issue in that app's project, blocked by the release.
- A release in progress has a plan in `plans/<version>.md`. Delete it when the release ships:
  the CHANGELOG and the jj log keep the history, and what it left undone moves to LCUI.
- Each workstream runs in its own jj workspace (`../lostcoords-ui-bNN-<name>`) on `main`, touches
  its own files and lands on `main` alone. Tick its item in the plan when it lands.
- A workstream runs only the checks that prove its change: the Ruby tests it touched, `bin/lint`,
  `bin/size-budget`, `bin/contract-check` and the Chromium specs for what it changed (another
  engine only for an engine-specific fix). The full `bin/test` and the three-engine browser run
  happen once, at integration, after every workstream is on `main`.
- A workstream that breaks something adds its "find X → replace with Y" upgrade lines to the plan's
  upgrade section. The CHANGELOG's Upgrade checklist is built from them.

## Release

1. Bump `lib/lostcoords/ui/version.rb` and run `bin/spec` to refresh the guides and the README install line.
   A prerelease leaves the install line on the previous stable release.
2. `bin/contract-check --write` writes `test/contracts/<version>.json`.
3. Write the CHANGELOG entry: an Upgrade checklist first, then one line per change.
4. Run `bin/ci` or, when using hosted CI, push `main` and verify its CI workflow passed for the exact release commit.
   The tag workflow reuses that result or the local signoff, and always checks the release contract. Then run `jj tag set vX.Y.Z -r main && jj push --remote origin --tag vX.Y.Z`. The tag's Release workflow
   pushes the gem and the npm package by trusted publishing (no stored token). It skips a version
   already published, so a run that failed half way runs again with `gh workflow run release.yml --ref vX.Y.Z`.

Use jj, not Git. Commit descriptions say what changed and why, in one paragraph.
