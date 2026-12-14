<LcFormWith url="#" class="w-full max-w-sm">
  <LcField label="Cover photo" id="EXAMPLE_ID_project_name">
    {(field) => (
      <LcFileDrop title="Cover photo" name="project[name]" accept="image/*" maxEdge={1600} maxBytes={5 * 1024 * 1024} {...field} />
    )}
  </LcField>
  <LcButton type="submit">Upload</LcButton>
</LcFormWith>
