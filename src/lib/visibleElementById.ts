/**
 * Cache Components keeps up to three previous routes mounted but hidden (React <Activity>,
 * `display: none`), so an id can exist more than once, for example the same page in another
 * language. Return the copy that is on screen; fall back to the first match.
 */
export function visibleElementById(id: string): HTMLElement | null {
  const matches = document.querySelectorAll<HTMLElement>(`[id="${CSS.escape(id)}"]`);
  for (const element of matches) if (element.getClientRects().length) return element;
  return matches[0] ?? null;
}
