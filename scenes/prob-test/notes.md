# You tested positive: teacher notes (conditional probability, Bayes)

1. **The question.** A 95% accurate test, a 1-in-100 disease, a positive result: what is the chance you are ill? Take a vote. Most say 95%.
2. **2000 people, 20 ill.** Natural frequencies: count people, not percentages.
3. **The test catches 19 of the 20.** The ringed dots are positive tests.
4. **99 false alarms.** 5% of 1980 healthy people. *Ask:* "Which group is bigger now, ill positives or healthy positives?"
5. **Gather the positives.** 19 ill out of 118 ≈ 16%. That is P(ill | positive), very different from P(positive | ill) = 95%.
6. **Why, and what doctors do.** A rare disease means a huge healthy crowd. A second test leaves 18 of 23 ≈ 78%.
7. **Your turn.** Sliders for "1 in …" and accuracy. Try 1 in 10 (common): one positive test is now convincing. Try 1 in 1000: even a 99% test is mostly false alarms.

With **Show the numbers** on, the panel shows Bayes' theorem and the exact P(D | +). The dot counts are rounded to whole people, so they can differ from the exact value by a percent or so.

Here, "95% accurate" means 95% sensitivity and 95% specificity. Real tests quote these separately.
