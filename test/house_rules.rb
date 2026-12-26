#!/usr/bin/env ruby
# frozen_string_literal: true

require "open3"
require "pathname"
require_relative "../lib/lostcoords/ui/browsers"

Dir.chdir(File.expand_path("..", __dir__))

Violation = Data.define(:path, :line, :message)

STYLESHEET = %r{\A(?:test/dummy/app/assets/tailwind|app/assets/tailwind|packages/ui/css)/.*\.css\z}
HOST_STYLESHEET = "test/dummy/app/assets/tailwind/application.css"
THEME_STYLESHEET = "packages/ui/css/theme.css"
HELPERS = "app/helpers/lostcoords/ui"

def tracked_files
  command = File.directory?(".jj") ? [ "jj", "file", "list" ] : [ "git", "ls-files", "--cached", "--others", "--exclude-standard" ]
  out, status = Open3.capture2(*command)
  abort "house-rules: could not list files" unless status.success?

  out.lines(chomp: true).uniq.select { |path| File.file?(path) }
end

# Follow the docs app's generated Rails imports to the files the gem ships, even on a clean
# checkout. The controls entry is an alternative to the full kit, so check it separately.
ENGINE_STYLESHEET = "app/assets/tailwind/lostcoords_ui/engine.css"
GENERATED_ENGINE_IMPORT = "test/dummy/app/assets/builds/tailwind/lostcoords_ui.css"
GENERATED_IMPORTS = {
  GENERATED_ENGINE_IMPORT => ENGINE_STYLESHEET,
  "test/dummy/app/assets/builds/tailwind/lostcoords_ui_document.css" => "packages/ui/css/document.css"
}.freeze
STYLESHEET_ENTRIES = [ HOST_STYLESHEET, "packages/ui/css/controls.css" ].freeze

def stylesheet_import_violations(files)
  imports = []
  pending = STYLESHEET_ENTRIES.dup
  visited = []
  until pending.empty?
    entry = pending.shift
    next if visited.include?(entry) || !File.file?(entry)

    visited << entry
    File.readlines(entry, chomp: true).each_with_index do |line, index|
      next unless (target = line[/^\s*@import\s+["'](\.[^"']+)["']/, 1])

      path = Pathname(File.expand_path(target, File.dirname(entry))).relative_path_from(Dir.pwd).to_s
      path = GENERATED_IMPORTS.fetch(path, path)
      imports << [ entry, path, index + 1 ]
      pending << path
    end
  end

  missing = imports.reject { |_, path, _| File.file?(path) }.map do |entry, path, line|
    Violation.new(entry, line, "imports #{path}, which does not exist")
  end

  engine_unreached = imports.none? { |entry, path, _| entry == HOST_STYLESHEET && path == ENGINE_STYLESHEET }
  engine_violation = engine_unreached ? [ Violation.new(HOST_STYLESHEET, 1, "does not import #{GENERATED_ENGINE_IMPORT}, so the gem never builds") ] : []

  unimported = (files.grep(STYLESHEET) - visited).map do |path|
    Violation.new(path, 1, "not imported by a stylesheet entry, so Tailwind never builds it")
  end

  missing + engine_violation + unimported
end

def css_without_comments(source)
  source.gsub(%r{/\*.*?\*/}m) { |comment| "\n" * comment.count("\n") }
end

def css_line(css, offset) = css[0, offset].count("\n") + 1

