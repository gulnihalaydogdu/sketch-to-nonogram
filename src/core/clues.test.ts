import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { clueOfLine, cluesOfGrid } from './clues.ts'

const cells = (text: string) => [...text].map((ch) => ch === '#')

describe('clueOfLine', () => {
  it('gives an empty clue for an empty line', () => {
    assert.deepEqual(clueOfLine(cells('.....')), [])
  })

  it('measures each run of filled cells', () => {
    assert.deepEqual(clueOfLine(cells('##.#..###')), [2, 1, 3])
  })

  it('counts runs that touch either edge', () => {
    assert.deepEqual(clueOfLine(cells('#...#')), [1, 1])
    assert.deepEqual(clueOfLine(cells('#####')), [5])
  })
})

describe('cluesOfGrid', () => {
  it('reads rows left to right and columns top to bottom', () => {
    const grid = ['.#.', '###', '#.#'].map(cells)
    assert.deepEqual(cluesOfGrid(grid), {
      rows: [[1], [3], [1, 1]],
      cols: [[2], [2], [2]],
    })
  })
})
