import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { dragAxis } from './core/drag.ts'
import { crossCompletedLines, isSolved, lineMatches, struckClues, truthAt, type Puzzle } from './core/puzzle.ts'
import { Cell } from './core/types.ts'
import { CrossMark, HeartMark, NoteArrow, Scribble } from './Sketch.tsx'

const CELL_PX: Record<number, number> = { 10: 34, 15: 30, 20: 26, 25: 22, 30: 19 }
const LIVES = 3
const HINTS = 3

type Tool = typeof Cell.Filled | typeof Cell.Empty
type Axis = 'row' | 'col'

/** One press-and-drag. `axis` stays empty until the pointer commits to a direction. */
type Stroke = {
  tool: Tool
  row: number
  col: number
  axis: Axis | null
  x: number
  y: number
}

const cellUnder = (x: number, y: number) => {
  const hit = document.elementFromPoint(x, y)?.closest('.play button.cell')
  if (!(hit instanceof HTMLElement) || hit.dataset.row === undefined || hit.dataset.col === undefined) return null
  return { row: Number(hit.dataset.row), col: Number(hit.dataset.col) }
}

/** Marks every cell from where the drag began up to this one, along its one axis. */
const paintStroke = (current: Stroke, row: number, col: number, play: (r: number, c: number, move: Tool) => boolean) => {
  if (current.axis === 'row') {
    if (row !== current.row) return true
    const step = col >= current.col ? 1 : -1
    for (let c = current.col; c !== col + step; c += step) {
      if (!play(current.row, c, current.tool)) return false
    }
  } else if (current.axis === 'col') {
    if (col !== current.col) return true
    const step = row >= current.row ? 1 : -1
    for (let r = current.row; r !== row + step; r += step) {
      if (!play(r, current.col, current.tool)) return false
    }
  }
  return true
}

const blankMarks = (size: number) =>
  Array.from({ length: size }, () => new Array<Cell>(size).fill(Cell.Unknown))

const key = (r: number, c: number) => `${r},${c}`

const withKey = (cells: ReadonlySet<string>, r: number, c: number) => new Set(cells).add(key(r, c))

function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  return minutes === 0 ? `${seconds} s` : `${minutes} min ${String(seconds % 60).padStart(2, '0')} s`
}

