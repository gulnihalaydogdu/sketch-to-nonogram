import { useState, type DragEvent } from 'react'
import type { Picture } from './core/gridSolver.ts'
import type { Rgb } from './core/photo.ts'
import { puzzleFromPhoto, puzzleFromPicture, type Puzzle } from './core/puzzle.ts'
import { loadPhoto, SAMPLE_SIDE, type LoadedPhoto } from './loadPhoto.ts'

const SIZES = [
  { size: 15, label: 'quick' },
  { size: 20, label: 'classic' },
  { size: 25, label: 'detailed' },
  { size: 30, label: 'marathon' },
]

const CAT: Picture = [
  '.#......#.',
  '.##....##.',
  '.########.',
  '.#..##..#.',
  '.########.',
  '..#....#..',
  '..######..',
  '...####...',
  '..........',
  '..........',
].map((row) => [...row].map((ch) => ch === '#'))

const GINGER: Rgb = [214, 132, 52]
const PAPER: Rgb = [255, 253, 247]
const CAT_PUZZLE = puzzleFromPicture(
  CAT,
  CAT.map((row) => row.map((filled) => (filled ? GINGER : PAPER))),
)

export function PhotoStart({ onStart }: { onStart: (puzzle: Puzzle) => void }) {
  const [photo, setPhoto] = useState<LoadedPhoto | null>(null)
  const [size, setSize] = useState(25)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const openFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    try {
      setPhoto(await loadPhoto(file))
    } catch {
      setError(`Couldn't open "${file.name}". Try a JPEG or PNG image.`)
    }
  }

  const start = () => {
    if (!photo) return
    const puzzle = puzzleFromPhoto(photo.pixels, SAMPLE_SIDE, size)
    if (puzzle) onStart(puzzle)
    else setError(`This photo is too busy for a fair ${size}×${size} puzzle. Try a smaller size.`)
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    void openFile(event.dataTransfer.files[0])
  }

  return (
    <section className="sheet start">
      <h2>Turn a photo into a puzzle</h2>
      <p className="how">
        Pick a photo. It becomes a nonogram with exactly one answer, the picture
        is hidden, and you get the numbers. Solve it and the photo comes back
        in colour. Your photo never leaves this browser.
      </p>

      <label
        className={dragging ? 'dropzone dragging' : 'dropzone'}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          type="file"
          accept="image/*"
          onChange={(event) => {
            void openFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        {photo ? (
          <>
            <img src={photo.previewUrl} alt={`Your photo, ${photo.name}`} />
            <span className="dropzone-text">
              Got it. <u>Pick another</u> if you like.
            </span>
          </>
        ) : (
          <span className="dropzone-text">
            Drop a photo here, or <u>choose one</u>
          </span>
        )}
      </label>

      {photo && (
        <div className="start-options">
          <div className="size-choice" role="group" aria-label="Puzzle size">
            {SIZES.map((option) => (
              <button
                key={option.size}
                type="button"
                className="chip size"
                aria-pressed={size === option.size}
                onClick={() => {
                  setSize(option.size)
                  setError(null)
                }}
              >
                {option.size}×{option.size}
                <small>{option.label}</small>
              </button>
            ))}
          </div>
          <button type="button" className="chip action big" onClick={start}>
            Start the puzzle
          </button>
        </div>
      )}

      {error && (
        <p className="note problem" role="alert">
          {error}
        </p>
      )}

      <p className="alt">
        No photo handy?{' '}
        <button type="button" className="link" onClick={() => onStart(CAT_PUZZLE)}>
          Warm up with a 10×10 cat
        </button>
      </p>
    </section>
  )
}
