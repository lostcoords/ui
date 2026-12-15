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
bunx lc-check --agents
```

Run the command again after each upgrade. Keep the check in your tests so the generated block includes the installed version’s rules and guides.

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
bunx lc-check --agents --check
```

## What the block holds

- The kit's [rules](https://ui.lostcoords.com/rules), one line each.
- How to call a component, and the [option vocabulary](https://ui.lostcoords.com/theming).
- The rules for your own scripts, and for the page's lifecycle.
- The checks to keep in your tests.
- An index of every component's Markdown.

It points agents to the installed version of the [Interface design](https://ui.lostcoords.com/interface-design) guide when they build or review UI, and to the component docs for unfamiliar options.

## Docs for agents

- [llms.txt](https://ui.lostcoords.com/llms.txt) is the index of every page.
- [llms-rails.txt](https://ui.lostcoords.com/llms-rails.txt) and [llms-typescript.txt](https://ui.lostcoords.com/llms-typescript.txt) hold every page in one file, with one host's code.
- [api.json](https://ui.lostcoords.com/api.json) lists each component's options and parts, and [contract.json](https://ui.lostcoords.com/contract.json) every name an app may use.
- Each component and guide has a Markdown file, such as `/doc/components/button.md` and `/doc/guides/events.md`.

Online: https://ui.lostcoords.com/agents