export function PuzzleBoard({ puzzle, onExit }: { puzzle: Puzzle; onExit: () => void }) {
  const size = puzzle.solution.length
  const settle = (grid: Cell[][]) => crossCompletedLines(puzzle.rowClues, puzzle.colClues, grid)
  // Every mark on the board is correct: a wrong move costs a life and the
  // cell then shows what it really is, so players never doubt their marks.
  // Lines whose numbers are already complete start crossed out, including
  // every line whose clue is 0.
  const [marks, setMarks] = useState<Cell[][]>(() => settle(blankMarks(size)))
  const [lives, setLives] = useState(LIVES)
  const [hintsLeft, setHintsLeft] = useState(HINTS)
  const [hintMode, setHintMode] = useState(false)
  const [mistakes, setMistakes] = useState<ReadonlySet<string>>(new Set())
  const [hinted, setHinted] = useState<ReadonlySet<string>>(new Set())
  const [showAnswer, setShowAnswer] = useState(false)
  const [tool, setTool] = useState<Tool>(Cell.Filled)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [lastMarkAt, setLastMarkAt] = useState<number | null>(null)
  const [shaking, setShaking] = useState(false)
  // Where the current drag started, and which way it has committed to move.
  const stroke = useRef<Stroke | null>(null)
  // Updated in the same call as the board, so a drag that finishes a line
  // sees the automatic crosses before React renders them.
  const marksRef = useRef(marks)
  const playRef = useRef<(r: number, c: number, move: Tool) => boolean>(() => true)

  useEffect(() => {
    const lift = () => {
      stroke.current = null
    }
    const follow = (event: globalThis.PointerEvent) => {
      const current = stroke.current
      if (!current) return
      if (event.pointerType === 'mouse' && event.buttons === 0) return
      if (current.axis === null) {
        const axis = dragAxis(event.clientX - current.x, event.clientY - current.y)
        if (axis === null) return
        current.axis = axis
      }
      const hit = cellUnder(event.clientX, event.clientY)
      if (!hit) return
      // A little vertical wobble while moving across still belongs to the row,
      // and the other way around. The pointer's other coordinate is ignored.
      const row = current.axis === 'row' ? current.row : hit.row
      const col = current.axis === 'col' ? current.col : hit.col
      if (!paintStroke(current, row, col, playRef.current)) stroke.current = null
    }
    window.addEventListener('pointerup', lift)
    window.addEventListener('pointercancel', lift)
    window.addEventListener('pointermove', follow)
    return () => {
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', lift)
      window.removeEventListener('pointermove', follow)
    }
  }, [])

  useEffect(() => {
    if (!hintMode) return
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHintMode(false)
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [hintMode])

  const solved = useMemo(() => isSolved(puzzle, marks), [puzzle, marks])
  const outOfLives = lives === 0
  const revealed = solved || showAnswer
  const locked = solved || outOfLives
  // Marking stops once the puzzle is solved, so the last mark is the winning one.
  const solvedIn = solved && startedAt !== null && lastMarkAt !== null ? lastMarkAt - startedAt : null

  const rowStruck = useMemo(
    () => puzzle.rowClues.map((clue, r) => struckClues(clue, marks[r])),
    [puzzle, marks],
  )
  const colStruck = useMemo(
    () => puzzle.colClues.map((clue, c) => struckClues(clue, marks.map((row) => row[c]))),
    [puzzle, marks],
  )
  const fixedRows = useMemo(
    () => puzzle.rowClues.map((clue, r) => lineMatches(clue, marks[r])),
    [puzzle, marks],
  )
  const fixedCols = useMemo(
    () => puzzle.colClues.map((clue, c) => lineMatches(clue, marks.map((row) => row[c]))),
    [puzzle, marks],
  )

  const writeMarks = (next: Cell[][]) => {
    const settled = settle(next)
    marksRef.current = settled
    setMarks(settled)
  }

  const applyMove = (r: number, c: number, value: Cell) => {
    writeMarks(
      marksRef.current.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? value : cell)) : row)),
    )
  }

  const noteMark = () => {
    const now = Date.now()
    setStartedAt((started) => started ?? now)
    setLastMarkAt(now)
  }

  /** Plays one move. Returns false if it was wrong, so a drag can stop there. */
  const play = (r: number, c: number, move: Tool): boolean => {
    if (locked || marksRef.current[r][c] !== Cell.Unknown) return true
    const truth = truthAt(puzzle, r, c)
    applyMove(r, c, truth)
    noteMark()
    if (move === truth) return true
    setLives((left) => Math.max(0, left - 1))
    setMistakes((cells) => withKey(cells, r, c))
    // Drop the class for a frame so a second mistake restarts the shake.
    setShaking(false)
    requestAnimationFrame(() => setShaking(true))
    return false
  }

  useEffect(() => {
    playRef.current = play
  })

  const rowFixed = (r: number) => lineMatches(puzzle.rowClues[r], marksRef.current[r])
  const colFixed = (c: number) =>
    lineMatches(
      puzzle.colClues[c],
      marksRef.current.map((row) => row[c]),
    )

  const revealHint = (r: number, c: number) => {
    if (marksRef.current[r][c] !== Cell.Unknown) return
    applyMove(r, c, truthAt(puzzle, r, c))
    setHinted((cells) => withKey(cells, r, c))
    setHintsLeft((left) => left - 1)
    setHintMode(false)
    noteMark()
  }

  const press = (event: PointerEvent<HTMLButtonElement>, r: number, c: number) => {
    if (locked) return
    if (hintMode) {
      revealHint(r, c)
      return
    }
    // A finished line no longer accepts marks, so a drag cannot start on it either.
    if (rowFixed(r) || colFixed(c)) return
    // Right-click always crosses, so mouse players never need the tool switch.
    const move: Tool = event.button === 2 ? Cell.Empty : tool
    // The drag follows the pointer itself, so the cell must not keep the capture.
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (!play(r, c, move)) return
    stroke.current = { tool: move, row: r, col: c, axis: null, x: event.clientX, y: event.clientY }
  }

  const restart = () => {
    const fresh = settle(blankMarks(size))
    marksRef.current = fresh
    setMarks(fresh)
    setLives(LIVES)
    setHintsLeft(HINTS)
    setHintMode(false)
    setMistakes(new Set())
    setHinted(new Set())
    setShowAnswer(false)
    setStartedAt(null)
    setLastMarkAt(null)
    setShaking(false)
  }

  const filledSoFar = marks.flat().filter((cell) => cell === Cell.Filled).length
  const filledTotal = puzzle.solution.flat().filter(Boolean).length

  let title = `${size}×${size} puzzle`
  if (solved) title = 'There it is!'
  else if (showAnswer) title = 'Here is the picture'
  else if (outOfLives) title = 'Out of lives'

  let note: string
  if (solved) {
    const slips = mistakes.size === 0 ? 'without a single mistake' : `with ${mistakes.size} mistake${mistakes.size === 1 ? '' : 's'}`
    note = `Solved${solvedIn === null ? '' : ` in ${formatDuration(solvedIn)}`}, ${slips}. Every cell is back to its photo colour.`
  } else if (showAnswer) {
    note = 'This is what was hiding in the numbers. Try again to solve it yourself.'
  } else if (outOfLives) {
    note = 'Three wrong moves. Start again with fresh lives, or peek at the picture.'
  } else if (hintMode) {
    note = 'Pick any blank cell and it will show what it is. Press Esc to cancel.'
  } else {
    note = 'A wrong move costs a heart and the cell shows what it really is. A finished line locks, and a drag stays on the row or the column you move along.'
  }

  return (
    <section
      className={`sheet play${revealed ? ' solved' : ''}${shaking ? ' shake' : ''}`}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && (event.animationName === 'shake' || event.animationName === 'mistake-flash')) {
          setShaking(false)
        }
      }}
    >
      <div className="play-header">
        <div className="play-title">
          <h2>{title}</h2>
          <span className={`difficulty ${puzzle.difficulty.label}`}>
            {size}×{size} · {puzzle.difficulty.label}
          </span>
        </div>
        <div className="play-actions">
          {!revealed && (
            <button type="button" className="chip small" onClick={restart} disabled={startedAt === null}>
              Start over
            </button>
          )}
          <button type="button" className="chip small" onClick={onExit}>
            New photo
          </button>
        </div>
      </div>

      {!revealed && (
        <div className="tool-row">
          <div className="lives" role="img" aria-label={`${lives} of ${LIVES} lives left`}>
            {Array.from({ length: LIVES }, (_, i) => (
              <HeartMark key={i} lost={i >= lives} />
            ))}
          </div>
          <div className="tool-switch" role="radiogroup" aria-label="Drawing tool">
            <button
              type="button"
              role="radio"
              aria-checked={tool === Cell.Filled && !hintMode}
              className="chip small"
              disabled={locked}
              onClick={() => {
                setTool(Cell.Filled)
                setHintMode(false)
              }}
            >
              ✎ Fill
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={tool === Cell.Empty && !hintMode}
              className="chip small"
              disabled={locked}
              onClick={() => {
                setTool(Cell.Empty)
                setHintMode(false)
              }}
            >
              × Cross out
            </button>
          </div>
          <button
            type="button"
            className="chip small hint-button"
            aria-pressed={hintMode}
            disabled={locked || hintsLeft === 0}
            onClick={() => setHintMode((on) => !on)}
          >
            Hint · {hintsLeft} left
          </button>
          <span className="hint">
            {filledSoFar} of {filledTotal} cells filled. Drag along a row or a column. Right-click crosses out.
          </span>
        </div>
      )}

      <div
        className={hintMode ? 'board hinting' : 'board'}
        style={{ '--size': size, '--cell': `${CELL_PX[size] ?? 22}px` } as CSSProperties}
        onContextMenu={(event) => event.preventDefault()}
      >
        <span />
        {puzzle.colClues.map((clue, c) => (
          <span key={`col-${c}`} className="col-clue">
            {(clue.length === 0 ? [0] : clue).map((n, i) => (
              <span key={i} className={colStruck[c][i] ? 'clue-num done' : 'clue-num'}>
                {n}
              </span>
            ))}
          </span>
        ))}
        {marks.map((row, r) => [
          <span key={`row-${r}`} className="row-clue">
            {(puzzle.rowClues[r].length === 0 ? [0] : puzzle.rowClues[r]).map((n, i) => (
              <span key={i} className={rowStruck[r][i] ? 'clue-num done' : 'clue-num'}>
                {n}
              </span>
            ))}
          </span>,
          ...row.map((cell, c) => {
            const lines = `${c > 0 && c % 5 === 0 ? ' thick-left' : ''}${r > 0 && r % 5 === 0 ? ' thick-top' : ''}`
            const how = mistakes.has(key(r, c)) ? ' wrong' : hinted.has(key(r, c)) ? ' hinted' : ''
            const fixed = fixedRows[r] || fixedCols[c] ? ' fixed' : ''
            const [red, green, blue] = puzzle.colors[r][c]
            const state = cell === Cell.Filled ? 'filled' : cell === Cell.Empty ? 'crossed out' : 'blank'
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                data-row={r}
                data-col={c}
                className={`cell given${lines}${how}${fixed}`}
                style={
                  {
                    '--photo': `rgb(${red} ${green} ${blue})`,
                    '--delay': `${(r + c) * 22}ms`,
                  } as CSSProperties
                }
                aria-label={`Row ${r + 1}, column ${c + 1}: ${state}${how === ' wrong' ? ', after a mistake' : how === ' hinted' ? ', from a hint' : ''}${fixed ? ', line finished' : ''}`}
                disabled={locked}
                onPointerDown={(event) => press(event, r, c)}
                onClick={(event) => {
                  // Keyboard activation; pointer presses were handled on pointer-down.
                  if (event.detail !== 0 || locked) return
                  if (hintMode) revealHint(r, c)
                  else if (!rowFixed(r) && !colFixed(c)) play(r, c, tool)
                }}
              >
                {cell === Cell.Filled && <Scribble variant={r + c} />}
                {cell === Cell.Empty && <CrossMark />}
              </button>
            )
          }),
        ])}
      </div>

      <p className={outOfLives && !showAnswer ? 'note problem' : 'note'} role="status">
        <NoteArrow />
        {note}
      </p>

      {outOfLives && !solved && (
        <div className="end-actions">
          <button type="button" className="chip action big" onClick={restart}>
            Try again
          </button>
          {!showAnswer && (
            <button type="button" className="chip big" onClick={() => setShowAnswer(true)}>
              Show the picture
            </button>
          )}
        </div>
      )}
      {solved && (
        <button type="button" className="chip action big" onClick={onExit}>
          Make another one
        </button>
      )}
    </section>
  )
}
