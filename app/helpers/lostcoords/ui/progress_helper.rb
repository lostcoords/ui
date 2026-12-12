module Lostcoords::Ui
  module Progress
    extend Component
  end

  module Meter
    extend Component
  end

  module ProgressHelper
    # A native <progress> under its label, with how far it has got at the end of the label's line.
    # Without value: it is indeterminate: a stretch of fill sweeps across it (a sibling the
    # compositor moves, since a <progress> draws no child), or holds still under reduced motion.
    def lc_progress(**options)
      Progress.parse(options) => [ { label:, value:, max:, value_text:, tone:, size:, hide_label:, label_attributes:, bar_attributes: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "max: must be positive" unless max.positive?

      text = lc_gauge_text(value_text, value && (value.clamp(0, max) * 100.0 / max))
      bar = { value: value&.clamp(0, max), max: max, aria: { valuetext: (text if value_text.present?) }, data: { slot: "progress-bar" } }
      root = lc_attributes({ class: lc_class("lc-progress", (tone unless tone == :default), (size unless size == :md)), data: { slot: "progress" } }, attributes)
      parts = { header: { slot: "progress-header" }, label: { slot: "progress-label" }, value: { slot: "progress-value" } }
      sweep = tag.span(aria: { hidden: true }, data: { slot: "progress-sweep" }) if value.nil?
      lc_gauge(:progress, label, text, root, parts, lc_attributes(bar, bar_attributes), (label_attributes unless hide_label)) { |control| tag.span(control + sweep, data: { slot: "progress-track" }) }
    end

    # A native <meter>: a measurement within a known range, such as a budget spent or a disk used.
    # low:, high: and optimum: are the browser's own, and they colour the fill.
    def lc_meter(**options)
      Meter.parse(options) => [ { label:, value:, min:, max:, low:, high:, optimum:, value_text:, size:, hide_label:, label_attributes:, bar_attributes: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "max: must be above min:" unless max > min

      graded = [ low, high, optimum ].any?
      text = lc_gauge_text(value_text, (value.clamp(min, max) - min) * 100.0 / (max - min))
      bar = { value: value, min: min, max: max, low: low, high: high, optimum: optimum, aria: { valuetext: (text if value_text.present?) }, data: { slot: "meter-bar" } }
      root = lc_attributes({ class: lc_class("lc-meter", (:graded if graded), (size unless size == :md)), data: { slot: "meter" } }, attributes)
      parts = { header: { slot: "meter-header" }, label: { slot: "meter-label" }, value: { slot: "meter-value" } }
      lc_gauge(:meter, label, text, root, parts, lc_attributes(bar, bar_attributes), (label_attributes unless hide_label))
    end

    private
      def lc_gauge_text(value_text, percent)
        return if value_text == false
        return value_text if value_text.present?

        number_to_percentage(percent, precision: 0) if percent
      end

      # The label and the value on one line, and the bar under them, named by the label's text. The
      # line is hidden from a screen reader, which reads the bar's name and value, so hide_label:
      # (label_attributes nil) leaves the label out of it, and the line too when no value shows.
      def lc_gauge(kind, label, text, root, parts, bar, label_attributes)
        line = [
          (tag.span(label, **lc_attributes({ data: parts[:label] }, label_attributes)) if label_attributes),
          (tag.span(text, data: parts[:value]) if text)
        ].compact
        header = tag.div(safe_join(line), aria: { hidden: true }, data: parts[:header]) if line.any?
        control = content_tag(kind, text, **lc_attributes({ aria: { label: strip_tags(label.to_s) } }, bar))
        tag.div(safe_join([ header, (block_given? ? yield(control) : control) ].compact), **root)
      end
  end
end
