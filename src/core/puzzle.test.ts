import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { solveGrid } from './gridSolver.ts'
import {
  crossCompletedLines,
  isSolved,
  lineMatches,
  puzzleFromPhoto,
  puzzleFromPicture,
  struckClues,
  truthAt,
} from './puzzle.ts'
import { Cell } from './types.ts'

const marks = (...rows: string[]) =>
  rows.map((row) => [...row].map((ch) => (ch === '#' ? Cell.Filled : ch === 'x' ? Cell.Empty : Cell.Unknown)))

describe('lineMatches', () => {
  it('compares the filled cells with the clue, ignoring crosses', () => {
    assert.equal(lineMatches([2, 1], marks('##x#.')[0]), true)
    assert.equal(lineMatches([2, 1], marks('##.#')[0]), true)
    assert.equal(lineMatches([2, 1], marks('###.')[0]), false)
    assert.equal(lineMatches([], marks('x..x')[0]), true)
  })
})

const paint = (grid: Cell[][]) => grid.map((row) => row.map((cell) => (cell === Cell.Filled ? '#' : cell === Cell.Empty ? 'x' : '.')).join(''))

describe('crossCompletedLines', () => {
  it('crosses the gaps once every number of the line is already placed', () => {
    // The 7th column: its 1 and its 7 are both on the board, three blanks between them.
    const rows = Array.from({ length: 11 }, () => [1])
    const placed = marks('#', '.', '.', '.', '#', '#', '#', '#', '#', '#', '#')
    const crossed = crossCompletedLines(rows, [[1, 7]], placed)
    assert.deepEqual(paint(crossed), ['#', 'x', 'x', 'x', '#', '#', '#', '#', '#', '#', '#'])
  })

  it('leaves the blanks while a number is still missing', () => {
    const rows = Array.from({ length: 11 }, () => [1])
    const onlyTheSeven = marks('.', '.', '.', '.', '#', '#', '#', '#', '#', '#', '#')
    assert.deepEqual(paint(crossCompletedLines(rows, [[1, 7]], onlyTheSeven)), paint(onlyTheSeven))
  })

  it('crosses a 0 line straight away, and any line that finishes because of it', () => {
    const blank = marks('..', '..')
    assert.deepEqual(paint(crossCompletedLines([[1], []], [[1], []], blank)), ['.x', 'xx'])
  })
})

describe('struckClues', () => {
  const struck = (clue: number[], text: string) => struckClues(clue, marks(text)[0])

  it('strikes only the block finished from the top', () => {
    // The column from the feedback: 2 2 1, top two cells filled and closed off.
    assert.deepEqual(struck([2, 2, 1], '##x............'), [true, false, false])
  })

  it('strikes blocks finished from both ends, never one in the middle', () => {
    assert.deepEqual(struck([2, 2, 1], '##x.........x#'), [true, false, true])
    assert.deepEqual(struck([2, 2, 1], '..##x##......'), [false, false, false])
  })

  it('chains several finished blocks from one end', () => {
    assert.deepEqual(struck([2, 2, 1], '##x##x.......'), [true, true, false])
  })

  it('strikes the first and last number without a closing cross', () => {
    // Second row from the bottom in the feedback: clue 8 3, three cells painted at the right edge.
    assert.deepEqual(struck([8, 3], '............###'), [false, true])
    assert.deepEqual(struck([3, 8], '###............'), [true, false])
  })

  it('drops the strike when that edge run grows past its number', () => {
    assert.deepEqual(struck([8, 3], '............####'), [false, false])
    assert.deepEqual(struck([2, 1], '###x....'), [false, false])
  })

  it('strikes the next number once a cross reveals it as the new end', () => {
    // Fifth column in the feedback: the cross closes the 1, and the run of 3 after it is the last clue.
    assert.deepEqual(struck([5, 1, 3], '#####x#x###....'), [true, true, true])
    assert.deepEqual(struck([1, 3], 'xx#x###......'), [true, true])
    // Without that cross the two runs merge and neither number is finished.
    assert.deepEqual(struck([1, 3], 'xx####........'), [false, false])
  })

  it('counts a block that reaches the edge of the line', () => {
    assert.deepEqual(struck([2, 1], 'xx..x#'), [false, true])
  })

  it('strikes every number once the whole line matches', () => {
    assert.deepEqual(struck([2, 2, 1], '##x##x#'), [true, true, true])
    assert.deepEqual(struck([], 'x..x'), [true])
  })
})

describe('isSolved', () => {
  const heart = ['.#.#.', '#####', '#####', '.###.', '..#..'].map((row) => [...row].map((ch) => ch === '#'))
  const colors = heart.map((row) => row.map(() => [0, 0, 0] as [number, number, number]))
  const puzzle = puzzleFromPicture(heart, colors)

  it('is true once the hidden picture is drawn, crosses or not', () => {
    assert.equal(isSolved(puzzle, marks('.#.#.', '#####', '#####', '.###.', '..#..')), true)
    assert.equal(isSolved(puzzle, marks('x#x#x', '#####', '#####', 'x###x', 'xx#xx')), true)
  })

  it('is false while a cell is missing or extra', () => {
    assert.equal(isSolved(puzzle, marks('.#.#.', '#####', '#####', '.###.', '.....')), false)
    assert.equal(isSolved(puzzle, marks('##.#.', '#####', '#####', '.###.', '..#..')), false)
  })
})

describe('puzzleFromPhoto', () => {
  it('makes a fair puzzle that remembers the photo colours', () => {
    // A 40 x 40 photo: dark red disc on a pale background.
    const side = 40
    const pixels = new Uint8ClampedArray(side * side * 4)
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const inside = (x - 20) ** 2 + (y - 20) ** 2 < 14 ** 2
        pixels.set(inside ? [120, 20, 30, 255] : [240, 235, 220, 255], (y * side + x) * 4)
      }
    }
    const puzzle = puzzleFromPhoto(pixels, side, 10)
    assert.ok(puzzle)
    const verdict = solveGrid(puzzle.rowClues, puzzle.colClues)
    assert.equal(verdict.kind, 'unique')
    assert.equal(verdict.kind === 'unique' && verdict.needsGuessing, false)
    assert.equal(puzzle.solution[5][5], true)
    assert.equal(puzzle.solution[0][0], false)
    assert.ok(puzzle.colors[5][5][0] > puzzle.colors[5][5][1])
  })
})

describe('puzzleFromPicture', () => {
  const picture = ['.#.', '###', '.#.'].map((row) => [...row].map((ch) => ch === '#'))
  const colors = picture.map((row) => row.map((): [number, number, number] => [0, 0, 0]))

  it('rates the puzzle and tells each cell apart', () => {
    const puzzle = puzzleFromPicture(picture, colors)
    assert.ok(puzzle.difficulty.rounds >= 1)
    assert.equal(truthAt(puzzle, 0, 1), Cell.Filled)
    assert.equal(truthAt(puzzle, 0, 0), Cell.Empty)
  })

  it('refuses a picture that reasoning alone cannot solve', () => {
    const diagonal = [[true, false], [false, true]]
    assert.throws(() => puzzleFromPicture(diagonal, colors.slice(0, 2)))
  })
})
