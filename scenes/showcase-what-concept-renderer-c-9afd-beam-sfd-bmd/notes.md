# Simply supported beam — SFD and BMD (teacher notes)

Defaults: L = 6 m, P = 40 kN at a = 2 m, w = 6 kN/m (the UDL only acts from step 5).
Hand check: R_A = 26.7 kN, R_B = 13.3 kN, M_max = Pab/L = 53.3 kN·m under the load. With the UDL: R_A = 44.7, R_B = 31.3, M_max = 77.3 kN·m at x = 2 m.

1. **The beam, the load and the supports** — pin at A, roller at B, point load P at distance a. *Ask:* "Why do we need one pin and one roller instead of two pins?"
2. **Support reactions** — R_B = Pa/L from moments about A, R_A = P − R_B from vertical equilibrium. Arrows are drawn to scale. *Ask:* "Slide a towards B: which reaction grows, and why?"
3. **Shear force diagram** — the SFD is drawn from A to B: it jumps up by R_A, stays flat, drops by P under the load, and R_B brings it back to zero. *Ask:* "What is the size of the jump under the load?" (= P)
4. **Bending moment diagram** — straight lines with the peak under the load. An orange probe sweeps along the span while playing: its tangent on the BMD has slope equal to V read off the SFD. The dashed curve is the deflected shape (sagging). *Ask:* "Why is the BMD a straight line where the SFD is constant?"
5. **Add a UDL** — the SFD lines now slope at −w and the BMD segments turn into parabolas. *Ask:* "If V is linear in x, what degree is M?"
6. **Maximum moment where shear is zero** — the green marker sits where V changes sign. That point is under P, or at x = R_A/w when the zero falls inside a UDL segment (try P = 0, or a = 5.5 m). *Ask:* "Why does the design check use this section?"

Conventions and simplifications
- Sign convention: V is positive when the resultant on the left part acts upward. M is positive for sagging and is plotted **above** the axis. If your textbook plots positive BM below the axis, mention this to the class.
- The deflected shape comes from EI·y'' = M with an arbitrary EI and is **heavily exaggerated** (one fixed scale for all loads). It shows the shape only, not a deflection value.
- The UDL covers the whole span. The w slider has no effect in steps 1–4.
- Self-weight of the beam is ignored.
