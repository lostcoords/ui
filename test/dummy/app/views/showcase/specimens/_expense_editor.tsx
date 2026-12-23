<div class="flex flex-wrap gap-related">
  {Object.entries({ pair: "Edit for two", group: "Edit for a group" }).map(([size, label]) => {
    const id = `EXAMPLE_ID-${size}`
    return (
      <LcDialog id={id} title="Edit expense" label={label} detents="large">
        <form method="post" class="flex flex-col gap-inset" data-controller="expense-editor" data-action="submit->expense-editor#save input->expense-editor#edit">
          <LcListGroup>
            <LcListField label="Description" id={`${id}-description`}>
              <LcInput variant="plain" id={`${id}-description`} name="description" value="Dinner at Ichiran" required />
            </LcListField>
            <LcListField label="Amount (¥)" id={`${id}-amount`}>
              <div>
                <LcInput variant="plain" id={`${id}-amount`} name="amount" value="1280" inputmode="numeric" aria-describedby={`${id}-error`} />
                <p id={`${id}-error`} hidden class="text-small text-destructive" data-expense-editor-target="error"></p>
              </div>
            </LcListField>
            <LcListField label="Paid by" as="fieldset">
              {size === "pair" ? (
                <LcToggleGroup label="Paid by" name="payer" value="ada" variant="pills" size="sm">
                  <LcToggleGroupItem label="Ada" value="ada" inputAttributes={{ id: `${id}-ada` }} />
                  <LcToggleGroupItem label="Grace" value="grace" inputAttributes={{ id: `${id}-grace` }} />
                </LcToggleGroup>
              ) : (
                <>
                  <input type="hidden" name="payer" value="sora" />
                  <LcButton variant="secondary" data-expense-editor-target="person" data-action="expense-editor#search">Sora</LcButton>
                </>
              )}
            </LcListField>
          </LcListGroup>
          {size === "group" && (
            <>
              <div data-expense-editor-target="search" hidden class="flex flex-col gap-related">
                <div data-action="lc-combobox:change->expense-editor#choose">
                  <LcCombobox id="dinner-member" label="Find a payer" placeholder="Find a payer" src="/combobox/payers.html" />
                </div>
                <LcButton variant="secondary" data-action="expense-editor#cancel">Cancel search</LcButton>
              </div>
            </>
          )}
          <p role="status" data-expense-editor-target="status"></p>
          <LcDialog.Footer>
            <LcDialog.Close label="Close" />
            <LcButton type="submit">Save</LcButton>
          </LcDialog.Footer>
        </form>
      </LcDialog>
    )
  })}
</div>
