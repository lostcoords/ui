<LcFormWith url="/projects" id="EXAMPLE_ID-form" validate variant="card" class="w-full max-w-sm">
  <LcField label="Name" id="EXAMPLE_ID_project_name" hint="Shown to members." required>
    {(field) => <LcInput name="project[name]" {...field} />}
  </LcField>
  <LcField label="Email" id="EXAMPLE_ID_project_email">
    {(field) => <LcInput type="email" name="project[email]" {...field} />}
  </LcField>
  <LcButton type="submit">Create project</LcButton>
</LcFormWith>
