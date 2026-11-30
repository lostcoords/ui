require "prism"

# The values each option of a helper takes, read from the kit itself rather than written down. Every
# option with a fixed set of values goes through lc_option!, which names that set when it rejects a
# value. So each keyword is tried once with a value no set holds, and the set comes back in the
# error. A helper that hands an option on to another (lc_dialog's trigger_variant: to lc_button)
# is covered the same way.
module DocsOptions
  PROBE = :__docs_probe__
  REJECTED = /Invalid \w+: #{Regexp.escape(PROBE.inspect)}\. Expected one of: (.*)\z/

  # Arguments for the helpers that check something else before their options: positional, then
  # keywords. Any other helper gets "x" for each required argument.
  ARGUMENTS = {
    lc_avatar_badge: [ [ "check" ], {} ],
    lc_icon: [ [ "check" ], {} ],
    lc_link: [ [ "x", "/" ], {} ],
    lc_button_link_to: [ [ "x", "/" ], {} ],
    lc_button_to: [ [ "x", "/" ], {} ],
    lc_form_with: [ [], { url: "/" } ],
    lc_dialog: [ [], { label: "x" } ],
    lc_select_trigger: [ [], { label: "x" } ],
    lc_sheet: [ [], { aria: { label: "x" } } ],
    lc_table: [ [], { label: "x" } ],
    lc_copy_button: [ [], { value: "x" } ],
    lc_collapsible: [ [], { title: "x" } ],
    lc_menu_radio: [ [], { checked: false } ],
    lc_menu_checkbox: [ [], { checked: false } ],
    lc_toggle_group_item: [ [], { value: "x" } ]
  }.freeze

  # { keyword => ["inspected value", …] } for each keyword that takes a fixed set.
  def self.for(helper, signature, view)
    (@options ||= {})[helper] ||= probe(helper, signature, view)
  end

  def self.probe(helper, signature, view)
    parameters = Prism.parse("def #{signature}; end").value.statements.body.first.parameters
    return {} unless parameters

    positional, given = ARGUMENTS.fetch(helper, [ [], {} ])
    positional = parameters.requireds.map { "x" } if positional.empty?
    keywords = parameters.keywords.grep(Prism::RequiredKeywordParameterNode).to_h { |keyword| [ keyword.name, "x" ] }.merge(given)
    # A required keyword with a set of its own (lc_select_trigger's popup:) takes its first value.
    keywords.keys.each do |name|
      values = rejected(view, helper, positional, keywords.merge(name => PROBE))
      keywords[name] = literal(values.first) if values
    end

    parameters.keywords.filter_map do |keyword|
      values = rejected(view, helper, positional, keywords.merge(keyword.name => PROBE))
      [ keyword.name, values ] if values
    end.to_h
  end

  # An inspected symbol, boolean or integer back as itself.
  def self.literal(text)
    case text
    when /\A:"?([^"]+)"?\z/ then $1.to_sym
    when "true", "false" then text == "true"
    when /\A\d+\z/ then text.to_i
    else text
    end
  end

  # The values lc_option! listed when it rejected the probe, or nil.
  def self.rejected(view, helper, positional, keywords)
    view.call.public_send(helper, *positional, **keywords) { "x" }
    nil
  rescue ArgumentError => error
    error.message[REJECTED, 1]&.scan(/%i\[[^\]]*\]|[^,\s][^,]*/)
  rescue StandardError
    nil
  end
end
