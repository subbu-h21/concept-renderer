# Braking force, stopping distance and braking efficiency: teacher notes

Sliders: mass m, initial speed U (km/h), braking efficiency η (%) and driver reaction time. The defaults (800 kg, 60 km/h, 72 %, 0.75 s) reproduce Numerical 3. The car replays the stop on a loop while playback is running. Nothing needs to be reset when you change a slider.

1. **KE becomes work (Fs = ½mV²).** As the car brakes, the KE bar empties and the work-done bar fills, and the two always add up to ½mV². *Ask: where does this energy end up? (Heat in the drums and discs, which is why brakes fade.)*
2. **F = mV²/2s.** The hyperbola shows that F × s stays fixed for a given KE. Move η to slide along it. *Ask: if we halve the stopping distance, what happens to the force? And if we double the speed but keep the same distance? (4×, slide 7.)*
3. **s = U²/2g ≈ 0.004U² at 100 %.** The upper car runs at U/2 and stops in ¼ of the distance (the HUD shows the ratio as 4.0×). *Ask: a car at 120 km/h needs how many times the distance of one at 60 km/h?*
4. **η = 0.4U²/s %.** The red curve (real η) sits above the green one (100 %). The HUD also gives the retardation in g, which equals η. *Ask: what does η = 100 % mean physically? (μ = 1, retardation = g.)*
5. **Reaction + lag + braking.** The split bar shows reaction (0.75 s), system lag (0.4 s) and braking distance. Turn U up and down: the first two grow with U and the braking part grows with U². *Ask: at low speed which part dominates, and at high speed which one?*
6. **Numerical 1 (preset).** 800 kg at 36 km/h: KE = 40 kJ and F = 2000 N over 20 m. The implied efficiency is only about 26 %. *Ask: what force would stop the same car in 20 m from 72 km/h?*
7. **Numericals 2 & 3 (preset).** At 60 km/h, ideal brakes stop the car in 14.4 m (upper lane) and the real car in 20 m (lower lane), so η = 72 %. *Ask: why does 14.4 / 20 give the same answer?*

## Simplifications and source corrections
- The slides' rounded constants are used everywhere (0.004 and 0.4 with U in km/h) so the class answers match. The exact constant is 1/(2·9.81·3.6²) = 0.00393, which gives 14.2 m and η ≈ 70.8 % for Numericals 2 and 3.
- In steps 6–7 the sliders are overridden by the preset values. They take effect again in steps 1–5.
- Retardation is taken as uniform, so this is the *average* braking force. The system lag is fixed at 0.4 s (slide 9).
- The car body's nose-dive is exaggerated and the car is not drawn to scale. The force arrow F is drawn in the road strip and is scaled at 7 px per kN.
- Slide 12 typo: "0 = U + 2gs" should read 0 = U² − 2gs (the V² = U² − 2as equation with V = 0).
- Slide 16 table typo: 60 km/h at 70 % reads 80.6 m. It should be 20.6 m (14.4 / 0.7).
