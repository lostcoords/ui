// Whether a file input's accept list takes the file: an extension, a type or a type family.
// lc-file-drop and lc-avatar-upload filter what is dropped on them with it, as the file dialog does.
export function accepts(accept, file) {
  const tokens = accept
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((token) =>
    token.startsWith(".")
      ? name.endsWith(token)
      : token.endsWith("/*")
        ? type.startsWith(token.slice(0, -1))
        : type === token,
  )
}

// Whether a drag carries files, as opposed to text or a link.
export const carriesFiles = (event) => Boolean(event.dataTransfer?.types.includes("Files"))
