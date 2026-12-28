# Upgrading lostcoords/ui in an app

Give the following brief to the person or agent doing the upgrade. Start with the target
release’s copy of this file and its [changelog](CHANGELOG.md). Both ship in the gem and npm package.

## App migration brief

Upgrade this app to the requested release of `lostcoords-ui` (Rails) or `@lostcoords/ui`
(TypeScript or Astro). If the target is unspecified, use the first version heading in the
changelog shipped with this brief. Keep the product’s identity, existing workflows and useful local components.
Separate any redesign or new interaction from the compatibility changes.

1. Read the current version from the lockfile. Read each **Upgrade** section in
   [CHANGELOG.md](CHANGELOG.md) between that version and the target, oldest first.
   For versions before 0.22, also read the [earlier releases](https://github.com/lostcoords/ui/blob/main/CHANGELOG-archive.md).
   Identify the checks that apply here. A search hit alone is not a reason to edit a view.
2. Capture the most-used screen, a dense or unusually long record, and a form or dialog.
   Include the ordinary state and a failure. Record where keyboard focus returns.
3. Update the dependency and its lockfile with the app’s package manager. Regenerate the kit's
   marked block in `AGENTS.md` and preserve the app’s own instructions. Rebuild assets in the app.
4. Apply the relevant checklist items. Run the app’s checks and tests, then repeat the same
   tasks at the same widths, including a short phone (320 × 568 CSS pixels). Check light and
   dark themes where supported. Tab through actions, dismiss with Escape, retry a failed
   action and confirm the right record changed. Check focus when a successful action removes
   the original trigger.
5. Report the old and new versions, the applicable checklist items, checks run, visible
   differences and any unverified states. Flag product decisions separately. Keep the upgrade
   independently reviewable.

## Commands by host

Run these at the app root after the target package is installed. Use the app’s usual executable
runner if it differs.

| Host | Refresh instructions | Verify |
| --- | --- | --- |
| Rails with Turbo | `bin/rails g lostcoords_ui:agents` | Run the app’s kit assertions, including `assert_lc_agents` and `assert_lc_views`, and its affected system tests. |
| TypeScript with htmx | `bunx lc-check --agents` | `bunx lc-check --agents --check`, then `bunx lc-check` and the app’s tests. |
| Astro | `bunx lc-check --agents` | Run `bunx lc-check --agents --check` and `astro check`. Run `lc-check` on supported files if present. |

The TypeScript checker scans `app/` by default. For a different tree, point at the actual
source files. For example, `bunx lc-check --include 'src/**/*.{tsx,ts,js,mjs,css}'` replaces the
default. Include every relevant root. An empty scan fails. Astro templates need their own check.

## When crossing [0.31.0](CHANGELOG.md#0310)

- **Check brand colors in both themes.** Start with the new defaults. Retain intentional app
  colors. Set `--primary` and `--primary-foreground` together for actions and `--border` for
  dividers if the app relied on gray scale overrides. Check the selected link against its fill,
  including when the app sets `--lc-nav-indicator`. Check keyboard focus separately.
- **Compare fields on the page, in a card and in a dialog.** Review local overrides that
  compensated for the old fill. Where an outline is the only way to identify the control,
  try `--lc-field-edge: var(--input)` on the form and verify contrast against the actual surface.
- **Check neighboring rows together.** Hover and press a row next to a selected one. Add
  `lc-button-row` to a full-row kit button if it moves away from the divider. Preserve native
  links for navigation. Filter to zero results and back, then open the same record again.
- **Exercise state changes.** Switch segments with reduced motion on and off. Open a sheet on
  a scrollable page and check the page width, backdrop, Escape and focus return.

## When crossing [0.30.0](CHANGELOG.md#0300)

- **Keep the full CSS import** for an existing app with dialogs, sheets or navigation. The
  smaller `lostcoords_ui_controls.css` (Rails) or `@lostcoords/ui/css/controls.css` (npm)
  entry is optional. Compare headings and inline code before adding the
  optional document stylesheet. A product with its own typography may need no change.
- **Keep useful layouts.** Local HTML, CSS and product-specific components can compose the
  screen. Use shared controls for common interactions. Protect keyboard behavior, focus rings,
  disabled states and busy feedback. A repeated layout can stay local until another product
  needs the same behavior.
- **Review one record in place** when the person needs its facts to make a decision.
  This is optional. The [dialog examples](doc/components/dialog.md) show how to keep the
  record visible, reveal the question and return with Back or Escape. Existing dialogs
  do not need a wholesale rewrite.
