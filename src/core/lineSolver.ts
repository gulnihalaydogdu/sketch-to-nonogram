import { Cell, type Clue } from './types.ts'

/**
 * Deduces everything a single line (one row or one column) can tell us on its own.
 *
 * Given the line's clue and what is already known about its cells, a cell is
 * decided when every arrangement of the blocks that agrees with the known
 * cells gives it the same value. Returns the line with those cells decided,
 * or `null` if no arrangement fits at all (a contradiction).
 *
 * Arrangements are never listed one by one, since their number grows
 * exponentially. Two tables answer "can this part of the line still be
 * completed?" in O(blocks x cells):
 *
 *   prefix[j][i]  the first j blocks fit inside cells [0, i)
 *   suffix[j][i]  blocks j, j+1, ... fit inside cells [i, n)
 */
export function solveLine(clue: Clue, line: readonly Cell[]): Cell[] | null {
  const n = line.length
  const k = clue.length

  // emptyBefore[i] counts the cells known to be empty in [0, i), so that
  // "is there an empty cell inside this block?" is a single subtraction.
  const emptyBefore = new Array<number>(n + 1).fill(0)
  for (let i = 0; i < n; i++) {
    emptyBefore[i + 1] = emptyBefore[i] + (line[i] === Cell.Empty ? 1 : 0)
  }
  const blockFits = (start: number, length: number) =>
    start >= 0 &&
    start + length <= n &&
    emptyBefore[start + length] === emptyBefore[start]

  const prefix = booleanTable(k + 1, n + 1)
  const suffix = booleanTable(k + 1, n + 1)

  // Block j may start at `start` as far as everything to its left is
  // concerned: either it is the first block at the very edge, or it is
  // separated by a gap cell from a valid arrangement of blocks 0..j-1.
  const leftAllows = (j: number, start: number) =>
    start === 0
      ? j === 0
      : line[start - 1] !== Cell.Filled && prefix[j][start - 1]

  // Mirror image: block j may end just before `end`.
  const rightAllows = (j: number, end: number) =>
    end === n
      ? j === k - 1
      : line[end] !== Cell.Filled && suffix[j + 1][end + 1]

  prefix[0][0] = true
  for (let j = 0; j <= k; j++) {
    for (let i = 1; i <= n; i++) {
      const lastCellEmpty = line[i - 1] !== Cell.Filled && prefix[j][i - 1]
      const blockEndsHere =
        j > 0 &&
        blockFits(i - clue[j - 1], clue[j - 1]) &&
        leftAllows(j - 1, i - clue[j - 1])
      prefix[j][i] = lastCellEmpty || blockEndsHere
    }
  }

  suffix[k][n] = true
  for (let j = k; j >= 0; j--) {
    for (let i = n - 1; i >= 0; i--) {
      const firstCellEmpty = line[i] !== Cell.Filled && suffix[j][i + 1]
      const blockStartsHere =
        j < k && blockFits(i, clue[j]) && rightAllows(j, i + clue[j])
      suffix[j][i] = firstCellEmpty || blockStartsHere
    }
  }

  if (!prefix[k][n]) return null

  // A cell can be filled if some valid placement of some block covers it.
  // Each placement covers a range, so mark range ends and sweep once.
  const coverChange = new Array<number>(n + 1).fill(0)
  for (let j = 0; j < k; j++) {
    for (let start = 0; start + clue[j] <= n; start++) {
      const end = start + clue[j]
      if (
        blockFits(start, clue[j]) &&
        leftAllows(j, start) &&
        rightAllows(j, end)
      ) {
        coverChange[start]++
        coverChange[end]--
      }
    }
  }

  const result: Cell[] = []
  let covering = 0
  for (let c = 0; c < n; c++) {
    covering += coverChange[c]
    const canBeFilled = covering > 0

    // A cell can be empty if the blocks split around it: the first j on its
    // left and the rest on its right, for some j.
    let canBeEmpty = false
    if (line[c] !== Cell.Filled) {
      for (let j = 0; j <= k && !canBeEmpty; j++) {
        canBeEmpty = prefix[j][c] && suffix[j][c + 1]
      }
    }

    if (canBeFilled && canBeEmpty) result.push(Cell.Unknown)
    else if (canBeFilled) result.push(Cell.Filled)
    else result.push(Cell.Empty)
  }
  return result
}

function booleanTable(rows: number, cols: number): boolean[][] {
  return Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false))
}
