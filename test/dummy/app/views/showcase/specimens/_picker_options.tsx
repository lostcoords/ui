const regions = [["⭐", "Popular"], ["🌏", "Asia"], ["🌍", "Europe"], ["🌎", "Americas"]]
const currencies = [
  ["🇯🇵", "JPY", "Japanese yen"],
  ["🇪🇺", "EUR", "Euro"],
  ["🇺🇸", "USD", "US dollar"],
  ["🇬🇧", "GBP", "Pound sterling"],
]

<LcButton
  variant="secondary"
  aria-haspopup="dialog"
  aria-controls="EXAMPLE_ID-currencies"
  data-lc-dialog-open="EXAMPLE_ID-currencies"
>
  Choose a currency
</LcButton>
<LcPickerPanel id="EXAMPLE_ID-currencies" label="Currencies">
  <LcPickerPanel.Tabs>
    <LcToggleGroup label="Regions" as="nav" scroll>
      {regions.map(([emoji, region], index) => (
        <LcToggleGroupItem
          label={region}
          href={`#${region.toLowerCase()}`}
          current={index === 0}
          icon={<span>{emoji}</span>}
          iconOnly
        />
      ))}
    </LcToggleGroup>
  </LcPickerPanel.Tabs>
  <LcPickerPanel.Body>
    <div role="listbox" aria-label="Currencies" class="grid gap-0.5">
      {currencies.map(([flag, code, name]) => (
        <button type="button" role="option" aria-selected={String(code === "EUR")} class="lc-picker-option">
          <span aria-hidden="true" class="text-lg">{flag}</span><span class="flex-1 truncate">{name}</span><span class="font-semibold">{code}</span>
        </button>
      ))}
    </div>
  </LcPickerPanel.Body>
</LcPickerPanel>
