/** Back to the top: the page scrolls on an old layout, and the content area inside the window. */
export function toTop() {
  for (const area of [
    document.documentElement,
    document.querySelector(".content"),
  ]) {
    if (area) area.scrollTop = 0;
  }
}
