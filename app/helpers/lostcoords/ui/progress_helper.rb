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
      Progress.parse(options) => [ { label:, value:, max:, value_text: } => look, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "max: must be positive" unless max.positive?

      text = lc_gauge_text(value_text, value && (value.clamp(0, max) * 100.0 / max))
      bar = { value: value&.clamp(0, max), max: max, aria: { valuetext: (text if value_text.present?) } }
      sweep = tag.span(**lc_piece(Progress, :sweep, look, nil, { aria: { hidden: true } })) if value.nil?
      lc_gauge(Progress, look, label, text, lc_root(Progress, look, attributes), bar) { |control| tag.span(control + sweep, **lc_piece(Progress, :track, look)) }
    end

    # A native <meter>: a measurement within a known range, such as a budget spent or a disk used.
    # low:, high: and optimum: are the browser's own, and they colour the fill.
    def lc_meter(**options)
      Meter.parse(options) => [ { label:, value:, min:, max:, low:, high:, optimum:, value_text: } => look, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "max: must be above min:" unless max > min

      text = lc_gauge_text(value_text, (value.clamp(min, max) - min) * 100.0 / (max - min))
      bar = { value: value, min: min, max: max, low: low, high: high, optimum: optimum, aria: { valuetext: (text if value_text.present?) } }
      lc_gauge(Meter, look, label, text, lc_root(Meter, look.merge(graded: [ low, high, optimum ].any?), attributes), bar)
    end

    private
      def lc_gauge_text(value_text, percent)
        return if value_text == false
        return value_text if value_text.present?

        number_to_percentage(percent, precision: 0) if percent
      end

      # The label and the value on one line, and the bar under them, named by the label's text. The
      # line is hidden from a screen reader, which reads the bar's name and value, so hide_label:
      # leaves the label out of it, and the line too when no value shows. The pieces are the table's.
      def lc_gauge(component, look, label, text, root, bar)
        line = [
          (tag.span(label, **lc_piece(component, :label, look)) unless look[:hide_label]),
          (tag.span(text, **lc_piece(component, :value, look)) if text)
        ].compact
        header = tag.div(safe_join(line), **lc_piece(component, :header, look, nil, { aria: { hidden: true } })) if line.any?
        control = content_tag(component.name.demodulize.underscore, text, **lc_piece(component, :bar, look, nil, { aria: { label: strip_tags(label.to_s) } }.deep_merge(bar)))
        tag.div(safe_join([ header, (block_given? ? yield(control) : control) ].compact), **root)
      end
  end
end
