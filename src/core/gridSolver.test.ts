import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cluesOfGrid } from './clues.ts'
import { solveGrid, type Picture } from './gridSolver.ts'

const picture = (...rows: string[]): Picture => rows.map((row) => [...row].map((ch) => ch === '#'))
const solveFor = (p: Picture) => {
  const { rows, cols } = cluesOfGrid(p)
  return solveGrid(rows, cols)
}
const sameClues = (a: Picture, b: Picture) =>
  JSON.stringify(cluesOfGrid(a)) === JSON.stringify(cluesOfGrid(b))

describe('solveGrid', () => {
  it('solves a fair puzzle by reasoning alone', () => {
    const heart = picture('.#.#.', '#####', '#####', '.###.', '..#..')
    assert.deepEqual(solveFor(heart), { kind: 'unique', solution: heart, needsGuessing: false })
  })

  it('finds two pictures when the clues are ambiguous', () => {
    const verdict = solveFor(picture('#.', '.#'))
    assert.equal(verdict.kind, 'multiple')
    if (verdict.kind !== 'multiple') return
    assert.deepEqual(
      new Set(verdict.solutions.map((s) => JSON.stringify(s))),
      new Set([JSON.stringify(picture('#.', '.#')), JSON.stringify(picture('.#', '#.'))]),
    )
  })

  it('reports clues that no picture can satisfy', () => {
    assert.deepEqual(solveGrid([[2], []], [[], []]), { kind: 'none' })
    assert.deepEqual(solveGrid([[1]], [[]]), { kind: 'none' })
  })

  it('gives up as undecided when it runs out of guesses', () => {
    const { rows, cols } = cluesOfGrid(picture('#.', '.#'))
    assert.deepEqual(solveGrid(rows, cols, 1), { kind: 'undecided' })
    assert.equal(solveGrid(rows, cols, 10).kind, 'multiple')
  })

  it('handles an empty picture', () => {
    const blank = picture('...', '...')
    assert.deepEqual(solveFor(blank), { kind: 'unique', solution: blank, needsGuessing: false })
  })
})

describe('solveGrid against every 4 x 4 picture', () => {
  // Enumerate all 65,536 pictures and group them by their clues. A group of
  // one is a uniquely solvable puzzle; a bigger group is an ambiguous one.
  const groups = new Map<string, Picture[]>()
  for (let mask = 0; mask < 1 << 16; mask++) {
    const p = Array.from({ length: 4 }, (_, r) =>
      Array.from({ length: 4 }, (_, c) => (mask & (1 << (r * 4 + c))) !== 0),
    )
    const key = JSON.stringify(cluesOfGrid(p))
    const group = groups.get(key)
    if (group) group.push(p)
    else groups.set(key, [p])
  }

  it('agrees with exhaustive search on whether each puzzle is unique', () => {
    let guessingNeeded = 0
    for (const [key, group] of groups) {
      const { rows, cols } = JSON.parse(key) as ReturnType<typeof cluesOfGrid>
      const verdict = solveGrid(rows, cols)
      if (group.length === 1) {
        assert.equal(verdict.kind, 'unique', key)
        if (verdict.kind !== 'unique') continue
        assert.deepEqual(verdict.solution, group[0], key)
        if (verdict.needsGuessing) guessingNeeded++
      } else {
        assert.equal(verdict.kind, 'multiple', key)
        if (verdict.kind !== 'multiple') continue
        const [a, b] = verdict.solutions
        assert.notDeepEqual(a, b, key)
        assert.ok(sameClues(a, group[0]) && sameClues(b, group[0]), key)
      }
    }
    // Some unique 4 x 4 puzzles cannot be finished by line reasoning, so the
    // guessing branch is exercised here too.
    assert.ok(guessingNeeded > 0, 'no unique puzzle needed guessing')
  })
})
