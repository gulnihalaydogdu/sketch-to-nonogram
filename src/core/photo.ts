import type { Picture } from './gridSolver.ts'

export type Rgb = [number, number, number]

/** A photo reduced to a square grid: brightness and average colour of each cell. */
export type CellSamples = {
  /** 0 is black, 255 is white. */
  luminance: number[][]
  rgb: Rgb[][]
}

/**
 * Averages a square RGBA image (`side` x `side` pixels, as from a canvas)
 * into `size` x `size` cells. Cell edges are spread evenly, so `side` does
 * not have to be a multiple of `size`.
 */
export function sampleCells(pixels: Uint8ClampedArray, side: number, size: number): CellSamples {
  const luminance: number[][] = []
  const rgb: Rgb[][] = []
  for (let r = 0; r < size; r++) {
    const y0 = Math.floor((r * side) / size)
    const y1 = Math.floor(((r + 1) * side) / size)
    luminance.push([])
    rgb.push([])
    for (let c = 0; c < size; c++) {
      const x0 = Math.floor((c * side) / size)
      const x1 = Math.floor(((c + 1) * side) / size)
      let red = 0
      let green = 0
      let blue = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * side + x) * 4
          red += pixels[i]
          green += pixels[i + 1]
          blue += pixels[i + 2]
        }
      }
      const count = Math.max(1, (y1 - y0) * (x1 - x0))
      const average: Rgb = [red / count, green / count, blue / count]
      rgb[r].push(average)
      luminance[r].push(0.299 * average[0] + 0.587 * average[1] + 0.114 * average[2])
    }
  }
  return { luminance, rgb }
}

/**
 * Picks the brightness cut-off that best splits the cells into a dark group
 * and a light group (Otsu's method: maximise the variance between groups).
 */
export function autoThreshold(luminance: readonly (readonly number[])[]): number {
  const values = luminance.flat()
  const histogram = new Array<number>(256).fill(0)
  for (const value of values) histogram[Math.min(255, Math.round(value))]++

  const total = values.length
  const sumAll = histogram.reduce((sum, count, level) => sum + count * level, 0)
  let darkCount = 0
  let darkSum = 0
  let best = 128
  let bestSpread = -1
  for (let level = 0; level < 256; level++) {
    darkCount += histogram[level]
    darkSum += histogram[level] * level
    const lightCount = total - darkCount
    if (darkCount === 0 || lightCount === 0) continue
    const darkMean = darkSum / darkCount
    const lightMean = (sumAll - darkSum) / lightCount
    const spread = darkCount * lightCount * (darkMean - lightMean) ** 2
    if (spread > bestSpread) {
      bestSpread = spread
      // Cut halfway to the next level, so `level` itself counts as dark.
      best = level + 0.5
    }
  }
  return best
}

/** Cells darker than the cut-off are filled. */
export function toPicture(luminance: readonly (readonly number[])[], threshold: number): Picture {
  return luminance.map((row) => row.map((value) => value < threshold))
}

/**
 * Unsharp mask: pushes each cell away from the average of its neighbourhood.
 * Small features such as eyes or glasses frames survive the cut-off this way
 * instead of merging into the large areas around them.
 */
export function sharpen(
  luminance: readonly (readonly number[])[],
  amount = 2,
  radius = 2,
): number[][] {
  const height = luminance.length
  return luminance.map((row, r) =>
    row.map((value, c) => {
      let sum = 0
      let count = 0
      for (let y = Math.max(0, r - radius); y <= Math.min(height - 1, r + radius); y++) {
        for (let x = Math.max(0, c - radius); x <= Math.min(row.length - 1, c + radius); x++) {
          sum += luminance[y][x]
          count++
        }
      }
      const sharpened = value + amount * (value - sum / count)
      return Math.max(0, Math.min(255, sharpened))
    }),
  )
}

/** Flips cells that differ from all of their up/down/left/right neighbours: specks of noise. */
export function despeckle(picture: Picture): Picture {
  return picture.map((row, r) =>
    row.map((filled, c) => {
      const neighbours = [picture[r - 1]?.[c], picture[r + 1]?.[c], row[c - 1], row[c + 1]].filter(
        (n) => n !== undefined,
      )
      return neighbours.every((n) => n !== filled) ? !filled : filled
    }),
  )
}

/**
 * Turns photo brightness into a black-and-white picture without any settings:
 * sharpen, cut at the automatic threshold, then clear specks. Also returns
 * how sure each cell was, for the fairness fixer.
 */
export function binarize(luminance: readonly (readonly number[])[]): {
  picture: Picture
  confidence: number[][]
} {
  const sharpened = sharpen(luminance)
  const threshold = autoThreshold(sharpened)
  return {
    picture: despeckle(toPicture(sharpened, threshold)),
    confidence: confidenceOf(sharpened, threshold),
  }
}

/** How sure the cut-off is about each cell: its distance from the threshold. */
export function confidenceOf(
  luminance: readonly (readonly number[])[],
  threshold: number,
): number[][] {
  return luminance.map((row) => row.map((value) => Math.abs(value - threshold)))
}
