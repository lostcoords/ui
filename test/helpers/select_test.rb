require "test_helper"

module Lostcoords::Ui
  class SelectTest < HelperTest
    test "a target or action in data: warns, once, that it binds to the span, and input_attributes: does not" do
      logged = StringIO.new
      logger, Rails.logger = Rails.logger, ActiveSupport::Logger.new(logged)
      Lostcoords::Ui.instance_variable_set(:@misused, nil)
      2.times { view.lc_select([], name: "unit", data: { repeat_picker_target: "unit", role: "box" }) }
      view.lc_select([], name: "unit", input_attributes: { data: { repeat_picker_target: "unit" } })
      view.lc_input(name: "q", data: { form_target: "q" })
      view.lc_input(name: "q", icon: "magnifying-glass", data: { action: "input->form#filter" })
      Rails.env = "production"
      view.lc_select([], name: "unit", data: { other_target: "unit" })

      assert_equal [ "lostcoords-ui: lc_select puts data: { repeat_picker_target } on its <span>, not on the control; pass it in input_attributes: { data: { … } }",
        "lostcoords-ui: lc_input puts data: { action } on its <span>, not on the control; pass it in input_attributes: { data: { … } }" ], logged.string.lines(chomp: true).map { it.sub(/\A.*?(lostcoords-ui:)/, '\\1') }
    ensure
      Rails.env = "test"
      Rails.logger = logger
    end
  end
end
