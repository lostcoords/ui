const albums = [
  { title: "Window seats", photo: "cafe-window.webp", url: "/components/image.html" },
  { title: "Night cafés", photo: null, url: "/components/card.html" },
]

<div class="grid w-full gap-group sm:grid-cols-2">
  {albums.map(({ title, photo, url }) => (
    <div class="relative pt-6 pe-3">
      <LcCard variant="interactive" padding="none">
        {photo ? (
          <LcImage source={photo} alt="" variant="outline" class="aspect-video w-full object-cover" />
        ) : (
          <div class="grid aspect-video place-items-center bg-muted text-muted-foreground"><LcIcon name="photo" class="size-8" /></div>
        )}
        <div class="p-inset"><LcLink url={url} stretch>{title}</LcLink></div>
      </LcCard>
      <LcImage source={photo ? "sun.svg" : "moon.svg"} alt="" class="pointer-events-none absolute end-0 top-0 size-16" />
    </div>
  ))}
</div>
