const errors = [["Name can't be blank", "project_name"]]

<LcFormWith url="#" variant="card" class="w-full max-w-sm">
  <LcErrorSummary errors={errors} autofocus={false} />
  <LcField label="Name" id="project_name" hint="Shown to members." error="can't be blank" required>
    {(field) => <LcInput name="project[name]" {...field} />}
  </LcField>
  <LcField label="Email (compact)" id="project_email">
    {(field) => <LcInput type="email" name="project[email]" value="team@example.com" size="sm" {...field} />}
  </LcField>
  <LcSwitch label="Public" name="project[public]" hint="Anyone with the link can view." checked />
  <LcButton type="submit">Save project</LcButton>
</LcFormWith>
