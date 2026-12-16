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

In Wariwari and Sagyocafe, use the app’s regular dependency update to install the new gem, then run the generator from the Rails app root. Use the gem from that update’s lockfile when running it. For an update branch with the new lockfile already written, the commands are:

```shell
bundle install
bin/rails generate lostcoords_ui:agents
```

Wariwari checks the block with `bin/rails test test/lib/ui_checks_test.rb`. Sagyocafe checks it with `bin/rails test test/lib/lostcoords_ui_test.rb`. Both use `assert_lc_checks`. A dependency bot workflow that only changes the lockfile can run this refresh on the same update branch before the check.

In a TypeScript app, run the installed CLI after installing the update:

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

For ordinary UI work, start from `AGENTS.md` and follow its link to the installed [Interface design](https://ui.lostcoords.com/interface-design) guide. The guide covers the design brief, comparing the result with an adjacent screen and walking the important browser states. Use the component docs for unfamiliar options.

Keep your app’s visual conventions, vocabulary and review shortcuts outside the marked block so updates preserve them. A local skill can capture a workflow specific to the app, such as Wariwari’s localized UI copy review or Sagyocafe’s station-page scenarios. Link it from your own instructions and use the installed guide for the shared workflow.

## Docs for agents

- [llms.txt](https://ui.lostcoords.com/llms.txt) is the index of every page.
- [llms-rails.txt](https://ui.lostcoords.com/llms-rails.txt) and [llms-typescript.txt](https://ui.lostcoords.com/llms-typescript.txt) hold every page in one file, with one host's code.
- [api.json](https://ui.lostcoords.com/api.json) lists each component's options and parts, and [contract.json](https://ui.lostcoords.com/contract.json) every name an app may use.
- Each component and guide has a Markdown file, such as `/doc/components/button.md` and `/doc/guides/events.md`.

Online: https://ui.lostcoords.com/agents
