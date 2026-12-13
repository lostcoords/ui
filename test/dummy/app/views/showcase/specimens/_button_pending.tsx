<div data-controller="request-demo" data-request-demo-delay-value="1500" class="flex flex-col items-center gap-content">
  <LcButtonLinkTo url="/examples/project" variant="secondary" hx-get="/examples/project" hx-target="#project-details">
    Load details
  </LcButtonLinkTo>
  <div id="project-details" data-request-demo-answer="ok" class="transition-opacity lc-pending:opacity-50">
    <LcText tone="muted">Details load here.</LcText>
  </div>
</div>
