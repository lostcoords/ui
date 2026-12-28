const addExpense = (
  <LcButton icon="plus" size="sm" data-lc-dialog-open="EXAMPLE_ID-add-expense"
    aria-haspopup="dialog" aria-controls="EXAMPLE_ID-add-expense">
    Add expense
  </LcButton>
)

<>
<LcStack gap="section" class="w-full max-w-xl">
  <LcSection title="Recent expenses" id="EXAMPLE_ID-expenses" actions={addExpense}>
    <LcListGroup variant="plain">
      <LcListRow title="Dinner at Kiyamachi" subtitle="Aiko Tanaka · Needs receipt">
        <LcText as="span" class="shrink-0 min-w-16 text-end tabular-nums">¥8,400</LcText>
      </LcListRow>
      <LcListRow title="成田空港から新宿までの空港連絡バス" subtitle="Emi Sato" lang="ja">
        <LcText as="span" class="shrink-0 min-w-16 text-end tabular-nums">¥3,200</LcText>
      </LcListRow>
      <LcListRow title="Train tickets from London to Bath" subtitle="Alex Kim">
        <LcText as="span" class="shrink-0 min-w-16 text-end tabular-nums">£94.65</LcText>
      </LcListRow>
    </LcListGroup>
  </LcSection>
  <LcStack as="section" gap="heading">
    <LcSectionHeader>
      <LcHeading>Members</LcHeading>
    </LcSectionHeader>
    <LcListGroup variant="plain">
      <LcListRow title="Alex Kim" subtitle="Joined today" icon={<LcAvatar initials="AK" color="#2f6fd6" />} />
    </LcListGroup>
  </LcStack>
</LcStack>
<LcDialog id="EXAMPLE_ID-add-expense" title="Add expense" trigger={false}>
  <LcStack>
    <LcField label="Expense name" id="EXAMPLE_ID-expense-name">
      {(field) => <LcInput name="expense[name]" autofocus {...field} />}
    </LcField>
    <LcField label="Amount" id="EXAMPLE_ID-expense-amount">
      {(field) => <LcInput name="expense[amount]" inputmode="decimal" {...field} />}
    </LcField>
  </LcStack>
</LcDialog>
</>
