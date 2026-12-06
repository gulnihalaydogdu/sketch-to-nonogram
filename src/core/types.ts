/** What the solver knows about a single cell. */
export const Cell = {
  Unknown: 0,
  Filled: 1,
  Empty: 2,
} as const

export type Cell = (typeof Cell)[keyof typeof Cell]

/** Lengths of the filled blocks in a line, in order. An all-empty line is `[]`. */
export type Clue = readonly number[]
