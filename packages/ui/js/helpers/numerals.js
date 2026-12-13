// A number field (inputmode numeric or decimal) takes the full-width digits a Japanese keyboard
// types: once committed, ０１２ is written as NFKC folds it, 012, the caret kept.
const NUMBER = "input[inputmode=numeric], input[inputmode=decimal]"

function fold(event) {
  const field = event.target
  if (event.isComposing || !field.matches?.(NUMBER)) return

  const folded = field.value.normalize("NFKC")
  if (folded === field.value) return

  const { selectionStart, selectionEnd } = field
  field.value = folded
  field.setSelectionRange(selectionStart, selectionEnd)
}

export function foldNumerals() {
  for (const type of ["input", "compositionend", "change"]) document.addEventListener(type, fold)
}
