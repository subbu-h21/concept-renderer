# The Galton board: teacher notes

1. **The question.** Balls bounce left or right at each peg. Where do they land, and what shape does the pile make? Ask for sketches.
2. **One ball = six coin flips.** One slow ball spells out its path (R L R R L R → 4 rights → bin 4).
3. **Count the paths.** Pascal's triangle appears on the pegs, row by row, and the bins get 1, 6, 15, 20, 15, 6, 1 out of 64. This is the grid-paths scene again: a route is just a string of L's and R's.
4. **Many balls.** The pile follows the green outline: the exact binomial probabilities.
5. **More rows: the bell curve.** 12 rows, with the red normal curve over the pile. *Ask:* "Where else do you see this shape?" (Heights, measurement errors, marks.)
6. **Your turn.** Sliders for rows (2–14) and the chance of bouncing right (tilt). **Start again** clears the pile. With p = 0.7 the bell slides right and leans.

With **Show the numbers** on, the panel shows P(k) = ⁿCₖ pᵏ(1−p)ⁿ⁻ᵏ and, from step 5, μ = np and σ = √(np(1−p)). The bars show the *shape* of the pile, scaled so its tallest expected bin fills the bin height. The counts under the bins are the real numbers of balls.
