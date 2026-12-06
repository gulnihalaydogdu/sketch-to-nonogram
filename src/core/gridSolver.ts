import { solveLine } from './lineSolver.ts'
import { Cell, type Clue } from './types.ts'

/** A finished picture: `picture[row][col]` is true for filled cells. */
export type Picture = boolean[][]

export type GridVerdict =
  | { kind: 'none' }
  | { kind: 'unique'; solution: Picture; needsGuessing: boolean }
  | { kind: 'multiple'; solutions: [Picture, Picture] }
  /** Reasoning got stuck and the search ran out of its guess budget. */
  | { kind: 'undecided' }

/**
 * What a player can work out by reasoning alone: the line solver runs on
 * every row and column, over and over, until nothing new is learned.
 * Returns the grid at that point, or null if the clues contradict each other.
 */
export function reason(rowClues: readonly Clue[], colClues: readonly Clue[]): Cell[][] | null {
  const grid = rowClues.map(() => new Array<Cell>(colClues.length).fill(Cell.Unknown))
  const allRows = new Set(rowClues.keys())
  const allCols = new Set(colClues.keys())
  return propagate(rowClues, colClues, grid, allRows, allCols) ? grid : null
}

/**
 * Solves a nonogram and says whether its clues pin down exactly one picture.
 *
 * Puzzles that a person can solve by reasoning alone are finished by
 * `reason`. If cells are still unknown, one is tried as filled and then as
 * empty, and solving continues from each choice. The search stops as soon as
 * two different solutions turn up, since that already proves the puzzle is
 * ambiguous, or when it has made `maxGuesses` guesses.
 */
export function solveGrid(
  rowClues: readonly Clue[],
  colClues: readonly Clue[],
  maxGuesses = Infinity,
): GridVerdict {
  const grid = reason(rowClues, colClues)
  if (grid === null) return { kind: 'none' }

  const needsGuessing = grid.some((row) => row.includes(Cell.Unknown))

  const state = { solutions: [] as Picture[], guessesLeft: maxGuesses }
  search(rowClues, colClues, grid, state)
  const { solutions } = state
  if (solutions.length >= 2) return { kind: 'multiple', solutions: [solutions[0], solutions[1]] }
  if (state.guessesLeft < 0) return { kind: 'undecided' }
  if (solutions.length === 0) return { kind: 'none' }
  return { kind: 'unique', solution: solutions[0], needsGuessing }
}

type SearchState = { solutions: Picture[]; guessesLeft: number }

/** Collects up to two solutions reachable from a grid that has already been propagated. */
function search(
  rowClues: readonly Clue[],
  colClues: readonly Clue[],
  grid: Cell[][],
  state: SearchState,
): void {
  const row = grid.findIndex((cells) => cells.includes(Cell.Unknown))
  if (row === -1) {
    state.solutions.push(grid.map((cells) => cells.map((cell) => cell === Cell.Filled)))
    return
  }
  const col = grid[row].indexOf(Cell.Unknown)

  for (const guess of [Cell.Filled, Cell.Empty]) {
    if (--state.guessesLeft < 0) return
    const next = grid.map((cells) => [...cells])
    next[row][col] = guess
    if (propagate(rowClues, colClues, next, new Set([row]), new Set([col]))) {
      search(rowClues, colClues, next, state)
    }
    if (state.solutions.length >= 2 || state.guessesLeft < 0) return
  }
}

/**
 * Runs the line solver on the given rows and columns, and again on every line
 * that crosses a newly decided cell, until nothing changes. Updates `grid` in
 * place. Returns false if some line has no possible arrangement.
 */
function propagate(
  rowClues: readonly Clue[],
  colClues: readonly Clue[],
  grid: Cell[][],
  rowsToCheck: Set<number>,
  colsToCheck: Set<number>,
): boolean {
  while (rowsToCheck.size > 0 || colsToCheck.size > 0) {
    for (const r of rowsToCheck) {
      rowsToCheck.delete(r)
      const solved = solveLine(rowClues[r], grid[r])
      if (solved === null) return false
      solved.forEach((cell, c) => {
        if (cell !== grid[r][c]) {
          grid[r][c] = cell
          colsToCheck.add(c)
        }
      })
    }
    for (const c of colsToCheck) {
      colsToCheck.delete(c)
      const solved = solveLine(
        colClues[c],
        grid.map((cells) => cells[c]),
      )
      if (solved === null) return false
      solved.forEach((cell, r) => {
        if (cell !== grid[r][c]) {
          grid[r][c] = cell
          rowsToCheck.add(r)
        }
      })
    }
  }
  return true
}
