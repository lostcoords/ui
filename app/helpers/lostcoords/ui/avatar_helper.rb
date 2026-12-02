module Lostcoords::Ui
  module Avatar
    SIZES = %i[xs sm md lg xl 2xl].freeze
    STACK_SIZES = %i[xs sm md lg].freeze
    # :sm tucks each avatar further under the one before and drops the row's padding, for a stack
    # that sits in a line of text.
    STACK_OVERLAPS = %i[md sm].freeze
    BADGE_SIZES = %i[sm md].freeze
    BADGE_ELEMENTS = %i[span button label].freeze
    # Scripts written without spaces between words, where one character stands for the name.
    UNSPACED = /\p{Han}|\p{Hiragana}|\p{Katakana}|\p{Hangul}/
  end

  module AvatarHelper
    # A person's mark. name is the accessible name and gives the initials: the first letters of its
    # first two words, or the first character of a Chinese, Japanese or Korean name. initials: sets
    # them, and a block renders anything else, such as an emoji. src: lays a photo over the
    # initials, which show while it loads and if it fails. color: is a fixed CSS colour for the
    # fill, such as a person's own colour, with white initials; set --lc-avatar-color for a light
    # one. A theme colour that flips in dark mode needs its own --lc-avatar-color too. Without
    # color: the fill is --lc-avatar-bg (--primary-soft by default) with its own ink.
    # size: is a name or any step of the spacing scale (size: 7); it sets --lc-avatar-size.
    # ring: true draws a ring inside the avatar's own footprint, for the current person.
    # image_attributes: go to the photo, such as loading: "lazy" or referrerpolicy:.
    # as: :button makes the avatar the control, such as a picker's trigger; it needs a name.
    def lc_avatar(name = nil, initials: nil, src: nil, color: nil, size: :md, ring: false, as: :span, image_attributes: {}, **attributes, &block)
      raise ArgumentError, "alt: was removed in 0.18.0; the name is the first argument" if attributes.key?(:alt) || attributes.key?("alt")
      raise ArgumentError, 'size: :xxl was removed in 0.18.0; use size: :"2xl"' if size.to_s == "xxl"

      as = lc_option!(:as, as, %i[span button])
      size, style = lc_size("--lc-avatar-size", size, Avatar::SIZES)
      style = [ style, ("--lc-avatar-bg: #{color}" if color) ].compact.join("; ").presence
      defaults = { class: lc_class("lc-avatar", (size unless size == :md), (:color if color), (:ring if ring)), style: style, data: { slot: "avatar" } }
      named = lc_attributes(defaults, attributes).dig(:aria, :label).present? || name.present?
      mark = block ? capture(&block) : (initials || lc_avatar_initials(name))
      content = safe_join([
        (tag.span(mark, aria: { hidden: (true if named) }, data: { slot: "avatar-initials" }) if mark.present?),
        (tag.img(**lc_attributes({ alt: "", decoding: "async", data: { slot: "avatar-image" } }, image_attributes, { src: src })) if src)
      ].compact)
      if as == :button
        raise ArgumentError, "an avatar button needs a name" unless named

        return tag.button(content, **lc_attributes(defaults.merge(type: "button", aria: { label: name }), attributes))
      end
      tag.span(content, **lc_attributes(defaults.merge(role: ("img" if named), aria: { label: name.presence }), attributes))
    end

    # Overlapping avatars. The stack pins its avatars to one size, so avatars rendered at another size
    # still line up; size: is an lc_avatar_stack size name or any step of the spacing scale.
    # label: names the group ("Alex, Sam and Jamie"). row_attributes: go to the inner row that
    # overlaps the avatars, such as a controller target.
    def lc_avatar_stack(size: :md, overlap: :md, label: nil, row_attributes: {}, **attributes, &block)
      size, style = lc_size("--lc-avatar-size", size, Avatar::STACK_SIZES)
      overlap = lc_option!(:overlap, overlap, Avatar::STACK_OVERLAPS)
      defaults = { class: lc_class("lc-avatar-stack", (size unless size == :md), (:"overlap-sm" if overlap == :sm)), style: style, data: { slot: "avatar-stack" } }
      attributes = lc_attributes(defaults.merge(aria: { label: label }), attributes)
      attributes[:role] ||= "group" if attributes.dig(:aria, :label).present?
      tag.span(**attributes) do
        tag.span(**lc_attributes({ data: { slot: "avatar-stack-row" } }, row_attributes), &block)
      end
    end

    # A round badge on an avatar's bottom corner. Render it after the avatar inside a `relative` wrapper.
    # as: :span is a mark (size :sm by default), named by label: or hidden without one; :button and
    # :label are 44px controls that need label:. A :label needs for:, and shows the focus ring while
    # the visually hidden input after it has focus. Inside menu.trigger, splat the yielded attributes
    # into an as: :button badge.
    def lc_avatar_badge(icon, label: nil, as: :span, size: nil, **attributes)
      as = lc_option!(:as, as, Avatar::BADGE_ELEMENTS)
      control = as != :span
      size = lc_option!(:size, size || (control ? :md : :sm), Avatar::BADGE_SIZES)
      raise ArgumentError, "a #{as} badge is a 44px control; use size: :md" if control && size != :md
      lc_label!(label, :label) if control
      raise ArgumentError, "as: :label needs for:" if as == :label && attributes[:for].blank?

      glyph = lc_icon(icon, variant: (size == :sm ? :mini : :outline))
      defaults = { class: lc_class("lc-avatar-badge", size, (:control if control)), data: { slot: "avatar-badge" } }
      case as
      when :button
        tag.button(glyph, **lc_attributes(defaults.merge(type: "button", aria: { label: label }), attributes))
      when :label
        tag.label(safe_join([ glyph, tag.span(label, class: "lc-sr-only") ]), **lc_attributes(defaults.merge(title: label), attributes))
      else
        tag.span(glyph, **lc_attributes(defaults.merge(aria: (label ? { label: label } : { hidden: true }), role: ("img" if label)), attributes))
      end
    end

    private
      def lc_avatar_initials(name)
        name = name.to_s.strip
        return if name.empty?
        return name[0] if name.match?(Avatar::UNSPACED)

        name.split.first(2).map { |word| word[0] }.join.upcase
      end
  end
end
