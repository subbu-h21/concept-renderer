# Five friends, five chairs (permutations): teacher notes

1. **The question.** In how many orders can 5 friends sit in 5 chairs? Collect guesses (25 and 50 are common).
2. **First chair.** Dashed lines run from all 5 people to chair 1: 5 choices.
3. **4, then 3, then 2, then 1.** Each person who sits leaves one fewer choice, and the product builds to 5 × 4 × 3 × 2 × 1 = 120. *Ask:* "Why multiply and not add?" (Each first choice can be followed by every second choice: the outfit tree again.)
4. **All 120.** Every seating is shown, in 5 blocks of 24, one block for each person in chair 1. *Ask:* "How many seatings have B in chair 1?" (24 = 4!.)
5. **Only 3 chairs.** 5 × 4 × 3 = 60, so you stop when the chairs run out. With **Show the numbers** on: ⁵P₃ = 5!/2!. The 2! is the orders of the two left standing, which we don't care about.
6. **Your turn.** Use the sliders for friends (up to 7) and chairs, and press **Shuffle** for a random seating. 7! = 5040 shows how fast factorials grow.

Classic follow-ups: arrangements of the letters of a word (with repeated letters, divide by the repeats), and people round a table ((n−1)!, because rotations look the same).
