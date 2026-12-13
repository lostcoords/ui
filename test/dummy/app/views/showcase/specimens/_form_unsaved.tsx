<LcFormWith url="/projects" id="EXAMPLE_ID-form" warnUnsaved draft variant="card" class="w-full max-w-sm">
  <LcField label="Name" id="EXAMPLE_ID_project_name" hint="Type, then reload or follow a link.">
    {(field) => <LcInput name="project[name]" {...field} />}
  </LcField>
  <LcField label="Email" id="EXAMPLE_ID_project_email">
    {(field) => <LcInput type="email" name="project[email]" {...field} />}
  </LcField>
  <LcField label="Owner" id="EXAMPLE_ID_project_owner_id">
    {(field) => (
      <LcCombobox
        name="project[owner_id]"
        choices={[["Alex Lee", 1], ["Sam Kim", 2], ["Yuki Tanaka", 3]]}
        placeholder="Who owns it?"
        {...field}
      />
    )}
  </LcField>
  <LcField label="Tags" id="EXAMPLE_ID_project_tags">
    {(field) => <LcTagInput name="project[tags]" placeholder="Add a tag" {...field} />}
  </LcField>
  <LcSwitch label="Public" name="project[public]" checked />
  <LcButton type="submit">Save project</LcButton>
</LcFormWith>
<LcConfirmDialog />
