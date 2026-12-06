import { useState, type CSSProperties } from 'react'
import { solveLine } from './core/lineSolver.ts'
import { Cell } from './core/types.ts'
import { CrossMark, NoteArrow, Scribble } from './Sketch.tsx'

const MIN_LENGTH = 5
const MAX_LENGTH = 20

/** Parses "3 2" or "3,2" into block lengths; null if anything is not a positive integer. */
function parseClue(text: string): number[] | null {
  const clue = text.split(/[\s,]+/).filter(Boolean).map(Number)
  return clue.every((length) => Number.isInteger(length) && length > 0) ? clue : null
}

const NEXT_STATE: Record<Cell, Cell> = {
  [Cell.Unknown]: Cell.Filled,
  [Cell.Filled]: Cell.Empty,
  [Cell.Empty]: Cell.Unknown,
}

const STATE_NAME: Record<Cell, string> = {
  [Cell.Unknown]: 'unknown',
  [Cell.Filled]: 'filled',
  [Cell.Empty]: 'empty',
}

// Starting points that each show one idea, so nobody has to guess what to type.
const EXAMPLES = [
  { name: 'Overlap', clue: '4 3', length: 10 },
  { name: 'Perfect fit', clue: '3 1 4', length: 10 },
  { name: 'Too loose', clue: '2 2', length: 10 },
  { name: 'Impossible', clue: '6 6', length: 10 },
]

const blankLine = (length: number) => new Array<Cell>(length).fill(Cell.Unknown)

export function LinePlayground() {
  const [clueText, setClueText] = useState(EXAMPLES[0].clue)
  // Cells the user has pinned by hand; the solver works out the rest.
  const [given, setGiven] = useState<Cell[]>(() => blankLine(EXAMPLES[0].length))

  const clue = parseClue(clueText)
  const solved = clue === null ? null : solveLine(clue, given)
  const hasMarks = given.some((cell) => cell !== Cell.Unknown)
  const certainCount =
    solved === null
      ? 0
      : solved.filter((cell, i) => cell !== Cell.Unknown && given[i] === Cell.Unknown).length
  const complete = solved !== null && solved.every((cell) => cell !== Cell.Unknown)

  const setLength = (length: number) =>
    setGiven((cells) => Array.from({ length }, (_, i) => cells[i] ?? Cell.Unknown))

  const cycleCell = (index: number) =>
    setGiven((cells) => cells.map((cell, i) => (i === index ? NEXT_STATE[cell] : cell)))

  let note: string
  if (clue === null) note = 'A clue is a list of block lengths, like "4 3".'
  else if (solved === null) note = "These blocks can't fit this line. Something has to give."
  else if (complete) note = 'Solved! Every cell on this line is certain.'
  else if (certainCount === 0) note = 'Too much wiggle room. Pin a cell and see what follows.'
  else if (certainCount === 1) note = '1 cell is certain. However the blocks slide, it stays put.'
  else note = `${certainCount} cells are certain. However the blocks slide, they stay put.`

  const problem = clue === null || solved === null

  return (
      <section className="sheet">
        <h2>Inside the solver: one line at a time</h2>
        <p className="how">
          The check above is built from this one move. Take a single row,
          its clue and whatever is already known, and pencil in every cell that
          has to be true. Write a clue, click cells to pin them, and watch.
        </p>

        <div className="examples">
          <span>Try one:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example.name}
              type="button"
              className="chip"
              aria-pressed={example.clue === clueText.trim() && example.length === given.length}
              onClick={() => {
                setClueText(example.clue)
                setGiven(blankLine(example.length))
              }}
            >
              {example.name}
            </button>
          ))}
        </div>

        <div className="puzzle-row">
          <label className="clue-field">
            <span>clue</span>
            <input
              type="text"
              value={clueText}
              onChange={(event) => setClueText(event.target.value)}
              aria-invalid={clue === null}
            />
          </label>

          <div className="strip" style={{ '--cells': given.length } as CSSProperties}>
            {given.map((givenCell, i) => {
              const shown = solved?.[i] ?? givenCell
              const origin = givenCell === Cell.Unknown ? 'deduced' : 'given'
              return (
                <button
                  key={i}
                  type="button"
                  className={`cell ${STATE_NAME[shown]} ${origin}`}
                  onClick={() => cycleCell(i)}
                  aria-label={`Cell ${i + 1}: ${STATE_NAME[shown]}${shown === Cell.Unknown ? '' : `, ${origin}`}`}
                >
                  {shown === Cell.Filled && <Scribble variant={i} delay={i * 30} />}
                  {shown === Cell.Empty && <CrossMark />}
                </button>
              )
            })}
          </div>
        </div>

        <p className={problem ? 'note problem' : 'note'} role="status">
          <NoteArrow />
          {note}
        </p>

        <div className="tools">
          <label className="length-field">
            <span>
              line length <strong>{given.length}</strong>
            </span>
            <input
              type="range"
              min={MIN_LENGTH}
              max={MAX_LENGTH}
              value={given.length}
              onChange={(event) => setLength(Number(event.target.value))}
            />
          </label>
          <button
            type="button"
            className="chip"
            disabled={!hasMarks}
            onClick={() => setGiven((cells) => blankLine(cells.length))}
          >
            Erase my marks
          </button>
        </div>

        <ul className="legend">
          <li>
            <span className="cell filled given"><Scribble variant={0} /></span> your marks
          </li>
          <li>
            <span className="cell filled deduced"><Scribble variant={2} /></span> solver's pencil
          </li>
          <li>
            <span className="cell empty deduced"><CrossMark /></span> can't be filled
          </li>
          <li>
            <span className="cell unknown deduced" /> not sure yet
          </li>
        </ul>
        <p className="hint">Click a cell to fill it, again to cross it out, once more to clear it.</p>
      </section>
  )
}
