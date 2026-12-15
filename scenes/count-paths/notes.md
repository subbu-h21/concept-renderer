# How many routes to school? Teacher notes

1. **The question.** Right or up only: how many shortest routes on a 4 × 3 grid? Let the class try counting by drawing. They lose track quickly, which is the point.
2. **Routes as words.** Three routes are drawn and spelled out: RRRRUUU, URURURR, UUURRRR. Every route is 4 R's and 3 U's.
3. **Add at every corner.** The numbers fill in diagonal by diagonal. Each corner is reached only from the left or from below, so add those two. School gets 35. *Ask:* "Why is every number on the bottom row and left edge 1?"
4. **Pascal's triangle.** The same numbers, tilted. The grid's numbers are highlighted inside the triangle.
5. **Why ⁷C₃.** 7 move slots: choose which 3 are U. Three different choices are shown, each with its route. ⁷C₃ = 35, and so is ⁷C₄ (choosing the R's instead).
6. **Your turn.** Grid sliders up to 7 × 5, and a **Random route** button that walks Arjun along a random word.

With **Show the numbers** on, the panel shows the recurrence N(i, j) = N(i−1, j) + N(i, j−1), Pascal's rule ⁿCᵣ = ⁿ⁻¹Cᵣ₋₁ + ⁿ⁻¹Cᵣ, and routes = (m+n)! / (m! n!).

JEE follow-ups: routes that must pass through a given corner (multiply the two legs), and routes that avoid a blocked street (total minus those through it).
