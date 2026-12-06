/**
 * Hidden SVG filter that nudges pixels by a noise pattern, so straight
 * borders look drawn by hand. CSS refers to it as `filter: url(#sketchy)`.
 */
export function SketchFilter() {
  return (
    <svg className="sketch-defs" width="0" height="0" aria-hidden="true">
      <filter id="sketchy">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.035"
          numOctaves="2"
          seed="4"
          result="noise"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="noise"
          scale="3.5"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  )
}

// Pencil shading strokes for a filled cell, drawn in a 32 x 32 box. A few
// different ones are rotated through so neighbouring cells do not look stamped.
const SCRIBBLES = [
  'M4 10 L10 4 L5 18 L18 5 L6 26 L26 6 L13 28 L28 13 L21 28 L28 22',
  'M5 6 L27 8 L5 12 L27 15 L6 19 L27 22 L6 26 L26 27',
  'M28 10 L22 4 L27 18 L14 5 L26 26 L6 6 L19 28 L4 13 L11 28 L4 22',
  'M6 5 L8 27 L12 5 L15 27 L19 6 L22 27 L26 6 L27 26',
]

/** Shading for a filled cell. It draws itself in when it first appears. */
export function Scribble({ variant = 0, delay = 0 }: { variant?: number; delay?: number }) {
  return (
    <svg className="scribble" viewBox="0 0 32 32" aria-hidden="true">
      <path
        d={SCRIBBLES[variant % SCRIBBLES.length]}
        // Grown slightly about the centre so the shading reaches the cell edges.
        transform="matrix(1.16 0 0 1.16 -2.56 -2.56)"
        pathLength={1}
        style={{ animationDelay: `${delay}ms` }}
      />
    </svg>
  )
}

/** The small cross that marks a cell as certainly empty. */
export function CrossMark() {
  return (
    <svg className="cross" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M10 10 Q17 15 22 23" pathLength={1} />
      <path d="M22 9 Q16 17 10 22" pathLength={1} style={{ animationDelay: '120ms' }} />
    </svg>
  )
}

/** A rough pencil circle around a cell: red for cells that could flip, blue for cells that were changed. */
export function CircleMark({ tone = 'problem' }: { tone?: 'problem' | 'adjusted' }) {
  return (
    <svg className={`circle ${tone}`} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 3 C26 3 30 10 29 17 C28 25 21 29 14 29 C7 28 3 22 3 15 C4 8 10 4 18 5" pathLength={1} />
    </svg>
  )
}

/** A hand-drawn heart for the lives counter; a lost life is drawn hollow and struck out. */
export function HeartMark({ lost }: { lost: boolean }) {
  return (
    <svg className={lost ? 'heart-mark lost' : 'heart-mark'} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 27 C10 22 4 17 4 11 C4 7 7 5 10 5 C13 5 15 7 16 10 C17 7 19 5 22 5 C26 5 28 8 28 11 C28 17 22 22 16 27 Z" />
      {lost && <path className="strike" d="M6 26 L26 6" pathLength={1} />}
    </svg>
  )
}

/** A loose hand-drawn arrow that points from a note up to the thing it is about. */
export function NoteArrow() {
  return (
    <svg className="note-arrow" viewBox="0 0 40 40" aria-hidden="true">
      <path d="M34 34 Q10 34 9 9" />
      <path d="M3 17 L9 8 L17 15" />
    </svg>
  )
}
