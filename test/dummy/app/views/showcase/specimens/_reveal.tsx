const steps = [
  ["Plan", "Agree on the scope."],
  ["Build", "Ship it in small steps."],
  ["Launch", "Tell the people who asked."],
]

<LcStack class="w-full">
  {steps.map(([title, text]) => (
    <div class="lc-reveal" data-lc-in-view-watch="" data-lc-in-view-once="" data-lc-in-view-threshold="0.2">
      <LcCard>
        <LcHeading level={3} size="subheading">{title}</LcHeading>
        <LcText tone="muted">{text}</LcText>
      </LcCard>
    </div>
  ))}
</LcStack>
