/** Side of the square the photo is cropped and scaled to before it is split into cells. */
export const SAMPLE_SIDE = 240

export type LoadedPhoto = {
  name: string
  /** SAMPLE_SIDE x SAMPLE_SIDE RGBA pixels of the centre square of the photo. */
  pixels: Uint8ClampedArray
  /** Small JPEG of the same square, for showing next to the grid. */
  previewUrl: string
}

/** Decodes an image file in the browser and crops it to its centre square. */
export async function loadPhoto(file: File): Promise<LoadedPhoto> {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = SAMPLE_SIDE
    canvas.height = SAMPLE_SIDE
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context === null) throw new Error('Canvas is not available')

    // Transparent areas count as white paper.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, SAMPLE_SIDE, SAMPLE_SIDE)
    const crop = Math.min(bitmap.width, bitmap.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      bitmap,
      (bitmap.width - crop) / 2,
      (bitmap.height - crop) / 2,
      crop,
      crop,
      0,
      0,
      SAMPLE_SIDE,
      SAMPLE_SIDE,
    )
    return {
      name: file.name,
      pixels: context.getImageData(0, 0, SAMPLE_SIDE, SAMPLE_SIDE).data,
      previewUrl: canvas.toDataURL('image/jpeg', 0.85),
    }
  } finally {
    bitmap.close()
  }
}
