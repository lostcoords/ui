# The code on the fast pages guide: what an app writes so a tap answers, the next page is ready,
# the first load is light and the page stays still.
module DocsFastPages
  YIELD = <<~JS.strip.freeze
    // Paint the feedback first, then let the browser draw it before the slow part runs.
    // Safari has no scheduler.yield, so a task of its own stands in.
    const nextTask = () =>
      globalThis.scheduler?.yield ? scheduler.yield() : new Promise((done) => setTimeout(done))

    async function filter(button) {
      button.setAttribute("aria-pressed", "true")
      await nextTask()
      showMatching(button.value)
    }
  JS

  PENDING_DELAY = <<~ERB.strip.freeze
    <%# "Posting…" shows only when the answer takes over 150 ms, and once shown stays 400 ms after it. %>
    <%= lc_form_with model: @comment do |form| %>
      <%= form.field :body, as: :text_area %>
      <%= form.submit "Post" %>
      <%= lc_text "Posting…", size: :small, tone: :muted, aria: { hidden: true },
            class: "opacity-0 transition-opacity duration-0 delay-400 in-lc-pending:opacity-100 in-lc-pending:delay-150" %>
    <% end %>
  ERB

  SERVER = <<~RUBY.strip.freeze
    # config/application.rb: each response's Server-Timing header shows its database, view and
    # cache time in the browser's Network panel.
    config.server_timing = true

    # config/environments/test.rb: reading an association the query didn't load raises, so an
    # N+1 fails a test.
    config.active_record.strict_loading_by_default = true
  RUBY

  COLLECTION = <<~ERB.strip.freeze
    <%# app/views/places/index.html.erb: 20 cards a page, read from the cache in one go, each
        rendered again only when its place changes. The next page loads as the reader nears the end. %>
    <%= lc_infinite_scroll "places", next: @pagy do %>
      <%= render partial: "places/place", collection: @places, cached: true %>
    <% end %>
  ERB

  IMAGES = <<~ERB.strip.freeze
    <%# The largest image in the first screen: sized, offered in modern formats, fetched first. %>
    <picture>
      <source type="image/avif" srcset="/images/harbour-800.avif 800w, /images/harbour-1600.avif 1600w" sizes="(min-width: 64rem) 50vw, 100vw">
      <%= image_tag "/images/harbour-1600.webp", alt: "The harbour at dawn", width: 1600, height: 900,
            srcset: { "/images/harbour-800.webp" => "800w", "/images/harbour-1600.webp" => "1600w" },
            sizes: "(min-width: 64rem) 50vw, 100vw", fetchpriority: "high" %>
    </picture>

    <%# Below the first screen: lazy, and still sized (lc_image reads the asset's width and height). %>
    <%= lc_image "cafe-400.webp", alt: "Kohi Kobo", class: "w-48 h-auto", loading: "lazy" %>
  ERB

  FONTS = <<~CSS.strip.freeze
    /* Your own copy of the font, cut to the characters the pages use. */
    @font-face {
      font-family: "Body";
      src: url("/fonts/body-latin.woff2") format("woff2");
      font-display: swap;
      unicode-range: U+0000-00FF, U+2010-2027;
    }

    /* A system font stretched to the same size, so the swap moves no line. Take the numbers from
       the font's metrics (Capsize and fontaine compute them). */
    @font-face {
      font-family: "Body fallback";
      src: local("Arial");
      size-adjust: 104%;
      ascent-override: 92%;
      descent-override: 24%;
    }

    body { font-family: "Body", "Body fallback", sans-serif; }
  CSS

  FONT_PRELOAD = <<~ERB.strip.freeze
    <%# In <head>, before the stylesheet: Rails adds crossorigin to a font's preload. %>
    <%= preload_link_tag "/fonts/body-latin.woff2" %>
  ERB
end
