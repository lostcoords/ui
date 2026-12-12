require "test_helper"

# The inverted toast's colours (theme.css) over the worst page behind its glass: white under the
# dark fill, black under the light one. Text needs 4.5:1, icons 3:1 (WCAG 1.4.3, 1.4.11).
class ToastContrastTest < ActiveSupport::TestCase
  def srgb(lightness, chroma = 0, hue = 0)
    a = chroma * Math.cos(hue * Math::PI / 180)
    b = chroma * Math.sin(hue * Math::PI / 180)
    l = (lightness + 0.3963377774 * a + 0.2158037573 * b)**3
    m = (lightness - 0.1055613458 * a - 0.0638541728 * b)**3
    s = (lightness - 0.0894841775 * a - 1.2914855480 * b)**3
    [ 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s ].map { |channel| channel.clamp(0, 1) }
  end

  def luminance(linear) = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]

  def encode(channel) = channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel**(1 / 2.4) - 0.055
  def decode(channel) = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055)**2.4

  # Browsers composite in encoded sRGB.
  def over(fill, alpha, page)
    fill.zip(page).map { |top, under| decode(encode(top) * alpha + encode(under) * (1 - alpha)) }
  end

  def ratio(a, b)
    high, low = [ luminance(a), luminance(b) ].sort.reverse
    (high + 0.05) / (low + 0.05)
  end

  test "light page: light ink and lighter icons on the dark fill over white" do
    fill = over(srgb(0.213), 0.84, [ 1, 1, 1 ])
    assert_operator ratio(srgb(0.96), fill), :>=, 4.5
    assert_operator ratio(srgb(0.84), fill), :>=, 4.5, "the close button's ink"
    [ [ 0.78, 0.089, 144.3 ], [ 0.80, 0.110, 86 ], [ 0.78, 0.120, 41.4 ] ].each do |tone|
      assert_operator ratio(srgb(*tone), fill), :>=, 3, tone.inspect
    end
  end

  test "dark page: dark ink and the normal icon shades on the light step over black" do
    fill = over(srgb(0.92, 0, 0), 0.92, [ 0, 0, 0 ]) # --foreground, about #e5e5e5
    assert_operator ratio(srgb(0.1776), fill), :>=, 4.5
    assert_operator ratio(srgb(0.38), fill), :>=, 4.5, "the close button's ink"
    [ [ 0.40, 0.089, 144.3 ], [ 0.40, 0.090, 86 ], [ 0.42, 0.151, 41.4 ] ].each do |tone|
      assert_operator ratio(srgb(*tone), fill), :>=, 3, tone.inspect
    end
  end
end
