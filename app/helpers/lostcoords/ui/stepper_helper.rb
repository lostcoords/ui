module Lostcoords::Ui
  module Stepper
    extend Component
    component classes: %w[lc-stepper], slots: %w[stepper stepper-link stepper-marker stepper-number stepper-status stepper-step stepper-title]
    event "lc-form-steps:change", "Another step is shown", detail: { index: "The step's position, from 0", id: "Its id" }
    event "lc-form-steps:shown", "A step was shown, on the step itself", detail: { index: "The step's position, from 0", id: "Its id" }
    event "lc-form-steps:left", "A step was left, on the step itself", detail: { index: "The step's position, from 0", id: "Its id" }
    element :ol, only: :lc_stepper
    element :li, only: :step
    option :label, "Names the list, such as \"Sign-up progress\"", required: true
    option :step, "The step the person is on, by its index from 0; the steps before it are done. Or pass value:", [ Integer ], default: nil, only: :lc_stepper
    option :value, "The step the person is on, by its value or title, in place of step:", only: :lc_stepper
    argument :title, "The step's name", only: :step
    option :value, "What lc_stepper's value: calls it; its title by default", only: :step
    option :href, "Links the step, such as a done step back to its page", only: :step
    removed :current, "use step: for its index, or value: for its value or title", "0.24.0"
  end

  module FormSteps
    extend Component
    component classes: %w[lc-form-steps], slots: %w[form-steps form-steps-back form-steps-echo form-steps-nav form-steps-next form-steps-step form-steps-submit], controllers: %w[lc-form-steps],
      attributes: %w[data-lc-skip-if data-lc-ready-if data-lc-step-enter data-lc-echo data-lc-echo-blank data-lc-echo-filled]
    element :div, only: :lc_form_steps
    element :fieldset, only: :step
    element :span, only: :echo
    option :id, "The id each step's fieldset id starts from (\"<id>-1\"), which the URL's hash names", required: true
    option :label, "Names the stepper above the steps", required: true
    option :step, "The index of the step the form opens on, from 0, such as the step a failed submit's errors are in; without one it opens on the step the URL's hash names, or on the first step with an invalid field, or the first", [ Integer ], default: nil
    removed :current, "use step:, the index of the step it opens on", "0.24.0"
    option :submit, "The text of a submit button at the end of the last step; leave it out to put your own in the last step"
    option :back_label, "The Back button's text", default: -> { Support.t("lostcoords.ui.form_steps.back") }
    option :next_label, "The Next button's text", default: -> { Support.t("lostcoords.ui.form_steps.next") }
    argument :title, "The step's name: its fieldset's legend and its entry in the stepper", only: :step
    argument :block, "The step's fields", only: :step
    option :label, "The step's name in the stepper, when the title is too long for it; the title stays the legend", only: :step, default: nil
    option :hint, "As on lc_fieldset, but before the fields", only: :step
    option :skip_if, "A CSS selector: while it matches inside the form, the step is disabled, so its fields neither stop Next nor submit, and Next, Back and the stepper pass over it. Not on the last step. To pass over one part of a step, put data-lc-skip-if on any element in it, or skip_if: on an lc_fieldset", only: :step, default: nil
    option :ready_if, "A CSS selector: Next is disabled, and the stepper's links don't go past the step, until it matches inside the form. Whatever the page does to make it match (an element a search renders, an attribute a script sets) is the step becoming ready", only: :step, default: nil
    argument :name, "The name of the field whose answer it shows, such as \"signup[email]\"", only: :echo
    option :blank, "What it shows while the field has no answer", only: :echo, default: nil
    option :filled, "What it shows in place of the answer once there is one, such as \"Yes\"", only: :echo, default: nil
    key "Enter", "In a field, presses the step's data-lc-step-enter button; without one, on a step before the last, goes to the next step instead of submitting the form"
    aria "aria-current", "step, on the step shown in the stepper"
  end

  module StepperHelper
    # Where a person is in a sequence: an ordered list of steps, those before the current one done,
    # the current one (step: or value:) marked aria-current="step", the rest upcoming. data-state on
    # each step says which. A done step with href: links back.
    #
    #   <%= lc_stepper label: "Sign-up progress", step: 1 do |stepper| %>
    #     <%= stepper.step "Account", href: account_path %>
    #     <%= stepper.step "Profile" %>
    #     <%= stepper.step "Confirm" %>
    #   <% end %>
    def lc_stepper(**options, &block)
      Stepper.parse(options) => [ { label:, step:, value: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "lc_stepper needs step: (an index) or value:, not both" unless step.nil? != value.nil?
      stepper = Parts::Stepper.new(self)
      capture(stepper, &block) if block
      raise ArgumentError, "lc_stepper needs at least one step" if stepper.steps.empty?

      index = step ? (step if (0...stepper.steps.size).cover?(step)) : stepper.steps.index { it.value == value.to_s }
      raise ArgumentError, "#{step ? "step: #{step}" : "value: #{value.inspect}"} is not a step" unless index

      lc_stepper_list(stepper.steps, index, label, attributes)
    end

    # One form in steps: each step is a fieldset, shown one at a time under an lc_stepper. Next
    # checks the step's fields with the browser's own constraint validation before it moves on, and
    # Back moves back with every value kept: the hidden steps stay in the form and submit with it. The
    # URL's hash names the step (#<id>-2), so a reload opens on it. Without JavaScript it is one long
    # form, every step showing, and the stepper's links jump to each. Enter in a field of a middle
    # step presses Next, or the step's own button marked data-lc-step-enter. A step changing
    # dispatches lc-form-steps:change with { index, id }; the step shown dispatches
    # lc-form-steps:shown and the step left lc-form-steps:left, with the same detail.
    #
    # The shown step carries data-current from the server, and with scripting the others stay out of
    # sight until the controller shows them, so the form never flashes whole before it loads (without
    # JavaScript they all show). A disabled step
    # is passed over, and skip_if: disables a step while its selector matches in the form; the same
    # selector in data-lc-skip-if on any element in a step hides and disables just that element.
    # ready_if: holds Next until its selector matches. label: names a step in the stepper apart
    # from its legend, and hint: renders before the fields. steps.echo shows what an earlier step's field holds, as on a confirm step.
    #
    #   <%= lc_form_with model: @signup do |form| %>
    #     <%= lc_form_steps id: "signup", label: "Sign-up progress", submit: "Create account" do |steps| %>
    #       <%= steps.step "Account" do %>
    #         <%= form.field :email, as: :email_field, required: true %>
    #       <% end %>
    #       <%= steps.step "Profile" do %>…<% end %>
    #       <%= steps.step "Confirm" do %>
    #         <%= steps.echo "signup[email]" %>
    #       <% end %>
    #     <% end %>
    #   <% end %>
    def lc_form_steps(**options, &block)
      FormSteps.parse(options) => [ { id:, label:, step: opening, submit:, back_label:, next_label: }, attributes ]
      lc_label!(id, :id)
      lc_label!(label, :label)
      steps = Parts::FormSteps.new(self)
      capture(steps, &block) if block
      raise ArgumentError, "lc_form_steps needs at least one step" if steps.steps.empty?

      raise ArgumentError, "the last step of lc_form_steps can't have skip_if:" if steps.steps.last.skip_if
      count = steps.steps.size
      index = opening || 0
      raise ArgumentError, "step: #{opening} is not a step of lc_form_steps, which counts them from 0 to #{count - 1}" unless (0...count).cover?(index)

      indicators = steps.steps.each_with_index.map { |step, n| Parts::Stepper::Step.new(step.label, step.label, "##{id}-#{n + 1}", {}) }
      stepper = lc_stepper_list(indicators, index, label, { data: { lc_form_steps_target: "stepper", action: "click->lc-form-steps#jump" } })
      fieldsets = steps.steps.each_with_index.map do |step, n|
        last = n == count - 1
        # The Back and Next buttons only work with the controller, which shows them; the last step's
        # submit works without it.
        nav = tag.div(hidden: (true unless last && submit), data: { slot: "form-steps-nav", lc_form_steps_target: "nav" }) do
          safe_join([
            (lc_button(back_label, variant: :secondary, hidden: true, data: { slot: "form-steps-back", lc_form_steps_target: "back", action: "lc-form-steps#back" }) unless n.zero?),
            (lc_button(next_label, hidden: true, data: { slot: "form-steps-next", lc_form_steps_target: "next", action: "lc-form-steps#next" }) unless last),
            (lc_button(submit, type: :submit, data: { slot: "form-steps-submit" }) if last && submit)
          ].compact)
        end
        step_id = "#{id}-#{n + 1}"
        fieldset = lc_attributes({ id: step_id, tabindex: -1, aria: { describedby: ("#{step_id}-hint" if step.hint.present?) },
          data: { slot: "form-steps-step", lc_form_steps_target: "step", current: (true if n == index), lc_skip_if: step.skip_if, lc_ready_if: step.ready_if } }, step.attributes)
        lc_fieldset(legend: step.title, **fieldset) { safe_join([ *lc_field_messages(step_id, step.hint, []), step.content, nav ].compact) }
      end
      root = { id: id, class: "lc-form-steps", data: { slot: "form-steps", controller: "lc-form-steps", lc_form_steps_current_value: opening,
        action: "keydown->lc-form-steps#enter invalid->lc-form-steps#reveal:capture" } }
      tag.div(safe_join([ stepper, *fieldsets ]), **lc_attributes(root, attributes))
    end

    private
      def lc_stepper_list(steps, index, label, attributes)
        done_text = lc_t("lostcoords.ui.stepper.done")
        items = steps.each_with_index.map do |step, n|
          state = n < index ? "done" : (n == index ? "current" : "upcoming")
          content = safe_join([
            tag.span(safe_join([ tag.span(n + 1, data: { slot: "stepper-number" }), lc_icon("check", variant: :mini) ]), aria: { hidden: true }, data: { slot: "stepper-marker" }),
            tag.span(step.title, data: { slot: "stepper-title" }),
            tag.span(" #{done_text}", class: "lc-sr-only", data: { slot: "stepper-status" })
          ])
          link = { aria: { current: ("step" if n == index) }, data: { slot: "stepper-link" } }
          item = step.href ? link_to(content, step.href, **link) : tag.span(content, **link)
          tag.li(item, **lc_attributes({ data: { slot: "stepper-step", state: state } }, step.attributes))
        end
        tag.ol(safe_join(items), **lc_attributes({ class: "lc-stepper", aria: { label: label }, data: { slot: "stepper" } }, attributes))
      end
  end
end
