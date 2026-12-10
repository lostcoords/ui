require "test_helper"

module Lostcoords::Ui
  class ProgressTest < HelperTest
    test "a progress bar is a native <progress> named by its label, with its percentage beside them" do
      root = fragment(view.lc_progress(label: "Uploading", value: 40, id: "upload")).at_css(".lc-progress")
      bar = root.at_css("progress")

      assert_equal %w[40 100 Uploading], [ bar["value"], bar["max"], bar["aria-label"] ]
      assert_equal "upload", root["id"]
      assert_equal "Uploading", root.at_css("[data-slot=progress-label]").text
      assert_equal "40%", root.at_css("[data-slot=progress-value]").text
      assert_equal "true", root.at_css("[data-slot=progress-header]")["aria-hidden"]
      assert_nil bar["aria-valuetext"]
    end

    test "without a value it is indeterminate, and value_text: is what it reads" do
      track = fragment(view.lc_progress(label: "Preparing")).at_css("[data-slot=progress-track]")
      assert_nil track.at_css("progress")["value"]
      assert_equal "true", track.at_css("[data-slot=progress-sweep]")["aria-hidden"]
      assert_nil fragment(view.lc_progress(label: "Done", value: 1)).at_css("[data-slot=progress-sweep]")

      root = fragment(view.lc_progress(label: "Course", value: 3, max: 10, value_text: "3 of 10 lessons", tone: :success, size: :lg)).at_css(".lc-progress")
      assert_equal %w[lc-progress lc-progress--success lc-progress--lg], root["class"].split
      assert_equal "3 of 10 lessons", root.at_css("progress")["aria-valuetext"]
      assert_nil fragment(view.lc_progress(label: "Quiet", value: 1, value_text: false)).at_css("[data-slot=progress-value]")
    end

    test "the label can be hidden and its parts take attributes" do
      root = fragment(view.lc_progress(label: "Sync", value: 2, label_attributes: { class: "lc-sr-only" }, bar_attributes: { title: "Sync" })).at_css(".lc-progress")
      assert_equal "lc-sr-only", root.at_css("[data-slot=progress-label]")["class"]
      assert_equal "Sync", root.at_css("progress")["title"]
      assert_raises(ArgumentError) { view.lc_progress(value: 2) }
      assert_raises(ArgumentError) { view.lc_progress(label: "x", tone: :primary) }
    end

    test "hide_label: leaves the label off the line, and the bar keeps its name" do
      root = fragment(view.lc_progress(label: "Uploading kyoto.jpg", value: 64, hide_label: true)).at_css(".lc-progress")
      assert_nil root.at_css("[data-slot=progress-label]")
      assert_equal "64%", root.at_css("[data-slot=progress-header] [data-slot=progress-value]").text
      assert_equal "Uploading kyoto.jpg", root.at_css("progress")["aria-label"]

      meter = fragment(view.lc_meter(label: "Disk", value: 3, max: 4, value_text: false, hide_label: true)).at_css(".lc-meter")
      assert_nil meter.at_css("[data-slot=meter-header]"), "a line with nothing on it is left out"
      assert_equal "Disk", meter.at_css("meter")["aria-label"]
    end

    test "a meter carries the browser's thresholds and is graded when it has any" do
      root = fragment(view.lc_meter(label: "Budget", value: 82_000, max: 100_000, high: 90_000, low: 70_000, optimum: 0, value_text: "¥82,000 of ¥100,000")).at_css(".lc-meter")
      meter = root.at_css("meter")

      assert_equal %w[82000 0 100000 70000 90000 0], %w[value min max low high optimum].map { |name| meter[name] }
      assert_equal %w[lc-meter lc-meter--graded], root["class"].split
      assert_equal "¥82,000 of ¥100,000", root.at_css("[data-slot=meter-value]").text
      assert_equal "Budget", meter["aria-label"]

      plain = fragment(view.lc_meter(label: "Disk", value: 0.5, max: 1)).at_css(".lc-meter")
      assert_equal "lc-meter", plain["class"]
      assert_equal "50%", plain.at_css("[data-slot=meter-value]").text
      assert_raises(ArgumentError) { view.lc_meter(label: "Disk", value: 1, min: 2, max: 2) }
    end
  end
end
