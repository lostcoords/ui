require "test_helper"
require "lostcoords/ui/view_check"
require "lostcoords/ui/motion_check"

module Lostcoords::Ui
  # spec/view_check.yml, the one table of findings: its rows hold together with packages/ui/rules.json,
  # and each row's fixtures give the finding when bad and don't when good (packages/ui/check/table.test.ts runs
  # the same rows through lc-check).
  class ViewCheckTableTest < ActiveSupport::TestCase
    HOST = "rails".freeze

    test "each finding is in one rule, and each rule lists its findings" do
      ids = ViewCheckTable.findings.map(&:id)

      assert_equal ids.uniq, ids
      ViewCheckTable.findings.each do |finding|
        row = ViewCheckTable.rules.find { it["id"] == finding.rule }
        assert row, "#{finding.id} names rule #{finding.rule}, which rules.json lacks"
        assert_includes row["findings"], finding.id.to_s, "rules.json lists #{finding.id} under #{finding.rule}"
        assert_equal %w[rails typescript], finding.hosts.sort, "#{finding.id} fixtures for each host it names"
        assert_equal finding.hosts.sort, finding.fixtures.keys.sort
      end
      listed = ViewCheckTable.rules.flat_map { it["findings"] || [] }
      assert_equal ids.map(&:to_s).sort, listed.sort
      assert ViewCheckTable.rules.all? { |row| row["text"].include?("{findings}") ? ViewCheckTable.listed(row["id"]).size == row["findings"].size - 1 || ViewCheckTable.listed(row["id"]).any? : true }
    end

    test "every finding ViewCheck reports is a row, and a row's severity is its warning" do
      assert_equal ViewCheckTable.check("views").select { it.hosts.include?(HOST) }.map(&:id).sort, ViewCheck::RULES.keys.sort
      assert_equal %i[focus_clearance hand_built_widget hand_rolled_stack page_event rebuilt spacing_step], ViewCheck::WARNINGS.sort
    end

    ViewCheckTable.findings.select { it.hosts.include?(HOST) }.each do |finding|
      test "#{finding.id}: its bad fixtures give it and its good one doesn't" do
        fixture = finding.fixtures.fetch(HOST)

        Array(fixture.fetch("bad")).each { |bad| assert_includes found(finding, fixture, bad), finding.id, "#{finding.id} not found in #{bad.inspect}" }
        assert_not_includes found(finding, fixture, fixture.fetch("good")), finding.id, "#{finding.id} found in #{fixture["good"].inspect}"
      end
    end

    private
      # The ids the check reports for a fixture.
      def found(finding, fixture, source)
        case finding.check
        when "views"
          Dir.mktmpdir do |root|
            path = File.join(root, fixture.fetch("path"))
            FileUtils.mkdir_p(File.dirname(path))
            File.write(path, source)
            found = ViewCheck.new(root:, rules: [ finding.id ]).findings
            found.each { |each| assert_equal finding.warning?(HOST), each.warning? if each.rule == finding.id }
            found.map(&:rule)
          end
        when "motion" then MotionCheck.new(source).findings.map(&:kind)
        when "stylesheet" then StylesheetCheck.new(source).findings.map(&:kind)
        end
      end
  end
end
