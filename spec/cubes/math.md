# Math

Cubes that take any signal. Unless noted, outputs take the type of W0, the knob is a `number` knob, N inputs start disabled, and an invalid result (NaN, ±∞) is 0.

## Plus · `math/plus` · 1×1

- Knob `add`, default 0.
- `E0 = W0 + N0 + add`.

## Constant · `math/constant` · 1×1

- Knob `value`, -10..10 (soft), default 0.
- `E0 = value`, whatever arrives at W0; type `level`. N is undeclared (passes to S).

## Minus · `math/minus` · 1×1

- Knob `sub`, default 0 (number, soft).
- `E0 = W0 − (N0 + sub)`; type of W0. N0 starts disabled.

## Multiply · `math/multiply` · 1×1

- Knob `by`, default 1 (number, soft).
- `E0 = W0 × (N0 + by)`; type of W0. N0 starts disabled.

## Divide · `math/divide` · 1×1

- Knob `by`, default 1 (number, soft).
- `E0 = W0 ÷ (N0 + by)`; dividing by 0 gives 0. Type of W0. N0 starts disabled.

## Modulo · `math/mod` · 1×1

- Knob `by`, default 1 (number, soft).
- `m = N0 + by`; `E0 = W0 − m·floor(W0/m)` (floored: the sign follows m). With m = 1 it is the fractional part, in [0,1). m = 0 gives 0. Type of W0.

## Power · `math/power` · 1×1

- Knob `exponent`, default 1 (number, soft).
- `E0 = W0 ^ (N0 + exponent)`; type of W0. Invalid results (negative base with a fractional exponent, 0 to a negative power) give 0.

## Exponent · `math/exp` · 1×1

- Knob `base`, default e (number, soft).
- `E0 = (N0 + base) ^ W0`; type of W0. Invalid results give 0.

## Logarithm · `math/log` · 1×1

- Knob `base`, default e (number, soft).
- `E0 = log(W0) / log(N0 + base)`; W0 ≤ 0 or a base ≤ 0 or = 1 gives 0. Type of W0.

## Min · `math/min` · 1×1

- Knob `cap`, default +∞ (number, soft, shows ∞).
- `E0 = min(W0, N0 + cap)`; type of W0. The neutral default passes W0 through.

## Max · `math/max` · 1×1

- Knob `floor`, default −∞ (number, soft, shows -∞).
- `E0 = max(W0, N0 + floor)`; type of W0. The neutral default passes W0 through.

## Compare · `math/compare` · 1×1

- Param `op`: `>`, `≥`, `<`, `≤`, `=`, `≠` (default `>`); one library variant per op. Symbol shows the op.
- Knob `than`, default 0 (number, soft).
- `E0 = 1` if `W0 op (N0 + than)` else 0; type `level`. `=`/`≠` compare within 1e-9.

## And · `math/and` · 1×1

- Knob `with`, default 1 (number, soft).
- Truth = value > 0. `E0 = 1` if `W0 > 0` and `N0 + with > 0`, else 0; type `level`.

## Or · `math/or` · 1×1

- Knob `with`, default 0 (number, soft).
- Truth = value > 0. `E0 = 1` if `W0 > 0` or `N0 + with > 0`, else 0; type `level`.

## Xor · `math/xor` · 1×1

- Knob `with`, default 0 (number, soft).
- Truth = value > 0. `E0 = 1` if exactly one of `W0 > 0` and `N0 + with > 0`, else 0; type `level`.

## Binary · `math/binary` · 1×2

- Size 1×2: inputs W0, W1; no knob. Param `op`: `+ − × ÷ mod pow min max > < = and or xor` (default `+`); one library variant per op. Symbol shows the op.
- `E0 = W0 op W1` with the same rules as the single-operand cubes (÷0 and mod 0 give 0, invalid results 0; comparisons and logic give 1/0 as `level`, others take the type of W0).
- `E1` is declared and always 0.

## Reduce · `math/reduce` · 1×K

- Size 1×4, stretchable to 1×2..16 (rows). Param `op`: `sum`, `product`, `min`, `max`, `and`, `or` (default `sum`); one library variant per op.
- `E0` = op over the connected (and enabled) inputs `W_i`; unconnected rows are ignored, none connected gives 0. `and`/`or` use truth = value > 0 and give 1/0 as `level`; the others take the type of W0.
- `E_i` for i ≥ 1 are declared and always 0.

## Function · `math/function` · 1×1

- Param `fn`: `sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh exp ln log2 log10 sqrt abs sign floor ceil trunc frac neg not` (default `sin`); one library variant per function. Symbol shows the name.
- `E0 = fn(W0)`; `frac(x) = x − floor(x)`, `not(x) = 1` if `x ≤ 0` else 0. Invalid results (sqrt of a negative, acos(2), ln(0), …) give 0. Type of W0, except `not` which is `level`.

## Curve · `math/curve` · 1×1

- Param `pts` (data): points `[[x, y, bend?]]`, default `[[0,0],[1,1]]` (identity), edited in the bottom panel (input across, output up; Alt+drag a segment sets its bend).
- `E0 = f(W0)` through the points sorted by x; within a segment `t' = t^(1+4b)` for b ≥ 0 (slow start) and `t' = 1 − (1−t)^(1−4b)` for b < 0 (fast start), with b the left point's bend (−1..1, none = straight); below the first / above the last point the output holds the end y. Type of W0. N is undeclared (passes to S).
- Variants: Curve, Ease in, Ease out, Steps. The old knob-driven Breakpoints and Curve (`x`, `y`, `curve` knobs per column) load as this cube with their points.
