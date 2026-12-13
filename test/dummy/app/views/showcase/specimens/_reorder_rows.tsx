const dictionaries = [
  ["jitendex", "Jitendex", ["English", "French", "German"]],
  ["kanjidic", "KANJIDIC", ["English", "Spanish"]],
  ["jmnedict", "JMnedict", ["English"]],
]

<LcReorder
  id="EXAMPLE_ID-dictionaries"
  label="Dictionaries"
  name="dictionary_ids[]"
  url="/settings/dictionaries/order"
  class="w-full max-w-md"
>
  {dictionaries.map(([slug, title, languages]) => (
    <LcReorder.Item title={title} value={slug}>
      <LcReorder.Handle />
      <div class="lc-stack lc-stack--related">
        <div class="flex items-center gap-related">
          <span class="font-medium">{title}</span>
          <LcButtonTo url={`/settings/dictionaries/${slug}`} method="delete" variant="ghost" size="sm" class="ms-auto">
            Remove
          </LcButtonTo>
        </div>
        {languages.length > 1 ? (
          <LcReorder
            id={`EXAMPLE_ID-${slug}-languages`}
            label={`${title}'s languages`}
            name="languages[]"
            url={`/settings/dictionaries/${slug}/languages`}
            orientation="horizontal"
          >
            {languages.map((language) => (
              <LcReorder.Item title={language} value={language.toLowerCase()} />
            ))}
          </LcReorder>
        ) : null}
      </div>
    </LcReorder.Item>
  ))}
</LcReorder>
