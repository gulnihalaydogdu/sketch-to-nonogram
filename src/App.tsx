import { useState } from 'react'
import { cluesOfGrid } from './core/clues.ts'
import type { Puzzle } from './core/puzzle.ts'
import { GridPlayground } from './GridPlayground.tsx'
import { LinePlayground } from './LinePlayground.tsx'
import { PhotoStart } from './PhotoStart.tsx'
import { PuzzleBoard } from './PuzzleBoard.tsx'
import { Scribble, SketchFilter } from './Sketch.tsx'
import './App.css'

const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'].map((row) =>
  [...row].map((ch) => ch === '#'),
)
const HEART_CLUES = cluesOfGrid(HEART)

/** A tiny solved puzzle in the header, so the idea is clear before reading anything. */
function HeartPuzzle() {
  return (
    <figure className="heart">
      <div
        className="heart-grid"
        role="img"
        aria-label="A solved 5 by 5 nonogram that shows a heart"
      >
        <span />
        {HEART_CLUES.cols.map((clue, col) => (
          <span key={col} className="heart-clue column">
            {clue.join(' ')}
          </span>
        ))}
        {HEART.map((row, r) => [
          <span key={`clue-${r}`} className="heart-clue">
            {HEART_CLUES.rows[r].join(' ')}
          </span>,
          ...row.map((filled, c) => (
            <span key={`${r}-${c}`} className="heart-cell">
              {filled && <Scribble variant={r + c} delay={400 + (r * 5 + c) * 35} />}
            </span>
          )),
        ])}
      </div>
      <figcaption>a nonogram: the numbers describe each line</figcaption>
    </figure>
  )
}

function App() {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)

  return (
    <main>
      <SketchFilter />

      <header>
        <div>
          <h1>
            Sketch to <span className="marked">Nonogram</span>
          </h1>
          <p className="tagline">
            Every photo hides a puzzle. Solve it square by square, and watch
            the picture come back in colour.
          </p>
        </div>
        <HeartPuzzle />
      </header>

      {puzzle ? (
        <PuzzleBoard puzzle={puzzle} onExit={() => setPuzzle(null)} />
      ) : (
        <PhotoStart onStart={setPuzzle} />
      )}

      <h2 className="section-title">Behind the scenes</h2>
      <GridPlayground />
      <LinePlayground />
    </main>
  )
}

export default App
