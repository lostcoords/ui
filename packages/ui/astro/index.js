export default function lostcoordsUi() {
  return {
    name: "@lostcoords/ui",
    hooks: {
      "astro:config:setup": ({ addRenderer }) => {
        addRenderer({
          name: "@lostcoords/ui",
          serverEntrypoint: "@lostcoords/ui/astro/server",
        })
      },
    },
  }
}
