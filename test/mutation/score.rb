# The mutation score of tmp/mutation/report.json against test/mutation_floor.yml, as `bin/mutation` ends. A survivor
# that no case can catch is listed in test/mutation/equivalent.yml (file, the source line's text, the mutator and a
# reason) and leaves the score. Exit 1 when the score is under the floor.
require "json"
require "yaml"

root = File.expand_path("../..", __dir__)
report = JSON.parse(File.read(File.join(root, "tmp/mutation/report.json")))
floor = YAML.safe_load_file(File.join(root, "test/mutation_floor.yml")).fetch("score")
equivalent = YAML.safe_load_file(File.join(root, "test/mutation/equivalent.yml")).fetch("equivalent")

unused = equivalent.each_with_index.to_a
detected = survived = ignored = 0
by_file = Hash.new(0)
report["files"].each do |file, data|
  lines = data["source"].lines
  data["mutants"].each do |mutant|
    case mutant["status"]
    when "Killed", "Timeout" then detected += 1
    when "Survived", "NoCoverage"
      line = lines[mutant.dig("location", "start", "line") - 1].to_s
      hit = unused.find do |row, _|
        file.end_with?(row["file"]) && line.include?(row["code"]) && (row["mutator"].nil? || row["mutator"] == mutant["mutatorName"]) &&
          (row["replacement"].nil? || mutant["replacement"].to_s.include?(row["replacement"]))
      end
      if hit then ignored += 1
      else
        survived += 1
        by_file[File.basename(file)] += 1
      end
    end
  end
end
score = 100.0 * detected / (detected + survived)
puts format("mutation score %.2f%% (%d killed, %d survived, %d equivalent; floor %s)", score, detected, survived, ignored, floor)
by_file.sort_by { -_2 }.first(10).each { |name, count| puts format("  %4d %s", count, name) }
if score < floor
  warn "under the floor: add a case for what survived (tmp/mutation/report.json), or list a mutant no case can catch in test/mutation/equivalent.yml with why"
  exit 1
end
