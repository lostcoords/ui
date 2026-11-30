module DocsInstallation
  LAYOUT = <<~ERB.strip.freeze
    <%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
    <%= javascript_importmap_tags %>
  ERB
  FIRST_COMPONENT = '<%= lc_button "Create project", icon: "plus" %>'.freeze

  def self.stylesheet
    <<~CSS
      @import "tailwindcss";
      @import "../builds/tailwind/lostcoords_ui.css";
    CSS
  end
end
