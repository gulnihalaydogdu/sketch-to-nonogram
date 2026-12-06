import { cluesOfGrid } from './clues.ts'
import { reason, type Picture } from './gridSolver.ts'
import { Cell } from './types.ts'

export type FairResult = {
  picture: Picture
  /** Cells that were flipped, as [row, col]. */
  flipped: [number, number][]
  /** True if the result can be solved by reasoning alone, which also means it has one solution. */
  fair: boolean
}

/** How many of the least certain stuck cells are tried at each step. */
const CANDIDATES_PER_STEP = 16

/**
 * Flips as few cells as it can until the picture's clues can be solved
 * without guessing. A puzzle that reasoning alone can finish also has
 * exactly one solution, so this removes ambiguity too.
 *
 * Each step looks at the cells a player would get stuck on, tries flipping
 * each of the least certain ones (lowest `confidence`, such as a photo cell
 * whose brightness was close to the cut-off), and keeps the flip that lets
 * reasoning decide the most cells. This is a greedy heuristic: it does not
 * promise the fewest possible flips.
 */
export function makeFair(
  picture: Picture,
  confidence?: readonly (readonly number[])[],
  maxFlips = Math.ceil(picture.length * (picture[0]?.length ?? 0) * 0.15),
): FairResult {
  const current = picture.map((row) => [...row])
  const flipped: [number, number][] = []
  const certainty = (r: number, c: number) => confidence?.[r][c] ?? 0

  let stuck = stuckCells(current)
  while (stuck.length > 0) {
    if (flipped.length >= maxFlips) return { picture: current, flipped, fair: false }

    const alreadyFlipped = (r: number, c: number) => flipped.some(([fr, fc]) => fr === r && fc === c)
    const candidates = stuck
      .filter(([r, c]) => !alreadyFlipped(r, c))
      .sort(([r1, c1], [r2, c2]) => certainty(r1, c1) - certainty(r2, c2))
      .slice(0, CANDIDATES_PER_STEP)
    if (candidates.length === 0) return { picture: current, flipped, fair: false }

    let best = candidates[0]
    let bestStuck: [number, number][] | null = null
    for (const [r, c] of candidates) {
      current[r][c] = !current[r][c]
      const after = stuckCells(current)
      current[r][c] = !current[r][c]
      if (bestStuck === null || after.length < bestStuck.length) {
        best = [r, c]
        bestStuck = after
      }
    }

    current[best[0]][best[1]] = !current[best[0]][best[1]]
    flipped.push(best)
    stuck = bestStuck ?? []
  }
  return { picture: current, flipped, fair: true }
}

/** The cells reasoning cannot decide for this picture's clues. */
function stuckCells(picture: Picture): [number, number][] {
  const { rows, cols } = cluesOfGrid(picture)
  // Clues read off a real picture can never contradict each other.
  const grid = reason(rows, cols)!
  const stuck: [number, number][] = []
  grid.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell === Cell.Unknown) stuck.push([r, c])
    }),
  )
  return stuck
}
