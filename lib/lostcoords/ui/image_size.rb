module Lostcoords::Ui
  # An image file's intrinsic width and height, read from its header (never decoded): an SVG's
  # viewBox (or its width and height), a PNG's IHDR, a GIF's screen, a JPEG's start-of-frame
  # marker, a WebP's VP8, VP8L or VP8X chunk and an AVIF's ispe box. Read once per file and
  # modification time.
  module ImageSize
    extend self

    CACHE = Concurrent::Map.new

    def read(path)
      CACHE.compute_if_absent([ path.to_s, File.mtime(path) ]) { measure(path) }
    end

    private
      def measure(path)
        size = case File.extname(path).downcase
        when ".svg" then svg(File.read(path, 4096))
        when ".png" then File.binread(path, 8, 16).unpack("NN")
        when ".gif" then File.binread(path, 4, 6).unpack("vv")
        when ".jpg", ".jpeg" then jpeg(File.binread(path))
        when ".webp" then webp(File.binread(path, 30))
        when ".avif" then avif(File.binread(path, 4096))
        else raise ArgumentError, "lc_image has no size reader for #{File.basename(path)} (svg, png, gif, jpg, webp and avif); pass width: and height: to image_tag"
        end
        valid = size&.size == 2 && size.all? { it.to_f.positive? }
        raise ArgumentError, "lc_image can't read the size of #{File.basename(path)}; pass width: and height: to image_tag" unless valid

        size.map { it.round }
      rescue ArgumentError
        raise
      rescue StandardError
        raise ArgumentError, "lc_image can't read the size of #{File.basename(path)}; pass width: and height: to image_tag"
      end

      # The viewBox's last two numbers, else width and height in plain units.
      def svg(head)
        if (box = head[/viewBox\s*=\s*["']([^"']+)["']/, 1])
          box.split(/[\s,]+/).last(2).map(&:to_f)
        else
          %w[width height].map { head[/\s#{it}\s*=\s*["']([\d.]+)(?:px)?["']/, 1].to_f }
        end
      end

      # The first start-of-frame marker (SOF0 to SOF15, less the three that aren't frames), after
      # the segments before it: height then width.
      def jpeg(data)
        at = 2
        while at + 4 <= data.bytesize
          at += 1 until data.getbyte(at) == 0xFF || at >= data.bytesize
          at += 1 while data.getbyte(at) == 0xFF
          marker = data.getbyte(at)
          return data.byteslice(at + 4, 4).unpack("nn").reverse if marker && marker.between?(0xC0, 0xCF) && ![ 0xC4, 0xC8, 0xCC ].include?(marker)

          at += 1 + data.byteslice(at + 1, 2).unpack1("n")
        end
      end

      # The RIFF container's first chunk: VP8X (extended), VP8L (lossless) or "VP8 " (lossy).
      def webp(header)
        case header[12, 4]
        when "VP8X" then [ 24, 27 ].map { 1 + (header[it, 3] + "\0").unpack1("V") }
        when "VP8L"
          bits = header[21, 4].unpack1("V")
          [ 1 + (bits & 0x3FFF), 1 + ((bits >> 14) & 0x3FFF) ]
        when "VP8 " then header[26, 4].unpack("vv").map { it & 0x3FFF }
        end
      end

      # The ispe (image spatial extents) box of the first image: version and flags, width, height.
      def avif(head)
        at = head.index("ispe") or return
        head.byteslice(at + 8, 8).unpack("NN")
      end
  end
end
