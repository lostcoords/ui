require "test_helper"
require "open3"
require "tmpdir"
require "lostcoords/ui/view_fix"

module Lostcoords::Ui
  class ViewFixTest < ActiveSupport::TestCase
    VIEW = <<~'ERB'
      <%= lc_card class: "gap-3 md:p-4" do %>
        <%= lc_text "Hi", class: "mt-2 gap-3" %>
      <% end %>
      <%= lc_card class: "gap-#{size}" do %>x<% end %>
    ERB

    test "a dry run reports each replacement the finding prints and writes nothing" do
      in_app("app/views/a.html.erb" => VIEW) do |root|
        result = ViewFix.new(check(root)).apply

        assert_equal [ [ 1, "gap-3", "gap-heading" ], [ 2, "mt-2", "mt-related" ], [ 2, "gap-3", "gap-heading" ] ], result.changes.map { [ it.line, it.from, it.to ] }.first(3)
        assert_equal VIEW, File.read(File.join(root, "app/views/a.html.erb"))
      end
    end

    test "write: true saves the replacements, and a second check has nothing left to fix" do
      in_app("app/views/a.html.erb" => VIEW) do |root|
        ViewFix.new(check(root)).apply(write: true)
        text = File.read(File.join(root, "app/views/a.html.erb"))

        assert_includes text, %(class: "gap-heading md:p-4")
        assert_includes text, %(class: "mt-related gap-heading")
        assert_includes text, 'class: "gap-#{size}"', "a class built from parts is left as written"
        assert_empty ViewFix.new(check(root)).apply.changes
      end
    end

    test "the allowlist keeps a finding out of the fix, and hand_rolled_stack is not fixable" do
      files = { "app/views/a.html.erb" => %(<%= lc_card class: "gap-3" do %>x<% end %>\n<div class="grid gap-3"></div>\n) }
      in_app(files) do |root|
        allowed = ViewCheck.new(root:, rules: %i[spacing_step], allow: { "app/views/a.html.erb:spacing_step:gap-3" => "kept on purpose" })

        assert_empty ViewFix.new(allowed).apply.changes
        assert_equal [ :spacing_step ], ViewFix::FIXABLE
      end
    end

    test "run is a dry run unless write: true, and refuses a rule it can't fix" do
      in_app("app/views/a.html.erb" => %(<%= lc_card class: "gap-3" do %>x<% end %>\n)) do |root|
        path = File.join(root, "app/views/a.html.erb")
        out = StringIO.new

        assert ViewFix.run(root, "spacing_step", out:)
        assert_match(%r{a\.html\.erb:1: gap-3 -> gap-heading}, out.string)
        assert_match(/1 to change \(WRITE=1 saves them\)/, out.string)
        assert_includes File.read(path), "gap-3"

        out = StringIO.new
        ViewFix.run(root, "spacing_step", write: true, out:)
        assert_match(/1 changed/, out.string)
        assert_includes File.read(path), "gap-heading"
        assert_not ViewFix.run(root, "hand_rolled_stack", out:)
      end
    end

    test "bin/rails lostcoords_ui:fix runs on the docs app, and names its usage without a rule" do
      output, status = Open3.capture2e("bin/rails", "lostcoords_ui:fix[spacing_step]", chdir: Engine.root)
      assert status.success?, output
      assert_match(/\d+ to change \(WRITE=1 saves them\)\./, output)

      output, status = Open3.capture2e("bin/rails", "lostcoords_ui:fix", chdir: Engine.root)
      assert_not status.success?
      assert_includes output, "Usage: bin/rails lostcoords_ui:fix[spacing_step]"
    end

    private

    def check(root) = ViewCheck.new(root:, rules: %i[spacing_step])

    def in_app(files)
      Dir.mktmpdir do |root|
        files.each do |path, text|
          FileUtils.mkdir_p(File.dirname(File.join(root, path)))
          File.write(File.join(root, path), text)
        end
        yield root
      end
    end
  end
end
