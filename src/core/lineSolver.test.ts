import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { clueOfLine } from './clues.ts'
import { solveLine } from './lineSolver.ts'
import { Cell } from './types.ts'

// Lines are written as text: '#' filled, '.' empty, '?' unknown.
const SYMBOLS = '?#.'
const parse = (text: string) => [...text].map((ch) => SYMBOLS.indexOf(ch) as Cell)
const format = (line: readonly Cell[]) => line.map((cell) => SYMBOLS[cell]).join('')

const solve = (clue: number[], text: string) => {
  const result = solveLine(clue, parse(text))
  return result === null ? null : format(result)
}

describe('solveLine', () => {
  it('fills the whole line when the clue leaves no slack', () => {
    assert.equal(solve([5], '?????'), '#####')
    assert.equal(solve([1, 1], '???'), '#.#')
    assert.equal(solve([2, 2], '?????'), '##.##')
  })

  it('empties the whole line for an empty clue', () => {
    assert.equal(solve([], '?????'), '.....')
  })

  it('fills the cells where every position of a block overlaps', () => {
    assert.equal(solve([3], '?????'), '??#??')
    assert.equal(solve([4], '?????'), '?###?')
  })

  it('learns nothing when the block can be anywhere', () => {
    assert.equal(solve([1], '?????'), '?????')
  })

  it('extends a block from a known filled cell at the edge', () => {
    assert.equal(solve([2], '#????'), '##...')
    assert.equal(solve([2], '????#'), '...##')
  })

  it('empties cells no block can reach', () => {
    assert.equal(solve([2], '??#??'), '.?#?.')
  })

  it('uses known empty cells to rule out positions', () => {
    assert.equal(solve([3], '?.????'), '..?##?')
  })

  it('keeps cells that were already known', () => {
    assert.equal(solve([1, 2], '#.??.'), '#.##.')
  })

  it('reports a contradiction as null', () => {
    assert.equal(solve([3], '#???#'), null)
    assert.equal(solve([1], '.....'), null)
    assert.equal(solve([], '??#??'), null)
    assert.equal(solve([3, 3], '??????'), null)
  })
})

/**
 * Slow but obviously correct reference: try every way of filling the line,
 * keep the ones that match the clue and the known cells, and see which
 * cells agree across all of them.
 */
function bruteForce(clue: number[], line: Cell[]): Cell[] | null {
  const n = line.length
  let everFilled = 0
  let everEmpty = 0
  let found = false
  for (let mask = 0; mask < 1 << n; mask++) {
    const candidate = line.map((_, i) => (mask & (1 << i)) !== 0)
    const agrees = line.every(
      (cell, i) => cell === Cell.Unknown || (cell === Cell.Filled) === candidate[i],
    )
    if (!agrees) continue
    const candidateClue = clueOfLine(candidate)
    if (candidateClue.length !== clue.length) continue
    if (candidateClue.some((length, i) => length !== clue[i])) continue
    found = true
    everFilled |= mask
    everEmpty |= ~mask
  }
  if (!found) return null
  return line.map((_, i) => {
    const bit = 1 << i
    if (everFilled & bit && everEmpty & bit) return Cell.Unknown
    return everFilled & bit ? Cell.Filled : Cell.Empty
  })
}

/** Small seeded generator, so a failing case can be reproduced exactly. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('solveLine against brute force', () => {
  it('agrees on lines taken from real pictures with some cells revealed', () => {
    const random = seededRandom(1)
    for (let trial = 0; trial < 3000; trial++) {
      const n = 1 + Math.floor(random() * 12)
      const density = random()
      const revealChance = random()
      const picture = Array.from({ length: n }, () => random() < density)
      const clue = clueOfLine(picture)
      const line = picture.map((filled) =>
        random() < revealChance ? (filled ? Cell.Filled : Cell.Empty) : Cell.Unknown,
      )
      assert.deepEqual(
        solveLine(clue, line),
        bruteForce(clue, line),
        `clue [${clue}] on ${format(line)}`,
      )
    }
  })

  it('agrees on arbitrary inputs, including impossible ones', () => {
    const random = seededRandom(2)
    let contradictions = 0
    for (let trial = 0; trial < 3000; trial++) {
      const n = 1 + Math.floor(random() * 10)
      const clue = Array.from({ length: Math.floor(random() * 4) }, () =>
        1 + Math.floor(random() * 4),
      )
      const line = Array.from({ length: n }, () => {
        const roll = random()
        return roll < 0.7 ? Cell.Unknown : roll < 0.85 ? Cell.Filled : Cell.Empty
      })
      const expected = bruteForce(clue, line)
      if (expected === null) contradictions++
      assert.deepEqual(
        solveLine(clue, line),
        expected,
        `clue [${clue}] on ${format(line)}`,
      )
    }
    // Guards against the generator quietly producing only one kind of case.
    assert.ok(contradictions > 300 && contradictions < 2700, `${contradictions} contradictions`)
  })
})
