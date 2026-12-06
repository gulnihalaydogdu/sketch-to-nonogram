# Sketch to Nonogram

Turns a photo into a nonogram puzzle that is guaranteed to have exactly one
solution, reachable without guessing. Solve it and the photo comes back in
colour. Everything runs in the browser; the photo is never uploaded.

**[Play it here](https://gulnihalaydogdu.github.io/sketch-to-nonogram/)**. No
photo handy? Press "Warm up with a 10×10 cat".

<p>
  <img src="docs/playing.png" width="49%" alt="A puzzle in progress: finished clues are struck through, a red cell marks a wrong move and a blue cell a hint">
  <img src="docs/solved.png" width="49%" alt="The same puzzle solved, every cell turned back into its photo colour">
</p>

## Why this is harder than it looks

Shrinking a photo to black and white cells is the easy part. The catch is
that most pictures make bad puzzles: in a sample of random 10 × 10 pictures
with 30% of cells filled, **96% had clues that fit more than one picture**,
so a player could finish "correctly" and still not get the photo. Others
have one answer but can only be finished by guessing.

So every photo goes through a solver before it is shown. If logic alone
cannot finish it, the app changes the few cells the photo was least sure
about until it can, usually none or a handful out of hundreds. Every puzzle
you get has exactly one answer, and you can always reason your way to it.

## How to play

1. Drop in a photo and pick a size: 15, 20, 25 or 30 cells square.
2. The picture is hidden and only the clues are shown. Each number is a run
   of filled cells in that row or column, in order.
3. Fill cells with the pencil, cross out the ones you know are empty
   (right-click, or the "Cross out" tool on touch screens). Drag left or right
   to mark that row, or up or down to mark that column; the drag never leaves
   the line it starts along. Satisfied clues are struck through. When every
   number of a row or column is already on the board, the remaining cells of
   that line are crossed out and the line locks, so it cannot be marked again.
   A line whose clue is 0 starts that way.
4. You have 3 lives. A wrong move costs one, and the cell turns red and shows
   what it really is, so every mark on the board is always right. Lose all
   three and you can try again or see the picture.
5. You also have 3 hints: press Hint, then any blank cell, and it shows
   whether it is filled or empty.
6. When every line matches, each cell washes into its colour from the photo.

Each puzzle is labelled easy, medium or hard by how many back-and-forth
rounds of row and column reasoning it needs, relative to its size.

## How it works

- **Line solver** (`src/core/lineSolver.ts`): given one row or column's clue
  and the cells already known, finds every cell that must be filled or must be
  empty. Uses dynamic programming over block positions instead of listing all
  arrangements, so it runs in O(blocks x cells).
- **Grid solver** (`src/core/gridSolver.ts`): repeats the line solver over
  rows and columns until nothing changes, then branches on a cell if needed.
  Reports whether the clues have no solution, exactly one, or several, and
  whether a person could solve it without guessing. Checked against all
  65,536 pictures of size 4 x 4.
- **Photo to picture** (`src/core/photo.ts`, `src/loadPhoto.ts`): crops the
  photo to its centre square and averages it into cells. Then, with no
  settings for the player to tune: an unsharp mask so small features such as
  eyes and glasses survive, an automatic dark/light cut-off (Otsu's method),
  and removal of lone specks.
- **Fairness fixer** (`src/core/fair.ts`): if reasoning alone cannot finish
  the puzzle, flips the cells the photo was least sure about, one at a time,
  keeping whichever flip unlocks the most cells. A puzzle that reasoning can
  finish has exactly one solution, so this removes ambiguity too.
- **Puzzle and play** (`src/core/puzzle.ts`, `src/PuzzleBoard.tsx`): builds
  the puzzle, keeps the photo colours for the reveal, and checks each move
  against the solution.
- **Difficulty** (`src/core/difficulty.ts`): counts full sweeps over all rows
  and then all columns until the puzzle is solved. Bigger grids need more
  sweeps just for being bigger (median 3 at 10 x 10, 11 at 30 x 30), so the
  label uses sweeps divided by the side length.

On real photos the fixer rarely has much to do: a night-time selfie at
25 x 25 came out fair with no changes, and at 30 x 30 with 2. Very sparse,
noisy pictures at 15 x 15 and up are the weak spot: the fixer gives up after
changing 15% of the cells, and the app asks for a smaller size.

The "Behind the scenes" part of the page lets you draw a picture and watch
the fairness check, and try the line solver on a single row.

Planned next: saving progress, sharing a puzzle by link.

## Running it

Built with React 19, TypeScript and Vite, with no runtime dependencies beyond
React and a handwriting font. Needs Node.js 23.6 or newer (tests run
TypeScript files directly with Node's built-in test runner).

```sh
npm install
npm run dev     # open the app
npm test        # solver tests, including a brute-force cross-check
npm run build   # type-check and build for production
npm run deploy  # test, build and publish to GitHub Pages
```
