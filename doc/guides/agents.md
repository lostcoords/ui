# Agents

The kit puts its rules in your `AGENTS.md`, so an agent that writes your views follows them.

## Add the block

One command writes the kit's block into `AGENTS.md`, and creates the file if there is none. It replaces only the block.

Rails:

```shell
bin/rails g lostcoords_ui:agents
```

TypeScript:

```shell
bunx --no-install lc-check --agents
```

Run the setup command once and commit `AGENTS.md`. Keep the check in CI so the file stays aligned with the installed version’s guidance.

Rails:

```ruby
# test/lib/ui_agents_test.rb
require "test_helper"
require "lostcoords/ui/test/agents_assertions"

class UiAgentsTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::AgentsAssertions

  test("AGENTS.md has the kit's block for this version") { assert_lc_agents(root: Rails.root) }
end
```

TypeScript:

```shell
bunx --no-install lc-check --agents --check
```

## Refresh with the dependency update

Put the refresh command in the update job after the package manager installs the new lockfile. The commands work without a prompt. Run the check in the same change and include `AGENTS.md` with the dependency files. CI reports stale or missing guidance and leaves files as they are.

Rails:

From the Rails app root, install the gem from the updated lockfile and run the generator on the same branch as the dependency update.

```shell
bundle install
bin/rails generate lostcoords_ui:agents
```

Run the test that calls `assert_lc_checks` to verify the refreshed block. For example, if you use the test file shown in the [Testing guide](https://ui.lostcoords.com/testing), run `bin/rails test test/lib/ui_checks_test.rb`.

TypeScript:

```shell
bun install --frozen-lockfile
bunx --no-install lc-check --agents
bunx --no-install lc-check --agents --check
```

## What the block holds

- The kit's [rules](https://ui.lostcoords.com/rules), one line each.
- How to call a component, and the [option vocabulary](https://ui.lostcoords.com/theming).
- The rules for your own scripts, and for the page's lifecycle.
- The checks to keep in your tests.
- An index of every component's Markdown.

For ordinary UI work, start from `AGENTS.md` and follow the installed [Interface design](https://ui.lostcoords.com/interface-design) guide for the design brief and browser review. Use the component docs for unfamiliar options.

Choose the layout before browsing helpers. Build local components with HTML, CSS and the kit’s controls. Extract a shared primitive when separate uses reveal the same interaction, keeping product names, navigation and content in the app. Keep app-owned visual conventions outside the marked block. Record workflows such as localized copy review in an app-local skill, and link it from the app’s own instructions.

## Review the app’s components together

Start with an optional development gallery. Both commands keep existing files, so you can edit the examples.

Rails:

```shell
bin/rails g lostcoords_ui:gallery
```

TypeScript:

```shell
bunx --no-install lc-check --gallery ui_gallery.tsx
```

Rails:

Visit `/__development__/ui` in development. The page uses your application layout. Edit `app/views/ui_gallery/show.html.erb`.

TypeScript:

Import `UiGallery` and render `<UiGallery example={url.searchParams.get("example")} />` inside your normal layout on a development-only route. Use the request URL so the workshop link opens its detail view. Keep the file outside directories that automatically publish pages. The command registers no route.

Open Saturday schedule (`?example=desk`) to compare an app-owned grid and Details dialogs with the workshop directory and article. Open a row without a room, close with Escape and check that focus returns to its Details button. Replace the workshop examples with your app’s partials or components. Pass fictional data directly, including long labels, missing values and validation errors. Keep real records and live write actions out of the gallery.

Switch between light and dark, follow the card link with the keyboard and check the narrowest phone width. Compare the result with the actual screen before shipping.

## Docs for agents

- [llms.txt](https://ui.lostcoords.com/llms.txt) is the index of every page.
- [llms-rails.txt](https://ui.lostcoords.com/llms-rails.txt) and [llms-typescript.txt](https://ui.lostcoords.com/llms-typescript.txt) hold every page in one file, with one host's code.
- [api.json](https://ui.lostcoords.com/api.json) lists each component's options and parts, and [contract.json](https://ui.lostcoords.com/contract.json) every name an app may use.
- Each component and guide has a Markdown file, such as `/doc/components/button.md` and `/doc/guides/events.md`.

Online: https://ui.lostcoords.com/agents
