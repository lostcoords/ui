const groups = [
  { label: "Cover", choices: ["Sunrise", "Twilight"] },
  { label: "Avatar", choices: ["Sun", "Moon", "Sunrise", "Twilight"] },
] as const

<form class="flex w-full max-w-md flex-col items-start gap-content">
  {groups.map(({ label, choices }) => (
    <>
      <LcText size="label">{label}</LcText>
      <LcToggleGroup label={label} name={label.toLowerCase()} value={choices[0].toLowerCase()} layout="grid" columns={label === "Cover" ? 2 : 4}>
        {choices.map((choice) => (
          <LcToggleGroupItem value={choice.toLowerCase()} class="group px-tight">
            <LcImage source={choice.toLowerCase() + ".svg"} alt={choice} class={label === "Cover" ? "w-full h-auto rounded-lg" : "aspect-square w-full rounded-full object-cover"} />
            <span class="absolute end-1 top-1 hidden rounded-full bg-foreground p-0.5 text-background group-has-checked:block">
              <LcIcon name="check" />
            </span>
          </LcToggleGroupItem>
        ))}
      </LcToggleGroup>
    </>
  ))}
  <LcButton type="reset" variant="ghost" size="sm">Reset</LcButton>
</form>
