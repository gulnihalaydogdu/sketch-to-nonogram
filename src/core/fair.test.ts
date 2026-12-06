import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cluesOfGrid } from './clues.ts'
import { makeFair } from './fair.ts'
import { solveGrid, type Picture } from './gridSolver.ts'

const picture = (...rows: string[]): Picture => rows.map((row) => [...row].map((ch) => ch === '#'))

const isFair = (p: Picture) => {
  const { rows, cols } = cluesOfGrid(p)
  const verdict = solveGrid(rows, cols)
  return verdict.kind === 'unique' && !verdict.needsGuessing
}

const differences = (a: Picture, b: Picture) =>
  a.flatMap((row, r) => row.flatMap((v, c) => (v === b[r][c] ? [] : [[r, c]])))

/** Small seeded generator, so a failing case can be reproduced exactly. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('makeFair', () => {
  it('leaves a fair picture alone', () => {
    const heart = picture('.#.#.', '#####', '#####', '.###.', '..#..')
    assert.deepEqual(makeFair(heart), { picture: heart, flipped: [], fair: true })
  })

  it('breaks an ambiguous diagonal', () => {
    const diagonal = picture('#.', '.#')
    const result = makeFair(diagonal)
    assert.equal(result.fair, true)
    assert.ok(isFair(result.picture))
    assert.equal(result.flipped.length, 1)
  })

  it('flips the cell the photo was least sure about', () => {
    // Either diagonal cell would fix this; the bottom-right one was the closer call.
    const result = makeFair(picture('#.', '.#'), [
      [90, 90],
      [90, 3],
    ])
    assert.deepEqual(result.flipped, [[1, 1]])
  })

  it('does not touch the caller\u2019s picture', () => {
    const diagonal = picture('#.', '.#')
    makeFair(diagonal)
    assert.deepEqual(diagonal, picture('#.', '.#'))
  })

  it('makes random pictures fair, and reports exactly the cells it changed', () => {
    const random = seededRandom(7)
    for (let trial = 0; trial < 40; trial++) {
      const size = 5 + Math.floor(random() * 6)
      const original = Array.from({ length: size }, () =>
        Array.from({ length: size }, () => random() < 0.5),
      )
      const result = makeFair(original)
      assert.deepEqual(
        new Set(differences(original, result.picture).map(String)),
        new Set(result.flipped.map(String)),
      )
      if (result.fair) assert.ok(isFair(result.picture))
      else assert.equal(result.flipped.length, Math.ceil(size * size * 0.15))
    }
  })

  it('gives up after the flip budget', () => {
    const result = makeFair(picture('#.', '.#'), undefined, 0)
    assert.deepEqual(result, { picture: picture('#.', '.#'), flipped: [], fair: false })
  })
})
