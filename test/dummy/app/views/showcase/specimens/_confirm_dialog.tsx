{/* In the layout, once. */}
<LcConfirmDialog />

{/* hx-confirm asks through the dialog. Its text, description, accept button and phrase read the same data-turbo-confirm-* attributes as on Rails. */}
<LcButtonTo
  url="/projects/42"
  method="delete"
  tone="destructive"
  formAttributes={{ "hx-confirm": "Delete this project?", "data-turbo-confirm-description": "Its pages and files are deleted for everyone.", "data-controller": "confirm-demo", "data-action": "confirm-demo#submit" }}
>
  Delete project
</LcButtonTo>
<LcButtonTo
  url="/projects/42/archival"
  formAttributes={{ "hx-confirm": "Archive this project?", "data-turbo-confirm-accept": "Archive project", "data-controller": "confirm-demo", "data-action": "confirm-demo#submit" }}
>
  Archive
</LcButtonTo>
{/* data-turbo-confirm-phrase asks for a text to be typed before the accept button works, for what can't be undone. */}
<LcButtonTo
  url="/workspaces/7"
  method="delete"
  tone="destructive"
  formAttributes={{ "hx-confirm": "Delete this workspace?", "data-turbo-confirm-phrase": "atlas", "data-controller": "confirm-demo", "data-action": "confirm-demo#submit" }}
>
  Delete workspace
</LcButtonTo>
<LcMenu id="x-menu" label="Membership">
  <LcMenuOption
    label="Leave project"
    href="/projects/42/membership"
    method="delete"
    tone="destructive"
    formAttributes={{ "hx-confirm": "Leave this project?", "data-turbo-confirm-accept": "Leave", "data-controller": "confirm-demo", "data-action": "confirm-demo#submit" }}
  />
</LcMenu>
