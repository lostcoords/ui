const titles = [
  "So What", "Freddie Freeloader", "Blue in Green", "All Blues", "Flamenco Sketches", "Naima",
  "Giant Steps", "Cousin Mary", "Moanin'", "Take Five", "Blue Train", "Footprints",
]

<div class="h-72 w-full max-w-md overflow-y-auto rounded-3xl">
  <LcReorder id="EXAMPLE_ID-queue" label="Play queue" name="track_ids[]">
    {titles.map((title, index) => (
      <LcReorder.Item title={title} value={index + 1} />
    ))}
  </LcReorder>
</div>
