# Grid

## Cells and cubes

- The grid is a sparse lattice of square cells at integer (x, y); x grows right, y grows down. One project has one grid.
- A cube occupies a `w × h` rectangle. Cubes never overlap.
- A cube has a stable `id`, a `type`, a position and size, an `on` flag, `knobs` (values), `params` (settings) and `inputs` (per-input gain and enabled flag).
- Cube state belongs to the `id`, never to the position.

## Ports

- Every row `i` of a cube has an input `Wi` on the left and an output `Ei` on the right. Every column `j` has an input `Nj` on top and an output `Sj` at the bottom.
- A cube type declares the signal type of each port it uses. An undeclared output passes the opposite input through unattenuated (`Ei = Wi`, `Sj = Nj`), on or off.
- Each input has a gain (default 1) and an enabled flag. A type can declare an input disabled by default. Gain and enabling apply before the cube sees the signal; gain changes ramp over one block.

## Edges

- `Ei` feeds the `W` of the first cube to the right in row i; `Sj` feeds the `N` of the first cube below in column j.
- Empty cells conduct: a declared output reaches that cube across any number of empty cells. A pass-through (undeclared) output reaches only an adjacent cube. Horizontal and vertical signals crossing the same empty cell do not interfere.
- An insulator (`routing/insulator`) stops conduction on its axis (horizontal, vertical or both) and is transparent on the other; it has no ports and connects to nothing.
- An edge across empty cells records how many it crosses (`gap`). An unconnected input reads 0.
- Edges have no delay. Flow is only right and down, so the graph is a DAG.
- The rule is the pure function `computeEdges(project)`.

## On and off

- What "off" means is up to the cube type. The default: `Ei = Wi` and `Sj = Nj`, unattenuated.

## Open

- Edges cannot be muted except through the receiving input's enabled flag.
