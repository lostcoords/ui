<div data-controller="request-demo" class="flex flex-wrap items-center justify-center gap-content">
  <LcToastRegion id="x-toasts" requests />
  <LcButtonLinkTo url="/examples/project" variant="secondary" hx-get="/examples/project" hx-target="#project-details">
    Load details
  </LcButtonLinkTo>
  <div id="project-details" data-request-demo-answer="server" />
  <LcFormWith url="/examples/project" method="patch" data-request-demo-answer="network">
    <LcButton type="submit">Save</LcButton>
  </LcFormWith>
</div>
