import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cluesOfGrid } from './clues.ts'
import { labelFor, rateDifficulty } from './difficulty.ts'

const clues = (...rows: string[]) => cluesOfGrid(rows.map((row) => [...row].map((ch) => ch === '#')))

describe('rateDifficulty', () => {
  it('needs a single round when every line is forced on its own', () => {
    const { rows, cols } = clues('###', '###', '###')
    assert.equal(rateDifficulty(rows, cols)?.rounds, 1)
  })

  it('counts more rounds when deductions have to bounce between rows and columns', () => {
    const heart = clues('.#.#.', '#####', '#####', '.###.', '..#..')
    const full = clues('#####', '#####', '#####', '#####', '#####')
    const heartRounds = rateDifficulty(heart.rows, heart.cols)!.rounds
    assert.ok(heartRounds > rateDifficulty(full.rows, full.cols)!.rounds, `heart took ${heartRounds}`)
  })

  it('returns null when reasoning alone cannot finish', () => {
    const { rows, cols } = clues('#.', '.#')
    assert.equal(rateDifficulty(rows, cols), null)
  })
})

describe('labelFor', () => {
  it('judges rounds relative to the size of the grid', () => {
    assert.equal(labelFor(6, 10), 'hard')
    assert.equal(labelFor(6, 30), 'easy')
    assert.equal(labelFor(10, 30), 'medium')
  })
})
