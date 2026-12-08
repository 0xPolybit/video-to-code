/** Sends each keystroke in the search input to the box. Called once on page load. */
export function mountSearch(input, box) {
  input.addEventListener('input', (event) => box.onInput(event.target.value));
}
