import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { cluesOfGrid } from './core/clues.ts'
import { makeFair } from './core/fair.ts'
import { solveGrid, type Picture } from './core/gridSolver.ts'
import { CircleMark, NoteArrow, Scribble } from './Sketch.tsx'

const SIZE = 10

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

const blankPicture = (): Picture =>
  Array.from({ length: SIZE }, () => new Array<boolean>(SIZE).fill(false))

const randomPicture = (): Picture =>
  Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => Math.random() < 0.45))

const key = (r: number, c: number) => `${r},${c}`

export function GridPlayground() {
  const [picture, setPicture] = useState<Picture>(CAT)
  // Cells "Make it fair" changed, so they can be pointed out.
  const [adjusted, setAdjusted] = useState<ReadonlySet<string>>(new Set())
  const [fixFailed, setFixFailed] = useState(false)
  // While the pointer is held down, every cell it passes over gets this value.
  const brush = useRef<boolean | null>(null)

  useEffect(() => {
    const lift = () => {
      brush.current = null
    }
    window.addEventListener('pointerup', lift)
    window.addEventListener('pointercancel', lift)
    return () => {
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', lift)
    }
  }, [])

  const clues = useMemo(() => cluesOfGrid(picture), [picture])
  const verdict = useMemo(() => solveGrid(clues.rows, clues.cols), [clues])

  // When the clues are ambiguous, show how a different picture also fits them.
  const flippable = useMemo(() => {
    if (verdict.kind !== 'multiple') return null
    const sameAsDrawing = (s: Picture) => s.every((row, r) => row.every((v, c) => v === picture[r][c]))
    const other = verdict.solutions.find((s) => !sameAsDrawing(s)) ?? verdict.solutions[1]
    return other.map((row, r) => row.map((v, c) => v !== picture[r][c]))
  }, [verdict, picture])

  const startFrom = (next: Picture) => {
    setPicture(next)
    setAdjusted(new Set())
    setFixFailed(false)
  }

  const paint = (r: number, c: number, value: boolean) => {
    setPicture((p) =>
      p[r][c] === value
        ? p
        : p.map((row, i) => (i === r ? row.map((v, j) => (j === c ? value : v)) : row)),
    )
    setFixFailed(false)
    setAdjusted((cells) => {
      if (!cells.has(key(r, c))) return cells
      const next = new Set(cells)
      next.delete(key(r, c))
      return next
    })
  }

  const fix = () => {
    const result = makeFair(picture)
    if (!result.fair) {
      setFixFailed(true)
      return
    }
    setPicture(result.picture)
    setAdjusted((cells) => {
      const next = new Set(cells)
      for (const [r, c] of result.flipped) {
        // A cell flipped back to how it started is no longer a change.
        if (next.has(key(r, c))) next.delete(key(r, c))
        else next.add(key(r, c))
      }
      return next
    })
  }

  const filledCount = picture.flat().filter(Boolean).length
  const fair = verdict.kind === 'unique' && !verdict.needsGuessing

  let note: string
  let tone = ''
  if (filledCount === 0) {
    note = 'Blank page. Click or drag across the cells to draw.'
  } else if (fixFailed) {
    note = "Couldn't make this one fair without changing too much."
    tone = 'problem'
  } else if (verdict.kind === 'multiple') {
    note = 'Ambiguous! Another picture fits the same numbers. The circled cells could flip.'
    tone = 'problem'
  } else if (!fair) {
    note = 'Only this picture fits, but a player would get stuck and have to guess.'
    tone = 'warn'
  } else if (adjusted.size > 0) {
    const cells = adjusted.size === 1 ? '1 cell was' : `${adjusted.size} cells were`
    note = `Fair now. ${cells} adjusted to get here, circled in blue.`
  } else {
    note = 'A fair puzzle. The numbers lead to this picture and nothing else, no guessing needed.'
  }

  return (
    <section className="sheet">
      <h2>Why photos need checking</h2>
      <p className="how">
        Draw on the grid and the numbers update as you go. Often more than one
        picture fits the same numbers, and a player could finish with the
        wrong one. Every photo puzzle goes through this check, and through
        "Make it fair" when it fails.
      </p>

      <div className="examples">
        <span>Start from:</span>
        <button type="button" className="chip" onClick={() => startFrom(CAT)}>
          The cat
        </button>
        <button type="button" className="chip" onClick={() => startFrom(randomPicture())}>
          Random scribble
        </button>
        <button
          type="button"
          className="chip"
          disabled={filledCount === 0}
          onClick={() => startFrom(blankPicture())}
        >
          Blank page
        </button>
      </div>

      <div className="board" style={{ '--size': SIZE, '--cell': '34px' } as CSSProperties}>
        <span />
        {clues.cols.map((clue, c) => (
          <span key={`col-${c}`} className="col-clue">
            {(clue.length === 0 ? [0] : clue).map((n, i) => (
              <span key={i}>{n}</span>
            ))}
          </span>
        ))}
        {picture.map((row, r) => [
          <span key={`row-${r}`} className="row-clue">
            {clues.rows[r].length === 0 ? '0' : clues.rows[r].join(' ')}
          </span>,
          ...row.map((filled, c) => {
            const lines = `${c > 0 && c % 5 === 0 ? ' thick-left' : ''}${r > 0 && r % 5 === 0 ? ' thick-top' : ''}`
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                className={`cell given${lines}`}
                aria-pressed={filled}
                aria-label={`Row ${r + 1}, column ${c + 1}`}
                onPointerDown={(event) => {
                  // Let pointer-enter fire on other cells during a touch drag.
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId)
                  }
                  brush.current = !filled
                  paint(r, c, !filled)
                }}
                onPointerEnter={() => {
                  if (brush.current !== null) paint(r, c, brush.current)
                }}
                onClick={(event) => {
                  // Keyboard activation; pointer presses were handled on pointer-down.
                  if (event.detail === 0) paint(r, c, !filled)
                }}
              >
                {filled && <Scribble variant={r + c} />}
                {flippable?.[r][c] && <CircleMark />}
                {adjusted.has(key(r, c)) && <CircleMark tone="adjusted" />}
              </button>
            )
          }),
        ])}
      </div>

      <div className="verdict">
        <p className={`note ${tone}`} role="status">
          <NoteArrow />
          {note}
        </p>
        {filledCount > 0 && !fair && !fixFailed && (
          <button type="button" className="chip action" onClick={fix}>
            Make it fair
          </button>
        )}
      </div>
    </section>
  )
}
