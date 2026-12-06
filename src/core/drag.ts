/** Pixels of movement before a drag commits to a row or a column. */
export const DRAG_SLOP = 8

/**
 * The line a drag is allowed to mark. Mostly-horizontal movement stays on
 * the row, mostly-vertical movement stays on the column. A diagonal never
 * marks both, and a twitch smaller than the slop marks nothing extra.
 */
export function dragAxis(dx: number, dy: number): 'row' | 'col' | null {
  if (dx * dx + dy * dy < DRAG_SLOP * DRAG_SLOP) return null
  return Math.abs(dx) >= Math.abs(dy) ? 'row' : 'col'
}
