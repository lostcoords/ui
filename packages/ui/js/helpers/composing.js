// A key press an input method (IME) owns: Enter confirms a candidate, Escape cancels it. Safari ends
// a composition with Enter reporting isComposing false and keyCode 229.
export const composing = (event) => event.isComposing || event.keyCode === 229
