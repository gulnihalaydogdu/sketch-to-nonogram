import { solveLine } from './lineSolver.ts'
import { Cell, type Clue } from './types.ts'

export type DifficultyLabel = 'easy' | 'medium' | 'hard'

export type Difficulty = {
  /** Sweeps over every row and column a reasoning player needs before the grid is complete. */
  rounds: number
  label: DifficultyLabel
}

/**
 * Rates a puzzle that can be solved by reasoning alone (as every puzzle the
 * app makes can). A player works the way the line solver does: look at each
 * line, fill in what it forces, and go round again with what was learned.
 * The more rounds it takes, the longer the chains of deductions the player
 * has to follow, so that count is the score.
 *
 * Returns null if reasoning cannot finish the puzzle.
 */
export function rateDifficulty(rowClues: readonly Clue[], colClues: readonly Clue[]): Difficulty | null {
  const height = rowClues.length
  const width = colClues.length
  const grid = Array.from({ length: height }, () => new Array<Cell>(width).fill(Cell.Unknown))

  let rounds = 0
  for (;;) {
    let changed = false
    for (let r = 0; r < height; r++) {
      const solved = solveLine(rowClues[r], grid[r])
      if (solved === null) return null
      solved.forEach((cell, c) => {
        if (cell !== grid[r][c]) {
          grid[r][c] = cell
          changed = true
        }
      })
    }
    for (let c = 0; c < width; c++) {
      const solved = solveLine(
        colClues[c],
        grid.map((row) => row[c]),
      )
      if (solved === null) return null
      solved.forEach((cell, r) => {
        if (cell !== grid[r][c]) {
          grid[r][c] = cell
          changed = true
        }
      })
    }
    if (!changed) break
    rounds++
  }

  if (grid.some((row) => row.includes(Cell.Unknown))) return null
  return { rounds, label: labelFor(rounds, Math.max(height, width)) }
}

/**
 * Bigger grids need more rounds just because they are bigger, so the label
 * uses rounds per cell of side length. Measured on photo-like puzzles from
 * 10 x 10 to 30 x 30, that ratio has a similar spread at every size; these
 * cut-offs split it into roughly a third easy, a half medium, the rest hard.
 */
export function labelFor(rounds: number, side: number): DifficultyLabel {
  const perSide = rounds / Math.max(1, side)
  if (perSide <= 0.25) return 'easy'
  if (perSide <= 0.45) return 'medium'
  return 'hard'
}
