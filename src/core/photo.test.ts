import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  autoThreshold,
  binarize,
  confidenceOf,
  despeckle,
  sampleCells,
  sharpen,
  toPicture,
} from './photo.ts'

/** Builds a square RGBA image where `shade(x, y)` gives the grey level of each pixel. */
function greyImage(side: number, shade: (x: number, y: number) => number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(side * side * 4)
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4
      pixels.set([shade(x, y), shade(x, y), shade(x, y), 255], i)
    }
  }
  return pixels
}

describe('sampleCells', () => {
  it('averages the pixels inside each cell', () => {
    // Left half black, right half white, sampled into 2 x 2 cells.
    const pixels = greyImage(8, (x) => (x < 4 ? 0 : 255))
    const { luminance, rgb } = sampleCells(pixels, 8, 2)
    assert.deepEqual(luminance.map((row) => row.map(Math.round)), [
      [0, 255],
      [0, 255],
    ])
    assert.deepEqual(rgb[0][1], [255, 255, 255])
  })

  it('handles sizes that do not divide the image evenly', () => {
    const pixels = greyImage(10, () => 100)
    const { luminance } = sampleCells(pixels, 10, 3)
    assert.equal(luminance.length, 3)
    for (const row of luminance) for (const value of row) assert.ok(Math.abs(value - 100) < 1e-9)
  })

  it('weights green most, as the eye does', () => {
    const pixels = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0, 0, 0, 255])
    const { luminance } = sampleCells(pixels, 2, 2)
    const [[red, green], [blue]] = luminance
    assert.ok(green > red && red > blue)
  })
})

describe('autoThreshold', () => {
  it('cuts between two clear groups of brightness', () => {
    const threshold = autoThreshold([[20, 30, 25, 220], [210, 230, 35, 215]])
    assert.ok(threshold > 35 && threshold < 210, `got ${threshold}`)
  })
})

describe('toPicture', () => {
  it('fills the cells darker than the cut-off', () => {
    assert.deepEqual(toPicture([[10, 200], [90, 110]], 100), [[true, false], [true, false]])
  })
})

describe('sharpen', () => {
  it('leaves flat areas alone', () => {
    assert.deepEqual(sharpen([[80, 80, 80], [80, 80, 80]]), [[80, 80, 80], [80, 80, 80]])
  })

  it('makes a slightly darker spot stand out from its surroundings', () => {
    const luminance = Array.from({ length: 5 }, () => new Array<number>(5).fill(150))
    luminance[2][2] = 130
    const sharpened = sharpen(luminance)
    assert.ok(sharpened[2][2] < 130 - 20, `got ${sharpened[2][2]}`)
    assert.ok(sharpened[0][0] >= 150)
  })

  it('stays within 0 to 255', () => {
    for (const value of sharpen([[0, 255], [255, 0]]).flat()) assert.ok(value >= 0 && value <= 255)
  })
})

describe('despeckle', () => {
  const picture = (...rows: string[]) => rows.map((row) => [...row].map((ch) => ch === '#'))

  it('removes lone cells and fills lone holes', () => {
    assert.deepEqual(despeckle(picture('.....', '..#..', '.....')), picture('.....', '.....', '.....'))
    assert.deepEqual(despeckle(picture('###', '#.#', '###')), picture('###', '###', '###'))
  })

  it('keeps lines and blocks', () => {
    const shape = picture('.....', '.###.', '.....', '##...')
    assert.deepEqual(despeckle(shape), shape)
  })
})

describe('binarize', () => {
  it('turns a dark shape on a light background into filled cells', () => {
    const luminance = Array.from({ length: 6 }, (_, r) =>
      Array.from({ length: 6 }, (_, c) => (r >= 2 && r <= 3 && c >= 1 && c <= 4 ? 40 : 220)),
    )
    const { picture, confidence } = binarize(luminance)
    assert.deepEqual(
      picture.map((row) => row.map((f) => (f ? '#' : '.')).join('')),
      ['......', '......', '.####.', '.####.', '......', '......'],
    )
    assert.equal(confidence.length, 6)
  })
})

describe('confidenceOf', () => {
  it('is lowest for cells closest to the cut-off', () => {
    assert.deepEqual(confidenceOf([[95, 0, 140]], 100), [[5, 100, 40]])
  })
})
