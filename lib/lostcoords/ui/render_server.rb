require "json"
require "lostcoords/ui/cases"

module Lostcoords::Ui
  # bin/spec --serve: Ruby, the reference renderer, as a long-lived process for the fuzzer
  # (packages/ui/jsx/fuzz.test.ts). Rails boots once, and each call gets a view of its own, as each case does. One JSON line in, one out:
  #
  #   {"id":1,"component":"badge","case":{"args":["New"],"props":{"tone":"primary"}}}
  #   -> {"id":1,"html":"<span ...>\n"}   or   {"id":1,"error":"Invalid tone: ..."}
  #
  # `case` is a spec/cases case without its name. The first line out is {"ready":true}.
  module RenderServer
    extend self

    def run(input: $stdin, output: $stdout)
      output.sync = true
      output.puts({ ready: true }.to_json)
      input.each_line do |line|
        request = JSON.parse(line)
        reply = begin
          { id: request["id"], html: Cases.render(Cases.view, request.fetch("case"), request.fetch("component")) }
        rescue StandardError => error
          { id: request["id"], error: error.message.lines.first.to_s.strip, kind: error.class.name }
        end
        output.puts(reply.to_json)
      end
    end
  end
end
