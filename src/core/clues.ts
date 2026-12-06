/** Reads the clue off a fully known line: the length of each run of filled cells. */
export function clueOfLine(cells: readonly boolean[]): number[] {
  const clue: number[] = []
  let run = 0
  for (const filled of cells) {
    if (filled) {
      run++
    } else if (run > 0) {
      clue.push(run)
      run = 0
    }
  }
  if (run > 0) clue.push(run)
  return clue
}

/** Row and column clues of a picture, where `grid[row][col]` is true for filled cells. */
export function cluesOfGrid(grid: readonly (readonly boolean[])[]): {
  rows: number[][]
  cols: number[][]
} {
  const width = grid[0]?.length ?? 0
  const rows = grid.map((row) => clueOfLine(row))
  const cols = Array.from({ length: width }, (_, col) =>
    clueOfLine(grid.map((row) => row[col])),
  )
  return { rows, cols }
}
