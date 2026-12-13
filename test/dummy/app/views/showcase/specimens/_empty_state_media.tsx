const drawing =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 112 96'%3E%3Cellipse cx='56' cy='86' rx='40' ry='6' fill='%23d9d9d9'/%3E%3Crect x='22' y='20' width='68' height='58' rx='10' fill='%23c9d8c5'/%3E%3Ccircle cx='48' cy='46' r='14' fill='none' stroke='%236b8f71' stroke-width='6'/%3E%3Cpath d='M58 56l14 14' stroke='%236b8f71' stroke-width='6' stroke-linecap='round'/%3E%3C/svg%3E"

<LcEmptyState
  title="Nothing fits"
  text="Take off a filter, or look around a station nearby."
  media={<img src={drawing} alt="" width={112} height={96} />}
  class="w-full"
>
  <LcButton variant="secondary" icon="x-mark">Clear filters</LcButton>
</LcEmptyState>