# Runtime state reaches markup as an attribute or ARIA state and is styled with a variant
# (`aria-expanded:`, `data-[closing]:`, `aria-[current=true]:`), never an authored state class.
def authored_state_class_violations(files)
  files.grep(STYLESHEET).flat_map do |path|
    css = css_without_comments(File.read(path))
    css.to_enum(:scan, /[^{};]+(?=\{)/m).flat_map do
      prelude, offset = Regexp.last_match[0], Regexp.last_match.begin(0)
      next [] if prelude.lstrip.start_with?("@")

      prelude.scan(/\.(?:open|active|is-[\w-]+)(?![\w-])/).uniq.map do |state|
        Violation.new(path, css_line(css, offset + prelude.index(state)), "`#{state}` is authored state; style it with a variant on an attribute")
      end
    end
  end
end

def js_state_class_violations(files)
  files.grep(%r{\A(?:test/dummy/app/javascript|packages/ui/js)/.*\.js\z}).flat_map do |path|
    File.readlines(path, chomp: true).each_with_index.flat_map do |line, index|
      line.scan(/classList\.(?:add|remove|toggle)\(\s*((?:["'][^"']*["']\s*,?\s*)+)/).flatten
        .flat_map { |args| args.scan(/["']([^"']*)["']/).flatten }
        .grep(/\A(?:open|active|is-[\w-]+)\z/).map do |state|
          Violation.new(path, index + 1, "`#{state}` is a state class; set an aria-* or data-* attribute and style it with a variant")
        end
    end
  end
end

BROWSER_SPECS = %r{\Atest/(?:docs/)?browser/.*\.js\z}

# Playwright treats the Promise an async predicate returns as truthy, so waitForFunction(async …) never waits.
# A fixed wait hides the state it stands for: wait for the state (ready, settled, a web-first assertion).
def browser_wait_violations(files)
  rules = {
    /waitForFunction\(\s*async\b/ => "waitForFunction resolves an async predicate at once; read window.Stimulus synchronously",
    /\bwaitForTimeout\(/ => "waitForTimeout is a sleep; wait for the state instead",
    /new Promise\(\s*\(?\s*\w+\s*\)?\s*=>\s*setTimeout\(/ => "a setTimeout promise is a sleep; wait for the state instead"
  }
  files.grep(BROWSER_SPECS).flat_map do |path|
    source = File.read(path)
    rules.flat_map do |pattern, message|
      source.enum_for(:scan, pattern).map { Violation.new(path, $~.pre_match.count("\n") + 1, message) }
    end
  end
end

# The browser floor is Lostcoords::Ui::BROWSERS (lib/lostcoords/ui/browsers.rb). A feature above it needs an
# @supports guard, or a `browser-compat: enhancement` comment on its line when nothing depends on it. Each is
# here for the floor browser that lacks it (MDN's browser-compat-data).
ABOVE_THE_BROWSER_FLOOR = {
  # Chrome 125, Safari 26, Firefox 147.
  "anchor-name" => /\banchor-name\s*:/,
  "position-anchor" => /\bposition-anchor\s*:/,
  "anchor()" => /\banchor\s*\(/,
  # Scroll-driven animations: Chrome 115, Safari 26, Firefox 159.
  "scroll-timeline" => /\bscroll-timeline(?:-[\w-]+)?\s*:/,
  "view-timeline" => /\bview-timeline(?:-[\w-]+)?\s*:/,
  "animation-timeline" => /\banimation-timeline\s*:/,
  # Chrome 118, Safari 26.4, Firefox 146.
  "@scope" => /@scope\b/,
  # Chrome 123, Safari 17.5, Firefox 120.
  "light-dark()" => /\blight-dark\s*\(/,
  # Chrome 123, Safari 26.2, Firefox 152.
  "field-sizing" => /\bfield-sizing\s*:/,
  # Chrome 129 only.
  "interpolate-size" => /\binterpolate-size\s*:/,
  # Relative colours: Chrome 122, Safari 18, Firefox 128.
  "relative oklch()" => /\boklch\s*\(\s*from\b/
}.freeze

def browser_floor_violations(files)
  files.grep(%r{\A(?:(?:test/dummy/)?app/assets/(?:tailwind|stylesheets)|packages/ui/css)/.*\.css\z}).flat_map do |path|
    blocks = []
    File.readlines(path, chomp: true).each_with_index.flat_map do |line, index|
      supports = line.match?(/@supports\b/)
      guarded = supports || blocks.any? || line.include?("browser-compat: enhancement")
      found = guarded ? [] : ABOVE_THE_BROWSER_FLOOR.select { |_, pattern| line.match?(pattern) }.keys
      line.each_char do |char|
        blocks.push(supports) if char == "{"
        blocks.pop if char == "}"
      end
      found.map { |feature| Violation.new(path, index + 1, "#{feature} is above the browser floor (#{Lostcoords::Ui.browser_floor}); guard it with @supports") }
    end
  end
end

# The literals a stylesheet may keep, each for a reason a token can't serve.
CSS_LITERAL_ALLOWED = {
  "packages/ui/css/components/avatar.css" => %w[1.5px 3px],
  "packages/ui/css/components/glass.css" => %w[1px 12px 24px],
  # Safari drops custom properties inside -webkit-backdrop-filter.
  "packages/ui/css/components/search.css" => %w[20px]
}.freeze

# Colours and pixel sizes are tokens: a literal elsewhere skips dark mode and drifts from the scale.
# Lengths come from calc(var(--spacing) * n) or a token. url() is skipped: a data URI cannot read a variable.
def css_literal_violations(files)
  (files.grep(STYLESHEET) - [ HOST_STYLESHEET, THEME_STYLESHEET ]).flat_map do |path|
    css = css_without_comments(File.read(path)).gsub(/url\([^)]*\)/) { |url| " " * url.size }
    allowed = CSS_LITERAL_ALLOWED.fetch(path, [])
    css.to_enum(:scan, /[\w-]+\s*:\s*[^;{}]+;/m).flat_map do
      declaration, offset = Regexp.last_match[0], Regexp.last_match.begin(0)
      declaration.scan(/#\h{3,8}\b|\brgba?\(|(?<![\w.-])\d*\.?\d+px\b/).uniq.reject { |literal| allowed.include?(literal) }.map do |literal|
        Violation.new(path, css_line(css, offset + declaration.index(literal)), "`#{literal}` is a literal; use a token or calc(var(--spacing) * n)")
      end
    end
  end
end

# Helpers load in the library's order, because later constants interpolate earlier ones; the emoji
# picker needs gems and has no builders.
def showcase_coverage_violations
  require_relative "../test/dummy/config/environment"
  shown = Showcase.sections.flat_map(&:builders)
  owned = Showcase.sections.flat_map(&:components)

  KitComponents.all.filter_map do |builder|
    path = Pathname(builder.path).relative_path_from(Dir.pwd).to_s
    if !shown.include?(builder.name)
      Violation.new(path, builder.line, "`#{builder.name}` has no runnable documentation; add an example to Showcase.sections")
    elsif owned.count(builder.name) != 1
      Violation.new(path, builder.line, "`#{builder.name}` must be documented by exactly one Showcase section; list it in that section's components")
    end
  end
end

# Every public --lc-* variable, which is every one in the kit's contract, has one row in the docs'
# settings tables: the theme-wide ones on the foundations page, each component's own on the theming
# page. A row names a variable that exists. The kit's working values are --_lc-* and need no row.
SETTINGS_TABLES = "test/dummy/app/models/docs_theming.rb"
def theming_table_violations
  require_relative "../test/dummy/config/environment"
  rows = (DocsFoundations::TOKENS + DocsFoundations::APPEARANCE + DocsTheming::SETTINGS).map(&:name).grep(/\A--lc-/)
  variables = Lostcoords::Ui::Contract.variables
  missing = (variables - rows).map { |name| "`#{name}` is public but has no row in the docs' settings tables; add it to DocsTheming::SETTINGS or DocsFoundations::APPEARANCE, or rename it --_lc-* if it is the kit's own" }
  stale = (rows - variables).map { |name| "`#{name}` has a row in the docs' settings tables but the kit no longer has it" }
  twice = rows.tally.select { |_, count| count > 1 }.keys.map { |name| "`#{name}` has more than one row in the docs' settings tables" }
  (missing + stale + twice).map { |message| Violation.new(SETTINGS_TABLES, 1, message) }
end

# One API vocabulary. A look is variant:, a colour role tone:, a scale size:, a state is named after
# its ARIA attribute, a part's attributes are <part>_attributes:, and the resting tone is :default.
# A component's options and its parts' are its declaration; a form builder's are its method's keywords.
BANNED_KEYWORDS = %w[ghost plain thick compact interactive surface active picked].freeze
def vocabulary_message(keyword, helper)
  return if keyword == "active" && helper == :lc_select_trigger
  return "`#{keyword}:` is not in the vocabulary; a look is variant:, a state takes its ARIA name" if BANNED_KEYWORDS.include?(keyword)

  "`#{keyword}:` styles a part; take #{keyword.delete_suffix('_class')}_attributes:" if keyword.end_with?("_class")
end

def vocabulary_violations
  require_relative "../test/dummy/config/environment"
  declared = Lostcoords::Ui::Component.all.flat_map do |component|
    path, line = Object.const_source_location(component.name)
    component.options.filter_map do |option|
      message = vocabulary_message(option.name.to_s, component.helpers.first)
      Violation.new(Pathname(path).relative_path_from(Dir.pwd).to_s, line, "#{component.name.demodulize}: #{message}") if message
    end
  end
  parts = Dir["lib/lostcoords/ui/{parts,form_builder}.rb"].flat_map do |path|
    File.readlines(path, chomp: true).each_with_index.flat_map do |line, index|
      keywords = line[/^\s*def \w+\(.*$/]&.scan(/(\w+):/)&.flatten || []
      keywords.filter_map { |keyword| vocabulary_message(keyword, nil) }.map { |message| Violation.new(path, index + 1, message) }
    end
  end
  neutral = Dir["#{HELPERS}/*_helper.rb", "lib/lostcoords/ui/{parts,form_builder}.rb"].flat_map do |path|
    File.readlines(path, chomp: true).each_with_index.filter_map do |line, index|
      Violation.new(path, index + 1, "`:neutral` is `:default`") if line.match?(/(?<![\w:]):neutral\b/)
    end
  end
  declared + parts + neutral
end

# Ruby emits lc-* classes only: a utility in a helper would need Tailwind to scan the gem, and a host
# could not restyle it from its own stylesheet.
def emitted_class_violations
  Dir["#{HELPERS}/*_helper.rb", "lib/lostcoords/ui/*.rb", "app/views/**/*.erb"].flat_map do |path|
    File.readlines(path, chomp: true).each_with_index.flat_map do |line, index|
      next [] if line.match?(/^\s*(#|raise\b)/) || line.include?("REMOVED_OPTIONS") || line.match?(/^\s+\w+: "/)

      line.scan(/class(?::|=)\s*"([^"]*)"/).flatten.flat_map { |list| list.gsub(/#\{[^}]*\}/, " ").split }.reject { |name| name.start_with?("lc-") }.map do |name|
        Violation.new(path, index + 1, "`#{name}` is not an lc-* class; style the element from its component stylesheet")
      end
    end
  end
end

def helper_namespace_violations
  Dir["#{HELPERS}/*_helper.rb"].flat_map do |path|
    File.readlines(path, chomp: true).each_with_index.filter_map do |line, index|
      name = line[/^\s*def ([a-z]\w*[!?]?)(?=[(\s]|$)/, 1]
      next unless name && !name.start_with?("lc_")

      Violation.new(path, index + 1, "`#{name}` must use the lc_ helper namespace")
    end
  end
end

# Tailwind drops a z-* class it cannot resolve without a warning, and the element loses its place in the
# stacking order. Named layers must come from a --z-index-* theme key and variables must be defined.
Z_CLASS = /(?<![\w-])-?z-(?!index\b)([\w.\[\]()-]+)/

# Gem sources stack in-page content only with the named layers (z-raised, z-sticky) or a --lc-z-* variable,
# so a host can reorder them in one place. The docs app may also use plain numbers inside its own blocks.
def z_index_violations(files)
  gem_css = files.grep(%r{\A(?:app|packages/ui/css)/.*\.css\z}).map { |path| File.read(path) }.join("\n")
  layers = gem_css.scan(/--z-index-([\w-]+)\s*:/).flatten

  files.grep(%r{\A(?:test/dummy/)?(?:app/(?:views|helpers|javascript)|packages/ui/js|lib)/.*\.(?:erb|rb|js)\z}).flat_map do |path|
    gem = !path.start_with?("test/dummy/")
    css = gem ? gem_css : files.grep(/\.css\z/).map { |file| File.read(file) }.join("\n")
    variables = css.scan(/(--[\w-]+)\s*:/).flatten
    File.readlines(path, chomp: true).each_with_index.flat_map do |line, index|
      line.scan(Z_CLASS).flatten.filter_map do |value|
        next if value == "auto" || value == "0" || layers.include?(value)
        next if !gem && value.match?(/\A(?:\d+|\[[^\]]+\])\z/)
        next if (variable = value[/\A\((--[\w-]+)\)\z/, 1]) && variables.include?(variable) && (!gem || variable.start_with?("--lc-z-"))

        Violation.new(path, index + 1, "`z-#{value}` is outside the layer scale; use z-raised or z-sticky")
      end
    end
  end
end

# Every kit rule sits in a layer, so a host rule or a utility can beat it. Only directives (@import, @source,
# @theme, @utility, @custom-variant), @property and @keyframes may stand at the top of a kit stylesheet.
TOP_LEVEL_ALLOWED = /\A@(?:layer|import|source|theme|utility|custom-variant|property|keyframes)\b/
def top_level_statements(css)
  statements = []
  depth = 0
  start = nil
  css.each_char.with_index do |char, index|
    start = index if depth.zero? && start.nil? && !char.match?(/\s/)
    case char
    when "{" then depth += 1
    when "}"
      depth -= 1
      (statements << [ css[start..index], start ]; start = nil) if depth.zero?
    when ";"
      (statements << [ css[start..index], start ]; start = nil) if depth.zero?
    end
  end
  statements
end

def unlayered_rule_violations(files)
  files.grep(%r{\A(?:app/assets/tailwind|packages/ui/css)/.*\.css\z}).flat_map do |path|
    css = css_without_comments(File.read(path))
    top_level_statements(css).reject { |statement, _| statement.match?(TOP_LEVEL_ALLOWED) }.map do |statement, offset|
      Violation.new(path, css_line(css, offset), "`#{statement[/\A[^{;]*/].strip}` is unlayered; put it in @layer components.lc")
    end
  end
end

# Breakpoints (utilities.css): Tailwind's named ones only, mobile-first, and container queries for
# the components whose layout follows their own width.
# - A width query, of the viewport or of a container, names its breakpoint (@variant sm, sm:,
#   @variant @md), never a number.
# - A max-* or `width <` query, viewport or container, says why it isn't mobile-first in an
#   `exception:` comment on its line or just above, or follows one that does.
# - The container-query components ask their container; a viewport query there is an exception too.
CONTAINER_QUERY_COMPONENTS = %w[card list-group row-link description-list field picker-panel feedback].
  map { |name| "packages/ui/css/components/#{name}.css" }.freeze
RAW_WIDTH_QUERY = /@(?:media|container)[^{]*\((?:min-|max-)?width\b[^)]*\d/
MAX_QUERY = /@media[^{]*\((?:max-width|width\s*<)|@container[^{]*\(width\s*<|@variant\s+@?max-|(?<![\w-])@?max-(?:sm|md|lg|xl):/
VIEWPORT_QUERY = /@media[^{]*\bwidth\b|@variant\s+(?:max-)?(?:sm|md|lg|xl)\b|(?<![\w@-])(?:max-)?(?:sm|md|lg|xl):/

# Whether the line, or the comment just above it, says `exception:`.
def exception_noted?(lines, index)
  return true if lines[index].include?("exception:")

  last = index - 1
  last -= 1 while last >= 0 && lines[last].strip.empty?
  return false unless last >= 0 && lines[last].include?("*/")

  first = last
  first -= 1 until first.zero? || lines[first].include?("/*")
  lines[first].lstrip.start_with?("/*") && lines[first..last].join(" ").include?("exception:")
end

def breakpoint_violations(files)
  files.grep(%r{\Apackages/ui/css/.*\.css\z}).flat_map do |path|
    lines = File.readlines(path, chomp: true)
    container_component = CONTAINER_QUERY_COMPONENTS.include?(path)
    excepted = false
    lines.each_with_index.filter_map do |line, index|
      next if line.strip.empty?

      code = line.sub(%r{/\*.*?(\*/|$)}, "").gsub(/"[^"]*"/, '""')
      query = code.match?(MAX_QUERY) || (container_component && code.match?(VIEWPORT_QUERY))
      noted = query && (excepted || exception_noted?(lines, index))
      excepted = noted
      if code.match?(RAW_WIDTH_QUERY)
        Violation.new(path, index + 1, "a width query names its breakpoint: @variant sm, md or lg, or @variant @md for a container, not a number")
      elsif query && !noted
        what = code.match?(MAX_QUERY) ? "a max-* or `width <` query" : "a viewport query in a component that asks its container"
        Violation.new(path, index + 1, "#{what} needs an `exception:` comment saying why")
      end
    end
  end
end

# Opacity, transforms and colours animate without laying the page out; a size, an offset or a spacing
# lays out the element and what follows it in every frame it plays. A transition or @keyframes in a kit
# stylesheet that moves one says why in an `exception:` comment on its line or just above.
LAYOUT_PROPERTY = /\A(?:all|(?:min-|max-)?(?:width|height|inline-size|block-size)|top|right|bottom|left|inset(?:-[\w-]+)?|
  margin(?:-[\w-]+)?|padding(?:-[\w-]+)?|gap|row-gap|column-gap|font-size|line-height|letter-spacing|border(?:-[\w-]+)?-width|
  flex(?:-basis|-grow|-shrink)?|grid-template-(?:columns|rows))\z/x

def animated_layout_violations(files)
  files.grep(%r{\A(?:app/assets/tailwind|packages/ui/css)/.*\.css\z}).flat_map do |path|
    lines = File.readlines(path, chomp: true)
    css = css_without_comments(File.read(path))
    transitions = css.to_enum(:scan, /(?<![\w-])transition(?:-property)?\s*:\s*([^;{}]+)/m).flat_map do
      offset = Regexp.last_match.begin(0)
      Regexp.last_match[1].split(/,(?![^(]*\))/).map { |part| [ part.strip.split(/\s+/).first, offset ] }
    end
    keyframes = css.to_enum(:scan, /@keyframes[^{]*\{((?:[^{}]|\{[^{}]*\})*)\}/m).flat_map do
      body, start = Regexp.last_match[1], Regexp.last_match.begin(1)
      body.to_enum(:scan, /([\w-]+)\s*:/).map { [ Regexp.last_match[1], start + Regexp.last_match.begin(0) ] }
    end
    (transitions + keyframes).filter_map do |property, offset|
      line = css_line(css, offset)
      next unless property&.match?(LAYOUT_PROPERTY) && !exception_noted?(lines, line - 1)

      Violation.new(path, line, "animating `#{property}` lays the page out in every frame; animate opacity, a transform or a colour, or say why in an `exception:` comment")
    end
  end
end

# A phone keeps :hover on the element a tap lands on until another one is tapped, so a hover-only
# look (a lift, a fill, a colour, a shadow) would stay on after the tap. Every :hover in the kit's CSS
# sits inside Tailwind's `@variant hover` or an `@media (hover: hover)`, so only a pointer that
# hovers sees it; press feedback is :active. A :hover that must apply everywhere says why in an
# `exception:` comment on its line or just above.
HOVER_GUARD = /@variant\s+hover\b|@media[^{]*\(\s*hover\s*:\s*hover\s*\)/
def hover_violations_in(path, source)
  lines = source.lines(chomp: true)
  css = css_without_comments(source).gsub(/"[^"\n]*"/, %q(""))
  headers = []
  start = 0
  found = []
  css.each_char.with_index do |char, offset|
    next unless "{};".include?(char)

    if char == "{"
      header = css[start...offset]
      headers << header
      unless headers.any? { |outer| outer.match?(HOVER_GUARD) }
        header.to_enum(:scan, /:hover\b/).each do
          number = css_line(css, start + Regexp.last_match.begin(0))
          next if exception_noted?(lines, number - 1)

          found << Violation.new(path, number, "`:hover` outside `@variant hover` or `@media (hover: hover)` stays on after a tap on a phone; wrap it, or say why in an `exception:` comment")
        end
      end
    elsif char == "}"
      headers.pop
    end
    start = offset + 1
  end
  found.uniq
end

# Include Tailwind's own utility and variant bodies, which the app's selector
# checks normally leave out. Keep the lines so exceptions apply to one declaration.
def focus_clearance_violations_in(path, source)
  require_relative "../lib/lostcoords/ui/view_check"
  lines = source.lines
  css = source.gsub(/@utility\s+/, ".").gsub(/@variant\b/, "@media")
  Lostcoords::Ui::ViewCheck::Stylesheet.new(path, css).focus_clearance.filter_map do |finding|
    next if exception_noted?(lines, finding.line - 1)

    Violation.new(path, finding.line, finding.message)
  end
end

def focus_clearance_violations(files)
  files.grep(%r{\Apackages/ui/css/.*\.css\z}).flat_map { |path| focus_clearance_violations_in(path, File.read(path)) }
end

def hover_violations(files)
  files.grep(%r{\Apackages/ui/css/.*\.css\z}).flat_map { |path| hover_violations_in(path, File.read(path)) }
end

# A scroll listener runs on every frame of a scroll, and one that reads the layout forces it each time
# (lc_toc measured every section per scroll frame until 0.21, the app header followed the scroll until
# 0.18.6). Follow the scroll with an IntersectionObserver or a scroll-driven animation in CSS; a
# listener that must stay says why in an `exception:` comment on its line or in the comment just above.
SCROLL_LISTENER = /addEventListener\(\s*["']scroll["']|\bscroll@(?:window|document)\b/
def scroll_listener_violations(files)
  files.grep(%r{\A(?:app/(?:helpers|views)|packages/ui/js|lib)/.*\.(?:js|rb|erb)\z}).flat_map do |path|
    lines = File.readlines(path, chomp: true)
    lines.each_with_index.filter_map do |line, index|
      next unless line.match?(SCROLL_LISTENER)

      above = lines[0...index].reverse.take_while { |previous| previous.strip.start_with?("//", "#") }
      next if [ line, *above ].any? { |text| text.include?("exception:") }

      Violation.new(path, index + 1, "a scroll listener runs on every frame of a scroll; use an IntersectionObserver or a scroll-driven animation, or say why in an `exception:` comment")
    end
  end
end

# The kit's modules speak to whatever swaps the page through helpers/host.js (lc:leave, lc:arrive,
# host.keep, host.visit), so a host other than Turbo can carry them. `turbo:` and `Turbo.` stay in
# helpers/hosts/ (Turbo's adapter and the Turbo half of each module that has one) and in the modules
# that are Turbo's own: a feature with no counterpart elsewhere. Controllers still listening to Turbo
# are listed until their conversion (B9) moves them to lc:leave and lc:arrive.
TURBO_OWN = %r{\Apackages/ui/js/helpers/(?:hosts/.*|poll|lazy_frame|validate|modal_prefetch|module_preload)\.js\z}
TURBO_PENDING = %r{\Apackages/ui/js/controllers/lc_snap_sheet_controller\.js\z}
TURBO_REFERENCE = /\bturbo:|\bTurbo\./
def turbo_reference_violations(files)
  files.grep(%r{\Apackages/ui/js/.*\.js\z}).reject { |path| path.match?(TURBO_OWN) || path.match?(TURBO_PENDING) }.flat_map do |path|
    File.readlines(path, chomp: true).each_with_index.filter_map do |line, index|
      next if line.strip.start_with?("//", "*") || !line.match?(TURBO_REFERENCE)

      Violation.new(path, index + 1, "names Turbo; listen for lc:leave or lc:arrive, keep with host.keep and visit with host.visit, or put the Turbo part in helpers/hosts/turbo/")
    end
  end
end

if $PROGRAM_NAME == __FILE__
  files = tracked_files
  violations = focus_clearance_violations(files) + turbo_reference_violations(files) + breakpoint_violations(files) + hover_violations(files) + animated_layout_violations(files) + scroll_listener_violations(files) +
    stylesheet_import_violations(files) + authored_state_class_violations(files) +
    js_state_class_violations(files) + css_literal_violations(files) +
    showcase_coverage_violations + theming_table_violations + helper_namespace_violations + vocabulary_violations + emitted_class_violations + z_index_violations(files) +
    unlayered_rule_violations(files) + browser_wait_violations(files) + browser_floor_violations(files)

  if violations.any?
    violations.each { |violation| warn "#{violation.path}:#{violation.line}: #{violation.message}" }
    exit 1
  end

  puts "House rules passed"
end
