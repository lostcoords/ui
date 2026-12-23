<div class="w-full max-w-md" data-controller="expense-split">
  <form class="flex flex-col gap-inset" data-action="submit->expense-split#save input->expense-split#edit">
    <div class="flex flex-wrap items-center justify-between gap-related">
      <p class="tabular-nums">Total <output data-expense-split-target="total">¥1,280</output></p>
      <LcButton variant="secondary" data-action="expense-split#add">Add person</LcButton>
    </div>
    <LcListGroup data-lc-list-motion="li" data-expense-split-target="list">
      {["Ada", "Grace", "Sora"].map((name, index) => (
        <li id={`EXAMPLE_ID-share-${index}`} class="flex items-center gap-tight p-related">
          <LcInput name={`name[${index}]`} value={name} aria-label={`Person ${index + 1}`} placeholder="Name" required />
          <LcInput class="text-end tabular-nums" name={`yen[${index}]`} value={index === 0 ? 480 : 400} aria-label={`Yen for person ${index + 1}`} inputmode="numeric" pattern="[0-9]+" required />
          <LcIconButton label={`Remove person ${index + 1}`} icon="minus-circle" data-action="expense-split#remove" />
        </li>
      ))}
    </LcListGroup>
    <div class="flex items-center justify-between gap-related">
      <LcButton type="submit">Save split</LcButton>
      <p role="status" data-expense-split-target="status"></p>
    </div>
  </form>
  <template data-expense-split-target="blank">
    <li id="EXAMPLE_ID-share-new" class="flex items-center gap-tight p-related">
      <LcInput name="name[new]" aria-label="Person new" placeholder="Name" required />
      <LcInput class="text-end tabular-nums" name="yen[new]" aria-label="Yen for person new" inputmode="numeric" pattern="[0-9]+" required />
      <LcIconButton label="Remove person new" icon="minus-circle" data-action="expense-split#remove" />
    </li>
  </template>
  <LcToastRegion id="EXAMPLE_ID-undo" data-expense-split-target="region" />
  <template data-expense-split-target="notice">
    <LcToast timeout={10000}>
      <LcToast.Action><LcButton size="sm" variant="secondary" data-action="expense-split#undo">Undo</LcButton></LcToast.Action>
      Person removed.
    </LcToast>
  </template>
</div>
