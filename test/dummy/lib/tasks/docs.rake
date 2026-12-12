namespace :docs do
  desc "Write the Markdown the gem ships in doc/ from the docs site's sources"
  task markdown: :environment do
    DocsMarkdown.write
    puts "Wrote #{DocsMarkdown.files.size} files to doc/"
  end
end
