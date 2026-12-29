/*
 * What is open on top (a dropdown's list, a menu) hears the keys before every shortcut handler in the
 * app, so Escape closes it and nothing else. It works because this listener is added when the file
 * loads, ahead of the ones components add when they appear.
 */
const open = [];
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => open.at(-1)?.(e), true);

/** Give `hear(event)` the keys first until the returned function is called. The newest one wins. */
export function takeKeys(hear) {
  open.push(hear);
  return () => {
    const i = open.lastIndexOf(hear);
    if (i >= 0) open.splice(i, 1);
  };
}

/** The same, for Escape alone. */
export const takeEscape = (close) => takeKeys((e) => {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  close();
});
