module Lostcoords::Ui
  module Avatar
    extend Component
    # A Latin letter with its accents, as one grapheme.
    LATIN = /\A\p{Latin}\p{M}*\z/
  end

  module AvatarStack
    extend Component
  end

  module AvatarBadge
    extend Component
  end

  module AvatarHelper
    # A person's mark. name is the accessible name and gives the initials: its first two Latin letters in capitals
    # ("Haruka Yamada" is HA), or its first character where the name starts with another script or a
    # symbol (田中 is 田), or ? for no name. A block renders
    # anything else, such as an emoji. Without color: the fill is --lc-avatar-bg (--primary-soft by
    # default) with its own ink.
    def lc_avatar(name = nil, **options, &block)
      Avatar.parse(options) => [ { initials:, src:, color:, size:, as: } => look, attributes ]
      size, style = lc_size("--lc-avatar-size", size)
      style = [ style, ("--lc-avatar-bg: #{color}" if color) ].compact.join("; ").presence
      named = lc_normalize_attributes(attributes).dig(:aria, :label).present? || name.present?
      raise ArgumentError, "an avatar button needs a name" if as == :button && !named

      root = as == :button ? { type: "button", aria: { label: name } } : { role: ("img" if named), aria: { label: name.presence } }
      mark = block ? capture(&block) : (initials || (lc_avatar_initials(name) unless src.present? && name.blank?))
      content = safe_join([
        (tag.span(mark, **lc_piece(Avatar, :initials, look, nil, { aria: { hidden: (true if named) } })) if mark.present?),
        (tag.img(**lc_piece(Avatar, :image, look, nil, { alt: "", decoding: "async" }, { src: src })) if src)
      ].compact)
      content_tag(as == :button ? :button : :span, content, **lc_root(Avatar, look.merge(size: size), attributes, { style: style, **root }))
    end

    # Overlapping avatars, pinned to one size, so avatars rendered at another size still line up.
    def lc_avatar_stack(**options, &block)
      AvatarStack.parse(options) => [ { size:, label: } => look, attributes ]
      size, style = lc_size("--lc-avatar-size", size)
      attributes = lc_root(AvatarStack, look.merge(size: size), attributes, { style: style, aria: { label: label } })
      attributes[:role] ||= "group" if attributes.dig(:aria, :label).present?
      tag.span(**attributes) { tag.span(**lc_piece(AvatarStack, :row, look), &block) }
    end

    # A round badge on an avatar's bottom corner. Render it after the avatar inside a `relative` wrapper.
    # Inside menu.trigger, splat the yielded attributes into an as: :button badge.
    def lc_avatar_badge(icon, **options)
      AvatarBadge.parse(options) => [ { label:, as:, size: } => look, attributes ]
      control = as != :span
      size ||= control ? :md : :sm
      raise ArgumentError, "a #{as} badge is a 44px control; use size: :md" if control && size != :md
      lc_label!(label, :label) if control
      raise ArgumentError, "as: :label needs for:" if as == :label && attributes[:for].blank?

      glyph = lc_icon(icon, variant: (size == :sm ? :mini : :outline))
      root = ->(**more) { lc_root(AvatarBadge, look.merge(size: size, control: control), attributes, more) }
      case as
      when :button
        tag.button(glyph, **root.(type: "button", aria: { label: label }))
      when :label
        tag.label(safe_join([ glyph, tag.span(label, class: "lc-sr-only") ]), **root.(title: label))
      else
        tag.span(glyph, **root.(aria: (label ? { label: label } : { hidden: true }), role: ("img" if label)))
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
