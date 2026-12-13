require "json"
require "yaml"

module Lostcoords::Ui
  # spec/view_check.yml, the one table of the kit's checks, read with packages/ui/rules.json (which
  # lists each finding's id under its rule): every finding's id, rule, message, hosts, severity and
  # fixtures, and the data the checks judge by (the look families, the removed controllers). ViewCheck,
  # MotionCheck and StylesheetCheck take their rule names and warnings from it, and bin/spec writes
  # the same into packages/ui/check/generated/findings.ts for lc-check, so neither host has a copy.
  module ViewCheckTable
    extend self

    FILE = File.expand_path("../../../spec/view_check.yml", __dir__)
    RULES_FILE = File.expand_path("../../../packages/ui/rules.json", __dir__)

    Finding = Data.define(:id, :rule, :check, :message, :text, :hosts, :severity, :fixtures) do
      def severity_on(host) = severity.is_a?(Hash) ? severity.fetch(host.to_s) : severity
      def warning?(host) = severity_on(host) == "warning"
    end

    def data = @data ||= YAML.load_file(FILE)

    def findings
      @findings ||= data.fetch("findings").map do |row|
        Finding.new(id: row.fetch("id").to_sym, rule: row.fetch("rule"), check: row.fetch("check"), message: row.fetch("message"), text: row["text"],
          hosts: row.fetch("hosts"), severity: row.fetch("severity"), fixtures: row.fetch("fixtures"))
      end
    end

    def rules = @rules ||= JSON.parse(File.read(RULES_FILE)).fetch("rules")

    # The rule's number in the README: its place in rules.json.
    def number(rule_id) = rules.index { it.fetch("id") == rule_id }.then { it ? it + 1 : raise(KeyError, "no rule #{rule_id}") }

    def find(id) = findings.find { it.id == id.to_sym }
    def check(name) = findings.select { it.check == name }

    # { id => "3. Only published names" } for the findings one check reads.
    def headlines(check)
      check(check).to_h { [ it.id, "#{number(it.rule)}. #{it.message}" ] }
    end

    def warnings(host, check) = check(check).select { it.hosts.include?(host.to_s) && it.warning?(host) }.map(&:id)

    # The assertions (or lc-check) that hold a rule on a host: what its findings' checks name, and the
    # rule's own "checks" in rules.json.
    def held_by(rule, host)
      row = rules.find { it.fetch("id") == rule }
      from_findings = findings.select { it.rule == rule && it.hosts.include?(host.to_s) }.flat_map { data.fetch("checks").fetch(it.check).fetch(host.to_s) }
      (from_findings + (row.dig("checks", host.to_s) || [])).uniq
    end

    # The findings of a rule, as the fragments the rule's text lists: web_rules' "{findings}".
    def listed(rule) = findings.select { it.rule == rule && it.text }.map(&:text)

    # A rule's text, with its findings' fragments where it says {findings}.
    def rule_text(row) = row.fetch("text").sub("{findings}") { sentence(listed(row.fetch("id"))) }

    def sentence(items) = items.size > 1 ? "#{items[0..-2].join(", ")} and #{items.last}" : items.first.to_s

    def looks
      data.fetch("looks").map { |look| { utility: Regexp.new(look["utility"]), family: look["family"].to_sym, properties: Regexp.new(look["properties"]), says: look["says"], options: look["options"].map(&:to_sym) } }
    end

    def removed_controllers(host) = data.fetch("removed_controllers").transform_values { it.fetch(host.to_s) }
    def panel_actions(host) = data.fetch("panel_actions").transform_values { |texts| texts.fetch(host.to_s) }
    def spacing_steps = data.fetch("spacing_steps").transform_keys(&:to_s)
  end
end
