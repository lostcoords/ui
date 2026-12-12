module Lostcoords::Ui
  module Avatar
    extend Component
    component attributes: %w[data-lc-avatar-failed data-lc-avatar-loaded], classes: %w[lc-avatar lc-avatar--2xl lc-avatar--color lc-avatar--lg lc-avatar--ring lc-avatar--sm lc-avatar--xl lc-avatar--xs], slots: %w[avatar avatar-image avatar-initials],
      variables: %w[--lc-avatar-bg --lc-avatar-border --lc-avatar-color --lc-avatar-font-size --lc-avatar-ring-gap --lc-avatar-size --lc-avatar-tracking]
    element :span, option: :as
    argument :name, "The person's name: the accessible name, and where the initials come from"
    argument :block, "Its content in place of the initials, such as an emoji"
    option :initials, "Sets the initials, which otherwise come from the name"
    option :src, "A photo. The initials and the colour show while it loads and stay if it fails; once it has loaded it paints on the page's own fill and covers them, so a transparent photo shows neither"
    option :color, "A fixed CSS colour for the fill, with white initials; a light one, or a theme colour that turns light in dark mode, needs its own --lc-avatar-color"
    option :size, "A name, or any step of the spacing scale (7); it sets --lc-avatar-size", [ :xs, :sm, :md, :lg, :xl, :"2xl", Numeric ], default: :md
    flag :ring, "A ring inside the avatar's own footprint, for the current person"
    option :as, "button makes the avatar the control, such as a picker's trigger; it needs a name", %i[span button]
    option :image_attributes, "Attributes for the photo, such as loading: \"lazy\"", default: {}
    # A Latin letter with its accents, as one grapheme.
    LATIN = /\A\p{Latin}\p{M}*\z/
  end

  module AvatarStack
    extend Component
    component classes: %w[lc-avatar-stack lc-avatar-stack--lg lc-avatar-stack--overlap-sm lc-avatar-stack--sm lc-avatar-stack--xs], slots: %w[avatar-stack avatar-stack-row],
      variables: %w[--lc-avatar-stack-overlap --lc-avatar-stack-padding]
    element :span
    option :size, "Pins its avatars to one size: a name or any step of the spacing scale", [ :xs, :sm, :md, :lg, Numeric ], default: :md
    option :overlap, "sm tucks each avatar further under the one before and drops the row's padding, for a stack in a line of text", %i[md sm]
    option :label, "Names the group (\"Alex, Sam and Jamie\")"
    option :row_attributes, "Attributes for the inner row that overlaps the avatars, such as a controller target", default: {}
  end

  module AvatarBadge
    extend Component
    component classes: %w[lc-avatar-badge lc-avatar-badge--control lc-avatar-badge--md lc-avatar-badge--sm], slots: %w[avatar-badge]
    element :span, option: :as
    argument :icon, "A Heroicon name"
    option :label, "Names it; a control needs one, and a mark without one is hidden"
    option :as, "span is a mark; button and label are 44px controls, and a label needs for: and shows the ring while the hidden input after it has focus", %i[span button label]
    option :size, "sm for a mark, md for a control", %i[sm md], default: nil
  end

  module AvatarHelper
    # A person's mark. name is the accessible name and gives the initials: its first two Latin letters in capitals
    # ("Haruka Yamada" is HA), or its first character where the name starts with another script or a
    # symbol (田中 is 田), or ? for no name. A block renders
    # anything else, such as an emoji. Without color: the fill is --lc-avatar-bg (--primary-soft by
    # default) with its own ink.
    def lc_avatar(name = nil, **options, &block)
      Avatar.parse(options) => [ { initials:, src:, color:, size:, ring:, as:, image_attributes: }, attributes ]
      size, style = lc_size("--lc-avatar-size", size)
      style = [ style, ("--lc-avatar-bg: #{color}" if color) ].compact.join("; ").presence
      defaults = { class: lc_class("lc-avatar", (size unless size == :md), (:color if color), (:ring if ring)), style: style, data: { slot: "avatar" } }
      named = lc_attributes(defaults, attributes).dig(:aria, :label).present? || name.present?
      mark = block ? capture(&block) : (initials || (lc_avatar_initials(name) unless src.present? && name.blank?))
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

    # Overlapping avatars, pinned to one size, so avatars rendered at another size still line up.
    def lc_avatar_stack(**options, &block)
      AvatarStack.parse(options) => [ { size:, overlap:, label:, row_attributes: }, attributes ]
      size, style = lc_size("--lc-avatar-size", size)
      defaults = { class: lc_class("lc-avatar-stack", (size unless size == :md), (:"overlap-sm" if overlap == :sm)), style: style, data: { slot: "avatar-stack" } }
      attributes = lc_attributes(defaults.merge(aria: { label: label }), attributes)
      attributes[:role] ||= "group" if attributes.dig(:aria, :label).present?
      tag.span(**attributes) do
        tag.span(**lc_attributes({ data: { slot: "avatar-stack-row" } }, row_attributes), &block)
      end
    end

    # A round badge on an avatar's bottom corner. Render it after the avatar inside a `relative` wrapper.
    # Inside menu.trigger, splat the yielded attributes into an as: :button badge.
    def lc_avatar_badge(icon, **options)
      AvatarBadge.parse(options) => [ { label:, as:, size: }, attributes ]
      control = as != :span
      size ||= control ? :md : :sm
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
        letters = name.to_s.strip.each_grapheme_cluster.first(2)
        return "?" if letters.empty?
        return letters.first unless letters.first.match?(Avatar::LATIN)

        letters.take_while { _1.match?(Avatar::LATIN) }.join.upcase
      end
  end
end
