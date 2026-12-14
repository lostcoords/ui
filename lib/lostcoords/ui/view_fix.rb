require "lostcoords/ui/view_check"

module Lostcoords::Ui
  # Applies the replacement a ViewCheck finding prints, for the findings whose replacement is exact text:
  #
  #   ViewFix.new(ViewCheck.new(root: Rails.root, rules: %i[spacing_step])).apply(write: false)
  #
  # spacing_step names the class that stands for the one in the file (`gap-3` is `gap-related`), so the fix
  # swaps that class on the finding's line. hand_rolled_stack is not fixable: its replacement changes the
  # element's tags and takes its other classes and attributes into class:, which text alone can't pair up.
  # apply(write: false) only reports; write: true saves the files. A finding whose class is not on its line
  # as written (built from parts, or spread over lines) is skipped, and reported as such.
  class ViewFix
    FIXABLE = %i[spacing_step].freeze

    Change = Data.define(:path, :line, :from, :to) do
      def to_s = "#{path}:#{line}: #{from} -> #{to}"
    end
    Result = Data.define(:changes, :skipped)

    REPLACEMENT = /\A`[^`]+` counts the spacing in numbers; the kit names the step, `([^`]+)`/

    USAGE = "Usage: bin/rails lostcoords_ui:fix[#{FIXABLE.join("|")}] (WRITE=1 saves the files)".freeze

    # What bin/rails lostcoords_ui:fix does in an app: the app's allowlist applies. False for a rule it can't fix.
    def self.run(root, rule, write: false, out: $stdout)
      return false unless FIXABLE.map(&:to_s).include?(rule.to_s)

      check = ViewCheck.new(root:, allow: Allow.for(:views), own: Allow.for(:contract).keys, rules: [ rule.to_sym ])
      result = new(check).apply(write:)
      out.puts result.changes
      out.puts "#{result.changes.size} #{write ? "changed" : "to change (WRITE=1 saves them)"}."
      out.puts "Left for you, as the class is not on its line as written:", result.skipped unless result.skipped.empty?
      true
    end

    def initialize(check)
      @check = check
    end

    def apply(write: false)
      changes = []
      skipped = []
      fixes.group_by(&:path).each do |path, found|
        file = File.join(@check.root, path)
        lines = File.readlines(file)
        found.each do |finding|
          from = finding.token
          to = finding.message[REPLACEMENT, 1]
          pattern = /(?<![\w:\/\[-])#{Regexp.escape(from)}(?![\w\/\[.%-])/
          line = lines[finding.line - 1]
          if to && line&.match?(pattern)
            lines[finding.line - 1] = line.gsub(pattern, to)
            changes << Change.new(path:, line: finding.line, from:, to:)
          else
            skipped << finding
          end
        end
        File.write(file, lines.join) if write && changes.any? { it.path == path }
      end
      Result.new(changes:, skipped:)
    end

    private

    def fixes
      @check.findings.select { FIXABLE.include?(it.rule) && it.line }.uniq { [ it.path, it.line, it.rule, it.token ] }
    end
  end
end
