import { clueOfLine, cluesOfGrid } from './clues.ts'
import { rateDifficulty, type Difficulty } from './difficulty.ts'
import { makeFair } from './fair.ts'
import type { Picture } from './gridSolver.ts'
import { binarize, sampleCells, type Rgb } from './photo.ts'
import { Cell, type Clue } from './types.ts'

export type Puzzle = {
  solution: Picture
  /** Colour of each cell in the original photo, revealed once the puzzle is solved. */
  colors: Rgb[][]
  rowClues: number[][]
  colClues: number[][]
  /** Cells the fairness fixer changed from the photo. */
  adjustedCells: number
  difficulty: Difficulty
}

/**
 * Makes a puzzle with exactly one, reason-only solution from square RGBA
 * pixels. Returns null if the picture could not be made fair without
 * changing too much of it.
 */
export function puzzleFromPhoto(pixels: Uint8ClampedArray, side: number, size: number): Puzzle | null {
  const { luminance, rgb } = sampleCells(pixels, side, size)
  const { picture, confidence } = binarize(luminance)
  const fixed = makeFair(picture, confidence)
  if (!fixed.fair) return null
  return { ...puzzleFromPicture(fixed.picture, rgb), adjustedCells: fixed.flipped.length }
}

/** Wraps an already fair picture as a puzzle. Throws if reasoning alone cannot solve it. */
export function puzzleFromPicture(solution: Picture, colors: Rgb[][]): Puzzle {
  const { rows, cols } = cluesOfGrid(solution)
  const difficulty = rateDifficulty(rows, cols)
  if (difficulty === null) throw new Error('Picture is not a fair puzzle')
  return { solution, colors, rowClues: rows, colClues: cols, adjustedCells: 0, difficulty }
}

/** What a cell really is: the mark a correct move on it would leave. */
export function truthAt(puzzle: Puzzle, r: number, c: number): Cell {
  return puzzle.solution[r][c] ? Cell.Filled : Cell.Empty
}

/**
 * How many clue numbers are finished, counting inwards from the start of the
 * line. Each one counts once the run in front of it has exactly its length.
 * A cross, or the end of the line, closes that block and reveals the next
 * number, which is then judged the same way. While the cell after a run is
 * still blank the run might still grow, so counting stops there. A run with
 * an unknown cell between it and the solved part never counts.
 */
function satisfiedFromStart(clue: Clue, marks: readonly Cell[]): number {
  const n = marks.length
  let i = 0
  let done = 0
  while (done < clue.length) {
    while (i < n && marks[i] === Cell.Empty) i++
    if (i >= n || marks[i] !== Cell.Filled) break
    let run = 0
    while (i < n && marks[i] === Cell.Filled) {
      run++
      i++
    }
    const closed = i >= n || marks[i] === Cell.Empty
    if (run !== clue[done]) break
    done++
    if (!closed) break
  }
  return done
}

/**
 * Which clue numbers to strike through. One is struck when its block is
 * finished from either end of the line, or when the whole line is done.
 * An empty clue is shown as "0", so it reports a single entry.
 */
export function struckClues(clue: Clue, marks: readonly Cell[]): boolean[] {
  if (clue.length === 0) return [lineMatches(clue, marks)]
  if (lineMatches(clue, marks)) return clue.map(() => true)
  const fromStart = satisfiedFromStart(clue, marks)
  const fromEnd = satisfiedFromStart([...clue].reverse(), [...marks].reverse())
  return clue.map((_, index) => index < fromStart || index >= clue.length - fromEnd)
}

/** True when the cells the player filled in this line give exactly the clue. */
export function lineMatches(clue: Clue, marks: readonly Cell[]): boolean {
  const actual = clueOfLine(marks.map((mark) => mark === Cell.Filled))
  return actual.length === clue.length && actual.every((length, i) => length === clue[i])
}

/**
 * Once every number of a line is already on the board, a blank cell there
 * cannot be filled: filling it would lengthen a run, join two runs, or add a
 * new one. Those blanks are crossed out. A line whose clue is 0 is done
 * before the first move, so it comes back fully crossed. Crossing never
 * creates new fills, so rows and columns cannot unlock each other.
 */
export function crossCompletedLines(
  rowClues: readonly Clue[],
  colClues: readonly Clue[],
  marks: readonly (readonly Cell[])[],
): Cell[][] {
  const next = marks.map((row) => [...row])
  for (let r = 0; r < next.length; r++) {
    if (!lineMatches(rowClues[r], next[r])) continue
    for (let c = 0; c < next[r].length; c++) {
      if (next[r][c] === Cell.Unknown) next[r][c] = Cell.Empty
    }
  }
  for (let c = 0; c < colClues.length; c++) {
    const column = next.map((row) => row[c])
    if (!lineMatches(colClues[c], column)) continue
    for (let r = 0; r < next.length; r++) {
      if (next[r][c] === Cell.Unknown) next[r][c] = Cell.Empty
    }
  }
  return next
}

/**
 * True when every row and column matches its clue. The puzzle's clues have a
 * single solution, so this means the player has drawn the hidden picture.
 */
export function isSolved(puzzle: Puzzle, marks: readonly (readonly Cell[])[]): boolean {
  return (
    puzzle.rowClues.every((clue, r) => lineMatches(clue, marks[r])) &&
    puzzle.colClues.every((clue, c) =>
      lineMatches(
        clue,
        marks.map((row) => row[c]),
      ),
    )
  )
}
